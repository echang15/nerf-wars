// The menus as plain state, so they can be driven by the clicker, the keyboard or the mouse.
// Clicker: Next moves the highlight, Back chooses. route() returns a new state; `action` says what the game should do.
import { PRESETS } from './difficulty.js';
import { LAYOUT_LABELS } from './layouts.js';

export const MAGAZINES = [null, 6, 10, 12, 18, 30];
export const RELOADS = [5, 6, 8, 10, 12, 15];

export const initialMenu = ({ players = [], player = null, settings = { magazine: null, reload: 8, muted: false, practiceTime: 60 } } = {}) =>
  ({ screen: player ? 'main' : 'players', focus: 0, paused: false, players, player, settings, action: null });

export function menuModel(s) {
  const item = (id, label, enabled = true) => ({ id, label, enabled });
  switch (s.screen) {
    case 'main': return [
      item('resume', 'Resume', s.paused), item('end', 'End and see results', s.paused), item('quit', 'Quit game', s.paused), item('story', 'Story'),
      ...Object.entries(LAYOUT_LABELS).map(([k, l]) => item(`practice:${k}`, `Practice: ${l.toLowerCase()}`)),
      item('players', `Who's shooting: ${s.player ?? 'nobody yet'}`), item('difficulty', `Difficulty: ${PRESETS[s.difficulty]?.label ?? PRESETS.little.label}`), item('settings', 'Settings'), item('intro', 'Watch intro')];
    case 'players': return [...s.players.map((n) => item(`player:${n}`, n)), item('player:Guest', 'Guest'), item('add', 'Add a player'), item('back', 'Back', !!s.player)];
    case 'difficulty': return [...Object.entries(PRESETS).map(([k, p]) => item(`difficulty:${k}`, p.label)), item('back', 'Back')];
    case 'settings': return [
      item('magazine', `Darts per magazine: ${s.settings.magazine ?? 'unlimited'}`), item('reload', `Reload time: ${s.settings.reload} s`),
      item('practiceTime', `Practice: ${s.settings.practiceTime === null ? 'free play' : '60 s'}`),
      item('lineup', 'Line up the picture'), item('mute', s.settings.muted ? 'Sound: off' : 'Sound: on'), item('back', 'Back')];
    case 'results': return [item('again', 'Play again'), item('nextPlayer', 'Next player'), item('menu', 'Menu')];
    default: return [];
  }
}

const go = (s, screen, extra = {}) => ({ ...s, screen, focus: 0, action: null, ...extra });
const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];

function choose(s, id) {
  const at = id.indexOf(':'), kind = at < 0 ? id : id.slice(0, at), arg = at < 0 ? undefined : id.slice(at + 1);
  switch (kind) {
    case 'resume': return go(s, 'playing', { paused: false, action: { type: 'resume' } });
    case 'end': return go(s, 'playing', { paused: false, action: { type: 'end' } });
    case 'quit': return go(s, 'main', { paused: false, action: { type: 'quit' } });
    case 'story': return go(s, 'playing', { paused: false, last: { type: 'start', mode: 'story' }, action: { type: 'start', mode: 'story' } });
    case 'practice': { const a = { type: 'start', mode: 'practice', layout: arg }; return go(s, 'playing', { paused: false, last: a, action: a }); }
    case 'players': return go(s, 'players');
    case 'difficulty': return arg ? go(s, 'main', { paused: false, action: { type: 'difficulty', name: arg } }) : go(s, 'difficulty');
    case 'settings': return go(s, 'settings');
    case 'intro': return go(s, 'intro', { action: { type: 'intro' } });
    case 'player': return go(s, 'main', { player: arg, paused: false, action: { type: 'player', name: arg } });
    case 'add': return { ...s, action: { type: 'addPlayer' } };
    case 'back': case 'menu': return go(s, 'main');
    case 'again': return go(s, 'playing', { action: s.last });
    case 'nextPlayer': return go(s, 'players');
    case 'magazine': return { ...s, settings: { ...s.settings, magazine: next(MAGAZINES, s.settings.magazine) }, action: { type: 'settings' } };
    case 'reload': return { ...s, settings: { ...s.settings, reload: next(RELOADS, s.settings.reload) }, action: { type: 'settings' } };
    case 'practiceTime': return { ...s, settings: { ...s.settings, practiceTime: s.settings.practiceTime === null ? 60 : null }, action: { type: 'settings' } };
    case 'mute': return { ...s, settings: { ...s.settings, muted: !s.settings.muted }, action: { type: 'settings' } };
    case 'lineup': return { ...s, action: { type: 'lineup' } };
    default: return s;
  }
}

export function route(s, event) {
  if (s.screen === 'intro') {
    if (event.type === 'skip' || event.type === 'done' || event.type === 'back' || event.type === 'next' || event.type === 'menu') return go(s, 'main');
    return s;
  }
  const enabled = menuModel(s).filter((i) => i.enabled);
  switch (event.type) {
    case 'next': if (s.screen === 'results') return choose({ ...s, action: null }, 'nextPlayer'); // the clicker's Next hands over in one press
    // falls through: elsewhere Next moves the highlight
    case 'move': return enabled.length ? { ...s, focus: (s.focus + 1) % enabled.length, action: null } : s;
    case 'back': return enabled[s.focus] ? choose({ ...s, action: null }, enabled[s.focus].id) : s;
    case 'choose': return menuModel(s).some((i) => i.id === event.id && i.enabled) ? choose({ ...s, action: null }, event.id) : s;
    case 'menu': return s.screen === 'playing' ? go(s, 'main', { paused: true }) : go(s, 'main');
    case 'finished': return go(s, 'results', { paused: false, focus: 1 }); // Next player: hand-over is one press
    case 'players': return { ...s, players: event.players, action: null };
    default: return s;
  }
}
