// Deterministic screenshot scenes (?shot=cover|keeper|perks|victory&seed=1):
// real game state, posed mid-action — a chase with the key in hand, the
// Keeper cornering the exit, a perk draft, and the victory ledger. These are
// the exact frames shots.json captures; nothing is composited or edited.
import { STAGES, PERKS } from './config.js';
import { loadStage, revealAround, say } from './world.js';
import { keyOf, dist2 } from './random.js';
import { TILE } from './maze.js';

function floorNear(world, tx, ty, minD, maxD) {
  let best = null, bestScore = Infinity;
  for (let y = 1; y < world.stage.h - 1; y++) for (let x = 1; x < world.stage.w - 1; x++) {
    if (world.grid[y][x] !== TILE.FLOOR) continue;
    const d = Math.hypot(x - tx, y - ty);
    if (d < minD || d > maxD) continue;
    const score = Math.abs(d - (minD + maxD) / 2);
    if (score < bestScore) { bestScore = score; best = { x, y }; }
  }
  return best || { x: tx, y: ty };
}

function revealWide(world, cx, cy, radius) {
  for (let y = 0; y < world.stage.h; y++) for (let x = 0; x < world.stage.w; x++)
    if (dist2(x + 0.5, y + 0.5, cx, cy) <= radius * radius) world.explored.add(keyOf(x, y));
  // The walked route back to the entrance stays on the map.
  revealWideLine(world, world.spawn.x + 0.5, world.spawn.y + 0.5, cx, cy);
  revealAround(world);
}
function revealWideLine(world, ax, ay, bx, by) {
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
  for (let i = 0; i <= steps; i++) {
    const x = Math.floor(ax + (bx - ax) * i / steps), y = Math.floor(ay + (by - ay) * i / steps);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) world.explored.add(keyOf(x + dx, y + dy));
  }
}

function poseChase(run, stageIndex, opts) {
  run.stageIndex = stageIndex;
  run.world = loadStage(run, stageIndex);
  const world = run.world, p = world.player;
  // Mid-run: key in hand, heading for the brass door, map mostly filled.
  const anchor = floorNear(world, world.stage.w / 2, world.stage.h / 2, 0, 3);
  p.x = anchor.x + 0.5; p.y = anchor.y + 0.5;
  p.faceX = 1; p.faceY = 0.25;
  p.hasBrassKey = true; p.hasSilverKey = opts.silver;
  for (const f of world.features.values()) if (f.type === 'key' && (f.kind === 'brass' || opts.silver)) f.taken = true;
  p.trail = [];
  for (let i = 1; i <= 9; i++) p.trail.push({ x: Math.floor(p.x - i * 0.8), y: Math.floor(p.y + Math.sin(i) * 0.6), t: i, loud: i % 4 === 0 });
  revealWide(world, p.x, p.y, 11);
  revealWide(world, world.exitTile.x + 0.5, world.exitTile.y + 0.5, 3.4);
  revealWide(world, world.doorTile.x + 0.5, world.doorTile.y + 0.5, 3.4);
  const states = opts.states;
  world.wardens.forEach((w, i) => {
    const off = opts.offsets[i % opts.offsets.length];
    const spot = floorNear(world, p.x + off[0], p.y + off[1], 0, 2.5);
    w.x = spot.x + 0.5; w.y = spot.y + 0.5;
    w.state = states[i % states.length];
    w.faceX = p.x > w.x ? 1 : -1;
    world.explored.add(keyOf(Math.floor(w.x), Math.floor(w.y)));
  });
  world.decoys = [{ x: p.x - 3.2, y: p.y + 2.1, ttl: 5 }];
  world.decoysLeft = 1;
  world.shield = opts.shield;
  world.combo = opts.combo; world.comboT = 5;
  world.anyChase = true;
  world.timeLeft = opts.timeLeft;
  world.steps = opts.steps;
  world.time = 42;
  say(world, opts.banner, opts.sub);
  world.bannerT = 3;
  run.screen = 'play';
  return world;
}

export function setupShot(run, name) {
  if (name === 'cover') {
    run.score = 4860; run.coins = 23; run.gems = 4; run.hearts = 4; run.maxHearts = 5;
    run.perks = { boots: 1, lantern: 1, shield: 1, sense: 1 };
    run.escapes = 3; run.keysFound = 5; run.chests = 1;
    poseChase(run, 2, {
      silver: true, shield: 1, combo: 3, timeLeft: 96, steps: 148,
      states: ['chase', 'search', 'corner', 'patrol'],
      offsets: [[-3.4, -1.2], [3.8, 2.4], [5.2, -2.6], [-5.4, 3.0]],
      banner: 'HUNTER spotted you!',
      sub: 'Brass key in hand — break sight, hide, or drop a decoy (Q).',
    });
  } else if (name === 'keeper') {
    run.score = 11240; run.coins = 41; run.gems = 9; run.hearts = 3; run.maxHearts = 5;
    run.perks = { boots: 2, lantern: 1, shield: 1, magnet: 1, dash: 1, sense: 1 };
    run.escapes = 7; run.keysFound = 9; run.chests = 3;
    poseChase(run, 4, {
      silver: true, shield: 1, combo: 5, timeLeft: 61, steps: 203,
      states: ['corner', 'chase', 'search', 'patrol', 'chase'],
      offsets: [[4.6, -2.2], [-3.2, 1.4], [3.4, 3.2], [-5.6, -2.8], [6.0, 1.8]],
      banner: 'KEEPER is cornering the exit!',
      sub: 'Every trap is awake. The decoy burns behind you — run the gap.',
    });
    const fake = [...run.world.features.values()].find((f) => f.type === 'fakeExit');
    if (fake) { fake.sprung = true; revealWide(run.world, fake.x + 0.5, fake.y + 0.5, 2.6); }
  } else if (name === 'perks') {
    run.score = 7240; run.coins = 31; run.gems = 6; run.hearts = 4; run.maxHearts = 5;
    run.perks = { boots: 1, lantern: 1, magnet: 1 };
    run.totalSteps = 386; run.totalTime = 412; run.escapes = 5;
    poseChase(run, 3, {
      silver: false, shield: 0, combo: 0, timeLeft: 44, steps: 171,
      states: ['patrol', 'search', 'patrol', 'corner'],
      offsets: [[-4.4, -2.2], [4.8, 2.8], [-6.0, 2.6], [6.2, -3.0]],
      banner: '', sub: '',
    });
    run.world.anyChase = false;
    run.world.bannerT = 0;
    run.draft = [PERKS[2], PERKS[6], PERKS[4]]; // Aegis Charm, Exit Sense, Long Dash
    run.screen = 'perk';
  } else if (name === 'victory') {
    run.score = 15830; run.coins = 52; run.gems = 11; run.hearts = 3; run.maxHearts = 5;
    run.perks = { boots: 2, lantern: 1, shield: 1, magnet: 1, dash: 1, sense: 1, greed: 1 };
    run.totalSteps = 812; run.totalTime = 754; run.escapes = 9; run.keysFound = 10; run.chests = 4;
    poseChase(run, 4, {
      silver: true, shield: 1, combo: 0, timeLeft: 88, steps: 214,
      states: ['patrol', 'search', 'corner', 'patrol', 'search'],
      offsets: [[-4.8, -2.4], [5.0, 2.6], [6.4, -3.0], [-6.2, 2.8], [3.2, -4.2]],
      banner: '', sub: '',
    });
    run.world.anyChase = false;
    run.world.bannerT = 0;
    run.world.result = { win: true };
    run.screen = 'victory';
  }
  return run;
}

export const SHOT_NAMES = ['cover', 'keeper', 'perks', 'victory'];
export { STAGES };
