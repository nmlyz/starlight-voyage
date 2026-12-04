// The sector: eight star systems grown from one seed.
// Same seed, same stars, same worlds, same wreckage — always.

import { hashSeed, makeRng, range, rangeInt, pick, chance, shuffle } from './random.js';
import { makeSystemName, worldName, pickStarKind, pickWorldKind } from './names.js';

export const SECTOR_SEED_TEXT = 'starlight-voyage-1';
export const SECTOR_WIDTH = 4400;
export const SECTOR_HEIGHT = 3000;
export const SYSTEM_COUNT = 8;
export const BEACON_SYSTEM_INDEX = 7;

// Hand-placed anchor points; the seed only jitters them, so the sector
// keeps its shape while every detail inside it changes with the seed.
const ANCHORS = [
  { x: 620, y: 620 },
  { x: 1520, y: 520 },
  { x: 2420, y: 660 },
  { x: 3320, y: 560 },
  { x: 820, y: 1760 },
  { x: 1720, y: 1960 },
  { x: 2620, y: 1780 },
  { x: 3620, y: 2260 },
];

export function buildSector(seedText) {
  const seed = hashSeed(seedText || SECTOR_SEED_TEXT);
  const rng = makeRng(seed);
  const systems = [];

  for (let i = 0; i < SYSTEM_COUNT; i++) {
    const anchor = ANCHORS[i];
    const system = {
      id: 'sys-' + i,
      index: i,
      name: makeSystemName(rng, i),
      x: anchor.x + range(rng, -70, 70),
      y: anchor.y + range(rng, -60, 60),
      star: null,
      bodies: [],
      surveyed: false,
    };
    const starKind = pickStarKind(rng);
    system.star = {
      kind: starKind.kind,
      label: starKind.label,
      color: starKind.color,
      glow: starKind.glow,
      radius: range(rng, 44, 62),
    };

    const planetCount = rangeInt(rng, 2, 4);
    let orbit = range(rng, 190, 230);
    for (let p = 0; p < planetCount; p++) {
      orbit += range(rng, 95, 150);
      const worldKind = pickWorldKind(rng);
      const body = {
        id: system.id + '-b' + p,
        systemId: system.id,
        kind: 'planet',
        worldKind: worldKind.kind,
        label: worldKind.label,
        name: worldName(system.name, p),
        orbit,
        angle: range(rng, 0, Math.PI * 2),
        orbitSpeed: range(rng, 0.008, 0.02) * (chance(rng, 0.5) ? 1 : -1),
        size: range(rng, 14, 30),
        colors: worldKind.colors,
        science: rangeInt(rng, worldKind.science[0], worldKind.science[1]),
        surveyed: false,
        revealed: false,
        moon: null,
      };
      if (chance(rng, 0.45)) {
        body.moon = {
          name: body.name + ' moon',
          orbit: body.size + range(rng, 16, 26),
          angle: range(rng, 0, Math.PI * 2),
          speed: range(rng, 0.15, 0.4),
          size: range(rng, 4, 7),
          color: '#c8ccd4',
        };
      }
      system.bodies.push(body);
    }
    systems.push(system);
  }

  // Anomalies: one per chosen system, placed off the planet lanes.
  placeAnomaly(systems[1], rng, 'derelict', 640, 1.1);
  placeAnomaly(systems[5], rng, 'derelict', 700, 2.4);
  placeAnomaly(systems[3], rng, 'signal', 610, 4.0);
  placeAnomaly(systems[6], rng, 'ruins', 660, 5.2);
  placeBelt(systems[2], rng);
  placeBelt(systems[4], rng);

  // The Beacon waits in the far system, past every other star.
  const beaconSystem = systems[BEACON_SYSTEM_INDEX];
  beaconSystem.bodies.push({
    id: beaconSystem.id + '-beacon',
    systemId: beaconSystem.id,
    kind: 'beacon',
    worldKind: 'beacon',
    label: 'The Beacon',
    name: 'Beacon of ' + beaconSystem.name,
    orbit: 430,
    angle: 2.6,
    orbitSpeed: 0.006,
    size: 26,
    colors: ['#ffd94d', '#fff3b0', '#e8a81a'],
    science: 40,
    surveyed: false,
    revealed: false,
    moon: null,
  });

  // Background stars, fixed to the sector so the sky never shifts.
  const sky = [];
  for (let i = 0; i < 320; i++) {
    sky.push({
      x: rng() * SECTOR_WIDTH,
      y: rng() * SECTOR_HEIGHT,
      size: range(rng, 0.6, 2.2),
      phase: range(rng, 0, Math.PI * 2),
      warm: chance(rng, 0.25),
    });
  }

  return {
    seedText: seedText || SECTOR_SEED_TEXT,
    seed,
    width: SECTOR_WIDTH,
    height: SECTOR_HEIGHT,
    systems,
    sky,
    beaconSystemId: beaconSystem.id,
    beaconBodyId: beaconSystem.id + '-beacon',
  };
}

function placeAnomaly(system, rng, kind, orbit, angle) {
  const titles = {
    derelict: 'Drifting hulk',
    signal: 'Uncharted signal',
    ruins: 'Old ruins',
  };
  system.bodies.push({
    id: system.id + '-' + kind,
    systemId: system.id,
    kind,
    worldKind: kind,
    label: titles[kind],
    name: titles[kind] + ' · ' + system.name,
    orbit,
    angle,
    orbitSpeed: 0.004,
    size: kind === 'ruins' ? 22 : 18,
    colors: kind === 'derelict' ? ['#8a94a8', '#5a6478', '#b8c0d0']
      : kind === 'signal' ? ['#7fe8d0', '#2fb89f', '#c8fff2']
      : ['#d0a05a', '#8f6a2a', '#e8c88f'],
    science: kind === 'derelict' ? 6 : kind === 'signal' ? 12 : 25,
    surveyed: false,
    revealed: false,
    moon: null,
  });
}

function placeBelt(system, rng) {
  const rocks = [];
  for (let i = 0; i < 90; i++) {
    rocks.push({
      angle: rng() * Math.PI * 2,
      offset: range(rng, -34, 34),
      size: range(rng, 3, 9),
      shade: range(rng, 0.35, 0.8),
    });
  }
  system.bodies.push({
    id: system.id + '-belt',
    systemId: system.id,
    kind: 'belt',
    worldKind: 'belt',
    label: 'Asteroid belt',
    name: 'Belt of ' + system.name,
    orbit: range(rng, 560, 640),
    angle: 0,
    orbitSpeed: 0,
    size: 0,
    colors: ['#9a8a7a', '#7a6a5a', '#b8a894'],
    science: 0,
    surveyed: false,
    revealed: false,
    moon: null,
    rocks,
  });
}

export function bodyPosition(system, body, time) {
  const angle = body.angle + body.orbitSpeed * time;
  return {
    x: system.x + Math.cos(angle) * body.orbit,
    y: system.y + Math.sin(angle) * body.orbit,
  };
}

export function moonPosition(system, body, time) {
  const p = bodyPosition(system, body, time);
  const angle = body.moon.angle + body.moon.speed * time;
  return {
    x: p.x + Math.cos(angle) * body.moon.orbit,
    y: p.y + Math.sin(angle) * body.moon.orbit,
  };
}

export function surveyableBodies(system) {
  return system.bodies.filter((b) => b.science > 0);
}

export function systemSurveyed(system) {
  const list = surveyableBodies(system);
  return list.length > 0 && list.every((b) => b.surveyed);
}

export function countSurveyedSystems(sector) {
  return sector.systems.filter((s) => systemSurveyed(s)).length;
}

export function findBody(sector, bodyId) {
  for (const system of sector.systems) {
    const found = system.bodies.find((b) => b.id === bodyId);
    if (found) return { system, body: found };
  }
  return null;
}

export function findSystem(sector, systemId) {
  return sector.systems.find((s) => s.id === systemId) || null;
}

export function totalScience(sector) {
  let sum = 0;
  for (const system of sector.systems) {
    for (const body of system.bodies) sum += body.science;
  }
  return sum;
}

export function sectorToJson(sector) {
  return JSON.stringify(sector, (key, value) => {
    if (key === 'rocks') return value.length;
    return value;
  });
}
