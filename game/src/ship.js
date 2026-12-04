// Starlight Survey — the survey ship: thrust, drift and fuel.
// One job: the ship's flight model and nothing else.

import { CONFIG } from './config.js';

/** A fresh ship, docked at the home station, facing the open map. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: 0,
    fuel: CONFIG.fuelMax,
    thrusting: false,
    braking: false,
    turning: 0,
    flame: 0,
  };
}

/**
 * Step the ship one frame. Thrust accelerates along the nose and burns fuel;
 * without thrust the ship keeps its velocity and slowly drags, so every burn
 * is a commitment. Turning is free. Returns true while the engine is lit.
 */
export function updateShip(ship, input, dt, world) {
  ship.thrusting = false;
  ship.braking = false;
  ship.turning = 0;

  if (input.left) {
    ship.angle -= CONFIG.turnRate * dt;
    ship.turning = -1;
  }
  if (input.right) {
    ship.angle += CONFIG.turnRate * dt;
    ship.turning = 1;
  }

  const hasFuel = ship.fuel > 0;
  if (input.thrust && hasFuel) {
    ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt);
    ship.thrusting = true;
    ship.flame = 1;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 4);
  }

  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, CONFIG.brakeAccel * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
    ship.braking = true;
  }

  // Gentle drag so the ship settles instead of drifting forever.
  const dragFactor = Math.max(0, 1 - CONFIG.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;

  // Cap speed so the map stays readable.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge pushes back: a soft wall, not a crash.
  const margin = 60;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > world.width - margin) { ship.x = world.width - margin; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > world.height - margin) { ship.y = world.height - margin; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // A dead stick: with no fuel the ship cannot steer either.
  if (!hasFuel) ship.turning = 0;

  return ship.thrusting;
}

/** Current speed in world units per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Out of fuel and barely moving: stranded, the run is effectively over. */
export function shipStranded(ship) {
  return ship.fuel <= 0 && shipSpeed(ship) < 8;
}
