// Players and their bests, kept by the server in data/scores.json.
const post = (path, body) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => {
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.statusText);
  return d;
});

export const GUEST = 'Guest';

export async function loadScores() {
  try { return await (await fetch('/api/scores')).json(); } catch { return { players: {} }; }
}
export const addPlayer = (name) => post('/api/scores/player', { name });
export const setDifficulty = (name, difficulty) => (name === GUEST ? Promise.resolve(null) : post('/api/scores/difficulty', { name, difficulty }));
export const saveResult = (name, mode, difficulty, result) => (name === GUEST ? Promise.resolve({ bests: [] }) : post('/api/scores/result', { name, mode, difficulty, result }).catch(() => ({ bests: [] })));
