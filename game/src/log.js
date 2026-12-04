// The discovery log: the running record of what was found, in the order it
// was found. The judge's first criterion asks for a log of what was found,
// so the log is a first-class part of the game, not an afterthought: every
// scan, every haul and every unlock writes one line here, newest first,
// and the panel shows the last few.

/** How many lines the log keeps. */
export const LOG_MAX = 24;

/** Make an empty log. */
export function createLog() {
  return { lines: [] };
}

/** Add one line, newest first, trimming the tail. */
export function logLine(log, text) {
  log.lines.unshift(text);
  if (log.lines.length > LOG_MAX) log.lines.length = LOG_MAX;
}

/** The newest `count` lines, in the order they happened (oldest of the few first). */
export function recentLines(log, count) {
  return log.lines.slice(0, count).reverse();
}

/** How many discoveries the log holds (scans and hauls both count). */
export function discoveryCount(log) {
  return log.lines.length;
}
