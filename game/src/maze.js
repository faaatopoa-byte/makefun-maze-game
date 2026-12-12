// Maze generation and grid reasoning: carve, braid in loops, place the exit
// far away, lock it behind a brass door, and hide the key where a player can
// always reach it without the door. BFS pathfinding and line-of-sight live
// here too, shared by the player click-to-walk and every warden brain.
import { makeRng, keyOf } from './random.js';

export const TILE = { FLOOR: 0, WALL: 1 };

export function carveMaze(w, h, rng, braid) {
  const grid = Array.from({ length: h }, () => new Array(w).fill(TILE.WALL));
  const stack = [[1, 1]];
  grid[1][1] = TILE.FLOOR;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && grid[ny][nx] === TILE.WALL;
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = rng.pick(options);
    grid[cy + dy / 2][cx + dx / 2] = TILE.FLOOR;
    grid[cy + dy][cx + dx] = TILE.FLOOR;
    stack.push([cx + dx, cy + dy]);
  }
  // Braid: knock out walls to make loops, so a chase has somewhere to go.
  let knocked = 0, guard = 0;
  while (knocked < braid && guard++ < 400) {
    const x = rng.int(1, w - 2), y = rng.int(1, h - 2);
    if (grid[y][x] !== TILE.WALL) continue;
    const horiz = grid[y][x - 1] === TILE.FLOOR && grid[y][x + 1] === TILE.FLOOR;
    const vert = grid[y - 1][x] === TILE.FLOOR && grid[y + 1][x] === TILE.FLOOR;
    if (horiz !== vert) { grid[y][x] = TILE.FLOOR; knocked++; }
  }
  return grid;
}

export function floorTiles(grid) {
  const out = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === TILE.FLOOR) out.push({ x, y });
  return out;
}

// Breadth-first distances from one tile. `blocked(x,y)` marks extra walls
// (a locked door, a shut gate, a fallen floor) on top of the maze itself.
export function bfsDistances(grid, sx, sy, blocked = () => false) {
  const h = grid.length, w = grid[0].length;
  const dist = Array.from({ length: h }, () => new Array(w).fill(-1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (dist[ny][nx] !== -1 || grid[ny][nx] === TILE.WALL || blocked(nx, ny)) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

export function findPath(grid, sx, sy, tx, ty, blocked = () => false) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const h = grid.length, w = grid[0].length;
  const prev = new Map([[keyOf(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const k = keyOf(nx, ny);
      if (prev.has(k) || grid[ny][nx] === TILE.WALL || blocked(nx, ny)) continue;
      prev.set(k, { x, y });
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(keyOf(tx, ty))) return null;
  const path = [];
  let cur = { x: tx, y: ty };
  while (cur) { path.push(cur); cur = prev.get(keyOf(cur.x, cur.y)); }
  return path.reverse();
}

// Straight-line sight between tile centres, sampled finely enough that a
// wall corner cannot be peeked through.
export function lineOfSight(grid, ax, ay, bx, by) {
  const steps = Math.max(8, Math.ceil(Math.hypot(bx - ax, by - ay) * 8));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.floor(ax + (bx - ax) * t), y = Math.floor(ay + (by - ay) * t);
    if (grid[y] && grid[y][x] === TILE.WALL) return false;
  }
  return true;
}

// Build one stage: maze, spawn, exit, brass door on the exit path, brass key
// reachable before the door, silver key and treasure vault, then scatter
// coins, gems, hides, hazards and the stage's special furniture.
export function buildStage(stage, seed) {
  // Retry with fresh seeds until the brass door truly locks the exit: a
  // braided loop must never let a player stroll around the key.
  for (let attempt = 0; attempt < 60; attempt++) {
    const built = tryBuildStage(stage, seed + attempt * 7919);
    if (built) return built;
  }
  return tryBuildStage(stage, seed, true);
}

function tryBuildStage(stage, seed, force = false) {
  const rng = makeRng(seed);
  const grid = carveMaze(stage.w, stage.h, rng, stage.braid);
  const spawn = { x: 1, y: 1 };
  const fromSpawn = bfsDistances(grid, spawn.x, spawn.y);
  const floors = floorTiles(grid).filter((t) => fromSpawn[t.y][t.x] > 4);
  const far = floors.slice().sort((a, b) => fromSpawn[b.y][b.x] - fromSpawn[a.y][a.x]);
  const exit = far[0];
  const exitPath = findPath(grid, spawn.x, spawn.y, exit.x, exit.y);
  // The brass door stands a few tiles before the exit, on its only approach:
  // blocking it must make the exit unreachable, or this maze is rejected.
  let door = null;
  for (let i = exitPath.length - 3; i >= Math.max(2, exitPath.length - 9); i--) {
    const cand = exitPath[i];
    const cut = bfsDistances(grid, spawn.x, spawn.y, (x, y) => x === cand.x && y === cand.y);
    if (cut[exit.y][exit.x] === -1) { door = cand; break; }
  }
  if (!door && !force) return null;
  if (!door) door = exitPath[Math.max(2, exitPath.length - 4)];
  const beforeDoor = bfsDistances(grid, spawn.x, spawn.y, (x, y) => x === door.x && y === door.y);
  const keySpots = floors.filter((t) => beforeDoor[t.y][t.x] > 6 &&
    !(t.x === door.x && t.y === door.y));
  const key = keySpots.length ? rng.pick(keySpots.slice(0, Math.max(1, keySpots.length >> 1))) : { x: 3, y: 1 };
  const taken = new Set([keyOf(spawn.x, spawn.y), keyOf(exit.x, exit.y), keyOf(door.x, door.y), keyOf(key.x, key.y)]);
  const free = rng.shuffle(floors.filter((t) => !taken.has(keyOf(t.x, t.y)) && beforeDoor[t.y][t.x] > 2));
  let cursor = 0;
  const take = (n) => { const out = free.slice(cursor, cursor + n); cursor += n; return out; };

  const features = new Map();
  const put = (t, f) => features.set(keyOf(t.x, t.y), { x: t.x, y: t.y, ...f });
  put(exit, { type: 'exit' });
  put(door, { type: 'door', kind: 'brass', open: false });
  put(key, { type: 'key', kind: 'brass', taken: false });
  // Silver key opens a treasure chest somewhere off the main route.
  const silverKey = take(1)[0], chest = take(1)[0];
  if (silverKey) put(silverKey, { type: 'key', kind: 'silver', taken: false });
  if (chest) put(chest, { type: 'chest', open: false });
  for (const t of take(stage.coins)) put(t, { type: 'coin', taken: false, phase: rng.range(0, 6.28) });
  for (const t of take(stage.gems)) put(t, { type: 'gem', taken: false, phase: rng.range(0, 6.28) });
  for (const t of take(stage.hides)) put(t, { type: 'hide' });
  for (const t of take(stage.fakeExit || 0)) put(t, { type: 'fakeExit', sprung: false });
  if (stage.teleport) {
    const [a, b] = take(2);
    if (a && b) { put(a, { type: 'teleport', twin: { x: b.x, y: b.y } }); put(b, { type: 'teleport', twin: { x: a.x, y: a.y } }); }
  }
  const hazards = [];
  for (const [kind, count] of Object.entries(stage.hazards)) {
    for (const t of take(count)) {
      const hz = { type: 'hazard', kind, x: t.x, y: t.y, phase: rng.range(0, 4), state: 'idle', timer: rng.range(0.5, 2.5) };
      hazards.push(hz);
      features.set(keyOf(t.x, t.y), hz);
    }
  }
  for (let i = 0; i < (stage.alarm || 0); i++) {
    const t = take(1)[0];
    if (!t) break;
    const hz = { type: 'hazard', kind: 'alarm', x: t.x, y: t.y, phase: 0, state: 'idle', timer: 0 };
    hazards.push(hz);
    features.set(keyOf(t.x, t.y), hz);
  }
  // Torches are pure dressing on wall faces beside corridors.
  const torches = [];
  for (const t of rng.shuffle(floorTiles(grid))) {
    if (torches.length >= 26) break;
    if (grid[t.y - 1] && grid[t.y - 1][t.x] === TILE.WALL && rng.chance(0.5)) torches.push(t);
  }
  return { grid, spawn, exit, door, key, features, hazards, torches, rng };
}
