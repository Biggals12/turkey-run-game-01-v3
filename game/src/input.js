// Keyboard + pointer input. Held keys give steering; one-shot presses are
// queued as flags and taken once by the loop, so a press between frames is
// never lost or counted twice. Buttons on the DOM overlays call the same
// action queue through `press()`.

export const ACT = {
  CONFIRM: 1,
  PAUSE: 2,
  JUMP: 4,
  DUCK: 8,
  HIDE: 16,
  SPRINT: 32,
  RELIC1: 64,
  RELIC2: 128,
  RELIC3: 256,
  MUTE: 512,
  MODE_LEFT: 1024,
  MODE_RIGHT: 2048,
};

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['ArrowUp', 'KeyW', 'Space']);
const DUCK = new Set(['ArrowDown', 'KeyS']);
const HIDE = new Set(['KeyH']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput() {
  let left = false;
  let right = false;
  let duckHeld = false;
  let sprintHeld = false;
  let actions = 0;

  function onKeyDown(event) {
    if (LEFT.has(event.code)) { left = true; event.preventDefault(); }
    else if (RIGHT.has(event.code)) { right = true; event.preventDefault(); }
    else if (JUMP.has(event.code)) {
      if (!event.repeat) actions |= ACT.JUMP | ACT.CONFIRM;
      event.preventDefault();
    } else if (DUCK.has(event.code)) {
      duckHeld = true;
      if (!event.repeat) actions |= ACT.DUCK;
      event.preventDefault();
    } else if (HIDE.has(event.code)) {
      if (!event.repeat) actions |= ACT.HIDE;
      event.preventDefault();
    } else if (SPRINT.has(event.code)) { sprintHeld = true; }
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACT.CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACT.PAUSE;
      event.preventDefault();
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACT.MUTE;
    } else if (event.code === 'Digit1') { if (!event.repeat) actions |= ACT.RELIC1; }
    else if (event.code === 'Digit2') { if (!event.repeat) actions |= ACT.RELIC2; }
    else if (event.code === 'Digit3') { if (!event.repeat) actions |= ACT.RELIC3; }
  }

  function onKeyUp(event) {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (DUCK.has(event.code)) duckHeld = false;
    else if (SPRINT.has(event.code)) sprintHeld = false;
  }

  function onBlur() {
    left = false; right = false; duckHeld = false; sprintHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    direction() { return (right ? 1 : 0) - (left ? 1 : 0); },
    duckHeld() { return duckHeld; },
    sprintHeld() { return sprintHeld; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    press(flag) { actions |= flag; },
    steer(dir) {
      if (dir < 0) { left = true; right = false; setTimeout(() => { left = false; }, 120); }
      else if (dir > 0) { right = true; left = false; setTimeout(() => { right = false; }, 120); }
    },
  };
}
