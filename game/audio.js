// Layered cartoon arcade sound engine built with Web Audio (zero external audio files).
// Uses gentle master compression, a subtle warm room tail, stereo panning, and organic pitch variation.

let ac = null, master = null, dryBus = null, wetBus = null, muted = false;
let whiteNoiseBuf = null, pinkNoiseBuf = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const jitter = (amt = 0.04) => 1 + (Math.random() * 2 - 1) * amt;

/** Convert stage x (0..1600) to comfortable stereo pan (-0.55..0.55). */
export function panFromX(x, width = 1600) {
  if (typeof x !== 'number' || !Number.isFinite(x)) return 0;
  return clamp(((x / width) * 2 - 1) * 0.55, -0.55, 0.55);
}

function buildNoiseBuffers(a) {
  const len = Math.floor(a.sampleRate * 1.2);
  whiteNoiseBuf = a.createBuffer(1, len, a.sampleRate);
  pinkNoiseBuf = a.createBuffer(1, len, a.sampleRate);
  const w = whiteNoiseBuf.getChannelData(0);
  const p = pinkNoiseBuf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const r = Math.random() * 2 - 1;
    w[i] = r;
    // Paul Kellet's pink noise filter for warm snow puffs & wind sweeps
    b0 = 0.99886 * b0 + r * 0.0555179;
    b1 = 0.99332 * b1 + r * 0.0750759;
    b2 = 0.96900 * b2 + r * 0.1538520;
    b3 = 0.86650 * b3 + r * 0.3104856;
    b4 = 0.55000 * b4 + r * 0.5329522;
    b5 = -0.7616 * b5 - r * 0.0168980;
    p[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + r * 0.5362) * 0.11, -1, 1);
    b6 = r * 0.115926;
  }
}

function buildRoomImpulse(a, dur = 0.24) {
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const env = Math.pow(1 - u, 2.8);
      lp = lp * 0.65 + (Math.random() * 2 - 1) * 0.35;
      d[i] = lp * env;
    }
  }
  return ir;
}

function ctx() {
  if (!ac) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();

    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.72;

    // Gentle glue compressor prevents clipping when multiple effects fire together
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;

    // Warm low-shelf polish + gentle top-end smoothing so synths never sound harsh
    const warmth = ac.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.value = 180;
    warmth.gain.value = 2.5;

    const air = ac.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 9500;

    dryBus = ac.createGain();
    dryBus.gain.value = 1.0;

    wetBus = ac.createGain();
    wetBus.gain.value = 0.18;

    dryBus.connect(warmth);
    if (ac.createConvolver) {
      const conv = ac.createConvolver();
      conv.buffer = buildRoomImpulse(ac, 0.24);
      wetBus.connect(conv);
      conv.connect(warmth);
    } else {
      wetBus.connect(warmth);
    }

    warmth.connect(air);
    air.connect(comp);
    comp.connect(master);
    master.connect(ac.destination);

    buildNoiseBuffers(ac);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

export function setMuted(m) {
  muted = Boolean(m);
  if (master) master.gain.value = muted ? 0 : 0.72;
}

function routeOut(a, node, pan = 0, wet = 0.35) {
  let out = node;
  if (pan && a.createStereoPanner) {
    const p = a.createStereoPanner();
    p.pan.value = clamp(pan, -0.8, 0.8);
    out.connect(p);
    out = p;
  }
  out.connect(dryBus);
  if (wet > 0) {
    const wg = a.createGain();
    wg.gain.value = wet;
    out.connect(wg);
    wg.connect(wetBus);
  }
}

/** Smooth click-free pitched voice with optional pitch curve, filter, and vibrato. */
function voice({
  type = 'triangle', from, to = from, mid = null, midAt = 0.45,
  at = 0, dur = 0.18, vol = 0.3, attack = 0.005,
  lpf = 0, lpfTo = 0, q = 1, vibrato = 0, vibRate = 14,
  pan = 0, wet = 0.35, detune = 0,
}) {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime + Math.max(0, at);
  const d = Math.max(0.015, dur);
  const att = Math.min(attack, d * 0.4);
  const o = a.createOscillator();
  const g = a.createGain();

  o.type = type;
  if (detune) o.detune.value = detune;
  const f0 = Math.max(24, from);
  o.frequency.setValueAtTime(f0, t);
  if (mid !== null) {
    o.frequency.exponentialRampToValueAtTime(Math.max(24, mid), t + d * clamp(midAt, 0.05, 0.95));
  }
  if (to !== from || mid !== null) {
    o.frequency.exponentialRampToValueAtTime(Math.max(24, to), t + d);
  }

  if (vibrato) {
    const lfo = a.createOscillator();
    const lg = a.createGain();
    lfo.frequency.value = vibRate;
    lg.gain.value = vibrato;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + d + 0.03);
  }

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.001, vol), t + att);
  g.gain.exponentialRampToValueAtTime(0.0008, t + d);

  let tail = o;
  if (lpf > 0) {
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(40, lpf), t);
    if (lpfTo > 0) f.frequency.exponentialRampToValueAtTime(Math.max(40, lpfTo), t + d);
    tail.connect(f);
    tail = f;
  }

  tail.connect(g);
  routeOut(a, g, pan, wet);
  o.start(t);
  o.stop(t + d + 0.03);
}

/** Filtered noise burst using cached buffers (white for crisp snaps, pink for snow/wind). */
function noise({
  at = 0, dur = 0.08, vol = 0.25, from = 2000, to = 600,
  filter = 'bandpass', q = 1.4, pink = false, attack = 0.004,
  pan = 0, wet = 0.25,
}) {
  const a = ctx();
  if (!a) return;
  const buf = pink ? pinkNoiseBuf : whiteNoiseBuf;
  if (!buf) return;
  const t = a.currentTime + Math.max(0, at);
  const d = Math.max(0.015, dur);
  const att = Math.min(attack, d * 0.45);

  const src = a.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const f = a.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(Math.max(40, from), t);
  if (to !== from) f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + d);

  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.001, vol), t + att);
  g.gain.exponentialRampToValueAtTime(0.0008, t + d);

  src.connect(f).connect(g);
  routeOut(a, g, pan, wet);
  const offset = Math.random() * Math.max(0.01, buf.duration - 0.1);
  src.start(t, offset);
  src.stop(t + d + 0.03);
}

/** Warm marimba / glockenspiel bell strike (fundamental + gentle harmonic overtone). */
function bell(freq, { at = 0, dur = 0.32, vol = 0.24, pan = 0, bright = 1, wet = 0.55 } = {}) {
  voice({ type: 'sine', from: freq, at, dur, vol, attack: 0.004, pan, wet });
  voice({ type: 'triangle', from: freq * 2, at, dur: dur * 0.55, vol: vol * 0.34 * bright, attack: 0.003, pan, wet });
  if (bright > 0.7) {
    voice({ type: 'sine', from: freq * 3, at, dur: dur * 0.28, vol: vol * 0.12 * bright, attack: 0.002, pan, wet });
  }
}

/** Warm muted brass/marimba horn tone for arcade fanfares. */
function brass(freq, { at = 0, dur = 0.26, vol = 0.18, pan = 0, wet = 0.45 } = {}) {
  voice({ type: 'sawtooth', from: freq, at, dur, vol: vol * 0.55, attack: 0.014, lpf: freq * 4.5, lpfTo: freq * 2.1, q: 1.2, pan, wet, detune: -5 });
  voice({ type: 'triangle', from: freq, at, dur, vol: vol * 0.75, attack: 0.01, pan, wet, detune: 5 });
}

/** Subtle critter voice accent layered onto a comic bonk. */
function critterAccent(kind, pan) {
  if (kind === 'gull') {
    // Quick comic seagull squawk-peep
    voice({ type: 'triangle', from: 980, mid: 1380, to: 620, midAt: 0.35, at: 0.03, dur: 0.16, vol: 0.16, vibrato: 35, vibRate: 24, pan, wet: 0.4 });
  } else if (kind === 'seal') {
    // Goofy rubbery seal bark-honk
    voice({ type: 'sawtooth', from: 260, mid: 340, to: 175, midAt: 0.35, at: 0.02, dur: 0.19, vol: 0.16, lpf: 950, lpfTo: 420, q: 2.5, pan, wet: 0.35 });
  } else if (kind === 'fox') {
    // Snappy cartoon fox yip!
    voice({ type: 'triangle', from: 680, to: 1240, at: 0.025, dur: 0.11, vol: 0.17, pan, wet: 0.35 });
    voice({ type: 'sine', from: 1180, to: 760, at: 0.11, dur: 0.08, vol: 0.11, pan, wet: 0.35 });
  } else if (kind === 'puffin') {
    // Tiny zippy double-chirp
    voice({ type: 'sine', from: 1100, to: 1650, at: 0.02, dur: 0.07, vol: 0.16, pan, wet: 0.45 });
    voice({ type: 'sine', from: 1320, to: 1850, at: 0.08, dur: 0.08, vol: 0.14, pan, wet: 0.45 });
  }
}

export const SOUNDS = {
  /** Punchy slapstick cartoon bonk with hollow wood knock, comic bounce, critter chirp & combo sparkle. */
  bonk: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    if (opts.kind === 'pelican') {
      SOUNDS.bossDown({ ...opts, pan });
      return;
    }
    const comboBoost = 1 + Math.min(5, Math.max(0, (opts.combo ?? 1) - 1)) * 0.055;
    const p = jitter(0.045) * comboBoost;
    // Tactile foam slap transient
    noise({ dur: 0.045, vol: 0.34, from: 2400, to: 900, q: 1.1, pan, wet: 0.2 });
    // Hollow coconut / woodblock cartoon bonk with playful upward rebound
    voice({ type: 'sine', from: 540 * p, mid: 165 * p, to: 235 * p, midAt: 0.65, dur: 0.16, vol: 0.46, pan, wet: 0.35 });
    voice({ type: 'triangle', from: 820 * p, to: 240 * p, dur: 0.09, vol: 0.22, pan, wet: 0.3 });
    // Cheerful cartoon star twinkle
    bell(880 * p, { at: 0.035, dur: 0.22, vol: 0.14, pan, bright: 1.1 });
    bell(1318 * p, { at: 0.075, dur: 0.24, vol: 0.11, pan, bright: 1.2 });
    if (opts.kind) critterAccent(opts.kind, pan);
  },

  /** Big comical boss takedown for King Pelican! */
  bossDown: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    // Fat bass punch + crisp crunch
    voice({ type: 'sine', from: 190, to: 52, dur: 0.28, vol: 0.55, pan, wet: 0.3 });
    noise({ dur: 0.11, vol: 0.36, from: 2200, to: 450, pink: true, pan, wet: 0.35 });
    // Comical spinning slide-down whistle
    voice({ type: 'triangle', from: 1120, to: 320, at: 0.05, dur: 0.44, vol: 0.22, vibrato: 26, vibRate: 18, pan, wet: 0.5 });
    // Triumphant mini fanfare chord
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      brass(f, { at: 0.16 + i * 0.075, dur: 0.36, vol: 0.18, pan: pan * 0.4 });
      bell(f * 2, { at: 0.2 + i * 0.075, dur: 0.32, vol: 0.11, pan: pan * 0.4 });
    });
  },

  /** Rubbery multi-harmonic cartoon spring boing (King Pelican flinch / comic surprise). */
  boing: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const p = jitter(0.04);
    // Low bouncy thump
    voice({ type: 'sine', from: 135 * p, to: 68 * p, dur: 0.14, vol: 0.34, pan, wet: 0.25 });
    // Elastic jaw-harp cartoon spring wobble
    voice({ type: 'triangle', from: 155 * p, mid: 470 * p, to: 360 * p, midAt: 0.6, dur: 0.48, vol: 0.36, vibrato: 44, vibRate: 17, pan, wet: 0.45 });
    voice({ type: 'sine', from: 310 * p, mid: 940 * p, to: 720 * p, midAt: 0.6, dur: 0.38, vol: 0.16, vibrato: 65, vibRate: 17, pan, wet: 0.5 });
  },

  /** Joyful rescued-fish arc whistle + bubbly splash landing back in Penpen's bucket! */
  slide: (opts = {}) => {
    const pan = opts.pan ?? 0;
    // Breathy upward cartoon slide whistle
    voice({ type: 'triangle', from: 430, to: 1340, dur: 0.34, vol: 0.24, attack: 0.015, pan, wet: 0.5 });
    voice({ type: 'sine', from: 860, to: 2680, dur: 0.32, vol: 0.08, attack: 0.015, pan, wet: 0.55 });
    // Cute water-bubble pop + sparkling saved chime
    voice({ type: 'sine', from: 340, to: 880, at: 0.31, dur: 0.08, vol: 0.26, pan, wet: 0.4 });
    [784, 987.77, 1174.66, 1567.98].forEach((f, i) => {
      bell(f, { at: 0.33 + i * 0.048, dur: 0.26, vol: 0.15, pan: pan + (i - 1.5) * 0.08 });
    });
  },

  /** Soft pillowy foam-dart snow puff when a shot misses. */
  plop: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const p = jitter(0.08);
    // Soft muffled foam thud
    voice({ type: 'sine', from: 215 * p, to: 76 * p, dur: 0.075, vol: 0.24, attack: 0.003, pan, wet: 0.15 });
    // Gentle powdery snow puff
    noise({ dur: 0.095, vol: 0.17, from: 1100 * p, to: 320, filter: 'lowpass', q: 0.8, pink: true, pan, wet: 0.2 });
  },

  /** Breezy winter wind swirl + delicate sleigh-bell shimmer for stage transitions. */
  whoosh: () => {
    noise({ dur: 0.56, vol: 0.26, from: 260, to: 1850, filter: 'bandpass', q: 1.8, pink: true, attack: 0.12, pan: -0.3, wet: 0.55 });
    noise({ at: 0.14, dur: 0.48, vol: 0.20, from: 1650, to: 380, filter: 'bandpass', q: 1.6, pink: true, attack: 0.08, pan: 0.3, wet: 0.55 });
    // Frosty sleigh-bell sparkle
    [1318.5, 1567.98, 2093.0].forEach((f, i) => {
      bell(f, { at: 0.09 + i * 0.065, dur: 0.32, vol: 0.08, pan: -0.25 + i * 0.25, bright: 1.3 });
    });
  },

  /** Celebratory warm arcade victory fanfare! */
  cheer: () => {
    const notes = [
      { f: 523.25, at: 0.00, dur: 0.20 },
      { f: 659.25, at: 0.10, dur: 0.20 },
      { f: 783.99, at: 0.20, dur: 0.22 },
      { f: 1046.5, at: 0.31, dur: 0.55 },
    ];
    notes.forEach((n, i) => {
      brass(n.f, { at: n.at, dur: n.dur, vol: 0.17, pan: -0.2 + i * 0.13 });
      bell(n.f * 2, { at: n.at + 0.01, dur: n.dur * 1.15, vol: 0.12, pan: 0.2 - i * 0.13 });
    });
    // Warm final harmony chord
    brass(523.25, { at: 0.31, dur: 0.52, vol: 0.13, pan: -0.2 });
    brass(659.25, { at: 0.31, dur: 0.52, vol: 0.12, pan: 0.2 });
    voice({ type: 'triangle', from: 261.63, at: 0.31, dur: 0.56, vol: 0.2, pan: 0, wet: 0.4 });
  },

  /** Magazine empty: tactile Nerf dry-click + cute Penpen duck-swoop. */
  empty: () => {
    // Plastic blaster empty trigger click-clack
    noise({ dur: 0.025, vol: 0.32, from: 3200, to: 1800, q: 2.2, wet: 0.15 });
    voice({ type: 'triangle', from: 240, to: 120, dur: 0.05, vol: 0.2, wet: 0.1 });
    noise({ at: 0.095, dur: 0.025, vol: 0.28, from: 2800, to: 1400, q: 2.2, wet: 0.15 });
    // Cute duck-down swoop
    voice({ type: 'sine', from: 460, to: 185, at: 0.13, dur: 0.22, vol: 0.22, wet: 0.35 });
  },

  /** Magazine reload: tactile Nerf mag clack, slide-rack, and bright "ready!" pop-up chime. */
  reload: () => {
    // Magazine seat chunk
    noise({ dur: 0.035, vol: 0.34, from: 1800, to: 650, q: 1.8, wet: 0.2 });
    voice({ type: 'sine', from: 180, to: 95, dur: 0.06, vol: 0.28, wet: 0.15 });
    // Slide-prime chk-chk
    noise({ at: 0.095, dur: 0.03, vol: 0.32, from: 3800, to: 2200, q: 2.4, wet: 0.2 });
    noise({ at: 0.165, dur: 0.035, vol: 0.36, from: 4400, to: 2600, q: 2.2, wet: 0.2 });
    // Bright Penpen pop-up ready chime
    bell(587.33, { at: 0.19, dur: 0.2, vol: 0.18 });
    bell(880.0, { at: 0.25, dur: 0.28, vol: 0.2 });
  },

  /** Carnival bullseye bell (ring 0 = glittering JACKPOT bullseye, 1 = middle, 2 = outer). */
  ring: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const r = opts.ring ?? 0;
    const p = jitter(0.02);
    // Crisp dart impact tap
    noise({ dur: 0.025, vol: 0.2, from: 2600, to: 1200, pan, wet: 0.15 });
    if (r === 0) {
      // BULLSEYE! Sparkling arcade jackpot chime
      bell(1046.5 * p, { at: 0.0, dur: 0.55, vol: 0.28, pan, bright: 1.3 });
      bell(1318.5 * p, { at: 0.055, dur: 0.55, vol: 0.24, pan: pan + 0.1, bright: 1.3 });
      bell(1567.98 * p, { at: 0.11, dur: 0.62, vol: 0.24, pan: pan - 0.1, bright: 1.3 });
      bell(2093.0 * p, { at: 0.165, dur: 0.65, vol: 0.20, pan, bright: 1.4 });
    } else if (r === 1) {
      // Middle ring: bright double carnival ding
      bell(880 * p, { at: 0.0, dur: 0.38, vol: 0.24, pan, bright: 1.1 });
      bell(1174.66 * p, { at: 0.06, dur: 0.4, vol: 0.18, pan, bright: 1.1 });
    } else {
      // Outer ring: clean warm single bell ping
      bell(698.46 * p, { at: 0.0, dur: 0.32, vol: 0.22, pan, bright: 0.95 });
    }
  },

  /** Wooden/cardboard carnival cutout clack-thwack + flip spring! */
  cutout: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const p = jitter(0.05);
    // Crisp wooden clack
    noise({ dur: 0.04, vol: 0.36, from: 2600, to: 950, q: 1.6, pan, wet: 0.25 });
    voice({ type: 'triangle', from: 430 * p, to: 185 * p, dur: 0.09, vol: 0.34, pan, wet: 0.25 });
    voice({ type: 'sine', from: 710 * p, to: 320 * p, dur: 0.07, vol: 0.2, pan, wet: 0.25 });
    // Quick carnival bell pop
    bell(987.77 * p, { at: 0.04, dur: 0.22, vol: 0.15, pan });
  },

  /** Cheeky cartoon muted-trombone "wah-waah" + wooden bucket rattle when a fish is stolen. */
  stolen: () => {
    // Quick wooden bucket jostle rattle
    noise({ dur: 0.06, vol: 0.22, from: 900, to: 380, q: 1.8, pink: true, wet: 0.25 });
    // Comical muted-brass "wah-waah" slide
    voice({ type: 'sawtooth', from: 370, to: 311, at: 0.02, dur: 0.23, vol: 0.16, attack: 0.018, lpf: 920, lpfTo: 480, q: 3.0, vibrato: 7, vibRate: 7, wet: 0.4 });
    voice({ type: 'sawtooth', from: 311, to: 233, at: 0.27, dur: 0.36, vol: 0.18, attack: 0.018, lpf: 820, lpfTo: 340, q: 3.2, vibrato: 11, vibRate: 6.5, wet: 0.45 });
  },

  /** Cheerful marimba + bell intro opener. */
  introFanfare: () => {
    const seq = [523.25, 659.25, 783.99, 659.25, 880.0, 1046.5];
    seq.forEach((f, i) => {
      bell(f, { at: i * 0.11, dur: 0.32, vol: 0.22, pan: -0.25 + i * 0.1 });
      if (i % 2 === 0) voice({ type: 'triangle', from: f * 0.5, at: i * 0.11, dur: 0.25, vol: 0.14, wet: 0.35 });
    });
  },

  /** Heroic arcade title slam stinger for Act 4. */
  introTitle: () => {
    voice({ type: 'sine', from: 160, to: 48, dur: 0.28, vol: 0.44, wet: 0.3 });
    noise({ dur: 0.1, vol: 0.24, from: 1800, to: 400, pink: true, wet: 0.35 });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      brass(f, { at: 0.04 + i * 0.055, dur: 0.72, vol: 0.17, pan: -0.24 + i * 0.16 });
      bell(f * 2, { at: 0.06 + i * 0.055, dur: 0.65, vol: 0.12, pan: 0.24 - i * 0.16 });
    });
    voice({ type: 'triangle', from: 130.81, at: 0.05, dur: 0.85, vol: 0.22, wet: 0.4 });
  },

  /** Soft wooden-button arcade UI tick when moving menu selection. */
  uiMove: () => {
    voice({ type: 'triangle', from: 560 * jitter(0.03), to: 680, dur: 0.045, vol: 0.14, attack: 0.003, wet: 0.2 });
  },

  /** Warm tactile arcade pop when confirming a menu button. */
  uiSelect: () => {
    bell(659.25, { at: 0, dur: 0.13, vol: 0.16, bright: 0.9 });
    bell(987.77, { at: 0.045, dur: 0.18, vol: 0.18, bright: 1.0 });
  },

  /** Gentle soft reverse-pop when pausing or returning to menu. */
  uiBack: () => {
    voice({ type: 'triangle', from: 580, to: 360, dur: 0.11, vol: 0.16, attack: 0.004, wet: 0.25 });
  },

  /** Crisp countdown tick for the final 5 seconds of timed Practice mode. */
  tick: (opts = {}) => {
    const urgent = opts.last ? 1.25 : 1;
    bell(880 * urgent, { dur: 0.11, vol: 0.14, bright: 1.1, wet: 0.25 });
    noise({ dur: 0.018, vol: 0.1, from: 3200, to: 2000, wet: 0.1 });
  },

  /** Dazzling jackpot chime + warm brass chord for shooting Chilly's falling hat! */
  hatBonus: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    // Crisp celebratory pop
    noise({ dur: 0.04, vol: 0.26, from: 2600, to: 1100, pan, wet: 0.2 });
    voice({ type: 'sine', from: 420, to: 980, dur: 0.12, vol: 0.28, pan, wet: 0.35 });
    // Sparkling upward glockenspiel jackpot arpeggio
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => {
      bell(f, { at: i * 0.045, dur: 0.45, vol: 0.18, pan: clamp(pan + (i - 3) * 0.09, -0.6, 0.6), bright: 1.35 });
    });
    // Warm celebratory brass chord swell
    [523.25, 659.25, 783.99].forEach((f, i) => {
      brass(f, { at: 0.14, dur: 0.55, vol: 0.15, pan: (i - 1) * 0.22 });
    });
  },
};

export function play(name, opts) {
  if (!muted) SOUNDS[name]?.(opts);
}
