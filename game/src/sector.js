// The Veil Sector: eight star systems, their planets, anomalies and asteroid
// belts, all drawn from one seed. Same seed, same sector, every expedition.

import { makeRng, clamp } from './rng.js';
import {
  SYSTEM_NAMES,
  STAR_NAMES,
  PLANET_SUFFIXES,
  PLANET_TYPES,
  ANOMALY_DEFS,
} from './names.js';

export const SECTOR_W = 6400;
export const SECTOR_H = 4400;

const STAR_COLORS = [
  { core: '#fff3c4', glow: '#ffd76a' },
  { core: '#ffe9b8', glow: '#ff9d4d' },
  { core: '#e8f2ff', glow: '#9cc8ff' },
  { core: '#ffd9c4', glow: '#ff7a5c' },
  { core: '#fff8e0', glow: '#ffe27a' },
  { core: '#e0f0ff', glow: '#7ab8ff' },
  { core: '#ffe2b8', glow: '#ffab5c' },
  { core: '#f2e8ff', glow: '#b48cff' },
];

// Fixed layout anchors so the sector always reads as a journey: home at the
// left, the beacon system far to the right, the rest spread between.
const SYSTEM_ANCHORS = [
  { x: 700, y: 2200 },
  { x: 1750, y: 1050 },
  { x: 1900, y: 3300 },
  { x: 2950, y: 2050 },
  { x: 3100, y: 800 },
  { x: 4200, y: 3150 },
  { x: 4650, y: 1500 },
  { x: 5700, y: 2350 },
];

export function buildSector(seed) {
  const rng = makeRng(seed);
  const systems = SYSTEM_ANCHORS.map((anchor, i) => {
    const starColor = STAR_COLORS[i % STAR_COLORS.length];
    const planetCount = i === 0 ? 2 : rng.int(2, 4);
    const usedTypes = new Set();
    const planets = [];
    for (let p = 0; p < planetCount; p++) {
      let type = rng.pick(PLANET_TYPES);
      let guard = 0;
      while (usedTypes.has(type.key) && guard++ < 8) type = rng.pick(PLANET_TYPES);
      usedTypes.add(type.key);
      const orbit = 170 + p * rng.range(120, 170) + rng.range(0, 40);
      planets.push({
        id: `sys${i}-p${p}`,
        name: `${SYSTEM_NAMES[i]} ${PLANET_SUFFIXES[p]}`,
        system: i,
        type: type.key,
        label: type.label,
        colors: type.colors,
        blurb: type.blurb,
        baseSurvey: type.survey,
        orbit,
        orbitAngle: rng.range(0, Math.PI * 2),
        orbitSpeed: rng.range(0.008, 0.03) * (rng.chance(0.5) ? 1 : -1),
        radius: type.key === 'gas' || type.key === 'ringed' ? rng.range(42, 56) : rng.range(20, 34),
        ringed: type.key === 'ringed',
        moons: rng.chance(0.45) ? rng.int(1, 2) : 0,
        surveyed: false,
        scanned: false,
        value: type.survey + rng.int(0, 8),
        x: 0,
        y: 0,
      });
    }
    return {
      id: i,
      name: SYSTEM_NAMES[i],
      starName: STAR_NAMES[i],
      x: anchor.x + rng.range(-90, 90),
      y: anchor.y + rng.range(-90, 90),
      starRadius: rng.range(46, 62),
      starColor,
      planets,
      charted: false,
    };
  });

  // Anomalies are placed between systems so reaching one is a detour decision.
  const anomalies = ANOMALY_DEFS.map((def, i) => {
    const spots = [
      { x: 1350, y: 2150 },
      { x: 3600, y: 2050 },
      { x: 2500, y: 1400 },
      { x: 5100, y: 2900 },
    ];
    const spot = spots[i];
    return {
      id: `anom-${def.key}`,
      key: def.key,
      label: def.label,
      icon: def.icon,
      blurb: def.blurb,
      x: spot.x + rng.range(-80, 80),
      y: spot.y + rng.range(-80, 80),
      visited: false,
      pulse: rng.range(0, Math.PI * 2),
    };
  });

  // Asteroid belts: hazards strung across the busiest lanes.
  const asteroids = [];
  const beltCenters = [
    { x: 2400, y: 2600, n: 26 },
    { x: 3900, y: 1200, n: 22 },
    { x: 5100, y: 2050, n: 18 },
  ];
  for (const belt of beltCenters) {
    for (let i = 0; i < belt.n; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(0, 260);
      asteroids.push({
        x: clamp(belt.x + Math.cos(a) * r, 80, SECTOR_W - 80),
        y: clamp(belt.y + Math.sin(a) * r * 0.7, 80, SECTOR_H - 80),
        radius: rng.range(7, 20),
        angle: rng.range(0, Math.PI * 2),
        spin: rng.range(-0.4, 0.4),
        vx: rng.range(-6, 6),
        vy: rng.range(-6, 6),
        shade: rng.range(0.35, 0.75),
      });
    }
  }

  // Background stars and nebulae, fixed by the same seed.
  const stars = [];
  for (let i = 0; i < 520; i++) {
    stars.push({
      x: rng.range(0, SECTOR_W),
      y: rng.range(0, SECTOR_H),
      r: rng.range(0.5, 1.8),
      layer: rng.int(0, 2),
      twinkle: rng.range(0, Math.PI * 2),
      warm: rng.chance(0.25),
    });
  }
  const nebulae = [];
  const nebColors = ['64, 90, 180', '140, 70, 160', '40, 120, 130', '180, 90, 70'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng.range(300, SECTOR_W - 300),
      y: rng.range(300, SECTOR_H - 300),
      r: rng.range(320, 640),
      color: nebColors[i % nebColors.length],
      alpha: rng.range(0.05, 0.1),
    });
  }

  return {
    seed,
    width: SECTOR_W,
    height: SECTOR_H,
    systems,
    anomalies,
    asteroids,
    stars,
    nebulae,
    // The Beacon of the First Cartographers waits in the farthest system.
    beaconSystem: 7,
    beaconRevealed: false,
  };
}

// Advance every orbiting body by dt seconds of game time.
export function updateSector(sector, dt) {
  for (const system of sector.systems) {
    for (const planet of system.planets) {
      planet.orbitAngle += planet.orbitSpeed * dt;
      planet.x = system.x + Math.cos(planet.orbitAngle) * planet.orbit;
      planet.y = system.y + Math.sin(planet.orbitAngle) * planet.orbit;
    }
  }
  for (const a of sector.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    if (a.x < 40) a.x = SECTOR_W - 40;
    if (a.x > SECTOR_W - 40) a.x = 40;
    if (a.y < 40) a.y = SECTOR_H - 40;
    if (a.y > SECTOR_H - 40) a.y = 40;
  }
  for (const anom of sector.anomalies) anom.pulse += dt;
}

export function nearestSystem(sector, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of sector.systems) {
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}
