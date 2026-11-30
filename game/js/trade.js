// trade.js — harbourside arithmetic: prices, hands, repairs, the HUD.
// Three ports, four goods, twelve prices apiece of gossip: every harbour
// wants something different, so the same ton of silk is ballast in one
// roadstead and a fortune in another. The functions here are the whole
// economy. Buying, selling, hiring and repairing each check their own
// rule and refuse quietly when it fails, so a button can simply call
// them and repaint; the panel code never re-derives a price or a limit.

export const GOODS = ['Rum', 'Spice', 'Silk', 'Sugar'];
export const HOLD_CAPACITY = 40;
const HIRE_COST = 12;
const CREW_MAX = 30;
const REPAIR_PER_POINT = 2;

export function nearestPort(ship, ports) {
  let harbour = null;
  for (const port of ports) {
    const dx = ship.x - port.x;
    const dy = ship.y - port.y;
    if (dx * dx + dy * dy < 150 * 150) harbour = port;
  }
  return harbour;
}

export function buy(ship, port, good) {
  const price = port.prices[good];
  const noGold = ship.gold < price;
  const noRoom = ship.cargoTons() >= HOLD_CAPACITY;
  if (noGold || noRoom) return false;
  ship.gold -= price;
  ship.cargo[good] += 1;
  return true;
}

export function sell(ship, port, good) {
  if (ship.cargo[good] <= 0) return false;
  ship.cargo[good] -= 1;
  ship.gold += port.prices[good];
  return true;
}

export function hire(ship) {
  if (ship.gold < HIRE_COST) return false;
  if (ship.crew >= CREW_MAX) return false;
  ship.gold -= HIRE_COST;
  ship.crew += 1;
  return true;
}

export function repair(ship) {
  const missing = 100 - ship.hull;
  if (missing <= 0) return false;
  const affordable = Math.floor(ship.gold / REPAIR_PER_POINT);
  const fixed = Math.min(missing, affordable);
  if (fixed <= 0) return false;
  ship.gold -= fixed * REPAIR_PER_POINT;
  ship.hull += fixed;
  return true;
}

function goodsRow(ship, port, els, audio, good) {
  const row = document.createElement('div');
  row.className = 'row';
  const label = document.createElement('span');
  label.textContent = `${good} — ${port.prices[good]} g / ton (you hold ${ship.cargo[good]})`;
  const buyBtn = document.createElement('button');
  buyBtn.textContent = 'BUY';
  buyBtn.disabled = ship.gold < port.prices[good] || ship.cargoTons() >= HOLD_CAPACITY;
  buyBtn.onclick = () => {
    if (!buy(ship, port, good)) return;
    audio.clink();
    renderPortPanel(ship, port, els, audio);
    syncHud(ship, els);
  };
  const sellBtn = document.createElement('button');
  sellBtn.textContent = 'SELL';
  sellBtn.disabled = ship.cargo[good] <= 0;
  sellBtn.onclick = () => {
    if (!sell(ship, port, good)) return;
    audio.clink();
    renderPortPanel(ship, port, els, audio);
    syncHud(ship, els);
  };
  row.append(label, buyBtn, sellBtn);
  return row;
}

export function renderPortPanel(ship, port, els, audio) {
  els.portName.textContent = '⚓ ' + port.name;
  els.portGoods.innerHTML = '';
  for (const good of GOODS) {
    els.portGoods.appendChild(goodsRow(ship, port, els, audio, good));
  }
  els.hire.onclick = () => {
    if (!hire(ship)) return;
    audio.clink();
    renderPortPanel(ship, port, els, audio);
    syncHud(ship, els);
  };
  els.repair.onclick = () => {
    if (!repair(ship)) return;
    audio.clink();
    renderPortPanel(ship, port, els, audio);
    syncHud(ship, els);
  };
}

function sailWord(trim) {
  if (trim > 0.85) return 'full';
  if (trim > 0.45) return 'half';
  if (trim > 0.05) return 'short';
  return 'bare poles';
}

function cargoRows(ship, els) {
  els.cargoList.innerHTML = '';
  let anyCargo = false;
  for (const good of GOODS) {
    if (ship.cargo[good] <= 0) continue;
    anyCargo = true;
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<span>${good}</span><b>${ship.cargo[good]} t</b>`;
    els.cargoList.appendChild(row);
  }
  if (anyCargo) return;
  const empty = document.createElement('div');
  empty.className = 'empty';
  empty.textContent = 'The hold is empty — buy low at a port.';
  els.cargoList.appendChild(empty);
}

export function syncHud(ship, els) {
  els.gold.textContent = String(ship.gold);
  els.plunder.textContent = String(ship.plunder);
  els.hull.textContent = String(Math.round(ship.hull));
  els.hullBar.style.width = Math.max(0, ship.hull) + '%';
  els.sails.textContent = sailWord(ship.trim);
  els.speed.textContent = ship.speed.toFixed(1) + ' kn';
  els.crew.textContent = ship.crew + ' hands';
  els.hold.textContent = `${ship.cargoTons()} / ${HOLD_CAPACITY} t`;
  cargoRows(ship, els);
}
