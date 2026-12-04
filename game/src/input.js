// Input: keyboard and mouse, read once a frame. Keys steer the ship and
// work the scanner and the hold; the mouse picks sites on the chart and
// starts the run. Actions are edge-triggered — held down, a key fires once
// per press — while steering is level-triggered, held down to keep burning.

export const ACTION_CONFIRM = 1;
export const ACTION_CHART = 2;
export const ACTION_SCAN = 4;
export const ACTION_COLLECT = 8;
export const ACTION_BACK = 16;

/** Wire keyboard and mouse to a canvas. Returns the live input state. */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  function keyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyM') actions |= ACTION_CHART;
    if (event.code === 'KeyS') actions |= ACTION_SCAN;
    if (event.code === 'KeyE') actions |= ACTION_COLLECT;
    if (event.code === 'KeyR') actions |= ACTION_BACK;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function keyUp(event) {
    keys.delete(event.code);
  }

  function mouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height),
    };
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousedown', mouseDown);

  return {
    /** -1, 0 or 1: brake, coast, burn. */
    thrust() {
      if (keys.has('ArrowUp') || keys.has('KeyW')) return 1;
      if (keys.has('Space')) return -1;
      return 0;
    },
    /** -1, 0 or 1: turn left, straight, turn right. */
    turn() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0;
      const right = keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0;
      return right - left;
    },
    /** Rover steering: -1 left, 0 still, 1 right. */
    rover() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0;
      const right = keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0;
      return right - left;
    },
    /** Edge-triggered actions since the last take, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last mouse click in logical 1280x720 coordinates, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
