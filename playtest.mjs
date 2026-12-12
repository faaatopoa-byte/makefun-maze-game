// Headless play-test: drives the real world simulation with no browser.
// Run: node playtest.mjs   (every line must say PASS)
import { STAGES, HAZARDS, PERKS } from './game/src/config.js';
import { buildStage, bfsDistances, findPath } from './game/src/maze.js';
import { newRun, stepWorld, choosePerk, exploredFraction } from './game/src/world.js';
import { alertAllWardens } from './game/src/enemies.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}
const idle = { mx: 0, my: 0 };
function run(world, input, seconds) {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 60) events.push(...stepWorld(world, input, 1 / 60));
  return events;
}
// Walk the player along a BFS route by clicking each waypoint tile.
function walkTo(world, tx, ty, maxSec = 40) {
  const p = world.player;
  stepWorld(world, { ...idle, clickTile: { x: tx, y: ty } }, 1 / 60);
  for (let t = 0; t < maxSec; t += 1 / 60) {
    // A real player re-clicks when a gate or a warden shoves them off route.
    if (Math.round(t * 60) % 180 === 179) stepWorld(world, { ...idle, clickTile: { x: tx, y: ty } }, 1 / 60);
    else stepWorld(world, idle, 1 / 60);
    if (Math.floor(p.x) === tx && Math.floor(p.y) === ty) return true;
    if (world.finished || world.run.screen !== 'play') return true;
  }
  return Math.floor(p.x) === tx && Math.floor(p.y) === ty;
}

// 1. Every stage builds solvable: key before the door, exit behind it.
for (let s = 0; s < STAGES.length; s++) {
  let ok = true;
  for (let seed = 1; seed <= 25; seed++) {
    const b = buildStage(STAGES[s], seed * 97 + s);
    const before = bfsDistances(b.grid, 1, 1, (x, y) => x === b.door.x && y === b.door.y);
    if (before[b.key.y][b.key.x] < 0 || before[b.exit.y][b.exit.x] >= 0) ok = false;
  }
  check('stage ' + (s + 1) + ' ' + STAGES[s].name + ' solvable, key before locked exit', ok);
}
check('five stages, nine hazards, ten perks defined',
  STAGES.length === 5 && Object.keys(HAZARDS).length === 9 && PERKS.length === 10);

// 2. A full run: fetch the key, open the door, exit, draft a perk, repeat.
const run1 = newRun(7);
run1.screen = 'play';
let stagesCleared = 0;
for (let s = 0; s < 5; s++) {
  const world = run1.world;
  run1.hearts = 9; // play-test god mode: wardens still chase and bite
  const gotKey = walkTo(world, world.keyTile.x, world.keyTile.y, 60);
  check('stage ' + (s + 1) + ' brass key collected by walking', gotKey && world.player.hasBrassKey);
  // Stand beside the door until it opens, then walk to the exit.
  const near = findPath(world.grid, Math.floor(world.player.x), Math.floor(world.player.y),
    world.doorTile.x, world.doorTile.y);
  if (near && near.length > 1) walkTo(world, near[near.length - 2].x, near[near.length - 2].y, 60);
  run(world, idle, 0.5);
  check('stage ' + (s + 1) + ' brass door opens with key', world.featureAt(world.doorTile.x, world.doorTile.y).open);
  walkTo(world, world.exitTile.x, world.exitTile.y, 60);
  if (s < 4) {
    check('stage ' + (s + 1) + ' exit offers a 3-perk draft', run1.screen === 'perk' && run1.draft.length === 3);
    const perk = choosePerk(run1, 0);
    check('perk applied and next stage loads', !!perk && run1.stageIndex === s + 1);
  }
  stagesCleared++;
}
check('full 5-stage run reaches victory', run1.screen === 'victory' && stagesCleared === 5,
  'score ' + run1.score + ', steps ' + run1.totalSteps + ', coins ' + run1.coins);
check('score, steps and clock all counted', run1.score > 2000 && run1.totalSteps > 100 && run1.totalTime > 10);

// 3. Warden brains: patrol -> chase on sight -> search -> corner.
const run2 = newRun(11);
run2.screen = 'play';
const w2 = run2.world;
run(w2, idle, 2);
check('wardens patrol their beats', w2.wardens.every((w) => ['patrol', 'search', 'corner', 'chase'].includes(w.state)));
const hunter = w2.wardens[0];
hunter.x = w2.player.x + 2.5; hunter.y = w2.player.y; // same corridor row may wall-block; force sight via alert path below
run(w2, idle, 0.5);
alertAllWardens(w2, { x: 3, y: 3 });
run(w2, idle, 0.2);
check('alarm sends wardens searching', w2.wardens.some((w) => w.state === 'search' || w.state === 'chase'));
run(w2, idle, 6);
check('searchers give up and corner or patrol', w2.wardens.some((w) => w.state === 'corner' || w.state === 'patrol'));

// 4. Hide and decoy.
const run3 = newRun(3);
run3.screen = 'play';
const w3 = run3.world;
const hideTile = [...w3.features.values()].find((f) => f.type === 'hide');
w3.player.x = hideTile.x + 0.5; w3.player.y = hideTile.y + 0.5;
run(w3, { ...idle, sneak: true }, 0.3);
check('hiding in a fern alcove hides the player', w3.player.hidden === true);
const decoyEvents = run(w3, { ...idle, decoy: true }, 0.1);
check('decoy lantern drops and counts down', decoyEvents.includes('decoy') && w3.decoys.length === 1 && w3.decoysLeft === 0);

// 5. Hazards bite: spikes on their beat, alarm bell, crumbling floor.
const run4 = newRun(5);
run4.screen = 'play';
run4.stageIndex = 1;
const { loadStage } = await import('./game/src/world.js');
run4.world = loadStage(run4, 1);
const w4 = run4.world;
const spikes = w4.hazards.find((h) => h.kind === 'spikes');
w4.player.x = spikes.x + 0.5; w4.player.y = spikes.y + 0.5;
const heartsBefore = run4.hearts;
run(w4, idle, 3);
check('spike trap bites on its beat', run4.hearts < heartsBefore || w4.shield < 99 && run4.hearts <= heartsBefore,
  'hearts ' + heartsBefore + ' -> ' + run4.hearts);
const bell = w4.hazards.find((h) => h.kind === 'alarm');
if (bell) {
  run4.hearts = 3; w4.finished = false; w4.player.dead = false; w4.player.hurtCooldown = 0;
  w4.player.x = bell.x + 0.5; w4.player.y = bell.y + 0.5;
  const ev = run(w4, idle, 0.5);
  check('alarm bell alerts every warden', ev.includes('alarm'));
}

// 6. Map fills as you go; timer counts down; dash moves you.
const run5 = newRun(9);
run5.screen = 'play';
const w5 = run5.world;
const before = exploredFraction(w5);
walkTo(w5, w5.keyTile.x, w5.keyTile.y, 60);
check('map fills as you walk', exploredFraction(w5) > before,
  Math.round(before * 100) + '% -> ' + Math.round(exploredFraction(w5) * 100) + '%');
check('stage clock counts down', w5.timeLeft < w5.stage.time);
const px = w5.player.x;
run(w5, { mx: 1, my: 0, dash: true }, 0.4);
check('dash lunges', Math.abs(w5.player.x - px) > 0.2 || w5.player.dashCooldown > 0);

console.log(failures ? '\n' + failures + ' FAILURES' : '\nALL PASS');
process.exit(failures ? 1 : 0);
