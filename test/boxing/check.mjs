/* node check.mjs : is every kind of punch read, and read right? Played by the pretend boxer in sham.js at three webcam speeds, with shaky tracking.
   It proves the reader's logic. It does not prove a real webcam: only a person in front of one can. */
import { PunchReader } from './punch.js'; import { body, LAST } from './sham.js'; import { Fight } from './rules.js';
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; let bad = 0; const no = (ok, s) => { if (!ok) { bad++; console.log('FAIL', s); } };
for (const fps of [30, 60, 100]) for (const shake of [0, .006, .012]) {
  const T = {}, late = []; let extra = 0, quiet = 0; const why = {};
  for (const size of [.75, 1, 1.12]) for (const pace of [.8, 1, 1.4]) {
    const R = new PunchReader(); let t = 0; const run = (sec, f, on = () => {}) => { for (let i = 0, n = Math.round(sec * fps); i < n; i++) { t += 1 / fps; const b = body({ size, shake: shake, rnd, t, ...f(i / fps) }); for (const p of R.push(t, b.lm, b.wl)) on(p, i / fps); } };
    run(2.2, () => ({})); no(R.ready, `never ready ${fps} ${shake} ${size}`);
    for (const kind of ['straight', 'hook', 'upper']) for (const hand of ['l', 'r']) for (let n = 0; n < 4; n++) { const got = [], L = LAST[kind] * pace; run(L + .35, s => ({ acts: s < L ? { [hand]: { kind, p: s / L } } : {} }), (p, s) => got.push([p, s])); const key = hand + ' ' + kind, q = T[key] ||= { n: 0, ok: 0, as: {} }; q.n++; if (got.length && got[0][0].kind === kind && got[0][0].hand === hand) { q.ok++; late.push(got[0][1] / L); } else { const w = got[0] ? got[0][0].hand + ' ' + got[0][0].kind : 'nothing'; q.as[w] = (q.as[w] || 0) + 1; } extra += Math.max(0, got.length - 1); }
    /* things that are not punches */ const oops = (n, p) => { quiet++; const k = n + " as " + p.kind; why[k] = (why[k] || 0) + 1; }; run(4, () => ({}), p => oops("still", p)); run(1.2, s => ({ duck: Math.sin(Math.min(1, s / 1.2) * Math.PI) }), p => oops("duck", p)); run(1.2, s => ({ lean: Math.sin(Math.min(1, s / 1.2) * Math.PI) }), p => oops("lean", p)); run(1, s => ({ guard: Math.min(1, s * 4) }), p => oops("guard", p)); run(.6, s => ({ down: Math.min(1, s * 2) }), p => oops("hands down", p)); run(.8, s => ({ down: 1 - Math.min(1, s * 2) }), p => oops("hands up", p));
    let D = 0, S = 0; run(.5, () => ({})); run(1, s => { D += R.duck; return { duck: Math.min(1, s * 4) }; }); run(1.5, () => ({})); run(1, s => { S += R.lean > 0; return { lean: Math.min(1, s * 4) }; }); no(D > 0, `duck not seen ${fps} ${shake} ${size}`); no(S > 0, `lean not seen ${fps} ${shake} ${size}`);
  }
  const all = Object.values(T).reduce((a, q) => [a[0] + q.ok, a[1] + q.n], [0, 0]); console.log(`${fps} fps, shake ${shake * 1000} mm: ${all[0]}/${all[1]} right, ${extra} doubled, ${quiet} false, seen at ${(late.reduce((a, b) => a + b, 0) / late.length * 100).toFixed(0)}% of the move`, JSON.stringify(why)); for (const k in T) if (T[k].ok < T[k].n) console.log('   ', k, T[k].ok + '/' + T[k].n, JSON.stringify(T[k].as)); no(all[0] / all[1] > .95, 'under 95% read right'); no(quiet + extra <= 4, 'too many false punches');
}
/* whole fights by three kinds of player */
for (const level of ['easy', 'normal']) for (const [who, dodge, rate, guard] of [['stands still', 0, 0, 0], ['only punches', 0, 2.2, 0], ['average', .5, 1.3, .6], ['good', .85, 1.7, .9]]) {
  let w = 0, len = 0; const N = 300; for (let g = 0; g < N; g++) { const F = new Fight({ level, rnd }); let next = 1, me = {}, plan = null; while (!F.over) { for (const v of F.step(1 / 60, me)) if (v.type === 'tell') plan = rnd() < dodge ? (v.blow === 'upper' ? 'lean' : 'duck') : rnd() < guard ? 'guard' : null; me = plan && (F.e.state === 'strike' || F.e.state === 'tell' && F.e.t > F.e.for - .1) ? { [plan]: 1 } : {}; if (rate && F.t > next && !me.duck) { next = F.t + (.6 + rnd() * .8) / rate; F.punch({ kind: ['straight', 'straight', 'hook', 'upper'][rnd() * 4 | 0], hand: 'r', power: .8 + rnd() * .4 }); } } w += F.over.win; len += F.t; }
  console.log(`${level}, ${who}: wins ${(w / N * 100).toFixed(0)}%, ${(len / N).toFixed(0)} s`);
}
console.log(bad ? bad + ' problems' : 'all good'); process.exitCode = bad ? 1 : 0;
