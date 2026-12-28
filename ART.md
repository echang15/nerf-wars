# Art in Penpen Defense

Everything on screen is drawn in code for now. This page is for whoever replaces it with custom art later:
what you can change freely, and what the game depends on.

## The look

1950s theatrical cartoon: flat fills, bold ink outlines, squash-and-stretch, a limited palette, slapstick.
All characters are **original**. Don't copy Chilly Willy or any other existing cartoon character.
Nothing gory: a hit critter sees stars, loses a few feathers, squashes and tumbles away.

The palette and outline width live in `game/style.js`. Change them there to retune the whole game.

## Characters (`game/art/*.js`)

Each file exports one character:

```js
export default {
  name: 'gull',
  critter: true,                       // critters must have every action in CRITTER_ACTIONS (game/rig.js)
  rig: { parts: [{ name, parent, pivot: [x, y], z }], height },
  hits: [{ part, kind: 'circle', x, y, r } | { part, kind: 'capsule', x1, y1, x2, y2, r }],
  anims: { idle: { duration, loop, keys: [{ t, pose: { [part]: { x, y, rot, sx, sy } } }] }, ... },
  drawPart(ctx, partName, look) { ... },
};
```

- Character space is stage units at scale 1 (the picture is 1600 wide). The origin is on the ground under the character,
  and y points down, so "up" is negative.
- A part's `pivot` is in its parent's space. Each part is drawn centred on its own pivot. Parts draw in order of `z`.
- `look` carries `{ t, worried, carrying, hp }`, for details such as a fish in the beak.

**To replace the art:** rewrite `drawPart` (canvas paths, or `ctx.drawImage` of a picture per part, centred on the pivot).
**Keep** `rig`, `hits` and `anims` as they are, or check the game afterwards. The game scores darts against `hits`, and
moves characters with `anims`. If a new drawing is a different size, change the hit shapes to match it and run `npm test`.

`npm test` checks every character against this contract. `http://localhost:8000/art.html` shows every character playing
each of its actions; add `?hits` to see the hit shapes. New characters go in `game/art/index.js`.

## Backdrops (`game/backdrops.js`)

Each backdrop is `{ layers: [{ depth, draw(ctx, w, h, t) }], cover: [[x, y], ...] }`.

- Layers are listed far to near. `depth` 1 is the picture plane. Larger is farther away, so it slides less when the camera moves.
- `cover` lists the places critters hide behind (for example a rock or an igloo), in stage units. The level data uses them.
- Replace any layer's `draw` freely. Keep `cover` where the scene's cover is drawn.

`art.html?backdrop=shore` shows one backdrop.
