// Drawing the labyrinth: brick walls with lit tops, stone floors, fog that
// lifts where the lantern has been, torches, every hazard drawn as itself,
// hooded wardens with state tags, and the lantern keeper you play.
import { VIEW, HAZARDS } from './config.js';
import { TILE } from './maze.js';
import { hazardArmed, hazardWarning } from './hazards.js';
import { keyOf, clamp } from './random.js';

export function mazeLayout(world) {
  const tile = Math.min(VIEW.mazeW / world.stage.w, VIEW.mazeH / world.stage.h);
  return {
    tile,
    ox: VIEW.mazeX + (VIEW.mazeW - tile * world.stage.w) / 2,
    oy: VIEW.mazeY + (VIEW.mazeH - tile * world.stage.h) / 2,
  };
}
export function tileAtPoint(world, px, py) {
  const { tile, ox, oy } = mazeLayout(world);
  const x = Math.floor((px - ox) / tile), y = Math.floor((py - oy) / tile);
  if (x < 0 || y < 0 || x >= world.stage.w || y >= world.stage.h) return null;
  return world.grid[y][x] === TILE.FLOOR ? { x, y } : null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawWorld(ctx, world, time) {
  const { tile, ox, oy } = mazeLayout(world);
  const pal = world.stage.pal;
  const p = world.player;
  ctx.save();
  if (world.shake > 0) ctx.translate((Math.random() - 0.5) * world.shake * 14, (Math.random() - 0.5) * world.shake * 14);
  // Backdrop and frame
  ctx.fillStyle = '#0a0e14';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = pal.fog;
  rr(ctx, ox - 8, oy - 8, tile * world.stage.w + 16, tile * world.stage.h + 16, 14);
  ctx.fill();
  ctx.strokeStyle = pal.accent + '55';
  ctx.lineWidth = 2;
  ctx.stroke();

  const seen = (x, y) => world.explored.has(keyOf(x, y));
  const nearPlayer = (x, y) => Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < world.lantern + 0.8;

  for (let y = 0; y < world.stage.h; y++) {
    for (let x = 0; x < world.stage.w; x++) {
      const px = ox + x * tile, py = oy + y * tile;
      const explored = seen(x, y), lit = nearPlayer(x, y);
      if (world.grid[y][x] === TILE.WALL) {
        ctx.fillStyle = explored ? pal.wall : shade(pal.wall, 0.62);
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        if (explored) {
          ctx.fillStyle = pal.wallTop;
          ctx.fillRect(px, py, tile + 0.5, Math.max(2, tile * 0.13));
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          const brick = tile / 2;
          ctx.fillRect(px + ((x + y) % 2) * brick, py + tile * 0.55, brick, 2);
          ctx.fillRect(px, py + tile - 3, tile + 0.5, 3);
        }
      } else {
        ctx.fillStyle = explored ? ((x + y) % 2 ? pal.floorA : pal.floorB) : shade(pal.floorA, 0.8);
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        if (explored && lit) {
          ctx.strokeStyle = 'rgba(255,255,255,0.05)';
          ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
        }
      }
    }
  }

  // Footprint trail: where you have been, and what searchers follow.
  for (const t of p.trail) {
    ctx.fillStyle = t.loud ? 'rgba(169,132,103,0.5)' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(ox + (t.x + 0.5) * tile, oy + (t.y + 0.5) * tile, tile * 0.09, 0, 7);
    ctx.fill();
  }

  for (const f of world.features.values()) drawFeature(ctx, world, f, ox, oy, tile, time, seen(f.x, f.y));
  for (const t of world.torches) {
    if (!seen(t.x, t.y)) continue;
    const px = ox + (t.x + 0.5) * tile, py = oy + t.y * tile + 4;
    const flick = Math.sin(time * 11 + t.x * 3 + t.y) * 1.6;
    ctx.fillStyle = '#5c3d00';
    ctx.fillRect(px - 1.5, py, 3, 8);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.ellipse(px, py - 4 + flick * 0.3, 4, 7 + flick, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.ellipse(px, py - 3, 2, 3.6, 0, 0, 7); ctx.fill();
  }

  // Decoy lanterns glow like the real thing. That is the point.
  for (const d of world.decoys) {
    const px = ox + d.x * tile, py = oy + d.y * tile;
    glow(ctx, px, py, tile * 1.7, 'rgba(255,209,102,0.30)');
    drawLantern(ctx, px, py, tile * 0.34, time);
    tag(ctx, px, py - tile * 0.62, 'DECOY', '#ffd166', tile);
  }
  for (const dart of world.darts) {
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ox + dart.x * tile, oy + dart.y * tile);
    ctx.lineTo(ox + (dart.x - dart.vx * 0.05) * tile, oy + (dart.y - dart.vy * 0.05) * tile);
    ctx.stroke();
  }
  for (const w of world.wardens) {
    if (!seen(Math.floor(w.x), Math.floor(w.y)) && w.state !== 'chase') continue;
    drawWarden(ctx, world, w, ox, oy, tile, time);
  }
  drawPlayer(ctx, world, ox, oy, tile, time);

  for (const pt of world.particles) {
    ctx.globalAlpha = 1 - pt.t / pt.life;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(ox + pt.x * tile, oy + pt.y * tile, 2.6, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Lantern light over everything, and darkness beyond it.
  const px = ox + p.x * tile, py = oy + p.y * tile;
  const grad = ctx.createRadialGradient(px, py, tile * 0.4, px, py, tile * (world.lantern + 1.6));
  grad.addColorStop(0, 'rgba(255,233,168,0.20)');
  grad.addColorStop(0.55, 'rgba(255,209,102,0.07)');
  grad.addColorStop(1, 'rgba(2,4,10,0.26)');
  ctx.fillStyle = grad;
  ctx.fillRect(ox, oy, tile * world.stage.w, tile * world.stage.h);

  // Exit beacon: the way out is always marked, even through fog.
  const ex = ox + (world.exitTile.x + 0.5) * tile, ey = oy + (world.exitTile.y + 0.5) * tile;
  glow(ctx, ex, ey, tile * (1.5 + Math.sin(time * 3) * 0.25), 'rgba(126,255,178,0.35)');
  tag(ctx, ex, ey - tile * 0.72, 'EXIT', '#7effb2', tile);

  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const fl of world.floaters) {
    ctx.globalAlpha = 1 - fl.t / 1.4;
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, ox + fl.x * tile, oy + (fl.y - fl.t * 0.7) * tile);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function shade(hex, mul) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * mul), g = Math.round(((n >> 8) & 255) * mul), b = Math.round((n & 255) * mul);
  return `rgb(${r},${g},${b})`;
}
function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}
function tag(ctx, x, y, text, color, tile) {
  ctx.font = '800 ' + clamp(tile * 0.34, 10, 13) + 'px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(6,10,16,0.82)';
  rr(ctx, x - w / 2, y - 9, w, 17, 8); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.textBaseline = 'alphabetic';
}
function drawLantern(ctx, x, y, s, time) {
  ctx.fillStyle = '#3a2a12';
  rr(ctx, x - s * 0.42, y - s * 0.55, s * 0.84, s * 1.1, 3); ctx.fill();
  ctx.fillStyle = '#ffd166';
  const flick = 0.85 + Math.sin(time * 13 + x) * 0.15;
  rr(ctx, x - s * 0.28, y - s * 0.38 * flick, s * 0.56, s * 0.76 * flick, 3); ctx.fill();
  ctx.fillStyle = '#fff8dd';
  ctx.beginPath(); ctx.arc(x, y, s * 0.16, 0, 7); ctx.fill();
}

function drawFeature(ctx, world, f, ox, oy, tile, time, explored) {
  const cx = ox + (f.x + 0.5) * tile, cy = oy + (f.y + 0.5) * tile;
  const pal = world.stage.pal;
  if (!explored && f.type !== 'exit') return;
  switch (f.type) {
    case 'coin': case 'gem': {
      if (f.taken) return;
      const bob = Math.sin(time * 4 + (f.phase || 0)) * tile * 0.06;
      if (f.type === 'coin') {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(cx, cy + bob, tile * 0.19, 0, 7); ctx.fill();
        ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#8a5a00';
        ctx.font = '800 ' + tile * 0.26 + 'px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('$', cx, cy + bob + tile * 0.1);
      } else {
        ctx.fillStyle = '#8fe3ff';
        ctx.beginPath();
        ctx.moveTo(cx, cy - tile * 0.26 + bob); ctx.lineTo(cx + tile * 0.2, cy + bob);
        ctx.lineTo(cx, cy + tile * 0.3 + bob); ctx.lineTo(cx - tile * 0.2, cy + bob);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#e0fbff'; ctx.lineWidth = 1.6; ctx.stroke();
      }
      return;
    }
    case 'key': {
      if (f.taken) return;
      const bob = Math.sin(time * 3.4) * tile * 0.07;
      glow(ctx, cx, cy + bob, tile * 0.75, f.kind === 'brass' ? 'rgba(255,209,102,0.4)' : 'rgba(220,230,240,0.4)');
      ctx.strokeStyle = f.kind === 'brass' ? '#ffd166' : '#dbe7f3';
      ctx.lineWidth = Math.max(3, tile * 0.1);
      ctx.beginPath(); ctx.arc(cx - tile * 0.16, cy + bob, tile * 0.17, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy + bob); ctx.lineTo(cx + tile * 0.34, cy + bob);
      ctx.moveTo(cx + tile * 0.24, cy + bob); ctx.lineTo(cx + tile * 0.24, cy + bob + tile * 0.16);
      ctx.moveTo(cx + tile * 0.34, cy + bob); ctx.lineTo(cx + tile * 0.34, cy + bob + tile * 0.2);
      ctx.stroke();
      tag(ctx, cx, cy - tile * 0.55, f.kind.toUpperCase() + ' KEY', f.kind === 'brass' ? '#ffd166' : '#dbe7f3', tile);
      return;
    }
    case 'door': {
      const x = ox + f.x * tile, y = oy + f.y * tile;
      if (f.open) {
        ctx.fillStyle = 'rgba(255,209,102,0.16)';
        ctx.fillRect(x, y, tile, tile);
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, tile - 6, tile - 6);
        return;
      }
      ctx.fillStyle = '#6e4f16';
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      ctx.fillStyle = '#a87c24';
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 3 + i * (tile - 6) / 4, y + 3, (tile - 6) / 4 - 2, tile - 6);
      ctx.fillStyle = '#2b1d05';
      ctx.beginPath(); ctx.arc(cx, cy, tile * 0.17, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.stroke();
      tag(ctx, clamp(cx, ox + 52, ox + world.stage.w * tile - 52), y - 4, 'BRASS DOOR', '#ffd166', tile);
      return;
    }
    case 'exit': case 'fakeExit': {
      const fake = f.type === 'fakeExit';
      const pulse = 1 + Math.sin(time * 3.2) * 0.08;
      ctx.strokeStyle = fake ? '#b8f7c9' : '#7effb2';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy, tile * 0.34 * pulse, tile * 0.44 * pulse, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = fake ? 'rgba(140,220,170,0.20)' : 'rgba(126,255,178,0.30)';
      ctx.beginPath(); ctx.ellipse(cx, cy, tile * 0.3 * pulse, tile * 0.4 * pulse, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#eafff1';
      ctx.font = '900 ' + tile * 0.4 + 'px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(fake && f.sprung ? '✕' : '➜', cx, cy + tile * 0.14);
      if (fake) tag(ctx, cx, cy - tile * 0.72, f.sprung ? 'FAKE!' : 'EXIT?', '#b8f7c9', tile);
      return;
    }
    case 'chest': {
      const x = ox + f.x * tile, y = oy + f.y * tile;
      ctx.fillStyle = f.open ? '#5c4020' : '#8a5a24';
      rr(ctx, x + tile * 0.14, y + tile * 0.3, tile * 0.72, tile * 0.48, 5); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + tile * 0.14, y + tile * 0.48, tile * 0.72, 4);
      ctx.beginPath(); ctx.arc(cx, cy + tile * 0.08, tile * 0.11, 0, 7); ctx.fill();
      if (!f.open) tag(ctx, cx, y - 2, 'TREASURE', '#ffd166', tile);
      return;
    }
    case 'hide': {
      ctx.strokeStyle = '#52b788'; ctx.lineWidth = Math.max(2, tile * 0.07);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * tile * 0.13, cy + tile * 0.34);
        ctx.quadraticCurveTo(cx + i * tile * 0.2, cy, cx + i * tile * 0.26, cy - tile * 0.36);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(82,183,136,0.20)';
      ctx.beginPath(); ctx.arc(cx, cy, tile * 0.42, 0, 7); ctx.fill();
      return;
    }
    case 'teleport': {
      ctx.strokeStyle = '#c77dff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx, cy, tile * 0.36, time * 1.4, time * 1.4 + 4.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, tile * 0.24, -time * 1.9, -time * 1.9 + 4.2); ctx.stroke();
      ctx.fillStyle = '#e0aaff';
      ctx.font = '800 ' + tile * 0.34 + 'px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('✦', cx, cy + tile * 0.12);
      return;
    }
    case 'hazard': drawHazard(ctx, world, f, ox, oy, tile, time); return;
    default: return;
  }
}

function drawHazard(ctx, world, hz, ox, oy, tile, time) {
  const x = ox + hz.x * tile, y = oy + hz.y * tile;
  const cx = x + tile / 2, cy = y + tile / 2;
  const spec = HAZARDS[hz.kind];
  const armed = hazardArmed(hz, world.time);
  const warning = hazardWarning(hz, world.time);
  ctx.fillStyle = spec.color + '2e';
  ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
  if (warning && Math.sin(time * 16) > 0) {
    ctx.strokeStyle = '#ffea00'; ctx.lineWidth = 2.4;
    ctx.strokeRect(x + 3, y + 3, tile - 6, tile - 6);
  }
  ctx.fillStyle = spec.color;
  ctx.strokeStyle = spec.color;
  if (hz.kind === 'spikes') {
    const up = armed ? 0.42 : warning ? 0.2 : 0.08;
    for (let i = 0; i < 3; i++) {
      const bx = x + tile * (0.2 + i * 0.3);
      ctx.beginPath();
      ctx.moveTo(bx - tile * 0.11, y + tile * 0.85);
      ctx.lineTo(bx, y + tile * (0.85 - up));
      ctx.lineTo(bx + tile * 0.11, y + tile * 0.85);
      ctx.closePath(); ctx.fill();
    }
  } else if (hz.kind === 'flame') {
    ctx.fillStyle = '#3a2a12';
    ctx.beginPath(); ctx.arc(cx, cy, tile * 0.17, 0, 7); ctx.fill();
    if (armed || warning) {
      const hgt = armed ? tile * 0.52 : tile * 0.22;
      ctx.fillStyle = armed ? '#ff8500' : '#ffb703';
      ctx.beginPath();
      ctx.moveTo(cx - tile * 0.2, cy + tile * 0.2);
      ctx.quadraticCurveTo(cx, cy - hgt, cx + tile * 0.2, cy + tile * 0.2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.moveTo(cx - tile * 0.1, cy + tile * 0.18);
      ctx.quadraticCurveTo(cx, cy - hgt * 0.55, cx + tile * 0.1, cy + tile * 0.18);
      ctx.closePath(); ctx.fill();
    }
  } else if (hz.kind === 'gate') {
    ctx.fillStyle = armed ? '#4361ee' : 'rgba(67,97,238,0.25)';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 3 + i * (tile - 6) / 4, y + 2, 4, tile - 4);
    ctx.fillRect(x + 2, y + tile * 0.45, tile - 4, 4);
  } else if (hz.kind === 'crumble') {
    ctx.strokeStyle = hz.state === 'fallen' ? '#120a04' : spec.color;
    ctx.lineWidth = 2;
    if (hz.state === 'fallen') { ctx.fillStyle = '#0a0603'; ctx.fillRect(x + 3, y + 3, tile - 6, tile - 6); }
    ctx.beginPath();
    ctx.moveTo(x + 5, cy); ctx.lineTo(cx - 3, cy - 4); ctx.lineTo(cx + 4, cy + 3); ctx.lineTo(x + tile - 5, cy - 2);
    ctx.moveTo(cx, y + 5); ctx.lineTo(cx - 4, cy); ctx.lineTo(cx + 3, y + tile - 5);
    ctx.stroke();
  } else if (hz.kind === 'alarm') {
    ctx.fillStyle = hz.state === 'ringing' ? '#ffea00' : '#d9a404';
    ctx.beginPath();
    ctx.moveTo(cx - tile * 0.22, cy + tile * 0.22);
    ctx.quadraticCurveTo(cx - tile * 0.2, cy - tile * 0.3, cx, cy - tile * 0.34);
    ctx.quadraticCurveTo(cx + tile * 0.2, cy - tile * 0.3, cx + tile * 0.22, cy + tile * 0.22);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy + tile * 0.3, tile * 0.09, 0, 7); ctx.fill();
    if (hz.state === 'ringing') tag(ctx, cx, y - 4, 'ALARM!', '#ffea00', tile);
  } else {
    ctx.font = '800 ' + tile * 0.44 + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(spec.icon, cx, cy + tile * 0.16);
  }
}

function drawPlayer(ctx, world, ox, oy, tile, time) {
  const p = world.player;
  const px = ox + p.x * tile, py = oy + p.y * tile;
  const s = tile;
  ctx.save();
  if (p.hidden) ctx.globalAlpha = 0.55;
  if (p.hurtCooldown > 0 && Math.sin(time * 30) > 0) ctx.globalAlpha = 0.45;
  glow(ctx, px, py, s * 2.1, 'rgba(255,209,102,0.42)');
  // cloak
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  ctx.moveTo(px, py - s * 0.46);
  ctx.quadraticCurveTo(px + s * 0.34, py - s * 0.1, px + s * 0.3, py + s * 0.42);
  ctx.lineTo(px - s * 0.3, py + s * 0.42);
  ctx.quadraticCurveTo(px - s * 0.34, py - s * 0.1, px, py - s * 0.46);
  ctx.fill();
  ctx.strokeStyle = '#14524b'; ctx.lineWidth = 2; ctx.stroke();
  // hood and face
  ctx.fillStyle = '#1d6f65';
  ctx.beginPath(); ctx.arc(px, py - s * 0.24, s * 0.24, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(px + p.faceX * 3, py - s * 0.22 + p.faceY * 2, s * 0.155, 0, 7); ctx.fill();
  ctx.fillStyle = '#14213d';
  ctx.beginPath(); ctx.arc(px + p.faceX * 5 - 4, py - s * 0.24, 2.1, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(px + p.faceX * 5 + 4, py - s * 0.24, 2.1, 0, 7); ctx.fill();
  // scarf + lantern arm
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(3, s * 0.09);
  ctx.beginPath(); ctx.moveTo(px - s * 0.18, py - s * 0.05); ctx.lineTo(px + s * 0.18, py - s * 0.05); ctx.stroke();
  const lx = px + p.faceX * s * 0.42, ly = py + s * 0.12 + p.faceY * s * 0.2;
  ctx.strokeStyle = '#14524b'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(px, py + s * 0.05); ctx.lineTo(lx, ly); ctx.stroke();
  drawLantern(ctx, lx, ly, s * 0.36, time);
  if (world.shield > 0) {
    ctx.strokeStyle = 'rgba(143,227,255,0.85)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px, py, s * 0.52, time * 2, time * 2 + 5.2); ctx.stroke();
  }
  ctx.restore();
  tag(ctx, px, py - s * 0.72, p.hidden ? 'HIDDEN' : 'YOU', p.hidden ? '#52b788' : '#7bf1d3', tile);
}

const STATE_STYLE = {
  patrol: ['PATROL', '#a9d6e5'], chase: ['CHASE!', '#ff4d6d'], search: ['SEARCH?', '#ffb703'],
  corner: ['CORNER', '#ff8500'], stunned: ['STUNNED', '#caf0f8'],
};
function drawWarden(ctx, world, w, ox, oy, tile, time) {
  const px = ox + w.x * tile, py = oy + w.y * tile;
  const s = tile * (w.kind === 'keeper' ? 1.22 : 1);
  const bob = Math.sin(time * 7 + w.phase) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + s * 0.44, s * 0.3, s * 0.1, 0, 0, 7); ctx.fill();
  // cloak
  ctx.fillStyle = w.color;
  ctx.beginPath();
  ctx.moveTo(px, py - s * 0.48 + bob);
  ctx.quadraticCurveTo(px + s * 0.36, py, px + s * 0.3, py + s * 0.44);
  ctx.lineTo(px - s * 0.3, py + s * 0.44);
  ctx.quadraticCurveTo(px - s * 0.36, py, px, py - s * 0.48 + bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  // hat: pointed for wardens, crowned for the Keeper
  ctx.fillStyle = w.hat;
  if (w.kind === 'keeper') {
    ctx.beginPath();
    ctx.moveTo(px - s * 0.26, py - s * 0.34 + bob);
    ctx.lineTo(px - s * 0.26, py - s * 0.58 + bob); ctx.lineTo(px - s * 0.1, py - s * 0.42 + bob);
    ctx.lineTo(px, py - s * 0.66 + bob); ctx.lineTo(px + s * 0.1, py - s * 0.42 + bob);
    ctx.lineTo(px + s * 0.26, py - s * 0.58 + bob); ctx.lineTo(px + s * 0.26, py - s * 0.34 + bob);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(px - s * 0.3, py - s * 0.3 + bob);
    ctx.lineTo(px + (w.faceX || 0) * 6, py - s * 0.72 + bob);
    ctx.lineTo(px + s * 0.3, py - s * 0.3 + bob);
    ctx.closePath(); ctx.fill();
  }
  // glowing eyes
  const eye = w.state === 'chase' ? '#ffea00' : '#ffffff';
  ctx.fillStyle = eye;
  ctx.beginPath(); ctx.arc(px - s * 0.11, py - s * 0.18 + bob, Math.max(2, s * 0.055), 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(px + s * 0.11, py - s * 0.18 + bob, Math.max(2, s * 0.055), 0, 7); ctx.fill();
  // lantern of their own, colder
  drawLantern(ctx, px + s * 0.4, py + s * 0.16, s * 0.3, time + w.phase);
  const [label, color] = STATE_STYLE[w.state] || STATE_STYLE.patrol;
  tag(ctx, px, py - s * 0.86, w.label + ' · ' + label, color, tile);
  if (w.state === 'chase') {
    ctx.strokeStyle = 'rgba(255,77,109,0.8)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px, py, s * 0.55 + Math.sin(time * 10) * 2, 0, 7); ctx.stroke();
  }
}
