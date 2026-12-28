// Practice target layouts, in stage units (the picture is 1600 x 900). size is the target's radius at Big kid.
const bull = (x, y, size = 90, motion = null) => ({ kind: 'bullseye', x, y, size, motion });
const cut = (critter, x, y, motion = null) => ({ kind: 'cutout', critter, x, y, size: 80, motion });

export const LAYOUTS = {
  // The centre bullseye is the calibration check: a dart at its centre should mark at its centre.
  still: [bull(800, 450), bull(260, 220, 75), bull(1340, 220, 75), bull(300, 690, 75), bull(1300, 690, 75)],
  moving: [
    bull(800, 230, 80, { type: 'slide', span: 420, period: 4 }),
    cut('gull', 800, 560, { type: 'slide', span: 520, period: 5.5 }),
    cut('fox', 300, 700, { type: 'pop', up: 2, down: 1.5 }),
    cut('seal', 1300, 700, { type: 'pop', up: 1.6, down: 1.8 }),
    bull(1300, 330, 70, { type: 'swing', angle: 0.6, period: 3 }),
  ],
  mixed: [
    bull(800, 450), cut('puffin', 250, 650), bull(1350, 250, 70),
    cut('gull', 800, 180, { type: 'slide', span: 500, period: 5 }),
    cut('fox', 1300, 700, { type: 'pop', up: 2, down: 1.5 }),
    bull(320, 300, 70, { type: 'swing', angle: 0.5, period: 3.4 }),
  ],
};
export const LAYOUT_LABELS = { still: 'Still targets', moving: 'Moving targets', mixed: 'Mixed' };
