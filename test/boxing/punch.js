/* Turns body points into punches, a guard, a duck and a lean. No drawing in here, so node can test it (check.mjs).
   Everything is measured from the player's own shoulder and in lengths of the player's own arm, so size and distance from the camera don't matter.
   One webcam judges distance badly, so a straight punch is read two ways at once: the fist coming nearer, and the arm straightening. */
export const SET = { speed: 2.4, straight: .34, hook: .42, upper: .5, duck: .45, lean: .5, off: .3 };
const HAND = { l: [11, 13, 15], r: [12, 14, 16] }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(...a);
/* the player's right, up, and toward the camera */
const P = p => [-p.x, -p.y, -(p.z ?? 0)];
export class PunchReader {
  constructor() { this.reset(); }
  reset() { this.arm = 0; this.h = { l: this.fresh(), r: this.fresh() }; this.base = null; this.ready = false; this.still = 0; this.guard = false; this.duck = false; this.lean = 0; this.drop = 0; this.side = 0; this.last = null; this.gT = 0; }
  fresh() { return { home: null, b: [], out: false, at: -9, calm: 0 }; }
  /* t in seconds, by the camera's own clock. aspect: width of the picture over its height. Gives back the punches that have just been thrown */
  push(t, lm, wl, aspect = 16 / 9) {
    if (!lm || !wl) { if (this.last !== null && t - this.last > .4) this.guard = this.duck = false, this.lean = 0; return []; }
    const dt = this.last === null ? 0 : t - this.last; if (dt < 0 || dt > .5) { const { arm, base, ready } = this; this.reset(); Object.assign(this, { arm, base, ready }); this.last = t; return []; } this.last = t;
    const found = [], now = {}, ease = s => 1 - Math.exp(-dt / s);
    for (const k of ['l', 'r']) { const [s, e, w] = HAND[k].map(i => P(wl[i])), L = len(sub(s, e)) + len(sub(e, w)); this.arm = this.arm ? this.arm + (L - this.arm) * ease(1.5) : L; now[k] = { rel: sub(w, s), vis: lm[HAND[k][2]].visibility ?? 1 }; }
    const A = Math.max(.3, this.arm);
    for (const k of ['l', 'r']) {
      const H = this.h[k], r = now[k].rel.map(v => v / A); H.b.push({ t, r, raw: [...r] }); while (H.b.length > 2 && H.b[0].t < t - .4) H.b.shift();
      H.home ||= [...r]; /* a fast webcam gives several pictures in the time of one: put together, their shake averages out */ const some = (a, b) => { const g = H.b.filter(o => t - o.t >= a - 1e-6 && t - o.t <= b); return g.length ? { t: g.reduce((s, o) => s + o.t, 0) / g.length, r: [0, 1, 2].map(j => g.reduce((s, o) => s + o.raw[j], 0) / g.length) } : null; }, one = some(0, .026), q = some(.044, .072) || some(.044, .11); if (!q) continue; const gap = one.t - q.t; r.splice(0, 3, ...one.r); H.b[H.b.length - 1].r = r;
      const v = r.map((x, j) => (x - q.r[j]) / gap), sp = len(v), d = sub(r, H.home), inn = k === 'l' ? 1 : -1, ext = len(r); H.sp = sp; H.vy = v[1];
      if (H.out) {
        /* one punch is one punch: nothing more from this hand until it has come back, or has settled somewhere new */
        H.calm = sp < 1 ? H.calm + dt : 0; if (t - H.at > .16 && (len(d) < .26 || H.calm > .1 || t - H.at > .9)) { H.out = false; H.calm = 0; if (len(d) >= .26) H.home = [...r]; } continue;
      }
      if (sp < 1.3 && ext < .8) { const a = ease(.18); for (let j = 0; j < 3; j++) H.home[j] += d[j] * a; }
      if (now[k].vis < .2 || sp < SET.speed || !this.ready) continue;
      const low = Math.min(...H.b.map(o => o.r[1])), grow = ext - len(H.home), across = d[0] * inn, rise = r[1] - low;
      /* toward the camera, or the arm straightening to the front. An arm that drops or is raised overhead gets longer too: not a punch */
      const level = Math.abs(d[1]) < .55 + d[2] && r[1] > -.6, straight = level ? Math.max(d[2] * 1.2, d[2] > .12 ? grow * 1.3 : 0) : 0, other = this.h[k === 'l' ? 'r' : 'l'], both = (other.vy ?? 0) > .9 && !other.out;
      const s = { straight: v[2] > .4 && v[2] > Math.abs(v[0]) * .8 ? straight / SET.straight : 0, hook: v[0] * inn > SET.speed * .6 && across > d[2] * .9 && Math.abs(v[1]) < sp * .75 && r[1] > -.45 ? across / SET.hook : 0, upper: v[1] > SET.speed * .7 && v[1] > v[2] * .9 && v[1] > v[0] * inn && low < -.25 && r[2] > .3 && !both ? rise / SET.upper : 0 };
      const kind = Object.keys(s).reduce((a, b) => s[b] > s[a] ? b : a); if (s[kind] < 1) continue;
      H.out = true; H.at = t; H.calm = 0; found.push({ hand: k, kind, power: Math.max(.7, Math.min(1.4, sp / 6)), speed: sp * A, t });
    }
    this.body(t, dt, lm, aspect, now, A, ease); return found;
  }
  body(t, dt, lm, aspect, now, A, ease) {
    const L = lm[11], R = lm[12], N = lm[0], x = ((L.x + R.x) / 2 * .6 + N.x * .4) * aspect, y = (L.y + R.y) / 2 * .6 + N.y * .4, w = Math.hypot((L.x - R.x) * aspect, L.y - R.y), quiet = ['l', 'r'].every(k => !this.h[k].out && (this.h[k].sp ?? 0) < (this.ready ? 1.2 : 1.8));
    const up = ['l', 'r'].every(k => now[k].rel[1] / A > -.12 && now[k].rel[2] > 0);
    this.gT = up && !this.h.l.out && !this.h.r.out ? this.gT + dt : 0; this.guard = this.gT > .08;
    if (!this.ready) { /* get set: fists up and still for a second */ this.still = up && quiet ? this.still + dt : Math.max(0, this.still - dt); if (!this.base) this.base = { x, y, w }; const a = ease(.25), b = this.base; b.x += (x - b.x) * a; b.y += (y - b.y) * a; b.w += (w - b.w) * a; if (this.still > 1) this.ready = true; return; }
    const b = this.base, S = Math.max(.05, b.w); this.drop = (y - b.y) / S; this.side = -(x - b.x) / S;
    this.duck = this.drop > (this.duck ? SET.off : SET.duck); const l = Math.abs(this.side); this.lean = !this.duck && l > (this.lean ? SET.off : SET.lean) ? Math.sign(this.side) : 0;
    /* people drift about: the middle follows slowly, and hardly at all in the middle of a duck */
    const a = ease(l < .25 && Math.abs(this.drop) < .22 ? 3 : 14); b.x += (x - b.x) * a; b.y += (y - b.y) * a; b.w += (Math.max(w, b.w * .8) - b.w) * ease(6);
  }
}
