// enemy.js — the other captains: what they want, how they hunt, how
// they die. Three kinds of sail share the chart, each painted in her own
// colours by ship.js. All of them wander waypoint to waypoint when the
// sea is empty, and all of them turn hunter inside six hundred units:
// chase, close to honest gun range, and fire the broadside that bears.
// A captain whose hull reaches nothing does not vanish; she sinks over
// a few seconds, fading as she settles, and her loot is paid by main.js.

import { normAngle } from './wind.js';
import { islandAt, WORLD } from './world.js';
import { drawShipShape } from './ship.js';

const KIND_ROWS = [
  // name, hull paint, trim, sail, sail shade, hit points, speed, guns, loot
  ['HMS Petrel', '#26343e', '#31517a', '#e9e4d2', '#c9c2a8', 70, 10.5, 5, 90],
  ['La Venganza', '#40222a', '#7a2436', '#e8b7a0', '#c98f78', 85, 9.5, 7, 140],
  ['Grey Gull', '#4a4a42', '#6d6d5e', '#d8d8ce', '#b5b5a8', 55, 11.5, 4, 60],
];

function kindOf(index) {
  const [name, hull, trim, sail, sailShade, hp, speed, guns, loot] = KIND_ROWS[index % KIND_ROWS.length];
  return { name, hull, trim, sail, sailShade, hp, speed, guns, loot };
}

const CHASE_RANGE = 620;
const FIRE_RANGE = 430;
const TOO_CLOSE = 90;
const WAYPOINT_MARGIN = 300;

export class Enemy {
  constructor(i) {
    const kind = kindOf(i);
    Object.assign(this, kind);
    this.maxHp = kind.hp;
    this.x = 600 + (i * 1370) % 3800;
    this.y = 500 + (i * 890) % 2600;
    if (islandAt(this.x, this.y)) {
      this.x += 500;
      this.y += 300;
    }
    this.heading = Math.random() * Math.PI * 2;
    this.speed = 4;
    this.wp = this.newWaypoint();
    this.reload = 2 + i * 1.5;
    this.sinking = 0;
    this.bob = Math.random() * 10;
    this.dead = false;
  }

  newWaypoint() {
    const x = WAYPOINT_MARGIN + Math.random() * (WORLD.w - WAYPOINT_MARGIN * 2);
    const y = WAYPOINT_MARGIN + Math.random() * (WORLD.h - WAYPOINT_MARGIN * 2);
    return { x, y };
  }

  distanceTo(other) {
    return Math.hypot(other.x - this.x, other.y - this.y);
  }

  steerToward(target, dt) {
    const wanted = Math.atan2(target.y - this.y, target.x - this.x);
    const turn = normAngle(wanted - this.heading);
    const limited = Math.max(-0.6 * dt, Math.min(0.6 * dt, turn));
    this.heading += limited;
  }

  moveShip(dt, cruise, wind) {
    const drive = 0.45 + wind.pointOfSail(this.heading) * 0.55;
    const nx = this.x + Math.cos(this.heading) * cruise * drive * dt * 9;
    const ny = this.y + Math.sin(this.heading) * cruise * drive * dt * 9;
    if (islandAt(nx, ny)) {
      this.wp = this.newWaypoint();
      return;
    }
    this.x = nx;
    this.y = ny;
  }

  maybeFire(dt, player, range, onFire) {
    this.reload -= dt;
    if (this.reload > 0) return;
    if (range >= FIRE_RANGE || range <= TOO_CLOSE) return;
    const bearing = Math.atan2(player.y - this.y, player.x - this.x);
    const side = Math.sign(Math.sin(normAngle(bearing - this.heading))) || 1;
    onFire(this, side, range);
    this.reload = 4.5 + Math.random() * 2;
  }

  update(dt, player, wind, onFire) {
    if (this.dead) return;
    if (this.sinking > 0) {
      this.sinking -= dt;
      if (this.sinking <= 0) this.dead = true;
      return;
    }
    const range = this.distanceTo(player);
    const hunting = range < CHASE_RANGE && player.hull > 0;
    const target = hunting ? player : this.wp;
    if (!hunting && this.distanceTo(this.wp) < 120) this.wp = this.newWaypoint();
    this.steerToward(target, dt);
    const cruise = hunting ? this.speed : this.speed * 0.55;
    this.moveShip(dt, cruise, wind);
    this.bob += dt * 1.6;
    if (hunting) this.maybeFire(dt, player, range, onFire);
  }

  hit(dmg) {
    this.hp -= dmg;
    const lost = this.hp <= 0;
    if (lost && this.sinking === 0) this.sinking = 2.6;
    return lost;
  }

  draw(ctx) {
    if (this.dead) return;
    ctx.save();
    if (this.sinking > 0) {
      ctx.globalAlpha = Math.max(0, this.sinking / 2.6);
      ctx.translate(0, (2.6 - this.sinking) * 9);
    }
    const label = this.sinking > 0 ? this.name + ' — sinking!' : this.name;
    const hpPercent = this.maxHp > 0 ? (this.hp / this.maxHp) * 100 : 0;
    drawShipShape(ctx, this.x, this.y, this.heading, this.bob, {
      hull: this.hull,
      trim: this.trim,
      sail: this.sail,
      sailShade: this.sailShade,
      name: label,
      hp: hpPercent,
    });
    ctx.restore();
  }
}

export function spawnEnemies(count) {
  const fleet = [];
  for (let i = 0; i < count; i++) fleet.push(new Enemy(i));
  return fleet;
}
