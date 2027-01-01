// Studio-grade procedural cartoon arcade sound engine (Web Audio API, zero external files).
// Features soft tube saturation, master compression, subtle room reverb, modal wood/metal resonators,
// FM cartoon springs/bells, formant critter & trombone voices, stereo panning, and musical combo chimes.

let ac = null, master = null, dryBus = null, wetBus = null, muted = false;
let whiteNoiseBuf = null, pinkNoiseBuf = null, clickBuf = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const jitter = (amt = 0.04) => 1 + (Math.random() * 2 - 1) * amt;
const COMBO_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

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
    b0 = 0.99886 * b0 + r * 0.0555179;
    b1 = 0.99332 * b1 + r * 0.0750759;
    b2 = 0.96900 * b2 + r * 0.1538520;
    b3 = 0.86650 * b3 + r * 0.3104856;
    b4 = 0.55000 * b4 + r * 0.5329522;
    b5 = -0.7616 * b5 - r * 0.0168980;
    p[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + r * 0.5362) * 0.11, -1, 1);
    b6 = r * 0.115926;
  }
  // Sharp 6ms transient impulse buffer for modal woodblock & metal bell strikes
  const cLen = Math.max(16, Math.floor(a.sampleRate * 0.008));
  clickBuf = a.createBuffer(1, cLen, a.sampleRate);
  const c = clickBuf.getChannelData(0);
  for (let i = 0; i < cLen; i++) {
    c[i] = (Math.random() * 2 - 1) * Math.exp((-i / cLen) * 5.5);
  }
}

function buildRoomImpulse(a, dur = 0.22) {
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 3.0);
      lp = lp * 0.62 + (Math.random() * 2 - 1) * 0.38;
      d[i] = lp * env;
    }
  }
  return ir;
}

function buildWarmCurve(drive = 1.6) {
  const n = 512, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

function ctx() {
  if (!ac) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();

    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.88;

    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 16;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.002;
    comp.release.value = 0.14;

    const warmth = ac.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.value = 190;
    warmth.gain.value = 3.0;

    const air = ac.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 10500;

    dryBus = ac.createGain();
    dryBus.gain.value = 1.0;

    wetBus = ac.createGain();
    wetBus.gain.value = 0.16;

    dryBus.connect(warmth);
    if (ac.createConvolver) {
      const conv = ac.createConvolver();
      conv.buffer = buildRoomImpulse(ac, 0.22);
      wetBus.connect(conv);
      conv.connect(warmth);
    } else {
      wetBus.connect(warmth);
    }

    let chain = warmth;
    chain.connect(air);
    chain = air;
    if (ac.createWaveShaper) {
      const sat = ac.createWaveShaper();
      sat.curve = buildWarmCurve(1.45);
      sat.oversample = '2x';
      chain.connect(sat);
      chain = sat;
    }
    chain.connect(comp);
    comp.connect(master);
    master.connect(ac.destination);

    buildNoiseBuffers(ac);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

export function setMuted(m) {
  muted = Boolean(m);
  if (master) master.gain.value = muted ? 0 : 0.88;
}

function routeOut(a, node, pan = 0, wet = 0.3) {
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

/** Smooth click-free pitched voice with optional pitch curve, lowpass sweep, and vibrato. */
function voice({
  type = 'triangle', from, to = from, mid = null, midAt = 0.45,
  at = 0, dur = 0.18, vol = 0.32, attack = 0.004,
  lpf = 0, lpfTo = 0, q = 1, vibrato = 0, vibRate = 14,
  pan = 0, wet = 0.3, detune = 0,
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
  if (mid !== null) o.frequency.exponentialRampToValueAtTime(Math.max(24, mid), t + d * clamp(midAt, 0.05, 0.95));
  if (to !== from || mid !== null) o.frequency.exponentialRampToValueAtTime(Math.max(24, to), t + d);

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

/** True FM-modulated voice for elastic cartoon springs, squeaks, and metallic bells. */
function fmVoice({
  carrier, to = carrier, mid = null, midAt = 0.55,
  modFreq, modDepth = 120, modDecay = true,
  at = 0, dur = 0.35, vol = 0.32, attack = 0.004, pan = 0, wet = 0.35,
}) {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime + Math.max(0, at);
  const d = Math.max(0.02, dur);
  const c = a.createOscillator();
  const m = a.createOscillator();
  const mg = a.createGain();
  const g = a.createGain();

  c.type = 'sine';
  m.type = 'sine';
  c.frequency.setValueAtTime(Math.max(24, carrier), t);
  if (mid !== null) c.frequency.exponentialRampToValueAtTime(Math.max(24, mid), t + d * clamp(midAt, 0.05, 0.95));
  if (to !== carrier || mid !== null) c.frequency.exponentialRampToValueAtTime(Math.max(24, to), t + d);

  m.frequency.setValueAtTime(Math.max(10, modFreq), t);
  mg.gain.setValueAtTime(Math.max(1, modDepth), t);
  if (modDecay) mg.gain.exponentialRampToValueAtTime(1, t + d);

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.001, vol), t + Math.min(attack, d * 0.35));
  g.gain.exponentialRampToValueAtTime(0.0008, t + d);

  m.connect(mg).connect(c.frequency);
  c.connect(g);
  routeOut(a, g, pan, wet);
  m.start(t); c.start(t);
  m.stop(t + d + 0.03); c.stop(t + d + 0.03);
}

/** Formant-filtered voice (sawtooth through resonant vocal/brass bandpass cavity). */
function formantVoice({
  from, to = from, mid = null, midAt = 0.4,
  f1 = 800, f1To = f1, q = 4.2,
  at = 0, dur = 0.22, vol = 0.28, attack = 0.012,
  vibrato = 0, vibRate = 10, pan = 0, wet = 0.35,
}) {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime + Math.max(0, at);
  const d = Math.max(0.02, dur);
  const o = a.createOscillator();
  const f = a.createBiquadFilter();
  const g = a.createGain();

  o.type = 'sawtooth';
  o.frequency.setValueAtTime(Math.max(24, from), t);
  if (mid !== null) o.frequency.exponentialRampToValueAtTime(Math.max(24, mid), t + d * clamp(midAt, 0.05, 0.95));
  if (to !== from || mid !== null) o.frequency.exponentialRampToValueAtTime(Math.max(24, to), t + d);

  if (vibrato) {
    const lfo = a.createOscillator();
    const lg = a.createGain();
    lfo.frequency.value = vibRate;
    lg.gain.value = vibrato;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + d + 0.03);
  }

  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(Math.max(80, f1), t);
  if (f1To !== f1) f.frequency.exponentialRampToValueAtTime(Math.max(80, f1To), t + d);

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.001, vol), t + Math.min(attack, d * 0.4));
  g.gain.exponentialRampToValueAtTime(0.0008, t + d);

  o.connect(f).connect(g);
  routeOut(a, g, pan, wet);
  o.start(t);
  o.stop(t + d + 0.03);
}

/** Modal physical impact: sharp impulse exciting resonant hollow wood or metal modes! */
function modalHit(modes, { at = 0, vol = 0.45, q = 14, pan = 0, wet = 0.25 } = {}) {
  const a = ctx();
  if (!a || !clickBuf) return;
  const t = a.currentTime + Math.max(0, at);
  for (const [freq, amp] of modes) {
    const src = a.createBufferSource();
    src.buffer = clickBuf;
    const f = a.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(Math.max(60, freq), t);
    f.Q.value = q;
    const g = a.createGain();
    g.gain.setValueAtTime(Math.max(0.001, vol * amp), t);
    src.connect(f).connect(g);
    routeOut(a, g, pan, wet);
    src.start(t);
  }
}

/** Filtered noise burst using cached white (snaps/clicks) or pink (snow/wind/foam) buffers. */
function noise({
  at = 0, dur = 0.08, vol = 0.25, from = 2000, to = 600,
  filter = 'bandpass', q = 1.4, pink = false, attack = 0.003,
  pan = 0, wet = 0.22,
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

/** Warm wooden marimba / glockenspiel note with realistic mallet click. */
function bell(freq, { at = 0, dur = 0.34, vol = 0.26, pan = 0, bright = 1, wet = 0.48 } = {}) {
  voice({ type: 'sine', from: freq, at, dur, vol, attack: 0.003, pan, wet });
  voice({ type: 'triangle', from: freq * 2, at, dur: dur * 0.52, vol: vol * 0.36 * bright, attack: 0.002, pan, wet });
  if (bright > 0.7) {
    voice({ type: 'sine', from: freq * 3, at, dur: dur * 0.26, vol: vol * 0.14 * bright, attack: 0.002, pan, wet });
  }
}

/** Authentic metallic carnival shooting-gallery bell with inharmonic steel partials! */
function steelBell(freq, { at = 0, dur = 0.46, vol = 0.24, pan = 0, wet = 0.5 } = {}) {
  modalHit([[freq * 2.1, 0.9], [freq * 3.8, 0.5]], { at, vol: vol * 1.4, q: 9, pan, wet: 0.25 });
  voice({ type: 'sine', from: freq, at, dur, vol, attack: 0.002, pan, wet });
  voice({ type: 'sine', from: freq * 2.0, at, dur: dur * 0.72, vol: vol * 0.42, attack: 0.002, pan, wet });
  voice({ type: 'sine', from: freq * 2.756, at, dur: dur * 0.45, vol: vol * 0.22, attack: 0.002, pan, wet });
  voice({ type: 'sine', from: freq * 4.07, at, dur: dur * 0.24, vol: vol * 0.1, attack: 0.002, pan, wet });
}

/** Rich warm arcade brass horn stab (detuned saw + triangle through opening lowpass filter). */
function brass(freq, { at = 0, dur = 0.28, vol = 0.2, pan = 0, wet = 0.42 } = {}) {
  voice({ type: 'sawtooth', from: freq, at, dur, vol: vol * 0.55, attack: 0.012, lpf: freq * 5.2, lpfTo: freq * 2.0, q: 1.4, pan, wet, detune: -6 });
  voice({ type: 'sawtooth', from: freq, at, dur, vol: vol * 0.42, attack: 0.014, lpf: freq * 4.8, lpfTo: freq * 1.9, q: 1.2, pan, wet, detune: 6 });
  voice({ type: 'triangle', from: freq, at, dur, vol: vol * 0.65, attack: 0.008, pan, wet });
}

/** Cute expressive penguin chirp for Penpen, Flower, and Chilly! */
function penguinChirp(pitch = 1, { at = 0, pan = 0 } = {}) {
  voice({ type: 'sine', from: 760 * pitch, mid: 1240 * pitch, to: 980 * pitch, midAt: 0.45, at, dur: 0.11, vol: 0.18, pan, wet: 0.4 });
  voice({ type: 'triangle', from: 1520 * pitch, to: 1960 * pitch, at: at + 0.02, dur: 0.08, vol: 0.07, pan, wet: 0.45 });
}

/** Expressive formant cartoon voice accent tailored to each mischievous critter! */
function critterAccent(kind, pan) {
  if (kind === 'gull') {
    // Cheeky nasal seagull squawk!
    formantVoice({ from: 860, mid: 1280, to: 580, midAt: 0.32, f1: 1650, f1To: 1100, q: 4.5, at: 0.025, dur: 0.18, vol: 0.28, vibrato: 34, vibRate: 26, pan });
  } else if (kind === 'seal') {
    // Goofy bouncy seal honk-bark!
    formantVoice({ from: 240, mid: 345, to: 165, midAt: 0.38, f1: 760, f1To: 420, q: 5.0, at: 0.02, dur: 0.20, vol: 0.32, pan });
  } else if (kind === 'fox') {
    // Snappy cartoon fox yip-squeak!
    formantVoice({ from: 620, to: 1260, f1: 1850, f1To: 2400, q: 3.8, at: 0.02, dur: 0.11, vol: 0.24, pan });
    voice({ type: 'sine', from: 1180, to: 720, at: 0.11, dur: 0.08, vol: 0.14, pan, wet: 0.35 });
  } else if (kind === 'puffin') {
    // Zippy comic puffin double-peep!
    voice({ type: 'triangle', from: 1080, to: 1720, at: 0.02, dur: 0.065, vol: 0.20, pan, wet: 0.4 });
    voice({ type: 'triangle', from: 1320, to: 1980, at: 0.085, dur: 0.075, vol: 0.18, pan, wet: 0.4 });
  }
}

export const SOUNDS = {
  /** Tactile Nerf foam blaster THWIP-POP when firing a dart! */
  shoot: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const p = jitter(0.06);
    // Snappy pneumatic air-plunger pop
    voice({ type: 'sine', from: 290 * p, to: 92 * p, dur: 0.055, vol: 0.26, attack: 0.002, pan, wet: 0.12 });
    // Crisp foam-dart air puff + zip
    noise({ dur: 0.048, vol: 0.24, from: 2600 * p, to: 950, filter: 'bandpass', q: 1.5, pink: true, pan, wet: 0.15 });
    voice({ type: 'triangle', from: 1450 * p, to: 720 * p, dur: 0.038, vol: 0.09, attack: 0.002, pan, wet: 0.15 });
  },

  /** Authentic hollow cartoon coconut/woodblock BONK + critter accent + climbing combo marimba! */
  bonk: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    if (opts.kind === 'pelican') {
      SOUNDS.bossDown({ ...opts, pan });
      return;
    }
    const streakIdx = clamp((opts.combo ?? 1) - 1, 0, COMBO_NOTES.length - 1);
    const p = jitter(0.04);
    // 1. Hollow modal coconut/woodblock knock
    modalHit([[370 * p, 1.0], [740 * p, 0.72], [1180 * p, 0.4]], { vol: 0.72, q: 14, pan, wet: 0.28 });
    // 2. Punchy slapstick pitch-drop + comic upward pop
    voice({ type: 'sine', from: 490 * p, mid: 145 * p, to: 230 * p, midAt: 0.62, dur: 0.155, vol: 0.52, pan, wet: 0.3 });
    noise({ dur: 0.036, vol: 0.32, from: 2500, to: 950, q: 1.2, pan, wet: 0.18 });
    // 3. Musical pentatonic combo marimba sparkle (climbs on streaks!)
    const note = COMBO_NOTES[streakIdx];
    bell(note, { at: 0.03, dur: 0.24, vol: 0.22, pan, bright: 1.15 });
    bell(note * 1.5, { at: 0.07, dur: 0.24, vol: 0.13, pan, bright: 1.25 });
    if (opts.kind) critterAccent(opts.kind, pan);
  },

  /** Dramatic funny cartoon brass entrance sting when King Pelican swoops in! */
  bossEnter: () => {
    const notes = [
      { f: 196.0, at: 0.00, dur: 0.18 },
      { f: 196.0, at: 0.20, dur: 0.18 },
      { f: 185.0, at: 0.40, dur: 0.58 },
    ];
    notes.forEach((n) => {
      brass(n.f, { at: n.at, dur: n.dur, vol: 0.26, pan: -0.15 });
      brass(n.f * 2, { at: n.at, dur: n.dur, vol: 0.16, pan: 0.15 });
      voice({ type: 'sine', from: n.f * 0.5, at: n.at, dur: n.dur, vol: 0.24, wet: 0.3 });
    });
    // Giant wing whoosh
    noise({ at: 0.05, dur: 0.5, vol: 0.24, from: 320, to: 1100, pink: true, attack: 0.08, wet: 0.4 });
  },

  /** Epic comical King Pelican boss knockout! */
  bossDown: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    // Deep cartoon bass impact + big woodblock crunch
    voice({ type: 'sine', from: 180, to: 44, dur: 0.32, vol: 0.62, pan, wet: 0.3 });
    modalHit([[320, 1.0], [640, 0.8], [1050, 0.5]], { vol: 0.85, q: 12, pan });
    noise({ dur: 0.14, vol: 0.38, from: 2200, to: 400, pink: true, pan, wet: 0.35 });
    // Crazy spinning cartoon whistle tumble
    voice({ type: 'triangle', from: 1260, to: 290, at: 0.05, dur: 0.46, vol: 0.25, vibrato: 32, vibRate: 20, pan, wet: 0.5 });
    // Triumphant brass + bell knockout fanfare!
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      brass(f, { at: 0.18 + i * 0.075, dur: 0.42, vol: 0.22, pan: (i - 1.5) * 0.15 });
      bell(f * 2, { at: 0.21 + i * 0.075, dur: 0.38, vol: 0.14, pan: (1.5 - i) * 0.15, bright: 1.3 });
    });
  },

  /** Elastic FM-modulated rubbery cartoon spring BOING (King Pelican boss armor flinch)! */
  boing: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const p = jitter(0.045);
    voice({ type: 'sine', from: 145 * p, to: 62 * p, dur: 0.14, vol: 0.38, pan, wet: 0.2 });
    fmVoice({ carrier: 165 * p, mid: 495 * p, to: 340 * p, midAt: 0.58, modFreq: 19, modDepth: 115, modDecay: false, dur: 0.50, vol: 0.38, pan, wet: 0.42 });
    voice({ type: 'triangle', from: 330 * p, mid: 990 * p, to: 680 * p, midAt: 0.58, dur: 0.40, vol: 0.15, vibrato: 54, vibRate: 19, pan, wet: 0.45 });
  },

  /** Magical twinkling winter chime alert when Chilly's bonus hat starts falling! */
  hatSpawn: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    // Gentle frosty sparkle wind flutter
    noise({ dur: 0.28, vol: 0.14, from: 1400, to: 3200, filter: 'bandpass', q: 2.0, pink: true, attack: 0.05, pan, wet: 0.5 });
    // Whimsical twinkling glockenspiel "look up!" chime
    [1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => {
      bell(f, { at: i * 0.055, dur: 0.34, vol: 0.17, pan: clamp(pan + (i - 1.5) * 0.1, -0.6, 0.6), bright: 1.35 });
    });
    // Cute playful Chilly "uh-oh!" rising-falling chirp
    penguinChirp(0.92, { at: 0.08, pan });
  },

  /** Dazzling arcade 1-UP jackpot fanfare + sparkling coin cascade for shooting Chilly's Hat (+300)! */
  hatBonus: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    // Punchy festive pop
    modalHit([[520, 0.9], [1040, 0.7]], { vol: 0.6, q: 12, pan });
    voice({ type: 'sine', from: 440, to: 1120, dur: 0.12, vol: 0.32, pan, wet: 0.35 });
    // Glittering upward steel-bell + marimba jackpot arpeggio
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => {
      bell(f, { at: i * 0.042, dur: 0.48, vol: 0.20, pan: clamp(pan + (i - 3) * 0.09, -0.6, 0.6), bright: 1.4 });
    });
    steelBell(1567.98, { at: 0.22, dur: 0.55, vol: 0.2, pan });
    // Heroic celebratory brass chord
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      brass(f, { at: 0.15, dur: 0.58, vol: 0.16, pan: (i - 1.5) * 0.18 });
    });
    penguinChirp(1.18, { at: 0.28, pan: 0.2 });
  },

  /** Joyful rescued-fish slide whistle + watery bucket bloop-splash + sparkling saved chord! */
  slide: (opts = {}) => {
    const pan = opts.pan ?? 0;
    // Breathy rising cartoon slide whistle
    voice({ type: 'triangle', from: 440, to: 1420, dur: 0.32, vol: 0.26, attack: 0.014, pan, wet: 0.48 });
    voice({ type: 'sine', from: 880, to: 2840, dur: 0.30, vol: 0.09, attack: 0.014, pan, wet: 0.52 });
    // Watery bucket splash & bubble bloop!
    voice({ type: 'sine', from: 260, to: 780, at: 0.30, dur: 0.075, vol: 0.32, pan, wet: 0.35 });
    voice({ type: 'sine', from: 420, to: 1050, at: 0.35, dur: 0.07, vol: 0.24, pan, wet: 0.4 });
    noise({ at: 0.30, dur: 0.11, vol: 0.18, from: 2200, to: 700, filter: 'bandpass', q: 1.5, pink: true, pan, wet: 0.35 });
    // Sparkling "Fish Saved!" triad
    [784, 987.77, 1174.66, 1567.98].forEach((f, i) => {
      bell(f, { at: 0.33 + i * 0.045, dur: 0.28, vol: 0.17, pan: pan + (i - 1.5) * 0.08, bright: 1.25 });
    });
  },

  /** Soft tactile Nerf foam-dart fwump + powdery snow puff on a miss. */
  plop: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const p = jitter(0.08);
    voice({ type: 'sine', from: 195 * p, to: 68 * p, dur: 0.075, vol: 0.28, attack: 0.002, pan, wet: 0.15 });
    noise({ dur: 0.095, vol: 0.22, from: 1150 * p, to: 290, filter: 'lowpass', q: 0.85, pink: true, pan, wet: 0.2 });
  },

  /** Breezy alpine wind rush + crisp sparkling sleigh bells for stage transitions. */
  whoosh: () => {
    noise({ dur: 0.56, vol: 0.28, from: 240, to: 1950, filter: 'bandpass', q: 1.7, pink: true, attack: 0.11, pan: -0.32, wet: 0.52 });
    noise({ at: 0.13, dur: 0.48, vol: 0.22, from: 1750, to: 360, filter: 'bandpass', q: 1.5, pink: true, attack: 0.08, pan: 0.32, wet: 0.52 });
    [1318.5, 1567.98, 2093.0, 2637.0].forEach((f, i) => {
      steelBell(f, { at: 0.08 + i * 0.06, dur: 0.26, vol: 0.08, pan: -0.3 + i * 0.2 });
    });
  },

  /** Big heartwarming 3-penguin celebration fanfare + happy penguin chirps! */
  cheer: () => {
    const notes = [
      { f: 523.25, at: 0.00, dur: 0.19 },
      { f: 659.25, at: 0.10, dur: 0.19 },
      { f: 783.99, at: 0.20, dur: 0.21 },
      { f: 1046.5, at: 0.31, dur: 0.62 },
    ];
    notes.forEach((n, i) => {
      brass(n.f, { at: n.at, dur: n.dur, vol: 0.21, pan: -0.22 + i * 0.14 });
      bell(n.f * 2, { at: n.at + 0.01, dur: n.dur * 1.15, vol: 0.14, pan: 0.22 - i * 0.14, bright: 1.3 });
    });
    brass(523.25, { at: 0.31, dur: 0.58, vol: 0.16, pan: -0.25 });
    brass(659.25, { at: 0.31, dur: 0.58, vol: 0.15, pan: 0.25 });
    voice({ type: 'triangle', from: 261.63, at: 0.31, dur: 0.64, vol: 0.24, pan: 0, wet: 0.4 });
    // Joyful little chirps from Flower, Penpen & Chilly sharing the catch!
    penguinChirp(1.24, { at: 0.46, pan: -0.35 });
    penguinChirp(1.06, { at: 0.58, pan: 0.0 });
    penguinChirp(0.88, { at: 0.70, pan: 0.35 });
  },

  /** Magazine empty: tactile plastic Nerf dry-fire click-clack + cute Penpen duck-swoop. */
  empty: () => {
    modalHit([[1950, 0.8], [3400, 0.6]], { vol: 0.5, q: 10, wet: 0.12 });
    noise({ dur: 0.022, vol: 0.34, from: 3300, to: 1800, q: 2.2, wet: 0.12 });
    modalHit([[1750, 0.7], [3000, 0.5]], { at: 0.09, vol: 0.42, q: 10, wet: 0.12 });
    voice({ type: 'sine', from: 490, to: 175, at: 0.12, dur: 0.22, vol: 0.26, wet: 0.35 });
  },

  /** Reload: solid Nerf mag seat CLUNK + slide-rack CHICK-CHACK + upbeat ready chime! */
  reload: () => {
    // Magazine clunk into blaster
    voice({ type: 'sine', from: 195, to: 85, dur: 0.065, vol: 0.36, wet: 0.15 });
    modalHit([[720, 0.9], [1480, 0.6]], { vol: 0.55, q: 10 });
    // Crisp slide-prime chick-chack
    noise({ at: 0.09, dur: 0.032, vol: 0.36, from: 3900, to: 2100, q: 2.3, wet: 0.18 });
    noise({ at: 0.165, dur: 0.038, vol: 0.40, from: 4600, to: 2500, q: 2.1, wet: 0.18 });
    // Bright Penpen pop-up chime
    bell(587.33, { at: 0.19, dur: 0.22, vol: 0.21 });
    bell(880.0, { at: 0.25, dur: 0.30, vol: 0.24, bright: 1.25 });
  },

  /** Metallic carnival shooting-gallery steel bell scaled by ring (0 = glittering BULLSEYE jackpot!). */
  ring: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const r = opts.ring ?? 0;
    const p = jitter(0.02);
    if (r === 0) {
      steelBell(1046.5 * p, { at: 0.0, dur: 0.58, vol: 0.28, pan });
      steelBell(1318.5 * p, { at: 0.055, dur: 0.56, vol: 0.22, pan: pan + 0.1 });
      steelBell(1567.98 * p, { at: 0.11, dur: 0.62, vol: 0.22, pan: pan - 0.1 });
      bell(2093.0 * p, { at: 0.16, dur: 0.64, vol: 0.20, pan, bright: 1.4 });
    } else if (r === 1) {
      steelBell(880 * p, { at: 0.0, dur: 0.40, vol: 0.24, pan });
      bell(1174.66 * p, { at: 0.06, dur: 0.38, vol: 0.18, pan, bright: 1.15 });
    } else {
      steelBell(698.46 * p, { at: 0.0, dur: 0.34, vol: 0.22, pan });
    }
  },

  /** Realistic hollow wooden carnival cutout CLACK-WHACK + flip spring! */
  cutout: (opts = {}) => {
    const pan = opts.pan ?? panFromX(opts.x);
    const p = jitter(0.05);
    modalHit([[440 * p, 1.0], [890 * p, 0.85], [1620 * p, 0.55]], { vol: 0.78, q: 13, pan });
    voice({ type: 'triangle', from: 380 * p, to: 155 * p, dur: 0.085, vol: 0.34, pan, wet: 0.2 });
    noise({ dur: 0.036, vol: 0.32, from: 2800, to: 1000, q: 1.5, pan, wet: 0.2 });
    steelBell(987.77 * p, { at: 0.04, dur: 0.24, vol: 0.15, pan });
  },

  /** Classic comical muted-trombone "WAAH-WAAAH-WAAAAH" + wooden bucket rattle when fish is stolen! */
  stolen: () => {
    // Wooden bucket clatter
    modalHit([[310, 0.8], [620, 0.6]], { vol: 0.55, q: 10 });
    noise({ dur: 0.06, vol: 0.22, from: 950, to: 360, q: 1.8, pink: true, wet: 0.25 });
    // Expressive formant-filtered muted cartoon trombone slide
    formantVoice({ from: 392, to: 349, f1: 1050, f1To: 580, q: 4.2, at: 0.02, dur: 0.22, vol: 0.30, vibrato: 7, vibRate: 7, wet: 0.4 });
    formantVoice({ from: 349, to: 261, f1: 920, f1To: 390, q: 4.5, at: 0.26, dur: 0.40, vol: 0.34, vibrato: 12, vibRate: 6.5, wet: 0.45 });
  },

  /** Cheerful marimba + bell intro opener. */
  introFanfare: () => {
    const seq = [523.25, 659.25, 783.99, 659.25, 880.0, 1046.5];
    seq.forEach((f, i) => {
      bell(f, { at: i * 0.11, dur: 0.34, vol: 0.24, pan: -0.25 + i * 0.1 });
      if (i % 2 === 0) voice({ type: 'triangle', from: f * 0.5, at: i * 0.11, dur: 0.26, vol: 0.16, wet: 0.35 });
    });
  },

  /** Heroic arcade title slam stinger for Act 4. */
  introTitle: () => {
    voice({ type: 'sine', from: 165, to: 46, dur: 0.30, vol: 0.52, wet: 0.3 });
    noise({ dur: 0.11, vol: 0.28, from: 1800, to: 400, pink: true, wet: 0.35 });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      brass(f, { at: 0.04 + i * 0.055, dur: 0.74, vol: 0.20, pan: -0.24 + i * 0.16 });
      bell(f * 2, { at: 0.06 + i * 0.055, dur: 0.68, vol: 0.14, pan: 0.24 - i * 0.16, bright: 1.3 });
    });
    voice({ type: 'triangle', from: 130.81, at: 0.05, dur: 0.88, vol: 0.24, wet: 0.4 });
  },

  /** Crisp wooden-marimba arcade UI tick when moving menu highlight. */
  uiMove: () => {
    modalHit([[780 * jitter(0.03), 0.7]], { vol: 0.32, q: 14, wet: 0.18 });
    voice({ type: 'triangle', from: 580 * jitter(0.03), to: 720, dur: 0.045, vol: 0.16, attack: 0.002, wet: 0.2 });
  },

  /** Warm tactile arcade pop when confirming a menu button. */
  uiSelect: () => {
    bell(659.25, { at: 0, dur: 0.14, vol: 0.19, bright: 0.95 });
    bell(987.77, { at: 0.045, dur: 0.20, vol: 0.21, bright: 1.1 });
  },

  /** Gentle soft reverse-pop when pausing or returning to menu. */
  uiBack: () => {
    voice({ type: 'triangle', from: 600, to: 340, dur: 0.12, vol: 0.19, attack: 0.003, wet: 0.25 });
  },

  /** Crisp countdown tick for the final 5 seconds of timed Practice mode. */
  tick: (opts = {}) => {
    const urgent = opts.last ? 1.25 : 1;
    steelBell(880 * urgent, { dur: 0.14, vol: 0.16, wet: 0.25 });
  },
};

export function play(name, opts) {
  if (!muted) SOUNDS[name]?.(opts);
}
