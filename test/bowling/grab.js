/* Closing the hand is the click. Plain maths, no page access.
   open(h): how far the four fingers reach past their knuckles, from the hand's 21 points (MediaPipe Hand Landmarker). About 1.9 = open, about 1 = a fist */
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
export function open(h) { const r = [5, 9, 13, 17].map(k => D(h[k + 3], h[0]) / Math.max(1e-6, D(h[k], h[0]))).sort((a, b) => a - b); return (r[1] + r[2]) / 2; }
/* a click is a hand that was clearly open and then clearly closed, twice in a row. It has to open again before the next one. A hand that is never seen open can't click */
export class Grab {
  constructor() { this.reset(); }
  reset() { this.was = 0; this.shut = 0; this.ready = false; this.closed = false; }
  push(r) {
    if (r == null) { this.shut = 0; return false; }
    if (r > 1.5) { this.shut = 0; this.closed = false; if (++this.was >= 3) this.ready = true; return false; }
    if (r > 1.25) { this.shut = 0; return false; }
    this.was = 0; if (++this.shut < 2) return false; this.closed = true; if (!this.ready) return false; this.ready = false; return true;
  }
}
/* the square of camera picture round the pointing hand, in pixels. lm: body points, T: torso length as a share of the picture height */
export function around(lm, side, T, w, h) {
  const a = side > 0 ? [16, 20, 18] : [15, 19, 17], k = (lm[a[1]].x + lm[a[2]].x) / 2, j = (lm[a[1]].y + lm[a[2]].y) / 2, W = lm[a[0]], s = Math.min(h, Math.max(90, T * h * .8)), x = (W.x + (k - W.x) * 1.2) * w - s / 2, y = (W.y + (j - W.y) * 1.2) * h - s / 2;
  return { x: Math.round(Math.max(0, Math.min(w - s, x))), y: Math.round(Math.max(0, Math.min(h - s, y))), s: Math.round(s) };
}
