// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The run moves between five screens: title,
// star chart, flight, the rover surface, and the end screen.
//
// ?seed=N fixes the starfield and the drift. ?shot=cover|chart|surface|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { STEP, BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, launchWorld, flyTo, openChart, leaveSurface, stepWorld, resetWorld, MODE_TITLE, MODE_CHART, MODE_FLIGHT, MODE_SURFACE, MODE_END, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_CHART, ACTION_SCAN, ACTION_COLLECT, ACTION_BACK, createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_CHART, SCREEN_FLIGHT, SCREEN_SURFACE, SCREEN_END } from './render.js';
import { stageShot } from './shots.js';
import { nearestSite } from './map.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best haul then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    launchWorld(world);
    screen = SCREEN_CHART;
    announce('Launched. Pick a site on the star chart.');
  }

  function endGame() {
    screen = SCREEN_END;
    const hauled = world.deliveredOre + world.ore;
    if (hauled > best) {
      best = hauled;
      saveBest(best);
    }
    announce(world.outcome.won ? 'Mission complete.' : `Mission over. ${world.outcome.reason}`);
  }

  function controlsFromInput() {
    return {
      thrust: input.thrust(),
      turn: input.turn(),
      scan: false,
      collect: false,
      dock: false,
      back: false,
    };
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM || click)) startGame();
    else if (screen === SCREEN_END && (actions & ACTION_CONFIRM || click)) startGame();
    else if (screen === SCREEN_CHART && click) {
      const target = nearestSite(world.sites, click.x, click.y, 40);
      if (target) {
        if (flyTo(world, target)) {
          screen = SCREEN_FLIGHT;
          announce(`Flying to ${target.name}.`);
        } else {
          announce(`${target.name} is locked or out of fuel range.`);
        }
      }
    } else if (screen === SCREEN_FLIGHT && (actions & ACTION_CHART)) {
      openChart(world);
      screen = SCREEN_CHART;
    } else if (screen === SCREEN_SURFACE && (actions & ACTION_BACK)) {
      leaveSurface(world);
      screen = SCREEN_CHART;
    }
    return actions;
  }

  function step(actions) {
    const controls = controlsFromInput();
    if (actions & ACTION_SCAN) controls.scan = true;
    if (actions & ACTION_COLLECT) controls.collect = true;
    if (world.mode === MODE_FLIGHT && world.landed && world.landed.id === 'haven' && (actions & ACTION_COLLECT)) {
      controls.dock = true;
    }
    if (world.mode === MODE_SURFACE) controls.turn = input.rover();
    const events = stepWorld(world, controls);
    if (events & EVENT_OVER) endGame();
    if (world.mode === MODE_SURFACE && screen !== SCREEN_SURFACE) screen = SCREEN_SURFACE;
    if (world.mode === MODE_CHART && screen === SCREEN_SURFACE) screen = SCREEN_CHART;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_CHART || screen === SCREEN_FLIGHT || screen === SCREEN_SURFACE) {
      while (accumulator >= STEP) {
        step(actions);
        accumulator -= STEP;
        if (screen === SCREEN_END) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FLIGHT) {
      openChart(world);
      screen = SCREEN_CHART;
      announce('Paused on the chart.');
    }
  });

  announce('STARHAUL. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
