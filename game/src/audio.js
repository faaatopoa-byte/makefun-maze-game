// Synthesized sound: no audio files, everything is WebAudio oscillators and
// filtered noise made in code — coins, keys, alarms, a chase heartbeat, and
// a low lantern-room drone under it all.
export function makeAudio() {
  let ctx = null, master = null, muted = false, drone = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      drone = ctx.createOscillator();
      const droneGain = ctx.createGain();
      drone.type = 'sine'; drone.frequency.value = 73.4;
      droneGain.gain.value = 0.035;
      drone.connect(droneGain).connect(master);
      drone.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function noise(dur, vol = 0.12, freq = 900) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(master);
    src.start(t);
  }
  const sounds = {
    coin: () => { tone(1318, 0.09, 'square', 0.07); tone(1760, 0.14, 'square', 0.07, null, 0.06); },
    gem: () => [1046, 1318, 1568].forEach((f, i) => tone(f, 0.16, 'triangle', 0.12, null, i * 0.07)),
    key: () => { tone(880, 0.12, 'triangle', 0.16); tone(1174, 0.2, 'triangle', 0.16, null, 0.1); noise(0.08, 0.05, 3200); },
    door: () => { tone(196, 0.4, 'sawtooth', 0.08, 98); noise(0.35, 0.1, 300); tone(659, 0.25, 'triangle', 0.12, null, 0.3); },
    chest: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, null, i * 0.09)),
    hurt: () => { tone(220, 0.25, 'sawtooth', 0.16, 110); noise(0.15, 0.12, 500); },
    shield: () => tone(1568, 0.3, 'sine', 0.16, 784),
    spotted: () => { tone(1046, 0.14, 'square', 0.1); tone(1046, 0.14, 'square', 0.1, null, 0.16); },
    lost: () => tone(587, 0.25, 'triangle', 0.1, 440),
    cornering: () => tone(392, 0.3, 'triangle', 0.12, 330),
    alarm: () => [0, 0.18, 0.36].forEach((d) => tone(1568, 0.16, 'square', 0.09, null, d)),
    fakeExit: () => { tone(784, 0.2, 'square', 0.1, 392); noise(0.2, 0.1, 700); },
    teleport: () => tone(440, 0.35, 'sine', 0.14, 1760),
    dash: () => noise(0.16, 0.08, 1600),
    decoy: () => tone(988, 0.18, 'triangle', 0.1, 1318),
    dart: () => noise(0.09, 0.06, 2600),
    escape: () => [659, 880].forEach((f, i) => tone(f, 0.14, 'triangle', 0.11, null, i * 0.08)),
    stageClear: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, null, i * 0.11)),
    walk: () => noise(0.04, 0.025, 500),
  };
  return {
    play(name) { if (sounds[name]) sounds[name](); },
    heartbeat() { tone(65, 0.12, 'sine', 0.22); tone(58, 0.1, 'sine', 0.16, null, 0.16); },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    unlock: ensure,
  };
}
