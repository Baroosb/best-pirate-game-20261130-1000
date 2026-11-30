// main.js — Saltwind Reaches, assembled: input, loop, and judgement.
// Every other module owns one concern; this file owns the wiring. It
// builds the world once, translates keys and mouse into intent, steps
// the simulation in fixed order (wind, brig, enemies, shot), and paints
// through render.js. Combat and harbour events come back here as small
// callbacks, because only this file knows about messages, gold and the
// captain's log at the same time.

import { Wind } from './wind.js';
import { PORTS } from './world.js';
import { Ship } from './ship.js';
import { spawnEnemies } from './enemy.js';
import { Cannons, sideToward } from './cannons.js';
import { nearestPort, renderPortPanel, syncHud } from './trade.js';
import { makeCamera, followCamera, drawScene, drawWindRose } from './render.js';
import { Audio } from './audio.js';
import { CaptainLog } from './quests.js';

// --- The page -------------------------------------------------------------
function grab(id) {
  return document.getElementById(id);
}
const canvas = grab('sea');
const ctx = canvas.getContext('2d');
const els = {
  gold: grab('gold'),
  plunder: grab('plunder'),
  hull: grab('hull'),
  hullBar: grab('hull-bar'),
  sails: grab('sails'),
  speed: grab('speed'),
  crew: grab('crew'),
  hold: grab('hold'),
  cargoList: grab('cargo-list'),
  windText: grab('wind-text'),
  windRose: grab('wind-rose'),
  message: grab('message'),
  portPanel: grab('port-panel'),
  portName: grab('port-name'),
  portGoods: grab('port-goods'),
  hire: grab('hire'),
  repair: grab('repair'),
  logPanel: grab('captains-log'),
};

// --- The world, once --------------------------------------------------------
const audio = new Audio();
const wind = new Wind();
const ship = new Ship();
const enemies = spawnEnemies(5);
const cannons = new Cannons(audio);
const cam = makeCamera(canvas.width, canvas.height);
const log = new CaptainLog(PORTS);
let logRenderedAt = -10;

const state = {
  ship, enemies, cannons, wind,
  time: 0,
  paused: false,
  aiming: false,
  aimSide: 1,
  mouse: { x: 0, y: 0 },
  port: null,
  sunkCount: 0,
};

// --- Messages ---------------------------------------------------------------
let msgTimer = null;
function showMessage(text, ms = 3400) {
  els.message.textContent = text;
  els.message.style.opacity = '1';
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { els.message.style.opacity = '0'; }, ms);
}

// --- Input ------------------------------------------------------------------
const keys = { left: false, right: false, up: false, down: false };
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};
addEventListener('keydown', (event) => {
  audio.ensure();
  const mapped = KEYMAP[event.code];
  if (mapped) {
    keys[mapped] = true;
    event.preventDefault();
  }
  if (event.code === 'Space') {
    state.paused = !state.paused;
    event.preventDefault();
  }
  if (event.code === 'KeyE') togglePort();
});
addEventListener('keyup', (event) => {
  const mapped = KEYMAP[event.code];
  if (mapped) keys[mapped] = false;
});
canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  state.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width) + cam.x0;
  state.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height) + cam.y0;
  state.aimSide = sideToward(ship, state.mouse.x, state.mouse.y);
  state.aiming = true;
});
canvas.addEventListener('mouseleave', () => { state.aiming = false; });
canvas.addEventListener('click', () => {
  audio.ensure();
  if (state.port || state.paused) return;
  if (ship.hull <= 0 || cannons.reload > 0) return;
  const guns = 4 + Math.floor(ship.crew / 5);
  log.note('shot');
  cannons.fire(ship, state.aimSide, guns, 'player');
  cannons.reload = cannons.playerReloadTime(ship.crew);
});

// --- Harbours -----------------------------------------------------------------
function togglePort() {
  if (state.port) {
    state.port = null;
    els.portPanel.classList.add('hidden');
    return;
  }
  const port = nearestPort(ship, PORTS);
  if (!port) return;
  state.port = port;
  const payout = log.arrive(ship, port);
  if (payout) {
    ship.gold += payout.paid;
    ship.plunder += payout.paid;
    showMessage('Contract kept! ' + port.name + ' pays a bounty of ' + payout.paid + ' gold.', 4200);
    audio.clink();
  }
  renderPortPanel(ship, port, els, audio);
  els.portPanel.classList.remove('hidden');
  showMessage(' alongside the quay at ' + port.name, 2000);
}

// --- Combat outcomes ------------------------------------------------------------
function payContract(amount, why) {
  ship.gold += amount;
  ship.plunder += amount;
  showMessage(why + ' The harbourmaster pays ' + amount + ' gold.', 4200);
  audio.clink();
}

function onCombatEvent(kind, enemy) {
  if (kind === 'hit') {
    showMessage('A hit! ' + enemy.name + ' shudders under your broadside.', 2200);
    return;
  }
  if (kind === 'hurt') {
    log.note('hurt');
    showMessage('Enemy shot strikes home — the hull groans.', 2200);
    return;
  }
  if (kind !== 'sunk') return;
  const contractPay = log.note('sunk', enemy.name);
  if (contractPay) payContract(contractPay.paid, 'Contract kept!');
  state.sunkCount += 1;
  const lootGold = enemy.loot;
  ship.gold += lootGold;
  ship.plunder += lootGold;
  const room = 40 - ship.cargoTons();
  if (room > 0) {
    const rum = Math.min(3, room);
    ship.cargo.Rum = Math.min(40, ship.cargo.Rum + rum);
  }
  showMessage(enemy.name + ' goes down! You fish ' + lootGold + ' gold and rum from the wreck.', 4200);
  audio.clink();
}

// --- The simulation step ----------------------------------------------------------
function enemyBroadside(enemy, side) {
  cannons.fire(enemy, side, enemy.guns, 'enemy', 0.09);
}

function respawnAfterSinking() {
  showMessage('The Saltwind is sinking… you wash ashore and buy her back for 120 gold.', 5000);
  ship.hull = 60;
  ship.gold = Math.max(0, ship.gold - 120);
  ship.x = PORTS[0].x + 200;
  ship.y = PORTS[0].y + 160;
  ship.speed = 0;
}

function step(dt) {
  state.time += dt;
  wind.update(dt);
  ship.update(dt, keys, wind);
  for (const enemy of enemies) enemy.update(dt, ship, wind, enemyBroadside);
  cannons.update(dt, ship, enemies, onCombatEvent);
  if (state.port && !nearestPort(ship, PORTS)) {
    state.port = null;
    els.portPanel.classList.add('hidden');
  }
  if (ship.hull <= 0) respawnAfterSinking();
}

// --- The frame ----------------------------------------------------------------------
function paintReloadBar() {
  if (cannons.reload <= 0) return;
  const total = cannons.playerReloadTime(ship.crew);
  const fraction = 1 - cannons.reload / total;
  ctx.fillStyle = 'rgba(10, 25, 30, 0.6)';
  ctx.fillRect(canvas.width / 2 - 90, canvas.height - 58, 180, 10);
  ctx.fillStyle = '#f4c95d';
  ctx.fillRect(canvas.width / 2 - 89, canvas.height - 57, 178 * fraction, 8);
}

function refreshPanels() {
  els.windText.textContent = `from the ${wind.compassName()}, ${wind.strength.toFixed(0)} kn`;
  syncHud(ship, els);
  if (state.time - logRenderedAt > 1) {
    logRenderedAt = state.time;
    log.renderInto(els.logPanel);
  }
}

let lastStamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastStamp) / 1000);
  lastStamp = now;
  if (!state.paused) step(dt);
  followCamera(cam, ship);
  drawScene(ctx, cam, state);
  drawWindRose(els.windRose, wind, ship);
  refreshPanels();
  paintReloadBar();
  requestAnimationFrame(frame);
}

// --- Screenshot scenes ------------------------------------------------------------------
// ?scene=sail|arc|fire|port stages a truthful moment of the real game so
// the maker's screenshots show exactly what a player would see.
function stageScene() {
  const scene = new URLSearchParams(location.search).get('scene');
  const foe = enemies[0];
  if (!scene) {
    showMessage('Fair winds, captain. Take rum where it is cheap and sell it where it is dear.', 5200);
    return;
  }
  if (scene === 'sail') {
    ship.x = 1500;
    ship.y = 1400;
    ship.heading = Math.PI * 0.72;
    ship.trim = 1;
    ship.speed = 9;
    foe.x = ship.x + 430;
    foe.y = ship.y + 250;
    foe.heading = Math.PI * 1.15;
  }
  if (scene === 'arc' || scene === 'fire') {
    ship.heading = Math.PI * 0.5;
    ship.trim = 0.8;
    ship.speed = 5;
    foe.x = ship.x - 250;
    foe.y = ship.y + 20;
    foe.heading = Math.PI * 0.5;
    foe.hp = 60;
    state.aimSide = 1;
    state.aiming = true;
    state.mouse.x = foe.x;
    state.mouse.y = foe.y;
    if (scene === 'fire') {
      cannons.fire(ship, 1, 7, 'player', 0.02);
      for (let i = 0; i < 26; i++) cannons.update(1 / 30, ship, enemies, () => {});
    }
  }
  if (scene === 'port') {
    ship.x = PORTS[0].x + 105;
    ship.y = PORTS[0].y + 75;
    ship.speed = 0;
    ship.trim = 0.2;
    state.port = PORTS[0];
    renderPortPanel(ship, PORTS[0], els, audio);
    els.portPanel.classList.remove('hidden');
  }
  followCamera(cam, ship);
}

// --- Boot ---------------------------------------------------------------------------------
stageScene();
syncHud(ship, els);
log.renderInto(els.logPanel);
requestAnimationFrame(frame);
