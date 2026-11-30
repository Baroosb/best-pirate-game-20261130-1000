// world.js — the chart itself: water, land, dangers and harbours.
// The sea is a fixed sheet, 4800 by 3600 units, drawn the way an old
// chartmaker would: rhumb lines radiating from a rose, soundings in a
// small italic hand, islands with wobbled coasts, and every harbour
// marked with an anchor and its name in capitals.

export const WORLD = { w: 4800, h: 3600 };

const ISLAND_ROWS = [
  // x, y, radius, name — west to east, north to south, as surveyed.
  [700, 620, 210, 'GULLROCK'],
  [1750, 420, 150, 'TAMARIND KEY'],
  [3050, 700, 260, 'ISLA DE LA SERPIENTE'],
  [4150, 520, 170, 'CAPE LAMENTO'],
  [950, 1750, 240, 'THE WIDOWS TEETH'],
  [2350, 1500, 130, 'PALM ATOLL'],
  [3600, 1750, 220, 'SAN BRUNO'],
  [600, 2950, 180, 'RUMRUNNER SHOAL'],
  [2050, 2750, 270, 'ISLA TORTUGA MENOR'],
  [3350, 3050, 160, 'DEAD MANS CAY'],
  [4400, 2600, 200, 'THE LAST LIGHT'],
];
export const ISLANDS = ISLAND_ROWS.map(([x, y, r, name]) => ({ x, y, r, name }));

const REEF_ROWS = [
  [1450, 1050], [2650, 1050], [3850, 1150], [1550, 2150],
  [2950, 2300], [1250, 3250], [2750, 3300], [4050, 2050],
];
export const REEFS = REEF_ROWS.map(([x, y]) => ({ x, y }));

const PORT_ROWS = [
  ['PORT SALTWIND', 480, 1050, { Rum: 18, Spice: 42, Silk: 65, Sugar: 12 }],
  ['HAVANA DEL VIENTO', 3250, 1150, { Rum: 26, Spice: 30, Silk: 48, Sugar: 16 }],
  ['PUERTO ESCONDIDO', 2250, 3250, { Rum: 12, Spice: 55, Silk: 80, Sugar: 9 }],
];
export const PORTS = PORT_ROWS.map(([name, x, y, prices]) => ({ name, x, y, prices }));

export function islandAt(x, y) {
  let found = null;
  for (const isl of ISLANDS) {
    const dx = x - isl.x;
    const dy = y - isl.y;
    if (dx * dx + dy * dy < (isl.r * 0.92) * (isl.r * 0.92)) found = isl;
  }
  return found;
}

function coastPath(ctx, isl, scale) {
  // One wobbled ring for a given scale of the island: the wobble is a
  // fixed sum of sines keyed to the island's position, so the coast is
  // the same every frame and never swims.
  ctx.beginPath();
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = 1
      + 0.09 * Math.sin(a * 3 + isl.x * 0.01)
      + 0.05 * Math.cos(a * 5 + isl.y * 0.01)
      + 0.03 * Math.sin(a * 7 + isl.r);
    const px = Math.cos(a) * isl.r * scale * wobble;
    const py = Math.sin(a) * isl.r * scale * wobble * 0.78;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function paintIsland(ctx, isl) {
  ctx.save();
  ctx.translate(isl.x, isl.y);
  const layers = [
    [1.0, '#d9c084'],
    [0.86, '#9aa653'],
    [0.62, '#7d8f43'],
  ];
  for (const [scale, fill] of layers) {
    coastPath(ctx, isl, scale);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  coastPath(ctx, isl, 1.0);
  ctx.strokeStyle = 'rgba(90, 70, 30, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#3f4a1f';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(isl.name, 0, 6);
  ctx.restore();
}

function paintReef(ctx, reef) {
  ctx.save();
  ctx.translate(reef.x, reef.y);
  ctx.strokeStyle = 'rgba(240, 230, 200, 0.65)';
  ctx.lineWidth = 2;
  const marks = [[-26, -8], [0, 6], [26, -6], [-12, 16], [14, 18]];
  for (const [dx, dy] of marks) {
    ctx.beginPath();
    ctx.moveTo(dx - 6, dy - 6);
    ctx.lineTo(dx + 6, dy + 6);
    ctx.moveTo(dx + 6, dy - 6);
    ctx.lineTo(dx - 6, dy + 6);
    ctx.stroke();
  }
  ctx.restore();
}

function paintPort(ctx, port) {
  ctx.save();
  ctx.translate(port.x, port.y);
  ctx.fillStyle = '#e6d194';
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6b35';
  ctx.fillRect(-52, -6, 104, 10);
  const houses = [-34, -10, 16, 38];
  ctx.fillStyle = '#a33b2e';
  for (const dx of houses) ctx.fillRect(dx, -26, 16, 20);
  ctx.fillStyle = '#f3e5c3';
  for (const dx of houses) {
    ctx.beginPath();
    ctx.moveTo(dx - 2, -26);
    ctx.lineTo(dx + 8, -36);
    ctx.lineTo(dx + 18, -26);
    ctx.fill();
  }
  ctx.fillStyle = '#2c2115';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚓ ' + port.name, 0, 92);
  ctx.restore();
}

function paintRose(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(240, 228, 190, 0.20)';
  ctx.fillStyle = 'rgba(240, 228, 190, 0.16)';
  for (let point = 0; point < 8; point++) {
    const a = (point / 8) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(120, -13);
    ctx.lineTo(150, 0);
    ctx.lineTo(120, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(240, 228, 190, 0.5)';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -128);
  ctx.restore();
}

function paintSoundings(ctx) {
  // Depth figures in a small italic hand, scattered by a seeded walk so
  // the page is identical on every load.
  ctx.fillStyle = 'rgba(235, 225, 195, 0.35)';
  ctx.font = 'italic 13px Georgia, serif';
  ctx.textAlign = 'center';
  let state = 7;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    const sx = next() * WORLD.w;
    const sy = next() * WORLD.h;
    const depth = 3 + Math.floor(next() * 40);
    if (islandAt(sx, sy)) continue;
    ctx.fillText(String(depth), sx, sy);
  }
}

function paintSerpent(ctx, x, y) {
  // A marginalia sea-serpent in the empty south-west water, the way
  // chartmakers filled blank ocean: three humps and a curled neck.
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(240, 228, 190, 0.28)';
  ctx.lineWidth = 3;
  for (const hx of [-70, -25, 20]) {
    ctx.beginPath();
    ctx.arc(hx, 0, 22, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.quadraticCurveTo(70, -6, 66, -34);
  ctx.quadraticCurveTo(63, -48, 50, -46);
  ctx.stroke();
  ctx.restore();
}

function paintLatitudeLabels(ctx) {
  // Small degree figures down the western edge, as a chart graticule
  // would carry them: pure decoration, but it sells the sheet.
  ctx.fillStyle = 'rgba(240, 228, 190, 0.30)';
  ctx.font = 'italic 12px Georgia, serif';
  ctx.textAlign = 'left';
  for (let gy = 400; gy < WORLD.h; gy += 400) {
    const degrees = 12 + Math.round(gy / 400);
    ctx.fillText(degrees + '° N', 18, gy - 8);
  }
}

export function drawChart(ctx, cam) {
  const { x0, y0, w, h } = cam;
  const water = ctx.createLinearGradient(0, 0, 0, h);
  water.addColorStop(0, '#17697a');
  water.addColorStop(0.5, '#14606e');
  water.addColorStop(1, '#0f5265');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(-x0, -y0);

  ctx.strokeStyle = 'rgba(240, 228, 190, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 0; gx <= WORLD.w; gx += 400) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, WORLD.h);
  }
  for (let gy = 0; gy <= WORLD.h; gy += 400) {
    ctx.moveTo(0, gy);
    ctx.lineTo(WORLD.w, gy);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(240, 228, 190, 0.07)';
  ctx.beginPath();
  for (let ray = 0; ray < 16; ray++) {
    const a = (ray / 16) * Math.PI * 2;
    ctx.moveTo(2400, 1800);
    ctx.lineTo(2400 + Math.cos(a) * 3400, 1800 + Math.sin(a) * 3400);
  }
  ctx.stroke();
  paintRose(ctx, 2400, 1800);
  paintLatitudeLabels(ctx);
  paintSoundings(ctx);
  paintSerpent(ctx, 1500, 3350);

  for (const isl of ISLANDS) paintIsland(ctx, isl);
  for (const reef of REEFS) paintReef(ctx, reef);
  for (const port of PORTS) paintPort(ctx, port);

  ctx.restore();
}
