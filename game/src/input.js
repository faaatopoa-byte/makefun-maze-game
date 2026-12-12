// Keyboard and mouse: WASD/arrows to move, Shift dash, Q decoy, E or C to
// sneak/hide, click a corridor to walk there, 1-3 pick a perk, P pause,
// M mute, R restart. Input only reports intent; world.js decides the rest.
export function makeInput(canvas, view) {
  const keys = new Set();
  const state = {
    mx: 0, my: 0, dash: false, decoy: false, sneak: false,
    clickTile: null, clickPoint: null, pressed: new Set(),
  };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) state.pressed.add(k);
    keys.add(k);
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (view.w / rect.width);
    const y = (e.clientY - rect.top) * (view.h / rect.height);
    state.clickPoint = { x, y };
  });
  return {
    state,
    poll(tileAt) {
      state.mx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      state.my = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      state.dash = keys.has('shift') || keys.has(' ');
      state.sneak = keys.has('e') || keys.has('c');
      state.decoy = state.pressed.has('q');
      state.clickTile = state.clickPoint ? tileAt(state.clickPoint.x, state.clickPoint.y) : null;
      return state;
    },
    clearFrame() {
      state.pressed.clear();
      state.clickPoint = null;
      state.clickTile = null;
      state.decoy = false;
    },
  };
}
