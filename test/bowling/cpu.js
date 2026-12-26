/* The CPU bowler. It throws real balls at real pins; only how steady its hand is changes.
   Its aim for the game is a score a bit under, level with, or a bit over what the player usually bowls. */
export const LEVELS = {
  easy:   { name: 'Easy', about: 'Bowls a little below you and slips often', gain: .84, add: 0, lo: 60, hi: 140, start: 90, slip: .22 },
  normal: { name: 'Normal', about: 'Bowls about as well as you do', gain: .85, add: 24, lo: 65, hi: 205, start: 125, slip: .14 },
  pro:    { name: 'Pro Bowler', about: 'Hooks the ball and pushes you, but still slips', gain: .95, add: 8, lo: 80, hi: 235, start: 165, slip: .08 },
};
/* measured by design/check_cpu.mjs: how unsteady the hand is (metres at the pins) against the average ten-frame score */
export const STEADY = [[.005, 279], [.02, 206], [.05, 177], [.09, 155], [.14, 143], [.22, 123], [.34, 97], [.5, 84], [.8, 71], [1.2, 67]];
export function wobbleFor(score) {
  const T = STEADY; if (score >= T[0][1]) return T[0][0]; for (let i = 1; i < T.length; i++) if (score >= T[i][1]) { const [a, sa] = T[i - 1], [b, sb] = T[i]; return a + (b - a) * (sa - score) / (sa - sb); } return T[T.length - 1][0];
}
/* form: the player's usual ten-frame score, or null. pace: this game's score per frame so far. */
export function wobble(level, { form = null, pace = null, frames = 0, lead = 0 }) {
  const L = LEVELS[level], base = form ?? (L.start - L.add) / L.gain, you = pace === null || frames < 2 ? base : (base * 3 + pace * 10 * frames) / (3 + frames);
  let goal = Math.min(L.hi, Math.max(L.lo, you * L.gain + L.add)); if (lead > 25) goal -= Math.min(35, (lead - 25) * .8); if (lead < -35) goal += Math.min(20, (-lead - 35) * .5);
  return wobbleFor(goal);
}
const gauss = r => Math.sqrt(-2 * Math.log(1 - r() * .9999)) * Math.cos(6.2832 * r()), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* where to stand and how to throw at the pins still up. pins: [{x, z}], w: metres of wobble */
export function plan(pins, w, level, rnd = Math.random, { half = .5334, head = -22, wide = false } = {}) {
  const L = LEVELS[level], slip = rnd() < L.slip, miss = gauss(rnd) * w * (slip ? 2.6 : 1), speed = 8 + gauss(rnd) * .35;
  if (wide) return { x: clamp(gauss(rnd) * .25, -.8, .8), angle: gauss(rnd) * w * 4.73, hook: 0, speed: 8.5 + rnd(), slip };
  if (pins.length === 10) {
    if (level === 'pro') return { x: clamp(.3 + miss, -.42, .42), angle: 0, hook: -.62 + gauss(rnd) * w * .5, speed, slip };
    return { x: clamp(.065 + miss, -.42, .42), angle: 0, hook: 0, speed, slip };
  }
  /* spares: try lines across the lane and keep the one that meets the most pins, front pins first */
  let best = -1, tx = 0; const front = Math.max(...pins.map(p => p.z));
  for (let i = -26; i <= 26; i++) { const x = i * .02; let s = 0; for (const p of pins) { const d = Math.abs(p.x - x); if (d < .16) s += 1 - d * 2 + (p.z === front ? .3 : 0); else if (d < .3) s += .25; } if (s > best) { best = s; tx = x; } }
  const from = clamp(-tx * .5, -.3, .3), at = clamp(tx + miss, -half - .1, half + .1), far = -(head + (front - head) * 1); return { x: from, angle: Math.atan2(at - from, far) * 180 / Math.PI, hook: 0, speed, slip };
}
