// The nine hazards, each on its own clock. stepHazards advances every trap
// and reports what it did to whoever stands on it; world.js applies damage,
// slides, teleports and alarms from those reports.
export function hazardPhase(hz, time) {
  // A 0..1 cycle per trap, offset so a corridor never bites all at once.
  const period = { spikes: 2.4, flame: 3.2, gate: 4.0, darts: 2.8 }[hz.kind] || 3;
  return ((time + hz.phase) % period) / period;
}

export function hazardArmed(hz, time) {
  const p = hazardPhase(hz, time);
  if (hz.kind === 'spikes') return p > 0.45 && p < 0.8;   // up and biting
  if (hz.kind === 'flame') return p > 0.5 && p < 0.85;    // breathing fire
  if (hz.kind === 'gate') return p < 0.5;                 // shut (blocks)
  return false;
}

export function hazardWarning(hz, time) {
  const p = hazardPhase(hz, time);
  if (hz.kind === 'spikes') return p > 0.3 && p <= 0.45;
  if (hz.kind === 'flame') return p > 0.35 && p <= 0.5;
  if (hz.kind === 'darts') return p > 0.8;
  if (hz.kind === 'gate') return p > 0.42 && p < 0.5 || p > 0.92;
  return false;
}

// Advance traps; returns a list of effects for world.js to apply:
// {type:'hurt'|'dart'|'alarm'|'crumble', hz, dir?}
export function stepHazards(world, dt) {
  const effects = [];
  const p = world.player;
  const pTile = { x: Math.floor(p.x), y: Math.floor(p.y) };
  for (const hz of world.hazards) {
    const onPlayer = hz.x === pTile.x && hz.y === pTile.y;
    switch (hz.kind) {
      case 'spikes':
      case 'flame':
        if (onPlayer && hazardArmed(hz, world.time) && p.hurtCooldown <= 0)
          effects.push({ type: 'hurt', hz, cause: hz.kind === 'spikes' ? 'spike trap' : 'flame vent' });
        break;
      case 'darts': {
        hz.timer -= dt;
        if (hz.timer <= 0) {
          hz.timer = 2.8;
          // Fire along the longer corridor axis through the trap tile.
          const horiz = world.grid[hz.y][hz.x - 1] === 0 || world.grid[hz.y][hz.x + 1] === 0;
          const dir = horiz ? { x: p.x >= hz.x ? 1 : -1, y: 0 } : { x: 0, y: p.y >= hz.y ? 1 : -1 };
          effects.push({ type: 'dart', hz, dir });
        }
        break;
      }
      case 'crumble':
        if (hz.state === 'idle' && onPlayer) { hz.state = 'cracking'; hz.timer = 0.55; }
        else if (hz.state === 'cracking') {
          hz.timer -= dt;
          if (hz.timer <= 0) {
            hz.state = 'fallen'; hz.timer = 4.5;
            effects.push({ type: 'crumble', hz, onPlayer });
          }
        } else if (hz.state === 'fallen') {
          hz.timer -= dt;
          if (hz.timer <= 0) hz.state = 'idle';
        }
        break;
      case 'alarm':
        hz.timer -= dt;
        if (onPlayer && hz.timer <= 0) {
          hz.timer = 6;
          hz.state = 'ringing';
          effects.push({ type: 'alarm', hz });
        } else if (hz.timer < 5.2) hz.state = 'idle';
        break;
      default:
        break; // ice, mud, dark, gate: passive, read by movement and sight
    }
  }
  return effects;
}

// Tiles that block movement right now because of a hazard.
export function hazardBlocks(world, x, y) {
  const f = world.featureAt(x, y);
  if (!f || f.type !== 'hazard') return false;
  if (f.kind === 'gate') return hazardArmed(f, world.time);
  if (f.kind === 'crumble') return f.state === 'fallen';
  return false;
}

export function floorKindAt(world, x, y) {
  const f = world.featureAt(Math.floor(x), Math.floor(y));
  return f && f.type === 'hazard' ? f.kind : null;
}
