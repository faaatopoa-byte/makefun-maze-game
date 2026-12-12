// Warden brains. Every warden runs the same four-state mind — PATROL a beat,
// CHASE what it sees, SEARCH the last trail when sight breaks, CORNER the
// exit or the key when the player is close to winning — and each kind bends
// that mind its own way: hunters intercept, sentries guard, wraiths see far
// in darkness but flinch from lantern light, the Keeper does all of it.
import { WARDENS } from './config.js';
import { findPath, lineOfSight, bfsDistances } from './maze.js';
import { dist2 } from './random.js';

export function makeWarden(kind, tile, rng, stage) {
  const spec = WARDENS[kind];
  return {
    kind, label: spec.label, color: spec.color, hat: spec.hat,
    x: tile.x + 0.5, y: tile.y + 0.5, home: { ...tile },
    state: 'patrol', path: [], pathI: 0, repath: rng.range(0, 0.4),
    lastSeen: null, lostTimer: 0, stun: 0, speedMul: 1 + stage * 0.04,
    beat: [], beatI: 0, phase: rng.range(0, 6.28), alert: 0,
  };
}

export function assignBeats(wardens, world) {
  const floors = [];
  for (let y = 1; y < world.grid.length - 1; y++)
    for (let x = 1; x < world.grid[0].length - 1; x++)
      if (world.grid[y][x] === 0) floors.push({ x, y });
  for (const w of wardens) {
    w.beat = world.rng.shuffle(floors).slice(0, 4);
    if (w.kind === 'sentry') w.beat = [world.keyTile, world.doorTile, w.home];
    if (w.kind === 'keeper') w.beat = [world.exitTile, world.doorTile, world.keyTile, w.home];
  }
}

function tileOf(e) { return { x: Math.floor(e.x), y: Math.floor(e.y) }; }

function pathTo(world, w, tx, ty) {
  const t = tileOf(w);
  const path = findPath(world.grid, t.x, t.y, tx, ty, world.blockedForWarden);
  if (path && path.length > 1) { w.path = path.slice(1); w.pathI = 0; }
  else { w.path = []; w.pathI = 0; }
}

// Where a cornering warden waits: the exit when the player carries the key,
// the door when they are near it, else a tile ahead of their heading.
function cornerTarget(world, w) {
  const p = world.player;
  if (p.hasBrassKey) return world.exitTile;
  const nearDoor = dist2(p.x, p.y, world.doorTile.x, world.doorTile.y) < 36;
  if (nearDoor || w.kind === 'sentry' || w.kind === 'keeper') return world.doorTile;
  const ahead = { x: Math.floor(p.x + p.faceX * 4), y: Math.floor(p.y + p.faceY * 4) };
  if (world.grid[ahead.y] && world.grid[ahead.y][ahead.x] === 0) return ahead;
  return world.exitTile;
}

export function sensePlayer(world, w) {
  const p = world.player;
  if (p.hidden || p.dead) return false;
  const spec = WARDENS[w.kind];
  let sight = spec.sight;
  if (w.kind === 'wraith') sight += world.darkness * 2.2 - (world.lantern > 3.4 ? 1.2 : 0);
  if (p.sneaking) sight *= 0.55;
  if (dist2(w.x, w.y, p.x, p.y) > sight * sight) return false;
  return lineOfSight(world.grid, w.x, w.y, p.x, p.y);
}

// One brain tick. Returns events ('spotted', 'lost', 'cornering') for sound
// and banners; movement itself is applied here along the warden's path.
export function stepWarden(world, w, dt) {
  const events = [];
  const p = world.player;
  if (w.stun > 0) { w.stun -= dt; w.state = 'stunned'; return events; }
  const seen = sensePlayer(world, w);
  const decoy = world.decoys.find((d) => d.ttl > 0);
  w.repath -= dt;

  if (seen) {
    if (w.state !== 'chase') events.push('spotted');
    w.state = 'chase';
    w.lastSeen = { x: Math.floor(p.x), y: Math.floor(p.y) };
    w.lostTimer = 0;
    w.alert = 1;
  } else if (w.state === 'chase') {
    w.state = 'search';
    w.lostTimer = 0;
    events.push('lost');
  }

  if (w.state === 'search') {
    w.lostTimer += dt;
    if (decoy && w.lostTimer > 0.4) { w.lastSeen = { x: Math.floor(decoy.x), y: Math.floor(decoy.y) }; }
    if (w.lostTimer > 4.5) {
      // A warden that cannot find you goes to cut you off instead.
      w.state = (w.kind === 'patroller' && world.stageIndex < 2) ? 'patrol' : 'corner';
      w.alert = 0.5;
      events.push('cornering');
    }
  }
  if (w.state === 'corner' && w.lostTimer > 11) { w.state = 'patrol'; w.alert = 0; }
  if (w.state === 'corner') w.lostTimer += dt;

  if (w.repath <= 0) {
    w.repath = w.state === 'chase' ? 0.35 : 0.8;
    if (w.state === 'chase') {
      // Hunters and the Keeper aim where you are going, not where you are.
      const lead = (w.kind === 'hunter' || w.kind === 'keeper') ? 1.6 : 0;
      let tx = Math.floor(p.x + p.vx * lead * 0.35), ty = Math.floor(p.y + p.vy * lead * 0.35);
      if (!world.grid[ty] || world.grid[ty][tx] !== 0) { tx = Math.floor(p.x); ty = Math.floor(p.y); }
      pathTo(world, w, tx, ty);
    } else if (w.state === 'search' && w.lastSeen) {
      pathTo(world, w, w.lastSeen.x, w.lastSeen.y);
      if (!w.path.length) w.lastSeen = { x: w.home.x, y: w.home.y };
    } else if (w.state === 'corner') {
      const t = cornerTarget(world, w);
      pathTo(world, w, t.x, t.y);
    } else if (!w.path.length) {
      const t = w.beat[w.beatI % w.beat.length] || w.home;
      w.beatI++;
      pathTo(world, w, t.x, t.y);
    }
  }

  const spec = WARDENS[w.kind];
  let speed = spec.speed * w.speedMul;
  if (w.state === 'patrol') speed *= 0.62;
  if (w.state === 'search') speed *= 0.85;
  if (w.state === 'corner') speed *= 1.08;
  if (world.featureAt(Math.floor(w.x), Math.floor(w.y))?.kind === 'mud') speed *= 0.6;

  const node = w.path[w.pathI];
  if (node) {
    const tx = node.x + 0.5, ty = node.y + 0.5;
    const dx = tx - w.x, dy = ty - w.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.08) w.pathI++;
    else {
      w.x += (dx / d) * speed * dt;
      w.y += (dy / d) * speed * dt;
      w.faceX = dx / d; w.faceY = dy / d;
    }
  }
  return events;
}

// The Keeper's trick and the alarm bell's: everyone learns where you are.
export function alertAllWardens(world, tile, toCorner = false) {
  for (const w of world.wardens) {
    if (w.stun > 0) continue;
    w.lastSeen = { ...tile };
    w.state = toCorner ? 'corner' : 'search';
    w.lostTimer = 0;
    w.alert = 1;
    w.repath = 0;
  }
}

export function nearestWardenDist(world) {
  let best = Infinity;
  for (const w of world.wardens) best = Math.min(best, Math.hypot(w.x - world.player.x, w.y - world.player.y));
  return best;
}

export { bfsDistances };
