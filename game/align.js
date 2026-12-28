// Lining the picture up with the four tape marks on the tarp: drag the gold frame's corners, or move them with the
// arrow keys (Tab or the clicker's Next picks the corner). Saved to the server 0.4 s after the last change.
import { plain } from './screen.js';

const NAMES = ['top left', 'top right', 'bottom right', 'bottom left'];

export function createAlign({ aspect, getFit, setFit, save, say }) {
  let svg = null, quad = null, corner = 0, timer = null, dragging = false;

  const draw = () => {
    if (!svg) return;
    const W = innerWidth, H = innerHeight, pts = quad.map(([x, y]) => [x * W, y * H]);
    svg.innerHTML = `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#e8b33c" stroke-width="4"/>` +
      pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === corner ? 22 : 14}" fill="${i === corner ? '#e8b33c' : 'none'}" stroke="#e8b33c" stroke-width="4"/>`).join('');
    say(`Line up the picture: moving the ${NAMES[corner]} corner. Arrows move it (Shift for big steps), Tab or Next picks the next corner, L or Esc when done.`);
  };
  const changed = () => {
    setFit({ quad: quad.map((p) => [...p]), size: [innerWidth, innerHeight] });
    clearTimeout(timer); timer = setTimeout(() => save(getFit()), 400);
    draw();
  };
  const pointer = (e) => {
    const p = [e.clientX / innerWidth, e.clientY / innerHeight];
    if (e.type === 'pointerdown') { corner = quad.reduce((b, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(quad[b][0] - p[0], quad[b][1] - p[1]) ? i : b), 0); dragging = true; }
    if (e.type === 'pointerup') dragging = false;
    if (dragging) { quad[corner] = p; changed(); } else draw();
  };

  return {
    get open() { return !!svg; },
    show() {
      if (svg) return;
      const fit = getFit();
      quad = fit && fit.size[0] === innerWidth && fit.size[1] === innerHeight ? fit.quad.map((p) => [...p]) : plain(aspect, innerWidth, innerHeight);
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'align';
      for (const t of ['pointerdown', 'pointermove', 'pointerup']) svg.addEventListener(t, pointer);
      document.body.append(svg);
      draw();
    },
    hide() { svg?.remove(); svg = null; clearTimeout(timer); if (quad) save(getFit()); say(''); },
    reset() { quad = plain(aspect, innerWidth, innerHeight); changed(); },
    /** Returns true if it used the key. */
    key(e, command) {
      if (!svg) return false;
      const step = e.shiftKey ? 0.01 : 0.002, moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) { quad[corner] = [quad[corner][0] + moves[e.key][0], quad[corner][1] + moves[e.key][1]]; changed(); return true; }
      if (e.key === 'Tab' || command === 'next') { corner = (corner + 1) % 4; draw(); e.preventDefault?.(); return true; }
      if (e.key === 'Escape' || e.key === 'l' || e.key === 'L' || command === 'back' || command === 'menu') { this.hide(); return true; }
      if (e.key === 'r' || e.key === 'R') { this.reset(); return true; }
      return true; // nothing else while lining up
    },
  };
}
