// Keyboard and mouse input: thrust keys, action keys, and click-to-fly
// waypoints, with edge detection so one press is one action.

export function createInput(canvas) {
  const input = {
    thrust: false,
    brake: false,
    left: false,
    right: false,
    pressed: new Set(),
    held: new Set(),
    click: null,
    mouse: { x: 0, y: 0 },
  };

  const KEYMAP = {
    KeyW: 'thrust',
    ArrowUp: 'thrust',
    KeyS: 'brake',
    ArrowDown: 'brake',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };

  window.addEventListener('keydown', (e) => {
    input.held.add(e.code);
    if (e.repeat) return;
    if (KEYMAP[e.code]) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    input.pressed.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.held.delete(e.code);
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
  });
  window.addEventListener('blur', () => {
    input.thrust = input.brake = input.left = input.right = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.click = { x: input.mouse.x, y: input.mouse.y };
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });

  input.wasPressed = function wasPressed(code) {
    return input.pressed.has(code);
  };
  input.endFrame = function endFrame() {
    input.pressed.clear();
    input.click = null;
  };
  return input;
}
