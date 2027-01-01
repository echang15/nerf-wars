import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, play, setMuted, panFromX } from '../../game/audio.js';

function makeMockAudioContext() {
  let oscCount = 0, bufCount = 0;
  const param = (initial = 0) => ({
    value: initial,
    setValueAtTime(v, t) {
      assert.ok(Number.isFinite(v) && Number.isFinite(t) && t >= 0, `invalid setValueAtTime(${v}, ${t})`);
    },
    linearRampToValueAtTime(v, t) {
      assert.ok(Number.isFinite(v) && Number.isFinite(t) && t >= 0, `invalid linearRamp(${v}, ${t})`);
    },
    exponentialRampToValueAtTime(v, t) {
      assert.ok(Number.isFinite(v) && v > 0 && Number.isFinite(t) && t >= 0, `exponentialRamp target must be > 0, got (${v}, ${t})`);
    },
  });
  const node = () => ({ connect(dest) { return dest; } });
  return {
    sampleRate: 44100,
    currentTime: 1.0,
    state: 'running',
    destination: node(),
    resume() {},
    createGain: () => ({ ...node(), gain: param(1) }),
    createDynamicsCompressor: () => ({ ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createWaveShaper: () => ({ ...node(), curve: null, oversample: 'none' }),
    createBiquadFilter: () => ({ ...node(), type: 'lowpass', frequency: param(1000), Q: param(1), gain: param(0) }),
    createConvolver: () => ({ ...node(), buffer: null }),
    createStereoPanner: () => ({ ...node(), pan: param(0) }),
    createBuffer: (ch, len, sr) => ({
      duration: len / sr,
      getChannelData: () => new Float32Array(len),
    }),
    createOscillator: () => {
      oscCount++;
      return { ...node(), type: 'sine', frequency: param(440), detune: param(0), start() {}, stop() {} };
    },
    createBufferSource: () => {
      bufCount++;
      return { ...node(), buffer: null, loop: false, start() {}, stop() {} };
    },
    counts: () => ({ oscCount, bufCount }),
  };
}

test('panFromX maps stage positions to comfortable stereo bounds', () => {
  assert.equal(panFromX(800), 0);
  assert.ok(panFromX(0) < -0.5 && panFromX(0) >= -0.55);
  assert.ok(panFromX(1600) > 0.5 && panFromX(1600) <= 0.55);
  assert.equal(panFromX(undefined), 0);
});

test('every sound schedules valid Web Audio nodes across variants and respects mute', () => {
  const prev = globalThis.AudioContext;
  const mock = makeMockAudioContext();
  globalThis.AudioContext = function AudioContext() { return mock; };
  try {
    setMuted(false);
    for (const name of Object.keys(SOUNDS)) {
      play(name, { x: 400 });
    }
    for (const kind of ['gull', 'seal', 'fox', 'puffin', 'pelican']) {
      play('bonk', { kind, x: 1100, combo: 3 });
    }
    for (const ring of [0, 1, 2]) {
      play('ring', { ring, x: 800 });
    }
    play('shoot', { x: 640 });
    play('hatSpawn', { x: 900 });
    play('hatBonus', { x: 900 });
    play('bossEnter', { x: 800 });
    const beforeMute = mock.counts();
    assert.ok(beforeMute.oscCount > 50, 'expected layered pitched voices');
    assert.ok(beforeMute.bufCount > 15, 'expected filtered noise and modal impulse layers');

    setMuted(true);
    play('bonk', { kind: 'gull', x: 800 });
    play('cheer');
    assert.deepEqual(mock.counts(), beforeMute, 'muted play should schedule no nodes');
    setMuted(false);
  } finally {
    globalThis.AudioContext = prev;
  }
});
