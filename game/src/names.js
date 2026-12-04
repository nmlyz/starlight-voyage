// Names for the sector: star systems, worlds, and strange things found
// drifting between them. All invented; nothing borrowed from another game.

const SYSTEM_FIRST = [
  'Vel', 'Kes', 'Tha', 'Ond', 'Mir', 'Sol', 'Ash', 'Bel',
  'Cor', 'Dra', 'Fen', 'Hal', 'Ith', 'Jor', 'Kal', 'Lum',
];

const SYSTEM_SECOND = [
  'ara', 'eth', 'ora', 'in', 'a', 'is', 'ur', 'en',
  'ath', 'or', 'iel', 'an', 'ys', 'oth', 'ae', 'um',
];

const WORLD_KINDS = [
  { kind: 'garden', label: 'Garden world', colors: ['#5fb86a', '#3e8f5a', '#8fd0a0'], science: [12, 18] },
  { kind: 'ocean', label: 'Ocean world', colors: ['#3f7fd0', '#2b5ea8', '#7fb8e8'], science: [10, 16] },
  { kind: 'desert', label: 'Desert world', colors: ['#d0a05a', '#b0823e', '#e8c88f'], science: [8, 14] },
  { kind: 'ice', label: 'Ice world', colors: ['#bcd8e8', '#8fb8d0', '#e8f4fa'], science: [8, 13] },
  { kind: 'rocky', label: 'Rocky world', colors: ['#9a8a7a', '#7a6a5a', '#b8a894'], science: [6, 11] },
  { kind: 'lava', label: 'Volcanic world', colors: ['#d05a3a', '#8f2f1a', '#f08a5a'], science: [9, 15] },
  { kind: 'gas', label: 'Gas giant', colors: ['#d0b078', '#a8845a', '#e8d0a0'], science: [7, 12] },
  { kind: 'storm', label: 'Storm world', colors: ['#8a7fd0', '#5a4f9f', '#b8a8e8'], science: [9, 14] },
];

const STAR_KINDS = [
  { kind: 'amber', color: '#ffb347', glow: '#ff8c1a', label: 'Amber star' },
  { kind: 'white', color: '#f4f8ff', glow: '#cfe0ff', label: 'White star' },
  { kind: 'ember', color: '#ff7a4d', glow: '#e84a1a', label: 'Ember star' },
  { kind: 'teal', color: '#7fe8d0', glow: '#2fb89f', label: 'Teal star' },
  { kind: 'violet', color: '#c09ff0', glow: '#8a5fd0', label: 'Violet star' },
  { kind: 'gold', color: '#ffd94d', glow: '#e8a81a', label: 'Gold star' },
];

const ANOMALY_TITLES = {
  derelict: 'Drifting hulk',
  signal: 'Uncharted signal',
  ruins: 'Old ruins',
  belt: 'Asteroid belt',
  beacon: 'The Beacon',
};

export function makeSystemName(rng, index) {
  const first = SYSTEM_FIRST[index % SYSTEM_FIRST.length];
  const second = SYSTEM_SECOND[Math.floor(rng() * SYSTEM_SECOND.length)];
  return first + second;
}

export function worldName(systemName, orbit) {
  const letters = 'bcdefgh';
  return systemName + ' ' + letters[orbit % letters.length];
}

export function pickStarKind(rng) {
  return STAR_KINDS[Math.floor(rng() * STAR_KINDS.length)];
}

export function pickWorldKind(rng) {
  return WORLD_KINDS[Math.floor(rng() * WORLD_KINDS.length)];
}

export function anomalyTitle(kind) {
  return ANOMALY_TITLES[kind] || kind;
}

export function starKindLabel(kind) {
  const found = STAR_KINDS.find((s) => s.kind === kind);
  return found ? found.label : 'Star';
}

export function worldKindLabel(kind) {
  const found = WORLD_KINDS.find((w) => w.kind === kind);
  return found ? found.label : 'World';
}
