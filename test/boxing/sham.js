/* A pretend boxer, as the body tracking would report him. Mouse play moves the player's figure with it, and check.mjs tests the punch reader with it. */
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ez = k => k * k * (3 - 2 * k);
/* fists from the shoulder, metres: right, up, forward. For the right hand; the left is mirrored */
const G = [-.1, .1, .27], SHOT = { straight: [[-.14, .06, .52]], hook: [[.12, .02, .24], [-.36, .08, .36]], upper: [[-.02, -.32, .22], [-.12, .16, .42]] };
export const LAST = { straight: .36, hook: .46, upper: .52 };
function fist(kind, p) { const s = SHOT[kind]; if (s.length === 1) return p < .4 ? mix(G, s[0], ez(p / .4)) : mix(s[0], G, ez((p - .4) / .6)); return p < .3 ? mix(G, s[0], ez(p / .3)) : p < .58 ? mix(s[0], s[1], ez((p - .3) / .28)) : mix(s[1], G, ez((p - .58) / .42)); }
export function body({ acts = {}, duck = 0, lean = 0, guard = 0, far = 2, aspect = 16 / 9, size = 1, shake = 0, rnd = Math.random, down = 0, t = 0 } = {}) {
  const wl = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 })), lm = wl.map(() => ({ x: 0, y: 0, z: 0, visibility: 1 })), pt = {}, bob = .008 * Math.sin(t * 4.2), hip = .94 - .3 * duck + bob, tw = (acts.r ? 1 : 0) * .1 - (acts.l ? 1 : 0) * .1;
  const top = [lean * .26, hip + .47 - .08 * duck, .06 + .16 * duck], set = (i, p) => { pt[i] = p; }; set(0, [top[0] * 1.15, top[1] + .22, top[2] + .1]);
  for (const [k, s, ids] of [['l', -1, [11, 13, 15, 23, 25, 27]], ['r', 1, [12, 14, 16, 24, 26, 28]]]) {
    const sh = [top[0] + s * .18, top[1], top[2] + s * tw], a = acts[k]; let f = a ? fist(a.kind, Math.min(1, a.p)) : mix(G, [-.07, .17, .22], guard); f = mix(f, [.05, -.5, .05], down); const w = [sh[0] + s * f[0], sh[1] + f[1], sh[2] + f[2]];
    const d = [w[0] - sh[0], w[1] - sh[1], w[2] - sh[2]], D = Math.min(.555, Math.hypot(...d)), u = d.map(v => v / (Math.hypot(...d) || 1)), c = (.29 ** 2 - .27 ** 2 + D * D) / (2 * D), r = Math.sqrt(Math.max(0, .29 ** 2 - c * c)), hk = a?.kind === 'hook' ? 1 : 0, pole = [s * (.35 + hk), -1 + hk * .9, -.1], dot = pole.reduce((q, v, i) => q + v * u[i], 0), n = pole.map((v, i) => v - u[i] * dot), nl = Math.hypot(...n) || 1;
    set(ids[0], sh); set(ids[1], sh.map((v, i) => v + u[i] * c + n[i] / nl * r)); set(ids[2], sh.map((v, i) => v + u[i] * D)); const h = [s * .1, hip, 0], an = [s * .16, .08, s < 0 ? .2 : -.16], m = Math.sqrt(Math.max(0, .44 ** 2 - (Math.hypot(h[0] - an[0], h[1] - an[1], h[2] - an[2]) / 2) ** 2)); set(ids[3], h); set(ids[4], [(h[0] + an[0]) / 2, (h[1] + an[1]) / 2, (h[2] + an[2]) / 2 + m]); set(ids[5], an);
  }
  for (const i in pt) { const q = pt[i].map(v => v * size + (rnd() - .5) * 2 * shake); wl[i] = { x: -q[0], y: -(q[1] - hip * size), z: -q[2], visibility: 1 }; lm[i] = { x: .5 - q[0] / (far * aspect), y: .52 - (q[1] - 1.05 * size) / far, z: 0, visibility: 1 }; }
  return { wl, lm };
}
