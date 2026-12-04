// Starlight Voyage bootstrap: read the expedition seed and any screenshot
// staging from the URL, then run the game loop on the canvas.

import { createGame, gameUpdate, applyShot } from './game.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;

const game = createGame(seed);
const input = createInput(canvas);
const audio = createAudio();

const shot = params.get('shot');
if (shot) applyShot(game, shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  gameUpdate(game, input, audio, dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
