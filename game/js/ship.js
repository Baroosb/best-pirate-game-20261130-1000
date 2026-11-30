// ship.js — the player's brig and the shared way of drawing a ship.
// A brig's speed is three things multiplied together: how much sail she
// carries, how kindly the wind meets that sail, and how deep she sits.
// A deep hold is money waiting to happen and knots already lost; a big
// crew is the opposite trade, paying gold to move canvas and guns faster.

import { islandAt, WORLD } from './world.js';

const HOLD_TONS = 40;
const LIGHT_SPEED = 13.5;
const LADEN_PENALTY = 5.0;

export class Ship {
  constructor() {
    this.x = 1150;
    this.y = 1250;
    this.heading = Math.PI * 0.8;
    this.speed = 0;
    this.trim = 0.75;
    this.hull = 100;
    this.gold = 240;
    this.plunder = 0;
    this.crew = 14;
    this.cargo = { Rum: 4, Spice: 0, Silk: 0, Sugar: 6 };
    this.bob = Math.random() * 10;
    this.heel = 0;
  }

  cargoTons() {
    let tons = 0;
    for (const good of Object.keys(this.cargo)) tons += this.cargo[good];
    return tons;
  }

  maxSpeed() {
    const laden = this.cargoTons() / HOLD_TONS;
    return LIGHT_SPEED - laden * LADEN_PENALTY;
  }

  update(dt, keys, wind) {
    const wayOn = Math.min(1, Math.abs(this.speed) / 6);
    const helm = 0.85 * (0.25 + wayOn * 0.75);
    if (keys.left) this.heading -= helm * dt;
    if (keys.right) this.heading += helm * dt;

    const hands = 0.28 + this.crew * 0.012;
    if (keys.up) this.trim = Math.min(1, this.trim + hands * dt);
    if (keys.down) this.trim = Math.max(0, this.trim - hands * dt);

    const drive = wind.pointOfSail(this.heading) * (wind.strength / 12);
    const target = this.maxSpeed() * this.trim * drive;
    const approach = Math.min(1, dt * 0.55);
    this.speed += (target - this.speed) * approach;

    // Heel follows the drive: a pressed ship leans, a becalmed one sits
    // upright. Purely cosmetic, but it reads as wind at a glance.
    const heelTarget = drive * this.trim * 0.16;
    this.heel += (heelTarget - this.heel) * Math.min(1, dt * 2);

    const stepX = Math.cos(this.heading) * this.speed * dt * 9;
    const stepY = Math.sin(this.heading) * this.speed * dt * 9;
    const nextX = this.x + stepX;
    const nextY = this.y + stepY;
    if (islandAt(nextX, nextY)) {
      this.speed *= 0.4;
    } else {
      this.x = nextX;
      this.y = nextY;
    }
    if (this.x < 60) this.x = 60;
    if (this.x > WORLD.w - 60) this.x = WORLD.w - 60;
    if (this.y < 60) this.y = 60;
    if (this.y > WORLD.h - 60) this.y = WORLD.h - 60;
    this.bob += dt * (1.2 + this.speed * 0.12);
  }

  draw(ctx) {
    drawShipShape(ctx, this.x, this.y, this.heading, this.bob, {
      hull: '#5d3a1a',
      trim: '#a33b2e',
      sail: '#f6efdb',
      sailShade: '#ddd0ac',
      flag: '#a33b2e',
      name: null,
      hp: this.hull,
    });
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.heading);
    const flutter = Math.sin(this.bob * 2) * 3;
    ctx.fillStyle = '#a33b2e';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-20 - flutter, -30);
    ctx.lineTo(0, -26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function paintWake(ctx) {
  ctx.strokeStyle = 'rgba(240, 246, 240, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-34, -8);
  ctx.lineTo(-64, -12);
  ctx.moveTo(-34, 8);
  ctx.lineTo(-64, 12);
  ctx.stroke();
  ctx.fillStyle = 'rgba(240, 246, 240, 0.12)';
  ctx.beginPath();
  ctx.ellipse(-44, 0, 20, 9, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintHull(ctx, style) {
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.lineTo(22, -13);
  ctx.lineTo(-30, -12);
  ctx.lineTo(-40, 0);
  ctx.lineTo(-30, 12);
  ctx.lineTo(22, 13);
  ctx.closePath();
  ctx.fillStyle = style.hull;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 4, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = style.trim;
  ctx.fillRect(-30, -3, 62, 6);
}

function paintSails(ctx, bob, style) {
  for (const mastX of [16, -14]) {
    ctx.fillStyle = '#3a2712';
    ctx.fillRect(mastX - 2, -3, 4, 6);
    const belly = 9 + Math.sin(bob + mastX) * 1.5;
    ctx.beginPath();
    ctx.moveTo(mastX, -30);
    ctx.quadraticCurveTo(mastX + belly, -14, mastX, 2);
    ctx.quadraticCurveTo(mastX + belly * 0.7, 16, mastX, 30);
    ctx.quadraticCurveTo(mastX - 4, 0, mastX, -30);
    ctx.closePath();
    ctx.fillStyle = style.sail;
    ctx.fill();
    ctx.strokeStyle = style.sailShade;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(44, 0);
  ctx.lineTo(18, -16);
  ctx.lineTo(18, 2);
  ctx.closePath();
  ctx.fillStyle = style.sail;
  ctx.fill();
}

function paintHealthRibbon(ctx, x, y, style) {
  ctx.fillStyle = 'rgba(10, 25, 30, 0.55)';
  ctx.fillRect(x - 34, y - 62, 68, 8);
  ctx.fillStyle = style.hp > 45 ? '#9fc46a' : '#d4692f';
  ctx.fillRect(x - 33, y - 61, 66 * Math.max(0, style.hp) / 100, 6);
  ctx.fillStyle = '#f3e5c3';
  ctx.font = 'italic 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(style.name, x, y - 70);
}

// One drawing routine for every sail on the chart. Enemies arrive with
// their own colours, so a silhouette at the edge of the screen already
// tells you whose broadside to expect.
export function drawShipShape(ctx, x, y, heading, bob, style) {
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * 2.2);
  ctx.rotate(heading);
  paintWake(ctx);
  paintHull(ctx, style);
  paintSails(ctx, bob, style);
  ctx.restore();
  if (style.name) paintHealthRibbon(ctx, x, y, style);
}
