// What was on screen a moment ago, so a dart is tested against the picture it was aimed at.
export class History {
  constructor(seconds = 0.5) { this.seconds = seconds; this.snaps = []; }

  push(t, shapes) {
    this.snaps.push({ t, shapes });
    while (this.snaps.length > 1 && this.snaps[0].t < t - this.seconds) this.snaps.shift();
  }

  /** The latest snapshot at or before t. Older than all of them: the oldest, so a late dart still counts. */
  at(t) {
    if (!this.snaps.length) return [];
    for (let i = this.snaps.length - 1; i >= 0; i--) if (this.snaps[i].t <= t) return this.snaps[i].shapes;
    return this.snaps[0].shapes;
  }
}
