// Penpen Defense: the game loop, drawing, input, and the screens around a run.
import { lay, fits } from './screen.js';
import { command } from './clicker.js';
import { stageSize, tarpToStage } from './picture.js';
import { connect } from './net.js';
import { initialMenu, menuModel, route } from './menu.js';
import { createAlign } from './align.js';
import { play, setMuted } from './audio.js';
import { loadScores, addPlayer, setDifficulty, saveResult, GUEST } from './players.js';
import { preset, PRESETS } from './difficulty.js';
import { StoryRun } from './story.js';
import { PracticeRound } from './practice.js';
import { journey } from './levels/journey.js';
import { BACKDROPS, drawBackdrop } from './backdrops.js';
import { PILE } from './level.js';
import { draw as drawRig, sample } from './rig.js';
import { PALETTE as C } from './style.js';
import penpen from './art/penpen.js';
import fishpile from './art/fishpile.js';
import snowbank from './art/snowbank.js';

const $ = (id) => document.getElementById(id);
const store = (k, v) => { try { return v === undefined ? JSON.parse(localStorage.getItem('penpen.' + k)) : localStorage.setItem('penpen.' + k, JSON.stringify(v)); } catch { return null; } };
const clock = () => performance.now() / 1000;
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const venue = await fetch('/api/venue').then((r) => r.json());
const { w: SW, h: SH } = stageSize(venue), ASPECT = SW / SH;
const canvas = $('view'), ctx = canvas.getContext('2d');
const SCENE_TITLES = { shore: 'The shore', fishingHole: 'The fishing hole', woods: 'The snowy woods', village: 'The igloo village', iceberg: 'The big iceberg' };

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
let state = initialMenu({ players: playerNames(), player: savedPlayer && (savedPlayer === GUEST || scores.players[savedPlayer]) ? savedPlayer : null, settings: store('settings') ?? { magazine: null, reload: 8, muted: false } });
state = { ...state, difficulty: difficultyOf(state.player) };
setMuted(state.settings.muted);
let run = null, puffs = [], mascot = { action: 'idle', since: 0 }, duckedAt = null, finishing = null, online = true, cameraOnline = true;

function difficultyOf(name) { return (name && scores.players[name]?.difficulty) || store('guestDifficulty') || 'little'; }

// ---- Menus
function dispatch(event) {
  state = route(state, event);
  const a = state.action;
  if (a) act(a);
  showScreens();
}

function act(a) {
  if (a.type === 'start') startRun(a);
  else if (a.type === 'player') { store('player', a.name); state = { ...state, difficulty: difficultyOf(a.name) }; }
  else if (a.type === 'difficulty') { state = { ...state, difficulty: a.name }; if (state.player === GUEST || !state.player) store('guestDifficulty', a.name); else setDifficulty(state.player, a.name).then((d) => d && (scores = d)); }
  else if (a.type === 'settings') { store('settings', state.settings); setMuted(state.settings.muted); }
  else if (a.type === 'lineup') align.show();
  else if (a.type === 'end') { if (run && finishing !== Infinity) { finishing = Infinity; finish(); } }
  else if (a.type === 'addPlayer') { $('addForm').hidden = false; $('newName').value = ''; $('newName').focus(); }
}

function startRun(a) {
  const d = preset(state.difficulty), opts = { capacity: state.settings.magazine, reloadSeconds: state.settings.reload };
  run = a.mode === 'story' ? new StoryRun(journey, d, opts) : new PracticeRound(a.layout, d, { ...opts, seconds: state.settings.practiceTime === null ? null : 60 });
  run.mode = a.mode; run.player = state.player ?? GUEST; run.difficulty = state.difficulty; // the result belongs to who started the run
  puffs = []; duckedAt = null; finishing = null; mascot = { action: 'idle', since: clock() };
  play('whoosh');
}

const TITLES = { main: 'Penpen Defense', players: "Who's shooting?", difficulty: 'How hard?', settings: 'Settings' };
function showScreens() {
  const menu = TITLES[state.screen] !== undefined;
  $('menu').hidden = !menu; $('results').hidden = state.screen !== 'results';
  if (menu) {
    $('menuTitle').textContent = TITLES[state.screen];
    const enabled = menuModel(state).filter((i) => i.enabled), focusId = enabled[state.focus]?.id;
    $('items').replaceChildren(...menuModel(state).map((i) => {
      const b = document.createElement('button');
      b.textContent = i.label; b.disabled = !i.enabled; b.classList.toggle('focus', i.id === focusId);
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
  const res = run.results(), mode = run.mode, name = run.player, difficulty = run.difficulty;
  const result = mode === 'story'
    ? { score: res.total, fish: res.fish, accuracy: res.accuracy ?? 0, darts: res.darts, hits: res.hits }
    : { score: res.points, accuracy: res.accuracy ?? 0, darts: res.darts, hits: res.hits };
  dispatch({ type: 'finished' });
  $('results').innerHTML = '';
  const { bests } = await saveResult(name, mode, difficulty, result);
  const best = (f) => (bests.includes(f) ? ' <span class="best">New best!</span>' : '');
  const pct = (a) => (a == null ? '–' : `${Math.round(a * 100)}%`);
  const cm = (u) => `${Math.round((u * venue.imageWidth) / SW * 100)} cm`;
  const rows = mode === 'story'
    ? [['Fish saved', `${res.fish} of ${journey.fish}${best('fish')}`], ['Critters bonked', res.hits], ['Darts', res.darts], ['Accuracy', pct(res.accuracy) + best('accuracy')], ['Score', res.total + best('score')]]
    : [['Score', res.points + best('score')], ['Hits', `${res.hits} of ${res.darts}`], ['Accuracy', pct(res.accuracy) + best('accuracy')],
      ...(res.averageOffset ? [['Bullseye darts land', `${cm(Math.abs(res.averageOffset.dx))} ${res.averageOffset.dx < 0 ? 'left' : 'right'}, ${cm(Math.abs(res.averageOffset.dy))} ${res.averageOffset.dy < 0 ? 'high' : 'low'}`]] : [])];
  $('results').innerHTML = `<h1>${mode === 'story' ? (res.fish >= journey.fish / 2 ? 'Fish saved!' : 'Phew, home at last!') : 'Practice done!'}</h1>
    <div>${escapeHtml(name)}, ${PRESETS[difficulty].label}</div>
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
  puffs.push({ ...point, t: clock(), kind: r.kind, points: r.points });
  if (r.kind === 'miss') play('plop');
}

function onCameraHit({ x, y, age }) { shoot(tarpToStage(venue, x, y), clock() - age - venue.displayLag); }

$('stage').addEventListener('pointerdown', (e) => {
  if (state.screen !== 'playing' || !picture) return;
  const [u, v] = picture.at(e.clientX, e.clientY);
  shoot({ x: u * SW, y: v * SH }, clock());
});

function reload() {
  if (!run) return;
  const was = run.ammo.ducked;
  run.ammo.reload();
  if (was) { mascot = { action: 'popUp', since: clock() }; }
  play('reload');
}

// ---- Keys and clicker
const align = createAlign({ aspect: ASPECT, getFit: () => fit, setFit: (f) => { fit = f; layout(); }, save: (f) => fetch('/api/screen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f ?? { quad: null }) }), say });

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') $('addForm').hidden = true; return; }
  const cmd = command(e);
  if (align.key(e, cmd)) { e.preventDefault(); return; }
  if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); return; }
  if (e.key === 'l' || e.key === 'L') { align.show(); return; }
  if (e.key === 'm' || e.key === 'M') { state = { ...state, settings: { ...state.settings, muted: !state.settings.muted } }; act({ type: 'settings' }); showScreens(); return; }
  if (state.screen === 'playing') {
    if (cmd === 'next' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); reload(); }
    else if (cmd === 'back' || cmd === 'menu' || e.key === 'Escape') dispatch({ type: 'menu' });
    return;
  }
  // In menus: the clicker's Next moves and Back chooses; on a keyboard, arrows and Tab move, Enter and Space choose.
  if (cmd === 'next') { e.preventDefault(); dispatch({ type: 'next' }); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'Tab') { e.preventDefault(); dispatch({ type: 'move' }); }
  else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); const n = menuModel(state).filter((i) => i.enabled).length; for (let i = 0; i < n - 1; i++) state = route(state, { type: 'move' }); showScreens(); }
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

connect({ url: `ws://${location.host}/ws`, onHit: onCameraHit, onScreen: (s) => { if (!align.open) { fit = s; layout(); } }, onStatus: (s) => { online = s === 'online'; banner(); }, onCamera: (c) => { cameraOnline = c !== false; banner(); } });

// ---- Drawing
function outlined(text, x, y, size, align = 'left', fill = C.paper) {
  ctx.font = `700 ${size}px "Cooper Black", "Bookman Old Style", Georgia, serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = size / 6; ctx.strokeStyle = C.ink; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

function drawDarts(x, y, left, capacity) {
  for (let i = 0; i < capacity; i++) {
    const dx = x - i * 26, full = i < left;
    ctx.fillStyle = full ? C.beak : 'rgba(27,20,16,0.25)'; ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(dx - 8, y - 26, 16, 44, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = full ? C.ink : 'rgba(27,20,16,0.25)'; ctx.beginPath(); ctx.roundRect(dx - 8, y + 10, 16, 12, 5); ctx.fill();
  }
}

function drawPuffs(now) {
  puffs = puffs.filter((p) => now - p.t < 0.9);
  for (const p of puffs) {
    const s = (now - p.t) / 0.9;
    ctx.globalAlpha = 1 - s; ctx.strokeStyle = p.kind === 'miss' ? C.snow : C.star; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(p.x, p.y, 14 + 60 * s, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    if (p.points) outlined(p.kind === 'bonk' && p.points >= 100 ? `BONK! +${p.points}` : `+${p.points}`, p.x, p.y - 40 - 50 * s, 40, 'center', C.gold);
    ctx.globalAlpha = 1;
  }
}

function drawMascot(now) {
  const ducked = run?.ammo.ducked;
  if (ducked && duckedAt === null) { duckedAt = now; mascot = { action: 'duck', since: now }; }
  if (!ducked) duckedAt = null;
  const held = { cheer: 0.8, worried: 1.4, popUp: 0.3, duck: Infinity }[mascot.action] ?? Infinity;
  if (!ducked && now - mascot.since > held) mascot = { action: 'idle', since: now };
  const anim = penpen.anims[mascot.action];
  drawRig(ctx, penpen, { x: 130, y: SH - 8, scale: 0.5, flip: false }, sample(anim, now - mascot.since), { t: now, worried: mascot.action === 'worried' });
}

function drawSnowbank(now) {
  if (duckedAt === null) return;
  drawRig(ctx, snowbank, { x: SW / 2, y: SH - 180, scale: 1, flip: false }, sample(snowbank.anims.rise, now - duckedAt), {});
  outlined('Reload!', SW / 2, SH - 120, 70, 'center', C.gold);
  outlined('Penpen is hiding. Press Next when the blaster is loaded.', SW / 2, SH - 50, 30, 'center');
}

function drawHud(now) {
  outlined(run.player, 30, 40, 36);
  if (run.mode === 'story') {
    outlined(`Score ${run.points}`, 30, 90, 40, 'left', C.gold);
    outlined(`Fish ${run.fish}`, SW / 2, 40, 40, 'center');
    if (run.phase === 'travel') outlined(SCENE_TITLES[run.scene.backdrop] ?? '', SW / 2, SH / 2 - 80, 90, 'center', C.gold);
  } else {
    outlined(`Score ${run.points}`, 30, 90, 40, 'left', C.gold);
    outlined(run.timeLeft === null ? 'Free play' : `${Math.ceil(run.timeLeft)}`, SW / 2, 50, run.timeLeft === null ? 44 : 64, 'center');
    if (run.darts) outlined(`Accuracy ${Math.round((run.hits / run.darts) * 100)}%`, 30, 140, 34);
    for (const m of run.marks.slice(-30)) { ctx.fillStyle = m.kind === 'miss' ? 'rgba(27,20,16,0.5)' : C.ink; ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, Math.PI * 2); ctx.fill(); }
  }
  if (run.ammo.capacity !== null) drawDarts(SW - 40, 50, run.ammo.left, run.ammo.capacity);
}

function render(now) {
  const k = canvas.width / SW;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, SW, SH);
  const showRun = run && (state.paused || state.screen === 'playing' || state.screen === 'results');
  if (showRun) {
    if (run.mode === 'story') {
      drawBackdrop(ctx, BACKDROPS[run.scene.backdrop], run.camera, SW, SH, now);
      run.draw(ctx, now);
      drawRig(ctx, fishpile, { x: PILE[0], y: PILE[1] + 40, scale: 0.8, flip: false }, sample(fishpile.anims.idle, now), { fish: run.fish });
    } else {
      drawBackdrop(ctx, BACKDROPS.gallery, { x: 0, y: 0, zoom: 1 }, SW, SH, now);
      run.draw(ctx, now);
    }
    drawPuffs(now);
    drawSnowbank(now);
    drawMascot(now);
    drawHud(now);
  } else {
    drawBackdrop(ctx, BACKDROPS.shore, { x: Math.sin(now * 0.15) * 200, y: 0, zoom: 1 }, SW, SH, now);
    drawRig(ctx, penpen, { x: 250, y: SH - 40, scale: 1.1, flip: false }, sample(penpen.anims.idle, now), { t: now });
  }
}

// ---- The loop
let last = clock();
function frame() {
  const now = clock(), dt = Math.min(0.05, now - last);
  last = now;
  if (run && state.screen === 'playing' && !align.open) {
    run.update(dt, now);
    for (const ev of run.takeEvents()) {
      const sound = { bonk: 'bonk', flinch: 'boing', recovered: 'slide', stolen: 'stolen', empty: 'empty', travel: 'whoosh', done: 'cheer', ring: 'ring', cutout: 'bonk' }[ev.type];
      if (sound) play(sound);
      if (ev.type === 'bonk' || ev.type === 'recovered' || ev.type === 'ring') mascot = { action: 'cheer', since: now };
      if (ev.type === 'stolen') mascot = { action: 'worried', since: now };
    }
    const over = run.mode === 'story' ? run.phase === 'done' : run.done;
    if (over && finishing === null) finishing = now;
    if (finishing !== null && now - finishing > 1.5) { finishing = Infinity; finish(); }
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
