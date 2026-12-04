// Starlight Survey — shared tuning numbers and fiction data.
// One job: every constant the rest of the game reads, in one place.

export const CONFIG = {
  // Canvas the game draws into (CSS scales it to the window).
  viewWidth: 1280,
  viewHeight: 720,

  // The star map is much bigger than one screen; the camera follows the ship.
  worldWidth: 5200,
  worldHeight: 3600,

  // Ship flight model.
  thrustAccel: 260,
  maxSpeed: 340,
  drag: 0.35,
  brakeAccel: 320,
  turnRate: 4.4,

  // Fuel economy: thrust burns fuel, and every decision spends some.
  fuelMax: 100,
  fuelBurnPerSecond: 5.2,
  fuelScanCost: 3,
  fuelMineCost: 4,
  fuelRefillCost: 12,

  // Scan and mining reach, in world units.
  scanRange: 260,
  dockRange: 150,

  // Time: one sol passes every 40 seconds of flight.
  secondsPerSol: 40,

  // Starting wallet.
  startCredits: 40,

  // Cargo hold: the ship can carry this many units before it must sell.
  cargoMax: 12,

  // Survey data is worth credits at the station too: one scan, one payout.
  scanDataValue: 8,

  // Deterministic world seed so every run maps the same sector.
  worldSeed: 20261204,
};

export const PALETTE = {
  spaceTop: '#050914',
  spaceBottom: '#0b1030',
  hudPanel: 'rgba(6, 14, 28, 0.78)',
  hudBorder: 'rgba(120, 190, 255, 0.35)',
  hudText: '#cfe8ff',
  hudDim: '#7fa8cc',
  accent: '#ffd166',
  good: '#7dff9e',
  warn: '#ff9d5c',
  bad: '#ff6b6b',
  scanRing: 'rgba(125, 255, 158, 0.55)',
  routeLine: 'rgba(255, 209, 102, 0.65)',
};

// Planet kinds: what a surveyor finds on each, and what it is worth.
export const PLANET_TYPES = {
  terran: { label: 'Terran World', base: '#3f8f5f', dark: '#1d4d33', light: '#8fd6a8', resource: 'Biomass', value: 18 },
  desert: { label: 'Desert World', base: '#c98f4a', dark: '#7a4d1d', light: '#f0c98a', resource: 'Rare Ore', value: 16 },
  gas: { label: 'Gas Giant', base: '#b98ad4', dark: '#5e3a7a', light: '#e3c2f2', resource: 'Helium-3', value: 22 },
  ice: { label: 'Ice World', base: '#9fd4e8', dark: '#3d6f8f', light: '#dff4ff', resource: 'Water Ice', value: 14 },
  volcanic: { label: 'Volcanic World', base: '#d4552f', dark: '#6e1f0e', light: '#ff9d5c', resource: 'Magma Ore', value: 20 },
  ocean: { label: 'Ocean World', base: '#2f7fd4', dark: '#123f7a', light: '#7fc4f2', resource: 'Plankton Bloom', value: 17 },
  barren: { label: 'Barren Rock', base: '#8a8f96', dark: '#4a4d52', light: '#c9ced4', resource: 'Iron Ore', value: 10 },
  anomaly: { label: 'Anomaly', base: '#e86fd4', dark: '#7a2f6e', light: '#ffb3ef', resource: 'Xenocrystal', value: 30 },
};

// Prices the home station pays for one unit of cargo.
export const CARGO_PRICES = {
  'Helium-3': 14,
  'Rare Ore': 12,
  'Magma Ore': 13,
  'Xenocrystal': 26,
  'Water Ice': 9,
  'Iron Ore': 7,
  Biomass: 11,
  'Plankton Bloom': 10,
};
