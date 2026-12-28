import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { stubCtx } from './stubctx.js';
import { CRITTER_ACTIONS } from '../../game/rig.js';

const dir = new URL('../../game/art/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'index.js');
const { ALL } = await import(new URL('index.js', dir));

test('the art index lists every character', () => assert.equal(ALL.length, files.length));

for (const file of files) {
  const art = (await import(new URL(file, dir))).default;
  test(`${file}: follows the art contract`, () => {
    const parts = new Set(art.rig.parts.map((p) => p.name));
    for (const p of art.rig.parts) assert.ok(p.parent === null || parts.has(p.parent), `${p.name}'s parent ${p.parent}`);
    for (const h of art.hits) assert.ok(parts.has(h.part), `hit on ${h.part}`);
    for (const [name, anim] of Object.entries(art.anims)) for (const k of anim.keys) for (const part of Object.keys(k.pose)) assert.ok(parts.has(part), `${name} moves ${part}`);
    assert.ok(art.anims.idle, 'has idle');
    if (art.critter) for (const a of CRITTER_ACTIONS) assert.ok(art.anims[a], `critter action ${a}`);
  });
  test(`${file}: every part draws`, () => {
    const ctx = stubCtx();
    for (const p of art.rig.parts) art.drawPart(ctx, p.name, { t: 0.3, carrying: true, hp: 1 });
    assert.ok(ctx.calls > 0);
  });
}
