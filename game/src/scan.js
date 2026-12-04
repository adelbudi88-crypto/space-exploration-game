// The scanner: a scan that answers. Point it at a site and it takes a short
// while to answer — the answer is the site's yield and whether an anomaly
// hides nearby — and the answer is written to the log, so a scan changes
// what the pilot does next. A solar flare blinds the scanner while it lasts.

import { SCAN } from './config.js';
import { siteYield } from './map.js';

/** Make an idle scanner. */
export function createScanner() {
  return {
    active: false,
    target: null,
    progress: 0,
    /** The last answer, shown on the HUD until the next scan. */
    last: null,
    blindUntil: 0,
  };
}

/** Start a scan of `target` at mission time `now`. Returns false when refused. */
export function startScan(scanner, target, now) {
  if (scanner.active) return false;
  if (now < scanner.blindUntil) return false;
  scanner.active = true;
  scanner.target = target;
  scanner.progress = 0;
  return true;
}

/**
 * Advance a scan one step. Returns the finished answer (or null): the yield
 * the scan found and whether an anomaly turned up at the site.
 */
export function stepScan(scanner, step) {
  if (!scanner.active) return null;
  scanner.progress += step / SCAN.duration;
  if (scanner.progress < 1) return null;
  const target = scanner.target;
  const found = siteYield(target);
  const anomaly = target.id === 'kestrel' || target.id === 'dusk';
  scanner.last = {
    name: target.name,
    ore: found.ore,
    data: found.data,
    anomaly,
    locked: target.need > 0 && !target.revealed,
  };
  target.revealed = true;
  scanner.active = false;
  scanner.target = null;
  scanner.progress = 0;
  return scanner.last;
}

/** Blind the scanner until mission time `until` (a solar flare). */
export function blindScanner(scanner, until) {
  scanner.blindUntil = until;
}

/** Can the scanner start a scan at mission time `now`? */
export function scannerReady(scanner, now) {
  return !scanner.active && now >= scanner.blindUntil;
}

/** One line for the HUD from the last answer, or null when nothing scanned yet. */
export function scanSummary(scanner) {
  if (!scanner.last) return null;
  const found = scanner.last;
  const extra = found.anomaly ? ' · 1 ANOMALY' : '';
  return `SCAN: ${found.name} — ${found.ore} ORE, ${found.data} DATA${extra}`;
}
