// Relics: twelve persistent upgrades. At the end of each leg the player is
// offered 3 at random and picks 1 (click or keys 1/2/3). Effects are applied
// by the main loop through `has(id)` / `count(id)`; the choice screen itself
// is drawn by overlay.js from the same RELICS table.

import { RELICS } from './config.js';
import { shuffle } from './random.js';

export function createRelics(rng) {
  const owned = [];
  let offered = [];

  function offer() {
    const pool = RELICS.filter((r) => !owned.includes(r.id));
    offered = shuffle(rng, pool).slice(0, 3);
    return offered;
  }

  function choose(index) {
    const r = offered[index];
    if (!r) return null;
    owned.push(r.id);
    offered = [];
    return r;
  }

  return {
    offer,
    choose,
    get offered() { return offered; },
    get owned() { return owned.slice(); },
    has(id) { return owned.includes(id); },
    count(id) { return owned.filter((x) => x === id).length; },
    setOwned(ids) { owned.length = 0; owned.push(...ids); },
    reset() { owned.length = 0; offered = []; },
  };
}

export { RELICS };
