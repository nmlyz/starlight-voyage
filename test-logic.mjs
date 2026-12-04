// Logic self-test for Starlight Voyage. Runs in Node, no browser needed:
//   node test-logic.mjs
// Exits non-zero on the first failure.

import { hashSeed, makeRng, range, pick } from './game/src/random.js';
import { buildSector, bodyPosition, systemSurveyed, countSurveyedSystems, findBody, totalScience } from './game/src/sector.js';
import { createShip, stepShip, shipSpeed, autopilotArrived, distance } from './game/src/physics.js';
import {
  createExpedition, startExpedition, scan, update, nearestSurveyable, restartExpedition,
  SURVEY_TIME,
} from './game/src/expedition.js';

let passed = 0;
function check(name, cond) {
  if (!cond) {
    console.error('FAIL: ' + name);
    process.exit(1);
  }
  passed++;
  console.log('ok: ' + name);
}

const idle = { isDown: () => false };

// --- random ---
check('hashSeed is stable', hashSeed('starlight-voyage-1') === hashSeed('starlight-voyage-1'));
check('hashSeed differs per text', hashSeed('a') !== hashSeed('b'));
{
  const a = makeRng(12345);
  const b = makeRng(12345);
  let same = true;
  for (let i = 0; i < 100; i++) if (a() !== b()) same = false;
  check('makeRng repeats its stream', same);
  check('makeRng stays in [0,1)', (() => { const r = makeRng(7); for (let i = 0; i < 1000; i++) { const v = r(); if (v < 0 || v >= 1) return false; } return true; })());
  check('range stays in bounds', (() => { const r = makeRng(9); for (let i = 0; i < 200; i++) { const v = range(r, 5, 9); if (v < 5 || v > 9) return false; } return true; })());
  check('pick returns a member', pick(makeRng(3), ['x', 'y']) !== undefined);
}

// --- sector ---
const sectorA = buildSector('starlight-voyage-1');
const sectorB = buildSector('starlight-voyage-1');
check('sector is deterministic', JSON.stringify(sectorA) === JSON.stringify(sectorB));
check('sector differs per seed', JSON.stringify(sectorA) !== JSON.stringify(buildSector('other-seed')));
check('sector has 8 systems', sectorA.systems.length === 8);
check('every system has a star and 2-4 planets', sectorA.systems.every((s) => s.star && s.bodies.filter((b) => b.kind === 'planet').length >= 2 && s.bodies.filter((b) => b.kind === 'planet').length <= 4));
check('beacon lives in the far system', sectorA.beaconSystemId === 'sys-7' && !!findBody(sectorA, sectorA.beaconBodyId));
check('beacon body is worth 40 science', findBody(sectorA, sectorA.beaconBodyId).body.science === 40);
check('sector holds anomalies', ['derelict', 'signal', 'ruins', 'belt'].every((k) => sectorA.systems.some((s) => s.bodies.some((b) => b.kind === k))));
check('total science is positive', totalScience(sectorA) > 200);
check('system names are distinct', new Set(sectorA.systems.map((s) => s.name)).size === 8);
check('body positions move with time', (() => {
  const s = sectorA.systems[0];
  const b = s.bodies[0];
  const p1 = bodyPosition(s, b, 0);
  const p2 = bodyPosition(s, b, 100);
  return distance(p1.x, p1.y, p2.x, p2.y) > 1;
})());

// --- physics ---
{
  const ship = createShip(0, 0);
  stepShip(ship, { thrust: true, left: false, right: false, brake: false }, 1);
  check('thrust accelerates the ship', shipSpeed(ship) > 100);
  const v1 = shipSpeed(ship);
  stepShip(ship, { thrust: false, left: false, right: false, brake: false }, 1);
  check('drag bleeds speed without thrust', shipSpeed(ship) < v1);
  const ship2 = createShip(0, 0);
  ship2.autopilot = { x: 500, y: 0 };
  for (let i = 0; i < 600; i++) stepShip(ship2, { thrust: false, left: false, right: false, brake: false }, 1 / 60);
  check('autopilot reaches its target', autopilotArrived(ship2) || distance(ship2.x, ship2.y, 500, 0) < 120);
  check('autopilot stays inside the speed cap', shipSpeed(ship2) <= 340.01);
}

// --- expedition ---
function freshExpedition() {
  const sector = buildSector('starlight-voyage-1');
  const state = createExpedition(sector);
  startExpedition(state);
  return state;
}

{
  const state = freshExpedition();
  check('expedition starts in play', state.phase === 'play');
  check('expedition starts with full budgets', state.fuel === 100 && state.hull === 100 && state.supplies === 10);
  const fuelBefore = state.fuel;
  const found = scan(state);
  check('scan costs fuel', state.fuel === fuelBefore - 3);
  check('scan reveals contacts in range', found > 0);
  check('scan cooldown blocks a second scan', scan(state) === 0);
}

function surveyBody(state, system, body) {
  // Hold station beside the body until its survey completes.
  const startScience = state.science;
  for (let i = 0; i < Math.ceil((SURVEY_TIME + 1) * 60); i++) {
    const pos = bodyPosition(system, body, state.time);
    state.ship.x = pos.x + body.size + 40;
    state.ship.y = pos.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    update(state, idle, 1 / 60);
    if (body.surveyed) break;
  }
  return state.science > startScience && body.surveyed;
}

{
  const state = freshExpedition();
  const system = state.sector.systems[0];
  const body = system.bodies.find((b) => b.kind === 'planet');
  const suppliesBefore = state.supplies;
  check('survey completes beside a world', surveyBody(state, system, body));
  check('survey pays science', state.science >= body.science);
  check('survey costs 1 supply', state.supplies === suppliesBefore - 1);
  check('nearest surveyable skips surveyed worlds', (() => {
    const near = nearestSurveyable(state);
    return !near || near.body.id !== body.id;
  })());
}

{
  // Triangulation: survey five whole systems, the Beacon is revealed.
  const state = freshExpedition();
  state.supplies = 99; // the test surveys far more than one expedition's stores allow
  for (let si = 0; si < 5; si++) {
    const system = state.sector.systems[si];
    for (const body of system.bodies.filter((b) => b.science > 0)) {
      if (!surveyBody(state, system, body)) throw new Error('survey failed in system ' + si);
    }
    check('system ' + si + ' counts as surveyed', systemSurveyed(system));
  }
  check('five systems surveyed', countSurveyedSystems(state.sector) === 5);
  check('triangulation reveals the Beacon', state.beaconKnown === true);
}

{
  // Winning: survey the Beacon.
  const state = freshExpedition();
  const found = findBody(state.sector, state.sector.beaconBodyId);
  found.body.revealed = true;
  check('beacon survey wins the expedition', surveyBody(state, found.system, found.body));
  check('outcome is a win', state.outcome && state.outcome.won === true);
  check('win carries a rating', ['S', 'A', 'B', 'C'].includes(state.outcome.rating));
  check('phase is report after the win', state.phase === 'report');
}

{
  // Losing on fuel.
  const state = freshExpedition();
  state.fuel = 0.05;
  const thrusting = { isDown: (k) => k === 'W' };
  for (let i = 0; i < 600 && !state.outcome; i++) update(state, thrusting, 1 / 60);
  check('empty fuel ends the expedition adrift', state.outcome && state.outcome.reason === 'adrift' && !state.outcome.won);
}

{
  // Losing on hull, via the belt.
  const state = freshExpedition();
  const system = state.sector.systems[2];
  const belt = system.bodies.find((b) => b.kind === 'belt');
  state.hull = 5;
  state.ship.x = system.x + belt.orbit;
  state.ship.y = system.y;
  update(state, idle, 1 / 60);
  check('belt impact can wreck the ship', state.outcome && state.outcome.reason === 'wrecked');
}

{
  // Corona skimming trades hull for fuel.
  const state = freshExpedition();
  const system = state.sector.systems[0];
  state.fuel = 50;
  state.ship.x = system.x + system.star.radius + 50;
  state.ship.y = system.y;
  const fuelBefore = state.fuel;
  const hullBefore = state.hull;
  for (let i = 0; i < 60; i++) update(state, idle, 1 / 60);
  check('skimming refuels', state.fuel > fuelBefore);
  check('skimming costs hull', state.hull < hullBefore);
  check('skimming is flagged', state.skimming === true);
}

{
  // Supplies running out ends the expedition.
  const state = freshExpedition();
  state.supplies = 0;
  update(state, idle, 1 / 60);
  check('no supplies ends the expedition', state.outcome && state.outcome.reason === 'supplies');
}

{
  // Restart clears the chart.
  const state = freshExpedition();
  const system = state.sector.systems[0];
  const body = system.bodies.find((b) => b.kind === 'planet');
  surveyBody(state, system, body);
  check('a world is marked surveyed before restart', body.surveyed === true);
  const again = restartExpedition(state);
  check('restart clears surveyed marks', body.surveyed === false);
  check('restart restores budgets', again.fuel === 100 && again.supplies === 10);
  check('restart is back in play', again.phase === 'play');
}

console.log('\n' + passed + ' checks passed.');
