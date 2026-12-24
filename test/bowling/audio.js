/* All sound: real recordings, a music track per alley, separate volumes. */
const N = ['hit1', 'hit2', 'hit3', 'hit4', 'pin1', 'pin2', 'pin3', 'pin4', 'pin5', 'drop', 'gutter', 'pinsetter', 'roll', 'cheer', 'crowd', 'power', 'boom', 'volcano', 'roar', 'cannon', 'cannon2', 'ghost', 'ghost2', 'coins', 'penguin', 'ice', 'ice2', 'ufo', 'thunder', 'room', 'ship', 'lava', 'click', 'confirm', 'hover', 'pop'];
const B = {}; let ac, sfx, mus, roll, amb, el, elName = '', duck = 1;
export const vol = { music: .5, sfx: .9 };
export function unlock() {
  if (ac) { ac.resume(); return; }
  ac = new AudioContext(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 8; lim.connect(ac.destination);
  sfx = ac.createGain(); sfx.connect(lim); mus = ac.createGain(); mus.connect(lim); setVol();
  for (const n of N) fetch(`./assets/snd/${n}.mp3`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { B[n] = b; if (n === 'roll') startRoll(); if (n === amb?.want) ambience(n); }).catch(e => console.error('sound', n, e));
  el = new Audio(); el.loop = true; ac.createMediaElementSource(el).connect(mus); if (elName) { const k = elName; elName = ''; music(k); }
}
export function setVol() { if (!ac) return; sfx.gain.setTargetAtTime(vol.sfx, ac.currentTime, .05); mus.gain.setTargetAtTime(vol.music * .55 * duck, ac.currentTime, .15); }
export function duckMusic(k) { duck = k; setVol(); }
export function play(n, v = 1, rate = 1, pan = 0, delay = 0) {
  if (!ac || !B[n]) return; const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = B[n]; s.playbackRate.value = rate; g.gain.value = v; p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(g).connect(p).connect(sfx); s.start(ac.currentTime + delay); return s;
}
export const any = (a, ...r) => play(a[Math.floor(Math.random() * a.length)], ...r);
function loop(n) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[n]; s.loop = true; s.loopStart = .05; s.loopEnd = B[n].duration - .05; g.gain.value = 0; s.connect(g).connect(sfx); s.start(); return { s, g }; }
function startRoll() { roll = loop('roll'); }
export function rolling(speed) { if (!roll) return; roll.g.gain.setTargetAtTime(speed ? Math.min(.55, .12 + speed * .045) : 0, ac.currentTime, speed ? .06 : .1); roll.s.playbackRate.setTargetAtTime(.75 + (speed || 6) * .045, ac.currentTime, .1); }
export function ambience(n, v = .16) { if (amb?.s) { const a = amb; a.g.gain.setTargetAtTime(0, ac.currentTime, .3); setTimeout(() => a.s.stop(), 1500); } amb = { want: n }; if (ac && B[n]) { amb = { ...loop(n), want: n }; amb.g.gain.setTargetAtTime(v, ac.currentTime, .6); } }
export function music(k) { if (elName === k) return; elName = k; if (!el) return; el.src = `./assets/snd/music_${k}.mp3`; el.play().catch(() => {}); }
export function pauseAll(p) { if (!ac) return; p ? ac.suspend() : ac.resume(); }
/* the crash: one full recording plus single knocks layered by how hard pins are hit */
let crashAt = -9, knocks = 0, knockAt = 0;
export function hit(v, x = 0) {
  if (!ac) return; const t = ac.currentTime; if (v < 0) { play('gutter', .9, 1, x); return; }
  if (v > 2.4 && t - crashAt > 1.6) { crashAt = t; any(['hit1', 'hit3', 'hit4'], Math.min(1, .45 + v * .08), .94 + Math.random() * .12, x * .5); return; }
  if (t - knockAt > .09) { knockAt = t; knocks = 0; } if (knocks++ > 2 || v < .5) return;
  any(['pin1', 'pin2', 'pin3', 'pin4', 'pin5'], Math.min(.6, .06 + v * .1), .9 + Math.random() * .3, x);
}
