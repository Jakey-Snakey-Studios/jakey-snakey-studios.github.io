/* Who has the controls: the hand or the throw. Never both, so nothing done with a pointing hand can throw a ball, and nothing in a throw can press a button.
     hand    at the start, and as soon as a ball is let go. The throw reader sleeps. ONE hand raised and held for a moment becomes the pointer
     throw   BOTH hands together at the chest, as if holding the ball, wakes the throw reader. It sleeps again once the throw is over or the ball is put down
   Bowling is one-handed, so the number of hands is what tells the two apart. Plain maths, no page access. body is the throw reader (swing.js) */
const RAISE = .5, HOLD = .45, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Turn {
  constructor() { this.T = this.ratio = 0; this.reset(); }
  /* a new screen or a new game: whatever the hands are doing now has to come down before it counts */
  reset() { this.mode = 'hand'; this.point = false; this.k = 0; this.side = 0; this.fresh = false; this.up = this.from = this.ok = this.low = null; this.h = []; this.placed = false; this.moved = 0; this.at = -9; }
  /* one camera picture, in every screen: body size and whether the player stands still. lm: picture points (the player's right is the smaller x), asp: picture width / height, t: seconds */
  see(t, lm, asp) {
    if (t - this.at > .35 || t < this.at) { this.h = []; this.placed = false; } if (!lm) { this.p = null; return; } this.at = t;
    const v = i => lm[i].visibility ?? 1; if (v(11) < .5 || v(12) < .5) { this.p = null; return; }
    const w = Math.max(.02, Math.abs(lm[11].x - lm[12].x) * asp), cx = (lm[11].x + lm[12].x) / 2 * asp, cy = (lm[11].y + lm[12].y) / 2, hips = v(23) > .6 && v(24) > .6 && lm[23].y < .98 && lm[24].y < .98;
    /* standing close, the hips are below the picture: then the shoulders give the size */
    let T = w * (this.ratio || 1.4); if (hips) { T = Math.max(w * .9, (lm[23].y + lm[24].y) / 2 - cy); this.ratio = this.ratio ? this.ratio + (clamp(T / w, 1.1, 2) - this.ratio) * .05 : clamp(T / w, 1.1, 2); } this.T = T;
    const of = i => ({ x: (cx - lm[i].x * asp) / T, y: (cy - lm[i].y) / T, v: v(i) }); this.p = { r: of(16), l: of(15), cx, T };
    this.h.push([t, cx, T]); while (this.h[0][0] < t - .5) this.h.shift(); const X = this.h.map(q => q[1]), Z = this.h.map(q => q[2]); this.moved = (Math.max(...X) - Math.min(...X)) / T; this.grown = Math.max(...Z) / Math.min(...Z);
    this.placed = t - this.h[0][0] > .36 && this.moved < .35 && this.grown < 1.18;
  }
  /* after see() and body.push() with the same picture. can: this player may throw now. Returns 'raise', 'throw' or 'rest' when the controls change hands */
  push(t, lm, body, right, can = true) {
    const p = this.p, S = body.state;
    if (this.mode === 'throw' && S !== 'follow' && (S === 'idle' || !can)) return this.rest(body, S === 'idle' && body.threw);
    if (!lm || !p) { this.ok = null; if (this.up !== null && t - this.seen > .25) { this.up = this.from = null; this.k = 0; } return ''; }
    const hi = Math.max(p.r.y, p.l.y), lo = Math.min(p.r.y, p.l.y), gap = Math.hypot(p.r.x - p.l.x, p.r.y - p.l.y), side = p.r.y > p.l.y ? 1 : -1, H = side > 0 ? p.r : p.l;
    if (this.mode === 'throw') {
      /* walking off with the ball puts it down. A bowler's step during the swing is fine */
      if (S === 'ready' && (this.moved > .7 || this.grown > 1.35) || S === 'swing' && this.moved > 1.5) return this.rest(body);
      /* the bowling arm hanging still: the ball was put down, not swung */
      if (S === 'swing') { const m = right ? p.r : p.l; if (!this.low || Math.hypot(m.x - this.low.x, m.y - this.low.y) > .13) this.low = { x: m.x, y: m.y, t }; else if (t - this.low.t > 1) return this.rest(body); } else this.low = null;
    }
    if (this.point) return ''; if (!this.fresh) { if (hi < -.6) this.fresh = true; else return ''; }
    /* one hand at chest height or higher, the other well down. With the ball held it has to be over the shoulder, since the free hand may already have let go */
    if (hi > (this.mode === 'throw' ? .12 : -.35) && lo < -.55 && gap > .75 && H.v > .4 && S !== 'swing' && S !== 'follow') {
      const far = this.from ? Math.hypot(H.x - this.from.x, H.y - this.from.y) : 9; if (this.up === null || side !== this.side || far > .45) { this.up = t; this.from = { x: H.x, y: H.y }; } this.side = side; this.seen = t;
      this.k = Math.min(1, (t - this.up) / RAISE); if (this.k >= 1) { this.rest(body); this.point = true; this.k = 0; this.up = this.from = null; return 'raise'; }
    } else if (this.up !== null && t - this.seen > .2) { this.up = this.from = null; this.k = 0; }
    if (this.mode === 'hand') {
      const near = q => q.y > -.72 && q.y < .1 && Math.abs(q.x) < .7 && q.v > .35, x = p.r.x - p.l.x, mx = (p.r.x + p.l.x) / 2, my = (p.r.y + p.l.y) / 2;
      /* folded arms have the hands the wrong way round, so they don't count */
      if (can && this.placed && this.up === null && near(p.r) && near(p.l) && x > -.12 && x < .62 && Math.abs(p.r.y - p.l.y) < .35 && Math.abs(mx) < .5 && (!this.ok || Math.hypot(mx - this.ok.x, my - this.ok.y) < .2)) { this.ok ||= { t, x: mx, y: my }; if (t - this.ok.t >= HOLD) { this.mode = 'throw'; this.ok = this.low = null; body.wake(); return 'throw'; } } else this.ok = null;
    }
    return '';
  }
  rest(body, threw = false) { this.mode = 'hand'; this.ok = this.low = null; if (threw) this.fresh = false; body.sleep(); return 'rest'; }
  /* the raised hand went down again */
  lowered() { this.point = false; this.up = this.from = this.ok = null; this.k = 0; }
}
