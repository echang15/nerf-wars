// Players and their bests, kept by the server in data/scores.json, or in localStorage for the static browser demo.
const STORAGE_KEY = 'penpen.demoScores';
const DIFFICULTIES = new Set(['little', 'big', 'grownup']);
const COUNTS = new Set(['darts', 'hits']);

let localMode = false;

export const GUEST = 'Guest';

export function setLocalMode(enabled) { localMode = Boolean(enabled); }

function readLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.players === 'object') return parsed;
    }
  } catch { /* ignore storage errors */ }
  return { players: {} };
}

function writeLocal(doc) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(doc)); } catch { /* ignore */ }
  return doc;
}

function cleanName(name) {
  const n = String(name ?? '').trim();
  if (n.length < 1 || n.length > 20) throw new Error('A name needs 1 to 20 letters.');
  return n;
}

const post = (path, body) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => {
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.statusText);
  return d;
});

export async function loadScores() {
  if (localMode) return readLocal();
  try {
    const r = await fetch('/api/scores');
    if (!r.ok) throw new Error(r.statusText);
    return await r.json();
  } catch {
    localMode = true;
    return readLocal();
  }
}

export async function addPlayer(name) {
  if (!localMode) return post('/api/scores/player', { name });
  const n = cleanName(name);
  const doc = readLocal();
  if (n !== GUEST && !doc.players[n]) doc.players[n] = { difficulty: 'little', bests: {} };
  return writeLocal(doc);
}

export async function setDifficulty(name, difficulty) {
  if (name === GUEST) return null;
  if (!localMode) return post('/api/scores/difficulty', { name, difficulty });
  if (!DIFFICULTIES.has(difficulty)) throw new Error('Unknown difficulty.');
  const n = cleanName(name);
  const doc = readLocal();
  if (!doc.players[n]) doc.players[n] = { difficulty: 'little', bests: {} };
  doc.players[n].difficulty = difficulty;
  return writeLocal(doc);
}

export async function saveResult(name, mode, difficulty, result) {
  if (name === GUEST) return { bests: [] };
  if (!localMode) return post('/api/scores/result', { name, mode, difficulty, result }).catch(() => ({ bests: [] }));
  const n = cleanName(name);
  const doc = readLocal();
  if (!doc.players[n]) doc.players[n] = { difficulty: 'little', bests: {} };
  const byMode = (doc.players[n].bests[mode] ??= {});
  const bests = (byMode[difficulty] ??= {});
  const beaten = [];
  for (const [field, value] of Object.entries(result)) {
    if (COUNTS.has(field) || typeof value !== 'number') continue;
    if (field === 'accuracy' && (result.darts ?? 0) < 10) continue;
    if (!(field in bests) || value > bests[field]) {
      bests[field] = value;
      beaten.push(field);
    }
  }
  writeLocal(doc);
  return { bests: beaten };
}
