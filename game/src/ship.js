// The ship: thrust and drift you can see. The ship has a position, a
// velocity and a heading; thrust adds speed along the heading, drag bleeds a
// little off every second, and fuel pays for every second of thrust. There
// is no teleport and no free ride: a route costs what the map says, and a
// pilot who burns too hard strands the ship.

import { SHIP, FUEL } from './config.js';
import { clamp, distance } from './random.js';

/** Make a ship parked at Haven Dock, engines cold. */
export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    trail: [],
  };
}

/**
 * Steer one step. `thrust` is -1, 0 or 1 (brake, coast, burn); `turn` is
 * -1, 0 or 1 (left, straight, right). Returns the fuel burned this step.
 */
export function stepShip(ship, thrust, turn, step) {
  ship.angle += turn * 3.2 * step;
  ship.thrusting = thrust > 0;
  let burned = 0;
  if (thrust > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * step;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * step;
    burned += SHIP.burnThrust * step;
  } else if (thrust < 0) {
    ship.vx *= Math.pow(0.12, step);
    ship.vy *= Math.pow(0.12, step);
  }
  const keep = Math.pow(1 - SHIP.drag, step);
  ship.vx *= keep;
  ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * step, 24, 1256);
  ship.y = clamp(ship.y + ship.vy * step, 24, 696);
  if (speed > 12) {
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
    if (ship.trail.length > 42) ship.trail.shift();
  }
  for (const dot of ship.trail) dot.life -= step;
  ship.trail = ship.trail.filter((dot) => dot.life > 0);
  if (speed > 4) burned += SHIP.burnCruise * step;
  return burned;
}

/** Stop the ship dead (docking). */
export function dockShip(ship) {
  ship.vx = 0;
  ship.vy = 0;
  ship.thrusting = false;
  ship.trail.length = 0;
}

/** How far the ship is from a point. */
export function shipDistance(ship, x, y) {
  return distance(ship.x, ship.y, x, y);
}

/** Is the ship close enough to a site to land on it? */
export function canLand(ship, target) {
  return shipDistance(ship, target.x, target.y) <= SHIP.arriveRadius;
}

/** Is the ship close enough to a site to scan it? */
export function canScan(ship, target) {
  return shipDistance(ship, target.x, target.y) <= SHIP.scanRadius;
}

/** The ship's heading, for the little direction needle on the chart. */
export function shipHeading(ship) {
  return ship.angle;
}

/** Fuel left, as a share of the tank, for the fuel bar. */
export function fuelShare(fuel) {
  return Math.max(0, Math.min(1, fuel / FUEL.max));
}
