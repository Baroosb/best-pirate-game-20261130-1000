// quests.js — the captain's log: contracts, rumours and standing.
// This module gives a run of Saltwind Reaches a shape beyond free sailing.
// A captain always has one open contract on the chart table. Finish it and
// the harbourmaster at the destination port pays a bounty in gold and the
// log offers the next one, a little richer and a little further away.
// Contracts come in three flavours, all judged from plain game events:
//   carry  — have a named good in the hold when you next make a named port
//   hunt   — sink a named enemy kind before you next make port anywhere
//   fortune— hold at least a named weight of cargo when you reach a port
// The log also keeps a running tally of the voyage (ports visited, shots
// fired, hits taken) and turns it into a standing word at the end of the
// panel: Unknown, Noted, Wanted, Feared, or Legend of the Reaches.
// Nothing here touches the sea or the ships directly; main.js feeds it
// events and asks it what to draw. That keeps the rules of the log in one
// place, testable by reading, and the sailing code free of bookkeeping.

const CARRY_GOODS = ['Rum', 'Spice', 'Silk', 'Sugar'];
const HUNT_NAMES = ['HMS Petrel', 'La Venganza', 'Grey Gull'];
const STANDINGS = [
  { at: 0, word: 'Unknown' },
  { at: 1, word: 'Noted' },
  { at: 3, word: 'Wanted' },
  { at: 5, word: 'Feared' },
  { at: 8, word: 'Legend of the Reaches' },
];

// A tiny deterministic shuffler so a given seed always deals the same
// sequence of contracts; the seed advances by one per contract taken.
function shuffled(seed, items) {
  const out = items.slice();
  let s = (seed * 2654435761) % 4294967296;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export class CaptainLog {
  constructor(ports) {
    this.ports = ports;
    this.seed = 11;
    this.contract = null;
    this.completed = 0;
    this.earnedFromContracts = 0;
    this.tally = {
      portsVisited: 0,
      shotsFired: 0,
      hitsTaken: 0,
      enemiesSunk: 0,
      goodsTraded: 0,
      stormsWeathered: 0,
    };
    this.lastPortName = null;
    this.offerNext();
  }

  // Deal the next contract from the seed. Difficulty, and therefore the
  // bounty, grows gently with the number already completed.
  offerNext() {
    const order = shuffled(this.seed, [0, 1, 2]);
    const kind = order[0];
    const portDeck = shuffled(this.seed + 3, this.ports);
    const destination = portDeck[0];
    const level = this.completed;
    if (kind === 0) {
      const good = shuffled(this.seed + 5, CARRY_GOODS)[0];
      this.contract = {
        kind: 'carry',
        good,
        tons: 2 + (level % 3),
        portName: destination.name,
        bounty: 40 + level * 12,
      };
    } else if (kind === 1) {
      const prey = shuffled(this.seed + 7, HUNT_NAMES)[0];
      this.contract = {
        kind: 'hunt',
        prey,
        portName: null,
        bounty: 55 + level * 14,
      };
    } else {
      this.contract = {
        kind: 'fortune',
        tons: 12 + (level % 4) * 4,
        portName: destination.name,
        bounty: 35 + level * 10,
      };
    }
    this.seed += 1;
    return this.contract;
  }

  // One sentence a player can act on, shown in the log panel.
  describe() {
    const c = this.contract;
    if (!c) return 'No contract on the table.';
    if (c.kind === 'carry') {
      return `Carry ${c.tons} t of ${c.good} into ${c.portName} — bounty ${c.bounty} g.`;
    }
    if (c.kind === 'hunt') {
      return `Sink ${c.prey} wherever you find her — bounty ${c.bounty} g.`;
    }
    return `Make ${c.portName} with ${c.tons} t or more in the hold — bounty ${c.bounty} g.`;
  }

  standing() {
    const score = this.completed + this.tally.enemiesSunk;
    let word = STANDINGS[0].word;
    for (const row of STANDINGS) if (score >= row.at) word = row.word;
    return word;
  }

  note(event, detail) {
    if (event === 'shot') this.tally.shotsFired += 1;
    if (event === 'hurt') this.tally.hitsTaken += 1;
    if (event === 'trade') this.tally.goodsTraded += 1;
    if (event === 'storm') this.tally.stormsWeathered += 1;
    if (event === 'sunk') {
      this.tally.enemiesSunk += 1;
      if (this.contract && this.contract.kind === 'hunt' && detail === this.contract.prey) {
        return this.complete();
      }
    }
    return null;
  }

  // Call when the ship makes port. Returns a payout object when the open
  // contract is satisfied by arriving here with this hold, else null.
  arrive(ship, port) {
    if (port.name !== this.lastPortName) {
      this.tally.portsVisited += 1;
      this.lastPortName = port.name;
    }
    const c = this.contract;
    if (!c || c.kind === 'hunt') return null;
    if (c.portName !== port.name) return null;
    if (c.kind === 'carry' && (ship.cargo[c.good] || 0) < c.tons) return null;
    if (c.kind === 'fortune' && ship.cargoTons() < c.tons) return null;
    return this.complete();
  }

  complete() {
    const paid = this.contract.bounty;
    this.completed += 1;
    this.earnedFromContracts += paid;
    const finished = this.contract;
    this.offerNext();
    return { paid, finished, next: this.contract };
  }

  // Render the log into a container element: contract, standing, tally.
  renderInto(el) {
    el.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'panel-title';
    head.textContent = "CAPTAIN'S LOG";
    el.appendChild(head);
    const lines = [
      ['Contract', this.describe()],
      ['Standing', this.standing()],
      ['Contracts done', String(this.completed)],
      ['Ports visited', String(this.tally.portsVisited)],
      ['Enemies sunk', String(this.tally.enemiesSunk)],
      ['Contract gold', String(this.earnedFromContracts) + ' g'],
    ];
    for (const [label, value] of lines) {
      const row = document.createElement('div');
      row.className = 'row';
      const name = document.createElement('span');
      name.textContent = label;
      const val = document.createElement('b');
      val.textContent = value;
      row.append(name, val);
      el.appendChild(row);
    }
  }
}
