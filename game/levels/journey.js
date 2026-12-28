// Penpen's journey: five scenes, about three minutes. Critters come in, hide behind cover, and go for the fish at the bottom.
// Cover points match each backdrop's `cover` in backdrops.js.
const cam = (x, zoom = 1) => ({ x, y: 0, zoom });
const travel = (from, to) => ({ seconds: 2.5, from: cam(from), to: cam(to) });
const s = (kind, at, from, cover = [], extra = {}) => ({ kind, at, plan: { from, cover, ...extra } });

const SKY_L = [-150, -120], SKY_R = [1750, -120], SKY_M = [700, -150], LEFT = [-160, 700], RIGHT = [1760, 700];

export const journey = {
  title: "Penpen's fishing trip",
  fish: 10,
  scenes: [
    { id: 'shore', backdrop: 'shore', travel: travel(-400, 0), waves: [
      { spawns: [s('gull', 0, SKY_L), s('gull', 2, SKY_R), s('gull', 4, SKY_M)] },
      { spawns: [s('gull', 0, SKY_R, [[1150, 560]]), s('gull', 1.5, SKY_L, [[420, 580]]), s('gull', 3, SKY_M), s('gull', 4, SKY_R)] },
    ] },
    { id: 'fishingHole', backdrop: 'fishingHole', travel: travel(-400, 0), waves: [
      { spawns: [s('seal', 0, [380, 720]), s('seal', 2, [1220, 720]), s('gull', 3, SKY_L)] },
      { spawns: [s('seal', 0, [1220, 720]), s('seal', 1, [380, 720]), s('gull', 2, SKY_R), s('seal', 4, [800, 640])] },
    ] },
    { id: 'woods', backdrop: 'woods', travel: travel(-400, 0), waves: [
      { spawns: [s('fox', 0, LEFT, [[330, 700], [620, 720]]), s('puffin', 2, RIGHT, [[1230, 700]]), s('puffin', 3, RIGHT)] },
      { spawns: [s('fox', 0, RIGHT, [[1230, 700], [980, 720]]), s('fox', 2, LEFT, [[330, 700]]), s('puffin', 3, SKY_R)] },
    ] },
    { id: 'village', backdrop: 'village', travel: travel(-400, 0), waves: [
      { spawns: [s('fox', 0, LEFT, [[360, 690]]), s('gull', 1, SKY_R), s('seal', 2, [1250, 760]), s('puffin', 3, RIGHT, [[1240, 690]])] },
      { spawns: [s('puffin', 0, LEFT), s('puffin', 0.6, LEFT), s('puffin', 1.2, LEFT), s('gull', 2, SKY_M), s('fox', 3, RIGHT, [[1240, 690], [800, 600]])] },
    ] },
    { id: 'iceberg', backdrop: 'iceberg', travel: travel(-400, 0), waves: [
      { spawns: [s('puffin', 0, RIGHT, [[1200, 620]]), s('gull', 1, SKY_L), s('puffin', 2, LEFT, [[400, 620]])] },
      { spawns: [s('pelican', 0, [1760, 520], [[1200, 620], [400, 620]]), s('puffin', 3, LEFT), s('gull', 5, SKY_R)] },
    ] },
  ],
};
