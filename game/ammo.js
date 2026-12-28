// Rounds left in the blaster. When it's empty Penpen ducks behind the snowbank until the reload time is up or Next is pressed.
export class Ammo {
  constructor({ capacity = null, reloadSeconds = 8 } = {}) {
    this.capacity = capacity; this.reloadSeconds = reloadSeconds;
    this.count = capacity ?? Infinity; this.duckedFor = null;
  }

  get left() { return this.count; }
  get ducked() { return this.duckedFor !== null; }

  /** A dart landed. False if Penpen is ducking (it doesn't count). */
  fire() {
    if (this.ducked) return false;
    this.count--;
    if (this.count <= 0 && this.capacity !== null) { this.count = 0; this.duckedFor = 0; }
    return true;
  }

  reload() { this.count = this.capacity ?? Infinity; this.duckedFor = null; }

  update(dt) {
    if (!this.ducked) return;
    this.duckedFor += dt;
    if (this.duckedFor >= this.reloadSeconds - 1e-9) this.reload();
  }
}
