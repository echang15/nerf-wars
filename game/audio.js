// Cartoon sound effects, made on the spot with Web Audio: no recordings.
let ac = null, master = null, muted = false;

function ctx() {
  if (!ac) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }

function tone({ type = 'sine', from, to = from, at = 0, dur, vol = 0.4, vibrato = 0 }) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  if (vibrato) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = 12; lg.gain.value = vibrato; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); }
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}

function noise({ at = 0, dur, vol = 0.3, from = 2000, to = 400 }) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + at, buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t);
}

export const SOUNDS = {
  bonk: () => { tone({ from: 700, to: 140, dur: 0.18, vol: 0.5 }); noise({ dur: 0.05, vol: 0.4, from: 3000, to: 1000 }); },
  boing: () => tone({ type: 'triangle', from: 180, to: 520, dur: 0.45, vibrato: 40 }),
  slide: () => tone({ type: 'triangle', from: 380, to: 1300, dur: 0.5, vol: 0.3 }),
  plop: () => tone({ from: 900, to: 260, dur: 0.09, vol: 0.3 }),
  whoosh: () => noise({ dur: 0.6, vol: 0.25, from: 400, to: 3000 }),
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'square', from: f, at: i * 0.11, dur: 0.18, vol: 0.15 })),
  empty: () => [0, 0.12].forEach((at) => tone({ type: 'square', from: 130, at, dur: 0.08, vol: 0.2 })),
  reload: () => { noise({ dur: 0.04, vol: 0.4, from: 4000, to: 3000 }); noise({ at: 0.12, dur: 0.04, vol: 0.4, from: 4000, to: 3000 }); tone({ type: 'triangle', from: 300, to: 700, at: 0.15, dur: 0.2, vol: 0.2 }); },
  ring: () => { tone({ from: 1200, dur: 0.6, vol: 0.25 }); tone({ from: 1800, dur: 0.4, vol: 0.12 }); },
  stolen: () => [0, 0.25].forEach((at, i) => tone({ type: 'sawtooth', from: 330 - i * 40, to: 250 - i * 40, at, dur: 0.24, vol: 0.12, vibrato: 8 })),
  introFanfare: () => [523, 659, 784, 659, 880, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, at: i * 0.12, dur: 0.2, vol: 0.22 })),
  introTitle: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, at: i * 0.06, dur: 0.55, vol: 0.22 }));
    [262, 523].forEach((f) => tone({ type: 'square', from: f, at: 0.22, dur: 0.45, vol: 0.1 }));
  },
};

export function play(name) { if (!muted) SOUNDS[name]?.(); }
