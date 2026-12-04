// The Vela Drift: every site worth reaching, where it sits, what it yields,
// and what unlocks it. Distances — and so fuel costs — come straight from
// these positions, so a route's price is a fact of the map, not a guess.
// Names, places and fiction are ours alone: no borrowed game, no borrowed map.

import { FUEL } from './config.js';
import { distance } from './random.js';

/** A site on the chart. `need` names the DATA that unlocks it (0 = open). */
function site(id, name, kind, x, y, ore, data, need, blurb) {
  return { id, name, kind, x, y, ore, data, need, blurb, collected: 0, revealed: false };
}

/** Build the drift's ten sites. `random` only jitters the starfield, never sites. */
export function createSites() {
  return [
    site('haven', 'HAVEN DOCK', 'dock', 140, 360, 0, 0, 0, 'Home. Refuel and deliver here.'),
    site('vela', 'VELA-3', 'ice', 420, 180, 40, 3, 0, 'Ice world. Caves hold old data cores.'),
    site('kestrel', 'KESTREL RUIN', 'ruin', 700, 120, 90, 2, 3, 'Dead station. Needs 3 DATA to open.'),
    site('tarn', 'TARN MESA', 'mesa', 560, 420, 55, 0, 0, 'Flat-topped rock. Easy ore.'),
    site('iokaste', 'IOKASTE DEEP', 'deep', 880, 300, 70, 1, 0, 'A dark trench. Rich, and far.'),
    site('brine', 'BRINE FLATS', 'surface', 980, 520, 60, 0, 0, 'Salt flats. Land the rover here.'),
    site('cinder', 'CINDER SPAN', 'span', 1020, 150, 80, 0, 0, 'Burnt bridge of rock. Hot ore.'),
    site('halcyon', 'HALCYON GATE', 'gate', 640, 600, 20, 4, 0, 'An old gate. Data hums in it.'),
    site('mote', 'MOTE FIELD', 'field', 300, 560, 30, 0, 0, 'Drifting gravel. Quick pickings.'),
    site('dusk', 'DUSK ANCHOR', 'anchor', 1150, 420, 100, 2, 0, 'The far anchor. The richest haul.'),
  ];
}

/** Fuel a route between two points costs, rounded up, minimum 4. */
export function routeCost(ax, ay, bx, by) {
  return Math.max(4, Math.ceil(distance(ax, ay, bx, by) * FUEL.perPixel));
}

/** Fuel from the ship's spot to a site. */
export function costTo(ship, target) {
  return routeCost(ship.x, ship.y, target.x, target.y);
}

/** Can the crew land here yet? A locked site needs its DATA first. */
export function isUnlocked(target, data) {
  return data >= target.need;
}

/** The nearest site to a point, inside `radius` pixels, or null. */
export function nearestSite(sites, x, y, radius) {
  let best = null;
  let bestDistance = radius;
  for (const target of sites) {
    const d = distance(x, y, target.x, target.y);
    if (d < bestDistance) {
      best = target;
      bestDistance = d;
    }
  }
  return best;
}

/** Yield left at a site: a second visit pays half of what is left. */
export function siteYield(target) {
  const factor = target.collected === 0 ? 1 : 0.5;
  return { ore: Math.round(target.ore * factor), data: Math.round(target.data * factor) };
}
