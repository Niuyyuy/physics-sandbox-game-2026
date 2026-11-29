// Gravity Yard — keyboard and mouse, mapped into the yard's 1280x720 field.
// The canvas fills the window; the pointer position is scaled back into
// field coordinates so a click always lands where the player aimed.

import { FIELD } from './config.js';

/** The live input state: pointer, held keys, and one-shot key presses. */
export function createInput(canvas) {
  const input = {
    pointer: { x: FIELD.width / 2, y: FIELD.height / 2, down: false, pressed: false },
    keys: new Set(),
    pressed: [],
    grab: null,
  };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const at = toField(event);
    input.pointer.x = at.x;
    input.pointer.y = at.y;
    input.pointer.down = true;
    input.pointer.pressed = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const at = toField(event);
    input.pointer.x = at.x;
    input.pointer.y = at.y;
  });
  canvas.addEventListener('pointerup', () => {
    input.pointer.down = false;
    input.grab = null;
  });
  canvas.addEventListener('pointercancel', () => {
    input.pointer.down = false;
    input.grab = null;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.key.toLowerCase());
    input.pressed.push(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pointer.down = false;
    input.grab = null;
  });

  return input;
}

/** The keys pressed since the last frame, cleared as they are read. */
export function takePressed(input) {
  const pressed = input.pressed;
  input.pressed = [];
  return pressed;
}

/** Whether a pointer press began since the last frame, cleared as read. */
export function takePointerPressed(input) {
  const pressed = input.pointer.pressed;
  input.pointer.pressed = false;
  return pressed;
}
