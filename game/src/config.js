// STARHAUL — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Mission clock: one full run lasts three minutes of game time. */
export const MISSION_SECONDS = 180;

/** The quota that ends the run a win: deliver this much to Haven Dock. */
export const QUOTA = { ore: 200, data: 8 };

export const SHIP = {
  /** Pixels per second squared of main thrust. */
  thrust: 260,
  /** Top speed, pixels per second. */
  maxSpeed: 320,
  /** Velocity kept each second while coasting (drift you can see). */
  drag: 0.4,
  /** Fuel burned per second of thrust. */
  burnThrust: 1.4,
  /** Fuel burned per second just for flying. */
  burnCruise: 0.1,
  /** How close, in pixels, counts as arrived at a site. */
  arriveRadius: 46,
  /** How close, in pixels, a scan can reach. */
  scanRadius: 150,
};

export const FUEL = {
  start: 100,
  max: 100,
  /** Seconds of mission clock a refuel at Haven Dock costs. */
  refuelTime: 15,
  /** Route cost shown before departure: fuel per pixel of route, rounded up. */
  perPixel: 1 / 14,
};

export const SCAN = {
  /** Seconds a scan takes to answer. */
  duration: 1.5,
  /** Fuel a scan costs. */
  cost: 2,
};

export const FLARE = {
  /** Mission seconds elapsed when the flare warning goes up. */
  warnAt: 100,
  /** Mission seconds elapsed when the flare hits. */
  hitAt: 120,
  /** Seconds a flare blinds the scanner. */
  blindSeconds: 15,
};

export const ROVER = {
  speed: 200,
  /** Crystals on the Brine Flats surface, each worth this much ore. */
  crystalOre: 20,
  crystalCount: 3,
};

export const PALETTE = {
  backdrop: '#070a18',
  deep: '#0b1026',
  panel: '#141a30',
  panelEdge: '#2b3554',
  text: '#eef1f5',
  muted: '#9aa3b8',
  dim: '#6b7488',
  ship: '#ffd166',
  thrust: '#ff9f43',
  fuel: '#4fc3f7',
  ore: '#f2c94c',
  data: '#7ee787',
  danger: '#e5534b',
  scan: '#8b7cf6',
  site: '#e8ecf4',
  route: '#3d4a6b',
  flare: '#ff7847',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best haul is kept between visits (this browser only). */
export const BEST_KEY = 'starhaul.best';
