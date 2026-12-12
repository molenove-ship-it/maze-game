// Keyboard and mouse, mapped to the keeper's intentions: held keys give a
// movement vector and sprint, one-shot presses (flare, pause, mute, restart,
// confirm) queue as flags the loop takes once, and pointer clicks report
// stage coordinates so buttons and lantern flares share one path.
export const ACTION_FLARE = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_CONFIRM = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);

export function createInput(canvas, toStage) {
  const held = { left: false, right: false, up: false, down: false, sprint: false };
  let actions = 0;
  const clicks = [];
  let hover = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (LEFT.has(event.code) || RIGHT.has(event.code) || UP.has(event.code) || DOWN.has(event.code)) {
        event.preventDefault();
      }
      return;
    }
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.sprint = true;
    else if (event.code === 'Space') actions |= ACTION_FLARE | ACTION_CONFIRM;
    else if (event.code === 'Enter') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of all.
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = held.sprint = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    clicks.push(toStage(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointermove', (event) => {
    hover = toStage(event.clientX, event.clientY);
  });

  return {
    /** Current movement intention for stepRun. */
    intention(flare) {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
        sprint: held.sprint,
        flare: Boolean(flare),
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    hoverPoint() {
      return hover;
    },
  };
}
