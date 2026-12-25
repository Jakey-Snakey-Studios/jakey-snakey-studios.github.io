/* The bowler nobody sees: a body behind the foul line that picks the ball up, swings it and lets it go.
   Only the ball is drawn. Metres: +x the bowler's right, +y up, -z toward the pins; the foul line is z 0.
   The arm comes from the webcam (track), or from a script for the mouse and the CPU (move). Plain maths, tested in design/check_bowler.mjs */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/* where a right hand is, measured from its shoulder */
export const HAND = { chest: [-.13, -.2, -.27], low: [.06, -.54, .02], back: [.1, -.27, .48], front: [.03, -.26, -.48] };
const SHOULDER = 1.42, STAND = 1, STEP = .55, BEND = .52, G = 9.8;
/* x of the hand at the bottom of the swing, so the ball passes over the spot it is lined up with */
const LOW_X = HAND.low[0];
export class Bowler {
  constructor() { this.reset(); }
  /* ball back on the floor at once */
  reset() { this.side = 1; this.want = HAND.chest.slice(); this.arm = this.want.slice(); this.lift = 0; this.bend = 0; this.held = this.low = false; this.pos = null; this.fly = null; this.ts = 0; this.sw = null; this.tilt = 0; this.step = 0; this.going = false; this.vis = 1; this.z = null; }
  /* one picture from the tracker. J: figure points (coach.js fromTracker), vis: how sure it is of the wrist, 0..1, t: seconds */
  track(J, right, vis, t, swinging) {
    this.side = right ? 1 : -1; const s = right ? 'r' : 'l', sh = J['sh' + s], el = J['el' + s], wr = J['wr' + s], part = (a, b, L) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, d = Math.hypot(x, y, z) || 1; return [x / d * L, y / d * L, z / d * L]; };
    /* everyone gets the same arm length: only the directions are the player's */
    const u = part(sh, el, .29), f = part(el, wr, .3), h = [(u[0] + f[0]) * this.side, Math.min(.05, u[1] + f[1]), u[2] + f[2]], raw = h[1];
    this.vis += (vis - this.vis) * .4; if (!swinging) this.z = this.sw = null; else {
      if (!this.low || !this.sw) { this.ts = t; this.sw = { min: raw, max: null, armed: false, fwd: false, h: [] }; }
      const q = this.sw; q.h.push([t, raw]); while (q.h.length > 2 && q.h[0][0] < t - .1) q.h.shift(); const v = (raw - q.h[0][1]) / Math.max(.03, t - q.h[0][0]);
      /* the hand rises twice: behind the body, then in front. It only counts as the forward swing after it has come down from the first rise */
      if (!q.fwd) { if (q.max === null) { q.min = Math.min(q.min, raw); if (raw > q.min + .04) q.max = raw; } else { q.max = Math.max(q.max, raw); if (raw < q.max - .055 - (1 - this.vis) * .07) q.armed = true; } if (q.armed && v > .5 || raw > -.2 && v > .7) q.fwd = true; }
      /* one camera in front can't measure how far behind the body a hand is, so most of the depth comes from how a swing goes */
      const out = ease((t - this.ts) / .45); /* coming down from the back, the arm is a pendulum: height tells how far behind it still is */ if (q.armed) q.k = Math.min(q.k ?? out, clamp((raw - q.min) / Math.max(.06, q.max - q.min), 0, 1)); const k = q.armed ? q.k : out, z = this.sw.fwd ? mix(-.05, HAND.front[2], clamp((h[1] + .54) / .24, 0, 1)) : mix(HAND.low[2], HAND.back[2], k); this.z = this.z === null ? z : mix(this.z, z, q.armed || q.fwd ? .8 : .45); h[2] = mix(h[2], this.z, .75);
      /* hand below the picture or blurred: lean on the usual swing */
      if (!this.sw.fwd) { const c = ease((this.vis - .2) / .5), usual = mix3(HAND.low, HAND.back, k); h[0] = mix(usual[0], h[0], c); h[1] = mix(usual[1], h[1], c); /* a real backswing looks low from the front, so lift it a little */ h[1] = mix(h[1], Math.max(h[1], usual[1]), .6); }
    }
    this.want = h;
  }
  /* scripted arm: hand from the shoulder, as for a right-hander */
  move(h, side = 1) { this.side = side; this.want = h; this.sw = null; }
  /* every picture. x: where the player stands across the lane, R: ball radius */
  update(dt, { x, R, held, low = false }) {
    if (held && !this.held && this.lift < .05) this.arm = this.want.slice(); this.held = held; this.low = low;
    const k = 1 - Math.exp(-dt * (low ? 26 : 13)), was = this.arm[2]; { const to = mix3(this.arm, this.want, k), d = Math.hypot(to[0] - this.arm[0], to[1] - this.arm[1], to[2] - this.arm[2]), top = 6.5 * dt; this.arm = d > top ? mix3(this.arm, to, top / d) : to; } this.lift = clamp(this.lift + (held ? dt / .38 : -dt / .3), 0, 1); /* the step forward comes with the forward swing, not before */
    if (!held || !low) this.going = false; else if (dt && (this.arm[2] - was) / dt < -1.1 && (!this.sw || this.sw.armed || this.sw.fwd)) this.going = true; this.step += ((this.going ? 1 : 0) - this.step) * (1 - Math.exp(-dt * 11));
    this.bend += ((held && low ? 1 : 0) - this.bend) * (1 - Math.exp(-dt * 7));
    const a = this.arm, h = [x + (a[0] - LOW_X) * this.side, SHOULDER - BEND * this.bend + a[1] - R * .6, STAND - STEP * this.step + a[2] - R * .3]; h[1] = Math.max(R + .02, h[1]);
    const e = ease(this.lift), old = this.pos; this.pos = [mix(x, h[0], e), mix(R, h[1], e) + Math.sin(e * Math.PI) * .04, mix(0, h[2], e)];
    /* whatever the tracker does, a held ball never moves faster than an arm can */
    if (old && dt && e > 0) { const d = Math.hypot(this.pos[1] - old[1], this.pos[2] - old[2]), top = 10 * dt; if (d > top) { this.pos[1] = mix(old[1], this.pos[1], top / d); this.pos[2] = mix(old[2], this.pos[2], top / d); } } this.tilt = e * Math.atan2(a[2], -a[1]);
  }
  get up() { return this.lift > .02; }
  /* the ball leaves the hand; the physics ball starts on the lane at (x, R, 0) at the same moment */
  release(x, R) {
    const p = this.pos || [x, R, 0], d = [p[0] - x, p[1] - R, p[2]]; this.fly = { d, T: d[1] > .03 ? clamp(Math.sqrt(2 * d[1] / G), .1, .36) : d[2] || d[0] ? .12 : 0, drop: d[1] > .03, down: false }; this.held = this.low = false; this.lift = this.bend = this.step = 0;
  }
  /* how far the drawn ball is from the physics ball, t seconds after the release; null once they are one */
  offset(t) { const f = this.fly; if (!f || t >= f.T) return null; const k = t / f.T; return [f.d[0] * (1 - ease(k)), f.d[1] * (1 - k * k), f.d[2] * (1 - k)]; }
  /* true once, when it touches the lane */
  landed(t) { const f = this.fly; if (!f || f.down || t < f.T) return false; f.down = true; return true; }
}
/* the mouse: pulling back takes the arm down and behind. b 0..1 */
export const pull = b => b < .5 ? mix3(HAND.chest, HAND.low, ease(b * 2)) : mix3(HAND.low, HAND.back, ease(b * 2 - 1));
/* the mouse: after the flick the arm finishes the swing by itself */
export const FLICK = .46;
export function flick(from, t) { const back = [.08, -.4, .36]; return t < .2 ? mix3(from, back, ease(t / .2)) : t < .34 ? mix3(back, HAND.low, (t - .2) / .14) : mix3(HAND.low, HAND.front, clamp((t - .34) / (FLICK - .34), 0, 1)); }
/* the CPU: line up, swing back, through, and let go at CPU_GO */
export const CPU_GO = 2.1;
export function script(t) { const { chest, low, back, front } = HAND; return t < .9 ? chest : t < 1.2 ? mix3(chest, low, ease((t - .9) / .3)) : t < 1.62 ? mix3(low, back, ease((t - 1.2) / .42)) : t < 1.96 ? mix3(back, low, ease((t - 1.62) / .34)) : mix3(low, front, clamp((t - 1.96) / (CPU_GO - 1.96), 0, 1)); }
