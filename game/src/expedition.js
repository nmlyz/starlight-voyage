// Expedition rules: budgets, scanning, surveying, anomalies, winning.
// Pure logic — no canvas, no audio calls here except through the hooks
// object the boot code hands in, so tests can run it headless.

import { makeRng, hashSeed } from './random.js';
import {
  bodyPosition, systemSurveyed, countSurveyedSystems, findBody, findSystem, totalScience,
} from './sector.js';
import { stepShip, shipSpeed, distance, clampToSector, autopilotArrived } from './physics.js';

export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const SUPPLIES_START = 10;
export const SCAN_COST = 3;
export const SCAN_RANGE = 720;
export const SCAN_COOLDOWN = 1.2;
export const SURVEY_TIME = 3.5;
export const SURVEY_RANGE = 70;
export const SURVEY_MAX_SPEED = 60;
export const THRUST_FUEL_PER_SEC = 0.9;
export const SKIM_FUEL_PER_SEC = 7;
export const SKIM_HULL_PER_SEC = 5;
export const BELT_HIT_DAMAGE = 8;
export const TRIANGULATION_SYSTEMS = 5;

export function createExpedition(sector, hooks) {
  // A fresh expedition resets every chart: the sector is rebuilt from the
  // seed by the caller, but a restart reuses this sector object, so clear
  // the marks a previous run left on its worlds.
  for (const system of sector.systems) {
    for (const body of system.bodies) {
      body.surveyed = false;
      body.revealed = false;
    }
  }
  const home = sector.systems[0];
  const state = {
    sector,
    hooks: hooks || {},
    phase: 'title',
    time: 0,
    clock: 0,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    supplies: SUPPLIES_START,
    science: 0,
    salvage: 0,
    ship: null,
    scanCooldown: 0,
    scanFlash: -10,
    surveyTarget: null,
    surveyProgress: 0,
    log: [],
    beaconKnown: false,
    beaconBearing: null,
    skimming: false,
    beltCooldown: 0,
    outcome: null,
    eventRng: makeRng(hashSeed(sector.seedText + ':events')),
    started: false,
  };
  state.ship = {
    x: home.x + 260,
    y: home.y + 120,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    autopilot: null,
    trail: [],
  };
  addLog(state, 'Expedition launched from ' + home.name + ' system.');
  addLog(state, 'Survey worlds. Find the Beacon in the far system.');
  return state;
}

export function addLog(state, text) {
  state.log.unshift({ t: state.clock, text });
  if (state.log.length > 7) state.log.length = 7;
}

export function startExpedition(state) {
  if (state.started) return;
  state.started = true;
  state.phase = 'play';
  addLog(state, 'Engines warm. The sector is yours.');
}

export function setPhase(state, phase) {
  state.phase = phase;
}

export function objectiveText(state) {
  if (state.outcome) return state.outcome.won ? 'Beacon found. Expedition complete.' : 'Expedition over.';
  if (state.beaconKnown) return 'Beacon located: ' + state.sector.systems[7].name + ' system. Go survey it.';
  if (state.beaconBearing !== null) return 'Signal bearing set. Follow the arrow to the far system.';
  const n = countSurveyedSystems(state.sector);
  return 'Survey ' + (TRIANGULATION_SYSTEMS - n) + ' more system' + (TRIANGULATION_SYSTEMS - n === 1 ? '' : 's') + ' to triangulate the Beacon.';
}

export function scan(state) {
  if (state.phase !== 'play' || state.scanCooldown > 0) return 0;
  if (state.fuel < SCAN_COST) {
    addLog(state, 'Not enough fuel to scan.');
    return 0;
  }
  state.fuel -= SCAN_COST;
  state.scanCooldown = SCAN_COOLDOWN;
  state.scanFlash = state.time;
  let found = 0;
  for (const system of state.sector.systems) {
    for (const body of system.bodies) {
      if (body.revealed || body.kind === 'belt') continue;
      const pos = bodyPosition(system, body, state.time);
      if (distance(state.ship.x, state.ship.y, pos.x, pos.y) <= SCAN_RANGE) {
        body.revealed = true;
        found++;
      }
    }
  }
  if (found > 0) addLog(state, 'Scan complete: ' + found + ' contact' + (found === 1 ? '' : 's') + ' charted.');
  else addLog(state, 'Scan complete: nothing new in range.');
  if (state.hooks.audio) state.hooks.audio.ping();
  return found;
}

// The nearest body the ship could survey right now, or null.
export function nearestSurveyable(state) {
  let best = null;
  let bestDist = Infinity;
  for (const system of state.sector.systems) {
    for (const body of system.bodies) {
      if (body.science <= 0 || body.surveyed || body.kind === 'belt') continue;
      const pos = bodyPosition(system, body, state.time);
      const d = distance(state.ship.x, state.ship.y, pos.x, pos.y);
      const reach = body.size + SURVEY_RANGE;
      if (d <= reach && d < bestDist) {
        bestDist = d;
        best = { system, body, pos, dist: d };
      }
    }
  }
  return best;
}

function applySurvey(state, system, body) {
  body.surveyed = true;
  state.science += body.science;
  state.supplies -= 1;
  let extra = '';

  if (body.kind === 'derelict') {
    const gained = Math.min(FUEL_MAX - state.fuel, 18);
    state.fuel += gained;
    state.salvage += 6;
    extra = ' Siphoned +' + Math.round(gained) + ' fuel, +6 salvage.';
  } else if (body.kind === 'signal') {
    const beacon = findSystem(state.sector, state.sector.beaconSystemId);
    state.beaconBearing = Math.atan2(beacon.y - state.ship.y, beacon.x - state.ship.x);
    extra = ' Bearing to the Beacon locked.';
  } else if (body.kind === 'ruins') {
    if (state.eventRng() < 0.3) {
      state.hull -= 12;
      extra = ' A floor gave way: hull -12.';
    } else {
      extra = ' The old halls gave up their records cleanly.';
    }
  }

  addLog(state, 'Surveyed ' + body.name + ': +' + body.science + ' science.' + extra);
  if (state.hooks.audio) state.hooks.audio.chime();

  if (body.kind === 'beacon') {
    finishExpedition(state, true, 'beacon');
    return;
  }

  if (systemSurveyed(system)) {
    addLog(state, system.name + ' system fully surveyed.');
    if (!state.beaconKnown && countSurveyedSystems(state.sector) >= TRIANGULATION_SYSTEMS) {
      state.beaconKnown = true;
      addLog(state, 'Triangulation complete: the Beacon is in the ' + state.sector.systems[7].name + ' system.');
      if (state.hooks.audio) state.hooks.audio.chime();
    }
  }
}

export function ratingFor(state) {
  const s = state.science;
  if (s >= 150) return 'S';
  if (s >= 120) return 'A';
  if (s >= 90) return 'B';
  return 'C';
}

function finishExpedition(state, won, reason) {
  if (state.outcome) return;
  state.phase = 'report';
  state.surveyTarget = null;
  state.surveyProgress = 0;
  const systemsDone = countSurveyedSystems(state.sector);
  const reasons = {
    beacon: 'You surveyed the Beacon and lit the way home.',
    adrift: 'Fuel ran dry far from any star.',
    wrecked: 'The hull gave out under the strain.',
    supplies: 'Supplies ran out with worlds still uncharted.',
  };
  state.outcome = {
    won,
    reason,
    text: reasons[reason] || reason,
    rating: won ? ratingFor(state) : '-',
    science: state.science,
    salvage: state.salvage,
    systems: systemsDone,
    time: state.clock,
    fuel: Math.max(0, Math.round(state.fuel)),
    hull: Math.max(0, Math.round(state.hull)),
    totalScience: totalScience(state.sector),
  };
  if (won && state.hooks.audio) state.hooks.audio.win();
  if (!won && state.hooks.audio) state.hooks.audio.alarm();
}

export function update(state, input, dt) {
  if (state.phase !== 'play' || state.outcome) return;
  state.time += dt;
  state.clock += dt;
  if (state.scanCooldown > 0) state.scanCooldown -= dt;
  if (state.beltCooldown > 0) state.beltCooldown -= dt;

  const thrustInput = {
    thrust: input.isDown('W') || input.isDown('ArrowUp'),
    left: input.isDown('A') || input.isDown('ArrowLeft'),
    right: input.isDown('D') || input.isDown('ArrowRight'),
    brake: input.isDown('Space'),
  };
  stepShip(state.ship, thrustInput, dt);
  clampToSector(state.ship, state.sector.width, state.sector.height, 40);
  if (state.ship.thrusting) {
    state.fuel -= THRUST_FUEL_PER_SEC * dt;
  }
  if (state.ship.autopilot && autopilotArrived(state.ship)) {
    const target = state.ship.autopilot;
    state.ship.autopilot = null;
    addLog(state, 'Autopilot: arrived at ' + (target.label || 'destination') + '.');
    if (state.hooks.audio) state.hooks.audio.clunk();
  }
  if (state.hooks.audio) state.hooks.audio.setThrust(state.ship.thrusting);

  // Corona skimming: fuel for hull, close to a star.
  state.skimming = false;
  for (const system of state.sector.systems) {
    const d = distance(state.ship.x, state.ship.y, system.x, system.y);
    if (d > system.star.radius + 8 && d < system.star.radius + 95) {
      state.skimming = true;
      state.fuel = Math.min(FUEL_MAX, state.fuel + SKIM_FUEL_PER_SEC * dt);
      state.hull -= SKIM_HULL_PER_SEC * dt;
      break;
    }
  }

  // Asteroid belts bite ships that linger in them.
  for (const system of state.sector.systems) {
    for (const body of system.bodies) {
      if (body.kind !== 'belt') continue;
      const d = distance(state.ship.x, state.ship.y, system.x, system.y);
      if (Math.abs(d - body.orbit) < 42 && state.beltCooldown <= 0) {
        state.hull -= BELT_HIT_DAMAGE;
        state.beltCooldown = 1.2;
        addLog(state, 'Debris strike in the belt: hull -' + BELT_HIT_DAMAGE + '.');
        if (state.hooks.audio) state.hooks.audio.alarm();
      }
    }
  }

  // Surveying: hold still beside a world and let the instruments work.
  const near = nearestSurveyable(state);
  if (near && shipSpeed(state.ship) <= SURVEY_MAX_SPEED && state.supplies > 0) {
    if (state.surveyTarget !== near.body.id) {
      state.surveyTarget = near.body.id;
      state.surveyProgress = 0;
    }
    state.surveyProgress += dt / SURVEY_TIME;
    if (state.surveyProgress >= 1) {
      state.surveyProgress = 0;
      state.surveyTarget = null;
      applySurvey(state, near.system, near.body);
    }
  } else {
    state.surveyTarget = null;
    state.surveyProgress = 0;
  }

  if (state.fuel <= 0) {
    state.fuel = 0;
    finishExpedition(state, false, 'adrift');
  } else if (state.hull <= 0) {
    state.hull = 0;
    finishExpedition(state, false, 'wrecked');
  } else if (state.supplies <= 0 && !state.surveyTarget) {
    finishExpedition(state, false, 'supplies');
  }
}

export function beaconBearingAngle(state) {
  if (state.beaconKnown) {
    const beacon = findSystem(state.sector, state.sector.beaconSystemId);
    return Math.atan2(beacon.y - state.ship.y, beacon.x - state.ship.x);
  }
  return state.beaconBearing;
}

export function restartExpedition(state) {
  const fresh = createExpedition(state.sector, state.hooks);
  fresh.phase = 'play';
  fresh.started = true;
  return fresh;
}
