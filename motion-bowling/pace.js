/* Drawing gives way to tracking. On some computers the tracking waits behind every picture the game draws: readings fall from 60 a second to 10 (measured on a real desktop, 28 Dec 2026).
   When the readings fall that far behind the camera, draw 30 pictures a second and see if it helps. If it doesn't, go back to full speed. Copy unchanged into other webcam games */
export class Pace {
  constructor(rate) { this.rate = rate; this.reset(); }
  /* a new camera: judge again */
  reset() { this.on = false; this.state = 'watch'; this.was = 0; this.last = 0; this.low = null; }
  /* after every reading. Says what it did, once, or '' */
  check() {
    const r = this.rate; if (this.state === 'done' || !r.ready) return '';
    if (this.state === 'watch') { if (r.reads >= Math.min(60, r.fps) * .6) { this.low = null; return ''; } /* one long stall is not slow: it has to last */ this.low ??= r.now; if (r.now - this.low < 2.2) return ''; this.was = r.reads; this.on = true; this.state = 'try'; r.reset(); return `read ${this.was.toFixed(0)} a second: drawing 30`; }
    const n = r.reads; this.state = 'done'; if (n < this.was * 1.3) this.on = false; return `drawing 30 took it from ${this.was.toFixed(0)} to ${n.toFixed(0)}: ${this.on ? 'kept' : 'back to full speed'}`;
  }
  /* true: leave this screen picture out */
  skip(now) { if (!this.on) return false; if (now - this.last < 30) return true; this.last = now; return false; }
}
