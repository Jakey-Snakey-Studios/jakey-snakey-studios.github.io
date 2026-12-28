import * as THREE from 'three';
import * as P from './physics.js';
import * as A from './audio.js';
import { createStage } from './stage.js';
import { createFx } from './fx.js';
import { ALLEYS, BALLS, PINS, BONUS } from './alleys.js';
import { openWebcam, wideness } from './webcam.js'; import { Steady } from './steady.js';
import { frames, gameOver, freshRack, marks, soFar, streak } from './scoring.js';
import { Bowler, pull, flick, FLICK, HAND, script, CPU_GO } from './bowler.js';
import { createHands, Aim, bothUp, Twin } from './hands.js';
import { Turn } from './turn.js';
import { Grab, open as opened, around } from './grab.js';
import { SwingTracker, laneAngle, ballSpeed, view, handUp, tooClose } from './swing.js';
import { LEVELS, wobble, plan } from './cpu.js';
import { fromTracker } from './coach.js';
import { createLearn, createMini } from './learn.js';
const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search), HZ = P.HEAD_Z, TEST = qs.has('test');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), text = (id, t) => { if ($(id).textContent !== String(t)) $(id).textContent = t; };

/* ---------- saved choices, bests and unlocks ---------- */
const save = Object.assign({ alley: 'retro', pins: 'auto', game: 'classic', players: 1, cpu: 'off', balls: ['auto', 'auto', 'auto', 'auto'], form: null, learned: false, hand: 'right', help: true, replay: true, debug: false, music: .5, sfx: .9, strikes: 0, best: {} }, JSON.parse(localStorage.getItem('jss-bowling') || '{}'));
const keep = () => { if (!TEST) localStorage.setItem('jss-bowling', JSON.stringify(save)); };
if (TEST) Object.assign(save, { best: {}, strikes: 0, form: null }); A.vol.music = save.music; A.vol.sfx = save.sfx;
if (save.ball) { save.balls[0] = save.ball; delete save.ball; } if (!ALLEYS[save.alley]) save.alley = 'retro';
const open = d => !d.need || save.strikes >= d.need;
const MODES = { classic: { name: 'Classic', N: 10, about: 'Ten frames, real rules' }, quick: { name: 'Quick', N: 3, about: 'Three frames for a short game' }, arcade: { name: 'Arcade', N: 10, about: 'Ten frames plus three 100-pin bonus rounds. Strikes earn extra balls' }, hundred: { name: '100 Pins', N: 0, about: 'Three giant balls at 100 pins' } };

/* ---------- scene ---------- */
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(44, 1, .05, 90);
function size() { R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();
let shown = window.bootBar(); const loadBar = k => { shown = Math.max(shown, k); document.querySelector('#load i').style.width = `${Math.round(shown * 100)}%`; }; /* never runs backwards */
await new Promise((ok, no) => { const s = document.createElement('script'); s.src = './lib/ammo.wasm.js'; s.onload = ok; s.onerror = no; document.head.append(s); }); await P.load(() => window.Ammo());
const part = [0, 0], S = await createStage(scene, R, HZ, loadBar), fx = createFx(scene, S, R);
await Promise.all([document.fonts.load('40px Chango'), document.fonts.load('600 20px Fredoka'), S.load(save.alley, k => { part[0] = k; loadBar(.2 + part[0] * .65 + part[1] * .15); }), fx.cast(save.alley, k => { part[1] = k; loadBar(.2 + part[0] * .65 + part[1] * .15); })]);

/* aim guide: arrows that run up the lane */
const chev = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(12, 92); g.lineTo(32, 40); g.lineTo(52, 92); g.stroke(); const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
const aimM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: chev }, c: { value: new THREE.Color() }, off: { value: 0 }, rep: { value: 20 }, a: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D map; uniform vec3 c; uniform float off, rep, a; varying vec2 u; void main(){ float t = texture2D(map, vec2(u.x, u.y * rep - off)).a; gl_FragColor = vec4(c, t * a * smoothstep(0., .06, u.y) * (1. - smoothstep(.55, 1., u.y))); \n#include <colorspace_fragment>\n }' });
const aim = new THREE.Mesh(new THREE.PlaneGeometry(.11, 1), aimM); aim.rotation.order = 'YXZ'; aim.rotation.x = -Math.PI / 2; aim.renderOrder = 3; scene.add(aim);
function setAim(x, deg, len) { const a = deg * Math.PI / 180; aim.scale.set(wide() ? 2.6 : 1.5, len, 1); aimM.uniforms.rep.value = len / (wide() ? 1.1 : .8); aim.rotation.y = -a; aim.position.set(x + Math.sin(a) * len / 2, .006, -Math.cos(a) * len / 2); }

/* ---------- game ---------- */
const bowler = new Bowler(), spin0 = new THREE.Quaternion(); const lane = P.makeWorld(); let big100 = null, world = lane; const swing = new SwingTracker(), turn = new Turn(), wide = () => world.wide;
const G = { mode: 'menu', phase: 'menu', x: 0, tx: 0, hand: save.hand, help: save.help, before: 10, wait: 0, lastAngle: 0, players: [], turn: 0, tab: 'alley', paused: false };
const nameOf = i => G.players[i]?.name || `Player ${i + 1}`;
const me = () => G.players[G.turn], N = () => MODES[save.game].N, total = p => (N() ? soFar(p.rolls, N()) : 0) + p.bonus;
const say = t => text('msg', t);
let bigT = 0; function big(t, cls = '') { const b = $('big'); b.className = ''; void b.offsetWidth; b.textContent = t; b.className = 'on ' + cls; clearTimeout(bigT); bigT = setTimeout(() => { b.className = ''; }, 1950); }
function board() {
  const p = me(); if (!p) return; const n = N(), fs = n ? frames(p.rolls, n) : [], cur = fs.findIndex(f => !f.done);
  $('score').innerHTML = (n ? fs.map((f, i) => `<div class="${i === cur && !G.bonus ? 'on' : ''} ${i === n - 1 ? 'last' : ''}"><em>${i + 1}</em><i>${marks(f).join('') || '&nbsp;'}</i><b>${f.total ?? ''}</b></div>`).join('') : p.balls.concat(Array(3).fill('')).slice(0, 3).map((v, i) => `<div class="${i === p.balls.length ? 'on' : ''}"><em>Ball ${i + 1}</em><i>&nbsp;</i><b>${v}</b></div>`).join('')) + (save.game === 'arcade' ? `<div class="bon"><em>Bonus</em><b>${p.bonus}</b></div>` : '') + `<div class="tot"><em>Total</em><b>${total(p)}</b></div>`;
  $('who').innerHTML = G.players.length > 1 ? G.players.map((q, i) => `<p class="${i === G.turn ? 'on' : ''}"><span>${q.name}</span><b>${total(q)}</b></p>`).join('') : '';
}
let rackS = ''; function rack() { const k = world.pins.map(p => +P.looksUp(p)).join(''); if (k === rackS) return; rackS = k; const w = wide(), rows = w ? Array.from({ length: 10 }, (_, r) => Array.from({ length: 10 }, (_, i) => (9 - r) * 10 + i)) : [[6, 7, 8, 9], [3, 4, 5], [1, 2], [0]]; $('rack').className = w ? 'wide' : ''; $('rack').innerHTML = rows.map(r => `<div>${r.map(i => `<i class="${k[i] === '1' ? 'up' : ''}"></i>`).join('')}</div>`).join(''); }
const warming = () => G.mode === 'cam' && !me().cpu && me().warm.length < 2;
function prompt() {
  if (G.phase !== 'ready') return; const full = wide() ? 100 : 10, who = G.players.length > 1 ? `${me().name}: ` : ''; if (me().cpu) return say(`${me().name} is lining up`);
  const left = who + (G.before < full ? `${G.before} pin${G.before > 1 ? 's' : ''} left. ` : '');
  if (G.mode === 'mouse') return say(left + 'Move to line up. Hold the button, pull back, then flick up and let go.');
  const w = warming() ? `Throw ${me().warm.length + 1} of 2: go straight so the game learns your swing. ` : '';
  if (T < (G.noteT || 0)) return; if (turn.point) return say(`${marker?.palmOn ? 'Close your hand' : 'Hold still on a button'} to press. Lower it to bowl.`);
  say((w ? who + w : left) + (swing.state === 'swing' ? 'Swing it forward!' : swing.state === 'ready' ? 'Got the ball. Drop back and swing!' : !turn.fresh ? 'Lower your hands first.' : !turn.placed ? 'Stand in one spot.' : 'Hold both hands at your chest to bowl, or raise one to point.'));
}
/* a line that stays for a moment before the usual one comes back */
const note = t => { G.noteT = T + 1.6; say(t); };
function ready() { G.phase = 'ready'; bowler.reset(); G.flick = null; P.removeBall(world); G.before = P.standing(world); swing.sleep(); turn.mode = 'hand'; G.base ??= 0; follow(); swing.bias = me().bias; swing.hookBias = me().hookBias; G.cpuT = 0; G.cpuPlan = null; dress(); board(); prompt(); }
/* looks: chosen ball and pins, or the ones that suit the alley */
const ballsOpen = () => Object.keys(BALLS).filter(k => open(BALLS[k]));
const own = k => k === 'auto' || !BALLS[k] || !open(BALLS[k]) ? ALLEYS[save.alley].ball : k;
function ballFor(i) { const p = G.players[i]; return p?.cpu ? p.ball : own(save.balls[i] || 'auto'); }
function dress() { const k = G.phase === 'pick' ? ballFor(G.pick) : ballFor(G.mode === 'menu' ? 0 : G.turn); if (S.ballId !== k) S.ballStyle(k); S.ball.scale.setScalar(world.R / P.BALL_R); aimM.uniforms.c.value.set(BALLS[k].trail).lerp(new THREE.Color(1, 1, 1), .55); }
const pinLook = () => S.pinStyle(save.pins === 'auto' ? ALLEYS[save.alley].pins : save.pins);
function newGame(pick = false) {
  const old = G.players, n = save.players, cpu = LEVELS[save.cpu], fresh = i => ({ rolls: [], balls: [], bonus: 0, shift: 0, aim: 0, done: 0, strikes: 0, spares: 0, since: 0, name: `Player ${i + 1}`, warm: old[i]?.warm?.slice() || [], bias: old[i]?.bias || 0, hookBias: old[i]?.hookBias || 0 });
  G.players = Array.from({ length: n }, (_, i) => fresh(i)); if (G.taught && !G.players[0].warm.length) Object.assign(G.players[0], G.taught, { warm: G.taught.warm.slice() });
  if (cpu) { const mine = G.players.map((_, i) => ballFor(i)), L = Object.keys(BALLS).filter(k => !mine.includes(k)); G.players.push({ ...fresh(n), warm: [], name: `CPU ${cpu.name}`, cpu: save.cpu, ball: old[n]?.cpu && !pick && old[n].ball || L[Math.floor(Math.random() * L.length)] }); }
  G.turn = 0; G.bonus = null; G.warmThrow = false; G.got = []; fx.stop(); $('over').close(); const go = () => { P.removeBall(lane); P.resetPins(lane); if (pick) pickBall(0); else play1(); };
  if (world !== lane) return toLane(go); go();
}
function play1() { turn.reset(); $('pick').hidden = true; $('hud').classList.remove('off'); if (save.game === 'hundred') { G.bonus = { left: 3, start: true }; return toWide(); } P.resetPins(world); ready(); if (G.players.length > 1) big(me().name, 'sm'); }
/* before a game every player picks a ball. The first choice always matches the alley. */
function pickBall(i) { G.phase = 'pick'; G.mid = false; $('pkQ').hidden = false; $('pkS').scrollLeft = 0; $('pkH').hidden = G.mode !== 'cam'; G.pick = i; G.x = G.tx = 0; $('hud').classList.add('off'); say(''); text('pkT', save.players > 1 ? `Player ${i + 1}, Pick Your Ball` : 'Pick Your Ball'); text('pkGo', i < save.players - 1 ? 'Next Player' : 'Start'); $('pick').hidden = false; balls(); $('pkS').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); $('pkGo').focus({ preventScroll: true }); dress(); }
function balls() { const now = save.balls[G.pick] || 'auto', x = $('pkS').scrollLeft; $('pkS').innerHTML = card('auto', now === 'auto', img('ball_' + ALLEYS[save.alley].ball) + '<span>Match Alley</span>', 'ball') + Object.entries(BALLS).sort((a, b) => !open(a[1]) - !open(b[1]) || (a[1].need || 0) - (b[1].need || 0)).map(([k, b]) => card(k, k === now, img('ball_' + k) + `<span>${open(b) ? b.name : `${b.need - save.strikes} more strikes`}</span>`, 'ball' + (open(b) ? '' : ' lock'))).join(''); $('pkS').scrollLeft = x; }
/* the same screen between throws: only this player's ball changes, the pins stay as they are */
function swapBall() { if (G.phase !== 'ready' || me().cpu) return; const x = G.tx; pickBall(G.turn); G.mid = true; G.x = G.tx = x; text('pkGo', 'Done'); $('pkQ').hidden = true; }
function picked() { if (G.phase !== 'pick') return; A.play('confirm', .7); if (G.mid) { G.mid = false; $('pick').hidden = true; $('hud').classList.remove('off'); turn.reset(); return ready(); } if (G.pick < save.players - 1) return pickBall(G.pick + 1); play1(); }
/* scene changes behind a red wipe */
let wiping = false; async function wipe(label, work) { wiping = true; G.phase = 'wait'; say(''); text2(label); $('wipe').classList.add('on'); await new Promise(r => setTimeout(r, 420)); await work(); await new Promise(r => setTimeout(r, label ? 650 : 120)); $('wipe').classList.remove('on'); wiping = false; }
const text2 = t => { $('wipe').firstElementChild.textContent = t; };
let bonusLoad = null; const getBonus = () => bonusLoad || (bonusLoad = S.load('bonus').then(() => { big100 ||= P.makeWorld(Math.random, true); }));
function toWide() { A.play('power', .7); wipe(save.game === 'hundred' ? '100 Pins' : 'Bonus Round', async () => { await getBonus(); world = big100; P.removeBall(world); P.resetPins(world); S.use('bonus'); S.pinStyle(save.pins === 'auto' ? 'classic' : save.pins); straight(); G.x = G.tx = 0; S.drawPins(world.pins); fx.ready(); A.music('bonus'); A.place(BONUS.room); }).then(() => { ready(); big(`${G.bonus.left} Ball${G.bonus.left > 1 ? 's' : ''}`, 'gold sm'); }); }
function toLane(then) { wipe('', async () => { P.removeBall(big100); world = lane; S.use(save.alley); pinLook(); unstraight(); G.x = G.tx = 0; A.music(ALLEYS[save.alley].music); A.place(ALLEYS[save.alley].room); }).then(then); }
function launch({ swingDeg = 0, peak = 3, hook = 0, raw = null }) {
  if (G.phase !== 'ready' || G.paused) return; const w = wide(); G.lastAngle = raw ? raw.angle : G.mode === 'mouse' ? mouseAngle(swingDeg) * (w ? 1.6 : 1) : laneAngle(swingDeg, G.help) * (w ? 2 : 1) + aimBy(); G.x = G.tx; REC.length = 0; G.hitSeen = G.pitted = false; G.crashAt = 0;
  bowler.release(G.x, world.R); G.flick = null; spin0.copy(S.ball.quaternion);
  P.throwBall(world, { x: G.x, angle: G.lastAngle, speed: raw ? raw.speed : ballSpeed(peak), hook: raw ? raw.hook : hook }); G.phase = 'roll'; say('');
  text('rA', Math.abs(swingDeg) < .5 ? 'Straight' : `${Math.abs(swingDeg).toFixed(0)}° ${swingDeg < 0 ? 'left' : 'right'}`); text('rS', `${peak.toFixed(1)} m/s`); text('rH', 'None');
}
/* a mouse is steadier than an arm, so a flick has to be straight: five degrees off is about seven centimetres at the pins */
const mouseAngle = d => Math.sign(d) * Math.min(1, Math.abs(d) / 35) * (G.help ? .5 : 2.29);
/* the CPU's turn: it lines up, settles, and throws */
function cpuTurn(dt) {
  const p = me(); G.cpuT += dt; if (!G.cpuPlan) { const h = G.players.filter(q => !q.cpu), y = h.reduce((a, q) => total(q) > total(a) ? q : a, h[0]), n = y.done, up = world.pins.filter(q => !q.down && !q.gone).map(q => ({ x: q.x, z: q.z })); G.cpuPlan = plan(up, wobble(p.cpu, { form: save.form, pace: n && N() ? total(y) / n : null, frames: n, lead: N() ? total(p) - total(y) : 0 }), p.cpu, Math.random, { half: world.half, head: HZ, wide: wide() }); G.cpuFrom = G.tx; }
  const g = G.cpuPlan, k = ease(G.cpuT, .35, 1.25); G.tx = G.cpuFrom + (g.x - G.cpuFrom) * k + .05 * Math.sin(G.cpuT * 5) * (1 - k); bowler.move(script(G.cpuT - .3)); if (G.cpuT > .3 + CPU_GO) { G.tx = g.x; launch({ raw: g }); }
}
function finish() {
  const p = me(), n = G.before - P.judge(world); G.warmThrow = false; G.phase = 'show'; G.wait = 1.15;
  if (wide()) { p.bonus += n; p.balls.push(n); G.bonus.left--; const clear = n === G.before; board(); if (n >= 50 || clear) { fx.strike(); big(clear ? 'All Clear!' : `${n} Pins!`, 'gold'); if (clear) p.bonus += 50; } else { big(n ? `${n} Pins` : 'Miss', 'sm'); A.play('crowd', .5); if (n > 25) fx.confetti(160); } G.next = clear ? 'fresh' : 'sweep'; return; }
  const full = G.before === 10; p.rolls.push(n); board(); const row = streak(p.rolls, N()); G.next = gameOver(p.rolls, N()) || freshRack(p.rolls, N()) ? 'fresh' : 'sweep';
  if (n === G.before && full) { p.strikes++; p.since++; const was = ballsOpen().length; if (!p.cpu) { save.strikes++; keep(); } if (ballsOpen().length > was) G.got.push(ballsOpen().find(k => BALLS[k].need === save.strikes)); big(row === 2 ? 'Double!' : row === 3 ? 'Turkey!' : row > 3 ? `${row} in a Row!` : 'Strike!', row > 2 ? 'gold' : ''); if (save.replay && REC.length > 20) { G.phase = 'replay'; G.rt = 0; } else { G.wait = 0; fx.strike(); } }
  else if (n === G.before) { p.spares++; big('Spare!'); fx.spare(); A.play('crowd', .7); }
  else big(n ? String(n) : world.ball.lost ? 'Gutter' : 'Miss', n ? '' : 'sm');
}
/* the pin machine, on a clock: bar down, table takes the standing pins, bar sweeps, table sets the pins, everything up.
   After a full rack there is nothing to pick up, so that part is skipped */
const ease = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function next() { G.phase = 'set'; G.st = 0; G.did = 0; G.lift = wide() ? 2.9 : .8; P.removeBall(world); }
function pinsetter(dt) {
  const t = G.st += dt, keepUp = G.next === 'sweep', w = wide(), z0 = w ? HZ + 2.05 : P.RAKE_Z, far = HZ - 1.25, /* on the wide lane everything hangs from the ceiling, so it travels further */ UP = w ? 2.9 : .8, TOP = w ? 3.3 : 1, dn = w ? 1.05 : .75, g = dn + .05, a = keepUp ? (w ? 1.75 : 1.35) : (w ? .7 : .5), b = a + (w ? 1.1 : .75), c = b + .5, d = c + (w ? 1.05 : .75), end = d + (w ? 1.1 : .7), step = (n, at, f) => { if (G.did === n && t > at) { G.did++; f(); } };
  step(0, 0, () => A.machine('down')); step(1, keepUp ? g : .4, () => { if (keepUp) { P.pickUp(world); A.machine('grab'); } });
  step(2, a + .08, () => A.machine('sweep')); step(3, b + .05, () => { P.clearDeck(world); if (!keepUp) P.newRack(world); });
  step(4, d, () => { P.putDown(world); A.machine('set'); }); step(5, d + .3, () => A.machine('up'));
  P.rake(world, TOP - (TOP - .125) * (ease(t, 0, w ? .65 : .35) - ease(t, d + .3, end - .05)), z0 + (far - z0) * (ease(t, a, b) - ease(t, b + .05, c))); if (t > a && t < b + .05) P.drag(world, world.rakeAt.z); if (w || t > a) P.intoPit(world);
  G.lift = UP * (1 - (keepUp ? ease(t, .3, dn) - ease(t, dn + .1, w ? 2.1 : a) : 0) - ease(t, c, d - .05) + ease(t, d + .08, w ? end : d + .5)); for (const p of world.pins) if (p.held) p.y = G.lift;
  if (t > end && !fx.on) after();
}
/* whose turn, bonus rounds, and the end */
function after() {
  const p = me(), L = G.players.length;
  if (G.bonus) {
    if (G.bonus.left > 0) return ready();
    if (G.turn < L - 1) { G.turn++; G.bonus.left = save.game === 'hundred' ? 3 : 1 + Math.min(2, me().since); P.resetPins(world); ready(); return big(me().name, 'sm'); }
    if (save.game === 'hundred') return results();
    G.bonus = null; G.turn = 0; for (const q of G.players) q.since = 0; return toLane(() => { P.resetPins(lane); ready(); });
  }
  const done = frames(p.rolls, N()).filter(f => f.done).length; if (done === p.done) return ready(); p.done = done;
  if (G.turn < L - 1) { G.turn++; ready(); return big(me().name, 'sm'); }
  if (save.game === 'arcade' && (done === 3 || done === 6 || done === 9)) { G.turn = 0; G.bonus = { left: 1 + Math.min(2, me().since) }; for (const q of G.players) q.balls = []; return toWide(); }
  if (done === N()) return results(); G.turn = 0; ready(); if (L > 1) big(me().name, 'sm');
}
function results() {
  G.phase = 'over'; say(''); const L = G.players.map((p, i) => ({ p, i, t: total(p) })).sort((a, b) => b.t - a.t), top = L[0].t, H = L.filter(q => !q.p.cpu), mine = H[0].t, was = save.best[save.game] || 0, best = mine > was; if (best) save.best[save.game] = mine; if (N()) { const f = Math.min(280, H.reduce((a, q) => a + soFar(q.p.rolls, N()), 0) / H.length * 10 / N()); save.form = save.form === null ? Math.round(f) : Math.round(save.form * .65 + f * .35); } keep();
  text('oT', L.length > 1 ? (L[1].t === top ? 'It\'s a Tie!' : `${L[0].p.cpu ? 'CPU' : H.length === 1 ? 'You' : L[0].p.name} ${!L[0].p.cpu && H.length === 1 ? 'Win' : 'Wins'}!`) : best && was ? 'New Best!' : 'Final Score');
  $('oL').innerHTML = L.map((q, i) => `<p><b>${i + 1}</b><span>${q.p.name}</span><small>${N() ? `${q.p.strikes} strike${q.p.strikes === 1 ? '' : 's'}, ${q.p.spares} spare${q.p.spares === 1 ? '' : 's'}${save.game === 'arcade' ? `, ${q.p.bonus} bonus` : ''}` : q.p.balls.join(' + ')}</small><b>${q.t}</b></p>`).join('') + (best ? '' : `<p style="background:none">&nbsp;<span>Best: ${save.best[save.game]}</span></p>`);
  $('oU').innerHTML = G.got.length ? `<b>New balls:</b>` + G.got.map(k => `<div><img src="assets/ui/ball_${k}.webp" alt=""><br>${BALLS[k].name}</div>`).join('') : ''; $('over').showModal(); if (L[0].p.cpu) A.play('crowd', .6); else { fx.confetti(300); A.play('cheer', .9); }
}

/* ---------- strike replay ---------- */
const REC = []; let recT = 0; const ghostPins = Array.from({ length: 10 }, () => ({}));
function record(dt) { const b = world.ball; if (wide() || !b || b.z > HZ + 1.5 || REC.length > 150 || (recT += dt) < 1 / 90) return; recT = 0; REC.push([b.inWorld ? [b.x, b.y, b.z, b.q] : null, world.pins.map(p => [p.x, p.y, p.z, p.q, p.gone, p.cx, p.cy, p.cz])]); }
function replay(dt) { G.rt += dt; const i = Math.min(REC.length - 1, Math.floor(G.rt * 90 * .5)), f = REC[i]; f[1].forEach((a, k) => { const g = ghostPins[k]; [g.x, g.y, g.z, g.q, g.gone, g.cx, g.cy, g.cz] = a; }); S.ball.visible = !!f[0]; if (f[0]) { S.ball.position.set(f[0][0], f[0][1], f[0][2]); S.ball.quaternion.set(...f[0][3]); } if (G.rt > 2.1 || i === REC.length - 1) endReplay(); }
function endReplay() { if (G.phase !== 'replay') return; fx.strike(); next(); }

/* ---------- body tracking ---------- */
const track = { n: 0, hz: 0, ms: 0, ok: false, seen: 0 };
const video = document.createElement('video'); video.muted = true; video.playsInline = true;
let marker = null, mini = null;
function camSay(t) { if ($('camMsg').textContent !== t) $('camMsg').textContent = t; }
/* big in-game warning when the camera has lost the player for a moment */
const LOST = { body: ['Step Into View', () => 'The camera needs to see both shoulders'] };
let lostK = '', lostT = 0;
function lost(k) { const now = performance.now(); if (k !== lostK) { lostK = k; lostT = now; } const on = !!k && now - lostT > 700 && G.mode === 'cam' && G.phase === 'ready' && !G.paused && !me()?.cpu, w = $('warn'); if (on && !w.classList.contains('on')) { w.querySelector('b').textContent = LOST[k][0]; w.querySelector('span').textContent = LOST[k][1](); A.play('gutter', .25, 1.5); } w.classList.toggle('on', on); }
/* lm: picture landmarks 0..1, wl: body landmarks in metres. The picture is not mirrored, so player's right = smaller x. */
const twin = new Twin(); function onPose(lm, wl, t) {
  handsUp(lm, t);
  const right = G.hand === 'right', W = right ? 16 : 15;
  if (!lm || G.mode !== 'cam') return;
  const vis = i => (lm[i].visibility ?? 1) > .5 && lm[i].x > -.02 && lm[i].x < 1.02 && lm[i].y < 1.02;
  const body = vis(11) && vis(12);
  track.ok = !!body; tape(lm, wl, t);
  if (G.paused || G.phase === 'pick' || screen()) return lost(''); const cpu = !!me()?.cpu;
  if (!body && !cpu) { camSay('Get both shoulders in view'); lost('body'); prompt(); return; }
  /* the ball follows the player along the line, but not one who is walking about, pointing, or already swinging */
  if (G.phase === 'ready' && !cpu && turn.placed && !turn.point && !turn.k && swing.state !== 'swing') { G.base = clamp((.5 - (lm[11].x + lm[12].x) / 2) * 2.1 * view.k, -.42, .42); follow(); }
  /* mid-swing the hand blurs or dips out of the picture: keep following the tracker's estimate */
  const busy = turn.mode === 'throw', handOk = (lm[W].visibility ?? 1) > (busy ? .05 : .3) && lm[W].y < (busy ? 1.6 : 1.05);
  camSay(cpu ? `${me().name} is bowling` : tooClose(lm) ? 'Tracking you. Step back a little' : 'Tracking you'); lost('');
  const both = twin.push(lm, right, video.videoWidth / video.videoHeight || 16 / 9, t); if (busy && swing.state !== 'follow' && bothUp(lm)) { swing.sleep(); turn.mode = 'hand'; return; }
  let e = null; if (handOk && busy) { G.fed = T; e = swing.push({ t, x: -wl[W].x, ...handUp(wl, lm, W) }); }
  if (busy && handOk && G.phase === 'ready') bowler.track(fromTracker(wl, lm), right, lm[W].visibility ?? 1, t, swing.state === 'swing' || e?.type === 'release');
  if (e?.type === 'release' && both) { swing.sleep(); turn.mode = 'hand'; prompt(); return; }
  if (e) threw(t, e);
  const now = turn.push(t, lm, swing, right, G.phase === 'ready' && !cpu); if (now === 'throw') { G.fed = T; A.play('pop', .7); } if (now === 'raise') { A.play('confirm', .6); hands.rising(0); }
  if (!turn.point) { const q = turn.k > 0 ? Aim.spot(lm, video.videoWidth / video.videoHeight || 16 / 9, turn.side, turn.T * .7) : null; hands.rising(q ? turn.k : 0, q?.x ?? 0, q?.y ?? 0); }
  prompt();
}
/* what the throw reader made of the last picture */
function threw(t, e) {
  tapeEvent(t, e);
  if (e.type === 'release') {
    G.warmThrow = warming();
    const p = me(); if (G.warmThrow) p.warm.push({ raw: e.raw, hook: 0 });
    launch({ swingDeg: G.warmThrow ? 0 : e.swing, peak: e.peak });
    if (p.warm.length === 2 && G.warmThrow) swing.bias = p.bias = (p.warm[0].raw + p.warm[1].raw) / 2;
  } else if (e.type === 'hook') {
    if (G.warmThrow) { const p = me(); p.warm[p.warm.length - 1].hook = e.raw; if (p.warm.length === 2) swing.hookBias = p.hookBias = (p.warm[0].hook + p.warm[1].hook) / 2; }
    else if (world.ball) { world.ball.hook = e.hook * (G.help ? .7 : 1); $('rH').textContent = Math.abs(e.hook) < .05 ? 'None' : `${Math.round(Math.abs(e.hook) * 100)}% ${e.hook < 0 ? 'left' : 'right'}`; }
  } else {
    if (e.type === 'slow') note('A bit faster on the way up');
  }
}
/* swing recorder: body points and what the game made of them, never video */
const TP = { frames: [], events: [], info: {} }, r4 = v => Math.round(v * 1e4) / 1e4; window.BOWL = TP;
function tape(lm, wl, t) {
  const a = [r4(t), G.phase, swing.state, r4(track.lag || 0)]; for (const i of [11, 12, 13, 14, 15, 16, 23, 24]) a.push([r4(lm[i].x), r4(lm[i].y), r4(lm[i].visibility ?? 1), r4(wl[i].x), r4(wl[i].y), r4(wl[i].z)]);
  TP.frames.push(a); if (TP.frames.length > 24000) TP.frames.shift();
}
function tapeEvent(t, e) { const o = { t: r4(t), throwNo: (me()?.rolls.length ?? 0) + 1, player: G.turn + 1 }; for (const k in e) o[k] = typeof e[k] === 'number' ? r4(e[k]) : e[k]; TP.events.push(o); }
function saveTape() {
  if (!TP.frames.length) return big('No swings yet');
  Object.assign(TP.info, { saved: new Date().toISOString(), hand: G.hand, help: G.help, rolls: G.players.map(p => p.rolls), bias: swing.bias, detectMs: track.ms, delegate: track.on, points: 'left/right shoulder, elbow, wrist, hip: picture x, y, visibility, then metres x, y, z' });
  const u = URL.createObjectURL(new Blob([JSON.stringify(TP)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `bowling-swings-${Date.now()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); big('Saved');
}
$('save').onclick = saveTape;
let lastV = -1; const grab = new Grab(), steady = new Steady();
function pump(now, meta) {
  video.requestVideoFrameCallback(pump); if (asleep || video.readyState < 2 || video.currentTime === lastV) return; lastV = video.currentTime;
  /* time each picture by when the camera took it */
  track.lag = meta?.captureTime ? performance.now() - meta.captureTime : 0; marker.look(video, meta?.mediaTime ?? performance.now() / 1000);
}
/* one read camera picture: the pointer first, then the throw. hand: the pointing hand close up, when it was asked for */
function see(lm, wl, t, hand) {
  if (asleep) return; const asp = video.videoWidth / video.videoHeight || 16 / 9; track.ms = marker?.ms ?? 0; track.n++;
  const was = pointing(), click = hand !== undefined && grab.push(hand ? opened(hand) : null); if (hand) hands.shut(grab.closed); hands.push(lm, asp, performance.now() / 1000, click);
  /* the next picture brings the hand up close, while there is one to look at */
  const on = was && hands.up && lm; if (marker) marker.crop = on ? around(lm, hands.side, turn.T || .3, video.videoWidth || 1280, video.videoHeight || 720) : null; if (!on) { grab.reset(); hands.shut(false); }
  /* the pointer takes every picture; the throw gets them at an even 30 a second, however fast the camera is */
  const even = steady.push(t, lm, wl); if (!even) return; ({ t, lm, wl } = even); turn.see(t, lm, asp); if (learn.on) learn.onPose(lm, wl, t, asp);
  if (turn.point && !hands.up && reaching()) { turn.lowered(); prompt(); }
  /* the corner figure moves for a player who is in position, not for one on the way in or out */
  if (lm && G.mode === 'cam' && !learn.on && (turn.placed || turn.mode === 'throw')) mini?.pose(lm, wl, G.hand === 'right' ? 'r' : 'l');
  if (lm) onPose(lm, wl, t); else { track.ok = false; turn.push(t, null, swing, true); if (!pointing()) hands.rising(0); camSay("Can't see you yet"); if (!learn.on) lost('body'); }
}
/* turns the camera and tracker on. say(text) reports progress; true when it works */
let opening = null; const live = () => video.srcObject?.getVideoTracks()[0]?.readyState === 'live';
/* shut counts the times the camera was switched off. A start that was cut off by that is made again for everyone who still wants the webcam */
let shut = 0; const start = tell => { if (!opening) { const from = shut; opening = openCam(tell).then(ok => ({ ok, cut: !ok && from !== shut })).finally(() => { opening = null; }); } return opening; };
async function camera(tell) { let r = await start(tell); while (r.cut && G.mode !== 'mouse') r = await start(tell); if (G.mode === 'mouse') { closeCam(); return false; } return r.ok; }
/* mouse play needs no camera: switch it off, light and all */
function closeCam() { shut++; marker?.drop(); video.srcObject?.getTracks().forEach(t => t.stop()); video.srcObject = null; G.hands = false; hands.off(); }
/* the webcam starts with the game, so the hand works on the menu from the first moment. Only where the player has allowed the camera before: nobody is asked out of the blue */
async function autoCam() {
  try { if ((await navigator.permissions.query({ name: 'camera' })).state !== 'granted') return; } catch { return; }
  if (G.mode !== 'menu') return; const b = $('goCam'), ok = await camera(t => { b.textContent = t; }); if (!b.disabled) b.textContent = 'Play with Webcam';
  if (G.mode === 'mouse') closeCam(); else if (ok && G.mode === 'menu') G.hands = true;
}
async function openCam(tell) {
  if (marker && live()) return true; tell('Starting Camera…');
  try {
    const st = await openWebcam();
    video.srcObject = st; /* nothing from before the camera was closed may count now: its clock starts again */ lastV = -1; upT = 0; steady.reset(); twin.b = []; swing.sleep(); turn.reset(); grab.reset(); await video.play(); view.k = wideness(video); { const q = st.getVideoTracks()[0].getSettings(); TP.info.camera = { w: q.width, h: q.height, fps: q.frameRate }; }
    tell('Loading Tracker…'); mini ||= await createMini(R);
    const cold = !marker; if (cold) { const { createTracker } = await import('./tracker.js'); marker = await createTracker({ page: qs.has('onpage'), onPose: see }); track.on = marker.on; await marker.palm?.(); }
    if (document.hasFocus()) rest(false); if (cold) pump(); if (!live()) camErr = GONE; return live();
  } catch (e) {
    console.error(e); video.srcObject?.getTracks().forEach(t => t.stop()); video.srcObject = null;
    camErr = { NotAllowedError: ['Camera Blocked', 'Allow the camera from the icon in the address bar, then try again.'], NotFoundError: ['No Camera Found', 'Plug in a webcam, then try again.'], NotReadableError: ['Camera Busy', 'Another app is using the camera. Close it, then try again.'] }[e.name] || ['Tracking Failed', 'The motion tracking could not start. Try again, or play with the mouse.'];
  }
  return false;
}
const GONE = ['Webcam Lost', 'The webcam stopped sending pictures. Check that it is plugged in, then try again.'];
/* unplugged, or taken by another app, in the middle of a game: stop and say so. Back leaves the pause screen open */
function gone() { marker.drop(); hands.off(); video.srcObject = null; camErr = GONE; pause(); const again = async () => { if (!await camera(() => {})) oops(again); }; oops(again); }
/* after the tutorial, with neither the tutorial nor the menu showing */
const between = () => G.mode === 'learn' && !learn.on;
let camErr = ['', '']; function oops(again) { text('eT', camErr[0]); text('eD', camErr[1]); $('eMouse').hidden = G.mode !== 'menu' && !between(); $('eGo').onclick = () => { $('oops').close(); again(); }; $('oops').showModal(); A.play('gutter', .4, .8); }
 async function startCam() { const b = $('goCam'), was = G.mode; b.disabled = true; const ok = await camera(t => { b.textContent = t; }); b.disabled = false; b.textContent = 'Play with Webcam'; /* something else was picked while it was starting */ if (G.mode !== was || learn.on) { if (G.mode === 'mouse') closeCam(); return; } if (ok) begin('cam'); else oops(startCam); }
/* ---------- how to play ---------- */
const learn = createLearn({ scene, S, P, A, world: lane, hand: () => G.hand });
async function openLearn(then) { if (wiping || learn.on) return; let back = then; wipe('', async () => { await learn.load(); $('menu').hidden = true; P.removeBall(lane); P.resetPins(lane); G.mode = 'learn'; fx.ready(); A.music(ALLEYS[save.alley].music); }).then(() => { G.phase = 'learn'; learn.start(r => { learn.stop(); if (r.learned) G.taught = r.learned; if (!r.quit) { save.learned = true; keep(); } if (r.cam && !r.quit) return begin('cam', true); if (back && !r.quit) return startCam(); toMenu(); }); if (marker && live()) learn.camOn(); }); }
$('lCam').onclick = async () => { const b = $('lCam'); b.disabled = true; const ok = await camera(t => { b.textContent = t; }); b.disabled = false; b.textContent = 'Turn On Webcam'; if (!learn.on) return; if (ok) learn.camOn(); else oops(() => $('lCam').click()); };
$('lQuit').onclick = () => learn.close(); $('bHow').onclick = () => openLearn();
function begin(mode) { if (wiping) return; if (mode === 'mouse') closeCam(); if (document.hasFocus()) rest(false); G.hands = mode === 'cam'; turn.reset(); A.play('confirm', .7); G.mode = mode; G.phase = 'wait'; G.players = []; $('menu').hidden = true; $('cam').style.display = mode === 'cam' ? 'block' : 'none'; debug(); A.music(ALLEYS[save.alley].music); A.place(ALLEYS[save.alley].room); if (save.game === 'arcade') getBonus(); pinLook(); newGame(true); }

/* ---------- menu ---------- */
let want = save.alley, busy = false;
async function pickAlley(id) { save.alley = want = id; keep(); strip(); if (busy) return; busy = true; while (S.now?.id !== want) { const k = want; { const q = [0, 0], f = i => v => { q[i] = v; cardBar(k, q[0] * .85 + q[1] * .15); }; cardBar(k, .03); await Promise.all([S.load(k, f(0)), fx.cast(k, f(1))]); cardBar(k, 1); } if (k !== want) continue; for (const q of [...S.cache.keys()]) if (q !== k && q !== 'bonus' && q !== S.now?.id) S.free(q); const old = S.now?.id; S.use(k); if (old && old !== 'bonus') S.free(old); looks(); fx.ready(); if (G.mode === 'menu') A.place(ALLEYS[k].room); } busy = false; }
/* the chosen alley's card fills up while that alley loads */
let ld = ['', 1]; function cardBar(k, v) { ld = [k, v]; for (const c of document.querySelectorAll('#strip .ld')) if (c.dataset.k !== k || v >= 1) c.classList.remove('ld'); const c = v < 1 && G.tab === 'alley' && document.querySelector(`#strip [data-k="${k}"]`); if (c) { c.classList.add('ld'); c.style.setProperty('--p', v); } }
function looks() { pinLook(); dress(); }
const card = (k, on, body, cls = '') => `<button class="card ${cls}" data-k="${k}" aria-pressed="${on}">${body}</button>`, img = f => `<img src="assets/ui/${f}.webp" alt="" loading="lazy">`;
const TABS = {
  alley: { name: 'Alley', now: () => ALLEYS[save.alley].name, html: () => Object.entries(ALLEYS).map(([k, a]) => card(k, k === save.alley, img('alley_' + k) + `<span>${a.name}</span>`)).join(''), pick: pickAlley },
  game: { name: 'Game', now: () => MODES[save.game].name, html: () => Object.entries(MODES).map(([k, m]) => card(k, k === save.game, `<b>${m.name}</b><span>${m.about}</span>`, 'txt')).join(''), pick: k => { save.game = k; } },
  players: { name: 'Players', now: () => save.players, html: () => [1, 2, 3, 4].map(n => card(n, n === save.players, `${n}<span>${n > 1 ? 'Players' : 'Player'}</span>`, 'num')).join(''), pick: k => { save.players = +k; } },
  cpu: { name: 'CPU Player', now: () => LEVELS[save.cpu]?.name || 'Off', html: () => card('off', save.cpu === 'off', '<b>Off</b><span>Just the players here</span>', 'txt') + Object.entries(LEVELS).map(([k, l]) => card(k, k === save.cpu, `<b>${l.name}</b><span>${l.about}</span>`, 'txt')).join(''), pick: k => { save.cpu = k; } },
  pins: { name: 'Pins', now: () => save.pins === 'auto' ? 'Match Alley' : PINS[save.pins].name, html: () => card('auto', save.pins === 'auto', img('pin_' + ALLEYS[save.alley].pins) + '<span>Match Alley</span>', 'ball') + Object.entries(PINS).map(([k, b]) => card(k, k === save.pins, img('pin_' + k) + `<span>${open(b) ? b.name : `${b.need - save.strikes} more strikes`}</span>`, 'ball' + (open(b) ? '' : ' lock'))).join(''), pick: k => { if (k !== 'auto' && !open(PINS[k])) return A.play('gutter', .3, 1.6); save.pins = k; looks(); } },
};
function strip() { const x = $('strip').scrollLeft; $('tabs').innerHTML = Object.entries(TABS).map(([k, t]) => `<button role="tab" data-k="${k}" aria-selected="${k === G.tab}">${t.name}<small>${t.now()}</small></button>`).join(''); $('strip').innerHTML = TABS[G.tab].html(); $('strip').scrollLeft = x; if (ld[1] < 1) cardBar(...ld); { /* keep the chosen card on screen */ const s = $('strip'), c = s.querySelector('[aria-pressed=true]'); if (c) { const l = c.offsetLeft - s.offsetLeft, w = c.offsetWidth; if (l - 60 < s.scrollLeft) s.scrollLeft = l - 60; else if (l + w + 60 > s.scrollLeft + s.clientWidth) s.scrollLeft = l + w + 60 - s.clientWidth; } } const b = save.best[save.game]; text('best', [b ? `${MODES[save.game].name} best: ${b}` : '', save.strikes ? `${save.strikes} strike${save.strikes > 1 ? 's' : ''} all time` : ''].filter(Boolean).join('   ')); }
$('tabs').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (!k) return; G.tab = k; $('strip').scrollLeft = 0; strip(); $('tabs').querySelector(`[data-k="${k}"]`).focus({ preventScroll: true }); A.play('hover', .8); };
/* the mouse wheel slides the card rows sideways */
for (const q of ['strip', 'pkS']) $(q).addEventListener('wheel', e => { if (!e.deltaY) return; e.preventDefault(); $(q).scrollLeft += e.deltaY; }, { passive: false });
$('strip').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (!k) return; A.play('click', .8); TABS[G.tab].pick(k); keep(); strip(); $('strip').querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); };
function toMenu() { lost(''); const go = () => { G.mode = 'menu'; G.phase = 'menu'; G.hands = live(); autoCam(); G.bonus = null; G.players = []; fx.stop(); $('hud').classList.add('off'); $('cam').style.display = 'none'; $('menu').hidden = false; say(''); debug(); if (S.now.id !== save.alley) { P.removeBall(world); world = lane; if (S.cache.has(save.alley)) S.use(save.alley); else pickAlley(save.alley); } P.removeBall(lane); P.resetPins(lane); G.x = G.tx = 0; looks(); A.music('menu'); strip(); }; $('over').close(); $('pause').close(); G.paused = false; G.mid = false; $('pick').hidden = true; learn.stop(); wipe('', async () => go()).then(() => { if (G.mode === 'menu') G.phase = 'menu'; }); }

/* ---------- pause and settings ---------- */
const debug = () => { $('read').style.display = save.debug && G.mode !== 'menu' ? 'block' : 'none'; };
function panel() { $('hL').ariaPressed = G.hand === 'left'; $('hR').ariaPressed = G.hand === 'right'; for (const [id, v] of [['help', save.help], ['rep', save.replay], ['dbg', save.debug]]) { $(id).ariaPressed = v; text(id, v ? 'On' : 'Off'); } $('vM').value = save.music; $('vS').value = save.sfx; G.hand = save.hand; G.help = save.help; debug(); keep(); }
function pause() { if ($('pause').open || $('over').open || wiping) return; const inG = G.mode !== 'menu'; G.paused = inG; if (G.mode === 'cam') { if (G.phase === 'ready') swing.sleep(); turn.reset(); prompt(); } redraw = true; text('pT', inG ? 'Paused' : 'Settings'); text('pGo', inG ? 'Resume' : 'Done'); document.querySelectorAll('.ing').forEach(b => { b.hidden = !inG; }); document.querySelector('.cam.set').hidden = G.mode !== 'cam' || !!me()?.cpu; A.rolling(0); A.machine('stop'); A.duckMusic(inG ? .4 : 1); panel(); $('pause').showModal(); }
/* hands-free: a pointer on every menu while the webcam is in use, and both hands above the head to pause */
const hands = createHands({ skip: ['goMouse', 'eMouse', 'save', 'bCred', 'bFull', 'pFull', 'bHow', 'howGo'], onAim: () => A.play('hover', .5), root: () => pointing(), size: () => turn.T * .7, art: true, onGlide: (id, dt) => (Math.abs(id) === 1 ? move(id * dt * .28) : turnBy(id / 2 * dt * .9)), how: () => marker?.palmOn ? 'Raise a hand to point. Close it to press, or hold still' : 'Raise a hand to point. Hold still on a button to press it' });
const screen = () => !G.hands || wiping || learn.on || asleep ? null : [...document.querySelectorAll('dialog[open]')].pop() || ['pick', 'menu'].map($).find(q => !q.hidden) || null, pointing = () => screen() ?? (reaching() ? $('reach') : null);
/* ---------- hand controls between throws ---------- */
const reaching = () => turn.point && G.mode === 'cam' && !G.paused && !wiping && !asleep && !screen() && ['ready', 'roll', 'show', 'set', 'replay'].includes(G.phase), mine = () => G.phase === 'ready' && !me()?.cpu;
/* the hand adds a step sideways and a turn to where the player stands; both stay for that player until they are put back */
function follow() { const p = me(); if (G.mode !== 'cam' || !p || p.cpu) return; p.shift = clamp(p.shift, -.42 - G.base, .42 - G.base); G.tx = (G.base + p.shift) * (wide() ? 2.6 : 1); }
const AIM_MAX = 2.4, aimBy = () => G.mode === 'cam' && !me()?.cpu ? (me()?.aim || 0) * (wide() ? 2 : 1) : 0;
function move(d) { if (!mine()) return; me().shift += d; follow(); }
function turnBy(d) { if (mine()) me().aim = clamp(me().aim + d, -AIM_MAX, AIM_MAX); }
/* a bonus round starts straight, and everyone's own place and aim come back after it */
function straight() { for (const p of G.players) { p.kept = [p.shift, p.aim]; p.shift = p.aim = 0; } }
function unstraight() { for (const p of G.players) { [p.shift, p.aim] = p.kept || [0, 0]; p.kept = null; } }
$('rL').onclick = () => move(-.03); $('rR').onclick = () => move(.03); $('rA1').onclick = () => turnBy(-.15); $('rA2').onclick = () => turnBy(.15); $('rC').onclick = () => { if (mine()) { me().shift = me().aim = 0; follow(); } }; $('rBall').onclick = swapBall; $('rP').onclick = pause; $('rSkip').onclick = () => skip();
function reach() { const on = reaching(), own = on && mine(), q = $('reach'); if (q.hidden === on) q.hidden = !on; if (!on) return; for (const id of ['rL', 'rR', 'rA1', 'rA2', 'rC', 'rBall']) if ($(id).hidden === own) $(id).hidden = !own; const s = G.phase === 'replay' || G.phase === 'set' && fx.on; if ($('rSkip').hidden === s) $('rSkip').hidden = !s; }
let upT = 0, upL = 0; function handsUp(lm, t) { if (t - upL > .4) upT = 0; upL = t; if (!lm || G.mode !== 'cam' || G.phase !== 'ready' || G.paused || me()?.cpu || !bothUp(lm)) { upT = 0; return; } upT ||= t; if (t - upT > 1) { upT = 0; pause(); } }
/* asleep: another window or tab is in use. Nothing is drawn, tracked or heard, and a game in progress waits on the pause screen */
let asleep = false, redraw = false;
function rest(on) {
  if (on === asleep) return; asleep = on; A.pauseAll(on); if (!on) return; hands.off(); drag = null;
  const hold = () => { if (!asleep || G.paused || !['cam', 'mouse'].includes(G.mode) || G.phase === 'pick' || G.phase === 'over') return; if (wiping) return setTimeout(hold, 250); pause(); }; hold();
}
addEventListener('blur', () => { if (document.activeElement?.tagName !== 'IFRAME') rest(true); }); addEventListener('focus', () => rest(false)); addEventListener('pointerdown', () => rest(false), true); addEventListener('keydown', () => rest(false), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) rest(true); else if (document.hasFocus()) rest(false); }); addEventListener('resize', () => { redraw = true; });
/* full screen. Escape leaves it without telling the page, so a game in progress pauses then too */
let asked = false; function full() { asked = true; (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { asked = false; }); }
for (const id of ['bFull', 'pFull']) { $(id).hidden = !document.fullscreenEnabled; $(id).onclick = full; }
document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; for (const id of ['bFull', 'pFull']) text(id, on ? 'Exit Full Screen' : 'Full Screen'); if (!on && !asked && ['cam', 'mouse'].includes(G.mode) && G.phase !== 'pick') pause(); asked = false; });
function resume() { $('pause').close(); }
$('pause').onclose = () => { G.paused = false; turn.reset(); A.duckMusic(1); };
$('hL').onclick = () => { save.hand = G.hand = 'left'; panel(); }; $('hR').onclick = () => { save.hand = G.hand = 'right'; panel(); };
$('help').onclick = () => { save.help = !save.help; panel(); }; $('rep').onclick = () => { save.replay = !save.replay; panel(); }; $('dbg').onclick = () => { save.debug = !save.debug; panel(); };
$('vM').oninput = e => { save.music = A.vol.music = +e.target.value; A.setVol(); keep(); }; $('vS').oninput = e => { save.sfx = A.vol.sfx = +e.target.value; A.setVol(); keep(); }; $('vS').onchange = () => A.play('knock5', .8);
function relearn() { if (G.mode !== 'cam') return; const p = me(); p.warm = []; p.bias = p.hookBias = 0; if (G.phase === 'ready') ready(); big('Learning', 'sm'); }
$('again').onclick = () => { resume(); relearn(); };
$('pGo').onclick = resume; $('pRe').onclick = () => { resume(); newGame(); }; $('pQuit').onclick = toMenu; $('bSet').onclick = pause; $('oGo').onclick = () => newGame(true); $('pkGo').onclick = picked; $('pkQ').onclick = toMenu;
$('pkS').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (!k) return; if (k !== 'auto' && !open(BALLS[k])) return A.play('gutter', .3, 1.6); A.play('click', .8); save.balls[G.pick] = k; keep(); balls(); dress(); $('pkS').querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); }; $('oMenu').onclick = toMenu; $('over').oncancel = e => e.preventDefault();
$('bCred').onclick = async () => { if (!$('cT').innerHTML) { const md = await fetch('./CREDITS.md').then(r => r.text()); $('cT').innerHTML = md.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])).split('\n').map(l => l.startsWith('# ') ? '' : l.startsWith('## ') ? `<h3>${l.slice(3)}</h3>` : l.startsWith('- ') ? `<li>${l.slice(2).replace(/^(.*?): (https:\S+)$/, '<a href="$2" target="_blank" rel="noopener">$1</a>')}</li>` : l ? `<p>${l}</p>` : '').join(''); } $('cred').showModal(); }; $('cNo').onclick = () => $('cred').close();
document.addEventListener('click', e => { A.unlock(); if (e.target.closest('button') && !e.target.closest('#strip,#tabs,#pkS')) A.play('click', .7); }, true);
document.addEventListener('pointerdown', () => { A.unlock(); if (G.mode === 'menu') A.music('menu'); }, { once: true });
$('goCam').onclick = () => { if (save.learned) startCam(); else $('how').showModal(); }; $('howNo').onclick = () => { $('how').close(); save.learned = true; keep(); startCam(); }; $('howGo').onclick = () => { $('how').close(); openLearn(true); }; $('howX').onclick = () => $('how').close(); $('goMouse').onclick = () => begin('mouse'); $('eMouse').onclick = () => { $('oops').close(); begin('mouse'); }; $('eNo').onclick = () => { $('oops').close(); if (between()) toMenu(); };
/* arrow keys move between buttons in menus and panels: the nearest one in that direction */
addEventListener('keydown', e => {
  const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (!v || wiping) return;
  const root = document.querySelector('dialog[open]') || ['pick', 'learn', 'menu'].map($).find(q => !q.hidden); if (!root) return;
  const at = document.activeElement; if (at?.type === 'range' && v[0]) return;
  const all = [...root.querySelectorAll('button,input,a')].filter(q => !q.disabled && q.offsetParent); e.preventDefault(); const mid = q => { const b = q.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  let to = null; if (!root.contains(at) || !all.includes(at)) to = root.querySelector('[aria-pressed=true]') || root.querySelector('.go') || all[0]; else { const o = mid(at); let best = 1e9; for (const q of all) { if (q === at) continue; const m = mid(q), dx = m[0] - o[0], dy = m[1] - o[1], f = dx * v[0] + dy * v[1], s = Math.abs(dx * v[1]) + Math.abs(dy * v[0]); if (f < 6) continue; const k = f + s * 2.2; if (k < best) { best = k; to = q; } } }
  if (to) { to.focus({ focusVisible: true }); A.play('hover', .6); }
});
const skip = () => { if (G.phase === 'replay') endReplay(); else if (G.phase === 'set' && fx.on) fx.stop(); };
addEventListener('keydown', e => {
  if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && document.fullscreenEnabled) return full();
  if (G.phase === 'learn' || G.phase === 'pick') { if (e.code === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); if (learn.on) learn.close(); else if (G.mid) picked(); else toMenu(); } return; }
  if (e.code === 'Escape' && G.mode !== 'menu' && !document.querySelector('dialog[open]')) { e.preventDefault(); return pause(); } if (G.mode === 'menu' || document.querySelector('dialog[open]')) return;
  if (e.code === 'Space' || e.code === 'Enter') skip(); if (e.code === 'KeyS' && G.mode === 'cam') saveTape(); if (e.code === 'KeyR' && !wiping && G.phase !== 'over') newGame(); if (e.code === 'KeyC') relearn();
  if (e.code === 'KeyH') { save.help = !save.help; panel(); big(`Aim Help ${save.help ? 'On' : 'Off'}`, 'sm'); }
});
let drag = null; const C = $('c');
C.addEventListener('pointermove', e => { if (G.mode !== 'mouse' || G.paused) return; if (drag) drag.push([e.clientX, e.clientY, e.timeStamp]); else if (G.phase === 'ready' && !me().cpu && !G.flick) { const k = wide() ? 2.6 : 1; G.tx = clamp((e.clientX / innerWidth - .5) * 1.6, -.42, .42) * k; } });
C.addEventListener('pointerdown', e => { skip(); if (G.mode === 'mouse' && G.phase === 'ready' && !me().cpu && !G.paused && !G.flick) drag = [[e.clientX, e.clientY, e.timeStamp]]; });
addEventListener('pointerup', e => {
  if (!drag) return; const d = drag, z = [e.clientX, e.clientY, e.timeStamp]; drag = null; const near = d.filter(q => z[2] - q[2] < 250), a = near.length ? near.reduce((m, q) => q[1] >= m[1] ? q : m) : d[0], up = a[1] - z[1];
  if (up < 40 || G.phase !== 'ready' || G.paused) return; /* the invisible bowler finishes the swing, then the ball goes */
  G.flick = { t: G.pull > .8 ? .2 : 0, from: bowler.want.slice(), go: { swingDeg: Math.atan2(z[0] - a[0], up) * 57.3, peak: clamp(up / Math.max(20, z[2] - a[2]) * 1.5, .9, 4) } };
});

/* ---------- loop ---------- */
const cap = Number(qs.get('cap')) || 0, fast = TEST && Number(qs.get('speed')) || 1; let prev = performance.now(), acc = 0, fN = 0, fT = prev, T = 0; const cost = [];
let handT = prev;
function frame(now) {
  requestAnimationFrame(frame); /* the pointer moves on every picture, on the pause screen too, where the game itself stands still */ if (!asleep) hands.tick(Math.min(.1, (now - handT) / 1000)); handT = now; if (G.mode === 'cam' && marker && !opening && !asleep && !wiping && !live() && !['oops', 'pause', 'over'].some(q => $(q).open)) gone(); if (window.HOLD || (asleep || G.paused) && !redraw) { prev = now; return; } redraw = false; if (cap && now - prev < 1000 / cap - 2) return;
  const c0 = performance.now(), dt = Math.min(.05, (now - prev) / 1000); prev = now; T += dt; if (!G.paused) play(dt); draw(dt); if (TEST) { const ms = performance.now() - c0; cost.push(ms); if (ms > 25) (window.SLOW ||= []).push(`${G.phase} ${ms | 0}ms st${(G.st || 0).toFixed(1)}`); if (cost.length > 600) cost.shift(); }
  fN++; if (now - fT > 1000) { const s = (now - fT) / 1000; text('rF', `${Math.round(fN / s)} fps`); text('rT', G.mode === 'cam' ? `${Math.round(track.n / s)}/s, ${track.ms.toFixed(0)} ms` : 'Mouse'); fN = track.n = 0; fT = now; }
}
function play(dt) {
  if (G.phase === 'learn') { learn.update(dt); if (lane.ball) { acc += dt; let k = 0; while (acc > 1 / 240 && k++ < 30) { P.step(lane, 1 / 240); acc -= 1 / 240; } if (acc > .02) acc = 0; let n = 0; for (const v of lane.hits.splice(0)) if (n++ < 4) A.hit(v, 0); } return; }
  if (G.phase === 'ready' && me()?.cpu) cpuTurn(dt * fast);
  if (G.phase === 'ready') carry(dt * fast);
  if (G.phase === 'roll' || G.phase === 'show' || G.phase === 'set') {
    G.slow = Math.max(0, (G.slow || 0) - dt); acc += (G.slow > 0 ? dt * .45 : dt) * fast; const h = wide() ? 1 / 120 : 1 / 240; let k = 0;
    while (acc > h && k++ < 60) { if (G.phase === 'set') pinsetter(h); if (G.phase === 'wait' || G.phase === 'ready' || G.phase === 'over') { acc = 0; break; } P.step(world, h); if (G.phase === 'roll') record(h); acc -= h; } if (acc > h * 4) acc = 0;
    let n = 0; const bx = world.ball?.x || 0; for (const v of world.hits.splice(0)) if (G.phase !== 'set' && n++ < 4) A.hit(v, bx / 2); for (const x of world.falls.splice(0)) if (G.phase !== 'set') A.tumble(x * .6);
    const b = world.ball; if (G.phase === 'roll' && !G.hitSeen && b && world.hitT && b.z < HZ + (wide() ? 2.2 : .5) && !b.lost && !b.gutter) { G.hitSeen = true; G.crashAt = world.t + .09; fx.impact(b.x, b.z - world.R, Math.abs(b.vz)); S.shake(wide() ? .03 : .012); }
  }
  if (G.crashAt && world.t > G.crashAt) { G.crashAt = 0; A.crash(world.pins.filter(p => p.inWorld && Math.hypot(...p.v) > .5).length * (wide() ? .3 : 1), Math.abs(world.ball?.vz || 6), world.ball?.x || 0); }
  if (G.phase === 'roll' && world.ball?.done && !G.pitted) { G.pitted = true; A.pit(world.ball.gutter ? .45 : .8); }
  if (G.phase === 'roll') { const early = !wide() && world.ball?.done && world.t - world.hitT > .55 && P.judge(world) === 0; if (early || P.settled(world)) finish(); }
  if (G.phase === 'replay') replay(dt * fast); if (G.phase === 'show' && (G.wait -= dt * fast) < 0) next(); G.x += (G.tx - G.x) * Math.min(1, dt * 12);
}
/* who holds the ball this moment, and how */
function carry(dt) {
  const cpu = me()?.cpu, m = G.mode === 'mouse' && !cpu, f = m && G.flick; let held, low;
  if (cpu) { held = G.cpuT > .3; low = G.cpuT > 1.3; }
  else if (f) { f.t += dt; held = low = true; bowler.move(flick(f.from, f.t), hand1()); }
  else if (m) { const n = drag ? clamp((drag[drag.length - 1][1] - drag[0][1]) / (innerHeight * .2), 0, 1) : 0; /* flicking up must not take the arm back to the chest: it only follows slowly */ G.pull = drag ? Math.max(n, (G.pull || 0) - dt * .9) : 0; held = !!drag; low = G.pull > .3; bowler.move(drag ? pull(G.pull) : HAND.chest, hand1()); }
  else { /* player gone, or a hand that has to come down first: the ball goes back to the floor */
    if (turn.mode === 'throw' && T - G.fed > .8) { turn.rest(swing); prompt(); }
    held = turn.mode === 'throw' && (swing.state === 'ready' || swing.state === 'swing'); low = held && swing.state === 'swing'; }
  bowler.update(dt, { x: G.x, R: world.R, held, low }); if (f && f.t >= FLICK) launch(f.go);
}
const hand1 = () => G.hand === 'left' ? -1 : 1;
function draw(dt) {
  if (!S.now) return; const b = world.ball, ph = G.phase, rolling = ph === 'roll' || ph === 'show' || ph === 'set', B = S.ball;
  if (rolling) { B.visible = !!b && b.inWorld; if (b) { const o = bowler.offset(world.t) || [0, 0, 0]; B.position.set(b.x + o[0], b.y + o[1], b.z + o[2]); B.quaternion.set(...b.q).multiply(spin0); } } else if (ph === 'learn') { if (b) { B.visible = b.inWorld; B.position.set(b.x, b.y, b.z); B.quaternion.set(...b.q); } else learn.placeBall(B); } else if (ph !== 'replay') { B.visible = true; const p = ph === 'ready' && bowler.pos; if (p) B.position.set(...p); else B.position.set(G.x, world.R, 0); if (ph === 'menu' || ph === 'pick') B.rotation.set(-.35, T * .5, 0); else B.rotation.set(-.35 + (p ? bowler.tilt : 0), -.3 + G.x * 3, 0); }
  const air = ph === 'roll' && !!bowler.offset(world.t), run = (ph === 'roll' || ph === 'learn') && b && !b.done; if (ph === 'roll' && b && bowler.landed(world.t)) A.land(Math.abs(b.vz), b.x, wide()); A.rolling(run && !air && !G.paused ? Math.hypot(b.vx, b.vz) : 0, b ? { far: clamp(b.z / HZ, 0, 1), x: b.x, gutter: !!b.gutter, big: wide() } : {});
  aim.visible = ph === 'ready' || ph === 'roll' && run && b.z > HZ + 1; aimM.uniforms.off.value = T * 1.6; aimM.uniforms.a.value = ph === 'ready' ? .95 : .3; if (ph === 'ready') setAim(G.x, aimBy(), wide() ? 19.5 : 20.5); else if (run) setAim(G.x, G.lastAngle, -HZ - .3);
  if (run && !air && !b.gutter && !G.paused) { fx.trail(b, BALLS[S.ballId].trail, world.R, dt); if (ph === 'roll' && !wide() && streak(me().rolls, N()) >= 2) fx.blaze(b, world.R, dt); }
  const pins = ph === 'replay' ? ghostPins : world.pins; S.drawPins(pins); if (ph === 'set') S.machine(world.rakeAt.y, world.rakeAt.z, G.lift); else S.rake.visible = false;
  const shot = ph === 'menu' || ph === 'wait' && G.mode === 'menu' ? { pins: 'rack' }[G.tab] || 'menu' : ph === 'pick' ? 'ball' : ph === 'learn' ? learn.cam ? 'learnCam' : 'learn' : ph === 'replay' ? 'replay' : fx.on && (ph === 'set' || ph === 'show') ? 'party' : !rolling ? (ph === 'ready' && bowler.held ? 'hold' : 'aim') : !b || b.z < HZ + (wide() ? 4 : 1.25) || b.done || ph === 'show' ? 'pins' : 'follow';
  if (shot === 'pins' && G.shot === 'follow') G.slow = wide() ? 1 : .7; G.shot = shot; S.shoot(cam, shot, { x: G.x, ballZ: b ? b.z : 0, t: G.rt || 0, side: ph === 'learn' ? (G.hand === 'left' ? -1 : 1) : ph === 'ready' ? bowler.side : (REC[0]?.[0]?.[0] ?? 0) > 0 ? -1 : 1 }, dt);
  S.lights(T, run ? -b.z : null, fx.on); S.shadows(B, B.visible, pins, world.half); $('tag').className = ph === 'replay' ? 'on' : ''; text('tag', 'Replay'); reach();
  const camOff = rolling || ph === 'replay' || ph === 'pick'; $('cam').classList.toggle('off', camOff); $('msg').classList.toggle('off', rolling); $('hud').classList.toggle('off', G.mode === 'menu' || ph === 'replay' || ph === 'pick' || ph === 'learn' || shot === 'party'); rack();
  if (!G.paused) fx.update(dt, T); S.tick(dt); S.render(cam); if (G.mode === 'cam' && mini && !camOff && ph !== 'wait' && ph !== 'over') mini.render($('view'), dt, swing.state);
}
S.use(save.alley); looks(); fx.ready(); strip(); panel(); $('menu').hidden = false; loadBar(1); $('load').classList.add('off'); requestAnimationFrame(frame); autoCam();
if (/^(localhost|127\.)/.test(location.hostname)) setInterval(() => fetch('/ping').catch(() => {}), 20000);
if (TEST) window.T = { bowler, hands, turn, grab, see, note, pause, ready, swapBall, get marker() { return marker; }, rest, get asleep() { return asleep; }, S, scene, cam, G, learn, get mini() { return mini; }, get world() { return world; }, lane, swing, P, A, fx, frames, onPose, begin, launch, track, R, save, pickAlley, cost, strip, looks, toMenu, results, tick(dt) { T += dt; play(dt); draw(dt); } };
