// Kestrel Dawn: Island Hopper — keyboard and mouse input.
// Keys are tracked as a held-set; the game reads axes from it each frame.
// Mouse movement steers (bank toward the pointer's side of the screen) while
// the pointer is held down, and the wheel trims the throttle.

const HELD = new Set();
let mouseRoll = 0;
let mouseDown = false;
let wheelThrottle = 0;
let clicked = false;

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    HELD.add(e.code);
  });
  window.addEventListener('keyup', (e) => HELD.delete(e.code));
  window.addEventListener('blur', () => HELD.clear());
  canvas.addEventListener('pointerdown', (e) => {
    mouseDown = true;
    clicked = true;
    mouseRoll = (e.clientX / window.innerWidth - 0.5) * 2;
  });
  window.addEventListener('pointerup', () => {
    mouseDown = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (mouseDown) mouseRoll = (e.clientX / window.innerWidth - 0.5) * 2;
  });
  window.addEventListener('wheel', (e) => {
    wheelThrottle += e.deltaY < 0 ? 0.06 : -0.06;
  }, { passive: true });
}

/** Was a key pressed since the last call? (Edge trigger, consumes.) */
const PRESSED = new Set();
window.addEventListener('keydown', (e) => {
  if (!e.repeat) PRESSED.add(e.code);
});
export function pressed(code) {
  if (PRESSED.has(code)) {
    PRESSED.delete(code);
    return true;
  }
  return false;
}
export function consumeClick() {
  const was = clicked;
  clicked = false;
  return was;
}

/** The flight axes for this frame: { throttle, pitch, roll } each in -1..1. */
export function readAxes() {
  let throttle = 0;
  if (HELD.has('KeyW')) throttle += 1;
  if (HELD.has('KeyS')) throttle -= 1;
  throttle += wheelThrottle;
  wheelThrottle = 0;

  let pitch = 0;
  if (HELD.has('ArrowDown') || HELD.has('KeyI')) pitch += 1; // pull back = nose up
  if (HELD.has('ArrowUp') || HELD.has('KeyK')) pitch -= 1; // push forward = nose down
  let roll = 0;
  if (HELD.has('KeyA') || HELD.has('ArrowLeft')) roll -= 1;
  if (HELD.has('KeyD') || HELD.has('ArrowRight')) roll += 1;
  if (mouseDown && Math.abs(mouseRoll) > 0.12) roll = mouseRoll;
  return { throttle, pitch, roll };
}

export function isDown(code) {
  return HELD.has(code);
}
