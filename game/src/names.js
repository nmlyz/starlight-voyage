// Name banks for the Veil Sector: every system, planet and discovery is named
// from these lists, so the sector reads as a place with a history, not a grid.

export const SYSTEM_NAMES = [
  'Thessa', 'Kaveri', 'Ostro', 'Mirell', 'Sable Reach', 'Ilyra', 'Dunharrow', "Veyl's End",
];

export const STAR_NAMES = [
  'Thessa Prime', 'Kaveri', 'Ostro', 'Mirell', 'Sable', 'Ilyra', 'Dunharrow', 'Veyl',
];

export const PLANET_SUFFIXES = ['I', 'II', 'III', 'IV', 'V'];

export const PLANET_TYPES = [
  {
    key: 'ocean',
    label: 'Ocean World',
    colors: ['#1d6fb8', '#2f9be8', '#0d4d85', '#7fd4ff'],
    survey: 22,
    blurb: 'liquid water under a thin sky — the surveyor’s prize',
  },
  {
    key: 'terran',
    label: 'Terran World',
    colors: ['#3f8f4f', '#7ec850', '#2c6b3a', '#cfe8a8'],
    survey: 26,
    blurb: 'green continents, breathable air, open ground',
  },
  {
    key: 'desert',
    label: 'Desert World',
    colors: ['#c98f3d', '#e8b96a', '#8a5a1d', '#f2d49b'],
    survey: 16,
    blurb: 'dunes to the horizon, old riverbeds, dry wind',
  },
  {
    key: 'ice',
    label: 'Ice World',
    colors: ['#bcd8e8', '#e8f4fa', '#7fa8c0', '#ffffff'],
    survey: 18,
    blurb: 'a frozen ocean with warm vents underneath',
  },
  {
    key: 'volcanic',
    label: 'Volcanic World',
    colors: ['#8a2f1d', '#d8542f', '#3d1408', '#ffb347'],
    survey: 20,
    blurb: 'fresh lava fields, sulphur skies, restless ground',
  },
  {
    key: 'gas',
    label: 'Gas Giant',
    colors: ['#c9a35f', '#e8cf8f', '#8a6a2f', '#f2e2b8'],
    survey: 14,
    blurb: 'banded clouds a thousand kilometres deep',
  },
  {
    key: 'barren',
    label: 'Barren World',
    colors: ['#8d8d94', '#b8b8c0', '#55555e', '#d8d8de'],
    survey: 10,
    blurb: 'cratered rock, thin air, long silence',
  },
  {
    key: 'ringed',
    label: 'Ringed Giant',
    colors: ['#a8875f', '#d8b98a', '#6b4d2a', '#f0d9a8'],
    survey: 24,
    blurb: 'rings of bright ice, shepherd moons, deep gravity',
  },
];

export const ANOMALY_DEFS = [
  {
    key: 'derelict',
    label: 'Derelict — SS Kestrel',
    icon: 'derelict',
    blurb: 'a lost survey ship, cold and dark, tanks half full',
  },
  {
    key: 'ruins',
    label: 'Ruins of the First Cartographers',
    icon: 'ruins',
    blurb: 'stone arcs older than any chart, humming faintly',
  },
  {
    key: 'comet',
    label: 'Comet Halcyon',
    icon: 'comet',
    blurb: 'a bright wanderer, rich in water ice and metals',
  },
  {
    key: 'signal',
    label: 'The Long Signal',
    icon: 'signal',
    blurb: 'a repeating pulse from beyond the sector rim',
  },
];

export const DISCOVERY_LINES = [
  'strange tides pull at the instruments',
  'the spectroscope finds something no chart mentions',
  'old stone, older than the expedition itself',
  'a signal answers the scan, then goes quiet',
  'the crew logs it twice, just to be sure',
  'dust here remembers a sea',
  'the readings do not match any known world',
  'something below the ice is warm',
];
