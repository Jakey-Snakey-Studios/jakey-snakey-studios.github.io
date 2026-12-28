/* Turns body-tracking samples into a bowling throw.
   Sample: {t seconds, x metres (+ = player's right), up metres above the hips, torso metres hip to shoulder} */
export class SwingTracker {
  constructor() { this.bias = 0; this.hookBias = 0; this.asleep = false; this.reset(); }
  /* turn.js decides when a throw may start. Asleep, nothing starts and nothing fires. wake: the ball is in the hand */
  sleep() { this.asleep = true; this.reset(); }
  wake() { this.asleep = this.threw = false; this.reset(); this.state = 'ready'; }
  reset() { this.state = 'idle'; this.buf = []; this.hold = 0; this.last = null; this.rel = null; }
  push(s) {
    const prev = this.last; this.last = s; if (this.asleep) return null;
    if (prev && (s.t < prev.t || s.t - prev.t > (this.state === 'swing' ? 0.7 : 0.35))) { this.reset(); this.last = s; return null; }
    const h = s.up / s.torso, dt = prev ? s.t - prev.t : 0;
    this.h = h;
    if (dt <= 0) return null;
    const vUp = (s.up - prev.up) / dt;
    if (this.state === 'follow') return this.follow(s);
    if (this.state === 'idle') {
      this.hold = h > 0.4 && Math.abs(vUp) < 0.8 ? this.hold + dt : 0;
      if (this.hold > 0.2) { this.state = 'ready'; return { type: 'ready' }; }
      return null;
    }
    if (this.state === 'ready') {
      if (h < 0.2) { this.state = 'swing'; this.t0 = s.t; this.buf = [s]; return { type: 'swing' }; }
      return null;
    }
    this.buf.push(s);
    if (s.t - this.t0 > 5) { this.reset(); return { type: 'cancel' }; }
    if (h > 0.42) {
      let lo = 0;
      this.buf.forEach((q, i) => { if (q.up <= this.buf[lo].up) lo = i; });
      /* use only the last quick rise, from where it left the bottom third */
      const cut = this.buf[lo].up + 0.12 * (s.up - this.buf[lo].up);
      for (let i = this.buf.length - 1; i > lo; i--) if (this.buf[i].up < cut) { lo = i; break; }
      const up = this.buf.slice(lo); let peak = 0;
      for (let i = 1; i < up.length; i++) peak = Math.max(peak, (up[i].up - up[Math.max(0, i - 2)].up) / (up[i].t - up[Math.max(0, i - 2)].t));
      if (peak < 0.9) { this.state = 'ready'; return { type: 'slow' }; }
      const n = up.length, mx = up.reduce((a, q) => a + q.x, 0) / n, mu = up.reduce((a, q) => a + q.up, 0) / n;
      let sxy = 0, suu = 0; for (const q of up) { sxy += (q.x - mx) * (q.up - mu); suu += (q.up - mu) ** 2; }
      const slope = suu > 1e-6 ? sxy / suu : 0;
      this.rel = { ...s, slope }; this.state = 'follow'; this.threw = true;
      const raw = Math.max(-50, Math.min(50, Math.atan(slope) * 180 / Math.PI));
      return { type: 'release', raw, swing: raw - this.bias, peak, samples: n };
    }
    return null;
  }
  follow(s) {
    const r = this.rel;
    if (s.t - r.t < 0.3) return null;
    const raw = (s.x - r.x) - r.slope * Math.max(0, Math.min(0.3, s.up - r.up));
    this.reset();
    return { type: 'hook', raw, hook: hookFrom(raw - this.hookBias) };
  }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hookFrom = d => Math.abs(d) < 0.08 ? 0 : clamp((d - Math.sign(d) * 0.08) / 0.22, -1, 1);
/* swing angle in degrees to lane angle in degrees; the lane is so long that 2.5 degrees reaches the gutter */
export const laneAngle = (swing, help) => Math.sign(swing) * Math.pow(Math.min(1, Math.abs(swing) / 35), 1.3) * (help ? 1.2 : 2.15);
export const ballSpeed = peak => clamp(5 + (peak - 0.9) * 1.5, 5, 9);
/* how much wider the camera picture is than 4:3, so one step sideways moves the ball the same on every camera */
export const view = { k: 1 };
/* hand height is measured from the hips. Standing close, the hips are below the picture and the tracker only guesses them:
   then measure down from the shoulders instead, using the body length seen last (or a usual one) */
const seen = { torso: 0 };
export function handUp(wl, lm, W) {
  const sy = (wl[11].y + wl[12].y) / 2, hy = (wl[23].y + wl[24].y) / 2, ok = [23, 24].every(i => (lm[i].visibility ?? 1) > .6 && lm[i].y < .98);
  if (ok) { const t = Math.max(.25, hy - sy); seen.torso += (t - seen.torso) * (seen.torso ? .1 : 1); return { up: hy - wl[W].y, torso: t }; }
  const t = seen.torso || .5; return { up: sy + t - wl[W].y, torso: t };
}
/* shoulder width against the height of the picture: over .42 there is no room left for the swing */
export const tooClose = lm => Math.abs(lm[11].x - lm[12].x) * view.k * 4 / 3 > .42;
