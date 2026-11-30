// render.js — putting a frame on the screen: order, camera, weather.
// The order never changes: chart first, then the swell that rolls over
// it, then every other sail, then shot and splashes, then the aiming arc
// and finally your own brig on top, because she is the one ship whose
// position you must never lose in a fight. A vignette darkens the sheet
// edges last, like the border of the chart itself.

import { drawChart, WORLD } from './world.js';

export function makeCamera(viewW, viewH) {
  const cam = { x0: 0, y0: 0, w: viewW, h: viewH };
  return cam;
}

export function followCamera(cam, ship) {
  const maxX = WORLD.w - cam.w;
  const maxY = WORLD.h - cam.h;
  cam.x0 = ship.x - cam.w / 2;
  cam.y0 = ship.y - cam.h / 2;
  if (cam.x0 < 0) cam.x0 = 0;
  if (cam.y0 < 0) cam.y0 = 0;
  if (cam.x0 > maxX) cam.x0 = maxX;
  if (cam.y0 > maxY) cam.y0 = maxY;
}

function paintSwell(ctx, cam, time) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let band = 0; band < 7; band++) {
    const drift = (band * 173 + time * 22) % (cam.h + 160);
    const y = cam.y0 + drift - 80;
    ctx.beginPath();
    ctx.ellipse(cam.x0 + cam.w / 2, y, cam.w * 0.62, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintVignette(ctx, cam) {
  const inner = cam.h * 0.42;
  const outer = cam.h * 0.85;
  const v = ctx.createRadialGradient(cam.w / 2, cam.h / 2, inner, cam.w / 2, cam.h / 2, outer);
  v.addColorStop(0, 'rgba(20, 30, 20, 0)');
  v.addColorStop(1, 'rgba(10, 22, 26, 0.35)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, cam.w, cam.h);
}

export function drawScene(ctx, cam, state) {
  drawChart(ctx, cam);
  ctx.save();
  ctx.translate(-cam.x0, -cam.y0);
  paintSwell(ctx, cam, state.time);
  for (const enemy of state.enemies) enemy.draw(ctx);
  state.cannons.draw(ctx);
  if (state.aiming) state.cannons.drawArc(ctx, state.ship, state.aimSide);
  state.ship.draw(ctx);
  ctx.restore();
  paintVignette(ctx, cam);
}

function roseRing(ctx, cx, cy) {
  ctx.strokeStyle = '#7a5c2e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#5d421c';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, 14);
}

function roseArrow(ctx, cx, cy, wind) {
  const len = 12 + wind.strength * 1.6;
  const dx = Math.cos(wind.dir);
  const dy = Math.sin(wind.dir);
  ctx.strokeStyle = '#a33b2e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - dx * len * 0.5, cy - dy * len * 0.5);
  ctx.lineTo(cx + dx * len, cy + dy * len);
  ctx.stroke();
  ctx.fillStyle = '#a33b2e';
  ctx.beginPath();
  ctx.arc(cx + dx * len, cy + dy * len, 4, 0, Math.PI * 2);
  ctx.fill();
}

function roseShipTick(ctx, cx, cy, ship) {
  const dx = Math.cos(ship.heading);
  const dy = Math.sin(ship.heading);
  ctx.strokeStyle = '#2c4a5a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + dx * 30, cy + dy * 30);
  ctx.lineTo(cx + dx * 38, cy + dy * 38);
  ctx.stroke();
}

export function drawWindRose(canvas, wind, ship) {
  const ctx = canvas.getContext('2d');
  const cx = 46;
  const cy = 46;
  ctx.clearRect(0, 0, 92, 92);
  roseRing(ctx, cx, cy);
  roseArrow(ctx, cx, cy, wind);
  roseShipTick(ctx, cx, cy, ship);
}
