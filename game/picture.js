// Tarp metres -> stage units. The stage is the picture: 1600 wide, origin top-left, y down.
export const STAGE_W = 1600;

export const stageSize = (venue) => ({ w: STAGE_W, h: Math.round(STAGE_W * venue.imageHeight / venue.imageWidth) });

/** x: metres right of the picture's centre; y: metres above the floor. */
export function tarpToStage(venue, x, y) {
  const { w, h } = stageSize(venue);
  return { x: (x / venue.imageWidth + 0.5) * w, y: (1 - (y - venue.imageBottom) / venue.imageHeight) * h };
}

export function inside(venue, p) {
  const { w, h } = stageSize(venue);
  return p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
}
