// Every pixel of Starlight Voyage: the sector, the ship, the HUD, the map and
// the title and end screens, all drawn on one canvas from the game state.

import { clamp } from './rng.js';
import { SOL_SECONDS } from './game.js';

const W = 1280;
const H = 800;

const FONT_TITLE = '700 64px Georgia, "Times New Roman", serif';
const FONT_SUB = '600 20px Georgia, serif';
const FONT_HUD = '600 15px "Segoe UI", system-ui, sans-serif';
const FONT_HUD_BIG = '700 22px "Segoe UI", system-ui, sans-serif';
const FONT_LOG = '13px "Segoe UI", system-ui, sans-serif';
const FONT_SMALL = '12px "Segoe UI", system-ui, sans-serif';
const FONT_LABEL = '600 12px "Segoe UI", system-ui, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(6, 12, 28, ${alpha})`;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 170, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.12)') {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fill();
  }
}

export function render(ctx, game) {
  const sector = game.sector;
  const cam = game.camera;
  const ox = 640 - cam.x;
  const oy = 400 - cam.y;

  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.5, '#070d1f');
  bg.addColorStop(1, '#04060d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Nebulae, parallax 0.08.
  for (const n of sector.nebulae) {
    const sx = n.x * 0.08 + ox * 0.08 + 640 * 0.92 - 640;
    const sy = n.y * 0.08 + oy * 0.08 + 400 * 0.92 - 400;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r * 0.5);
    g.addColorStop(0, `rgba(${n.color}, ${n.alpha})`);
    g.addColorStop(1, `rgba(${n.color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r * 0.5, sy - n.r * 0.5, n.r, n.r);
  }

  // Stars, three parallax layers.
  for (const s of sector.stars) {
    const f = 0.15 + s.layer * 0.25;
    const sx = ((s.x * f + ox * f) % (W + 40) + W + 40) % (W + 40) - 20;
    const sy = ((s.y * f + oy * f) % (H + 40) + H + 40) % (H + 40) - 20;
    const tw = 0.55 + 0.45 * Math.sin(game.time * 1.5 + s.twinkle);
    ctx.fillStyle = s.warm
      ? `rgba(255, 220, 170, ${0.75 * tw})`
      : `rgba(210, 230, 255, ${0.75 * tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (game.mode !== 'map') {
    drawSector(ctx, game, ox, oy);
    drawShip(ctx, game, ox, oy);
  }

  if (game.mode === 'title') drawTitle(ctx, game);
  else if (game.mode === 'map') drawSectorMap(ctx, game);
  else if (game.mode === 'paused') drawPaused(ctx, game);
  else if (game.mode === 'won' || game.mode === 'over') drawEnd(ctx, game);
  else drawHud(ctx, game);

  if (game.helpOpen && game.mode !== 'title') drawHelp(ctx);
}

function drawSector(ctx, game, ox, oy) {
  const sector = game.sector;
  const ship = game.ship;

  // Sector bounds.
  ctx.strokeStyle = 'rgba(120, 170, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(ox, oy, sector.width, sector.height);
  ctx.setLineDash([]);

  // Asteroids.
  for (const a of sector.asteroids) {
    const sx = a.x + ox;
    const sy = a.y + oy;
    if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a.angle);
    ctx.fillStyle = `rgba(${Math.round(120 * a.shade + 60)}, ${Math.round(115 * a.shade + 55)}, ${Math.round(110 * a.shade + 55)}, 0.95)`;
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const r = a.radius * (0.75 + 0.25 * Math.sin(i * 2.7 + a.radius));
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Anomalies.
  for (const anom of sector.anomalies) {
    const sx = anom.x + ox;
    const sy = anom.y + oy;
    if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
    const pulse = 0.5 + 0.5 * Math.sin(anom.pulse * 2);
    ctx.strokeStyle = anom.visited
      ? 'rgba(150, 170, 200, 0.5)'
      : `rgba(255, 214, 110, ${0.55 + 0.4 * pulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 26 + pulse * 6, 0, Math.PI * 2);
    ctx.stroke();
    drawAnomalyIcon(ctx, anom.icon, sx, sy, anom.visited);
    ctx.fillStyle = anom.visited ? 'rgba(180,195,220,0.75)' : '#ffd66e';
    ctx.font = FONT_LABEL;
    ctx.textAlign = 'center';
    ctx.fillText(anom.visited ? '✓ ' + anom.label : '? ' + anom.label, sx, sy + 44);
    ctx.textAlign = 'left';
  }

  // Star systems.
  for (const system of sector.systems) {
    const sx = system.x + ox;
    const sy = system.y + oy;
    // Orbit rings.
    ctx.strokeStyle = 'rgba(140, 180, 255, 0.10)';
    ctx.lineWidth = 1;
    for (const p of system.planets) {
      ctx.beginPath();
      ctx.arc(sx, sy, p.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Star glow.
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, system.starRadius * 3.2);
    glow.addColorStop(0, system.starColor.glow + 'cc');
    glow.addColorStop(0.35, system.starColor.glow + '44');
    glow.addColorStop(1, system.starColor.glow + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, system.starRadius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = system.starColor.core;
    ctx.beginPath();
    ctx.arc(sx, sy, system.starRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(sx - system.starRadius * 0.25, sy - system.starRadius * 0.25, system.starRadius * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // System label.
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = system.charted ? '#8fd0ff' : 'rgba(200, 220, 255, 0.85)';
    ctx.fillText(
      (system.charted ? '◆ ' : '') + system.starName,
      sx,
      sy - system.starRadius - 14,
    );
    if (system.charted) {
      ctx.font = FONT_SMALL;
      ctx.fillStyle = 'rgba(140, 200, 255, 0.7)';
      ctx.fillText('CHARTED', sx, sy - system.starRadius - 30);
    }
    ctx.textAlign = 'left';

    // Planets.
    for (const p of system.planets) drawPlanet(ctx, p, ox, oy, game);
  }

  // Beacon marker.
  if (sector.beaconRevealed) {
    const bs = sector.systems[sector.beaconSystem];
    const sx = bs.x + ox;
    const sy = bs.y + oy;
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 2.4);
    ctx.strokeStyle = `rgba(255, 110, 180, ${0.6 + 0.4 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, bs.starRadius + 26 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff8fc0';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⬢ THE BEACON', sx, sy + bs.starRadius + 48);
    ctx.textAlign = 'left';
  }

  // Scan pulse.
  if (game.scan) {
    const sx = ship.x + ox;
    const sy = ship.y + oy;
    const a = 1 - game.scan.r / game.scan.max;
    ctx.strokeStyle = `rgba(120, 220, 255, ${0.55 * a + 0.15})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, sy, game.scan.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(120, 220, 255, ${0.3 * a})`;
    ctx.beginPath();
    ctx.arc(sx, sy, game.scan.r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Waypoint line.
  if (ship.waypoint) {
    const sx = ship.x + ox;
    const sy = ship.y + oy;
    const wx = ship.waypoint.x + ox;
    const wy = ship.waypoint.y + oy;
    ctx.strokeStyle = 'rgba(140, 220, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(140, 220, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 14, wy);
    ctx.lineTo(wx + 14, wy);
    ctx.moveTo(wx, wy - 14);
    ctx.lineTo(wx, wy + 14);
    ctx.stroke();
  }

  // Survey progress ring on the target.
  if (game.survey) {
    const target = game.survey.ref;
    const sx = target.x + ox;
    const sy = target.y + oy;
    const r = (target.radius || 30) + 22;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + game.survey.progress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7dffb0';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SURVEYING… ' + Math.round(game.survey.progress * 100) + '%', sx, sy - r - 10);
    ctx.textAlign = 'left';
  }

  // Skim warning.
  if (game.skimming) {
    ctx.fillStyle = '#ffb347';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ CORONA SKIM — refuelling, hull taking heat', 640, 108);
    ctx.textAlign = 'left';
  }
}

function drawPlanet(ctx, p, ox, oy, game) {
  const sx = p.x + ox;
  const sy = p.y + oy;
  if (sx < -90 || sx > W + 90 || sy < -90 || sy > H + 90) return;
  const [base, light, dark, accent] = p.colors;

  // Shadowed disc with bands.
  const g = ctx.createRadialGradient(
    sx - p.radius * 0.35, sy - p.radius * 0.35, p.radius * 0.1,
    sx, sy, p.radius,
  );
  g.addColorStop(0, light);
  g.addColorStop(0.55, base);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.fill();

  if (p.type === 'gas' || p.type === 'ringed') {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    for (const off of [-0.35, 0, 0.35]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy + p.radius * off, p.radius * 0.98, p.radius * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (p.type === 'barren' || p.type === 'desert') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    const spots = [
      [-0.3, -0.2, 0.22], [0.35, 0.15, 0.18], [0.05, 0.4, 0.14], [-0.45, 0.35, 0.12],
    ];
    for (const [dx, dy, r] of spots) {
      ctx.beginPath();
      ctx.arc(sx + dx * p.radius, sy + dy * p.radius, r * p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (p.type === 'ocean' || p.type === 'terran') {
    ctx.fillStyle = accent + '55';
    ctx.beginPath();
    ctx.ellipse(sx - p.radius * 0.2, sy - p.radius * 0.1, p.radius * 0.55, p.radius * 0.3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(sx + p.radius * 0.3, sy + p.radius * 0.35, p.radius * 0.4, p.radius * 0.22, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.ringed) {
    ctx.strokeStyle = 'rgba(240, 217, 168, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.radius * 1.9, p.radius * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240, 217, 168, 0.35)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.radius * 1.9, p.radius * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.moons > 0) {
    ctx.fillStyle = 'rgba(220,225,235,0.9)';
    ctx.beginPath();
    ctx.arc(sx + p.radius * 1.5, sy - p.radius * 1.1, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Surveyed mark / scanned label.
  if (p.surveyed) {
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The survey ring passes where the label sits; drop the label while surveying.
  const surveying =
    game.survey && game.survey.kind === 'planet' && game.survey.ref === p;
  const labelDy = surveying ? 26 : 0;
  ctx.font = FONT_LABEL;
  ctx.textAlign = 'center';
  if (p.scanned) {
    ctx.fillStyle = p.surveyed ? '#7dffb0' : '#dfeaff';
    ctx.fillText(`${p.surveyed ? '✓ ' : ''}${p.name}`, sx, sy + p.radius + 18 + labelDy);
    ctx.font = FONT_SMALL;
    ctx.fillStyle = 'rgba(190, 210, 240, 0.8)';
    ctx.fillText(`${p.label} · science ${p.value}`, sx, sy + p.radius + 34 + labelDy);
  } else {
    ctx.fillStyle = 'rgba(200, 215, 240, 0.65)';
    ctx.fillText(`${p.name} — unscanned`, sx, sy + p.radius + 18 + labelDy);
  }
  ctx.textAlign = 'left';
}

function drawAnomalyIcon(ctx, icon, x, y, visited) {
  ctx.fillStyle = visited ? 'rgba(170,185,205,0.9)' : '#ffd66e';
  ctx.strokeStyle = visited ? 'rgba(170,185,205,0.9)' : '#ffd66e';
  ctx.lineWidth = 2;
  if (icon === 'derelict') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.fillRect(-14, -3, 28, 6);
    ctx.fillRect(-6, -8, 12, 5);
    ctx.fillRect(8, -2, 8, 4);
    ctx.restore();
  } else if (icon === 'ruins') {
    ctx.beginPath();
    ctx.arc(x, y + 8, 12, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 8);
    ctx.lineTo(x - 12, y + 12);
    ctx.moveTo(x + 12, y + 8);
    ctx.lineTo(x + 12, y + 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'comet') {
    ctx.beginPath();
    ctx.arc(x + 4, y - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = visited ? 'rgba(170,185,205,0.6)' : 'rgba(255, 214, 110, 0.7)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 18, y + 14);
    ctx.moveTo(x + 2, y + 4);
    ctx.lineTo(x - 12, y + 18);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x, y - 20);
    ctx.moveTo(x, y + 12);
    ctx.lineTo(x, y + 20);
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x - 20, y);
    ctx.moveTo(x + 12, y);
    ctx.lineTo(x + 20, y);
    ctx.stroke();
  }
}

function drawShip(ctx, game, ox, oy) {
  const ship = game.ship;
  const sx = ship.x + ox;
  const sy = ship.y + oy;

  // Engine trail.
  for (const t of ship.trail) {
    const a = (t.life / 0.5) * 0.35;
    ctx.fillStyle = `rgba(120, 180, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(t.x + ox, t.y + oy, 3.5 * (t.life / 0.5) + 1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Engine flame.
  if (ship.flame > 0.05) {
    const fl = 16 + ship.flame * 14 + Math.sin(game.time * 40) * 3;
    const fg = ctx.createLinearGradient(-12, 0, -12 - fl, 0);
    fg.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    fg.addColorStop(0.5, 'rgba(255, 140, 60, 0.7)');
    fg.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - fl, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart silhouette with twin wings and a canopy.
  ctx.fillStyle = '#dfe8f5';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-10, -7);
  ctx.lineTo(-16, -14);
  ctx.lineTo(-12, -4);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-12, 4);
  ctx.lineTo(-16, 14);
  ctx.lineTo(-10, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5f7ea8';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.ellipse(8, 0, 6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 120, 120, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(-18, -16);
  ctx.moveTo(-14, 12);
  ctx.lineTo(-18, 16);
  ctx.stroke();
  ctx.restore();

  // Ship label.
  ctx.font = FONT_LABEL;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfe0ff';
  ctx.fillText('SS MERIDIAN', sx, sy + 34);
  ctx.textAlign = 'left';
}

function drawHud(ctx, game) {
  const ship = game.ship;
  // Top bar.
  panel(ctx, 16, 12, 1248, 64, 0.78);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('STARLIGHT VOYAGE', 32, 38);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(160, 190, 235, 0.85)';
  ctx.fillText('EXPEDITION 7 · THE VEIL SECTOR', 32, 58);

  const stats = [
    { label: 'FUEL', value: Math.round(game.fuel), frac: game.fuel / 100, color: game.fuel < 25 ? '#ff6b5e' : '#ffb347', suffix: '' },
    { label: 'HULL', value: Math.round(game.hull), frac: game.hull / 100, color: game.hull < 30 ? '#ff6b5e' : '#7dffb0', suffix: '' },
    { label: 'SUPPLIES', value: game.supplies, frac: game.supplies / 42, color: game.supplies <= 5 ? '#ff6b5e' : '#8fd0ff', suffix: ' sols' },
  ];
  let x = 330;
  for (const s of stats) {
    ctx.fillStyle = 'rgba(160, 190, 235, 0.85)';
    ctx.font = FONT_LABEL;
    ctx.fillText(s.label, x, 32);
    ctx.fillStyle = '#fff';
    ctx.font = FONT_HUD_BIG;
    ctx.fillText(`${s.value}${s.suffix}`, x + 76, 40);
    bar(ctx, x, 48, 130, 9, s.frac, s.color);
    x += 225;
  }
  // Science / salvage / systems.
  const right = [
    { label: 'SCIENCE', value: String(game.science), color: '#ffd66e' },
    { label: 'SALVAGE', value: String(game.salvage), color: '#c9a2ff' },
    { label: 'CHARTED', value: `${game.systemsCharted} / 8`, color: '#8fd0ff' },
  ];
  x = 1010;
  for (const s of right) {
    ctx.fillStyle = 'rgba(160, 190, 235, 0.85)';
    ctx.font = FONT_LABEL;
    ctx.fillText(s.label, x, 32);
    ctx.fillStyle = s.color;
    ctx.font = FONT_HUD_BIG;
    ctx.fillText(s.value, x, 56);
    x += 82;
  }

  // Objective panel (left).
  panel(ctx, 16, 92, 268, 132, 0.72);
  ctx.fillStyle = '#ffd66e';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', 30, 116);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = FONT_LOG;
  const objLines = game.sector.beaconRevealed
    ? ['The Beacon is in the', 'Veyl’s End system.', 'Survey Beacon Prime', 'to complete the trip.']
    : ['Find the Beacon of the', 'First Cartographers.', 'Follow the Long Signal,', 'or chart 5 systems.'];
  objLines.forEach((line, i) => ctx.fillText(line, 30, 138 + i * 17));
  ctx.fillStyle = 'rgba(160, 190, 235, 0.85)';
  ctx.font = FONT_SMALL;
  ctx.fillText(`Sol ${game.sol} · ${Math.ceil(SOL_SECONDS - game.solClock)}s to next sol`, 30, 214);

  // Discovery log (right).
  panel(ctx, 940, 92, 324, 218, 0.72);
  ctx.fillStyle = '#ffd66e';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EXPEDITION LOG', 956, 116);
  ctx.font = FONT_LOG;
  let logY = 136;
  for (const entry of game.log.slice(-5)) {
    const lines = wrapLogLines(ctx, `SOL ${String(entry.sol).padStart(2, '0')} — ${entry.text}`, 292);
    ctx.fillStyle = 'rgba(210, 225, 250, 0.9)';
    for (const line of lines) {
      if (logY > 296) break;
      ctx.fillText(line, 956, logY);
      logY += 15;
    }
    logY += 6;
    if (logY > 296) break;
  }

  // Target prompt (bottom centre).
  if (game.target) {
    const speed = Math.hypot(ship.vx, ship.vy);
    const label =
      game.target.kind === 'planet'
        ? `${game.target.planet.name} — ${game.target.planet.label}`
        : game.target.anomaly.label;
    panel(ctx, 440, 700, 400, 56, 0.8);
    ctx.fillStyle = '#fff';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 640, 722);
    ctx.font = FONT_SMALL;
    ctx.fillStyle = speed < 70 ? '#7dffb0' : '#ffb347';
    ctx.fillText(
      speed < 70 ? 'HOLD  F  TO  SURVEY' : 'SLOW DOWN TO SURVEY  (brake: S)',
      640,
      744,
    );
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = 'rgba(160, 190, 235, 0.75)';
    ctx.font = FONT_SMALL;
    ctx.textAlign = 'center';
    ctx.fillText('W A S D thrust · click to set a course · E scan (2 fuel) · F survey near a world · M sector map · H help', 640, 786);
    ctx.textAlign = 'left';
  }

  // Discovery banner.
  if (game.banner) {
    const a = clamp(game.banner.t / 0.8, 0, 1);
    ctx.globalAlpha = a;
    panel(ctx, 340, 150, 600, 84, 0.85);
    ctx.fillStyle = '#ffd66e';
    ctx.font = '700 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.banner.title, 640, 186);
    ctx.fillStyle = '#e8f0ff';
    ctx.font = FONT_LOG;
    ctx.fillText(game.banner.sub, 640, 212);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function wrapLogLines(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawSectorMap(ctx, game) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = FONT_TITLE;
  ctx.font = '700 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SECTOR MAP — THE VEIL', 640, 64);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(160, 190, 235, 0.85)';
  ctx.fillText('M or click a system to close · charted systems glow blue · the Beacon waits at the far rim', 640, 90);
  ctx.textAlign = 'left';

  const mapX = 90;
  const mapY = 120;
  const mapW = 1100;
  const mapH = 620;
  const sx = (v) => mapX + (v / game.sector.width) * mapW;
  const sy = (v) => mapY + (v / game.sector.height) * mapH;

  // Nebula wash.
  for (const n of game.sector.nebulae) {
    const g = ctx.createRadialGradient(sx(n.x), sy(n.y), 0, sx(n.x), sy(n.y), n.r * 0.09);
    g.addColorStop(0, `rgba(${n.color}, ${n.alpha + 0.04})`);
    g.addColorStop(1, `rgba(${n.color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx(n.x) - 90, sy(n.y) - 90, 180, 180);
  }
  // Lanes between neighbouring systems.
  ctx.strokeStyle = 'rgba(120, 170, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  const order = [0, 1, 4, 6, 7, 5, 3, 2, 0];
  ctx.beginPath();
  order.forEach((i, k) => {
    const s = game.sector.systems[i];
    if (k === 0) ctx.moveTo(sx(s.x), sy(s.y));
    else ctx.lineTo(sx(s.x), sy(s.y));
  });
  ctx.stroke();
  ctx.setLineDash([]);

  for (const system of game.sector.systems) {
    const x = sx(system.x);
    const y = sy(system.y);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
    g.addColorStop(0, system.starColor.glow + 'aa');
    g.addColorStop(1, system.starColor.glow + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = system.starColor.core;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = system.charted ? '#8fd0ff' : 'rgba(200, 220, 255, 0.5)';
    ctx.lineWidth = system.charted ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = system.charted ? '#8fd0ff' : '#dfeaff';
    ctx.fillText(system.name, x, y - 22);
    ctx.font = FONT_SMALL;
    ctx.fillStyle = 'rgba(170, 195, 230, 0.85)';
    const surveyed = system.planets.filter((p) => p.surveyed).length;
    ctx.fillText(
      system.charted ? `charted · ${surveyed}/${system.planets.length} worlds` : `${system.planets.length} worlds · uncharted`,
      x,
      y + 30,
    );
    ctx.textAlign = 'left';
  }
  // Anomalies on the map.
  for (const anom of game.sector.anomalies) {
    ctx.fillStyle = anom.visited ? 'rgba(170,185,205,0.8)' : '#ffd66e';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(anom.visited ? '✓' : '?', sx(anom.x), sy(anom.y));
    ctx.textAlign = 'left';
  }
  // Ship marker.
  const shipX = sx(game.ship.x);
  const shipY = sy(game.ship.y);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(shipX, shipY, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SS MERIDIAN', shipX + 16, shipY + 4);
  ctx.textAlign = 'left';
  if (game.sector.beaconRevealed) {
    const bs = game.sector.systems[game.sector.beaconSystem];
    ctx.fillStyle = '#ff8fc0';
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⬢ THE BEACON', sx(bs.x), sy(bs.y) + 48);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd66e';
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText('S U R V E Y   E X P E D I T I O N   7', 640, 150);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = FONT_TITLE;
  ctx.fillText('STARLIGHT VOYAGE', 640, 225);
  ctx.fillStyle = 'rgba(200, 220, 255, 0.9)';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Eight uncharted systems. One lost Beacon. Forty-two sols of supplies.', 640, 268);

  panel(ctx, 330, 310, 620, 250, 0.8);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = FONT_HUD;
  const lines = [
    'Fly the survey ship SS Meridian across the Veil Sector.',
    'Scan worlds to learn what they are, survey them to learn',
    'what they are worth — and mind the fuel and the clock.',
    '',
    'W A S D / arrows — thrust & steer      Click — plot a course',
    'E — scan pulse (2 fuel)      F — survey a world (hold, near it)',
    'M — sector map      P — pause      H — help      X — mute',
    '',
    'Skim a star’s corona to refuel — the heat will cost you hull.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 340 + i * 22));
  ctx.textAlign = 'left';

  const blink = 0.55 + 0.45 * Math.sin(game.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#7dffb0';
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS  ENTER  TO  LAUNCH', 640, 620);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(160, 190, 235, 0.7)';
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  ctx.fillText('A complete expedition: chart systems, survey worlds, find the Beacon before supplies run out.', 640, 660);
  ctx.textAlign = 'left';
}

function drawPaused(ctx, game) {
  drawHud(ctx, game);
  ctx.fillStyle = 'rgba(3, 6, 14, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = FONT_TITLE;
  ctx.font = '700 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', 640, 380);
  ctx.fillStyle = 'rgba(200, 220, 255, 0.9)';
  ctx.font = FONT_HUD;
  ctx.fillText('P or ESC to resume · R restarts from the end screens', 640, 420);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game) {
  const s = game.endStats;
  const won = game.mode === 'won';
  ctx.fillStyle = won ? 'rgba(4, 14, 8, 0.72)' : 'rgba(14, 6, 8, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7dffb0' : '#ff8a7a';
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText(won ? 'THE BEACON ANSWERS' : 'EXPEDITION OVER', 640, 180);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(
    won
      ? 'Beacon Prime surveyed. The First Cartographers’ signal is home.'
      : 'The Meridian’s story ends here — but the Veil keeps its charts.',
    640,
    220,
  );

  panel(ctx, 390, 260, 500, 300, 0.85);
  ctx.fillStyle = '#ffd66e';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EXPEDITION REPORT — SOL ' + s.sols, 640, 292);
  ctx.fillStyle = '#fff';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('GRADE  ' + s.grade, 640, 348);
  const rows = [
    ['Science gathered', String(s.science)],
    ['Salvage recovered', String(s.salvage)],
    ['Systems charted', `${s.systems} / 8`],
    ['Worlds surveyed', String(s.planets)],
    ['Anomalies visited', String(s.anomalies)],
    ['Fuel left', `${s.fuel} · Hull ${s.hull}`],
  ];
  ctx.font = FONT_HUD;
  rows.forEach(([label, value], i) => {
    const y = 388 + i * 26;
    ctx.fillStyle = 'rgba(190, 210, 240, 0.9)';
    ctx.textAlign = 'right';
    ctx.fillText(label, 600, y);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(value, 680, y);
  });
  ctx.textAlign = 'center';
  const blink = 0.55 + 0.45 * Math.sin(game.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#7dffb0';
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS  R  OR  CLICK  TO  FLY  AGAIN', 640, 600);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  panel(ctx, 340, 180, 600, 380, 0.92);
  ctx.fillStyle = '#ffd66e';
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('FIELD MANUAL', 640, 220);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = FONT_HUD;
  ctx.textAlign = 'left';
  const lines = [
    'W / ↑ thrust · A D / ← → steer · S / ↓ brake',
    'Click — plot a course, the autopilot flies it',
    'E — scan pulse: reveals worlds in range (2 fuel)',
    'F — hold near a world or site to survey it',
    'M — sector map · P — pause · X — mute',
    '',
    'Fuel burns when you thrust. Scanning costs fuel.',
    'Surveying costs a sol of supplies. Sols tick by.',
    'Skim a star’s corona to refuel — it burns hull.',
    'Asteroid belts hurt. The derelict SS Kestrel',
    'carries fuel. The ruins carry science — and risk.',
    '',
    'Win: survey Beacon Prime in the Veyl’s End system.',
    'The Long Signal, or five charted systems, will',
    'give you its bearing.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 380, 252 + i * 22));
  ctx.fillStyle = 'rgba(160, 190, 235, 0.85)';
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  ctx.fillText('H to close', 640, 528);
  ctx.textAlign = 'left';
}
