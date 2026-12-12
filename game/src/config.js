// Fogmap Labyrinth: every table the game is tuned from. Five stages, each a
// different maze with its own palette, warden crew, hazard mix and clock.
export const VIEW = { w: 1280, h: 720, mazeX: 16, mazeY: 76, mazeW: 888, mazeH: 628, panelX: 920 };

export const STAGES = [
  { name: 'Moss Crypt', sub: 'Learn the lantern. Find the brass key.', w: 21, h: 15, time: 150,
    wardens: ['patroller', 'patroller'], hazards: { spikes: 4, mud: 4, crumble: 3 },
    coins: 16, gems: 2, hides: 4, braid: 6,
    pal: { wall: '#2e5d43', wallTop: '#4c8a63', floorA: '#1d2b26', floorB: '#24352e', fog: '#0b1411', accent: '#ffd166', glow: '#ffe9a8' } },
  { name: 'Ember Halls', sub: 'Flame vents breathe. A fake exit glitters.', w: 23, h: 17, time: 165,
    wardens: ['patroller', 'hunter', 'sentry'], hazards: { spikes: 5, flame: 5, darts: 3, mud: 3 },
    coins: 18, gems: 3, hides: 5, braid: 8, fakeExit: 1, alarm: 1,
    pal: { wall: '#6e3426', wallTop: '#a85a38', floorA: '#2b1d18', floorB: '#38241c', fog: '#150d0a', accent: '#ffb347', glow: '#ffd9a0' } },
  { name: 'Frost Vault', sub: 'Ice slides you into trouble. Gates keep time.', w: 25, h: 17, time: 180,
    wardens: ['hunter', 'patroller', 'wraith', 'sentry'], hazards: { ice: 8, spikes: 5, gate: 3, crumble: 5, darts: 3 },
    coins: 20, gems: 4, hides: 6, braid: 10, fakeExit: 1, alarm: 1, teleport: 1,
    pal: { wall: '#2c4a6e', wallTop: '#5b84b3', floorA: '#16222e', floorB: '#1d2d3d', fog: '#0a1119', accent: '#8fe3ff', glow: '#d8f6ff' } },
  { name: 'Violet Deep', sub: 'Darkness eats the lantern. Bells call the hunt.', w: 27, h: 19, time: 195,
    wardens: ['wraith', 'hunter', 'hunter', 'sentry', 'patroller'],
    hazards: { dark: 7, flame: 5, gate: 3, alarm: 2, spikes: 6, crumble: 5 },
    coins: 22, gems: 5, hides: 7, braid: 12, fakeExit: 2, teleport: 1,
    pal: { wall: '#4a2c6e', wallTop: '#7d54b3', floorA: '#211631', floorB: '#2b1e40', fog: '#100a1a', accent: '#e0aaff', glow: '#f3d8ff' } },
  { name: 'The Keeper\u2019s Heart', sub: 'The Keeper corners you. Every trap is awake.', w: 29, h: 19, time: 220,
    wardens: ['keeper', 'hunter', 'wraith', 'sentry', 'hunter'],
    hazards: { spikes: 7, flame: 6, ice: 6, gate: 4, darts: 4, crumble: 6, dark: 5, mud: 4 },
    coins: 26, gems: 7, hides: 8, braid: 14, fakeExit: 2, alarm: 2, teleport: 1,
    pal: { wall: '#6e5a26', wallTop: '#b3963f', floorA: '#2b2517', floorB: '#38301d', fog: '#161208', accent: '#ffe066', glow: '#fff3b0' } },
];

// Warden kinds: speed in tiles/sec, sight in tiles, and the job each one does.
export const WARDENS = {
  patroller: { label: 'PATROLLER', speed: 2.15, sight: 4.6, color: '#ff8fa3', hat: '#c9184a', job: 'walks a beat, chases on sight' },
  hunter:    { label: 'HUNTER',    speed: 2.75, sight: 5.6, color: '#ff6b35', hat: '#9d0208', job: 'fast, cuts corners to intercept' },
  sentry:    { label: 'SENTRY',    speed: 2.35, sight: 5.0, color: '#ffd166', hat: '#7f4f24', job: 'guards the key, then the door' },
  wraith:    { label: 'WRAITH',    speed: 2.55, sight: 6.4, color: '#c77dff', hat: '#3c096c', job: 'sees far in the dark, hates lantern light' },
  keeper:    { label: 'KEEPER',    speed: 2.95, sight: 6.8, color: '#ffe066', hat: '#5c3d00', job: 'boss: corners, summons, never gives up' },
};

// The nine hazards. Each one is drawn, labelled in the legend, and bites.
export const HAZARDS = {
  spikes:  { label: 'Spike trap',    icon: '▲', color: '#e63946', text: 'rises on a beat: cross between beats' },
  flame:   { label: 'Flame vent',    icon: '♨', color: '#ff8500', text: 'breathes fire in pulses' },
  darts:   { label: 'Dart trap',     icon: '➶', color: '#ffb703', text: 'fires down its corridor' },
  crumble: { label: 'Crumbling floor', icon: '▦', color: '#bc6c25', text: 'falls away, then slowly reforms' },
  gate:    { label: 'Timed gate',    icon: '▥', color: '#8ecae6', text: 'opens and shuts on its own clock' },
  ice:     { label: 'Ice floor',     icon: '❄', color: '#caf0f8', text: 'you slide; steering barely works' },
  mud:     { label: 'Mud pit',       icon: '≈', color: '#a98467', text: 'slow, loud, and it leaves a trail' },
  dark:    { label: 'Darkness',      icon: '●', color: '#9d4edd', text: 'shrinks your lantern to a candle' },
  alarm:   { label: 'Alarm bell',    icon: '♪', color: '#ffea00', text: 'step near it and every warden knows' },
};

export const PERKS = [
  { id: 'boots',   icon: '»', name: 'Swift Boots',   text: '+12% move speed, every stack', max: 4 },
  { id: 'lantern', icon: '✦', name: 'Bright Lantern', text: '+1 tile of light and map reveal', max: 3 },
  { id: 'shield',  icon: '⛨', name: 'Aegis Charm',   text: 'a shield that eats one hit, refills each stage', max: 2 },
  { id: 'magnet',  icon: '◎', name: 'Coin Magnet',   text: 'coins and gems drift to you from afar', max: 3 },
  { id: 'dash',    icon: '➤', name: 'Long Dash',     text: 'dash farther, recharge faster (Shift)', max: 3 },
  { id: 'heart',   icon: '♥', name: 'Extra Heart',   text: '+1 max heart, and heal 1 now', max: 3 },
  { id: 'sense',   icon: '⌖', name: 'Exit Sense',    text: 'an arrow always points to the true exit', max: 1 },
  { id: 'traps',   icon: '⚠', name: 'Trap Sense',    text: 'hazards glow and tick before they bite', max: 1 },
  { id: 'decoy',   icon: '♟', name: 'Twin Lanterns', text: '+1 decoy lantern per stage (Q)', max: 3 },
  { id: 'greed',   icon: '$', name: 'Gilded Steps',  text: '+50% score from coins, gems, escapes', max: 3 },
];

export const RULES_TEXT = [
  'Find the brass key, open the brass door, reach the glowing exit.',
  'Wardens patrol, chase, search your last trail, and corner the exit.',
  'Hide in fern alcoves (E) or drop a decoy lantern (Q) to break a chase.',
  'Click a corridor to walk there. Shift dashes. Wrong turns cost clock.',
];
