// Input: keyboard (WASD/arrows to move, Space to pass, Shift to sprint, X to shoot,
// Enter to start, P to pause) and mouse (click the pitch to shoot toward that spot).

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_RESTART = 1 << 2;

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    actions: 0,
    mouse: { x: 0, y: 0, clicked: false },
  };

  const KEY_ACTIONS = {
    Enter: ACTION_CONFIRM,
    Space: ACTION_CONFIRM,
    KeyP: ACTION_PAUSE,
    KeyR: ACTION_RESTART,
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      const action = KEY_ACTIONS[e.code];
      if (action) input.actions |= action;
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.clicked = true;
  });

  /** The movement direction this frame, from WASD or the arrow keys. */
  input.direction = () => {
    let dx = 0;
    let dy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    return { dx, dy };
  };

  input.sprinting = () => keys.has('ShiftLeft') || keys.has('ShiftRight');
  input.passPressed = () => keys.has('Space');

  /** Take (and clear) the one-shot actions pressed since the last frame. */
  input.takeActions = () => {
    const taken = input.actions;
    input.actions = 0;
    return taken;
  };

  /** Take (and clear) the mouse click since the last frame, in canvas pixels. */
  input.takeClick = () => {
    if (!input.mouse.clicked) return null;
    input.mouse.clicked = false;
    return { x: input.mouse.x, y: input.mouse.y };
  };

  return input;
}
