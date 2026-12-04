// The survey ship SS Meridian: Newtonian thrust and drift, with an autopilot
// that flies a plotted waypoint so the player can plan routes, not babysit.

import { clamp, turnDelta } from './rng.js';

export const SHIP = {
  thrustAccel: 170,
  turnRate: 3.4,
  maxSpeed: 330,
  brakeRate: 0.9,
};

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    braking: false,
    waypoint: null,
    autopilot: false,
    flame: 0,
    trail: [],
  };
}

export function shipUpdate(ship, input, dt) {
  let thrust = false;
  let turn = 0;

  if (ship.autopilot && ship.waypoint) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const d = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    const delta = turnDelta(ship.angle, want);
    const maxTurn = SHIP.turnRate * dt;
    ship.angle += clamp(delta, -maxTurn, maxTurn);
    if (d < 26) {
      ship.waypoint = null;
      ship.autopilot = false;
    } else if (Math.abs(delta) < 0.5) {
      thrust = true;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed * 0.85 && d < 220) thrust = false;
    }
  } else {
    if (input.left) turn -= 1;
    if (input.right) turn += 1;
    ship.angle += turn * SHIP.turnRate * dt;
    thrust = input.thrust;
    if (input.brake) {
      ship.vx *= Math.pow(SHIP.brakeRate, dt * 60);
      ship.vy *= Math.pow(SHIP.brakeRate, dt * 60);
    }
  }

  if (thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.flame = Math.min(1, ship.flame + dt * 8);
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 5);
  }

  // Gentle drag keeps drift readable without killing momentum.
  const drag = Math.pow(0.995, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.thrusting = thrust;

  // Engine trail for the drift to be seen, not just felt.
  ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
  if (ship.trail.length > 26) ship.trail.shift();
  for (const t of ship.trail) t.life -= dt;
  ship.trail = ship.trail.filter((t) => t.life > 0);
}

export function stopShip(ship) {
  ship.vx = 0;
  ship.vy = 0;
  ship.waypoint = null;
  ship.autopilot = false;
}
