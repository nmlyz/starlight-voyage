// Flight physics: a survey ship with real drift.
// Thrust pushes, nothing stops you at once, and the autopilot flies the
// long legs so the pilot can watch the sky instead.

export const THRUST_ACCEL = 260;
export const MAX_SPEED = 340;
export const DRAG = 0.35;
export const BRAKE_DRAG = 2.4;
export const TURN_RATE = 3.4;

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    autopilot: null,
    trail: [],
  };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function turnToward(current, target, maxStep) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

// One physics step. input: { thrust, left, right, brake } in 0..1.
export function stepShip(ship, input, dt) {
  if (input.left) ship.angle -= TURN_RATE * dt;
  if (input.right) ship.angle += TURN_RATE * dt;

  let ax = 0;
  let ay = 0;
  if (ship.autopilot) {
    const steer = autopilotSteer(ship, dt);
    ax = steer.ax;
    ay = steer.ay;
    ship.angle = turnToward(ship.angle, steer.heading, TURN_RATE * dt);
    ship.thrusting = steer.thrust > 0.05;
  } else if (input.thrust) {
    ax = Math.cos(ship.angle) * THRUST_ACCEL;
    ay = Math.sin(ship.angle) * THRUST_ACCEL;
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }

  ship.vx += ax * dt;
  ship.vy += ay * dt;

  const drag = input.brake ? BRAKE_DRAG : DRAG;
  const damp = Math.max(0, 1 - drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;

  const speed = shipSpeed(ship);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  if (ship.thrusting) {
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
  }
  for (let i = ship.trail.length - 1; i >= 0; i--) {
    ship.trail[i].life -= dt;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }
  if (ship.trail.length > 40) ship.trail.splice(0, ship.trail.length - 40);
}

// Autopilot: point at the target, burn while far and off-axis, coast in.
export function autopilotSteer(ship, dt) {
  const target = ship.autopilot;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const heading = Math.atan2(dy, dx);
  const speed = shipSpeed(ship);

  let thrust = 0;
  if (dist > 26) {
    const want = Math.min(MAX_SPEED * 0.85, dist * 0.9);
    const along = ship.vx * Math.cos(heading) + ship.vy * Math.sin(heading);
    if (along < want) thrust = 1;
    if (dist < 120 && speed > 90) thrust = 0;
  }
  const ax = Math.cos(heading) * THRUST_ACCEL * thrust;
  const ay = Math.sin(heading) * THRUST_ACCEL * thrust;
  return { ax, ay, heading, thrust, dist };
}

export function autopilotArrived(ship) {
  if (!ship.autopilot) return false;
  const dist = distance(ship.x, ship.y, ship.autopilot.x, ship.autopilot.y);
  return dist < 30 && shipSpeed(ship) < 60;
}

export function clampToSector(ship, width, height, margin) {
  let hit = false;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.4; hit = true; }
  if (ship.x > width - margin) { ship.x = width - margin; ship.vx = -Math.abs(ship.vx) * 0.4; hit = true; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.4; hit = true; }
  if (ship.y > height - margin) { ship.y = height - margin; ship.vy = -Math.abs(ship.vy) * 0.4; hit = true; }
  return hit;
}
