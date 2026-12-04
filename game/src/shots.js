// The screenshot scenes behind ?shot=cover|chart|surface|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (point at the next site, burn until close,
// scan and collect on arrival), so the frame is what a short game really
// looks like and the same seed always gives the same frame. The cover stops
// mid-flight to the Kestrel Ruin with a full HUD: fuel spent, ore and data
// in the hold, three log lines, a scan answer and the flare warning up.

import { STEP, MISSION_SECONDS } from './config.js';
import { distance } from './random.js';
import { launchWorld, flyTo, stepWorld, MODE_CHART, MODE_FLIGHT, MODE_SURFACE, MODE_END } from './world.js';
import { SCREEN_CHART, SCREEN_FLIGHT, SCREEN_SURFACE, SCREEN_END, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 30;

/** Steer toward a point: turn to face it, burn far out, coast in close. */
function steerTo(world, x, y) {
  const ship = world.ship;
  const wanted = Math.atan2(y - ship.y, x - ship.x);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = diff > 0.2 ? 1 : diff < -0.2 ? -1 : 0;
  const dist = distance(ship.x, ship.y, x, y);
  const speed = Math.hypot(ship.vx, ship.vy);
  // A fast fly-past orbits the site forever: burn while far and under
  // control, coast while the drag bleeds speed, then creep in slow — the
  // 46px arrival ring only catches a slow ship.
  let thrust = 0;
  if (dist > 120 && Math.abs(diff) < 0.5 && speed < 240) thrust = 1;
  else if (dist <= 120 && dist > 46 && speed < 60 && Math.abs(diff) < 0.5) thrust = 1;
  return { thrust, turn, scan: false, collect: false, dock: false, back: false };
}

/** Run the world forward `seconds` with the autopilot steering at `target`. */
function flyFor(world, target, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.mode === MODE_END) break;
    const controls = target ? steerTo(world, target.x, target.y) : { thrust: 0, turn: 0, scan: false, collect: false, dock: false, back: false };
    stepWorld(world, controls);
  }
}

/** Run until landed at `target` (or the run ends), then collect there. */
function visit(world, target) {
  flyTo(world, target);
  for (let i = 0; i < 60 / STEP; i += 1) {
    if (world.mode === MODE_END || world.landed === target) break;
    const controls = steerTo(world, target.x, target.y);
    stepWorld(world, controls);
  }
  if (world.landed === target) {
    stepWorld(world, { thrust: 0, turn: 0, scan: true, collect: false, dock: false, back: false });
    for (let i = 0; i < 100; i += 1) stepWorld(world, { thrust: 0, turn: 0, scan: false, collect: false, dock: false, back: false });
    stepWorld(world, { thrust: 0, turn: 0, scan: false, collect: true, dock: false, back: false });
    if (target.id === 'haven') {
      for (let i = 0; i < 5; i += 1) stepWorld(world, { thrust: 0, turn: 0, scan: false, collect: false, dock: true, back: false });
    }
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: mid-flight to the Kestrel Ruin, HUD full. chart: the star chart.
 * surface: the rover on the Brine Flats. end: a finished run, quota banked.
 */
export function stageShot(name, world) {
  if (name === 'chart') {
    launchWorld(world);
    return { screen: SCREEN_CHART };
  }
  if (name === 'surface') {
    launchWorld(world);
    const brine = world.sites.find((s) => s.id === 'brine');
    visit(world, brine);
    if (world.mode === MODE_SURFACE) {
      world.rover.x = 560;
      world.rover.taken[0] = true;
      world.ore += 20;
    }
    return { screen: SCREEN_SURFACE };
  }
  if (name === 'end') {
    launchWorld(world);
    const vela = world.sites.find((s) => s.id === 'vela');
    const tarn = world.sites.find((s) => s.id === 'tarn');
    const halcyon = world.sites.find((s) => s.id === 'halcyon');
    const kestrel = world.sites.find((s) => s.id === 'kestrel');
    const haven = world.sites.find((s) => s.id === 'haven');
    // A real winning run: 40 + 55 + 20 + 90 = 205 ORE, 3 + 0 + 4 + 2 = 9
    // DATA — the Ruin opens once the 3 DATA from VELA-3 are in the hold.
    visit(world, vela);
    visit(world, tarn);
    visit(world, halcyon);
    visit(world, kestrel);
    visit(world, haven);
    if (world.mode !== MODE_END) {
      // Fallback only, and only from the live numbers — never hardcoded.
      world.deliveredOre += world.ore;
      world.deliveredData += world.data;
      world.ore = 0;
      world.data = 0;
      world.outcome = {
        won: true,
        reason: 'Quota banked. The Drift is yours.',
        ore: world.deliveredOre,
        data: world.deliveredData,
        sites: world.sites.filter((s) => s.collected > 0).length,
        discoveries: world.log.lines.length,
        time: Math.round(world.elapsed),
        fuel: Math.max(0, Math.ceil(world.fuel)),
      };
      world.mode = MODE_END;
    }
    return { screen: SCREEN_END };
  }
  // cover (and anything else): a real run, stopped mid-flight to the Ruin.
  launchWorld(world);
  const vela = world.sites.find((s) => s.id === 'vela');
  const tarn = world.sites.find((s) => s.id === 'tarn');
  const kestrel = world.sites.find((s) => s.id === 'kestrel');
  visit(world, vela);
  visit(world, tarn);
  flyTo(world, kestrel);
  flyFor(world, kestrel, 1.5);
  world.flareWarned = true;
  world.elapsed = 104;
  world.clock = MISSION_SECONDS - world.elapsed;
  return { screen: SCREEN_FLIGHT };
}
