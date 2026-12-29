/* Motion Boxing punch test. The camera picture is never drawn, saved or sent. */
import * as THREE from 'three';
import { PunchReader } from './punch.js'; import { body, LAST } from './sham.js'; import { Fight } from './rules.js';
import { openWebcam } from './webcam.js'; import { CamRate } from './camrate.js'; import { Pace } from './pace.js';
import { makeFigure, fromTracker } from './coach.js'; import { makeFoe } from './foe.js'; import { makeRoom } from './room.js'; import * as A from './sound.js';
const $ = id => document.getElementById(id), text = (id, s) => { $(id).textContent = s; }, Q = new URLSearchParams(location.search), TEST = Q.has('test'), video = $('v');
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .1, 60);
R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.3; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const size = () => { R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
const G = { mode: 'menu', by: 'cam', level: 'normal', asleep: false }, reader = new PunchReader(), rate = new CamRate(), pace = new Pace(rate), keys = {}, acts = {}, me = { duck: 0, lean: 0, guard: 0 };
let foe, you, fight = null, check = null, stop = 0, T = 0, marker = null, latest = null, lag = 0, bigT = 0, warnT = 0, shakeA = 0, flecks;
const NAME = { straight: 'Straight', hook: 'Hook', upper: 'Uppercut' }, SIDE = { l: 'Left', r: 'Right' };
const big = (s, t = 1) => { text('big', s); $('big').style.opacity = 1; bigT = t; }, warn = s => { text('warn', s); $('warn').style.opacity = 1; warnT = .6; };

/* ---- the webcam ---- */
let lastV = -1, pumping = false;
function pump(now, meta) { video.requestVideoFrameCallback(pump); if (G.asleep || !video.srcObject || video.readyState < 2 || video.currentTime === lastV) return; lastV = video.currentTime; const t = meta?.mediaTime ?? performance.now() / 1000; taken.set(t, meta?.captureTime ?? performance.now()); if (taken.size > 90) taken.delete(taken.keys().next().value); rate.shot(t); marker.look(video, t); }
const taken = new Map(), TAPE = { info: {}, frames: [], events: [] }, r4 = v => Math.round(v * 1e4) / 1e4;
function see(lm, wl, t) {
  if (G.asleep) return; rate.read(t); const said = pace.check(); if (said) console.info(said); const at = taken.get(t); if (at) lag += (performance.now() - at - lag) * .1;
  const got = reader.push(t, lm, wl, video.videoWidth / video.videoHeight || 16 / 9); if (!lm) return; latest = { lm, wl, at: performance.now() };
  if (G.mode !== 'menu') { TAPE.frames.push([r4(t), G.mode, check?.now ?? '', ...[0, 11, 12, 13, 14, 15, 16, 23, 24].map(i => [r4(lm[i].x), r4(lm[i].y), r4(lm[i].visibility ?? 1), r4(wl[i].x), r4(wl[i].y), r4(wl[i].z)])]); if (TAPE.frames.length > 20000) TAPE.frames.shift(); }
  for (const p of got) punch(p);
}
async function openCam(tell) {
  if (marker && video.srcObject?.getVideoTracks()[0]?.readyState === 'live') return true;
  try { tell('Starting Camera…'); video.srcObject = await openWebcam(); await video.play(); lastV = -1; rate.reset(); pace.reset(true); const s = video.srcObject.getVideoTracks()[0]; TAPE.info.camera = { ...(({ width, height, frameRate }) => ({ width, height, frameRate }))(s.getSettings()) }; s.onended = () => { if (G.by === 'cam' && G.mode !== 'menu') { menu('Webcam Lost', 'Check that it is plugged in, then start again.'); } };
    tell('Loading Tracker…'); if (!marker) { const { createTracker } = await import('./tracker.js'); marker = await createTracker({ onPose: see }); } if (!pumping) { pumping = true; pump(); } return true;
  } catch (e) { console.error(e); closeCam(); const m = { NotAllowedError: 'Allow the camera from the icon in the address bar, then try again.', NotFoundError: 'No webcam found. Plug one in, then try again.', NotReadableError: 'Another app is using the camera. Close it, then try again.' }[e.name] || 'Motion tracking could not start. Try again, or use the mouse.'; text('mD', m); return false; }
}
function closeCam() { marker?.drop?.(); video.srcObject?.getTracks().forEach(t => t.stop()); video.srcObject = null; latest = null; pace.reset(); }

/* ---- what a punch does ---- */
function punch(p) {
  TAPE.events.push({ t: r4(p.t), hand: p.hand, kind: p.kind, speed: r4(p.speed || 0), ask: check?.now ?? null }); text('seen', `${SIDE[p.hand]} ${NAME[p.kind]}`); $('seen').style.color = '';
  if (check) return check.got(p.hand + ' ' + p.kind); if (G.mode === 'fight' && fight) { A.play('whoosh', .3, 0, 1); fight.punch(p); }
}
const V = new THREE.Vector3(), W = new THREE.Vector3();
function show(v) {
  const e = fight.e;
  if (v.type === 'tell') { foe.show('tell', v, e.for); text('tell', { jab: 'Jab', cross: 'Cross', hook: 'Hook: Duck', upper: 'Uppercut: Lean' }[v.blow]); }
  else if (v.type === 'strike') { foe.show('strike', v, e.for); A.play('whoosh', .5, 0, .9); }
  else if (v.type === 'miss' || v.type === 'ouch' || v.type === 'blocked') { foe.show('back', v, e.for); text('tell', ''); if (v.type === 'miss') { big('Hit Him', .7); A.play('cloth', .6); } else if (v.type === 'blocked') { A.play('light', .8); A.play('cloth', .7); shakeA = .012; } else { stop = .05; A.play('flesh', .8); A.play('heavy', .8); shakeA = .03; $('hpP').parentElement.animate([{ filter: 'brightness(1.8)' }, { filter: 'none' }], 250); } }
  else if (v.type === 'hit') { stop = v.big ? .05 : .03; const pan = v.hand === 'l' ? -.2 : .2; A.play('flesh', v.big ? 1 : .75, pan); A.play(v.big ? 'heavy' : 'light', v.big ? 1 : .7, pan); if (v.big) A.play('hurt', .6, 0, 1, .05); foe.at('Head', V); V.z += .1; V.x += v.kind === 'hook' ? (v.hand === 'l' ? -.09 : .09) : 0; if (v.kind === 'upper') V.y -= .06; burst(V, v.big); if (v.counter) big('Counter', .6); if (e.state === 'hurt' && e.t === 0) { foe.show('hurt', v, e.for); text('tell', ''); } }
  else if (v.type === 'foe-blocks' || v.type === 'foe-covers') { foe.show('cover'); A.play('light', .6); A.play('cloth', .8); text('tell', ''); }
  else if (v.type === 'over') { text('tell', ''); if (v.how === 'ko') { foe.show('down'); A.play('fall', 1, 0, 1, .55); } A.play('bell', .8); if (v.win) A.play('cheer', .7, 0, 1, .3); big(v.how === 'ko' ? 'Knockout' : v.how === 'down' ? "You're Down" : v.win ? 'You Win' : 'He Wins', 3); G.end = 3.2; }
}
/* spit and sweat off the point of contact. No flash on the body */
function makeFlecks(tex) { const N = 60, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3).fill(-9), v = new Float32Array(N * 3), life = new Float32Array(N); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, size: .022, transparent: true, opacity: .8, depthWrite: false, color: 0xe8ddcc })); o.frustumCulled = false; scene.add(o); let n = 0;
  return { add(at, k) { for (let i = 0; i < k; i++) { const j = n++ % N; p.set([at.x, at.y, at.z], j * 3); v.set([(Math.random() - .5) * 2.4, Math.random() * 1.8, (Math.random() - .5) * 2.2 - .6], j * 3); life[j] = .4; } }, step(dt) { for (let j = 0; j < N; j++) { if (life[j] <= 0) { p[j * 3 + 1] = -9; continue; } life[j] -= dt; v[j * 3 + 1] -= 7 * dt; for (let q = 0; q < 3; q++) p[j * 3 + q] += v[j * 3 + q] * dt; } g.attributes.position.needsUpdate = true; } }; }
const burst = (at, b) => flecks.add(at, b ? 18 : 9);

/* ---- punch check: asks for five of each and counts what the webcam saw ---- */
const ASK = [['l straight', 'Left Straight', 'Punch straight at him, then bring it back.'], ['r straight', 'Right Straight', 'Punch straight at him, then bring it back.'], ['l hook', 'Left Hook', 'Swing across, elbow bent.'], ['r hook', 'Right Hook', 'Swing across, elbow bent.'], ['l upper', 'Left Uppercut', 'Drop the fist, then drive it up.'], ['r upper', 'Right Uppercut', 'Drop the fist, then drive it up.'], ['duck', 'Duck', 'Bend your knees and drop.'], ['lean', 'Lean', 'Lean to either side.'], ['guard', 'Guard', 'Lower your hands, then raise both fists.']];
class Check {
  constructor() { this.i = -1; this.res = ASK.map(() => []); this.next(); }
  next() { this.i++; this.n = 0; this.wait = 2.4; this.open = false; this.sign = 0; if (this.i >= ASK.length) { this.done = true; return; } text('sT', ASK[this.i][1]); text('sD', ASK[this.i][2]); this.dots(); }
  get now() { return this.open ? ASK[this.i]?.[0] : null; }
  dots() { const r = this.res[this.i]; $('dots').replaceChildren(...Array.from({ length: 5 }, (_, k) => { const d = document.createElement('i'); d.className = r[k] ? (r[k] === 'y' ? 'y' : r[k] === '-' ? 'n' : 'w') : k === this.n && this.open ? 'now' : ''; return d; })); }
  got(what) { if (!this.open) return; this.mark(what === ASK[this.i][0] ? 'y' : what); }
  mark(s) { this.res[this.i][this.n++] = s; this.open = false; this.wait = this.n >= 5 ? 1 : .75; A.play(s === 'y' ? 'light' : 'cloth', .7); this.dots(); }
  step(dt) { if (this.done) return; const k = ASK[this.i][0], is = { duck: me.duck, lean: me.lean, guard: me.guard }[k]; if (this.open && is !== undefined) { if (!is) this.off = true; else if (this.off) return this.got(k); } this.wait -= dt; if (this.wait > 0) return; if (this.open) return this.mark('-'); if (this.n >= 5) return this.next(); this.open = true; this.off = false; this.wait = 2.2; big('Now', .45); A.play('click', .8); this.dots(); }
}
function results() {
  const rows = ASK.map(([k, name], i) => { const r = check.res[i], y = r.filter(v => v === 'y').length, miss = r.filter(v => v === '-').length, w = r.filter(v => v !== 'y' && v !== '-').map(v => { const [h, n] = v.split(' '); return `${SIDE[h]} ${NAME[n]}`; }); return [name, y, miss, w]; }), t = document.createElement('table');
  for (const [name, y, miss, w] of rows) { const r = t.insertRow(); r.insertCell().textContent = name; r.insertCell().textContent = `${y} of 5`; r.insertCell().textContent = [miss ? `${miss} not seen` : '', w.length ? `read as ${[...new Set(w)].join(', ')}` : ''].filter(Boolean).join(', '); } TAPE.info.check = rows; const sum = rows.reduce((a, r) => a + r[1], 0); return [t, sum];
}

/* ---- starting and stopping ---- */
function menu(t = 'Motion Boxing', d = 'Punch Test. Working name, early build, stand-in room.') { G.mode = 'menu'; fight = null; check = null; $('menu').hidden = false; $('hud').classList.add('off'); $('step').hidden = true; text('tell', ''); text('mT', t); text('mD', d); $('bSave').hidden = !TAPE.frames.length; text('bMode', G.by === 'cam' ? 'Playing With Webcam. Switch To Mouse' : 'Playing With Mouse. Switch To Webcam'); foe?.reset(); reader.reset(); latest = null; }
const bs = ['bCheck', 'bEasy', 'bNorm'];
async function begin(mode, level) {
  for (const b of bs) $(b).disabled = true; $('res').replaceChildren(); const snd = A.start(); if (G.by === 'cam' && !await openCam(s => text('mD', s))) { for (const b of bs) $(b).disabled = false; return; } await snd; for (const b of bs) $(b).disabled = false;
  $('menu').hidden = true; text('seen', ''); reader.reset(); G.level = level; G.next = mode; G.mode = 'set'; G.by === 'cam' ? big('Fists Up', 99) : ready();
}
function ready() { big('Fight', .7); if (G.next === 'check') { G.mode = 'check'; check = new Check(); $('step').hidden = false; big('Ready', .7); return; } G.mode = 'fight'; G.end = 0; fight = new Fight({ level: G.level }); foe.reset(); $('hud').classList.remove('off'); A.play('bell', .8); }
$('bCheck').onclick = () => begin('check', 'easy'); $('bEasy').onclick = () => begin('fight', 'easy'); $('bNorm').onclick = () => begin('fight', 'normal'); $('bMode').onclick = () => { G.by = G.by === 'cam' ? 'mouse' : 'cam'; if (G.by === 'mouse') closeCam(); menu(); };
$('bSave').onclick = () => { Object.assign(TAPE.info, { saved: new Date().toISOString(), reads: rate.reads, fps: rate.fps, behind: lag, readMs: marker?.ms, points: 'time, mode, asked for, then nose, shoulders, elbows, wrists, hips (left first): picture x, y, visibility, metres x, y, z' }); const u = URL.createObjectURL(new Blob([JSON.stringify(TAPE)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `punch-data-${Date.now()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); };
$('bCred').onclick = async () => { const md = await fetch('CREDITS.md').then(r => r.text()); $('credT').replaceChildren(...md.split('\n').filter(l => l.trim() && !l.startsWith('# ')).map(l => { const p = document.createElement(l.startsWith('##') ? 'h3' : 'p'); p.textContent = l.replace(/^[#\-\s]+/, ''); return p; })); $('cred').showModal(); }; $('credX').onclick = () => $('cred').close();

/* ---- mouse and keys ---- */
const throwIt = (hand, kind) => { if (G.by !== 'mouse' || !/fight|check/.test(G.mode) || acts[hand]) return; acts[hand] = { kind, p: 0, hit: false }; };
addEventListener('mousedown', e => { if (G.mode !== 'menu') throwIt(e.button === 2 ? 'r' : 'l', 'straight'); }); addEventListener('contextmenu', e => { if (G.mode !== 'menu') e.preventDefault(); });
addEventListener('keydown', e => { if (e.code === 'Escape' && G.mode !== 'menu') return menu('Stopped'); if (e.repeat) return; keys[e.code] = 1; const k = { KeyQ: ['l', 'hook'], KeyE: ['r', 'hook'], KeyZ: ['l', 'upper'], KeyC: ['r', 'upper'] }[e.code]; if (k) throwIt(...k); if (e.code === 'Space' && G.mode !== 'menu') e.preventDefault(); }); addEventListener('keyup', e => { delete keys[e.code]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
document.addEventListener('visibilitychange', () => { G.asleep = document.hidden; A.rest(document.hidden); if (document.hidden && G.mode !== 'menu') menu('Stopped', 'The game stops when you leave the page.'); });
const M = { duck: 0, lean: 0, guard: 0 };
function mouseBody(dt) {
  const on = { duck: keys.KeyS ? 1 : 0, lean: (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), guard: keys.Space ? 1 : 0 }; for (const k in M) M[k] += (on[k] - M[k]) * (1 - Math.exp(-dt * 18));
  for (const h of ['l', 'r']) { const a = acts[h]; if (!a) continue; a.p += dt / LAST[a.kind]; if (!a.hit && a.p > (a.kind === 'straight' ? .3 : .45)) { a.hit = true; punch({ hand: h, kind: a.kind, power: 1, t: T }); } if (a.p >= 1) delete acts[h]; }
  const free = !acts.l && !acts.r; me.duck = M.duck > .5; me.lean = Math.abs(M.lean) > .5 && !me.duck ? Math.sign(M.lean) : 0; me.guard = on.guard && free; const b = body({ acts: { ...acts }, ...M, t: T }); pose(b.lm, b.wl, M.lean * .22);
}
/* the see-through figure of the player. When the legs are out of the picture, they are bent to match the duck */
function pose(lm, wl, x) { const J = fromTracker(wl, lm); if ((lm[25].visibility ?? 1) < .5 || lm[25].y > 1.03) { const c = Math.min(.5, Math.max(0, reader.drop * .3)); for (const s of ['l', 'r']) { const a = Math.acos(Math.max(.4, 1 - c)), h = J['hp' + s]; J['kn' + s] = h.clone().add(new THREE.Vector3(0, -.42 * Math.cos(a), -.42 * Math.sin(a))); J['an' + s] = J['kn' + s].clone().add(new THREE.Vector3(0, -.42 * Math.cos(a), .42 * Math.sin(a))); } } you.pose(J, x); }

/* his own arms have to stand out: forearms and fists are drawn solid, the rest of him see-through. Told apart by the bones that move them */
function solidArms(f) { const parts = []; f.o.traverse(m => { if (m.isSkinnedMesh) parts.push(m); }); for (const m of parts) { const g = m.geometry, I = g.attributes.skinIndex, S = g.attributes.skinWeight, on = m.skeleton.bones.map(b => /forearm|lowerarm|hand|thumb|f_|index|middle|ring|pinky/i.test(b.name)), a = new Float32Array(I.count); for (let i = 0; i < I.count; i++) for (let j = 0; j < 4; j++) if (on[I.getComponent(i, j)]) a[i] += S.getComponent(i, j); g.setAttribute('arm', new THREE.BufferAttribute(a, 1));
    const cut = (mat, keep) => { mat.onBeforeCompile = h => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float arm; varying float vArm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArm = arm;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArm;').replace('#include <map_fragment>', `#include <map_fragment>\nif (${keep ? 'vArm < .5' : 'vArm >= .5'}) discard;`); }; mat.customProgramCacheKey = () => 'arm' + keep; }; const solid = m.material.clone(); solid.transparent = false; solid.opacity = 1; solid.color.set(0xb8392b); solid.roughness = .45; m.material.opacity = .3; cut(solid, true); cut(m.material, false); const n = m.clone(); n.material = solid; n.castShadow = true; n.frustumCulled = false; m.parent.add(n); } }

/* the mannequin's hands rest open: close them once, toward the palm, which faces the ground in its resting pose */
function closeHands(f) { f.o.updateMatrixWorld(true); const B = {}; f.o.traverse(b => { if (!b.isBone) return; const n = b.name.toLowerCase().replace(/[._-]/g, ''), s = /l$/.test(n) ? 'l' : 'r', q = n.match(/(index|middle|ring|pinky|thumb)0?([123])/); if (q) B[s + q[1] + q[2]] = b; else if (/hand[lr]$/.test(n)) B[s + 'hand'] = b; }); const at = b => b.getWorldPosition(new THREE.Vector3()); let n = 0; const turns = [];
  for (const s of ['l', 'r']) { const [h, m, i, p] = ['hand', 'middle1', 'index1', 'pinky1'].map(k => B[s + k]); if (!h || !m || !i || !p) continue; const dir = at(m).sub(at(h)).normalize(), palm = at(i).sub(at(p)).cross(dir).normalize(); if (palm.y > 0) palm.negate(); const ax = dir.clone().cross(palm).normalize();
    for (const k of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const j of [1, 2, 3]) { const b = B[s + k + j]; if (b) turns.push([b, ax.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize(), k === 'thumb' ? [.3, .5, .6][j - 1] : [1.25, 1.6, 1.1][j - 1]]); } }
  for (const [b, ax, a] of turns) { b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ax, a)); n++; } return n; }

/* ---- every picture ---- */
let before = performance.now(); const eye = new THREE.Vector3(.62, 1.86, 4.3), look = new THREE.Vector3(-.02, 1.2, 1.5);
function step(dt) {
  T += dt; if ((bigT -= dt) < 0) $('big').style.opacity = 0; if ((warnT -= dt) < 0) $('warn').style.opacity = 0;
  if (G.mode !== 'menu') { if (G.by === 'mouse') mouseBody(dt); else { me.duck = reader.duck; me.lean = reader.lean; me.guard = reader.guard; if (latest && performance.now() - latest.at < 500) pose(latest.lm, latest.wl, Math.max(-.35, Math.min(.35, reader.side * .36))); else warn("Can't See You Yet. Step Back Into The Picture"); if (G.mode === 'set' && reader.ready) ready(); } }
  else { const b = body({ t: T }); pose(b.lm, b.wl, 0); }
  if (check) { check.step(dt); if (check?.done) { const [t, sum] = results(); menu('Punch Check', `${sum} of 45 read right.`); $('res').replaceChildren(t); } }
  let k = dt; if (stop > 0) { stop -= dt; k = dt * .08; }
  if (fight) { const was = fight.e.state; for (const v of fight.step(k, me)) show(v); if (fight.e.state !== was && fight.e.state === 'wait') foe.show('wait'); $('hpP').style.transform = `scaleX(${fight.p.hp / 100})`; $('hpE').style.transform = `scaleX(${fight.e.hp / fight.e.full})`; text('clock', Math.ceil(fight.left)); if (fight.over && (G.end -= dt) < 0) { const p = fight.p; menu(fight.over.win ? 'You Win' : 'He Wins', `${p.landed} of ${p.thrown} punches landed. ${p.dodged} dodged, ${p.blocked} blocked.`); } }
  foe.step(k, T, !fight || fight.over); you.update(dt, 26); flecks.step(k);
  const mv = G.mode === 'menu', d = G.by === 'mouse' ? M.duck * .5 : Math.min(1, Math.max(0, reader.drop)) * .5, s = G.by === 'mouse' ? M.lean * .5 : Math.max(-1, Math.min(1, reader.side)) * .5, w = mv ? { x: 1.0 + .12 * Math.sin(T * .2), y: 1.5, z: 4.5 } : { x: .62 + s * .3, y: 1.86 - d * .4, z: 4.3 }; eye.x += (w.x - eye.x) * (1 - Math.exp(-dt * 6)); eye.y += (w.y - eye.y) * (1 - Math.exp(-dt * 6)); eye.z += (w.z - eye.z) * (1 - Math.exp(-dt * 4)); look.x += ((mv ? -.75 : -.02) - look.x) * (1 - Math.exp(-dt * 4)); shakeA *= Math.exp(-dt * 9);
  cam.position.set(eye.x + (Math.random() - .5) * shakeA, eye.y + (Math.random() - .5) * shakeA, eye.z); cam.lookAt(look);
}
function frame(now) { if (G.asleep) { before = now; return; } if (pace.skip(now)) return; const dt = Math.min(.05, (now - before) / 1000); before = now; step(dt); R.render(scene, cam); if (G.mode === 'menu' && rate.fps) text('info', `Webcam ${rate.fps.toFixed(0)} pictures a second, ${rate.reads.toFixed(0)} read, about ${lag.toFixed(0)} ms behind you.`); }
async function boot() {
  $('retry').hidden = true; text('loadMsg', ''); let n = 0; const tick = () => { $('load').querySelector('i').style.width = Math.min(100, ++n / 20 * 100) + '%'; };
  try { const [f, y, , tex] = await Promise.all([makeFoe(tick), makeFigure({ ghost: true, body: 0x8fd0c8, joint: 0x3f8f88 }).then(v => (tick(), v)), makeRoom(scene, tick), new THREE.TextureLoader().loadAsync('./assets/soft.webp')]); foe = f; you = y; solidArms(you); if (!closeHands(you)) console.warn('hands stay open'); flecks = makeFlecks(tex); foe.o.position.set(0, 0, 1.45); you.o.position.set(-.12, 0, 2.36); scene.add(foe.o, you.o);
    if (Q.has('mouse')) G.by = 'mouse'; menu(); step(.016); await R.compileAsync(scene, cam); $('load').remove(); window.ready = true; if (TEST) window.BOX = { G, me, step, foe, you, cam, scene, R, reader, keys, throwIt, get fight() { return fight; }, get check() { return check; }, draw: () => R.render(scene, cam), begin, see }; else R.setAnimationLoop(frame);
  } catch (e) { console.error(e); text('loadMsg', 'A file did not arrive. Check the connection, then try again.'); $('retry').hidden = false; }
}
$('retry').onclick = () => location.reload(); boot();
