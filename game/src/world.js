// The run itself: one player, one lantern, five mazes. World owns movement,
// collision, pickups, keys and doors, decoys, hiding, damage, score, the
// clock, the filling map, and stage transitions. It knows nothing about
// canvas or keys, so the play-test can drive it headlessly.
import { STAGES } from './config.js';
import { buildStage, findPath, TILE } from './maze.js';
import { makeWarden, assignBeats, stepWarden, alertAllWardens, nearestWardenDist } from './enemies.js';
import { stepHazards, hazardBlocks, floorKindAt } from './hazards.js';
import { draftPerks, applyPerk, perkStats } from './perks.js';
import { makeRng, keyOf, clamp, dist2 } from './random.js';

export function newRun(seed) {
  const run = {
    seed, rng: makeRng(seed * 31 + 7), stageIndex: 0, score: 0, coins: 0, gems: 0,
    hearts: 3, maxHearts: 3, perks: {}, totalSteps: 0, totalTime: 0, escapes: 0,
    keysFound: 0, chests: 0, deaths: 0, screen: 'title', draft: [], log: [],
  };
  run.world = loadStage(run, 0);
  return run;
}

export function loadStage(run, index) {
  const stage = STAGES[index];
  const built = buildStage(stage, run.seed * 101 + index * 1009);
  const stats = perkStats(run);
  const world = {
    run, stage, stageIndex: index, grid: built.grid, features: built.features,
    hazards: built.hazards, torches: built.torches, rng: built.rng,
    spawn: built.spawn, exitTile: built.exit, doorTile: built.door, keyTile: built.key,
    time: 0, timeLeft: stage.time, steps: 0, darkness: 0, lantern: 3.2 + stats.lanternBonus,
    explored: new Set(), decoys: [], darts: [], particles: [], floaters: [],
    banner: null, bannerT: 0, shake: 0, finished: false, result: null,
    shield: stats.shieldMax, decoysLeft: stats.decoys, combo: 0, comboT: 0,
    player: {
      x: built.spawn.x + 0.5, y: built.spawn.y + 0.5, vx: 0, vy: 0,
      faceX: 1, faceY: 0, radius: 0.32, hasBrassKey: false, hasSilverKey: false,
      hidden: false, sneaking: false, dead: false, hurtCooldown: 0,
      dashT: 0, dashCooldown: 0, walkPath: [], walkI: 0, stepAcc: 0, trail: [],
    },
    wardens: [],
    featureAt(x, y) { return this.features.get(keyOf(x, y)) || null; },
  };
  world.blockedForWarden = (x, y) => {
    const f = world.featureAt(x, y);
    if (f && f.type === 'door' && !f.open) return true;
    return hazardBlocks(world, x, y);
  };
  // Wardens start spread out, never on top of the player.
  const floors = [];
  for (let y = 1; y < stage.h - 1; y++) for (let x = 1; x < stage.w - 1; x++)
    if (built.grid[y][x] === TILE.FLOOR && dist2(x, y, 1, 1) > 36) floors.push({ x, y });
  const spots = built.rng.shuffle(floors);
  stage.wardens.forEach((kind, i) => {
    const spot = spots[(i * 7) % spots.length] || { x: stage.w - 2, y: stage.h - 2 };
    world.wardens.push(makeWarden(kind, spot, built.rng, index));
  });
  assignBeats(world.wardens, world);
  revealAround(world);
  say(world, 'Stage ' + (index + 1) + ' · ' + stage.name, stage.sub);
  return world;
}

export function say(world, title, sub = '') {
  world.banner = { title, sub };
  world.bannerT = 3.2;
}

export function revealAround(world) {
  const p = world.player;
  const r = Math.ceil(world.lantern) + 1;
  for (let y = Math.floor(p.y) - r; y <= Math.floor(p.y) + r; y++)
    for (let x = Math.floor(p.x) - r; x <= Math.floor(p.x) + r; x++)
      if (dist2(x + 0.5, y + 0.5, p.x, p.y) <= (world.lantern + 0.6) ** 2) world.explored.add(keyOf(x, y));
}

function solidAt(world, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (!world.grid[ty] || world.grid[ty][tx] === undefined) return true;
  if (world.grid[ty][tx] === TILE.WALL) return true;
  const f = world.featureAt(tx, ty);
  if (f && f.type === 'door' && !f.open) return true;
  if (f && f.type === 'chest' && !f.open) return false;
  return hazardBlocks(world, tx, ty);
}

function moveCircle(world, e, dx, dy) {
  const r = e.radius || 0.32;
  const tryMove = (nx, ny) => {
    for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]])
      if (solidAt(world, nx + ox, ny + oy)) return false;
    e.x = nx; e.y = ny; return true;
  };
  if (!tryMove(e.x + dx, e.y + dy)) {
    if (!tryMove(e.x + dx, e.y)) tryMove(e.x, e.y + dy);
  }
}

function addScore(world, base, x, y, label) {
  const stats = perkStats(world.run);
  const gained = Math.round(base * stats.scoreMul * (1 + world.combo * 0.1));
  world.run.score += gained;
  world.floaters.push({ x, y, text: '+' + gained + (label ? ' ' + label : ''), t: 0, color: '#ffe066' });
  return gained;
}

function burst(world, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = world.rng.range(0, Math.PI * 2), sp = world.rng.range(0.6, 2.4);
    world.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: world.rng.range(0.35, 0.8), color });
  }
}

export function hurtPlayer(world, cause, events) {
  const p = world.player, run = world.run;
  if (p.hurtCooldown > 0 || p.dead) return;
  if (world.shield > 0) {
    world.shield--;
    p.hurtCooldown = 1.2;
    say(world, 'Aegis Charm shatters!', 'The ' + cause + ' took your shield instead.');
    burst(world, p.x, p.y, '#8fe3ff', 20);
    events.push('shield');
    return;
  }
  run.hearts--;
  p.hurtCooldown = 1.4;
  world.shake = 0.35;
  world.combo = 0;
  burst(world, p.x, p.y, '#ff4d6d', 22);
  events.push('hurt');
  if (run.hearts <= 0) {
    p.dead = true;
    run.deaths++;
    world.finished = true;
    world.result = { win: false, cause };
    run.screen = 'over';
    say(world, 'The lantern goes out', 'Caught by the ' + cause + ' in ' + world.stage.name + '.');
  } else {
    say(world, 'Ouch — ' + cause + '!', run.hearts + (run.hearts === 1 ? ' heart' : ' hearts') + ' left. Keep moving.');
  }
}

// input: {mx, my, dash, decoy, interact, sneak, clickTile}
export function stepWorld(world, input, dt) {
  const events = [];
  const run = world.run, p = world.player, stats = perkStats(run);
  if (world.finished) return events;
  world.time += dt;
  run.totalTime += dt;
  world.timeLeft -= dt;
  if (world.bannerT > 0) world.bannerT -= dt;
  if (world.shake > 0) world.shake -= dt;
  if (p.hurtCooldown > 0) p.hurtCooldown -= dt;
  if (p.dashCooldown > 0) p.dashCooldown -= dt;
  if (world.comboT > 0) { world.comboT -= dt; if (world.comboT <= 0) world.combo = 0; }
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    hurtPlayer(world, 'darkness clock', events);
    world.timeLeft = 20; // the clock bites, then grants a desperate grace
    say(world, 'Time! The dark bites.', '+20s grace. Run.');
  }

  // --- movement: keys, or click-to-walk along a BFS route
  if (input.clickTile) {
    // Timed gates and fallen floors are temporary, so click-to-walk routes
    // through them and waits at the gate instead of refusing the click.
    const path = findPath(world.grid, Math.floor(p.x), Math.floor(p.y), input.clickTile.x, input.clickTile.y,
      (x, y) => { const f = world.featureAt(x, y); return f && f.type === 'door' && !f.open; });
    if (path && path.length > 1) { p.walkPath = path.slice(1); p.walkI = 0; events.push('walk'); }
  }
  let mx = input.mx || 0, my = input.my || 0;
  if ((mx || my) && p.walkPath.length) p.walkPath = [];
  if (!mx && !my && p.walkPath.length) {
    const node = p.walkPath[p.walkI];
    if (!node) p.walkPath = [];
    else {
      const dx = node.x + 0.5 - p.x, dy = node.y + 0.5 - p.y;
      if (Math.hypot(dx, dy) < 0.09) p.walkI++;
      else { mx = dx; my = dy; }
    }
  }
  const floor = floorKindAt(world, p.x, p.y);
  world.darkness = floor === 'dark' ? 1 : Math.max(0, world.darkness - dt * 2);
  world.lantern = (3.2 + stats.lanternBonus) * (1 - world.darkness * 0.55);
  p.sneaking = !!input.sneak;
  const hideTile = world.featureAt(Math.floor(p.x), Math.floor(p.y));
  p.hidden = !!(hideTile && hideTile.type === 'hide' && (p.sneaking || (!mx && !my)));
  let speed = 4.35 * stats.speedMul;
  if (floor === 'mud') speed *= 0.55;
  if (p.sneaking) speed *= 0.55;
  if (input.dash && p.dashCooldown <= 0 && (mx || my)) {
    p.dashT = 0.22;
    p.dashCooldown = stats.dashRecharge;
    events.push('dash');
    burst(world, p.x, p.y, '#caf0f8', 8);
  }
  if (p.dashT > 0) { p.dashT -= dt; speed *= 2.1 * stats.dashMul; }
  const len = Math.hypot(mx, my) || 1;
  const wantVx = (mx / len) * speed * (mx || my ? 1 : 0);
  const wantVy = (my / len) * speed * (mx || my ? 1 : 0);
  // Ice keeps your old velocity; everywhere else the lantern answers at once.
  const grip = floor === 'ice' ? 1.6 : 14;
  p.vx += clamp(wantVx - p.vx, -grip * dt * speed, grip * dt * speed);
  p.vy += clamp(wantVy - p.vy, -grip * dt * speed, grip * dt * speed);
  if (mx || my) { p.faceX = mx / len; p.faceY = my / len; }
  const beforeX = p.x, beforeY = p.y;
  moveCircle(world, p, p.vx * dt, p.vy * dt);
  const moved = Math.hypot(p.x - beforeX, p.y - beforeY);
  p.stepAcc += moved;
  if (p.stepAcc >= 1) { p.stepAcc -= 1; world.steps++; run.totalSteps++; }
  if (moved > 0.001 && world.time % 0.25 < dt) {
    p.trail.push({ x: Math.floor(p.x), y: Math.floor(p.y), t: world.time, loud: floor === 'mud' });
    if (p.trail.length > 40) p.trail.shift();
  }
  revealAround(world);

  // --- decoy lantern: wardens searching will go and stare at it
  if (input.decoy && world.decoysLeft > 0) {
    world.decoysLeft--;
    world.decoys.push({ x: p.x, y: p.y, ttl: 7 });
    say(world, 'Decoy lantern lit', 'Searchers will chase the wrong light.');
    events.push('decoy');
  }
  for (const d of world.decoys) d.ttl -= dt;
  world.decoys = world.decoys.filter((d) => d.ttl > 0);

  // --- pickups, with magnet drift
  for (const f of world.features.values()) {
    if ((f.type === 'coin' || f.type === 'gem') && !f.taken && stats.magnet > 0) {
      const d = Math.hypot(f.x + 0.5 - p.x, f.y + 0.5 - p.y);
      if (d < stats.magnet && d > 0.05) { f.x += (p.x - f.x - 0.5) * dt * 3; f.y += (p.y - f.y - 0.5) * dt * 3; }
    }
  }
  const here = world.featureAt(Math.floor(p.x), Math.floor(p.y));
  if (here) collectFeature(world, here, events);
  // Coins slightly off-centre still count when you brush them.
  for (const f of world.features.values()) {
    if ((f.type === 'coin' || f.type === 'gem') && !f.taken &&
        dist2(f.x + 0.5, f.y + 0.5, p.x, p.y) < 0.42) collectFeature(world, f, events);
  }

  interactTick(world, dt, events);

  // --- hazards bite
  for (const eff of stepHazards(world, dt)) {
    if (eff.type === 'hurt') hurtPlayer(world, eff.cause, events);
    else if (eff.type === 'dart') {
      world.darts.push({ x: eff.hz.x + 0.5, y: eff.hz.y + 0.5, vx: eff.dir.x * 7, vy: eff.dir.y * 7, t: 0 });
      events.push('dart');
    } else if (eff.type === 'alarm') {
      say(world, 'Alarm bell!', 'Every warden knows where you are.');
      alertAllWardens(world, { x: Math.floor(p.x), y: Math.floor(p.y) });
      events.push('alarm');
    } else if (eff.type === 'crumble' && eff.onPlayer) {
      hurtPlayer(world, 'crumbling floor', events);
      p.x = world.spawn.x + 0.5; p.y = world.spawn.y + 0.5; p.walkPath = [];
      say(world, 'The floor fell away!', 'You climb out at the stage entrance.');
    }
  }
  for (const dart of world.darts) {
    dart.t += dt;
    dart.x += dart.vx * dt; dart.y += dart.vy * dt;
    if (solidAt(world, dart.x, dart.y)) dart.t = 99;
    if (dist2(dart.x, dart.y, p.x, p.y) < 0.14) { hurtPlayer(world, 'dart trap', events); dart.t = 99; }
    for (const w of world.wardens)
      if (dist2(dart.x, dart.y, w.x, w.y) < 0.16) { w.stun = 2.5; dart.t = 99; addScore(world, 40, w.x, w.y, 'stunned warden'); }
  }
  world.darts = world.darts.filter((d) => d.t < 2.5);

  // --- wardens think, then touch
  let anyChase = false;
  for (const w of world.wardens) {
    for (const ev of stepWarden(world, w, dt)) {
      events.push(ev);
      if (ev === 'spotted') say(world, w.label + ' spotted you!', 'Break line of sight, hide, or drop a decoy (Q).');
      if (ev === 'cornering') say(world, w.label + ' is cornering the exit!', 'It lost you, so it guards your way out.');
    }
    if (w.state === 'chase') anyChase = true;
    if (dist2(w.x, w.y, p.x, p.y) < 0.34 && w.stun <= 0) {
      hurtPlayer(world, w.label.toLowerCase() + ' warden', events);
      w.stun = 1.6; // a landed catch costs the warden its footing
      p.vx = (p.x - w.x) * 6; p.vy = (p.y - w.y) * 6;
    }
  }
  world.anyChase = anyChase;
  // Near-miss escape: a chaser close behind, then sight breaks = combo.
  if (anyChase && nearestWardenDist(world) < 1.6) world.wasClose = true;
  if (!anyChase && world.wasClose) {
    world.wasClose = false;
    world.combo = Math.min(8, world.combo + 1);
    world.comboT = 6;
    run.escapes++;
    addScore(world, 60, p.x, p.y, 'escape x' + world.combo);
    events.push('escape');
  }

  for (const pt of world.particles) { pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
  world.particles = world.particles.filter((pt) => pt.t < pt.life);
  for (const fl of world.floaters) fl.t += dt;
  world.floaters = world.floaters.filter((fl) => fl.t < 1.4);
  return events;
}

function collectFeature(world, f, events) {
  const run = world.run, p = world.player;
  if (f.type === 'coin' && !f.taken) {
    f.taken = true; run.coins++;
    addScore(world, 25, f.x + 0.5, f.y + 0.5, '');
    burst(world, f.x + 0.5, f.y + 0.5, '#ffd166', 6);
    events.push('coin');
  } else if (f.type === 'gem' && !f.taken) {
    f.taken = true; run.gems++;
    addScore(world, 120, f.x + 0.5, f.y + 0.5, 'gem');
    burst(world, f.x + 0.5, f.y + 0.5, '#8fe3ff', 14);
    events.push('gem');
  } else if (f.type === 'key' && !f.taken) {
    f.taken = true; run.keysFound++;
    if (f.kind === 'brass') { p.hasBrassKey = true; say(world, 'Brass key!', 'The brass door before the exit will open. Wardens know it too.'); }
    else { p.hasSilverKey = true; say(world, 'Silver key!', 'Somewhere a treasure chest waits.'); }
    addScore(world, 150, f.x + 0.5, f.y + 0.5, f.kind + ' key');
    burst(world, f.x + 0.5, f.y + 0.5, '#ffe066', 18);
    events.push('key');
    if (f.kind === 'brass') alertAllWardens(world, { x: Math.floor(p.x), y: Math.floor(p.y) }, true);
  } else if (f.type === 'chest' && !f.open) {
    if (p.hasSilverKey) {
      f.open = true; run.chests++;
      addScore(world, 400, f.x + 0.5, f.y + 0.5, 'treasure');
      say(world, 'Treasure chest!', '+400 and the silver key turns to dust.');
      burst(world, f.x + 0.5, f.y + 0.5, '#ffd166', 30);
      events.push('chest');
    } else if (!f.warned) { f.warned = true; say(world, 'Locked chest', 'It wants a silver key.'); }
  } else if (f.type === 'fakeExit' && !f.sprung) {
    f.sprung = true;
    say(world, 'A fake exit!', 'Painted glow and an alarm underneath. The real exit is elsewhere.');
    alertAllWardens(world, { x: Math.floor(p.x), y: Math.floor(p.y) });
    world.shake = 0.25;
    events.push('fakeExit');
  } else if (f.type === 'teleport' && !world.teleportCooldown) {
    world.teleportCooldown = 1.2;
    p.x = f.twin.x + 0.5; p.y = f.twin.y + 0.5; p.walkPath = [];
    burst(world, p.x, p.y, '#c77dff', 20);
    say(world, 'Rune teleport', 'The labyrinth folds. Your map remembers both ends.');
    events.push('teleport');
  } else if (f.type === 'door' && !f.open) {
    // Standing beside the door with the key opens it (checked in stepWorld
    // via adjacency below); stepping on its tile is blocked while shut.
  } else if (f.type === 'exit') {
    finishStage(world, events);
  }
}

// Adjacent-door opening and teleport cooldown tick, called each frame.
export function interactTick(world, dt, events) {
  const p = world.player;
  if (world.teleportCooldown > 0) world.teleportCooldown -= dt;
  const door = world.featureAt(world.doorTile.x, world.doorTile.y);
  if (door && !door.open && p.hasBrassKey &&
      dist2(p.x, p.y, world.doorTile.x + 0.5, world.doorTile.y + 0.5) < 2.6) {
    door.open = true;
    say(world, 'Brass door open!', 'The exit glows beyond. Do not get cornered.');
    burst(world, world.doorTile.x + 0.5, world.doorTile.y + 0.5, '#ffe066', 24);
    addScore(world, 200, world.doorTile.x + 0.5, world.doorTile.y + 0.5, 'door');
    events.push('door');
  }
  return events;
}

function finishStage(world, events) {
  const run = world.run;
  const timeBonus = Math.round(world.timeLeft) * 5;
  const stepBonus = Math.max(0, 300 - world.steps);
  run.score += 500 + timeBonus + stepBonus;
  burst(world, world.exitTile.x + 0.5, world.exitTile.y + 0.5, '#ffe066', 40);
  events.push('stageClear');
  if (world.stageIndex >= STAGES.length - 1) {
    world.finished = true;
    world.result = { win: true };
    run.screen = 'victory';
    say(world, 'You escaped the Fogmap Labyrinth!', 'All five stages, lantern still lit.');
  } else {
    run.draft = draftPerks(run, run.rng);
    run.screen = 'perk';
    say(world, world.stage.name + ' cleared!', '+' + (500 + timeBonus + stepBonus) + ' · choose a perk for the next stage.');
  }
}

export function choosePerk(run, index) {
  const perk = run.draft[index];
  if (!perk) return null;
  applyPerk(run, perk);
  run.stageIndex++;
  run.world = loadStage(run, run.stageIndex);
  run.screen = 'play';
  return perk;
}

export function exploredFraction(world) {
  let floors = 0;
  for (const row of world.grid) for (const t of row) if (t === TILE.FLOOR) floors++;
  let seen = 0;
  for (const k of world.explored) {
    const [x, y] = k.split(',').map(Number);
    if (world.grid[y] && world.grid[y][x] === TILE.FLOOR) seen++;
  }
  return floors ? seen / floors : 0;
}
