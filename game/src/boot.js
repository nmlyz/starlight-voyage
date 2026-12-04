// Boot: wires the canvas, the loop, and the keys together.
// This is the only file that touches the DOM.

import { buildSector, SECTOR_SEED_TEXT } from './sector.js';
import {
  createExpedition, startExpedition, setPhase, scan, update, restartExpedition,
} from './expedition.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createView, drawGame, cameraFor, mapClickToSector, VIEW_W, VIEW_H } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const audio = createAudio();
const sector = buildSector(SECTOR_SEED_TEXT);
let state = createExpedition(sector, { audio });
const input = createInput(canvas);
const view = createView();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(state, shot);
  // A staged scene does not advance: the screenshot is the same every time.
  drawGame(ctx, state, view, input);
  document.title = 'Starlight Voyage — ' + shot;
} else {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  requestAnimationFrame(frame);
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}

function screenToWorld(mx, my) {
  const rect = canvas.getBoundingClientRect();
  const sx = (mx - rect.left) * (VIEW_W / rect.width);
  const sy = (my - rect.top) * (VIEW_H / rect.height);
  const cam = cameraFor(state, view);
  return { x: sx + cam.camX, y: sy + cam.camY };
}

input.onKey = (name) => {
  audio.ensure();
  if (name === 'Enter' && state.phase === 'title') {
    startExpedition(state);
    return;
  }
  if (name === 'R' && state.phase === 'report') {
    state = restartExpedition(state);
    return;
  }
  if (name === 'U') {
    audio.setMuted(!audio.muted);
    return;
  }
  if (name === 'M' || name === 'Escape') {
    if (state.phase === 'play') setPhase(state, 'map');
    else if (state.phase === 'map') setPhase(state, 'play');
    else if (state.phase === 'help') setPhase(state, 'play');
    return;
  }
  if (name === 'P') {
    if (state.phase === 'play') setPhase(state, 'paused');
    else if (state.phase === 'paused') setPhase(state, 'play');
    return;
  }
  if (name === 'H') {
    if (state.phase === 'play') setPhase(state, 'help');
    else if (state.phase === 'help') setPhase(state, 'play');
    return;
  }
  if (name === 'E' && state.phase === 'play') {
    scan(state);
  }
};

input.onClick = (mx, my) => {
  audio.ensure();
  if (state.phase === 'title') {
    startExpedition(state);
    return;
  }
  // Clicks arrive in CSS pixels; the map works in view pixels.
  const rect = canvas.getBoundingClientRect();
  const vx = mx * (VIEW_W / rect.width);
  const vy = my * (VIEW_H / rect.height);
  if (state.phase === 'map') {
    const world = mapClickToSector(state, view, vx, vy);
    // Snap the autopilot to the nearest system centre.
    let best = null;
    let bestDist = Infinity;
    for (const system of state.sector.systems) {
      const d = Math.hypot(system.x - world.x, system.y - world.y);
      if (d < bestDist) {
        bestDist = d;
        best = system;
      }
    }
    if (best) {
      state.ship.autopilot = { x: best.x + 260, y: best.y + 120, label: best.name + ' system' };
      setPhase(state, 'play');
    }
    return;
  }
  if (state.phase === 'play') {
    const world = screenToWorld(mx, my);
    state.ship.autopilot = { x: world.x, y: world.y, label: 'destination' };
  }
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.phase === 'play') {
    update(state, input, dt);
  } else if (state.phase === 'title') {
    state.time += dt;
  }
  drawGame(ctx, state, view, input);
  requestAnimationFrame(frame);
}
