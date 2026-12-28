/* A fast webcam (60 or 100 pictures a second) sends the same movement in smaller steps, but every step carries the same shake from the tracking.
   Speeds worked out from one picture to the next then jump about: swings set off and are taken back, a still hand never looks still.
   So the pictures are put together into about 30 a second, the speed the readers were made for, and the shake averages out. A 30 a second camera passes straight through.
   Copy unchanged into other webcam games. The hand pointer has a filter of its own and should get every picture */
const FULL = .026; /* seconds: just under one step of a 30 a second camera */
export class Steady {
  constructor() { this.reset(); }
  reset() { this.a = []; this.last = null; }
  /* one camera picture. Returns { t, lm, wl } when there is something to read, or null while more are being collected */
  push(t, lm, wl) {
    if (!lm) { this.reset(); return { t, lm: null, wl: null }; }
    if (this.last !== null && (t <= this.last || t - this.last > .3)) this.reset();
    this.a.push({ t, lm, wl }); if (this.last !== null && t - this.last < FULL) return null;
    const a = this.a, n = a.length; this.a = []; this.last = t; if (n === 1) return a[0];
    const mid = k => a[0][k].map((_, i) => { const o = { x: 0, y: 0, z: 0, visibility: 0 }; for (const q of a) { const p = q[k][i]; o.x += p.x / n; o.y += p.y / n; o.z += (p.z ?? 0) / n; o.visibility += (p.visibility ?? 1) / n; } return o; });
    return { t: a.reduce((s, q) => s + q.t, 0) / n, lm: mid('lm'), wl: a.every(q => q.wl?.length) ? mid('wl') : a[n - 1].wl };
  }
}
