// Keyboard and mouse input, kept apart from the game rules.
// Keys are read as a held set; single presses are edges the game consumes.

export function createInput(canvas) {
  const held = new Set();
  const pressedQueue = [];
  const input = {
    held,
    mouse: { x: 0, y: 0, worldX: 0, worldY: 0, clicked: false, clickX: 0, clickY: 0 },
    onKey: null,
    onClick: null,
  };

  function keyName(event) {
    const key = event.key;
    if (key === ' ') return 'Space';
    if (key.length === 1) return key.toUpperCase();
    return key;
  }

  window.addEventListener('keydown', (event) => {
    const name = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.key)) {
      event.preventDefault();
    }
    if (!held.has(name)) pressedQueue.push(name);
    held.add(name);
    if (input.onKey) input.onKey(name);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(keyName(event));
  });
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
    if (input.onClick) input.onClick(input.mouse.x, input.mouse.y);
  });

  input.isDown = (name) => held.has(name);
  input.wasPressed = (name) => {
    const index = pressedQueue.indexOf(name);
    if (index < 0) return false;
    pressedQueue.splice(index, 1);
    return true;
  };
  input.consumeClick = () => {
    const was = input.mouse.clicked;
    input.mouse.clicked = false;
    return was;
  };
  input.clearPressed = () => { pressedQueue.length = 0; };
  return input;
}

// The keys the game answers to, in one place so help text never drifts.
export const KEY_HELP = [
  ['W A S D / ←↑→↓', 'Thrust and steer'],
  ['E', 'Scan nearby space'],
  ['F', 'Survey (hold still near a world)'],
  ['Click', 'Autopilot to that point'],
  ['Space', 'Brake'],
  ['M', 'Sector map'],
  ['P', 'Pause'],
  ['H', 'Help'],
  ['U', 'Sound on / off'],
  ['R', 'New expedition (after the report)'],
];
