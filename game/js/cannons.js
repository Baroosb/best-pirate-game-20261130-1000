// cannons.js — gunnery: the arc you aim by, the shot you loose, the sea
// it falls into. One gravity, one muzzle velocity, no hidden dice: the
// dashed arc drawn on the water is the same integration the flying shot
// then obeys, sampled at a coarser step, so what you aim is what you get
// apart from the deliberate spread rolled per ball at the muzzle.

import { normAngle } from './wind.js';

const GRAVITY = 300;
const MUZZLE_SPEED = 330;
const HIT_RADIUS = 52;
const BALL_DAMAGE = 16;
const HULL_DAMAGE_FROM_BALL = 9;

function broadsideDirection(ship, side) {
  return ship.heading + side * Math.PI / 2;
}

function muzzlePosition(ship, dir) {
  return { x: ship.x + Math.cos(dir) * 40, y: ship.y + Math.sin(dir) * 40 };
}

function inheritedVelocity(ship) {
  return {
    vx: Math.cos(ship.heading) * ship.speed * 4,
    vy: Math.sin(ship.heading) * ship.speed * 4,
  };
}

export class Cannons {
  constructor(audio) {
    this.shots = [];
    this.splashes = [];
    this.reload = 0;
    this.audio = audio;
  }

  arcPoints(ship, side, rangeScale = 1) {
    const dir = broadsideDirection(ship, side);
    const inherited = inheritedVelocity(ship);
    const start = muzzlePosition(ship, dir);
    let vx = Math.cos(dir) * MUZZLE_SPEED * rangeScale + inherited.vx;
    let vy = Math.sin(dir) * MUZZLE_SPEED * rangeScale + inherited.vy;
    let vz = 105;
    let { x, y } = start;
    let z = 14;
    const points = [];
    const step = 0.09;
    for (let i = 0; i < 40; i++) {
      x += vx * step;
      y += vy * step;
      z += vz * step;
      vz -= GRAVITY * step;
      points.push({ x, y, z });
      if (z <= 0) break;
    }
    return points;
  }

  fire(ship, side, guns, from, spread = 0.05) {
    const dir = broadsideDirection(ship, side);
    const inherited = inheritedVelocity(ship);
    const start = muzzlePosition(ship, dir);
    for (let ball = 0; ball < guns; ball++) {
      const jitter = (Math.random() - 0.5) * spread * 2;
      const angle = dir + jitter;
      const power = MUZZLE_SPEED * (0.92 + Math.random() * 0.16);
      this.shots.push({
        x: start.x,
        y: start.y,
        z: 14,
        vx: Math.cos(angle) * power + inherited.vx,
        vy: Math.sin(angle) * power + inherited.vy,
        vz: 100 + Math.random() * 14,
        from,
      });
    }
    if (this.audio) this.audio.boom(guns);
  }

  playerReloadTime(crew) {
    const raw = 3.4 - crew * 0.07;
    return raw < 1.6 ? 1.6 : raw;
  }

  settleBall(ball, player, enemies, onEvent) {
    this.splashes.push({ x: ball.x, y: ball.y, t: 0 });
    if (this.audio) this.audio.splash();
    if (ball.from === 'player') {
      for (const enemy of enemies) {
        if (enemy.dead || enemy.sinking !== 0) continue;
        const near = Math.hypot(enemy.x - ball.x, enemy.y - ball.y) < HIT_RADIUS;
        if (!near) continue;
        const sunk = enemy.hit(BALL_DAMAGE);
        onEvent(sunk ? 'sunk' : 'hit', enemy);
      }
      return;
    }
    const nearPlayer = Math.hypot(player.x - ball.x, player.y - ball.y) < HIT_RADIUS;
    if (nearPlayer && player.hull > 0) {
      player.hull = Math.max(0, player.hull - HULL_DAMAGE_FROM_BALL);
      onEvent('hurt', null);
    }
  }

  update(dt, player, enemies, onEvent) {
    this.reload = Math.max(0, this.reload - dt);
    const stillFlying = [];
    for (const ball of this.shots) {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.z += ball.vz * dt;
      ball.vz -= GRAVITY * dt;
      if (ball.z > 0) {
        stillFlying.push(ball);
      } else {
        this.settleBall(ball, player, enemies, onEvent);
      }
    }
    this.shots = stillFlying;
    for (const splash of this.splashes) splash.t += dt;
    this.splashes = this.splashes.filter((splash) => splash.t < 0.8);
  }

  drawArc(ctx, ship, side) {
    const points = this.arcPoints(ship, side);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 244, 200, 0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 9]);
    ctx.beginPath();
    points.forEach((point, idx) => {
      if (idx === 0) ctx.moveTo(point.x, point.y - point.z);
      else ctx.lineTo(point.x, point.y - point.z);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const fall = points[points.length - 1];
    if (fall) this.drawFallMarker(ctx, fall);
    ctx.restore();
  }

  drawFallMarker(ctx, fall) {
    ctx.strokeStyle = 'rgba(255, 120, 80, 0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(fall.x, fall.y, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fall.x - 24, fall.y);
    ctx.lineTo(fall.x + 24, fall.y);
    ctx.moveTo(fall.x, fall.y - 24);
    ctx.lineTo(fall.x, fall.y + 24);
    ctx.stroke();
  }

  drawSplash(ctx, splash) {
    const radius = 6 + splash.t * 34;
    const fade = 1 - splash.t / 0.8;
    ctx.strokeStyle = `rgba(245, 250, 245, ${0.75 * fade})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(splash.x, splash.y, radius, radius * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(245, 250, 245, ${0.5 * fade})`;
    for (let drop = 0; drop < 5; drop++) {
      const a = (drop / 5) * Math.PI * 2 + splash.x;
      const dx = splash.x + Math.cos(a) * radius * 0.5;
      const dy = splash.y - splash.t * 26 + Math.sin(a) * 3;
      ctx.fillRect(dx, dy, 3, 5);
    }
  }

  drawBall(ctx, ball) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#191919';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - ball.z, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  draw(ctx) {
    for (const splash of this.splashes) this.drawSplash(ctx, splash);
    for (const ball of this.shots) this.drawBall(ctx, ball);
  }
}

export function sideToward(ship, worldX, worldY) {
  const bearing = Math.atan2(worldY - ship.y, worldX - ship.x);
  const relative = Math.sin(normAngle(bearing - ship.heading));
  return Math.sign(relative) || 1;
}
