// A small seeded random source (mulberry32), so a fixed seed always deals the
// same starfield, the same site jitter and the same flare drift. Every
// screenshot scene and every play-through from a seed is reproducible.

/** Make a random function from a 32-bit seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number from `min` to `max`, inclusive, from `random`. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one entry of `list` with `random`. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** Clamp `value` into [`min`, `max`]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Straight-line distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Format seconds as M:SS for the mission clock. */
export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
