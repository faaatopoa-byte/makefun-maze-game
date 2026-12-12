// Perks: between stages the labyrinth offers three, you keep one, and they
// stack. The draft is seeded by the run, so a replay offers the same choice.
import { PERKS } from './config.js';

export function draftPerks(run, rng) {
  const open = PERKS.filter((p) => (run.perks[p.id] || 0) < p.max);
  return rng.shuffle(open).slice(0, 3);
}

export function applyPerk(run, perk) {
  run.perks[perk.id] = (run.perks[perk.id] || 0) + 1;
  if (perk.id === 'heart') { run.maxHearts += 1; run.hearts = Math.min(run.maxHearts, run.hearts + 1); }
  return run.perks[perk.id];
}

export function perkStats(run) {
  const n = (id) => run.perks[id] || 0;
  return {
    speedMul: 1 + 0.12 * n('boots'),
    lanternBonus: n('lantern'),
    shieldMax: n('shield'),
    magnet: n('magnet') * 1.6,
    dashMul: 1 + 0.35 * n('dash'),
    dashRecharge: Math.max(0.7, 1.6 - 0.3 * n('dash')),
    exitSense: n('sense') > 0,
    trapSense: n('traps') > 0,
    decoys: 1 + n('decoy'),
    scoreMul: 1 + 0.5 * n('greed'),
  };
}

export function ownedPerkList(run) {
  return PERKS.filter((p) => run.perks[p.id]).map((p) => ({ ...p, level: run.perks[p.id] }));
}
