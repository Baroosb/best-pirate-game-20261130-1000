// wind.js — the weather system: one breeze, veering and gusting.
// A single Wind object owns the air over the whole chart. Its direction
// is where the air moves TOWARD, measured in radians like a heading, and
// its strength is in knots. Two slow sines steer the veer, two faster
// ones breathe the gusts, so the wind feels alive without ever jumping:
// a captain who watches the rose can plan a board two minutes ahead and
// mostly be right, which is exactly how a real breeze rewards attention.

const TAU = Math.PI * 2;

export function normAngle(a) {
  let out = a;
  while (out > Math.PI) out -= TAU;
  while (out < -Math.PI) out += TAU;
  return out;
}

const COMPASS_FROM = [
  'east', 'south-east', 'south', 'south-west',
  'west', 'north-west', 'north', 'north-east',
];

export class Wind {
  constructor() {
    this.dir = Math.PI * 0.75;
    this.base = 11;
    this.strength = this.base;
    this.t = 0;
  }

  update(dt) {
    this.t += dt;
    const veerSlow = Math.sin(this.t * 0.021) * 0.00035;
    const veerFast = Math.sin(this.t * 0.11) * 0.00006;
    this.dir += veerSlow + veerFast;
    const gustMain = Math.sin(this.t * 0.23) * 1.6;
    const gustRipple = Math.sin(this.t * 0.71 + 2.0) * 0.9;
    const raw = this.base + gustMain + gustRipple;
    this.strength = raw < 4 ? 4 : raw;
  }

  // Sailing quality for a heading, from 1 (wind dead astern, a run) down
  // through a reach to 0.12 head-to-wind, where a square rigger is in
  // irons and barely steerage way remains.
  pointOfSail(heading) {
    const astern = Math.abs(normAngle(heading - this.dir));
    if (astern > Math.PI - 0.42) return 0.12;
    const reachLoss = Math.sin(astern / 2) * 0.45;
    const closeHauledLoss = astern > 2.5 ? 0.25 : 0;
    return 1.0 - reachLoss - closeHauledLoss;
  }

  compassName() {
    const from = normAngle(this.dir + Math.PI);
    const wrapped = ((from % TAU) + TAU) % TAU;
    const idx = Math.round(wrapped / (Math.PI / 4)) % 8;
    return COMPASS_FROM[idx];
  }
}
