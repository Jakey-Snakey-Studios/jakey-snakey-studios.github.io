/* What the webcam and the tracking really manage on this computer. Measured when the game starts, then kept up to date.
   shot(t): the camera sent a picture taken at t (seconds). read(t): the tracking has finished one. Copy unchanged into other webcam games */
const mid = a => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
export class CamRate {
  constructor() { this.reset(); }
  reset() { this.s = []; this.r = []; this.from = null; }
  add(a, t) { if (a.length && (t < a[a.length - 1] || t - a[a.length - 1] > 1)) a.length = 0; if (!a.length || t > a[a.length - 1]) a.push(t); while (a.length > 2 && a[0] < t - 2) a.shift(); }
  shot(t) { if (this.from === null || t < this.from) this.from = t; this.now = t; this.add(this.s, t); }
  read(t) { this.add(this.r, t); }
  hz(a) { return a.length > 5 ? 1 / mid(a.slice(1).map((t, i) => t - a[i])) : 0; }
  /* pictures a second from the camera, and readings a second from the tracking */
  get fps() { return this.hz(this.s); }
  get reads() { const a = this.r; return a.length > 5 ? (a.length - 1) / (a[a.length - 1] - a[0]) : 0; }
  /* seconds between two readings: what the pointer is set to */
  get gap() { return this.reads ? Math.min(.1, 1 / this.reads) : 1 / 30; }
  /* true after three and a half seconds. Only the last two are judged, so the slow first moments never count against the camera */
  get ready() { return this.from !== null && this.now - this.from > 3.5 && this.s.length > 10; }
  /* the camera speed this computer can follow: the fastest usual one that the tracking reads nearly all of. 0 = leave it */
  get better() { const f = this.fps, r = this.reads; if (!this.ready || f < 40 || r > f * .8) return 0; const n = [100, 60, 50, 30].find(k => k < f * .9 && k <= r * 1.15) ?? 30; return n; }
}
