export const POINTS = { bonk: 100, quick: 50, recover: 150, fishKept: 500, quickWindow: 0.75, bullseye: [100, 50, 25], cutout: 75, flinch: 25, chillyHat: 300 };

export const storyTotal = ({ fish, points }) => fish * POINTS.fishKept + points;

export const accuracy = (hits, darts) => (darts ? hits / darts : null);
