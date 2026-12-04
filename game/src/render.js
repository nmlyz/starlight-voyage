// Drawing: the sector, the ship, and every panel the pilot reads.
// All of it is canvas shapes and gradients — no image files at all.

import { bodyPosition, moonPosition, systemSurveyed, countSurveyedSystems, findBody } from './sector.js';
import { SCAN_RANGE, objectiveText, beaconBearingAngle } from './expedition.js';
import { KEY_HELP as KEYS } from './input.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

const INK = '#dfe8f5';
const DIM = '#8fa3c0';
const ACCENT = '#ffd94d';
const CYAN = '#6fd8ff';
const PANEL = 'rgba(8, 14, 28, 0.82)';
const PANEL_LINE = 'rgba(111, 183, 255, 0.45)';

export function createView() {
  return { w: VIEW_W, h: VIEW_H, camX: 0, camY: 0 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(4, w * Math.max(0, Math.min(1, frac))), h, 3);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 10);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 10);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function cameraFor(state, view) {
  const ship = state.ship;
  let camX = ship.x - view.w / 2;
  let camY = ship.y - view.h / 2;
  camX = Math.max(-60, Math.min(state.sector.width - view.w + 60, camX));
  camY = Math.max(-60, Math.min(state.sector.height - view.h + 60, camY));
  return { camX, camY };
}

function drawSky(ctx, state, view, camX, camY, parallax) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, '#070b1a');
  g.addColorStop(0.55, '#05070f');
  g.addColorStop(1, '#0a0616');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  for (const star of state.sector.sky) {
    const sx = star.x - camX * parallax;
    const sy = star.y - camY * parallax;
    if (sx < -4 || sx > view.w + 4 || sy < -4 || sy > view.h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.4 + star.phase);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.warm ? '#ffe8c0' : '#dfe8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, system, sx, sy) {
  const r = system.star.radius;
  const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 3.2);
  glow.addColorStop(0, system.star.glow + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, r * 0.1, sx, sy, r);
  body.addColorStop(0, '#fff8e0');
  body.addColorStop(0.55, system.star.color);
  body.addColorStop(1, system.star.glow);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(system.name, sx, sy + r + 8);
}

function drawPlanet(ctx, system, body, sx, sy, time) {
  const c = body.colors;
  const g = ctx.createRadialGradient(sx - body.size * 0.35, sy - body.size * 0.35, body.size * 0.1, sx, sy, body.size);
  g.addColorStop(0, c[2]);
  g.addColorStop(0.6, c[0]);
  g.addColorStop(1, c[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, body.size, 0, Math.PI * 2);
  ctx.fill();
  // Night side.
  ctx.fillStyle = 'rgba(2,4,10,0.38)';
  ctx.beginPath();
  ctx.arc(sx + body.size * 0.28, sy + body.size * 0.2, body.size * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(223,232,245,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, body.size, 0, Math.PI * 2);
  ctx.stroke();
  if (body.worldKind === 'gas' || body.worldKind === 'storm') {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, body.size * 1.35, body.size * 0.28, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (body.moon) {
    const planetAbs = bodyPosition(system, body, time);
    const moonAbs = moonPosition(system, body, time);
    const mx = sx + (moonAbs.x - planetAbs.x);
    const my = sy + (moonAbs.y - planetAbs.y);
    ctx.fillStyle = body.moon.color;
    ctx.beginPath();
    ctx.arc(mx, my, body.moon.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAnomaly(ctx, body, sx, sy, time) {
  if (body.kind === 'derelict') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(0.6 + Math.sin(time * 0.1) * 0.05);
    ctx.fillStyle = '#8a94a8';
    ctx.fillRect(-16, -5, 32, 10);
    ctx.fillStyle = '#5a6478';
    ctx.fillRect(-22, -3, 8, 6);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(6, -2, 4, 4);
    ctx.restore();
  } else if (body.kind === 'signal') {
    const pulse = (time % 1.6) / 1.6;
    ctx.strokeStyle = 'rgba(127,232,208,' + (1 - pulse) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 8 + pulse * 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7fe8d0';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.kind === 'ruins') {
    ctx.fillStyle = '#d0a05a';
    ctx.fillRect(sx - 12, sy - 8, 24, 16);
    ctx.fillStyle = '#8f6a2a';
    ctx.fillRect(sx - 8, sy - 16, 7, 8);
    ctx.fillRect(sx + 2, sy - 14, 7, 6);
    ctx.fillStyle = '#ffe8b0';
    ctx.fillRect(sx - 4, sy - 3, 8, 6);
  } else if (body.kind === 'beacon') {
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 70);
    glow.addColorStop(0, 'rgba(255,217,77,0.55)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4 + Math.sin(time * 0.5) * 0.08);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(-13, -13, 26, 26);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  }
}

function drawBelt(ctx, system, body) {
  for (const rock of body.rocks) {
    const a = rock.angle;
    const r = body.orbit + rock.offset;
    const x = system.x + Math.cos(a) * r;
    const y = system.y + Math.sin(a) * r;
    ctx.fillStyle = 'rgba(154,138,122,' + rock.shade + ')';
    ctx.beginPath();
    ctx.arc(x, y, rock.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Exhaust trail.
  for (const dot of ship.trail) {
    const age = dot.life / 0.5;
    ctx.globalAlpha = age * 0.5;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(dot.x - ship.x, dot.y - ship.y, 2.5 * age + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 4;
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eef8';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b6cb0';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(-9, -2, 3, 4);
  ctx.restore();
}

function drawWorld(ctx, state, view, camX, camY) {
  const time = state.time;
  for (const system of state.sector.systems) {
    const sx = system.x - camX;
    const sy = system.y - camY;
    if (sx < -700 || sx > view.w + 700 || sy < -700 || sy > view.h + 700) continue;
    // Orbit lanes.
    ctx.strokeStyle = 'rgba(143,163,192,0.14)';
    ctx.lineWidth = 1;
    for (const body of system.bodies) {
      if (body.kind === 'belt') continue;
      ctx.beginPath();
      ctx.arc(sx, sy, body.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const body of system.bodies) {
      if (body.kind === 'belt') {
        ctx.save();
        ctx.translate(-camX, -camY);
        drawBelt(ctx, system, body);
        ctx.restore();
        continue;
      }
      const pos = bodyPosition(system, body, time);
      const bx = pos.x - camX;
      const by = pos.y - camY;
      if (body.revealed || body.kind === 'beacon') {
        if (body.kind === 'planet') drawPlanet(ctx, system, body, bx, by, time);
        else drawAnomaly(ctx, body, bx, by, time);
        if (body.surveyed) {
          ctx.strokeStyle = '#7fd08a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, body.size + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#7fd08a';
          ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('✓', bx + body.size + 11, by);
        } else {
          // A world being surveyed wears its ring; keep its name clear of it.
          const nameDrop = body.id === state.surveyTarget ? 20 : 0;
          ctx.fillStyle = INK;
          ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(body.name, bx, by + body.size + 8 + nameDrop);
          ctx.fillStyle = DIM;
          ctx.font = '12px "Segoe UI", system-ui, sans-serif';
          ctx.fillText(body.label + ' · ' + body.science + ' science', bx, by + body.size + 25 + nameDrop);
        }
      } else {
        // Uncharted contact: a dim speck, nothing more.
        ctx.fillStyle = 'rgba(143,163,192,0.55)';
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(143,163,192,0.8)';
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('?', bx, by - 6);
      }
    }
    drawStar(ctx, system, sx, sy);
  }

  // Scan ring.
  const sinceScan = time - state.scanFlash;
  if (sinceScan < 1.4) {
    const p = sinceScan / 1.4;
    ctx.strokeStyle = 'rgba(111,216,255,' + (0.9 * (1 - p)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(state.ship.x - camX, state.ship.y - camY, 30 + p * SCAN_RANGE, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Autopilot line.
  if (state.ship.autopilot) {
    const t = state.ship.autopilot;
    ctx.strokeStyle = 'rgba(255,217,77,0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(state.ship.x - camX, state.ship.y - camY);
    ctx.lineTo(t.x - camX, t.y - camY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.arc(t.x - camX, t.y - camY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('AUTOPILOT', t.x - camX + 10, t.y - camY - 8);
  }

  drawShip(ctx, { ...state.ship, x: state.ship.x - camX, y: state.ship.y - camY, trail: state.ship.trail.map((d) => ({ ...d, x: d.x - camX, y: d.y - camY })) }, time);

  // Survey progress ring around the target.
  if (state.surveyTarget) {
    const found = findBody(state.sector, state.surveyTarget);
    if (found) {
      const pos = bodyPosition(found.system, found.body, time);
      const bx = pos.x - camX;
      const by = pos.y - camY;
      ctx.strokeStyle = 'rgba(127,208,138,0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(bx, by, found.body.size + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#7fd08a';
      ctx.beginPath();
      ctx.arc(bx, by, found.body.size + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.surveyProgress);
      ctx.stroke();
      ctx.fillStyle = '#7fd08a';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('SURVEYING ' + Math.floor(state.surveyProgress * 100) + '%', bx, by - found.body.size - 22);
    }
  }

  // Beacon bearing arrow at the screen edge.
  const bearing = beaconBearingAngle(state);
  if (bearing !== null && !state.outcome) {
    const cx = view.w / 2;
    const cy = view.h / 2;
    const ax = cx + Math.cos(bearing) * 300;
    const ay = cy + Math.sin(bearing) * 210;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(bearing);
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = ACCENT;
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BEACON', ax, ay + 26);
  }
}

function drawHud(ctx, state, view) {
  // Left: budgets and findings.
  panel(ctx, 16, 16, 268, 168);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SURVEY SHIP · KESTREL', 30, 40);
  bar(ctx, 30, 62, 240, 9, state.fuel / 100, state.fuel < 25 ? '#ff6a5a' : '#ffb347', 'FUEL', Math.round(state.fuel) + '');
  bar(ctx, 30, 96, 240, 9, state.hull / 100, state.hull < 30 ? '#ff6a5a' : '#7fd08a', 'HULL', Math.round(state.hull) + '');
  bar(ctx, 30, 130, 240, 9, state.supplies / 10, '#6fd8ff', 'SUPPLIES', state.supplies + ' / 10');
  ctx.fillStyle = INK;
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Science  ' + state.science, 30, 164);
  ctx.fillText('Salvage  ' + state.salvage, 140, 164);
  ctx.fillStyle = DIM;
  ctx.fillText('Systems surveyed  ' + countSurveyedSystems(state.sector) + ' / 8', 30, 182);

  // Right: objective.
  panel(ctx, view.w - 316, 16, 300, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = ACCENT;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', view.w - 302, 40);
  ctx.fillStyle = INK;
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  wrapText(ctx, objectiveText(state), view.w - 302, 60, 272, 19);

  // Bottom left: expedition log.
  panel(ctx, 16, view.h - 178, 430, 162);
  ctx.textAlign = 'left';
  ctx.fillStyle = CYAN;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EXPEDITION LOG', 30, view.h - 154);
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  let y = view.h - 132;
  for (const entry of state.log) {
    ctx.fillStyle = DIM;
    ctx.fillText(formatClock(entry.t), 30, y);
    ctx.fillStyle = INK;
    ctx.fillText(entry.text, 82, y);
    y += 20;
  }

  // Bottom right: keys.
  ctx.fillStyle = DIM;
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD thrust · E scan · F survey · Click autopilot', view.w - 16, view.h - 44);
  ctx.fillText('M map · P pause · H help · U sound', view.w - 16, view.h - 24);

  if (state.skimming) {
    ctx.fillStyle = '#ff9a3d';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SKIMMING THE CORONA — fuel in, hull out', view.w / 2, 116);
  }
  if (state.fuel < 25 && !state.outcome) {
    ctx.fillStyle = '#ff6a5a';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — skim a star or find a derelict', view.w / 2, 140);
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function drawMap(ctx, state, view) {
  ctx.fillStyle = 'rgba(3,5,12,0.96)';
  ctx.fillRect(0, 0, view.w, view.h);
  const scale = Math.min((view.w - 260) / state.sector.width, (view.h - 220) / state.sector.height);
  const ox = (view.w - state.sector.width * scale) / 2;
  const oy = 90 + (view.h - 180 - state.sector.height * scale) / 2;
  ctx.fillStyle = INK;
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SECTOR CHART — ' + state.sector.seedText.toUpperCase(), view.w / 2, 44);
  ctx.fillStyle = DIM;
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Eight systems. Click a system to set the autopilot. M or Esc to return.', view.w / 2, 68);

  for (const system of state.sector.systems) {
    const sx = ox + system.x * scale;
    const sy = oy + system.y * scale;
    const done = systemSurveyed(system);
    ctx.strokeStyle = done ? '#7fd08a' : 'rgba(111,183,255,0.5)';
    ctx.lineWidth = done ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = system.star.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(system.name, sx, sy - 42);
    ctx.fillStyle = DIM;
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    const surveyedCount = system.bodies.filter((b) => b.surveyed).length;
    const total = system.bodies.filter((b) => b.science > 0).length;
    ctx.fillText(surveyedCount + ' / ' + total + ' surveyed', sx, sy + 52);
    if (done) {
      ctx.fillStyle = '#7fd08a';
      ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('✓', sx + 26, sy - 24);
    }
    if (state.beaconKnown && system.id === state.sector.beaconSystemId) {
      ctx.fillStyle = ACCENT;
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('◆ BEACON', sx, sy + 72);
    }
  }
  const shipX = ox + state.ship.x * scale;
  const shipY = oy + state.ship.y * scale;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(shipX, shipY, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('KESTREL', shipX, shipY - 16);
  return { ox, oy, scale };
}

function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(3,5,12,0.45)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('A SURVEY EXPEDITION IN EIGHT STAR SYSTEMS', view.w / 2, 218);
  ctx.fillStyle = INK;
  ctx.font = '700 72px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('STARLIGHT', view.w / 2, 288);
  ctx.fillText('VOYAGE', view.w / 2, 362);
  ctx.fillStyle = DIM;
  ctx.font = '17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Chart the sector. Spend fuel, hull and supplies wisely.', view.w / 2, 442);
  ctx.fillText('Somewhere in the far system, the Beacon is waiting.', view.w / 2, 470);
  ctx.fillStyle = CYAN;
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press ENTER to launch', view.w / 2, 532);
  ctx.fillStyle = DIM;
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD fly · E scan · F survey · Click autopilot · M sector map · H help', view.w / 2, 576);
  ctx.fillText('Fuel, hull and supplies all run out. The Beacon ends the expedition.', view.w / 2, 602);
}

function drawHelp(ctx, view) {
  ctx.fillStyle = 'rgba(3,5,12,0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 260, 130, 520, 480);
  ctx.fillStyle = INK;
  ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOW TO FLY', view.w / 2, 176);
  ctx.textAlign = 'left';
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  let y = 220;
  for (const [key, desc] of KEYS) {
    ctx.fillStyle = ACCENT;
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(key, view.w / 2 - 230, y);
    ctx.fillStyle = INK;
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(desc, view.w / 2 - 60, y);
    y += 32;
  }
  ctx.fillStyle = DIM;
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Scan (E) reveals worlds near you. Hold still beside', view.w / 2 - 230, y + 8);
  ctx.fillText('a world to survey it — it costs 1 supply and pays science.', view.w / 2 - 230, y + 30);
  ctx.fillText('Skim a star’s corona for fuel, at the cost of hull.', view.w / 2 - 230, y + 52);
  ctx.fillText('Survey five systems, or follow a strange signal,', view.w / 2 - 230, y + 74);
  ctx.fillText('to find the Beacon. Survey it to finish.', view.w / 2 - 230, y + 96);
  ctx.textAlign = 'center';
  ctx.fillStyle = CYAN;
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('H or Esc to close', view.w / 2, 580);
}

function drawReport(ctx, state, view) {
  ctx.fillStyle = 'rgba(3,5,12,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  const o = state.outcome;
  panel(ctx, view.w / 2 - 330, 120, 660, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = o.won ? ACCENT : '#ff6a5a';
  ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(o.won ? 'THE BEACON ANSWERS' : 'EXPEDITION OVER', view.w / 2, 176);
  ctx.fillStyle = INK;
  ctx.font = '17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(o.text, view.w / 2, 208);
  if (o.won) {
    ctx.fillStyle = ACCENT;
    ctx.font = '700 84px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(o.rating, view.w / 2, 292);
    ctx.fillStyle = DIM;
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('EXPEDITION RATING', view.w / 2, 330);
  }
  const rows = [
    ['Science gathered', o.science + ' / ' + o.totalScience],
    ['Systems fully surveyed', o.systems + ' / 8'],
    ['Salvage recovered', o.salvage + ''],
    ['Time out', formatClock(o.time)],
    ['Fuel left', o.fuel + ''],
    ['Hull left', o.hull + ''],
  ];
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  let y = o.won ? 380 : 268;
  for (const [label, value] of rows) {
    ctx.fillStyle = DIM;
    ctx.textAlign = 'left';
    ctx.fillText(label, view.w / 2 - 260, y);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(value, view.w / 2 + 260, y);
    y += 34;
  }
  ctx.fillStyle = CYAN;
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R for a new expedition', view.w / 2, 612);
}

export function drawGame(ctx, state, view, input) {
  ctx.clearRect(0, 0, view.w, view.h);
  if (state.phase === 'title') {
    const drift = state.time * 12;
    const cam = { camX: 300 + Math.sin(drift * 0.05) * 120, camY: 300 + Math.cos(drift * 0.04) * 80 };
    drawSky(ctx, state, view, cam.camX, cam.camY, 0.4);
    drawWorld(ctx, state, view, cam.camX, cam.camY);
    drawTitle(ctx, state, view);
    return;
  }

  const cam = cameraFor(state, view);
  drawSky(ctx, state, view, cam.camX, cam.camY, 0.4);
  drawWorld(ctx, state, view, cam.camX, cam.camY);

  if (state.phase === 'map') {
    drawMap(ctx, state, view);
    return;
  }
  drawHud(ctx, state, view);
  if (state.phase === 'report') drawReport(ctx, state, view);
  if (state.phase === 'help') drawHelp(ctx, view);
  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(3,5,12,0.6)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = INK;
    ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', view.w / 2, view.h / 2 - 10);
    ctx.fillStyle = DIM;
    ctx.font = '17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('P to resume · H for help', view.w / 2, view.h / 2 + 28);
  }
}

// Map screen coordinates back into sector coordinates, for map clicks.
export function mapClickToSector(state, view, mx, my) {
  const scale = Math.min((view.w - 260) / state.sector.width, (view.h - 220) / state.sector.height);
  const ox = (view.w - state.sector.width * scale) / 2;
  const oy = 90 + (view.h - 180 - state.sector.height * scale) / 2;
  return { x: (mx - ox) / scale, y: (my - oy) / scale };
}
