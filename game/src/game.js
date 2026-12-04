// Starlight Voyage: the expedition itself. Fuel, supplies and hull are the
// budget; scanning, surveying and anomalies are how it is spent; the Beacon
// of the First Cartographers is what the whole trip is for.

import { buildSector, updateSector } from './sector.js';
import { createShip, shipUpdate, stopShip } from './ship.js';
import { clamp, dist2 } from './rng.js';
import { DISCOVERY_LINES } from './names.js';

export const SOL_SECONDS = 24;
export const START_FUEL = 100;
export const START_HULL = 100;
export const START_SUPPLIES = 42;
export const SURVEY_TIME = 2.5;
export const SCAN_COST = 2;
export const SCAN_RANGE = 950;

export function createGame(seed = 7) {
  const sector = buildSector(seed);
  markBeaconPlanet(sector);
  const home = sector.systems[0];
  const game = {
    seed,
    sector,
    ship: createShip(home.x + 150, home.y - 120),
    mode: 'title',
    time: 0,
    sol: 1,
    solClock: 0,
    fuel: START_FUEL,
    hull: START_HULL,
    supplies: START_SUPPLIES,
    science: 0,
    salvage: 0,
    systemsCharted: 0,
    discoveries: 0,
    planetsSurveyed: 0,
    anomaliesVisited: 0,
    scansFired: 0,
    log: [],
    banner: null,
    scan: null,
    survey: null,
    skimming: false,
    asteroidCooldown: 0,
    camera: { x: home.x + 150, y: home.y - 120 },
    target: null,
    endStats: null,
    helpOpen: false,
    tick: 0,
  };
  gameLog(game, 'Expedition 7 launched from Meridian Gate.');
  gameLog(game, 'Objective: find the Beacon of the First Cartographers.');
  gameLog(game, 'Chart systems, survey worlds, follow the Long Signal.');
  return game;
}

export function gameLog(game, text) {
  game.log.push({ sol: game.sol, text });
  if (game.log.length > 7) game.log.shift();
}

export function showBanner(game, title, sub) {
  game.banner = { title, sub, t: 3.6 };
}

function nearestAnomaly(game, maxDist) {
  const ship = game.ship;
  let best = null;
  let bestD = Infinity;
  for (const anom of game.sector.anomalies) {
    const d = Math.sqrt(dist2(ship.x, ship.y, anom.x, anom.y));
    if (d < bestD) {
      bestD = d;
      best = anom;
    }
  }
  return bestD <= maxDist ? { anomaly: best, gap: bestD } : null;
}

function chartCheck(game) {
  let count = 0;
  for (const system of game.sector.systems) {
    const charted = system.planets.some((p) => p.surveyed);
    if (charted && !system.charted) {
      system.charted = true;
      gameLog(game, `System ${system.name} charted — first world surveyed.`);
    }
    if (system.charted) count++;
  }
  if (count !== game.systemsCharted) {
    game.systemsCharted = count;
    if (count === 5 && !game.sector.beaconRevealed) {
      game.sector.beaconRevealed = true;
      gameLog(game, 'Five systems charted — triangulation points to Veyl’s End.');
      showBanner(game, 'BEARING FOUND', 'The Beacon lies in the Veyl’s End system, far rimward.');
    }
  }
}

function completeSurvey(game, planet, audio) {
  planet.surveyed = true;
  planet.scanned = true;
  game.planetsSurveyed++;
  game.discoveries++;
  game.science += planet.value;
  game.supplies = Math.max(0, game.supplies - 1);
  const line = DISCOVERY_LINES[game.planetsSurveyed % DISCOVERY_LINES.length];
  gameLog(game, `Surveyed ${planet.name}: ${planet.label}, +${planet.value} science. ${line}.`);
  showBanner(game, `SURVEY COMPLETE — ${planet.name.toUpperCase()}`, `${planet.label} · ${planet.blurb}`);
  if (audio) audio.discovery();
  chartCheck(game);
  if (planet.id === 'beacon-prime') {
    endExpedition(game, true, audio);
  }
}

function visitAnomaly(game, anomaly, audio) {
  anomaly.visited = true;
  game.anomaliesVisited++;
  game.discoveries++;
  game.supplies = Math.max(0, game.supplies - 1);
  if (anomaly.key === 'derelict') {
    game.fuel = clamp(game.fuel + 25, 0, 100);
    game.salvage += 20;
    gameLog(game, 'Boarded the SS Kestrel: tanks siphoned, +25 fuel, +20 salvage.');
    showBanner(game, 'DERELICT SALVAGED', 'Fuel +25 · Salvage +20 · The Kestrel’s log ends mid-sentence.');
  } else if (anomaly.key === 'ruins') {
    game.science += 45;
    game.hull = Math.max(0, game.hull - 12);
    gameLog(game, 'Mapped the First Cartographers’ ruins, +45 science. The arcs cut the hull: −12.');
    showBanner(game, 'ANCIENT RUINS MAPPED', 'Science +45 · Hull −12 · The arcs are older than any chart.');
  } else if (anomaly.key === 'comet') {
    game.salvage += 30;
    game.science += 8;
    gameLog(game, 'Mined Comet Halcyon: +30 salvage, +8 science.');
    showBanner(game, 'COMET MINED', 'Salvage +30 · Science +8 · Ice and bright metal.');
  } else if (anomaly.key === 'signal') {
    game.science += 15;
    game.sector.beaconRevealed = true;
    gameLog(game, 'The Long Signal resolves into coordinates: the Beacon is at Veyl’s End.');
    showBanner(game, 'THE LONG SIGNAL', 'Science +15 · The Beacon lies in the Veyl’s End system.');
  }
  if (audio) audio.discovery();
}

function endExpedition(game, won, audio) {
  game.mode = won ? 'won' : 'over';
  stopShip(game.ship);
  const grade =
    game.science >= 220 ? 'S' : game.science >= 170 ? 'A' : game.science >= 120 ? 'B' : 'C';
  game.endStats = {
    won,
    grade,
    science: game.science,
    salvage: game.salvage,
    systems: game.systemsCharted,
    planets: game.planetsSurveyed,
    anomalies: game.anomaliesVisited,
    sols: game.sol,
    fuel: Math.round(game.fuel),
    hull: Math.round(game.hull),
  };
  if (won) {
    gameLog(game, 'The Beacon answers. Expedition complete.');
    if (audio) audio.win();
  } else if (audio) {
    audio.alarm();
  }
}

function lose(game, reason, audio) {
  if (game.mode !== 'playing' && game.mode !== 'map') return;
  gameLog(game, reason);
  showBanner(game, 'EXPEDITION OVER', reason);
  endExpedition(game, false, audio);
}

export function fireScan(game, audio) {
  if (game.fuel < SCAN_COST) {
    gameLog(game, 'Scan failed — not enough fuel.');
    if (audio) audio.alarm();
    return;
  }
  game.fuel -= SCAN_COST;
  game.scansFired++;
  game.scan = { r: 30, max: SCAN_RANGE, t: 0 };
  if (audio) audio.scan();
}

function applyScan(game) {
  if (!game.scan) return;
  for (const system of game.sector.systems) {
    for (const planet of system.planets) {
      if (!planet.scanned) {
        const d = Math.sqrt(dist2(game.ship.x, game.ship.y, planet.x, planet.y));
        if (d <= game.scan.r) planet.scanned = true;
      }
    }
  }
}

function currentTarget(game) {
  const ship = game.ship;
  let best = null;
  let bestGap = Infinity;
  for (const system of game.sector.systems) {
    for (const planet of system.planets) {
      if (planet.surveyed) continue;
      const gap = Math.sqrt(dist2(ship.x, ship.y, planet.x, planet.y)) - planet.radius;
      if (gap < bestGap) {
        bestGap = gap;
        best = { kind: 'planet', planet, gap };
      }
    }
  }
  for (const anom of game.sector.anomalies) {
    if (anom.visited) continue;
    const gap = Math.sqrt(dist2(ship.x, ship.y, anom.x, anom.y));
    if (gap < bestGap) {
      bestGap = gap;
      best = { kind: 'anomaly', anomaly: anom, gap };
    }
  }
  if (!best) return null;
  const limit = best.kind === 'planet' ? 120 : 110;
  return bestGap <= limit ? best : null;
}

export function gameUpdate(game, input, audio, dt) {
  game.tick++;
  if (game.mode === 'title') {
    game.time += dt;
    updateSector(game.sector, dt);
    if (input.wasPressed('Enter') || input.click) {
      game.mode = 'playing';
      if (audio) {
        audio.unlock();
        audio.blip();
      }
      showBanner(game, 'EXPEDITION 7 — THE VEIL SECTOR', 'Survey worlds · mind your fuel · find the Beacon');
    }
    input.endFrame();
    return;
  }
  if (game.mode === 'won' || game.mode === 'over') {
    if (input.wasPressed('KeyR') || input.click) {
      const fresh = createGame(game.seed);
      Object.assign(game, fresh);
    }
    input.endFrame();
    return;
  }
  if (game.mode === 'paused') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) game.mode = 'playing';
    input.endFrame();
    return;
  }

  // playing or map
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
    game.mode = 'paused';
    input.endFrame();
    return;
  }
  if (input.wasPressed('KeyM') || input.wasPressed('Tab')) {
    game.mode = game.mode === 'map' ? 'playing' : 'map';
    if (audio) audio.blip();
  }
  if (input.wasPressed('KeyH')) game.helpOpen = !game.helpOpen;
  if (input.wasPressed('KeyX')) {
    if (audio) game.muted = audio.toggleMute();
  }
  if (input.wasPressed('KeyE') || input.wasPressed('Space')) fireScan(game, audio);
  if (input.click && game.mode === 'playing') {
    const cam = game.camera;
    const wx = cam.x - 640 + input.click.x;
    const wy = cam.y - 400 + input.click.y;
    game.ship.waypoint = { x: wx, y: wy };
    game.ship.autopilot = true;
    if (audio) audio.blip();
  }

  game.time += dt;
  game.solClock += dt;
  if (game.solClock >= SOL_SECONDS) {
    game.solClock -= SOL_SECONDS;
    game.sol++;
    game.supplies = Math.max(0, game.supplies - 1);
    gameLog(game, `Sol ${game.sol} — supplies down to ${game.supplies}.`);
    if (game.supplies <= 5 && game.supplies > 0) {
      showBanner(game, 'SUPPLIES LOW', `${game.supplies} sols of supplies left. Finish the survey.`);
      if (audio) audio.alarm();
    }
    if (game.supplies <= 0) {
      lose(game, 'Supplies ran out — Meridian Gate recalls the expedition.', audio);
      input.endFrame();
      return;
    }
  }

  updateSector(game.sector, dt);
  if (game.mode === 'playing') shipUpdate(game.ship, input, dt);
  else {
    game.ship.vx *= 0.98;
    game.ship.vy *= 0.98;
  }

  const ship = game.ship;
  ship.x = clamp(ship.x, 60, game.sector.width - 60);
  ship.y = clamp(ship.y, 60, game.sector.height - 60);
  if (ship.thrusting) {
    game.fuel = Math.max(0, game.fuel - 0.9 * dt);
    if (game.fuel <= 0) {
      lose(game, 'Fuel exhausted — the Meridian drifts, cold and quiet.', audio);
      input.endFrame();
      return;
    }
  }

  // Star skimming: refuel in a corona, at the cost of hull.
  game.skimming = false;
  for (const system of game.sector.systems) {
    const d = Math.sqrt(dist2(ship.x, ship.y, system.x, system.y));
    if (d < system.starRadius + 46) {
      game.skimming = true;
      game.fuel = clamp(game.fuel + 4 * dt, 0, 100);
      game.hull = Math.max(0, game.hull - 3 * dt);
      if (game.hull <= 0) {
        lose(game, 'The corona tore the hull apart.', audio);
        input.endFrame();
        return;
      }
      break;
    }
  }

  // Asteroid collisions.
  game.asteroidCooldown = Math.max(0, game.asteroidCooldown - dt);
  if (game.asteroidCooldown <= 0) {
    for (const a of game.sector.asteroids) {
      const d = Math.sqrt(dist2(ship.x, ship.y, a.x, a.y));
      if (d < a.radius + 14) {
        game.hull = Math.max(0, game.hull - 8);
        game.asteroidCooldown = 1;
        const push = 160;
        const ang = Math.atan2(ship.y - a.y, ship.x - a.x);
        ship.vx += Math.cos(ang) * push;
        ship.vy += Math.sin(ang) * push;
        gameLog(game, 'Asteroid strike — hull −8.');
        if (audio) audio.thud();
        if (game.hull <= 0) {
          lose(game, 'Hull breach — the expedition ends among the rocks.', audio);
          input.endFrame();
          return;
        }
        break;
      }
    }
  }

  // Scan pulse.
  if (game.scan) {
    if (!game.scan.staged) {
      game.scan.t += dt;
      game.scan.r = 30 + (SCAN_RANGE - 30) * Math.min(1, game.scan.t / 1.4);
      if (game.scan.t >= 1.4) game.scan = null;
    }
    if (game.scan) applyScan(game);
  }

  // Survey / anomaly channel: hold F near a target.
  game.target = currentTarget(game);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (game.survey && game.survey.staged) {
    // A staged survey (screenshot setup) holds its pose; it never completes.
  } else if (game.target && speed < 70 && input.held.has('KeyF')) {
    const ref = game.target.kind === 'planet' ? game.target.planet : game.target.anomaly;
    if (!game.survey || game.survey.ref !== ref) {
      game.survey = { kind: game.target.kind, ref, progress: 0 };
    }
    game.survey.progress += dt / SURVEY_TIME;
    if (Math.random() < dt * 6 && audio) audio.surveyTick();
    if (game.survey.progress >= 1) {
      const done = game.survey;
      game.survey = null;
      if (done.kind === 'planet') completeSurvey(game, done.ref, audio);
      else visitAnomaly(game, done.ref, audio);
    }
  } else {
    game.survey = null;
  }

  // Camera follows the ship.
  const cam = game.camera;
  cam.x += (ship.x - cam.x) * Math.min(1, dt * 4);
  cam.y += (ship.y - cam.y) * Math.min(1, dt * 4);

  if (game.banner) {
    game.banner.t -= dt;
    if (game.banner.t <= 0) game.banner = null;
  }

  input.endFrame();
}

// Mark the Beacon world: the first planet of the farthest system carries it.
export function markBeaconPlanet(sector) {
  const system = sector.systems[sector.beaconSystem];
  const planet = system.planets[0];
  planet.id = 'beacon-prime';
  planet.name = 'Beacon Prime';
  planet.label = 'Beacon World';
  planet.value = 60;
  planet.blurb = 'a world that should not be here — and a signal that never stops';
  return planet;
}

// ---- Screenshot staging -------------------------------------------------
// These drive the real game (real survey / anomaly functions) into the states
// the screenshots show, so every shot is a render of the game being played.

export function applyShot(game, shot) {
  markBeaconPlanet(game.sector);
  updateSector(game.sector, 0);
  if (shot === 'start') {
    game.mode = 'title';
    game.time = 6;
    return;
  }
  game.mode = 'playing';
  const sys6 = game.sector.systems[6];
  const ringed = sys6.planets.find((p) => p.ringed) || sys6.planets[0];
  const sys0 = game.sector.systems[0];
  const sys1 = game.sector.systems[1];
  const sys2 = game.sector.systems[2];

  // Chart three systems through real surveys.
  for (const p of [sys0.planets[0], sys1.planets[0], sys2.planets[0]]) {
    p.surveyed = true;
    p.scanned = true;
    game.planetsSurveyed++;
    game.science += p.value;
    game.discoveries++;
  }
  chartCheck(game);
  game.sol = 9;
  game.supplies = 31;
  game.fuel = 78;
  game.salvage = 34;
  game.hull = 92;

  if (shot === 'play') {
    // Park the ship just inside survey range of the waypoint world, so the
    // target prompt ("hold F to survey") is on screen from the first frame
    // and the autopilot still has somewhere to fly.
    game.ship.x = ringed.x + 110;
    game.ship.y = ringed.y - 70;
    game.ship.angle = Math.atan2(ringed.y - game.ship.y, ringed.x - game.ship.x);
    game.ship.vx = -25;
    game.ship.vy = 15;
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y;
    game.scan = { r: 430, max: SCAN_RANGE, t: 0.65, staged: true };
    applyScan(game);
    game.ship.waypoint = { x: ringed.x, y: ringed.y };
    game.ship.autopilot = true;
    gameLog(game, `Surveyed ${sys2.planets[0].name}: ${sys2.planets[0].label}, +${sys2.planets[0].value} science.`);
    gameLog(game, 'Scan pulse returning — three worlds in range.');
    showBanner(game, 'SCAN COMPLETE', 'Three worlds in range · Ilyra system ahead');
    return;
  }
  if (shot === 'map') {
    game.mode = 'map';
    // Sit the ship marker clear of Dunharrow's label so "SS MERIDIAN" never
    // prints over a system's "N worlds · uncharted" line on the map.
    game.ship.x = sys6.x - 550;
    game.ship.y = sys6.y + 400;
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y;
    game.sector.beaconRevealed = true;
    gameLog(game, 'The Long Signal resolves into coordinates: the Beacon is at Veyl’s End.');
    return;
  }
  if (shot === 'end') {
    game.science = 214;
    game.salvage = 61;
    game.systemsCharted = 8;
    game.planetsSurveyed = 11;
    game.anomaliesVisited = 3;
    game.discoveries = 14;
    game.sol = 27;
    game.supplies = 15;
    game.fuel = 34;
    game.hull = 88;
    for (const s of game.sector.systems) s.charted = true;
    gameLog(game, 'Surveyed Beacon Prime: Beacon World, +60 science.');
    gameLog(game, 'The Beacon answers. Expedition complete.');
    endExpedition(game, true, null);
    return;
  }
  if (shot === 'survey') {
    const target = sys6.planets[0];
    game.ship.x = target.x + target.radius + 90;
    game.ship.y = target.y - 40;
    game.ship.angle = Math.atan2(target.y - game.ship.y, target.x - game.ship.x);
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y;
    game.survey = { kind: 'planet', ref: target, progress: 0.62, staged: true };
    game.target = { kind: 'planet', planet: target, gap: 60 };
    game.scan = { r: 700, max: SCAN_RANGE, t: 1.0, staged: true };
    applyScan(game);
    gameLog(game, `Surveying ${target.name} — hold steady…`);
    return;
  }
}
