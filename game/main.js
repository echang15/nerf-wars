// Penpen Defense: the game loop, drawing, input, arcade VFX, and the screens around a run.
import { lay, fits } from './screen.js';
import { command } from './clicker.js';
import { stageSize, tarpToStage } from './picture.js';
import { connect } from './net.js';
import { initialMenu, menuModel, route } from './menu.js';
import { createAlign } from './align.js';
import { play, setMuted } from './audio.js';
import { loadScores, addPlayer, setDifficulty, saveResult, setLocalMode, GUEST } from './players.js';
import { PRESETS } from './difficulty.js';
import { newRun } from './session.js';
import { journey } from './levels/journey.js';
import { BACKDROPS, drawBackdrop } from './backdrops.js';
import { PILE } from './level.js';
import { draw as drawRig, sample } from './rig.js';
import { PALETTE as C, flat, ellipse } from './style.js';
import { preload, drawSprite } from './assets.js';
import penpen from './art/penpen.js';
import fishpile from './art/fishpile.js';
import snowbank from './art/snowbank.js';
import { drawIntro, INTRO_DURATION, INTRO_CUES } from './intro.js';
import { drawEndScene } from './endscene.js';

const $ = (id) => document.getElementById(id);
const store = (k, v) => { try { return v === undefined ? JSON.parse(localStorage.getItem('penpen.' + k)) : localStorage.setItem('penpen.' + k, JSON.stringify(v)); } catch { return null; } };
const clock = () => performance.now() / 1000;
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

preload();

const DEMO_VENUE = { imageWidth: 2.4, imageHeight: 1.35, imageBottom: 0.5, displayLag: 0.06, screen: null, source: 'demo' };
async function loadVenue() {
  try {
    const r = await fetch('/api/venue');
    if (!r.ok) throw new Error(r.statusText);
    const data = await r.json();
    if (data && typeof data.imageWidth === 'number') return data;
  } catch { /* static demo (e.g. GitHub Pages) */ }
  setLocalMode(true);
  return { ...DEMO_VENUE, screen: store('demoScreen') };
}

const venue = await loadVenue();
const isDemo = venue.source === 'demo';
const { w: SW, h: SH } = stageSize(venue), ASPECT = SW / SH;
const canvas = $('view'), ctx = canvas.getContext('2d');
const SCENE_TITLES = { shore: 'The Shore', fishingHole: 'The Fishing Hole', woods: 'The Snowy Woods', village: 'The Igloo Village', iceberg: 'The Big Iceberg' };

// ---- Layout: the picture is bent onto the tarp's tape marks (screen.js), the canvas drawn at full resolution.
let fit = venue.screen, picture = null;
function layout() {
  picture = lay($('stage'), ASPECT, fit);
  $('stage').style.setProperty('--u', picture.w / SW + 'px');
  const dpr = devicePixelRatio || 1;
  canvas.width = Math.round(picture.w * dpr); canvas.height = Math.round(picture.h * dpr);
  banner();
}
addEventListener('resize', layout);

// ---- State
let scores = await loadScores();
const playerNames = () => Object.keys(scores.players);
const savedPlayer = store('player');
const initialPlayer = savedPlayer && (savedPlayer === GUEST || scores.players[savedPlayer]) ? savedPlayer : (isDemo ? GUEST : null);
let state = initialMenu({ players: playerNames(), player: initialPlayer, settings: store('settings') ?? { magazine: null, reload: 8, muted: false } });
state = { ...state, difficulty: difficultyOf(state.player) };
setMuted(state.settings.muted);
let run = null, puffs = [], particles = [], mascot = { action: 'idle', since: 0 }, duckedAt = null, finishing = null, online = true, cameraOnline = true;
let shake = { amp: 0, since: 0 }, scorePopAt = -10, fishPulseAt = -10, bucketJostleAt = -10, endSceneSince = 0;
const introVideo = $('introVideo');
let intro = { since: 0, nextCue: 0, useVideo: false };
let hitStreak = 0, lastHitAt = -10, lastShotX = SW / 2, lastCountdownSec = null;
let touchMode = (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
const PAUSE_ONLY = new Set(['resume', 'end', 'quit']);

function triggerShake(amp = 10) { shake = { amp, since: clock() }; }

function spawnHitParticles(x, y, kind) {
  const now = clock();
  if (kind === 'miss') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 45 + Math.random() * 65;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 20, r: 8 + Math.random() * 7, color: '#ffffff', kind: 'dust', born: now, life: 0.45, rot: 0, vr: 0 });
    }
    return;
  }
  const palette = kind === 'hat'
    ? ['#fff799', '#ffd038', '#ff3b30', '#ffffff', '#ff8c24']
    : ['#ffe14d', '#ff7b29', '#ff3b30', '#4dd8ff', '#ffffff'];
  const count = kind === 'hat' ? 26 : 14;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    const spd = (kind === 'hat' ? 180 : 140) + Math.random() * 260;
    particles.push({
      x, y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - (kind === 'hat' ? 120 : 90),
      r: (kind === 'hat' ? 10 : 8) + Math.random() * 8,
      color: palette[i % palette.length],
      kind: i % 2 === 0 ? 'star' : 'confetti',
      born: now,
      life: (kind === 'hat' ? 0.85 : 0.65) + Math.random() * 0.25,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 14,
    });
  }
}

function difficultyOf(name) { return (name && scores.players[name]?.difficulty) || store('guestDifficulty') || 'little'; }

// ---- Menus
function dispatch(event) {
  const prevScreen = state.screen, prevFocus = state.focus;
  state = route(state, event);
  const a = state.action;
  if (a) act(a);
  if (event.type === 'move' || (event.type === 'next' && state.screen === prevScreen && state.focus !== prevFocus)) {
    play('uiMove');
  } else if (event.type === 'menu' || event.type === 'skip' || (event.type === 'choose' && event.id === 'back')) {
    play('uiBack');
  } else if ((event.type === 'choose' || (event.type === 'back' && prevScreen !== 'playing')) && a?.type !== 'start' && a?.type !== 'intro') {
    play('uiSelect');
  }
  showScreens();
}

function startIntro() {
  intro = { since: clock(), nextCue: 0, useVideo: Boolean(introVideo) };
  if (!introVideo) return;
  introVideo.muted = state.settings.muted;
  introVideo.currentTime = 0;
  introVideo.hidden = false;
  const p = introVideo.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      if (state.screen !== 'intro') return;
      introVideo.hidden = true;
      intro = { since: clock(), nextCue: 0, useVideo: false };
    });
  }
}

function stopIntro() {
  if (!introVideo) return;
  introVideo.pause();
  introVideo.hidden = true;
}

function act(a) {
  if (a.type === 'start') startRun(a);
  else if (a.type === 'player') { store('player', a.name); state = { ...state, difficulty: difficultyOf(a.name) }; }
  else if (a.type === 'difficulty') { state = { ...state, difficulty: a.name }; if (state.player === GUEST || !state.player) store('guestDifficulty', a.name); else setDifficulty(state.player, a.name).then((d) => d && (scores = d)); }
  else if (a.type === 'settings') { store('settings', state.settings); setMuted(state.settings.muted); if (introVideo) introVideo.muted = state.settings.muted; }
  else if (a.type === 'lineup') align.show();
  else if (a.type === 'end') { if (run && finishing !== Infinity) { endSceneSince = clock(); finishing = Infinity; finish(); } }
  else if (a.type === 'quit') { run = null; puffs = []; particles = []; duckedAt = null; finishing = null; mascot = { action: 'idle', since: clock() }; }
  else if (a.type === 'intro') startIntro();
  else if (a.type === 'addPlayer') { $('addForm').hidden = false; $('newName').value = ''; $('newName').focus(); }
}

function startRun(a) {
  run = newRun(a, { player: state.player ?? GUEST, difficulty: state.difficulty, settings: state.settings });
  puffs = []; particles = []; duckedAt = null; finishing = null; mascot = { action: 'idle', since: clock() };
  hitStreak = 0; lastHitAt = -10; lastCountdownSec = null;
  if (a.mode !== 'story') play('whoosh');
}

const TITLES = { main: 'Penpen Defense', players: "Who's Shooting?", difficulty: 'How Hard?', settings: 'Settings' };
function showScreens() {
  const menu = TITLES[state.screen] !== undefined;
  $('menu').hidden = !menu; $('results').hidden = state.screen !== 'results';
  $('hudMenu').hidden = state.screen !== 'playing';
  $('skipIntro').hidden = state.screen !== 'intro';
  if (state.screen !== 'intro') stopIntro();
  else if (introVideo) introVideo.hidden = !intro.useVideo;
  $('stage').classList.toggle('playing', state.screen === 'playing');
  if (menu) {
    $('menuTitle').textContent = TITLES[state.screen];
    const enabled = menuModel(state).filter((i) => i.enabled), focusId = enabled[state.focus]?.id;
    $('items').replaceChildren(...menuModel(state).map((i) => {
      const b = document.createElement('button');
      b.textContent = i.label; b.disabled = !i.enabled; b.classList.toggle('focus', i.id === focusId);
      if (PAUSE_ONLY.has(i.id) && !i.enabled) b.hidden = true;
      b.addEventListener('click', (e) => { e.stopPropagation(); dispatch({ type: 'choose', id: i.id }); });
      return b;
    }));
    if (state.screen !== 'players') $('addForm').hidden = true;
  }
  if (state.screen === 'results') $('results').querySelector('.row')?.querySelectorAll('button').forEach((b, i) => b.classList.toggle('focus', i === state.focus));
}

$('addForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('newName').value.trim();
  try {
    scores = await addPlayer(name);
    $('addForm').hidden = true;
    dispatch({ type: 'players', players: playerNames() });
    dispatch({ type: 'choose', id: `player:${name}` });
  } catch (err) { say(err.message, true); }
});

// ---- Results
async function finish() {
  const res = run.results(), mode = run.mode, { player: name, difficulty } = run.owner;
  const result = mode === 'story'
    ? { score: res.total, fish: res.fish, accuracy: res.accuracy ?? 0, darts: res.darts, hits: res.hits }
    : { score: res.points, accuracy: res.accuracy ?? 0, darts: res.darts, hits: res.hits };
  dispatch({ type: 'finished' });
  $('results').innerHTML = '';
  const { bests } = await saveResult(name, mode, difficulty, result);
  const best = (f) => (bests.includes(f) ? ' <span class="best">★ New best!</span>' : '');
  const pct = (a) => (a == null ? '–' : `${Math.round(a * 100)}%`);
  const cm = (u) => `${Math.round((u * venue.imageWidth) / SW * 100)} cm`;
  const rows = mode === 'story'
    ? [['Fish saved', `${res.fish} of ${journey.fish}${best('fish')}`], ['Critters bonked', res.hits], ['Darts', res.darts], ['Accuracy', pct(res.accuracy) + best('accuracy')], ['Score', res.total + best('score')]]
    : [['Score', res.points + best('score')], ['Hits', `${res.hits} of ${res.darts}`], ['Accuracy', pct(res.accuracy) + best('accuracy')],
      ...(res.averageOffset ? [['Bullseye darts land', `${cm(Math.abs(res.averageOffset.dx))} ${res.averageOffset.dx < 0 ? 'left' : 'right'}, ${cm(Math.abs(res.averageOffset.dy))} ${res.averageOffset.dy < 0 ? 'high' : 'low'}`]] : [])];
  $('results').innerHTML = `<h1>${mode === 'story' ? (res.fish >= journey.fish / 2 ? 'Fish Saved!' : 'Home At Last!') : 'Practice Clear!'}</h1>
    <div>${escapeHtml(name)} · ${PRESETS[difficulty].label}</div>
    <table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
    <div class="row">${menuModel(state).map((i) => `<button data-id="${i.id}">${i.label}</button>`).join('')}</div>`;
  $('results').querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); dispatch({ type: 'choose', id: b.dataset.id }); }));
  showScreens();
}

// ---- Darts
function shoot(point, t) {
  if (state.screen !== 'playing' || !run || align.open) return; // in a menu: ignored
  const r = run.shoot(point, t);
  if (r.kind === 'ignored') return;
  play('shoot', { x: point.x });
  const now = clock();
  lastShotX = point.x;
  if (run.ammo.ducked && duckedAt === null) { duckedAt = now; mascot = { action: 'duck', since: now }; }
  puffs.push({ ...point, t: now, kind: r.kind, points: r.points, ring: r.ring });
  spawnHitParticles(point.x, point.y, r.kind);
  if (r.kind === 'miss') {
    hitStreak = 0;
    play('plop', { x: point.x });
  } else {
    hitStreak = now - lastHitAt < 2.2 ? hitStreak + 1 : 1;
    lastHitAt = now;
    scorePopAt = now;
    triggerShake(r.points >= 100 ? 11 : 6);
  }
}

function onCameraHit({ x, y, age }) { shoot(tarpToStage(venue, x, y), clock() - age - venue.displayLag); }

$('hudMenu').addEventListener('pointerdown', (e) => e.stopPropagation());
$('hudMenu').addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.screen === 'playing' && !align.open) dispatch({ type: 'menu' });
});

$('skipIntro').addEventListener('pointerdown', (e) => e.stopPropagation());
$('skipIntro').addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.screen === 'intro') dispatch({ type: 'skip' });
});
if (introVideo) {
  introVideo.addEventListener('ended', () => {
    if (state.screen === 'intro' && intro.useVideo) dispatch({ type: 'done' });
  });
  introVideo.addEventListener('error', () => {
    if (state.screen === 'intro' && intro.useVideo) {
      introVideo.hidden = true;
      intro = { since: clock(), nextCue: 0, useVideo: false };
    }
  });
}

let ammoTrayRect = null;
$('stage').addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') touchMode = true;
  else if (e.pointerType === 'mouse') touchMode = false;
  if (state.screen === 'intro' && !align.open) { dispatch({ type: 'skip' }); return; }
  if (state.screen !== 'playing' || !picture || align.open) return;
  const now = clock();
  const [u, v] = picture.at(e.clientX, e.clientY);
  const sx = u * SW, sy = v * SH;
  if (e.pointerType === 'touch' && run) {
    if (run.ammo.ducked) {
      if (duckedAt === null || now - duckedAt >= 0.25) reload();
      return;
    }
    if (ammoTrayRect && run.ammo.capacity !== null && run.ammo.left < run.ammo.capacity &&
        sx >= ammoTrayRect.x && sx <= ammoTrayRect.x + ammoTrayRect.w && sy >= ammoTrayRect.y && sy <= ammoTrayRect.y + ammoTrayRect.h) {
      reload();
      return;
    }
  }
  shoot({ x: sx, y: sy }, now);
});

function reload() {
  if (!run) return;
  const was = run.ammo.ducked;
  run.ammo.reload();
  duckedAt = null;
  if (was) { mascot = { action: 'popUp', since: clock() }; }
  play('reload');
}

// ---- Keys and clicker
const saveScreen = (f) => (isDemo
  ? Promise.resolve(store('demoScreen', f ?? null))
  : fetch('/api/screen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f ?? { quad: null }) }));
const align = createAlign({ aspect: ASPECT, getFit: () => fit, setFit: (f) => { fit = f; layout(); }, save: saveScreen, say });

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') $('addForm').hidden = true; return; }
  const cmd = command(e);
  if (align.key(e, cmd)) { e.preventDefault(); return; }
  if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); return; }
  if (e.key === 'l' || e.key === 'L') { align.show(); return; }
  if (e.key === 'm' || e.key === 'M') { state = { ...state, settings: { ...state.settings, muted: !state.settings.muted } }; act({ type: 'settings' }); showScreens(); return; }
  if (state.screen === 'intro') { e.preventDefault(); dispatch({ type: 'skip' }); return; }
  if (state.screen === 'playing') {
    if (cmd === 'next' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); reload(); }
    else if (cmd === 'back' || cmd === 'menu' || e.key === 'Escape') dispatch({ type: 'menu' });
    return;
  }
  if (cmd === 'next') { e.preventDefault(); dispatch({ type: 'next' }); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'Tab') { e.preventDefault(); dispatch({ type: 'move' }); }
  else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); const n = menuModel(state).filter((i) => i.enabled).length; for (let i = 0; i < n - 1; i++) state = route(state, { type: 'move' }); play('uiMove'); showScreens(); }
  else if (cmd === 'back' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatch({ type: 'back' }); }
  else if (cmd === 'menu' || e.key === 'Escape') dispatch({ type: 'menu' });
});

// ---- Messages
let message = '';
function say(text, error = false) { message = text; banner(error); }
function banner() {
  const notes = [message];
  if (venue.source === 'cameras' && !online) notes.push('Camera offline — reconnecting');
  if (venue.source === 'cameras' && online && !cameraOnline) notes.push('The camera stopped sending pictures — check its cable');
  if (fit && !fits(fit, innerWidth, innerHeight)) notes.push('Press F for full screen, so the picture lands on the tape marks');
  const text = notes.filter(Boolean).join('  ·  ');
  $('banner').textContent = text; $('banner').hidden = !text;
}

if (!isDemo) {
  const wsProto = location.protocol === 'https:' ? 'wss' : 'ws';
  connect({ url: `${wsProto}://${location.host}/ws`, onHit: onCameraHit, onScreen: (s) => { if (!align.open) { fit = s; layout(); } }, onStatus: (s) => { online = s === 'online'; banner(); }, onCamera: (c) => { cameraOnline = c !== false; banner(); } });
}

// ---- Arcade Drawing Helpers
function arcadeText(text, x, y, size, align = 'left', topCol = '#fff6cf', botCol = '#ffd038') {
  ctx.save();
  ctx.font = `900 ${size}px "Fredoka", "Cooper Black", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // Chunky arcade drop shadow
  ctx.fillStyle = C.ink;
  ctx.fillText(text, x, y + Math.max(3, size * 0.08));
  // Thick ink outline
  ctx.lineWidth = Math.max(5, size * 0.19);
  ctx.strokeStyle = C.ink;
  ctx.strokeText(text, x, y);
  // Glossy vertical gradient fill
  const g = ctx.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
  g.addColorStop(0, topCol);
  g.addColorStop(1, botCol);
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function hudPill(x, y, w, h, fillTop = 'rgba(34,24,20,0.88)', fillBot = 'rgba(20,14,14,0.92)') {
  ctx.save();
  // Hard arcade offset shadow
  ctx.fillStyle = 'rgba(27,20,16,0.9)';
  ctx.beginPath(); ctx.roundRect(x, y + 6, w, h, 20); ctx.fill();
  // Main pill body
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, fillTop);
  g.addColorStop(1, fillBot);
  ctx.fillStyle = g;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); ctx.stroke();
  // Top bevel rim highlight
  ctx.strokeStyle = 'rgba(255, 232, 150, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 16); ctx.stroke();
  ctx.restore();
}

function drawStarburst(x, y, rOuter, rInner, spikes, fill) {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.ink;
  ctx.stroke();
}

function drawDarts(x, y, left, capacity) {
  const maxW = 360;
  const compact = capacity > 12;
  const trayW = compact ? 186 : Math.min(maxW, capacity * 28 + 30);
  const rx = x - trayW + 18, ry = y - 34;
  ammoTrayRect = { x: rx, y: ry, w: trayW, h: 68 };
  hudPill(rx, ry, trayW, 68);
  if (compact) {
    ctx.save();
    ctx.translate(rx + 36, y);
    ctx.fillStyle = left > 0 ? '#ff9d24' : 'rgba(255,255,255,0.12)';
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-8, -22, 16, 40, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#221c1a';
    ctx.beginPath(); ctx.roundRect(-8, 10, 16, 12, 5); ctx.fill(); ctx.stroke();
    ctx.restore();
    arcadeText(`${left}/${capacity}`, rx + 116, y + 2, 32, 'center', '#fff9b8', '#ffb71c');
    return;
  }
  for (let i = 0; i < capacity; i++) {
    const dx = x - i * 28, full = i < left;
    ctx.save();
    ctx.translate(dx, y);
    // Dart foam body (vibrant Nerf orange/gold)
    ctx.fillStyle = full ? '#ff9d24' : 'rgba(255,255,255,0.12)';
    ctx.strokeStyle = full ? C.ink : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-8, -22, 16, 40, 6); ctx.fill(); ctx.stroke();
    // Gloss stripe
    if (full) {
      ctx.fillStyle = 'rgba(255,244,190,0.6)';
      ctx.beginPath(); ctx.roundRect(-5, -18, 4, 24, 2); ctx.fill();
    }
    // Black rubber Nerf tip
    ctx.fillStyle = full ? '#221c1a' : 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.roundRect(-8, 10, 16, 12, 5); ctx.fill();
    if (full) ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(now) {
  particles = particles.filter((p) => now - p.born < p.life);
  for (const p of particles) {
    const dt = now - p.born;
    const u = dt / p.life;
    const x = p.x + p.vx * dt;
    const y = p.y + p.vy * dt + (p.kind === 'dust' ? 40 : 420) * dt * dt * 0.5;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - u * u);
    ctx.translate(x, y);
    ctx.rotate(p.rot + p.vr * dt);
    if (p.kind === 'dust') {
      const r = p.r * (0.7 + u * 1.1);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(27,20,16,0.5)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (p.kind === 'star') {
      drawStarburst(0, 0, p.r * (1.1 - u * 0.4), p.r * 0.45 * (1.1 - u * 0.4), 5, p.color);
    } else {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.rect(-p.r * 0.7, -p.r * 0.45, p.r * 1.4, p.r * 0.9); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPuffs(now) {
  puffs = puffs.filter((p) => now - p.t < 0.95);
  for (const p of puffs) {
    const s = (now - p.t) / 0.95;
    const pop = s < 0.16 ? 0.4 + (s / 0.16) * 0.75 : 1.15 - (s - 0.16) * 0.25;
    ctx.save();
    if (p.kind === 'miss') {
      ctx.globalAlpha = Math.max(0, 1 - s);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6 * (1 - s * 0.6);
      ctx.beginPath(); ctx.arc(p.x, p.y, 12 + 44 * s, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      // Comic arcade starburst flash on impact
      if (s < 0.4) {
        const fs = s / 0.4;
        ctx.globalAlpha = 1 - fs;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(fs * 0.5);
        const burstScale = p.kind === 'hat' ? 0.7 + fs * 1.15 : 0.5 + fs * 0.9;
        ctx.scale(burstScale, burstScale);
        drawStarburst(0, 0, 56, 26, 9, p.kind === 'hat' ? '#ff3b30' : p.points >= 100 ? '#ff5722' : '#ffd83d');
        drawStarburst(0, 0, 34, 16, 9, '#fff9b0');
        ctx.restore();
      }
      // Crisp expanding ring
      ctx.globalAlpha = Math.max(0, 1 - s * 1.2);
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 8 * (1 - s * 0.7);
      ctx.beginPath(); ctx.arc(p.x, p.y, 16 + 78 * s, 0, Math.PI * 2); ctx.stroke();
      // Bouncing arcade callout text
      if (p.points) {
        ctx.globalAlpha = s > 0.72 ? (1 - s) / 0.28 : 1;
        const label = p.kind === 'hat'
          ? `CHILLY'S HAT! +${p.points}`
          : p.kind === 'ring' && p.ring === 0
            ? `BULLSEYE! +${p.points}`
            : p.kind === 'bonk' && p.points >= 100
              ? `BONK! +${p.points}`
              : `+${p.points}`;
        const sz = Math.round((p.kind === 'hat' ? 54 : p.points >= 100 ? 48 : 38) * pop);
        const topC = p.points >= 100 ? '#fff9a6' : '#ffffff';
        const botC = p.kind === 'hat' ? '#ff5722' : p.points >= 100 ? '#ff881a' : '#ffd038';
        arcadeText(label, p.x, p.y - 44 - 64 * s, sz, 'center', topC, botC);
      }
    }
    ctx.restore();
  }
}

function drawMascot(now) {
  const ducked = run?.ammo.ducked;
  if (ducked && duckedAt === null) { duckedAt = now; mascot = { action: 'duck', since: now }; }
  if (!ducked) duckedAt = null;
  const held = { cheer: 0.8, worried: 1.4, popUp: 0.3, duck: Infinity }[mascot.action] ?? Infinity;
  if (!ducked && now - mascot.since > held) mascot = { action: 'idle', since: now };
  const anim = penpen.anims[mascot.action];
  flat(ctx, ellipse(130, SH - 10, 56, 14), 'rgba(20, 32, 48, 0.28)');
  drawRig(ctx, penpen, { x: 130, y: SH - 12, scale: 0.52, flip: false }, sample(anim, now - mascot.since), { t: now, worried: mascot.action === 'worried' });
}

function drawSnowbank(now) {
  if (duckedAt === null) return;
  drawRig(ctx, snowbank, { x: SW / 2, y: SH - 180, scale: 1, flip: false }, sample(snowbank.anims.rise, now - duckedAt), {});
  const pulse = 1 + 0.06 * Math.sin(now * 9);
  ctx.save();
  ctx.translate(SW / 2, SH - 126);
  ctx.scale(pulse, pulse);
  arcadeText('RELOAD!', 0, 0, 78, 'center', '#fff8a8', '#ff6c1a');
  ctx.restore();
  const hint = touchMode ? 'Penpen is hiding! Tap anywhere to reload.' : 'Penpen is hiding! Press Next or Space when loaded.';
  arcadeText(hint, SW / 2, SH - 48, 30, 'center', '#ffffff', '#d6f0ff');
}

function drawStageBanner(title, stageNum, totalStages, phaseTime) {
  const enter = Math.min(1, phaseTime / 0.35);
  const scale = 0.65 + 0.35 * (1 - (1 - enter) * (1 - enter));
  ctx.save();
  ctx.translate(SW / 2, SH / 2 - 70);
  ctx.scale(scale, scale);
  // Decorative arcade ribbon backdrop
  const w = 780, h = 166;
  ctx.fillStyle = 'rgba(27, 20, 16, 0.9)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2 + 10, w, h, 34); ctx.fill();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#d93829');
  g.addColorStop(1, '#8c1d18');
  ctx.fillStyle = g;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 34); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffd84a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 26); ctx.stroke();
  const sub = stageNum === totalStages ? '★ FINAL STAGE ★' : `★ STAGE ${stageNum} OF ${totalStages} ★`;
  arcadeText(sub, 0, -40, 30, 'center', '#fff7b8', '#ffc433');
  arcadeText(title.toUpperCase(), 0, 22, 66, 'center', '#ffffff', '#ffe57a');
  ctx.restore();
}

function drawBossBar(boss) {
  const maxHp = 5;
  const pct = Math.max(0, Math.min(1, boss.hp / maxHp));
  const w = 520, h = 44, x = SW / 2 - w / 2, y = 104;
  hudPill(x - 16, y - 10, w + 32, h + 20);
  arcadeText('BOSS: KING PELICAN', SW / 2, y - 24, 26, 'center', '#ffe580', '#ff6426');
  // Empty track
  ctx.fillStyle = '#331d19';
  ctx.beginPath(); ctx.roundRect(x, y + 6, w, 28, 12); ctx.fill();
  // Health fill
  if (pct > 0) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#ff3d2e');
    g.addColorStop(0.5, '#ff901f');
    g.addColorStop(1, '#ffe14d');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x, y + 6, w * pct, 28, 12); ctx.fill();
  }
  // Segment dividers
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(x, y + 6, w, 28, 12); ctx.stroke();
  for (let i = 1; i < maxHp; i++) {
    const sx = x + (w / maxHp) * i;
    ctx.beginPath(); ctx.moveTo(sx, y + 6); ctx.lineTo(sx, y + 34); ctx.stroke();
  }
}

function drawHud(now) {
  // Top-left Player + Score arcade plate
  const scoreBounce = now - scorePopAt < 0.22 ? 1 + 0.16 * Math.sin(((now - scorePopAt) / 0.22) * Math.PI) : 1;
  hudPill(20, 16, 320, run.mode === 'practice' && run.darts ? 128 : 96);
  arcadeText(run.owner.player.toUpperCase(), 38, 42, 26, 'left', '#e0f4ff', '#9ad2f5');
  ctx.save();
  ctx.translate(38, 82);
  ctx.scale(scoreBounce, scoreBounce);
  arcadeText(`SCORE ${String(run.points).padStart(4, '0')}`, 0, 0, 38, 'left', '#fff9b8', '#ffb71c');
  ctx.restore();

  if (run.mode === 'story') {
    // Top-center Fish counter pill
    const fishBounce = now - fishPulseAt < 0.3 ? 1 + 0.18 * Math.sin(((now - fishPulseAt) / 0.3) * Math.PI) : 1;
    hudPill(SW / 2 - 135, 16, 270, 72);
    ctx.save();
    ctx.translate(SW / 2, 52);
    ctx.scale(fishBounce, fishBounce);
    drawSprite(ctx, 'props/fish.png', -66, 0, 74);
    arcadeText(`× ${run.fish}`, 26, 2, 42, 'center', '#ffffff', '#8ce8ff');
    ctx.restore();

    // Boss health bar if pelican is on stage!
    const boss = run.critters.find((c) => c.kind === 'pelican' && !c.done && c.state !== 'bonked');
    if (boss) drawBossBar(boss);

    if (run.phase === 'travel') {
      drawStageBanner(SCENE_TITLES[run.scene.backdrop] ?? '', run.sceneIndex + 1, run.level.scenes.length, run.phaseTime);
    }
  } else {
    // Practice accuracy + timer badge
    if (run.darts) arcadeText(`ACC ${Math.round((run.hits / run.darts) * 100)}%`, 38, 122, 26, 'left', '#d8ffd0', '#6fe078');
    const urgent = run.timeLeft !== null && run.timeLeft <= 10;
    hudPill(SW / 2 - 120, 16, 240, 76, urgent ? 'rgba(130,20,16,0.92)' : undefined, urgent ? 'rgba(70,10,10,0.95)' : undefined);
    const label = run.timeLeft === null ? 'FREE PLAY' : `${Math.ceil(run.timeLeft)}`;
    arcadeText(label, SW / 2, 55, run.timeLeft === null ? 34 : 56, 'center', urgent ? '#fff2a6' : '#ffffff', urgent ? '#ff4229' : '#ffd84a');
    for (const m of run.marks.slice(-30)) {
      ctx.fillStyle = m.kind === 'miss' ? 'rgba(27,20,16,0.55)' : '#1b1410';
      ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  if (run.ammo.capacity !== null) drawDarts(SW - 178, 50, run.ammo.left, run.ammo.capacity);
  else ammoTrayRect = null;
}

function drawVignette() {
  const g = ctx.createRadialGradient(SW / 2, SH / 2, SH * 0.42, SW / 2, SH / 2, SW * 0.65);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(18,12,24,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SW, SH);
}

function render(now) {
  const k = canvas.width / SW;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  if (state.screen === 'intro') {
    if (!intro.useVideo) drawIntro(ctx, now - intro.since, SW, SH);
    return;
  }
  // Screen shake transform during active play
  const shakeAge = now - shake.since;
  if (shake.amp > 0 && shakeAge < 0.22) {
    const decay = (1 - shakeAge / 0.22) * shake.amp;
    ctx.translate((Math.random() - 0.5) * 2 * decay, (Math.random() - 0.5) * 2 * decay);
  }
  ctx.fillStyle = C.paper; ctx.fillRect(-30, -30, SW + 60, SH + 60);
  const showEnd = run && (state.screen === 'results' || (state.screen === 'playing' && finishing !== null));
  if (showEnd) {
    drawEndScene(ctx, now - endSceneSince, SW, SH, {
      fish: run.mode === 'story' ? run.fish : 10,
      showBanner: state.screen !== 'results',
    });
    drawParticles(now);
    drawPuffs(now);
    drawVignette();
    return;
  }
  const showRun = run && (state.paused || state.screen === 'playing');
  if (showRun) {
    const bgOpts = { hatFalling: Boolean(run.hatFalling) };
    if (run.mode === 'story') {
      drawBackdrop(ctx, BACKDROPS[run.scene.backdrop], run.camera, SW, SH, now, bgOpts);
      run.draw(ctx, now);
      flat(ctx, ellipse(PILE[0], PILE[1] + 38, 86, 20), 'rgba(20, 36, 54, 0.28)');
      const bucketAnim = now - bucketJostleAt < 0.4 ? fishpile.anims.jostle : fishpile.anims.idle;
      const bucketT = now - bucketJostleAt < 0.4 ? now - bucketJostleAt : now;
      drawRig(ctx, fishpile, { x: PILE[0], y: PILE[1] + 40, scale: 0.85, flip: false }, sample(bucketAnim, bucketT), { fish: run.fish });
    } else {
      drawBackdrop(ctx, BACKDROPS.gallery, { x: 0, y: 0, zoom: 1 }, SW, SH, now, bgOpts);
      run.draw(ctx, now);
    }
    drawParticles(now);
    drawPuffs(now);
    drawSnowbank(now);
    drawMascot(now);
    drawVignette();
    drawHud(now);
  } else {
    drawBackdrop(ctx, BACKDROPS.shore, { x: Math.sin(now * 0.15) * 160, y: 0, zoom: 1 }, SW, SH, now);
    flat(ctx, ellipse(245, SH - 42, 118, 28), 'rgba(20, 36, 54, 0.3)');
    drawRig(ctx, penpen, { x: 245, y: SH - 45, scale: 1.15, flip: false }, sample(penpen.anims.idle, now), { t: now });
    drawVignette();
  }
}

// ---- The loop
let last = clock();
function frame() {
  const now = clock(), dt = Math.min(0.05, now - last);
  last = now;
  if (state.screen === 'intro' && !align.open && !intro.useVideo) {
    const t = now - intro.since;
    while (intro.nextCue < INTRO_CUES.length && INTRO_CUES[intro.nextCue].at <= t) {
      play(INTRO_CUES[intro.nextCue].sound);
      intro.nextCue++;
    }
    if (t >= INTRO_DURATION) dispatch({ type: 'done' });
  }
  if (run && state.screen === 'playing' && !align.open) {
    run.update(dt, now);
    for (const ev of run.takeEvents()) {
      const sound = { bonk: 'bonk', flinch: 'boing', recovered: 'slide', stolen: 'stolen', empty: 'empty', travel: 'whoosh', done: 'cheer', ring: 'ring', cutout: 'cutout', hat: 'hatBonus', hatSpawn: 'hatSpawn', bossEnter: 'bossEnter' }[ev.type];
      if (sound) play(sound, { kind: ev.kind, x: ev.x ?? lastShotX, ring: ev.ring, combo: hitStreak });
      if (ev.type === 'bonk' || ev.type === 'recovered' || ev.type === 'ring' || ev.type === 'hat') mascot = { action: 'cheer', since: now };
      if (ev.type === 'hat') triggerShake(13);
      if (ev.type === 'recovered') { fishPulseAt = now; bucketJostleAt = now; }
      if (ev.type === 'stolen') { mascot = { action: 'worried', since: now }; fishPulseAt = now; bucketJostleAt = now; triggerShake(8); }
    }
    if (run.mode === 'practice' && run.timeLeft !== null && !run.done) {
      const sec = Math.ceil(run.timeLeft);
      if (sec <= 5 && sec >= 1 && sec !== lastCountdownSec) {
        lastCountdownSec = sec;
        play('tick', { last: sec === 1 });
      }
    }
    const over = run.mode === 'story' ? run.phase === 'done' : run.done;
    if (over && finishing === null) { finishing = now; endSceneSince = now; }
    if (finishing !== null && now - finishing > 2.8) { finishing = Infinity; finish(); }
  }
  render(now);
  requestAnimationFrame(frame);
}

layout();
showScreens();
requestAnimationFrame(frame);
if (fit && !fits(fit, innerWidth, innerHeight)) banner();

// For checking the game from the browser's console.
globalThis.penpen = { get run() { return run; }, get state() { return state; }, picture: () => picture };
