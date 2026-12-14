/* Knuckle Row — Jakey Snakey Studios. Giant robot pit fights, one on one.
   Robots: Meshy models on Mixamo skeletons with rigid armour, animated with Mixamo motion capture and drawn live in 3D (three.js, bundled in lib/).
   The Scrapyard Pit and its crusher: built and rendered in Blender from the studio library (ambientCG textures, Poly Haven props).
   Sound: studio library (Mechanical Wave, Pole Position, Jake Fielding, BluezoneCorp, David Dumais, Justsoundeffects). Music: "Fight" by JonasBlakewood (Pixabay). */
(() => {
'use strict';
const VERSION = '0.14.0';
const H = 360; let W = 640;
const AW = 1000, FEET = 322;                  // arena width (game units) and the floor line the robots stand on
const SHOWCASE = /showcase/.test(location.hash);
const cv = document.getElementById('cv'), cvTop = document.getElementById('top'), cvGl = document.getElementById('gl');
const cxBot = cv.getContext('2d'), cxTop = cvTop.getContext('2d');
let cx = cxBot, RES = 1;

// ---------------------------------------------------------------- robots
// k: size on screen; sp: walk speed; hp; dmg: damage multiplier; rate: attack speed; heavy: shrugs off light hits
const ROBOTS = {
  anvil:  { name: 'Anvil', tag: 'Heavy Hitter', k: 1.28, sp: 62, hp: 220, dmg: 1.1, rate: 0.88, heavy: 1, col: '#f2b631', special: 'piston',
            blurb: 'Slow, armoured and built to flatten. Hammer fists hit like a pile driver.' },
  hornet: { name: 'Hornet', tag: 'Blade Striker', k: 1.2, sp: 104, hp: 210, dmg: 1.12, rate: 1.22, heavy: 0, col: '#e0353b', special: 'stinger',
            blurb: 'Light, fast and mean. Strikes in flurries and dashes through you.' },
};
// moves. clip: animation; spd: playback speed; dmg; kb: knockback; react: hurt | launch; cut: frames kept after impact
// win: [from, to] share of the clip that can hit (multi-hit moves); lunge: forward push; armor: can't be interrupted
const MOVES = {
  jab:     { clip: 'jab', spd: 1.2, dmg: 7, kb: 50, react: 'hurt', cut: 2, snd: 'hit1', stop: 0.06 },
  cross:   { clip: 'cross', spd: 1.15, dmg: 9, kb: 70, react: 'hurt', cut: 2, snd: 'hit2', stop: 0.07, lunge: 60 },
  hook:    { clip: 'hook', spd: 1.1, dmg: 12, kb: 110, react: 'hurt', cut: 2, snd: 'hit3', stop: 0.09, lunge: 70 },
  upper:   { clip: 'upper', spd: 1.05, dmg: 16, kb: 220, react: 'launch', cut: 3, snd: 'smash', stop: 0.13, shake: 6, lunge: 90 },
  kick:    { clip: 'kick', spd: 1.1, dmg: 13, kb: 170, react: 'hurt', cut: 2, snd: 'hit3', stop: 0.09 },
  spin:    { clip: 'spin', spd: 1.0, dmg: 9, kb: 200, react: 'launch', cut: 99, snd: 'hit2', stop: 0.07, win: [0.25, 0.8], lunge: 120, shake: 4 },
  air:     { clip: 'air', spd: 1.1, dmg: 12, kb: 200, react: 'launch', cut: 99, snd: 'hit3', stop: 0.1, shake: 4 },
  piston:  { clip: 'throw', spd: 1.0, dmg: 22, kb: 300, react: 'launch', cut: 4, snd: 'blast', stop: 0.15, shake: 9, armor: 1, wave: 1 },
  stinger: { clip: 'combo', spd: 1.35, dmg: 5, kb: 60, react: 'hurt', cut: 3, snd: 'hit1', stop: 0.04, win: [0.15, 0.85], lunge: 380, armor: 1, multi: 4 },
};
const PUNCHES = ['jab', 'cross', 'hook'];

// ---------------------------------------------------------------- assets
const IMG = {}, SPR = {}, SFX = {};
const SOUNDS = ['hit1', 'hit2', 'hit3', 'smash', 'fall', 'boom', 'crush', 'swing', 'step', 'power', 'steam', 'alarm', 'spark', 'blast'];
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function loadRobot(n) {
  const [, js] = await Promise.all([window.KR3D.load(n, 'models/' + n + '.glb'), fetch('models/' + n + '.json').then(r => r.json())]);
  for (const c of Object.values(js.clips)) {
    // the frame where the robot reaches furthest forward is the moment a strike lands
    let best = 0, bx = -1e9; c.f.forEach((f, i) => { if (f[4] + f[2] > bx) { bx = f[4] + f[2]; best = i; } });
    c.impact = best; c.reach = bx;
  }
  SPR[n] = { clips: js.clips };
}
async function loadFx() {
  const [img, js] = await Promise.all([loadImg('img/fx.webp'), fetch('img/fx.json').then(r => r.json())]);
  SPR.fx = { img, clips: js.clips };
}
let AC = null, master = null, musicEl = null;
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = SHOWCASE ? 0 : 0.9; master.connect(AC.destination);
    for (const n of SOUNDS) fetch('sfx/' + n + '.wav').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(buf => SFX[n] = buf).catch(() => {});
  } catch (e) {}
}
function sfx(n, vol = 1, rate = 1) {
  if (!AC || !SFX[n] || SHOWCASE || state !== 'play') return;
  const s = AC.createBufferSource(); s.buffer = SFX[n]; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
  const g = AC.createGain(); g.gain.value = vol; s.connect(g); g.connect(master); s.start();
}
function music(on) {
  if (SHOWCASE) return;
  if (!musicEl) { musicEl = new Audio('sfx/music.mp3'); musicEl.loop = true; musicEl.volume = 0.34; }
  if (on) { const p = musicEl.play(); if (p && p.catch) p.catch(() => {}); } else musicEl.pause();
}

// ---------------------------------------------------------------- input
const keys = {}, latch = { pun: false, kck: false, spc: false, jmp: false }, pad = { x: 0, y: 0 }, btn = { pun: false, kck: false, spc: false, blk: false }, prev = {};
const KEYMAP = { KeyJ: 'pun', KeyZ: 'pun', KeyK: 'kck', KeyX: 'kck', KeyL: 'spc', KeyC: 'spc' };
addEventListener('keydown', e => {
  if (!e.repeat) { if (KEYMAP[e.code]) latch[KEYMAP[e.code]] = true; if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) latch.jmp = true; }
  keys[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  audioInit(); if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
});
addEventListener('keyup', e => { keys[e.code] = false; });
function readInput() {
  let x = 0, up = false;
  if (keys.ArrowLeft || keys.KeyA) x -= 1; if (keys.ArrowRight || keys.KeyD) x += 1;
  let pun = keys.KeyJ || keys.KeyZ || btn.pun, kck = keys.KeyK || keys.KeyX || btn.kck, spc = keys.KeyL || keys.KeyC || btn.spc;
  let blk = keys.ArrowDown || keys.KeyS || keys.ShiftLeft || keys.ShiftRight || btn.blk;
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g) : null;
  if (gp) {
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (Math.abs(ax) > .3) x = Math.sign(ax); if (ay < -.6) up = true; if (ay > .6) blk = true;
    if (gp.buttons[14]?.pressed) x = -1; if (gp.buttons[15]?.pressed) x = 1; if (gp.buttons[12]?.pressed) up = true; if (gp.buttons[13]?.pressed) blk = true;
    pun = pun || gp.buttons[2]?.pressed; kck = kck || gp.buttons[1]?.pressed; spc = spc || gp.buttons[3]?.pressed; up = up || gp.buttons[0]?.pressed; blk = blk || gp.buttons[4]?.pressed || gp.buttons[5]?.pressed;
    if (gp.buttons[9]?.pressed && !prev.start) togglePause(); prev.start = gp.buttons[9]?.pressed;
  }
  if (pad.x || pad.y) { x = Math.abs(pad.x) > .35 ? Math.sign(pad.x) : 0; if (pad.y < -.6) up = true; if (pad.y > .6) blk = true; }
  const r = { x, blk, pun: (pun && !prev.pun) || latch.pun, kck: (kck && !prev.kck) || latch.kck, spc: (spc && !prev.spc) || latch.spc, jmp: (up && !prev.up) || latch.jmp };
  latch.pun = latch.kck = latch.spc = latch.jmp = false; prev.pun = pun; prev.kck = kck; prev.spc = spc; prev.up = up;
  return r;
}
function setupTouch() {
  const st = document.getElementById('stick'), zone = document.getElementById('stickZone');
  let id = null, ox = 0, oy = 0;
  zone.addEventListener('pointerdown', e => { audioInit(); id = e.pointerId; zone.setPointerCapture(id); ox = e.clientX; oy = e.clientY; st.style.left = (ox - 75) + 'px'; st.style.top = (oy - 75) + 'px'; st.classList.add('live'); move(e); });
  const move = e => { if (e.pointerId !== id) return; let dx = e.clientX - ox, dy = e.clientY - oy; const m = Math.hypot(dx, dy), R = 50; if (m > R) { dx *= R / m; dy *= R / m; } pad.x = dx / R; pad.y = dy / R; st.style.setProperty('--kx', dx + 'px'); st.style.setProperty('--ky', dy + 'px'); };
  zone.addEventListener('pointermove', move);
  const up = e => { if (e.pointerId !== id) return; id = null; pad.x = pad.y = 0; st.style.setProperty('--kx', '0px'); st.style.setProperty('--ky', '0px'); st.classList.remove('live'); };
  zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  const hold = (el, k) => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); btn[k] = true; if (k in latch) latch[k] = true; el.classList.add('down'); el.setPointerCapture(e.pointerId); });
    const off = () => { btn[k] = false; el.classList.remove('down'); };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  };
  hold(document.getElementById('bPun'), 'pun'); hold(document.getElementById('bKck'), 'kck'); hold(document.getElementById('bSpc'), 'spc'); hold(document.getElementById('bBlk'), 'blk');
  if (window.JSSCTL) JSSCTL.skin({ theme: 'wreck', buttons: { '#bPun': { icon: 'stomp', size: 'xl', pri: 1, label: 'Punch' }, '#bKck': { icon: 'boost', size: 'l', label: 'Kick' }, '#bSpc': { icon: 'blast', size: 'm', alt: 1, label: 'Special' }, '#bBlk': { icon: 'shield', size: 'm', label: 'Block' } }, stick: '#stick' });
}

// ---------------------------------------------------------------- helpers
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let shake = 0, hitStop = 0, slowT = 0, callout = null, fx = [], decals = [], waves = [];
const CAM = { z: 1.1, vx: AW / 2, vy: 200, kick: 0, kx: 0, ky: 0, focus: null };

// ---------------------------------------------------------------- fighters
let R = [], round = 1, wins = [0, 0], clock = 99, phase = 'intro', phaseT = 0, pick = 'anvil', crusher;
function newRobot(id, side, ai) {
  const D = ROBOTS[id];
  return { id, D, spr: id, name: D.name, side, ai, x: AW / 2 + side * 130, z: 0, vx: 0, vz: 0, face: -side, hp: D.hp, max: D.hp, pow: 0, k: D.k,
    st: 'idle', clip: 'idle', t: 0, spd: 1, mv: null, hits: 0, combo: 0, comboT: 0, stun: 0, inv: 0, block: false, blockT: 0, think: rnd(0.4, 0.9), stepT: 0, lieT: 0, burn: 0, juggle: 0 };
}
function clipOf(e) { return SPR[e.spr].clips[e.clip]; }
function play(e, clip, spd = 1) { if (e.clip !== clip) e.t = 0; e.clip = clip; e.spd = spd; }
function restart(e, clip, spd = 1) { e.clip = clip; e.t = 0; e.spd = spd; }
function frameIdx(e) { const c = clipOf(e), n = c.f.length, i = Math.floor(e.t * c.fps); return c.loop ? i % n : Math.min(n - 1, i); }
function clipDone(e) { const c = clipOf(e); return e.t * c.fps >= c.f.length; }
function foeOf(e) { return R[0] === e ? R[1] : R[0]; }
function resetRound() {
  const a = R[0], b = R[1];
  R = [newRobot(a ? a.id : pick, -1, a ? a.ai : SHOWCASE || state !== 'play'), newRobot(b ? b.id : (pick === 'anvil' ? 'hornet' : 'anvil'), 1, true)];
  fx = []; waves = []; slowT = 0; callout = null; clock = 99; phase = 'intro'; phaseT = 2.2; hitStop = 0;
  Object.assign(CAM, { z: 1.1, vx: AW / 2, vy: 200, kick: 0, focus: null });
  crusher = { t: rnd(9, 13), st: 'up', y: CRUSH.rest, warn: 0 };
  callout = { text: 'Round ' + round, sub: '', t: 1.4, big: 1 };
}
function newMatch(playerBot) {
  if (playerBot) pick = playerBot;
  round = 1; wins = [0, 0]; decals = []; R = []; resetRound();
}
function canHit(t) { return t.st !== 'down' && t.st !== 'getup' && t.st !== 'ko' && t.inv <= 0; }

// ---------------------------------------------------------------- combat
function reachOf(a, mv) { const c = SPR[a.spr].clips[MOVES[mv].clip]; return Math.max(50, c.reach) * a.k; }
function strike(a) {
  const mv = MOVES[a.mv], t = foeOf(a);
  if (!canHit(t) && !(t.st === 'launch' && t.z > 0 && t.juggle < 2)) return false;
  const dx = (t.x - a.x) * a.face;
  if (dx < -20 || dx > reachOf(a, a.mv) + 22 || Math.abs(t.z - a.z) > 90) return false;
  hit(t, a, mv); return true;
}
function hit(t, a, mv) {
  const dir = Math.sign(t.x - a.x) || a.face, dmg = mv.dmg * a.D.dmg;
  const hy = FEET - t.z - 120 * t.k;
  // blocking (facing the attacker, on the ground): chip damage, pushback, a shower of blue-white sparks
  if (t.block && t.z <= 0 && t.face === -dir && !mv.wave) {
    t.hp -= dmg * 0.15; t.vx = dir * mv.kb * 0.6; t.blockT = 0.25; a.pow = Math.min(100, a.pow + 3);
    sparks(t.x - dir * 30 * t.k, hy, -dir, 10, '#bfe6ff'); sfx('hit2', 0.7, 1.3); hitStop = Math.max(hitStop, 0.05);
    if (t.hp <= 0) t.hp = 1;
    return;
  }
  t.hp -= dmg; t.face = -dir; a.pow = Math.min(100, a.pow + dmg * 0.9); t.pow = Math.min(100, t.pow + dmg * 0.6);
  sparks(t.x - dir * 20 * t.k, hy, dir, mv.dmg >= 12 ? 26 : 14, '#ffb45a');
  if (mv.dmg >= 12) oil(t, dir);
  sfx(mv.snd, 1); if (mv.dmg >= 12) sfx('spark', 0.4);
  hitStop = Math.max(hitStop, mv.stop); if (mv.shake) shake = Math.max(shake, mv.shake);
  CAM.kick = Math.max(CAM.kick, mv.dmg >= 12 ? 0.06 : 0.025); CAM.kx = t.x; CAM.ky = hy;
  if (t.hp <= 0) { t.hp = 0; return ko(t, a, dir); }
  if (t.st === 'atk' && MOVES[t.mv].armor) return;           // specials power through
  if (mv.react === 'launch' || (t.st === 'launch' && t.z > 0)) launch(t, dir, mv.kb);
  else if (t.D.heavy && mv.dmg < 8) { t.vx = dir * mv.kb * 0.4; }
  else { t.st = 'hurt'; restart(t, Math.random() < .5 ? 'hurt' : 'hurt2', 1.6); t.vx = dir * mv.kb * (t.D.heavy ? 0.6 : 1); t.stun = t.D.heavy ? 0.3 : 0.4; t.mv = null; }
}
function launch(t, dir, kb) {
  t.st = 'launch'; restart(t, 'launched', 1.1); t.vx = dir * Math.max(kb, 160) * (t.D.heavy ? 0.75 : 1); t.vz = t.z > 0 ? 240 : 360; t.z = Math.max(t.z, 1); t.mv = null;
  t.juggle = (t.juggle || 0) + 1;
}
// a knockout: the last round of the match ends in a finisher, slow motion and a burst of scrap
function ko(t, a, dir) {
  launch(t, dir, 300); t.dying = true; phase = 'ko'; phaseT = 3.2;
  const other = foeOf(t), last = wins[R.indexOf(other)] + 1 >= 2;
  slowT = last ? 0.9 : 0.5; hitStop = Math.max(hitStop, 0.22); shake = Math.max(shake, 10); CAM.focus = { e: t, t: last ? 1.6 : 1 };
  sfx('boom', 1); sparks(t.x, FEET - 130 * t.k, dir, 50, '#ffd27a'); oil(t, dir); oil(t, -dir);
  if (last) { t.burn = 4; for (let i = 0; i < 14; i++) fx.push({ type: 'scrap', x: t.x, y: FEET - rnd(60, 180) * t.k, vx: dir * rnd(60, 420) + rnd(-80, 80), vy: -rnd(160, 520), r: rnd(0, 6), vr: rnd(-12, 12), s: rnd(3, 9), t: 0, life: 2.5 }); }
  callout = { text: a.crusher ? 'Crushed' : last ? 'Scrapped' : 'Knockdown', sub: other.name + ' takes the round', t: 2.2, big: 1 };
}
function sparks(x, y, dir, n, col) {
  for (let i = 0; i < n; i++) { const a = rnd(-1.2, 1.2) + (dir > 0 ? 0 : Math.PI); const v = rnd(180, 620); fx.push({ type: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rnd(60, 220), t: 0, life: rnd(0.18, 0.5), col }); }
  if (fx.length > 400) fx.splice(0, fx.length - 400);
}
// oil: robots bleed black, a burst from the hit and a slick on the floor
function oil(t, dir) {
  fx.push({ type: 'oil', x: t.x + rnd(-6, 6), y: FEET - 125 * t.k, t: 0, s: rnd(0.6, 0.9) * t.k, face: dir });
  decals.push({ x: t.x + dir * rnd(20, 60), y: FEET + rnd(-3, 6), s: rnd(0.6, 1.0), a: 0.9, rot: rnd(0, 6) });
  if (decals.length > 30) decals.shift();
}
function startMove(e, name) {
  const mv = MOVES[name]; e.st = 'atk'; e.mv = name; e.atkN = (e.atkN || 0) + 1; restart(e, mv.clip, mv.spd * e.D.rate); e.done = 0; e.hits = 0; e.lastHitI = -9;
  sfx('swing', 0.45, MOVES[name].dmg > 12 ? 0.8 : 1);
  if (mv.lunge) e.vx = e.face * mv.lunge;
  if (name === 'piston') { sfx('power', 0.8); sfx('steam', 0.7); }
  if (name === 'stinger') { sfx('power', 0.6, 1.4); e.inv = 0.25; }
}
function physicsAir(e, dt) {
  e.z += e.vz * dt; e.vz -= 1250 * dt; e.x += e.vx * dt;
  if (e.z <= 0) {
    e.z = 0;
    if (e.st === 'launch') {
      if (Math.abs(e.vz) > 280 && !e.bounced) { e.vz = 150; e.z = 1; e.bounced = true; e.vx *= 0.5; sfx('fall', 0.9); shake = Math.max(shake, 6); return; }
      e.st = 'down'; e.lieT = e.dying ? 99 : 0.7; e.vx = 0; e.bounced = false; e.juggle = 0; sfx('fall', 1); sfx('hit3', 0.5, 0.6); shake = Math.max(shake, 7);
      sparks(e.x, FEET - 6, 1, 8, '#ffb45a'); sparks(e.x, FEET - 6, -1, 8, '#ffb45a');
    }
  }
}
function walls(e) {
  const L = 40, Rr = AW - 40;
  if (e.x < L || e.x > Rr) {
    // slammed into the pit wall: bounce off it
    if (e.st === 'launch' && Math.abs(e.vx) > 120) { e.vx = -e.vx * 0.5; e.vz = Math.max(e.vz, 140); sfx('crush', 0.6, 1.3); shake = Math.max(shake, 6); sparks(e.x, FEET - 100, Math.sign(e.vx), 16, '#ffb45a'); }
    e.x = clamp(e.x, L, Rr);
  }
}
// robots never stand inside each other
function separate() {
  const [a, b] = R; if (a.z > 40 || b.z > 40) return;
  const min = 60 * (a.k + b.k) / 2, d = b.x - a.x;
  if (Math.abs(d) < min) { const p = (min - Math.abs(d)) / 2, s = Math.sign(d) || 1; a.x -= s * p; b.x += s * p; }
}

// ---------------------------------------------------------------- one robot
function robotUpdate(e, dt, inp) {
  if (e.inv > 0) e.inv -= dt; if (e.blockT > 0) e.blockT -= dt; e.comboT -= dt;
  if (e.burn > 0) { e.burn -= dt; if (Math.random() < dt * 18) fx.push({ type: 'fire', x: e.x + rnd(-24, 24) * e.k, y: FEET - e.z - rnd(30, 150) * e.k, t: 0, life: rnd(0.35, 0.6), s: rnd(0.5, 0.9), rise: 60 }); }
  const o = foeOf(e);
  if (e.st === 'down') { e.lieT -= dt; if (e.lieT <= 0) { e.st = 'getup'; restart(e, 'getup', 1.7); } return; }
  if (e.st === 'getup') { e.t += dt * e.spd; if (clipDone(e)) { e.st = 'idle'; e.inv = 0.5; } return; }
  if (e.st === 'launch') { e.t += dt * e.spd; physicsAir(e, dt); walls(e); return; }
  if (e.st === 'hurt') { e.t += dt * e.spd; e.stun -= dt; e.x += e.vx * dt; e.vx *= 0.86; walls(e); if (e.stun <= 0) e.st = 'idle'; return; }
  if (e.st === 'ko' || phase === 'ko' || phase === 'over') { play(e, 'idle', 0.8); e.t += dt * e.spd; e.x += e.vx * dt; e.vx *= 0.9; return; }
  if (e.st === 'atk') {
    const mv = MOVES[e.mv], c = clipOf(e); e.t += dt * e.spd; const i = frameIdx(e), n = c.f.length;
    e.x += e.vx * dt; e.vx *= mv.lunge > 200 ? 0.95 : 0.88; walls(e);
    if (e.z > 0) { physicsAir(e, dt); if (e.z <= 0) { e.st = 'idle'; e.vx = 0; } }
    const live = mv.win ? i >= Math.floor(n * mv.win[0]) && i <= Math.ceil(n * mv.win[1]) : i >= c.impact - 1 && i <= c.impact + 1;
    if (mv.wave) { if (i >= c.impact && !e.done) { e.done = 1; pistonWave(e); } }
    else if (live && e.hits < (mv.multi || 1) && i - e.lastHitI >= 3) { if (strike(e)) { e.hits++; e.lastHitI = i; e.landed = true; } }
    if (i >= c.impact + mv.cut || clipDone(e)) { e.st = e.z > 0 ? 'jump' : 'idle'; e.comboT = 0.4; }
    return;
  }
  if (e.st === 'jump') {
    physicsAir(e, dt); walls(e);
    const c = SPR[e.spr].clips.jump; e.clip = 'jump'; e.t = Math.min(c.dur * 0.6, e.t + dt);
    if ((inp.pun || inp.kck) && e.z > 20) { startMove(e, 'air'); e.vx = e.face * 140; e.t = Math.max(0, (SPR[e.spr].clips.air.impact - 3) / SPR[e.spr].clips.air.fps); }
    if (e.z <= 0) { e.st = 'idle'; e.vx = 0; sfx('step', 0.9, 0.8); shake = Math.max(shake, 3); }
    return;
  }
  // on the ground and free
  e.face = Math.sign(o.x - e.x) || e.face;
  e.block = !!inp.blk && e.z <= 0;
  if (e.block) { play(e, 'hurt2', 0); e.t = 0.12; e.vx *= 0.8; e.x += e.vx * dt; walls(e); return; }
  const fwd = inp.x === e.face;
  if (inp.spc && e.pow >= 50) { e.pow -= 50; startMove(e, e.D.special); return; }
  if (inp.jmp) { e.st = 'jump'; e.vz = 470; e.z = 1; e.vx = inp.x * (e.D.heavy ? 110 : 160); restart(e, 'jump', 1); e.t = SPR[e.spr].clips.jump.dur * 0.25; sfx('steam', 0.5, 1.2); return; }
  if (inp.kck) { startMove(e, fwd ? 'spin' : 'kick'); return; }
  if (inp.pun) {
    if (fwd && !(e.comboT > 0)) { startMove(e, 'upper'); return; }
    e.combo = e.comboT > 0 ? (e.combo + 1) % PUNCHES.length : 0; startMove(e, PUNCHES[e.combo]); return;
  }
  e.vx *= 0.8;
  if (inp.x) {
    const back = !fwd, sp = e.D.sp * (back ? 0.75 : 1);
    e.x += inp.x * sp * dt + e.vx * dt; play(e, 'walk', back ? -0.8 : 1); e.t += dt * Math.abs(e.spd) * (e.D.heavy ? 0.85 : 1.05);
    e.stepT -= dt; if (e.stepT <= 0) { e.stepT = e.D.heavy ? 0.55 : 0.4; sfx('step', e.D.heavy ? 0.8 : 0.5, e.D.heavy ? 0.85 : 1.15); if (e.D.heavy) shake = Math.max(shake, 1.5); }
  } else { e.x += e.vx * dt; play(e, 'idle', 1); e.t += dt; }
  walls(e);
}
// Anvil's Piston Slam: a shockwave rolls along the floor and throws whatever it reaches
function pistonWave(a) {
  waves.push({ x: a.x + a.face * 60 * a.k, dir: a.face, life: 0.75, a, hit: false });
  shake = Math.max(shake, 8); sfx('crush', 0.9); sparks(a.x + a.face * 70 * a.k, FEET - 4, a.face, 24, '#ffb45a');
}
function wavesUpdate(dt) {
  for (const w of waves) {
    w.x += w.dir * 520 * dt; w.life -= dt;
    if (Math.random() < 0.7) sparks(w.x, FEET - 4, w.dir, 2, '#ffcf7a');
    if (Math.random() < 0.5) fx.push({ type: 'fire', x: w.x + rnd(-8, 8), y: FEET - rnd(0, 20), t: 0, life: 0.35, s: rnd(0.5, 0.8), rise: 50 });
    const t = foeOf(w.a);
    if (!w.hit && Math.abs(t.x - w.x) < 40 && t.z < 30 && canHit(t)) { w.hit = true; hit(t, w.a, MOVES.piston); }
  }
  waves = waves.filter(w => w.life > 0 && w.x > 0 && w.x < AW);
}

// ---------------------------------------------------------------- the crusher
// A hydraulic press hangs over the left of the pit. An alarm and a red light give fair warning, then it slams.
const CRUSH = { x0: 132, x1: 324, rest: -100, drop: 150 };   // rests above the robots' heads, slams to the floor
function crusherUpdate(dt) {
  const c = crusher;
  if (phase !== 'fight') { c.y += (CRUSH.rest - c.y) * Math.min(1, dt * 3); if (c.st !== 'up') { c.st = 'up'; c.t = rnd(8, 12); c.warn = 0; } return; }
  c.t -= dt;
  if (c.st === 'up' && c.t <= 0) { c.st = 'warn'; c.t = 1.6; sfx('alarm', 0.8); }
  else if (c.st === 'warn') { c.warn += dt; if (c.t <= 0) { c.st = 'fall'; c.vy = 0; sfx('steam', 0.9, 0.8); } }
  else if (c.st === 'fall') {
    c.vy += 2600 * dt; c.y += c.vy * dt;
    if (c.y >= CRUSH.drop) {
      c.y = CRUSH.drop; c.st = 'hold'; c.t = 0.7; shake = Math.max(shake, 12); hitStop = Math.max(hitStop, 0.08); sfx('crush', 1); sfx('smash', 0.8);
      sparks(CRUSH.x0 + 10, FEET - 4, -1, 16, '#ffb45a'); sparks(CRUSH.x1 - 10, FEET - 4, 1, 16, '#ffb45a');
      for (const e of R) if (e.x > CRUSH.x0 - 10 && e.x < CRUSH.x1 + 10 && e.st !== 'ko') {
        const dir = e.x < (CRUSH.x0 + CRUSH.x1) / 2 ? -1 : 1, mv = { dmg: 30, kb: 380, react: 'launch', snd: 'hit3', stop: 0.15, shake: 12, wave: 1 };
        e.inv = 0; e.block = false; hit(e, { x: e.x - dir * 10, face: dir, D: { dmg: 1 }, name: 'The Crusher', crusher: 1, pow: 0 }, mv);
      }
    }
  } else if (c.st === 'hold') { c.t -= dt; if (c.t <= 0) { c.st = 'rise'; sfx('steam', 0.7); } }
  else if (c.st === 'rise') { c.y -= 110 * dt; if (c.y <= CRUSH.rest) { c.y = CRUSH.rest; c.st = 'up'; c.t = rnd(10, 15); c.warn = 0; } }
}

// ---------------------------------------------------------------- the computer's robot
function aiInput(e, dt) {
  const o = foeOf(e), r = { x: 0, blk: false, pun: false, kck: false, spc: false, jmp: false };
  e.think -= dt;
  const dist = Math.abs(o.x - e.x), dir = Math.sign(o.x - e.x) || 1, reach = reachOf(e, 'cross');
  // stay out of the crusher's way when it warns
  const underC = e.x > CRUSH.x0 - 30 && e.x < CRUSH.x1 + 30;
  if (crusher.st === 'warn' && underC) { r.x = 1; return r; }
  // block a punch that's coming
  // decide once per incoming attack whether to block it
  if (o.st === 'atk' && o.atkN !== e.sawN) { e.sawN = o.atkN; if (dist < reachOf(o, o.mv) + 40 && !MOVES[o.mv].wave && Math.random() < 0.35) e.guard = 0.5; }
  if (e.guard > 0) { e.guard -= dt; r.blk = true; return r; }
  if (dist > reach + 10) { r.x = dir; if (e.think <= 0 && Math.random() < 0.02) r.jmp = true; return r; }
  if (e.think <= 0) {
    e.think = rnd(0.25, 0.7) * (e.D.heavy ? 1.2 : 0.85);
    const p = Math.random();
    if (e.pow >= 50 && p < 0.35) r.spc = true;
    else if (p < 0.55) r.pun = true;
    else if (p < 0.75) { r.pun = true; r.x = dir; }
    else if (p < 0.9) r.kck = true;
    else { r.x = -dir; e.think = 0.3; }
  }
  if (o.st === 'down' && dist < 60) r.x = -dir;
  return r;
}

// ---------------------------------------------------------------- update
function update(dt) {
  if (callout) { callout.t -= dt; if (callout.t <= 0) callout = null; }
  if (hitStop > 0) { hitStop -= dt; return; }
  if (slowT > 0) { slowT -= dt; dt *= 0.3; }
  phaseT -= dt;
  if (phase === 'intro' && phaseT <= 0) { phase = 'fight'; callout = { text: 'Fight', t: 0.9, big: 1 }; sfx('boom', 0.6, 1.3); }
  const live = phase === 'fight';
  const idle = { x: 0, blk: false };
  for (const e of R) robotUpdate(e, dt, !live ? idle : e.ai ? aiInput(e, dt) : readInput());
  if (live || phase === 'ko') separate();
  wavesUpdate(dt); crusherUpdate(dt);
  for (const p of fx) {
    p.t += dt;
    if (p.type === 'spark') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; if (p.y > FEET) { p.y = FEET; p.vy *= -0.3; p.vx *= 0.6; } }
    else if (p.type === 'scrap') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 1100 * dt; p.r += p.vr * dt; if (p.y > FEET - 2) { p.y = FEET - 2; p.vy *= -0.35; p.vx *= 0.6; p.vr *= 0.5; } }
    else if (p.type === 'fire') p.y -= (p.rise || 0) * dt;
  }
  fx = fx.filter(p => p.type === 'oil' ? p.t < 0.6 : p.t < p.life);
  if (live) {
    clock -= dt;
    if (clock <= 0) { clock = 0; const [a, b] = R; const wi = a.hp / a.max >= b.hp / b.max ? 0 : 1; const l = R[1 - wi]; l.hp = 0; ko(l, R[wi], Math.sign(l.x - R[wi].x) || 1); callout.text = 'Time'; }
  }
  if (phase === 'ko' && phaseT <= 0) {
    const winner = R[0].hp > 0 ? 0 : 1; wins[winner]++;
    if (wins[winner] >= 2) { phase = 'over'; phaseT = 1.2; overWinner = winner; callout = { text: R[winner].name + ' Wins', t: 9, big: 1 }; }
    else { round++; resetRound(); }
  }
  if (phase === 'over' && phaseT <= 0 && phaseT > -1) {
    phaseT = -9;
    if (state === 'play' && !SHOWCASE) { showScreen('over'); music(false); }
    else { setTimeout(() => { if (state !== 'play') { newMatch(Math.random() < .5 ? 'anvil' : 'hornet'); } }, 1500); }
  }
  if (shake > 0) shake = Math.max(0, shake - dt * 30);
  cameraUpdate(dt);
}
let overWinner = 0;

// ---------------------------------------------------------------- camera director
// Keeps both robots in frame: tighter when they're close, wider when they're apart, a punch toward heavy hits,
// and a slow close-up on a knockout. The pit always fills the screen.
function cameraUpdate(dt) {
  const [a, b] = R;
  let tz, fx_, fy_, rate = 2.6;
  if (CAM.focus && CAM.focus.t > 0) {
    CAM.focus.t -= dt / (slowT > 0 ? 0.3 : 1);
    const e = CAM.focus.e; tz = 1.42; fx_ = e.x; fy_ = FEET - e.z - 110 * e.k; rate = 5;
    if (CAM.focus.t <= 0) CAM.focus = null;
  } else {
    const d = Math.abs(a.x - b.x);
    tz = clamp(1.38 - d / 900, 1.0, 1.3);
    fx_ = (a.x + b.x) / 2; fy_ = FEET - 120 - Math.max(a.z, b.z) * 0.4;
    if (crusher.st === 'warn' || crusher.st === 'fall') { tz = Math.min(tz, 1.08); }
  }
  const k = CAM.kick; CAM.kick = Math.max(0, CAM.kick - dt * 0.35);
  if (k > 0) { fx_ = fx_ * (1 - k * 4) + CAM.kx * k * 4; fy_ = fy_ * (1 - k * 4) + CAM.ky * k * 4; }
  CAM.z += (tz + k - CAM.z) * Math.min(1, dt * rate);
  CAM.vx += (fx_ - CAM.vx) * Math.min(1, dt * rate * 1.3);
  CAM.vy += (fy_ - CAM.vy) * Math.min(1, dt * rate);
  const hw = W / (2 * CAM.z), hh = H / (2 * CAM.z);
  if (hw * 2 > AW) CAM.z = W / AW;
  CAM.vx = clamp(CAM.vx, hw, AW - hw); CAM.vy = clamp(CAM.vy, hh, H - hh);
}

// ---------------------------------------------------------------- draw
const FONT = "Anton, Impact, 'Arial Narrow Bold', sans-serif";
let F3 = [];
function clipTime(e, c) { const d = c.dur, t = Math.max(0, e.t); return c.loop ? t % d : Math.min(t, d); }
function dropOf(e, c) {
  if (e.clip !== 'launched') return 0;
  const u = clipTime(e, c) * c.fps, i = Math.min(c.f.length - 1, Math.floor(u)), j = Math.min(c.f.length - 1, i + 1), w = u - i;
  return -((c.f[i][5] + c.f[i][3]) * (1 - w) + (c.f[j][5] + c.f[j][3]) * w);
}
function toScreen(x, y) { return [CAM.z * (x - CAM.vx) + W / 2, CAM.z * (y - CAM.vy) + H / 2]; }
function drawRobot(e, ox, oy) {
  const c = clipOf(e), drop = dropOf(e, c);
  let t = clipTime(e, c);
  if (e.clip === 'walk' && e.spd < 0) t = c.dur - (e.t % c.dur);   // walking backwards
  const [sx, sy] = toScreen(e.x + ox, FEET - e.z + drop * e.k + oy);
  F3.push({ key: e, spr: e.spr, clip: e.clip, t, x: sx, y: sy, depth: e.side * 4, s: 81 * e.k * CAM.z, face: e.face, alpha: 1, bulk: 1, skin: null,
    tint: e.blockT > 0 ? [0.75, 0.9, 1.3] : e.inv > 0 && e.st === 'atk' ? [1.3, 1.2, 1.0] : null });
}
function drawFlame(x, y, s, t, alpha = 1) {
  const F = SPR.fx && SPR.fx.clips.fire; if (!F || !(s > 0) || !isFinite(x + y)) return;
  const n = F.f.length, i = ((Math.floor(t * F.fps) % n) + n) % n || 0;
  const [fx_, fy, fw, fh, ox, oy] = F.f[i];
  cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = alpha;
  cx.translate(x, y); cx.scale(s, s); cx.drawImage(SPR.fx.img, fx_, fy, fw, fh, ox, oy, fw, fh); cx.restore();
}
function drawOil(p, x, y) {
  const B = SPR.fx && SPR.fx.clips.blood; if (!B) return;
  const i = Math.min(B.f.length - 1, Math.floor(p.t * B.fps)), [fx_, fy, fw, fh, ox, oy] = B.f[i];
  cx.save(); cx.filter = 'grayscale(1) brightness(0.28)'; cx.translate(x, y); cx.scale(p.face * p.s, p.s);
  cx.drawImage(SPR.fx.img, fx_, fy, fw, fh, ox, oy, fw, fh); cx.restore();
}
function drawDecal(d, x, y) {
  const B = SPR.fx && SPR.fx.clips.blood; if (!B) return;
  const [fx_, fy, fw, fh] = B.f[B.f.length - 1];
  cx.save(); cx.globalAlpha = d.a; cx.translate(x, y); cx.scale(d.s, d.s * 0.26); cx.rotate(d.rot);
  cx.filter = 'grayscale(1) brightness(0.16)'; cx.drawImage(SPR.fx.img, fx_, fy, fw, fh, -fw / 2, -fh / 2, fw, fh); cx.restore();
}
function worldT(ox, oy) { const z = CAM.z; cx.setTransform(z * RES, 0, 0, z * RES, (W / 2 - z * (CAM.vx - ox)) * RES, (H / 2 - z * (CAM.vy - oy)) * RES); }
function draw() {
  const ox = shake ? rnd(-shake, shake) : 0, oy = shake ? rnd(-shake, shake) * 0.6 : 0;
  cx = cxBot; cx.setTransform(RES, 0, 0, RES, 0, 0); cx.fillStyle = '#05060a'; cx.fillRect(0, 0, W, H);
  worldT(ox, oy);
  if (IMG.pit) cx.drawImage(IMG.pit, 0, 0, AW, H);
  // the crusher's warning light washes the floor red
  if (crusher.st === 'warn' && Math.floor(crusher.warn * 6) % 2 === 0) {
    const g = cx.createRadialGradient(228, FEET, 10, 228, FEET, 140); g.addColorStop(0, 'rgba(255,40,20,.45)'); g.addColorStop(1, 'rgba(255,40,20,0)');
    cx.fillStyle = g; cx.fillRect(80, FEET - 160, 300, 200);
  }
  for (const d of decals) drawDecal(d, d.x, d.y);
  for (const e of R) {
    const r = 40 * e.k * Math.max(0.45, 1 - e.z / 260);
    cx.fillStyle = 'rgba(0,0,0,.55)'; cx.beginPath(); cx.ellipse(e.x, FEET + 2, r, r * 0.2, 0, 0, Math.PI * 2); cx.fill();
  }
  F3 = []; for (const e of R) drawRobot(e, ox, oy);
  window.KR3D.frame(F3, drawDt);
  cx = cxTop; cx.setTransform(RES, 0, 0, RES, 0, 0); cx.clearRect(0, 0, W, H); worldT(ox, oy);
  // the crusher block, in front of the robots
  if (IMG.crusher) {
    // the rams stretch from the roof down to the block as it drops
    const q = IMG.crusher.height / H, by = crusher.y + 72;
    cx.drawImage(IMG.crusher, 120 * q, 0, 220 * q, 20 * q, 120, by - 420, 220, 420);
    cx.drawImage(IMG.crusher, 120 * q, 70 * q, 220 * q, 110 * q, 120, crusher.y + 70, 220, 110);
  }
  for (const p of fx) {
    if (p.type === 'spark') {
      const u = p.t / p.life; cx.strokeStyle = p.col; cx.globalAlpha = 1 - u; cx.lineWidth = 1.4; cx.globalCompositeOperation = 'lighter';
      cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); cx.stroke();
      cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    } else if (p.type === 'scrap') {
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.globalAlpha = Math.min(1, (p.life - p.t) * 2);
      cx.fillStyle = '#3a3630'; cx.fillRect(-p.s, -p.s * 0.4, p.s * 2, p.s * 0.8); cx.fillStyle = '#c9a23a'; cx.fillRect(-p.s, -p.s * 0.4, p.s * 2, 1.2); cx.restore();
    } else if (p.type === 'oil') drawOil(p, p.x, p.y);
    else { const u = p.t / p.life; drawFlame(p.x, p.y, p.s * (1 - u * 0.6), p.t + p.x * 0.01, 1 - u * u); }
  }
  for (const w of waves) for (let i = 0; i < 3; i++) drawFlame(w.x - w.dir * i * 14, FEET + 6, 0.7 - i * 0.12, w.life * 2 + i * 0.3, Math.min(1, w.life * 3));
  cx.setTransform(RES, 0, 0, RES, 0, 0);
  if (callout) {
    const u = 1 - callout.t / 1.4, sc = 1 + Math.max(0, 0.2 - u) * 2;
    cx.save(); cx.globalAlpha = Math.min(1, callout.t * 3); cx.translate(W / 2, H * 0.3); cx.scale(sc, sc);
    txt(callout.text.toUpperCase(), 0, -26, 50, '#f2b631', 'center');
    if (callout.sub) txt(callout.sub.toUpperCase(), 0, 30, 15, '#e6e9ef', 'center');
    cx.restore();
  }
  drawHud();
}
function txt(s, x, y, size, col, align = 'left') {
  cx.font = `${size}px ${FONT}`; cx.textAlign = align; cx.textBaseline = 'top';
  cx.fillStyle = '#000'; cx.fillText(s, x + 2, y + 2); cx.fillStyle = col; cx.fillText(s, x, y);
}
function bar(x, y, w, h, v, max, c, rtl) {
  cx.fillStyle = '#000'; cx.fillRect(x - 2, y - 2, w + 4, h + 4); cx.fillStyle = '#20160a'; cx.fillRect(x, y, w, h);
  const f = Math.max(0, w * v / max); cx.fillStyle = c; cx.fillRect(rtl ? x + w - f : x, y, f, h);
  cx.fillStyle = 'rgba(255,255,255,.22)'; cx.fillRect(rtl ? x + w - f : x, y, f, 2);
}
function drawHud() {
  if (SHOWCASE || state !== 'play') return;
  const bw = Math.min(250, W * 0.36), m = 14;
  R.forEach((e, i) => {
    const left = i === 0, x = left ? m : W - m - bw;
    bar(x, 30, bw, 12, e.hp, e.max, e.hp / e.max < 0.3 ? '#e0353b' : '#f2b631', !left);
    bar(left ? x : x + bw - bw * 0.55, 48, bw * 0.55, 5, e.pow, 100, e.pow >= 50 ? '#5fd3ff' : '#2b6f8a', !left);
    txt(e.name.toUpperCase() + (e.ai ? '' : '  (You)'), left ? x : x + bw, 6, 18, '#ece6da', left ? 'left' : 'right');
    for (let k = 0; k < 2; k++) { cx.fillStyle = k < wins[i] ? '#f2b631' : '#0008'; const px = left ? x + bw - 10 - k * 14 : x + 2 + k * 14; cx.fillRect(px, 10, 9, 9); cx.strokeStyle = '#f2b63199'; cx.strokeRect(px + .5, 10.5, 8, 8); }
  });
  txt(String(Math.ceil(clock)).padStart(2, '0'), W / 2, 40, 30, clock < 10 ? '#e0353b' : '#ece6da', 'center');
}

// ---------------------------------------------------------------- screens and loop
let state = 'title', paused = false;
function showScreen(n) {
  state = n;
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('hide', s.id !== n));
  document.getElementById('touch').classList.toggle('hide', n !== 'play');
  document.getElementById('bPause').classList.toggle('hide', n !== 'play');
  if (n === 'over') {
    const you = R[0];
    document.getElementById('overHead').textContent = overWinner === 0 ? 'You Win' : 'You Lose';
    document.getElementById('overText').textContent = overWinner === 0 ? you.name + ' scrapped ' + R[1].name + '.' : R[1].name + ' scrapped ' + you.name + '.';
  }
}
function startGame(bot) { audioInit(); state = 'play'; newMatch(bot || pick); R[0].ai = false; showScreen('play'); music(true); paused = false; sfx('power', 0.7); }
function togglePause() { if (state !== 'play' && state !== 'pause') return; paused = !paused; showScreen(paused ? 'pause' : 'play'); music(!paused); }
window.closeGame = () => { location.href = '../showcase/'; };
function fit() {
  const v = window.visualViewport, vw = v ? v.width : innerWidth, vh = v ? v.height : innerHeight;
  const portrait = vh > vw;
  document.documentElement.classList.toggle('portrait', portrait);
  W = portrait ? 640 : Math.max(480, Math.min(800, Math.round(H * vw / vh)));
  const s = portrait ? vw / W : Math.min(vw / W, vh / H);
  RES = Math.max(1, Math.min(2.5, s * (window.devicePixelRatio || 1)));
  for (const c of [cv, cvTop]) { c.width = Math.round(W * RES); c.height = Math.round(H * RES); }
  for (const c of [cxBot, cxTop]) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; }
  if (window.KR3D) window.KR3D.resize(W, H, RES);
  cv.style.width = Math.floor(W * s) + 'px'; cv.style.height = Math.floor(H * s) + 'px';
  const r = cv.getBoundingClientRect();
  for (const c of [cvGl, cvTop]) Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  const deck = document.getElementById('deck');
  if (deck) deck.style.top = portrait ? Math.round(r.top + H * s + 10) + 'px' : '';
}
addEventListener('resize', fit); if (window.visualViewport) visualViewport.addEventListener('resize', fit);
let last = performance.now(), acc = 0, drawDt = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; drawDt = dt;
  if (!paused) { acc += dt; while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60; } }
  draw(); requestAnimationFrame(loop);
}
window.__kr = { get R() { return R; }, get phase() { return phase; }, get crusher() { return crusher; }, get wins() { return wins; }, SPR, MOVES, newMatch, update, draw, VERSION, CAM };
async function boot() {
  if (!window.KR3D) await new Promise(r => addEventListener('kr3d', r, { once: true }));
  window.KR3D.init(cvGl);
  fit(); document.documentElement.classList.add('sc-wait');
  try { await Promise.all([document.fonts.load("20px Anton"), document.fonts.load("600 14px 'Archivo Narrow'"), document.fonts.load("700 14px 'Archivo Narrow'")]); } catch (e) {}
  await Promise.all([loadImg('img/pit.webp').then(i => IMG.pit = i), loadImg('img/pit_crusher.webp').then(i => IMG.crusher = i), loadRobot('anvil'), loadRobot('hornet'), loadFx()]);
  newMatch('anvil');
  if (SHOWCASE) { document.documentElement.classList.add('sc'); state = 'show'; showScreen('none'); document.getElementById('touch').classList.add('hide'); parent.postMessage({ jssCap: 'Knuckle Row: giant robots, one pit, one winner' }, '*'); }
  else { setupTouch(); showScreen('title'); }
  document.documentElement.classList.remove('sc-wait');
  const on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; };
  on('bStart', () => showScreen('select')); on('bHelp', () => showScreen('help')); on('bHelpBack', () => showScreen('title'));
  on('bAnvil', () => startGame('anvil')); on('bHornet', () => startGame('hornet')); on('bSelBack', () => showScreen('title'));
  on('bResume', togglePause); on('bQuit', () => { paused = false; music(false); showScreen('title'); newMatch('anvil'); });
  on('bRetry', () => startGame(pick)); on('bOverTitle', () => { showScreen('title'); newMatch('anvil'); });
  on('bPause', togglePause);
  document.getElementById('ver').textContent = 'v' + VERSION;
  requestAnimationFrame(loop);
}
boot();
})();
