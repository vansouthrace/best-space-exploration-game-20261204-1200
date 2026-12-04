// Starlight Survey — the sector: a seeded star map of planets and sites.
// One job: build the world (planets, station, stars) from a seed, nothing else.

import { CONFIG, PLANET_TYPES } from './config.js';

/** Small deterministic PRNG (mulberry32) so the map is the same every run. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLANET_NAMES = [
  'Veyra', 'Kolto', 'Ishara', 'Dren', 'Moth', 'Talos',
  'Nerys', 'Quill', 'Boreas', 'Sable', 'Yara', 'Pell',
];

const PLANET_KINDS = [
  'terran', 'desert', 'gas', 'ice', 'volcanic',
  'ocean', 'barren', 'anomaly', 'gas', 'ice', 'desert', 'terran',
];

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Build the sector: nine planets spread across the map, the home station
 * near the left edge, and a field of background stars. Planets are placed
 * far enough apart that a route between any two is a real decision.
 */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const planets = [];
  const placed = [{ x: 420, y: CONFIG.worldHeight / 2 }];

  for (let i = 0; i < 9; i++) {
    let x = 0;
    let y = 0;
    let ok = false;
    let tries = 0;
    while (!ok && tries < 200) {
      tries++;
      x = 700 + rng() * (CONFIG.worldWidth - 1100);
      y = 300 + rng() * (CONFIG.worldHeight - 600);
      ok = placed.every((p) => dist(x, y, p.x, p.y) > 620);
    }
    placed.push({ x, y });
    const kind = PLANET_KINDS[i];
    const type = PLANET_TYPES[kind];
    const amount = 2 + Math.floor(rng() * 3);
    planets.push({
      id: i,
      name: PLANET_NAMES[i],
      kind,
      label: type.label,
      x,
      y,
      radius: kind === 'gas' ? 78 : 46 + rng() * 26,
      color: type.base,
      dark: type.dark,
      light: type.light,
      resource: type.resource,
      resourceAmount: amount,
      resourceValue: type.value,
      ring: kind === 'gas' || rng() < 0.18,
      scanned: false,
      mined: 0,
      moons: kind === 'gas' ? 2 : rng() < 0.4 ? 1 : 0,
      spin: rng() * Math.PI * 2,
    });
  }

  // Background stars: three parallax layers, fixed in world space.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng() * CONFIG.worldWidth,
      y: rng() * CONFIG.worldHeight,
      layer: 1 + Math.floor(rng() * 3),
      size: 0.6 + rng() * 1.6,
      twinkle: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }

  // Drifting asteroid clusters: free ore for a pilot who stops to look.
  const asteroids = [];
  for (let i = 0; i < 5; i++) {
    const cx = 900 + rng() * (CONFIG.worldWidth - 1600);
    const cy = 300 + rng() * (CONFIG.worldHeight - 600);
    for (let j = 0; j < 4; j++) {
      asteroids.push({
        x: cx + (rng() - 0.5) * 220,
        y: cy + (rng() - 0.5) * 220,
        radius: 10 + rng() * 14,
        spin: rng() * Math.PI * 2,
        mined: false,
      });
    }
  }

  return {
    seed,
    width: CONFIG.worldWidth,
    height: CONFIG.worldHeight,
    station: { x: 420, y: CONFIG.worldHeight / 2, name: 'Hearth Station', radius: 34 },
    planets,
    stars,
    asteroids,
  };
}

/** The nearest planet to a point, with its distance, or null when none is close. */
export function nearestPlanet(world, x, y, maxRange) {
  let best = null;
  let bestD = maxRange;
  for (const p of world.planets) {
    const d = dist(x, y, p.x, p.y) - p.radius;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best === null ? null : { planet: best, edgeDistance: bestD };
}
