// Fogmap Labyrinth — boot, loop, and screen flow. The simulation lives in
// world.js, the drawing in render.js + hud.js; this file only wires input,
// sound and time together, and poses the deterministic screenshot scenes.
import { VIEW } from './config.js';
import { newRun, stepWorld, choosePerk } from './world.js';
import { drawWorld, tileAtPoint } from './render.js';
import { drawHud, drawScreens, PERK_CARD } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

let run = newRun(seed);
const audio = makeAudio();
const input = makeInput(canvas, VIEW);
if (shot) setupShot(run, shot);

let last = performance.now();
let heartbeatT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = shot ? 2.35 : now / 1000;
  const state = input.poll((x, y) => tileAtPoint(run.world, x, y));
  const pressed = state.pressed;

  if (!shot) {
    if (pressed.has('m')) audio.toggleMute();
    if (run.screen === 'title') {
      if (pressed.has('enter') || state.clickPoint) { audio.unlock(); run.screen = 'play'; }
    } else if (run.screen === 'play') {
      if (pressed.has('p') || pressed.has('escape')) run.screen = 'pause';
      else if (pressed.has('r')) restart();
      else {
        const events = stepWorld(run.world, state, dt);
        for (const ev of events) audio.play(ev);
        if (run.world.anyChase) {
          heartbeatT -= dt;
          if (heartbeatT <= 0) { heartbeatT = 0.72; audio.heartbeat(); }
        }
      }
    } else if (run.screen === 'pause') {
      if (pressed.has('p') || pressed.has('escape')) run.screen = 'play';
      if (pressed.has('r')) restart();
    } else if (run.screen === 'perk') {
      let pick = -1;
      if (pressed.has('1')) pick = 0;
      if (pressed.has('2')) pick = 1;
      if (pressed.has('3')) pick = 2;
      if (state.clickPoint) {
        for (let i = 0; i < 3; i++) {
          const x = PERK_CARD.x + i * (PERK_CARD.w + PERK_CARD.gap);
          if (state.clickPoint.x >= x && state.clickPoint.x <= x + PERK_CARD.w &&
              state.clickPoint.y >= PERK_CARD.y && state.clickPoint.y <= PERK_CARD.y + PERK_CARD.h) pick = i;
        }
      }
      if (pick >= 0 && choosePerk(run, pick)) audio.play('stageClear');
    } else if (run.screen === 'victory' || run.screen === 'over') {
      if (pressed.has('r') || pressed.has('enter') || state.clickPoint) restart();
    }
  }
  input.clearFrame();

  drawWorld(ctx, run.world, time);
  drawHud(ctx, run, time);
  drawScreens(ctx, run, time);
}

function restart() {
  const fresh = newRun(Math.floor(Math.random() * 1e9));
  fresh.screen = 'play';
  run = fresh;
}

requestAnimationFrame(frame);
