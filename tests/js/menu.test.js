import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialMenu, menuModel, route } from '../../game/menu.js';

const base = () => initialMenu({ players: ['Mia', 'Sam'], player: 'Mia', settings: { magazine: null, reload: 8, muted: false } });
const focused = (s) => menuModel(s).filter((i) => i.enabled)[s.focus]?.id;

test('starts on the main menu with Story highlighted', () => {
  const s = base();
  assert.equal(s.screen, 'main');
  assert.equal(focused(s), 'story');
});

test('Next cycles through the items that can be chosen', () => {
  let s = base();
  const ids = menuModel(s).filter((i) => i.enabled).map((i) => i.id);
  assert.ok(!ids.includes('resume'), 'nothing to resume yet');
  for (let i = 1; i <= ids.length; i++) { s = route(s, { type: 'next' }); assert.equal(focused(s), ids[i % ids.length]); }
});

test('Back on Story starts the story', () => {
  const s = route(base(), { type: 'back' });
  assert.equal(s.screen, 'playing');
  assert.deepEqual(s.action, { type: 'start', mode: 'story' });
});

test('choosing a practice layout starts practice', () => {
  const s = route(base(), { type: 'choose', id: 'practice:moving' });
  assert.deepEqual(s.action, { type: 'start', mode: 'practice', layout: 'moving' });
});

test('Next player on the results screen goes to who\'s shooting', () => {
  let s = route(base(), { type: 'back' });
  s = route(s, { type: 'finished' });
  assert.equal(s.screen, 'results');
  s = route(s, { type: 'choose', id: 'nextPlayer' });
  assert.equal(s.screen, 'players');
});

test('a dart in a menu or on the results screen changes nothing', () => {
  const m = base();
  assert.deepEqual(route(m, { type: 'hit' }), m);
  const r = route(route(route(m, { type: 'back' }), { type: 'finished' }), { type: 'noop' });
  assert.deepEqual(route(r, { type: 'hit' }), r);
});

test('the menu during play pauses, and Resume goes back', () => {
  let s = route(base(), { type: 'back' });
  s = route(s, { type: 'menu' });
  assert.equal(s.screen, 'main');
  assert.equal(s.paused, true);
  assert.equal(focused(s), 'resume');
  s = route(s, { type: 'back' });
  assert.equal(s.screen, 'playing');
  assert.deepEqual(s.action, { type: 'resume' });
});

test('settings cycle the magazine size', () => {
  let s = route(base(), { type: 'choose', id: 'settings' });
  s = route(s, { type: 'choose', id: 'magazine' });
  assert.equal(s.settings.magazine, 6);
  assert.ok(menuModel(s).find((i) => i.id === 'magazine').label.includes('6'));
  assert.deepEqual(s.action, { type: 'settings' });
});

test('picking a player', () => {
  let s = route(base(), { type: 'choose', id: 'players' });
  s = route(s, { type: 'choose', id: 'player:Sam' });
  assert.equal(s.player, 'Sam');
  assert.equal(s.screen, 'main');
  assert.deepEqual(s.action, { type: 'player', name: 'Sam' });
});
