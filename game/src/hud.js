// The frame around the maze: score, clock, hearts, steps and keys across
// the top; the filling map, objective, owned perks, hazard legend and
// controls down the side; title, perk draft and end screens over it all.
import { VIEW, STAGES, HAZARDS, RULES_TEXT } from './config.js';
import { TILE } from './maze.js';
import { exploredFraction } from './world.js';
import { ownedPerkList, perkStats } from './perks.js';
import { keyOf, fmtTime, clamp } from './random.js';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function panel(ctx, x, y, w, h, accent) {
  ctx.fillStyle = 'rgba(13,20,32,0.94)';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = accent + '66'; ctx.lineWidth = 1.6; ctx.stroke();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.fillStyle = color; ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, run, time) {
  const world = run.world, stage = world.stage, pal = stage.pal, p = world.player;
  // Top bar: the run, timed and counted.
  panel(ctx, 12, 8, VIEW.w - 24, 56, pal.accent);
  text(ctx, 'FOGMAP LABYRINTH', 28, 33, 21, '#ffffff', 'left', 900);
  text(ctx, 'Stage ' + (world.stageIndex + 1) + '/5 · ' + stage.name, 28, 54, 13.5, pal.accent);
  const stats = [
    ['SCORE', String(run.score), '#ffe066'],
    ['TIME LEFT', fmtTime(world.timeLeft), world.timeLeft < 30 ? '#ff4d6d' : '#8fe3ff'],
    ['STEPS', String(world.steps), '#caf0f8'],
    ['COINS', run.coins + '  ◆ ' + run.gems, '#ffd166'],
    ['MAP', Math.round(exploredFraction(world) * 100) + '%', '#7bf1d3'],
  ];
  let sx = 430;
  for (const [label, value, color] of stats) {
    text(ctx, label, sx, 28, 10.5, '#93a5bb', 'left', 800);
    text(ctx, value, sx, 52, 20, color, 'left', 900);
    sx += label === 'TIME LEFT' ? 118 : 104;
  }
  // Hearts, shield, keys, decoys, combo on the right of the bar.
  let hx = 972;
  for (let i = 0; i < run.maxHearts; i++) {
    text(ctx, i < run.hearts ? '♥' : '♡', hx, 40, 24, i < run.hearts ? '#ff4d6d' : '#54677d', 'left', 900);
    hx += 26;
  }
  if (world.shield > 0) text(ctx, '⛨'.repeat(world.shield), hx + 2, 40, 20, '#8fe3ff');
  text(ctx, (p.hasBrassKey ? '🗝 brass ✓' : '🗝 brass —') + '   ' + (p.hasSilverKey ? 'silver ✓' : 'silver —') +
    '   decoys ' + world.decoysLeft + (world.combo > 1 ? '   COMBO x' + world.combo : ''),
    972, 58, 12, '#dbe7f3');
  if (world.anyChase) {
    ctx.fillStyle = 'rgba(255,77,109,' + (0.55 + Math.sin(time * 10) * 0.3) + ')';
    rr(ctx, 560, 66, 210, 22, 11); ctx.fill();
    text(ctx, '⚠ WARDEN CHASE', 665, 81, 13, '#ffffff', 'center', 900);
  }

  drawSidePanel(ctx, run, time);
  if (world.banner && world.bannerT > 0 && run.screen === 'play') drawBanner(ctx, world);
}

function drawBanner(ctx, world) {
  const alpha = clamp(world.bannerT, 0, 1);
  ctx.globalAlpha = alpha;
  panel(ctx, 190, 632, 560, 58, world.stage.pal.accent);
  text(ctx, world.banner.title, 470, 658, 21, '#ffffff', 'center', 900);
  if (world.banner.sub) text(ctx, world.banner.sub, 470, 679, 13, '#c8d6e5', 'center', 600);
  ctx.globalAlpha = 1;
}

function drawSidePanel(ctx, run, time) {
  const world = run.world, stage = world.stage, pal = stage.pal, p = world.player;
  const x = VIEW.panelX, w = VIEW.w - x - 12;
  panel(ctx, x, 76, w, 628, pal.accent);
  let y = 102;
  text(ctx, 'MAP — fills as you go', x + 16, y, 14, '#ffffff', 'left', 900);
  text(ctx, Math.round(exploredFraction(world) * 100) + '% explored', x + w - 16, y, 12.5, '#7bf1d3', 'right');
  y += 10;
  // Minimap
  const mapW = w - 32, mapH = 172;
  const tw = mapW / stage.w, th = mapH / stage.h;
  ctx.fillStyle = '#070d16';
  rr(ctx, x + 16, y, mapW, mapH, 8); ctx.fill();
  for (let ty = 0; ty < stage.h; ty++) for (let tx = 0; tx < stage.w; tx++) {
    const explored = world.explored.has(keyOf(tx, ty));
    if (world.grid[ty][tx] === TILE.WALL) ctx.fillStyle = explored ? pal.wallTop : '#1b2735';
    else ctx.fillStyle = explored ? '#3d5a73' : '#101a26';
    ctx.fillRect(x + 16 + tx * tw, y + ty * th, tw - 0.4, th - 0.4);
  }
  const dot = (tx, ty, color, r = 4) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 16 + (tx + 0.5) * tw, y + (ty + 0.5) * th, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#06101c'; ctx.lineWidth = 1.4; ctx.stroke();
  };
  dot(world.exitTile.x, world.exitTile.y, '#7effb2', 5.5);
  text(ctx, 'EXIT', x + 16 + (world.exitTile.x + 0.5) * tw, y + world.exitTile.y * th - 3, 9.5, '#7effb2', 'center', 900);
  if (!p.hasBrassKey && world.explored.has(keyOf(world.keyTile.x, world.keyTile.y))) dot(world.keyTile.x, world.keyTile.y, '#ffd166', 4.5);
  dot(world.doorTile.x, world.doorTile.y, world.featureAt(world.doorTile.x, world.doorTile.y).open ? '#7effb2' : '#b8860b', 4);
  for (const wdn of world.wardens)
    if (world.explored.has(keyOf(Math.floor(wdn.x), Math.floor(wdn.y))) || wdn.state === 'chase')
      dot(Math.floor(wdn.x), Math.floor(wdn.y), wdn.state === 'chase' ? '#ff4d6d' : '#ff8fa3', 4);
  for (const d of world.decoys) dot(Math.floor(d.x), Math.floor(d.y), '#ffe9a8', 3.6);
  dot(Math.floor(p.x), Math.floor(p.y), '#ffffff', 5);
  y += mapH + 26;

  text(ctx, 'OBJECTIVE', x + 16, y, 12, '#93a5bb', 'left', 900); y += 20;
  const objective = !p.hasBrassKey ? 'Find the brass key 🗝'
    : !world.featureAt(world.doorTile.x, world.doorTile.y).open ? 'Open the brass door, reach EXIT'
    : 'Through the door — reach the EXIT!';
  text(ctx, objective, x + 16, y, 15.5, '#ffe066', 'left', 800); y += 19;
  text(ctx, stage.sub, x + 16, y, 12, '#c8d6e5', 'left', 600); y += 26;

  const owned = ownedPerkList(run);
  text(ctx, 'PERKS' + (owned.length ? '' : ' — clear a stage to draft one'), x + 16, y, 12, '#93a5bb', 'left', 900); y += 19;
  if (!owned.length) { text(ctx, 'Swift Boots · Aegis · Exit Sense · 7 more', x + 16, y, 12.5, '#8fa6bd', 'left', 600); y += 17; }
  for (const perk of owned.slice(0, 4)) {
    text(ctx, perk.icon + ' ' + perk.name + ' Lv' + perk.level, x + 16, y, 13, '#e0aaff', 'left', 800);
    y += 17;
  }
  y += 6;
  text(ctx, 'HAZARDS IN THIS STAGE', x + 16, y, 12, '#93a5bb', 'left', 900); y += 19;
  const kinds = [...new Set(world.hazards.map((h) => h.kind))];
  kinds.slice(0, 6).forEach((kind, i) => {
    const hz = HAZARDS[kind];
    const colX = x + 16 + (i % 2) * (w / 2 - 8);
    const rowY = y + Math.floor(i / 2) * 18;
    text(ctx, hz.icon + ' ' + hz.label, colX, rowY, 12, hz.color, 'left', 800);
  });
  y += Math.ceil(Math.min(kinds.length, 6) / 2) * 18 + 12;
  text(ctx, 'WARDENS', x + 16, y, 12, '#93a5bb', 'left', 900); y += 19;
  for (const wdn of world.wardens.slice(0, 5)) {
    text(ctx, '● ' + wdn.label, x + 16, y, 12.5, wdn.color, 'left', 800);
    text(ctx, wdn.state.toUpperCase(), x + w - 16, y, 12, wdn.state === 'chase' ? '#ff4d6d' : '#93a5bb', 'right', 900);
    y += 17;
  }
  y += 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.moveTo(x + 16, y); ctx.lineTo(x + w - 16, y); ctx.stroke();
  y += 20;
  text(ctx, 'WASD move · click walk · Shift dash', x + 16, y, 12, '#c8d6e5', 'left', 600); y += 17;
  text(ctx, 'Q decoy · E hide/sneak · P pause · M mute', x + 16, y, 12, '#c8d6e5', 'left', 600);
  if (perkStats(run).exitSense) {
    const ang = Math.atan2(world.exitTile.y + 0.5 - p.y, world.exitTile.x + 0.5 - p.x);
    ctx.save();
    ctx.translate(x + w - 34, 122);
    ctx.rotate(ang);
    ctx.fillStyle = '#7effb2';
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function drawScreens(ctx, run, time) {
  if (run.screen === 'title') drawTitle(ctx, run, time);
  else if (run.screen === 'perk') drawPerkDraft(ctx, run, time);
  else if (run.screen === 'victory' || run.screen === 'over') drawEnd(ctx, run, time);
  else if (run.screen === 'pause') {
    ctx.fillStyle = 'rgba(4,8,14,0.62)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, 'PAUSED', VIEW.w / 2, 340, 44, '#ffffff', 'center', 900);
    text(ctx, 'P to resume · R to restart the run', VIEW.w / 2, 378, 17, '#c8d6e5', 'center', 600);
  }
}

function veil(ctx) {
  ctx.fillStyle = 'rgba(4,8,14,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
function drawTitle(ctx, run, time) {
  veil(ctx);
  panel(ctx, 240, 86, 800, 548, '#ffd166');
  text(ctx, '🏮 FOGMAP LABYRINTH', 640, 150, 46, '#ffffff', 'center', 900);
  text(ctx, 'Five mazes. One lantern. Wardens that patrol, chase, search and corner.', 640, 184, 17, '#ffe9a8', 'center', 700);
  let y = 228;
  STAGES.forEach((s, i) => {
    text(ctx, (i + 1) + '. ' + s.name, 330, y, 17, s.pal.accent, 'left', 900);
    text(ctx, s.wardens.length + ' wardens · ' + Object.keys(s.hazards).length + ' hazard kinds · ' + fmtTime(s.time), 950, y, 14, '#c8d6e5', 'right', 600);
    y += 28;
  });
  y += 8;
  for (const line of RULES_TEXT) { text(ctx, '· ' + line, 640, y, 15.5, '#dbe7f3', 'center', 600); y += 25; }
  y += 12;
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, '▶  Press ENTER or click to light the lantern', 640, y, 21, '#7effb2', 'center', 900);
  ctx.globalAlpha = 1;
  text(ctx, 'WASD / arrows / click to walk · Shift dash · Q decoy · E hide · P pause · M mute', 640, y + 34, 13.5, '#93a5bb', 'center', 600);
}

export const PERK_CARD = { x: 190, y: 292, w: 280, h: 232, gap: 30 };
function drawPerkDraft(ctx, run, time) {
  veil(ctx);
  const world = run.world;
  text(ctx, '✓ ' + world.stage.name + ' cleared!', 640, 150, 40, '#7effb2', 'center', 900);
  text(ctx, 'Score ' + run.score + ' · ' + run.coins + ' coins · ' + run.totalSteps + ' steps · ' +
    fmtTime(run.totalTime) + ' elapsed · ' + run.escapes + ' escapes', 640, 188, 17, '#dbe7f3', 'center', 700);
  text(ctx, 'Choose 1 perk for Stage ' + (world.stageIndex + 2) + ' — ' + STAGES[world.stageIndex + 1].name +
    '  (click or press 1 · 2 · 3)', 640, 228, 18, '#ffe9a8', 'center', 800);
  run.draft.forEach((perk, i) => {
    const x = PERK_CARD.x + i * (PERK_CARD.w + PERK_CARD.gap), y = PERK_CARD.y;
    const lift = Math.sin(time * 2.4 + i * 1.3) * 4;
    panel(ctx, x, y + lift, PERK_CARD.w, PERK_CARD.h, '#e0aaff');
    text(ctx, perk.icon, x + PERK_CARD.w / 2, y + 74 + lift, 52, '#e0aaff', 'center', 900);
    text(ctx, perk.name, x + PERK_CARD.w / 2, y + 118 + lift, 21, '#ffffff', 'center', 900);
    wrapText(ctx, perk.text, x + PERK_CARD.w / 2, y + 142 + lift, PERK_CARD.w - 44, 15, '#c8d6e5');
    const level = run.perks[perk.id] || 0;
    text(ctx, level ? 'Owned Lv' + level + ' → Lv' + (level + 1) : 'New perk', x + PERK_CARD.w / 2, y + PERK_CARD.h - 44 + lift, 13.5, '#7bf1d3', 'center', 800);
    text(ctx, '[' + (i + 1) + ']', x + PERK_CARD.w / 2, y + PERK_CARD.h - 16 + lift, 15, '#93a5bb', 'center', 900);
  });
  const owned = ownedPerkList(run);
  if (owned.length)
    text(ctx, 'Already yours: ' + owned.map((p) => p.icon + ' ' + p.name + ' Lv' + p.level).join('  ·  '), 560, 592, 14, '#e0aaff', 'center', 700);
}

function wrapText(ctx, str, cx, y, maxW, size, color) {
  ctx.font = '600 ' + size + 'px system-ui, sans-serif';
  const words = str.split(' ');
  let line = '';
  for (const word of words) {
    if (ctx.measureText(line + ' ' + word).width > maxW && line) {
      text(ctx, line, cx, y, size, color, 'center', 600);
      y += size + 5; line = word;
    } else line = line ? line + ' ' + word : word;
  }
  if (line) text(ctx, line, cx, y, size, color, 'center', 600);
}

function drawEnd(ctx, run, time) {
  veil(ctx);
  const win = run.screen === 'victory';
  panel(ctx, 290, 110, 700, 500, win ? '#7effb2' : '#ff4d6d');
  text(ctx, win ? '🏆 YOU ESCAPED!' : '🏮 THE LANTERN WENT OUT', 640, 186, 42, win ? '#7effb2' : '#ff8fa3', 'center', 900);
  text(ctx, win ? 'All five stages of the Fogmap Labyrinth, lantern still lit.'
    : 'The ' + (run.world.result?.cause || 'dark') + ' ended the run in ' + run.world.stage.name + '.',
    640, 222, 16.5, '#dbe7f3', 'center', 600);
  const rows = [
    ['Final score', run.score], ['Stages cleared', (win ? 5 : run.stageIndex) + ' / 5'],
    ['Coins + gems', run.coins + ' + ' + run.gems], ['Keys found', run.keysFound],
    ['Treasure chests', run.chests], ['Warden escapes', run.escapes],
    ['Total steps', run.totalSteps], ['Total time', fmtTime(run.totalTime)],
    ['Perks drafted', ownedPerkList(run).map((p) => p.icon + ' Lv' + p.level).join('  ') || 'none'],
  ];
  let y = 272;
  for (const [label, value] of rows) {
    text(ctx, label, 400, y, 16, '#93a5bb', 'left', 700);
    text(ctx, String(value), 880, y, 16.5, '#ffffff', 'right', 900);
    y += 32;
  }
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press R or click for a new run (new seed, new mazes)', 640, y + 16, 18, '#ffe066', 'center', 900);
  ctx.globalAlpha = 1;
}
