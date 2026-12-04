// Screenshot staging: four fixed scenes for the dossier images.
// Each one drives the real game state to a chosen moment — nothing here
// is drawn by hand, so every screenshot is a true render of the game.

import { bodyPosition, findBody, totalScience } from './sector.js';
import { addLog } from './expedition.js';

export const SHOT_NAMES = ['cover', 'survey', 'map', 'report'];

function revealNear(state, systemIndex, count) {
  const system = state.sector.systems[systemIndex];
  let n = 0;
  for (const body of system.bodies) {
    if (n >= count) break;
    if (body.kind === 'belt') continue;
    body.revealed = true;
    n++;
  }
}

function parkBeside(state, systemIndex, bodyIndex, gap) {
  const system = state.sector.systems[systemIndex];
  const body = system.bodies[bodyIndex];
  const pos = bodyPosition(system, body, state.time);
  state.ship.x = pos.x + body.size + gap;
  state.ship.y = pos.y - 30;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.angle = Math.atan2(pos.y - state.ship.y, pos.x - state.ship.x);
  return { system, body, pos };
}

export function applyShot(state, shot) {
  state.time = 42;
  state.clock = 754;
  state.phase = 'play';
  state.started = true;

  if (shot === 'cover') {
    revealNear(state, 0, 4);
    revealNear(state, 1, 3);
    const { body } = parkBeside(state, 0, 0, 190);
    state.ship.vx = 26;
    state.ship.vy = -8;
    state.ship.thrusting = true;
    state.fuel = 78;
    state.hull = 92;
    state.supplies = 7;
    state.science = 34;
    state.salvage = 6;
    state.scanFlash = state.time - 0.45;
    state.log.length = 0;
    addLog(state, 'Surveyed ' + state.sector.systems[0].bodies[1].name + ': +14 science.');
    addLog(state, 'Scan complete: 4 contacts charted.');
    addLog(state, 'Two worlds charted in the ' + state.sector.systems[0].name + ' system.');
    addLog(state, 'Derelict hulk found drifting near ' + state.sector.systems[1].name + '.');
    addLog(state, 'Autopilot: arrived at ' + body.name + '.');
    return;
  }

  if (shot === 'survey') {
    revealNear(state, 1, 4);
    const system = state.sector.systems[1];
    const body = system.bodies[1];
    // Swing the world to the bottom of its orbit so it sits in clear
    // space, well inside the frame, at the staged moment.
    body.angle = Math.PI * 0.5 - body.orbitSpeed * state.time;
    const pos = bodyPosition(system, body, state.time);
    // Park the ship just off the world, inside survey range, so the
    // planet, its ring and its name sit in clear space right of centre.
    state.ship.x = pos.x - 72;
    state.ship.y = pos.y + 48;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(pos.y - state.ship.y, pos.x - state.ship.x);
    body.revealed = true;
    state.surveyTarget = body.id;
    state.surveyProgress = 0.62;
    state.fuel = 64;
    state.hull = 88;
    state.supplies = 8;
    state.science = 52;
    state.salvage = 6;
    state.log.length = 0;
    addLog(state, 'Holding station beside ' + body.name + '.');
    addLog(state, 'Survey instruments running — keep speed low.');
    addLog(state, 'Scan complete: 3 contacts charted.');
    addLog(state, system.name + ' system: 1 of 3 worlds surveyed.');
    return;
  }

  if (shot === 'map') {
    for (let i = 0; i < state.sector.systems.length; i++) revealNear(state, i, 2);
    state.sector.systems[0].bodies.forEach((b) => { if (b.science > 0) b.surveyed = true; });
    state.sector.systems[1].bodies.forEach((b) => { if (b.science > 0) b.surveyed = true; });
    state.fuel = 71;
    state.hull = 90;
    state.supplies = 6;
    state.science = 61;
    state.salvage = 12;
    state.beaconKnown = true;
    // Park the ship in open water between systems so its marker
    // does not sit on top of a system node.
    state.ship.x = 1500;
    state.ship.y = 1250;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.log.length = 0;
    addLog(state, 'Triangulation complete: the Beacon is in the far system.');
    addLog(state, 'Plotting a course for the far system.');
    state.phase = 'map';
    return;
  }

  if (shot === 'report') {
    for (const system of state.sector.systems) {
      for (const body of system.bodies) {
        if (body.science > 0) body.revealed = true;
      }
    }
    // Six systems fully surveyed, matching the report's own figures.
    for (let i = 0; i < 6; i++) {
      for (const body of state.sector.systems[i].bodies) {
        if (body.science > 0) body.surveyed = true;
      }
    }
    const beacon = findBody(state.sector, state.sector.beaconBodyId);
    if (beacon) beacon.body.surveyed = true;
    state.science = 132;
    state.salvage = 18;
    state.fuel = 41;
    state.hull = 76;
    state.supplies = 2;
    state.clock = 1847;
    state.log.length = 0;
    addLog(state, 'Surveyed ' + (beacon ? beacon.body.name : 'the Beacon') + ': +40 science.');
    addLog(state, 'Six systems fully surveyed. The way home is lit.');
    addLog(state, 'Triangulation complete: the Beacon is in the far system.');
    state.outcome = {
      won: true,
      reason: 'beacon',
      text: 'You surveyed the Beacon and lit the way home.',
      rating: 'A',
      science: 132,
      salvage: 18,
      systems: 6,
      time: 1847,
      fuel: 41,
      hull: 76,
      totalScience: totalScience(state.sector),
    };
    state.phase = 'report';
    return;
  }
}
