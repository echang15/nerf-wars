// How hard the critters and targets are. "Little kid" is tuned so an 8-year-old 4-8 ft from the tarp saves most of the fish.
export const PRESETS = {
  little: { label: 'Little kid', critterSpeed: 0.6, exposed: 2.5, atOnce: 2, pad: 0.35, targetScale: 1.4, targetSpeed: 0.5 },
  big: { label: 'Big kid', critterSpeed: 1.0, exposed: 1.6, atOnce: 3, pad: 0.2, targetScale: 1.0, targetSpeed: 1.0 },
  grownup: { label: 'Grown-up', critterSpeed: 1.4, exposed: 1.0, atOnce: 5, pad: 0.1, targetScale: 0.75, targetSpeed: 1.6 },
};
// critterSpeed: times each critter's base speed. exposed: seconds a critter stays out at cover before hiding.
// atOnce: most critters on screen. pad: how much bigger than drawn a hit counts. targetScale, targetSpeed: practice targets.

export const preset = (name) => ({ name, ...(PRESETS[name] ?? PRESETS.big) });
