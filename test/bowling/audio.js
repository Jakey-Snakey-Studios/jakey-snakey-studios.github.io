/* All sound: real recordings, a music track and a room for every alley, separate volumes. */
const seq = (n, k) => Array.from({ length: k }, (_, i) => n + (i + 1));
const KNOCK = seq('knock', 10), TUMBLE = seq('tumble', 5), LAND = seq('land', 3);
/* whole racks going over: big ones for a full crash, short ones for part of a rack */
const BIG = ['strike1', 'strike2', 'strike3', 'strike4'], PART = ['strike5', 'strike6'], LOUD = { strike1: .8, strike2: 1, strike3: 1, strike4: .95, strike5: .9, strike6: .85 };
const N = [...KNOCK, ...TUMBLE, ...LAND, ...BIG, ...PART, 'lane_roll', 'gutter_roll', 'pit', 'sweep', 'motor', 'swept', 'setdown', 'gutter', 'cheer', 'crowd', 'power', 'boom', 'volcano', 'roar', 'cannon', 'cannon2', 'ghost', 'ghost2', 'coins', 'penguin', 'ice', 'ice2', 'ufo', 'thunder', 'click', 'confirm', 'hover', 'pop'];
const B = {}; let ac, sfx, mus, dry, wet, echo, el, elName = '', duck = 1, here = null; const loops = {}, rnd = (a, b) => a + Math.random() * (b - a);
export const vol = { music: .5, sfx: .9 };
const get = n => B[n] ? Promise.resolve(B[n]) : fetch(`./assets/snd/${n}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).then(b => B[n] = b);
export function unlock() {
  if (ac) { ac.resume(); return; }
  ac = new AudioContext(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 9; lim.attack.value = .002; lim.release.value = .18; lim.connect(ac.destination);
  sfx = ac.createGain(); sfx.connect(lim); mus = ac.createGain(); mus.connect(lim); setVol();
  /* lane sounds go out twice: straight, and through the echo of the room */
  dry = ac.createGain(); dry.connect(sfx); echo = ac.createConvolver(); wet = ac.createGain(); wet.gain.value = 0; dry.connect(echo).connect(wet).connect(sfx);
  for (const n of N) get(n).then(() => { if (['lane_roll', 'gutter_roll', 'motor'].includes(n)) loops[n] = loop(n, n === 'motor' ? sfx : dry); }).catch(e => console.error('sound', n, e));
  el = new Audio(); el.loop = true; ac.createMediaElementSource(el).connect(mus); if (elName) { const k = elName; elName = ''; music(k); } if (here) { const h = here; here = null; place(h); }
}
export function setVol() { if (!ac) return; sfx.gain.setTargetAtTime(vol.sfx, ac.currentTime, .05); mus.gain.setTargetAtTime(vol.music * .55 * duck, ac.currentTime, .15); }
export function duckMusic(k) { duck = k; setVol(); }
function out(n, v, rate, pan, delay, to, soft) {
  if (!ac || resting || !B[n]) return; const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = B[n]; s.playbackRate.value = rate; g.gain.value = v; p.pan.value = Math.max(-1, Math.min(1, pan)); let q = s;
  if (soft) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = soft; q = s.connect(f); } q.connect(g).connect(p).connect(to); s.start(ac.currentTime + delay); return s;
}
export function play(n, v = 1, rate = 1, pan = 0, delay = 0) { return out(n, v, rate, pan, delay, sfx); }
const lane = (n, v = 1, rate = 1, pan = 0, delay = 0, soft = 0) => out(n, v, rate, pan, delay, dry, soft);
export const any = (a, ...r) => play(a[Math.floor(Math.random() * a.length)], ...r);
/* never the same recording twice in a row */
const last = {}; function pick(a) { let n; do n = a[Math.floor(Math.random() * a.length)]; while (a.length > 1 && last[a[0]] === n); last[a[0]] = n; return n; }
function loop(n, to) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner(); s.buffer = B[n]; s.loop = true; s.loopStart = .06; s.loopEnd = B[n].duration - .06; f.type = 'lowpass'; f.frequency.value = 20000; g.gain.value = 0; s.connect(f).connect(g).connect(p).connect(to); s.start(0, .06); return { s, g, f, p }; }
export function music(k) { if (elName === k) return; elName = k; if (!el) return; el.src = `./assets/snd/music_${k}.mp3`; el.play().catch(() => {}); }
let resting = false; export function pauseAll(p) { resting = p; if (!ac) return; if (p) { ac.suspend(); el.pause(); } else { ac.resume(); if (elName) el.play().catch(() => {}); } }

/* ---------- the room: its own background, and how long sound hangs in it ---------- */
let rooms = [];
export function place(r) {
  if (here === r) return; here = r; if (!ac) return; const now = ac.currentTime;
  for (const a of rooms) { a.g.gain.setTargetAtTime(0, now, .35); setTimeout(() => { a.s.stop(); a.s.disconnect(); }, 1800); } rooms = []; if (!r) return;
  const [sec, amount] = r.echo, n = Math.floor(sec * ac.sampleRate), buf = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, k = .75 - .6 * t; y += ((Math.random() * 2 - 1) - y) * k; d[i] = i < 300 ? 0 : y * Math.pow(1 - t, 2.4); } }
  echo.buffer = buf; wet.gain.setTargetAtTime(amount, now, .1);
  for (const [f, v] of r.sound) get(f).then(() => { if (here !== r) return; const a = loop(f, sfx); a.g.gain.setTargetAtTime(v, ac.currentTime, .7); rooms.push(a); }).catch(e => console.error('sound', f, e));
}

/* ---------- the ball ---------- */
export function land(speed = 8, x = 0, big = false) { lane(pick(LAND), Math.min(.9, .4 + speed * .045), big ? .68 : rnd(.93, 1.06), x * .4); }
/* far: how far down the lane, 0 to 1. Highs fade as the ball rolls away */
export function rolling(speed, { far = 0, x = 0, gutter = false, big = false } = {}) {
  if (!ac) return; const t = ac.currentTime, set = (k, v) => { const L = loops[k]; if (!L) return; L.g.gain.setTargetAtTime(v, t, v ? .05 : .09); if (!v) return; L.s.playbackRate.setTargetAtTime((big ? .7 : 1) * (.62 + speed * .047), t, .08); L.f.frequency.setTargetAtTime(7500 - 5200 * far, t, .1); L.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, x * .5)), t, .1); };
  const v = speed ? Math.min(.75, .16 + speed * .058) * (1 - .38 * far) : 0; set('lane_roll', gutter ? 0 : v); set('gutter_roll', gutter ? Math.min(1, v * 1.5) : 0);
}
export const pit = (v = .7) => lane('pit', v, rnd(.92, 1.06));

/* ---------- pins ---------- */
let times = [];
/* v below zero: the ball dropped into the gutter */
export function hit(v, x = 0) {
  if (!ac) return; if (v < 0) { lane(pick(LAND), .55, 1.3, x); return; } if (v < .45) return;
  const t = ac.currentTime; times = times.filter(q => t - q < .07); if (times.length > 3) return; times.push(t);
  lane(pick(KNOCK), Math.min(.95, .1 + v * .13), rnd(.9, 1.12), x + rnd(-.12, .12), rnd(0, .008), Math.min(16000, 1500 + v * 2600));
}
/* n pins are on the move a tenth of a second after the ball got there */
export function crash(n, speed, x = 0) {
  if (!ac || n < 3) return; const f = pick(n > 5 ? BIG : PART); lane(f, LOUD[f] * Math.min(1, .3 + n * .05 + speed * .025), rnd(.95, 1.05), x * .35);
}
let fell = 0;
/* a pin goes flat on the deck and rocks */
export function tumble(x = 0) { if (!ac || ac.currentTime - fell < .16) return; fell = ac.currentTime; lane(pick(TUMBLE), rnd(.14, .26), rnd(.92, 1.1), x, 0, 6000); }

/* ---------- the pin machine, one sound per stage ---------- */
export function machine(k) {
  if (!ac) return; const t = ac.currentTime, m = loops.motor;
  if (k === 'down') { lane('sweep', .5, rnd(.98, 1.03)); if (m) m.g.gain.setTargetAtTime(.32, t, .12); }
  else if (k === 'grab') lane('setdown', .22, 1.35); else if (k === 'sweep') lane('swept', .6, rnd(.95, 1.04)); else if (k === 'set') lane('setdown', .62, rnd(.97, 1.03));
  else if (k === 'up') { lane('sweep', .26, 1.25); if (m) m.g.gain.setTargetAtTime(0, t, .22); } else if (m) m.g.gain.setTargetAtTime(0, t, .1);
}
