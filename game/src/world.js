// The world: one run of STARHAUL, from launch to the final screen. The
// world owns the ship, the sites, the fuel, the clock, the log and the
// rover, and it advances them all in fixed steps. Screens (title, chart,
// flight, surface, end) are modes of this one world, so a run is a single
// story: launch, pick a route, fly it, scan, haul, deliver, and — if the
// fuel and the clock hold — come home rich.
//
// The loop a run must complete: chart -> flight -> scan/collect -> chart ->
// dock to refuel and deliver -> repeat until the quota is banked. A
// discovery changes the next move: DATA from Vela-3 unlocks the Kestrel
// Ruin, and the far sites pay more than the near ones.

import { FIELD, STEP, MISSION_SECONDS, QUOTA, FUEL, SHIP, SCAN, FLARE, ROVER } from './config.js';
import { createRandom, clamp, distance, formatClock } from './random.js';
import { createSites, costTo, isUnlocked, siteYield } from './map.js';
import { createShip, stepShip, dockShip, canLand, canScan } from './ship.js';
import { createScanner, startScan, stepScan, blindScanner, scannerReady } from './scan.js';
import { createLog, logLine } from './log.js';

export const EVENT_NONE = 0;
export const EVENT_COLLECT = 1;
export const EVENT_SCAN_DONE = 2;
export const EVENT_OVER = 4;
export const EVENT_FLARE = 8;
export const EVENT_UNLOCK = 16;

export const MODE_TITLE = 'title';
export const MODE_CHART = 'chart';
export const MODE_FLIGHT = 'flight';
export const MODE_SURFACE = 'surface';
export const MODE_END = 'end';

/** Build a fresh world from a seed. Nothing has happened yet. */
export function createWorld(random) {
  const sites = createSites();
  const dock = sites[0];
  return {
    random,
    sites,
    ship: createShip(dock.x, dock.y),
    scanner: createScanner(),
    log: createLog(),
    fuel: FUEL.start,
    ore: 0,
    data: 0,
    deliveredOre: 0,
    deliveredData: 0,
    clock: MISSION_SECONDS,
    elapsed: 0,
    mode: MODE_TITLE,
    target: null,
    landed: null,
    flareWarned: false,
    flareHit: false,
    flareUntil: 0,
    rover: { x: 120, crystals: [420, 700, 980], taken: [false, false, false] },
    outcome: null,
    best: 0,
    stars: makeStars(random),
    nebulas: makeNebulas(random),
  };
}

/** The nebula clouds: big soft gradients behind everything, so the drift
 *  reads as a place and not an empty black sheet. Seeded, like the stars. */
function makeNebulas(random) {
  const colors = [
    [58, 44, 120],
    [16, 74, 74],
    [96, 32, 72],
    [90, 58, 20],
  ];
  const nebulas = [];
  for (let i = 0; i < 4; i += 1) {
    nebulas.push({
      x: 140 + random() * 1000,
      y: 110 + random() * 500,
      r: 320 + random() * 160,
      color: colors[i],
    });
  }
  return nebulas;
}

/** The starfield: fixed dots and slow dust, drawn behind everything. */
function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 220; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: 0.6 + random() * 1.8,
      tw: random() * Math.PI * 2,
    });
  }
  return stars;
}

/** Start over from the same seed: a new run, same drift. */
export function resetWorld(world) {
  const fresh = createWorld(world.random);
  Object.assign(world, fresh);
}

/** Seconds left on the mission clock, as M:SS. */
export function clockText(world) {
  return formatClock(world.clock);
}

/** Fuel left, whole number. */
export function fuelText(world) {
  return String(Math.max(0, Math.ceil(world.fuel)));
}

/** Is the run over? */
export function isOver(world) {
  return world.mode === MODE_END;
}

/** The quota, as a share banked, for the end screen. */
export function quotaShare(world) {
  return {
    ore: Math.min(1, world.deliveredOre / QUOTA.ore),
    data: Math.min(1, world.deliveredData / QUOTA.data),
  };
}

/** Leave the title screen and open the star chart. */
export function launchWorld(world) {
  world.mode = MODE_CHART;
  logLine(world.log, 'Launched from HAVEN DOCK. Quota: 200 ORE, 8 DATA.');
}

/** Pick a site on the chart and fly to it. Returns false when refused. */
export function flyTo(world, target) {
  if (!isUnlocked(target, world.data + world.deliveredData)) return false;
  const cost = costTo(world.ship, target);
  if (world.fuel < cost) return false;
  world.target = target;
  world.mode = MODE_FLIGHT;
  world.landed = null;
  return true;
}

/** Open the chart from flight (the ship holds position while planning). */
export function openChart(world) {
  if (world.mode !== MODE_FLIGHT && world.mode !== MODE_SURFACE) return;
  dockShip(world.ship);
  world.mode = MODE_CHART;
}

/** Land on the Brine Flats and drive the rover. */
function enterSurface(world, target) {
  world.mode = MODE_SURFACE;
  world.landed = target;
  world.rover = { x: 120, crystals: [420, 700, 980], taken: [false, false, false] };
  logLine(world.log, 'Rover down on BRINE FLATS. Drive over crystals to collect.');
}

/** Leave the surface and return to orbit (back to the chart). */
export function leaveSurface(world) {
  world.mode = MODE_CHART;
  world.landed = null;
}

/**
 * Advance the world one fixed step. `controls` carries the pilot's hands:
 * { thrust, turn, scan, collect, dock, back }. Returns an event bitmask.
 */
export function stepWorld(world, controls) {
  if (world.mode === MODE_END || world.mode === MODE_TITLE) return EVENT_NONE;
  let events = EVENT_NONE;
  world.clock -= STEP;
  world.elapsed += STEP;

  // The solar flare: a warning, then the hit, then a blind scanner.
  if (!world.flareWarned && world.elapsed >= FLARE.warnAt) {
    world.flareWarned = true;
    events |= EVENT_FLARE;
    logLine(world.log, 'SOLAR FLARE IN 0:20 — scanner will go blind.');
  }
  if (!world.flareHit && world.elapsed >= FLARE.hitAt) {
    world.flareHit = true;
    world.flareUntil = world.elapsed + FLARE.blindSeconds;
    blindScanner(world.scanner, world.elapsed + FLARE.blindSeconds);
    events |= EVENT_FLARE;
    logLine(world.log, 'SOLAR FLARE HIT — scanner blind for 15s.');
  }

  if (world.mode === MODE_SURFACE) {
    stepRover(world, controls);
  } else if (world.mode === MODE_FLIGHT) {
    const burned = stepShip(world.ship, controls.thrust, controls.turn, STEP);
    world.fuel -= burned;
    if (world.landed && distance(world.ship.x, world.ship.y, world.landed.x, world.landed.y) > SHIP.arriveRadius + 12) {
      world.landed = null;
    }
    // Arrival counts only at the site the pilot actually flew to: the ship
    // parks on Haven Dock at launch, so any nearby site would otherwise
    // "land" the ship before it ever leaves.
    const near = world.target && distance(world.ship.x, world.ship.y, world.target.x, world.target.y) <= SHIP.arriveRadius
      ? world.target
      : null;
    if (near && !world.landed) {
      world.landed = near;
      dockShip(world.ship);
      logLine(world.log, `Arrived at ${near.name}. E collects, S scans.`);
      if (near.id === 'brine') enterSurface(world, near);
    }
    if (controls.scan && world.landed && scannerReady(world.scanner, world.elapsed)) {
      if (startScan(world.scanner, world.landed, world.elapsed)) {
        world.fuel -= SCAN.cost;
      }
    }
    const answer = stepScan(world.scanner, STEP);
    if (answer) {
      events |= EVENT_SCAN_DONE;
      logLine(world.log, `SCAN ${answer.name}: ${answer.ore} ORE, ${answer.data} DATA${answer.anomaly ? ' · ANOMALY' : ''}.`);
      if (answer.locked) logLine(world.log, `${answer.name} needs ${world.landed.need} DATA to open.`);
    }
    if (controls.collect && world.landed) {
      events |= collectAt(world, world.landed);
    }
    if (controls.dock && world.landed && world.landed.id === 'haven') {
      events |= deliverAt(world);
    }
  }

  // The run ends on the clock, on an empty tank, or on a banked quota.
  if (world.clock <= 0) {
    endWorld(world, false, 'The clock ran out.');
    return events | EVENT_OVER;
  }
  if (world.fuel <= 0 && !(world.landed && world.landed.id === 'haven')) {
    world.fuel = 0;
    endWorld(world, false, 'Stranded — the tank ran dry.');
    return events | EVENT_OVER;
  }
  return events;
}

/** Drive the rover one step: A/D to roll, crystals pay ore on contact. */
function stepRover(world, controls) {
  const rover = world.rover;
  rover.x = clamp(rover.x + controls.turn * ROVER.speed * STEP, 60, FIELD.width - 60);
  for (let i = 0; i < rover.crystals.length; i += 1) {
    if (!rover.taken[i] && Math.abs(rover.x - rover.crystals[i]) < 26) {
      rover.taken[i] = true;
      world.ore += ROVER.crystalOre;
      logLine(world.log, `Found: crystal on BRINE FLATS +${ROVER.crystalOre} ORE.`);
    }
  }
  if (controls.back || rover.x <= 70) leaveSurface(world);
}

/** Collect a site's yield into the hold. Returns an event bitmask. */
function collectAt(world, target) {
  const found = siteYield(target);
  if (found.ore === 0 && found.data === 0) return EVENT_NONE;
  world.ore += found.ore;
  world.data += found.data;
  target.collected += 1;
  logLine(world.log, `Found: ${target.blurb.split('.')[0]} +${found.ore} ORE${found.data ? `, +${found.data} DATA` : ''}.`);
  const totalData = world.data + world.deliveredData;
  const ruin = world.sites.find((s) => s.id === 'kestrel');
  if (ruin && totalData >= ruin.need && !ruin.revealed) {
    ruin.revealed = true;
    logLine(world.log, 'KESTREL RUIN is open — 3 DATA cracked its lock.');
    return EVENT_COLLECT | EVENT_UNLOCK;
  }
  return EVENT_COLLECT;
}

/** Bank the hold at Haven Dock and refuel. Returns an event bitmask. */
function deliverAt(world) {
  if (world.ore === 0 && world.data === 0) {
    world.fuel = FUEL.max;
    logLine(world.log, 'Refuelled at HAVEN DOCK. Tank full.');
    return EVENT_NONE;
  }
  world.deliveredOre += world.ore;
  world.deliveredData += world.data;
  logLine(world.log, `Delivered ${world.ore} ORE, ${world.data} DATA at HAVEN DOCK.`);
  world.ore = 0;
  world.data = 0;
  world.fuel = FUEL.max;
  world.clock -= FUEL.refuelTime;
  if (world.deliveredOre >= QUOTA.ore && world.deliveredData >= QUOTA.data) {
    endWorld(world, true, 'Quota banked. The Drift is yours.');
    return EVENT_OVER;
  }
  return EVENT_NONE;
}

/** Close the run with a reason and the final numbers. */
function endWorld(world, won, reason) {
  const sites = world.sites.filter((s) => s.collected > 0).length;
  world.outcome = {
    won,
    reason,
    ore: world.deliveredOre,
    data: world.deliveredData,
    sites,
    discoveries: world.log.lines.length,
    time: Math.round(MISSION_SECONDS - world.clock),
    fuel: Math.max(0, Math.ceil(world.fuel)),
  };
  world.mode = MODE_END;
}
