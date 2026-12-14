/* Knuckle Row — Jakey Snakey Studios. A gritty belt-scrolling street brawler.
   Fighters: Meshy models on Mixamo skeletons, animated with Mixamo motion capture and drawn live in 3D (three.js, bundled in lib/). Fire and blood: rendered in Blender. Street: built in Blender from the studio library.
   Sound: studio library (Bluezone, Pole Position, Rescopic, 344 Audio, Justsoundeffects, Mechanical Wave, Chupapsound, David Dumais). Music: "Fight" by JonasBlakewood (Pixabay). */
(() => {
'use strict';
const VERSION = '0.13.0';
let ASSIST = (() => { try { const v = localStorage.getItem('kr-assist'); return v === null ? true : v === '1'; } catch (e) { return true; } })();
const H = 360; let W = 640;                    // internal resolution; W widens to fill wide phones
const FLOOR_TOP = 214, FLOOR_BOT = 350;        // feet live between the wall base and the near edge of the road
const SHOWCASE = /showcase/.test(location.hash);
// three layers: street and shadows (cv), live 3D fighters (gl), effects and HUD (top). All drawn at the screen's real resolution.
const cv = document.getElementById('cv'), cvTop = document.getElementById('top'), cvGl = document.getElementById('gl');
const cxBot = cv.getContext('2d'), cxTop = cvTop.getContext('2d');
let cx = cxBot, RES = 1;
const FIGHTERS3D = ['hero', 'thug'];

// ---------------------------------------------------------------- assets
const IMG = {}, SPR = {}, SFX = {};
const SOUNDS = ['hit1', 'hit2', 'hit3', 'smash', 'fall', 'fall2', 'swing', 'swing2', 'yell', 'grunt', 'gore1', 'gore2', 'finish', 'roar', 'flame', 'blast'];
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function loadSprite(n) {
  const live = FIGHTERS3D.includes(n);
  const [img, js] = await Promise.all([live ? window.KR3D.load(n, 'models/' + n + '.glb') : loadImg('img/' + n + '.webp'), fetch((live ? 'models/' : 'img/') + n + '.json').then(r => r.json())]);
  for (const c of Object.values(js.clips)) {
    // the frame where the fighter reaches furthest forward is the moment a strike lands
    let best = 0, bx = -1e9; c.f.forEach((f, i) => { if (f[4] + f[2] > bx) { bx = f[4] + f[2]; best = i; } });
    c.impact = best; c.reach = bx;
  }
  SPR[n] = { img, clips: js.clips };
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
  if (!musicEl) { musicEl = new Audio('sfx/music.mp3'); musicEl.loop = true; musicEl.volume = 0.38; }
  if (on) { const p = musicEl.play(); if (p && p.catch) p.catch(() => {}); } else musicEl.pause();
}

// ---------------------------------------------------------------- input
const keys = {}, latch = { atk: false, jmp: false, spc: false }, pad = { x: 0, y: 0 }, btn = { atk: false, jmp: false, spc: false }, prev = { atk: false, jmp: false, spc: false };
addEventListener('keydown', e => {
  if (!e.repeat) { if (['KeyJ', 'KeyZ'].includes(e.code)) latch.atk = true; if (['KeyK', 'KeyX', 'Space'].includes(e.code)) latch.jmp = true; if (['KeyL', 'KeyC'].includes(e.code)) latch.spc = true; }
  keys[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  audioInit(); if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
});
addEventListener('keyup', e => { keys[e.code] = false; });
function readInput() {
  let x = 0, y = 0;
  if (keys.ArrowLeft || keys.KeyA) x -= 1; if (keys.ArrowRight || keys.KeyD) x += 1;
  if (keys.ArrowUp || keys.KeyW) y -= 1; if (keys.ArrowDown || keys.KeyS) y += 1;
  let atk = keys.KeyJ || keys.KeyZ || btn.atk, jmp = keys.KeyK || keys.KeyX || keys.Space || btn.jmp, spc = keys.KeyL || keys.KeyC || btn.spc;
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g) : null;
  if (gp) {
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (Math.abs(ax) > .3) x = Math.sign(ax); if (Math.abs(ay) > .3) y = Math.sign(ay);
    if (gp.buttons[14]?.pressed) x = -1; if (gp.buttons[15]?.pressed) x = 1; if (gp.buttons[12]?.pressed) y = -1; if (gp.buttons[13]?.pressed) y = 1;
    atk = atk || gp.buttons[2]?.pressed || gp.buttons[1]?.pressed; jmp = jmp || gp.buttons[0]?.pressed; spc = spc || gp.buttons[3]?.pressed;
    if (gp.buttons[9]?.pressed && !prev.start) togglePause(); prev.start = gp.buttons[9]?.pressed;
  }
  if (pad.x || pad.y) { x = Math.abs(pad.x) > .35 ? Math.sign(pad.x) : 0; y = Math.abs(pad.y) > .35 ? Math.sign(pad.y) : 0; }
  const r = { x, y, atk: (atk && !prev.atk) || latch.atk, jmp: (jmp && !prev.jmp) || latch.jmp, spc: (spc && !prev.spc) || latch.spc, atkHeld: atk, hard: Math.hypot(pad.x, pad.y) > .92 };
  latch.atk = latch.jmp = latch.spc = false; prev.atk = atk; prev.jmp = jmp; prev.spc = spc;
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
    el.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); btn[k] = true; latch[k] = true; el.classList.add('down'); el.setPointerCapture(e.pointerId); });
    const off = () => { btn[k] = false; el.classList.remove('down'); };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  };
  hold(document.getElementById('bAtk'), 'atk'); hold(document.getElementById('bJmp'), 'jmp'); hold(document.getElementById('bSpc'), 'spc');
  if (window.JSSCTL) JSSCTL.skin({ theme: 'wreck', buttons: { '#bAtk': { icon: 'stomp', size: 'xl', pri: 1, label: 'Punch' }, '#bJmp': { icon: 'jump', size: 'l', label: 'Jump' }, '#bSpc': { icon: 'blast', size: 'm', alt: 1, label: 'Special' } }, stick: '#stick' });
}

// ---------------------------------------------------------------- helpers
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let camX = 0, camLock = null, shake = 0, hitStop = 0, STAGE_LEN = 3240;
let fx = [], decals = [], shots = [], slowT = 0, callout = null;
// camera director: zoom and view centre (in unzoomed screen space), look-ahead, impact punch-ins and the finisher close-up
const CAM = { z: 1.06, vx: 320, vy: 180, lead: 0, kick: 0, kx: 0, ky: 0, focus: null };   // effects, road splats, dragon fire, finisher slow-motion and its name

// ---------------------------------------------------------------- moves
// clip: sprite clip; spd: playback speed; dmg; kb: knockback px/s; react: hurt | launch; cut: frames kept after impact
// fire: the striking fist or foot burns; win: [from, to] share of the clip during which it can hit (multi-frame strikes)
// fin: the finisher called out when this move puts a thug down for good
const MOVES = {
  jab:   { clip: 'jab_l', spd: 1.5, dmg: 7, kb: 40, react: 'hurt', cut: 2, snd: 'hit1', stop: 0.05, fin: 'Lights Out' },
  cross: { clip: 'cross', spd: 1.5, dmg: 9, kb: 60, react: 'hurt', cut: 2, snd: 'hit2', stop: 0.06, lunge: 90, fin: 'Lights Out' },
  hook:  { clip: 'hook_l', spd: 1.4, dmg: 11, kb: 80, react: 'hurt', cut: 2, snd: 'hit3', stop: 0.08, lunge: 110, fin: 'Glass Jaw' },
  upper: { clip: 'uppercut_r', spd: 1.3, dmg: 16, kb: 260, react: 'launch', cut: 3, snd: 'smash', stop: 0.14, shake: 6, lunge: 200, fire: 1, fin: 'Jaw Breaker' },
  dash:  { clip: 'roundhouse', spd: 1.4, dmg: 15, kb: 330, react: 'launch', cut: 3, snd: 'smash', stop: 0.12, shake: 6, lunge: 240, fire: 1, fin: 'Freight Train' },
  whirl: { clip: 'hurricane', spd: 1.15, dmg: 14, kb: 300, react: 'launch', cut: 99, snd: 'smash', stop: 0.1, shake: 6, both: 1, fire: 1, win: [0.2, 0.8], lunge: 160, fin: 'Street Sweeper' },
  dragon:{ clip: 'fireball', spd: 1.35, dmg: 24, kb: 340, react: 'launch', cut: 3, snd: 'blast', stop: 0.12, shake: 8, fire: 1, shot: 1, fin: "Dragon's Breath" },
  air:   { clip: 'jumppunch', spd: 1.2, dmg: 13, kb: 240, react: 'launch', cut: 99, snd: 'hit3', stop: 0.1, shake: 4, fin: 'Sky Fall' },
  tpunch:{ clip: 'punch', spd: 1.1, dmg: 8, kb: 70, react: 'hurt', cut: 2, snd: 'hit1', stop: 0.07 },
  tjab:  { clip: 'jab', spd: 1.2, dmg: 6, kb: 50, react: 'hurt', cut: 2, snd: 'hit1', stop: 0.05 },
  tkick: { clip: 'kick', spd: 1.3, dmg: 10, kb: 140, react: 'hurt', cut: 2, snd: 'hit2', stop: 0.08 },
  tcombo:{ clip: 'combo', spd: 1.25, dmg: 9, kb: 60, react: 'hurt', cut: 2, snd: 'hit1', stop: 0.06 },
  tupper:{ clip: 'upper', spd: 1.0, dmg: 13, kb: 200, react: 'launch', cut: 3, snd: 'hit3', stop: 0.1 },
};
// thug types: same street, different men. skin: outfit texture; bulk: wider build; moves: [move, chance]
const FOES = {
  thug:    { name: 'Street Thug', skin: null, scale: 1, bulk: 1, hp: 56, sp: 85, range: 88, think: 1, moves: [['tpunch', 0.45], ['tjab', 0.55]] },
  kicker:  { name: 'Razor', skin: 'models/thug_kicker.jpg', scale: 0.97, bulk: 0.9, hp: 44, sp: 112, range: 104, think: 0.75, moves: [['tkick', 0.5], ['tjab', 0.3], ['tcombo', 0.2]] },
  bruiser: { name: 'Tank', skin: 'models/thug_bruiser.jpg', scale: 1.1, bulk: 1.3, hp: 120, sp: 60, range: 92, think: 1.3, heavy: 1, moves: [['tupper', 0.35], ['tpunch', 0.65]] },
};
const COMBO = ['jab', 'cross', 'hook', 'upper'];

// ---------------------------------------------------------------- entities
let ents = [], P;
function newHero() {
  return { kind: 'hero', spr: 'hero', name: 'Brannigan', x: 120, y: 290, z: 0, vx: 0, vz: 0, face: 1, hp: 100, max: 100, lives: 3, score: 0,
    st: 'idle', clip: 'idle', t: 0, spd: 1, mv: null, combo: 0, comboT: 0, hitDone: null, inv: 0, lastTapX: 0, tapT: 0, run: false, hold: null, holdT: 0, lieT: 0 };
}
function newThug(x, y, boss, type = 'thug') {
  const T = FOES[type];
  return { kind: 'foe', spr: 'thug', type, T, name: boss ? 'Big Rocco' : T.name, boss: !!boss, heavy: !!(boss || T.heavy), skin: boss ? null : T.skin, bulk: boss ? 1.2 : T.bulk, scale: boss ? 1.18 : T.scale, x, y, z: 0, vx: 0, vz: 0, face: -1,
    hp: boss ? 260 : T.hp, max: boss ? 260 : T.hp, st: 'idle', clip: 'idle', t: 0, spd: 1, mv: null, hitDone: null, think: rnd(0.4, 1.2), slot: Math.random() < .5 ? -1 : 1, lieT: 0, inv: 0, juggle: 0 };
}
function clipOf(e) { return SPR[e.spr].clips[e.clip]; }
function play(e, clip, spd = 1) { if (e.clip !== clip) e.t = 0; e.clip = clip; e.spd = spd; }
function restart(e, clip, spd = 1) { e.clip = clip; e.t = 0; e.spd = spd; }
function frameIdx(e) {
  const c = clipOf(e), n = c.f.length, i = Math.floor(e.t * c.fps);
  if (e.rev) return Math.max(0, n - 1 - i);
  return c.loop ? i % n : Math.min(n - 1, i);
}
function clipDone(e) { const c = clipOf(e); return e.t * c.fps >= c.f.length; }

// ---------------------------------------------------------------- waves
const WAVES = [
  { at: 0, mix: ['thug', 'thug'] }, { at: 560, mix: ['thug', 'kicker', 'thug'] }, { at: 1100, mix: ['kicker', 'bruiser', 'thug', 'kicker'] },
  { at: 1650, mix: ['bruiser', 'thug', 'kicker'] }, { at: 2150, mix: ['thug', 'kicker', 'bruiser', 'thug', 'kicker'] }, { at: 2560, mix: ['kicker', 'thug'], boss: 1 },
];
let wave = 0, waveLive = false, bossRef = null, stageClear = false, clearT = 0, goT = 0, lastHitFoe = null, lastHitT = 0;
function resetStage() {
  P = newHero(); ents = [P]; fx = []; decals = []; shots = []; slowT = 0; callout = null; camX = 0; Object.assign(CAM, { z: 1.06, vx: W / 2, vy: H / 2, lead: 0, kick: 0, focus: null }); camLock = null; wave = 0; waveLive = false; bossRef = null; stageClear = false; clearT = 0; goT = 0; lastHitFoe = null;
}
function spawnWave(w) {
  const L = camX, R = camX + W;
  for (let i = 0; i < w.mix.length; i++) {
    const side = i % 2 ? -1 : 1, x = side > 0 ? R + 40 + i * 30 : L - 40 - i * 30;
    ents.push(newThug(x, rnd(FLOOR_TOP + 20, FLOOR_BOT - 10), false, w.mix[i]));
  }
  if (w.boss) { bossRef = newThug(R + 90, (FLOOR_TOP + FLOOR_BOT) / 2, true); ents.push(bossRef); }
  waveLive = true; camLock = camX;
}

// ---------------------------------------------------------------- combat
function strikeBox(a, mv) {
  const c = SPR[a.spr].clips[MOVES[mv].clip], reach = Math.max(40, c.reach) * (a.scale || 1);
  return { x0: a.x + (MOVES[mv].both ? -reach : a.face > 0 ? 10 : -reach), x1: a.x + (MOVES[mv].both ? reach : a.face > 0 ? reach : -10), y: a.y, z: a.z };
}
function inBox(b, t) { return t.x > b.x0 - 14 && t.x < b.x1 + 14 && Math.abs(t.y - b.y) < 16 && Math.abs(t.z - b.z) < 60; }
function canHit(t) { return t.hp > 0 && t.inv <= 0 && t.st !== 'down' && t.st !== 'getup' && t.st !== 'dead'; }
function landStrike(a, mvName) {
  const mv = MOVES[mvName], b = strikeBox(a, mvName); let any = false;
  for (const t of ents) {
    if (t === a || t.kind === a.kind || a.hitDone.has(t)) continue;
    const airborne = t.st === 'launch' && t.z > 0;
    if (!canHit(t) && !(airborne && t.juggle < 2 && a.kind === 'hero')) continue;
    if (!inBox(b, t)) continue;
    a.hitDone.add(t); any = true;
    damage(t, a, mv, mv.both ? Math.sign(t.x - a.x) || a.face : a.face);
  }
  if (any) { sfx(mv.snd, 1); hitStop = Math.max(hitStop, mv.stop); if (mv.shake) shake = Math.max(shake, mv.shake); }
  return any;
}
// blood: a burst at the head or chest of whoever was hit, flying away from the blow, and a splat on the road
function bleed(t, dir, amount) {
  const k = t.scale || 1;
  for (let i = 0; i < amount; i++) fx.push({ type: 'blood', x: t.x + rnd(-6, 6), y: t.y + 1, z: t.z + rnd(95, 128) * k, t: -i * 0.05, s: rnd(0.55, 0.9) * k * (i ? 0.8 : 1), face: dir });
  decals.push({ x: t.x + dir * rnd(14, 46), y: t.y + rnd(-4, 6), s: rnd(0.5, 0.9) * Math.min(2, 0.7 + amount * 0.3), a: 0.85, rot: rnd(0, 6) });
  if (decals.length > 40) decals.shift();
}
function finisher(t, mv) {
  slowT = 0.55; hitStop = Math.max(hitStop, 0.2); shake = Math.max(shake, 9); CAM.focus = { e: t, t: 1.1 };
  callout = { text: t.boss ? 'Last Call' : (mv.fin || 'Lights Out'), t: 1.4 };
  bleed(t, -t.face, 4); sfx('finish', 1); sfx('gore2', 0.9);
  P.score += t.boss ? 2000 : 250;
}
function damage(t, a, mv, dir) {
  t.hp -= mv.dmg; t.face = -dir;
  bleed(t, dir, mv.dmg >= 14 ? 2 : 1);
  if (a.kind === 'hero') { CAM.kick = Math.max(CAM.kick, mv.dmg >= 14 ? 0.07 : 0.03); CAM.kx = t.x; CAM.ky = t.y - t.z - 100 * (t.scale || 1); }
  if (mv.dmg >= 11) sfx(Math.random() < .5 ? 'gore1' : 'gore2', mv.dmg >= 14 ? 0.7 : 0.4);
  if (mv.fire) t.burn = Math.max(t.burn || 0, mv.shot ? 1.4 : 0.6);
  if (t.kind === 'foe' && t.hp <= 0 && a.kind === 'hero') finisher(t, mv);
  if (t.kind === 'foe') { lastHitFoe = t; lastHitT = 2.5; P.score += mv.dmg * 10; }
  if (t.hold) { t.hold.held = null; t.hold = null; }
  if (t.held) { t.held.hold = null; t.held = null; }
  const kb = mv.kb * (t.heavy && !t.boss ? 0.65 : 1);   // big men don't fly as far
  if (t.hp <= 0 || mv.react === 'launch' || (t.st === 'launch' && t.z > 0)) launch(t, dir, kb, t.hp <= 0 ? 1 : 0);
  else { t.st = 'hurt'; restart(t, Math.random() < .5 ? 'hurt' : 'hurt2', 1.8); t.vx = dir * kb; t.stun = t.heavy ? 0.3 : 0.42; t.mv = null; }
}
function launch(t, dir, kb, dying) {
  t.st = 'launch'; restart(t, 'launched', 1.25); t.vx = dir * Math.max(kb, 180); t.vz = t.z > 0 ? 260 : 380; t.z = Math.max(t.z, 1); t.mv = null;
  t.juggle = (t.juggle || 0) + 1; t.dying = dying || t.hp <= 0;
}
function physicsAir(e, dt) {
  e.z += e.vz * dt; e.vz -= 1500 * dt; e.x += e.vx * dt;
  if (e.z <= 0) {
    e.z = 0;
    if (e.st === 'launch') {
      if (Math.abs(e.vz) > 300 && e.bounced !== true) { e.vz = 170; e.z = 1; e.bounced = true; e.vx *= 0.5; sfx('fall', 0.9); shake = Math.max(shake, 3); return; }
      e.st = 'down'; e.lieT = e.dying ? 1.4 : 0.75; e.vx = 0; e.bounced = false; e.juggle = 0; sfx('fall2', 0.8);
    }
  }
}

// ---------------------------------------------------------------- hero
function nearestFoe(maxX, maxY) {
  let best = null, bd = 1e9;
  for (const e of ents) if (e.kind === 'foe' && e.hp > 0 && canHit(e)) { const dx = Math.abs(e.x - P.x), dy = Math.abs(e.y - P.y); if (dx < maxX && dy < maxY && dx + dy * 2 < bd) { bd = dx + dy * 2; best = e; } }
  return best;
}
function startMove(e, name) {
  const mv = MOVES[name]; e.st = 'atk'; e.mv = name; restart(e, mv.clip, mv.spd); e.hitDone = new Set(); e.landed = false; e.fired = false;
  if (e.kind === 'hero') {
    sfx(mv.fire ? 'swing2' : 'swing', 0.5);
    if (name === 'dragon') { sfx('roar', 0.8); sfx('yell', 0.6); } else if (mv.fire) { sfx('flame', 0.45); sfx('yell', 0.55); }
  }
  if (mv.lunge) e.vx = e.face * mv.lunge;
}
function heroAttack(inp) {
  if (P.st === 'run') { startMove(P, 'dash'); P.run = false; return; }
  if (ASSIST) { const f = nearestFoe(170, 40); if (f) { P.face = Math.sign(f.x - P.x) || P.face; P.snapY = f.y; } }
  P.combo = (P.comboT > 0 || (P.st === 'atk' && COMBO.includes(P.mv))) ? (P.combo + 1) % COMBO.length : 0;
  startMove(P, COMBO[P.combo]);
}
function heroUpdate(dt, inp) {
  if (P.inv > 0) P.inv -= dt;
  P.comboT -= dt;
  if (P.st === 'dead') return;
  if (P.st === 'down') { P.lieT -= dt; if (P.lieT <= 0) { if (P.hp <= 0) return loseLife(); P.st = 'getup'; restart(P, 'getup', 2.2); } return; }
  if (P.st === 'getup') { P.t += dt * P.spd; if (clipDone(P)) { P.st = 'idle'; P.inv = 1.2; } return; }
  if (P.st === 'launch') { P.t += dt * P.spd; physicsAir(P, dt); clampToStage(P); return; }
  if (P.st === 'hurt') { P.t += dt * P.spd; P.stun -= dt; P.x += P.vx * dt; P.vx *= 0.85; if (P.stun <= 0) P.st = 'idle'; clampToStage(P); return; }
  // holding a thug: punch throws him, pushing away lets go
  if (P.st === 'hold') {
    P.holdT -= dt; const h = P.hold;
    if (!h || h.hp <= 0 || P.holdT <= 0 || (inp.x && Math.sign(inp.x) !== P.face && !inp.atk)) { if (h) { h.held = null; h.st = 'idle'; } P.hold = null; P.st = 'idle'; return; }
    h.x = P.x + P.face * 34; h.y = P.y; play(P, 'idle', 1);
    if (inp.atk) { P.st = 'throw'; restart(P, 'throw', 2.0); P.hitDone = new Set(); sfx('grunt', 0.8); }
    return;
  }
  if (P.st === 'throw') {
    P.t += dt * P.spd; const c = clipOf(P), i = frameIdx(P), h = P.hold;
    if (h) { h.x = P.x + P.face * 30; h.y = P.y; }
    if (h && i >= c.impact) { const d = -P.face; h.held = null; P.hold = null; h.x = P.x + d * 20; h.hp -= 18; h.face = -d; P.score += 300; launch(h, d, 340, h.hp <= 0); h.vz = 420; sfx('smash'); shake = 7; hitStop = 0.12; lastHitFoe = h; lastHitT = 2.5; bleed(h, d, 2); if (h.hp <= 0) finisher(h, { fin: 'Curb Service' }); }
    if (i >= c.f.length - 1 || (!h && i >= c.impact + 4)) { P.st = 'idle'; }
    return;
  }
  // attacking
  if (P.st === 'atk') {
    const mv = MOVES[P.mv], c = clipOf(P); P.t += dt * P.spd; const i = frameIdx(P);
    P.x += P.vx * dt; P.vx *= 0.9;
    if (P.snapY != null) { P.y += clamp(P.snapY - P.y, -160 * dt, 160 * dt); if (Math.abs(P.snapY - P.y) < 1) P.snapY = null; }
    const n = c.f.length, live = mv.win ? i >= Math.floor(n * mv.win[0]) && i <= Math.ceil(n * mv.win[1]) : i >= c.impact - 1 && i <= c.impact + 1;
    if (mv.shot) { if (i >= c.impact && !P.fired) { P.fired = true; dragonFire(P); } }
    else if (live) { if (landStrike(P, P.mv)) P.landed = true; }
    if (P.z > 0) { physicsAir(P, dt); if (P.z <= 0) { P.st = 'idle'; P.vx = 0; } clampToStage(P); return; }
    if (i >= c.impact + mv.cut || clipDone(P)) {
      P.st = 'idle'; P.comboT = 0.38; P.snapY = null;
      if (P.mv === 'upper' || P.mv === 'kick') P.combo = -1, P.comboT = 0;
      if (ASSIST && inp.atkHeld && P.mv !== 'kick') heroAttack(inp);
    } else if ((inp.atk || (ASSIST && inp.atkHeld)) && i >= c.impact && COMBO.includes(P.mv) && P.mv !== 'upper' && P.landed) { heroAttack(inp); }
    clampToStage(P); return;
  }
  // jumping
  if (P.st === 'jump') {
    physicsAir(P, dt); P.x += inp.x * 60 * dt;
    const c = SPR.hero.clips.jumppunch; P.clip = 'jumppunch'; P.t = Math.min((c.impact - 2) / c.fps, P.t + dt * 1.4);
    if (inp.atk && P.z > 12) { P.st = 'atk'; P.mv = 'air'; P.hitDone = new Set(); P.spd = MOVES.air.spd; P.t = (c.impact - 1) / c.fps; sfx('swing', 0.5); }
    if (P.z <= 0) { P.st = 'idle'; P.vx = 0; }
    clampToStage(P); return;
  }
  // free movement
  // Special: Dragon Fire standing, the burning Street Sweeper spin when running
  if (inp.spc) {
    P.face = P.face || 1;
    if (P.run && inp.x) { startMove(P, 'whirl'); P.run = false; P.hp = Math.max(1, P.hp - 5); }
    else { if (ASSIST) { const f = nearestFoe(420, 60); if (f) P.face = Math.sign(f.x - P.x) || P.face; } startMove(P, 'dragon'); P.hp = Math.max(1, P.hp - 8); }
    return;
  }
  if (inp.jmp) { P.st = 'jump'; P.vz = 520; P.z = 1; P.vx = inp.x * 170; restart(P, 'jumppunch', 1); return; }
  if (inp.atk) { heroAttack(inp); return; }
  if (inp.x) {
    if (inp.x !== P.lastTapX) { if (P.tapT > 0 && !P.run) P.run = true; P.lastTapX = inp.x; }
    P.face = inp.x; P.tapT = 0.25;
  } else { if (P.tapT > 0) P.tapT -= dt; P.lastTapX = 0; P.run = false; }
  if (ASSIST && inp.hard && inp.x) P.run = true;
  const sp = P.run ? 250 : 130;
  P.x += inp.x * sp * dt; P.y += inp.y * 90 * dt;
  P.st = inp.x || inp.y ? (P.run && inp.x ? 'run' : 'walk') : 'idle';
  play(P, P.st === 'run' ? 'run' : P.st === 'walk' ? 'walk' : 'idle', P.st === 'run' ? 1.2 : 1);
  P.t += dt * P.spd;
  // walking into a staggered thug grabs him
  if (P.st === 'walk' || P.st === 'idle') for (const e of ents) if (e.kind === 'foe' && e.st === 'hurt' && e.hp > 0 && !e.heavy && Math.abs(e.y - P.y) < 10 && Math.abs(e.x - P.x) < 40 && Math.sign(e.x - P.x) === P.face && inp.x === P.face) {
    P.st = 'hold'; P.hold = e; e.held = P; e.st = 'held'; P.holdT = 1.6; restart(e, 'hurt2', 0.6); sfx('grunt', 0.5); break;
  }
  clampToStage(P);
}
function clampToStage(e) {
  e.y = clamp(e.y, FLOOR_TOP, FLOOR_BOT);
  if (e === P) e.x = clamp(e.x, (camLock ?? camX) + 30, (camLock ?? camX) + W - 30);
  e.x = clamp(e.x, 20, STAGE_LEN - 20);
}
function loseLife() {
  P.lives--;
  if (P.lives < 0) { P.st = 'dead'; goT = 1.6; return; }
  P.hp = P.max; P.st = 'getup'; restart(P, 'getup', 2.2); P.inv = 2;
  for (const e of ents) if (e.kind === 'foe' && Math.abs(e.x - P.x) < 160 && e.hp > 0) launch(e, Math.sign(e.x - P.x) || 1, 220, 0);
  shake = 6; sfx('smash');
}

// ---------------------------------------------------------------- thugs
function foeUpdate(e, dt) {
  if (e.inv > 0) e.inv -= dt;
  if (e.st === 'held') { e.t += dt * e.spd; return; }
  if (e.st === 'launch') {
    e.t += dt * e.spd; physicsAir(e, dt);
    // wall bounce off the edges of a held fight
    const L = (camLock ?? camX) + 16, R = (camLock ?? camX) + W - 16;
    if ((e.x < L && e.vx < 0) || (e.x > R && e.vx > 0)) { e.vx = -e.vx * 0.55; e.x = clamp(e.x, L, R); if (e.z > 0) { e.vz = Math.max(e.vz, 120); sfx('hit3', 0.7, 0.8); shake = Math.max(shake, 4); hitStop = Math.max(hitStop, 0.05); e.juggle = Math.max(0, e.juggle - 1); } }
    e.y = clamp(e.y, FLOOR_TOP, FLOOR_BOT); return;
  }
  if (e.st === 'down') { e.lieT -= dt; if (e.lieT <= 0) { if (e.hp <= 0) { e.st = 'dead'; e.fade = 1; P.score += e.boss ? 5000 : 500; return; } e.st = 'getup'; restart(e, 'getup', 2.4); } return; }
  if (e.st === 'dead') { e.fade -= dt * 0.7; return; }
  if (e.st === 'getup') { e.t += dt * e.spd; if (clipDone(e)) { e.st = 'idle'; e.inv = 0.4; e.think = rnd(0.3, 0.8); } return; }
  if (e.st === 'hurt') { e.t += dt * e.spd; e.stun -= dt; e.x += e.vx * dt; e.vx *= 0.86; if (e.stun <= 0) { e.st = 'idle'; e.think = rnd(0.2, 0.6); } return; }
  if (e.st === 'atk') {
    const mv = MOVES[e.mv], c = clipOf(e); e.t += dt * e.spd; const i = frameIdx(e);
    if (i >= c.impact - 1 && i <= c.impact) {
      if (!e.hitDone.has(P) && canHitHero() && inBox(strikeBox(e, e.mv), P)) { e.hitDone.add(P); heroHurt(e, mv); }
    }
    if (i >= c.impact + mv.cut || clipDone(e)) { e.st = 'idle'; e.think = rnd(0.45, 1.1) * (e.boss ? 0.7 : (e.T ? e.T.think : 1)); e.token = false; }
    return;
  }
  // decide: line up beside the hero, then attack when in range and allowed
  e.think -= dt;
  const T = e.T || FOES.thug;
  const want = P.x + e.slot * (e.boss ? 84 : T.range - 14), dx = want - e.x, dy = P.y - e.y;
  e.face = Math.sign(P.x - e.x) || e.face;
  const attackers = ents.filter(o => o.kind === 'foe' && o.token).length;
  const inRange = Math.abs(P.x - e.x) < (e.boss ? 96 : T.range) && Math.abs(dy) < 10;
  if (inRange && e.think <= 0 && P.st !== 'dead' && P.st !== 'down' && (attackers < (e.boss ? 3 : 2))) {
    let m = 'tpunch';
    if (e.boss) m = Math.random() < 0.45 ? 'tupper' : 'tpunch';
    else { let r = Math.random(); for (const [mm, p] of T.moves) { m = mm; if ((r -= p) <= 0) break; } }
    e.token = true; startMove(e, m); e.spd = MOVES[m].spd * (e.boss ? 1.1 : 1); return;
  }
  const sp = e.boss ? 75 : T.sp;
  let mx = Math.abs(dx) > 6 ? Math.sign(dx) : 0, my = Math.abs(dy) > 4 ? Math.sign(dy) : 0;
  // keep a little space from other thugs
  for (const o of ents) if (o !== e && o.kind === 'foe' && o.hp > 0 && Math.abs(o.x - e.x) < 28 && Math.abs(o.y - e.y) < 12) my += Math.sign(e.y - o.y || 1) * 0.6;
  e.x += mx * sp * dt; e.y += clamp(my, -1, 1) * 55 * dt; e.y = clamp(e.y, FLOOR_TOP, FLOOR_BOT);
  // never stand inside the hero
  if (Math.abs(e.x - P.x) < 50 && Math.abs(e.y - P.y) < 14 && P.z <= 0) e.x += Math.sign(e.x - P.x || e.slot) * 120 * dt;
  play(e, mx || my ? 'walk' : 'idle', 1); e.t += dt;
  if (Math.abs(dx) < 120 && Math.random() < dt * 0.25) e.slot = -e.slot;
}
function canHitHero() { return P.inv <= 0 && ['idle', 'walk', 'run', 'atk', 'jump', 'hurt', 'hold'].includes(P.st) && !(P.st === 'atk' && (P.mv === 'whirl' || P.mv === 'dragon')); }

// ---------------------------------------------------------------- dragon fire and effects
function dragonFire(a) {
  const c = clipOf(a), f = c.f[frameIdx(a)], k = a.scale || 1;
  shots.push({ x: a.x + a.face * (f[6] || 60) * k, y: a.y, z: -(f[7] || -110) * k, vx: a.face * 470, face: a.face, life: 1.25, age: 0, hit: new Set() });
  sfx('flame', 1); shake = Math.max(shake, 4);
}
function shotsUpdate(dt) {
  for (const s of shots) {
    s.age += dt; s.life -= dt; s.x += s.vx * dt;
    const wz = s.z + Math.sin(s.age * 14) * 9;      // the head weaves like a serpent
    // the body: flames shed behind the head that shrink as they cool
    fx.push({ type: 'fire', x: s.x - s.face * rnd(0, 18), y: s.y + rnd(-2, 2), z: wz + rnd(-8, 8), t: 0, life: 0.42, s: rnd(0.55, 0.8), drift: -s.face * 40, rise: 50 });
    for (const t of ents) {
      if (t.kind !== 'foe' || s.hit.has(t) || !(canHit(t) || (t.st === 'launch' && t.z > 0))) continue;
      if (Math.abs(t.x - s.x) < 34 && Math.abs(t.y - s.y) < 22) {
        s.hit.add(t); damage(t, P, MOVES.dragon, s.face); sfx('blast', 0.9); hitStop = Math.max(hitStop, 0.08); shake = Math.max(shake, 7);
        for (let i = 0; i < 6; i++) fx.push({ type: 'fire', x: t.x + rnd(-20, 20), y: t.y + 1, z: rnd(30, 140), t: 0, life: rnd(0.4, 0.7), s: rnd(0.8, 1.3), drift: s.face * 30, rise: 70 });
      }
    }
    if (s.x < camX - 80 || s.x > camX + W + 80) s.life = 0;
  }
  shots = shots.filter(s => s.life > 0);
  for (const e of ents) {
    if (e.burn > 0) {
      e.burn -= dt;
      if (Math.random() < dt * 22) fx.push({ type: 'fire', x: e.x + rnd(-16, 16), y: e.y + 1, z: e.z + rnd(20, 130) * (e.scale || 1), t: 0, life: rnd(0.35, 0.6), s: rnd(0.45, 0.8), drift: 0, rise: 60 });
    }
  }
  for (const p of fx) {
    p.t += dt;
    if (p.type === 'fire') { p.x += (p.drift || 0) * dt; p.z += (p.rise || 0) * dt; }
  }
  fx = fx.filter(p => p.type === 'fire' ? p.t < p.life : p.t < 0.5);
  if (fx.length > 260) fx.splice(0, fx.length - 260);
  for (const d of decals) d.a = Math.max(0.35, d.a - dt * 0.01);
}
function heroHurt(a, mv) {
  const dmg = mv.dmg * (a.boss ? 1.6 : 1); P.hp -= dmg; P.face = Math.sign(a.x - P.x) || P.face;
  if (P.hold) { P.hold.held = null; P.hold.st = 'idle'; P.hold = null; }
  sfx(a.boss ? 'hit3' : 'hit2', 0.9); hitStop = 0.07; shake = Math.max(shake, 3);
  if (P.hp <= 0 || mv.react === 'launch' || (a.boss && Math.random() < .35)) { launch(P, -P.face, 240, 0); if (P.hp <= 0) P.hp = 0; }
  else { P.st = 'hurt'; restart(P, Math.random() < .5 ? 'hurt' : 'hurt2', 1.8); P.vx = -P.face * 60; P.stun = 0.32; }
}

// ---------------------------------------------------------------- showcase autopilot
let aiT = 0;
function aiInput() {
  const f = nearestFoe(400, 200), r = { x: 0, y: 0, atk: false, jmp: false, spc: false, atkHeld: false, hard: false };
  aiT -= 1 / 60;
  if (!f) { r.x = 1; return r; }
  const dx = f.x - P.x, dy = f.y - P.y;
  if (Math.abs(dy) > 6) r.y = Math.sign(dy);
  if (Math.abs(dx) > 60) r.x = Math.sign(dx); else if (aiT <= 0) { r.atk = true; r.atkHeld = true; aiT = 0.18; if (Math.random() < .05) r.spc = true; }
  return r;
}

// ---------------------------------------------------------------- update
function update(dt) {
  if (callout) { callout.t -= dt; if (callout.t <= 0) callout = null; }
  if (hitStop > 0) { hitStop -= dt; return; }
  if (slowT > 0) { slowT -= dt; dt *= 0.35; }         // finishers play out in slow motion
  const inp = SHOWCASE || state === 'title' ? aiInput() : readInput();
  heroUpdate(dt, inp);
  for (const e of ents) if (e.kind === 'foe') foeUpdate(e, dt);
  shotsUpdate(dt);
  ents = ents.filter(e => !(e.st === 'dead' && e.fade <= 0));
  // camera follows the hero unless a fight holds it
  CAM.lead += ((P.face || 1) * (P.st === 'run' ? 70 : 34) - CAM.lead) * Math.min(1, dt * 2.2);
  const target = clamp(P.x - W * 0.38 + CAM.lead, 0, STAGE_LEN - W);
  if (camLock != null) camX += (clamp(target, camX - 999, camLock) - camX) * Math.min(1, dt * 4);
  else camX += (Math.max(camX, target) - camX) * Math.min(1, dt * 5);
  camX = clamp(camX, 0, STAGE_LEN - W);
  cameraUpdate(dt);
  if (!waveLive && wave < WAVES.length && camX >= Math.min(WAVES[wave].at, STAGE_LEN - W) - 1) spawnWave(WAVES[wave]);
  if (waveLive && !ents.some(e => e.kind === 'foe' && e.st !== 'dead')) {
    waveLive = false; camLock = null; wave++; goT = wave < WAVES.length ? 2 : 0;
    if (wave >= WAVES.length) { stageClear = true; clearT = 2.5; }
  }
  if (goT > 0) goT -= dt;
  if (lastHitT > 0) lastHitT -= dt;
  if (shake > 0) shake = Math.max(0, shake - dt * 30);
  if (stageClear) { clearT -= dt; if (clearT <= 0 && state === 'play' && !SHOWCASE) showScreen('clear'); if (clearT <= 0 && (SHOWCASE || state === 'title')) resetStage(); }
  if (P.st === 'dead') { goT -= dt; if (goT <= 0) { if (state === 'play' && !SHOWCASE) showScreen('over'); else resetStage(); } }
}


// ---------------------------------------------------------------- camera director
// Frames the fight without touching the game: closer when the fight is tight, wider for a crowd or a special,
// a quick push toward heavy hits, and a slow-motion close-up on a finisher. The street always fills the frame
// and the hero never leaves it.
function cameraUpdate(dt) {
  const foes = ents.filter(e => e.kind === 'foe' && e.st !== 'dead' && e.x > camX - 40 && e.x < camX + W + 40);
  const near = foes.filter(e => Math.abs(e.x - P.x) < 260);
  let tz, fxw, fyw, rate = 2.4;
  if (CAM.focus && CAM.focus.t > 0) {
    CAM.focus.t -= dt / Math.max(0.35, slowT > 0 ? 0.35 : 1);
    const e = CAM.focus.e; tz = 1.36; fxw = e.x; fyw = e.y - e.z - 90 * (e.scale || 1); rate = 7;
    if (CAM.focus.t <= 0) CAM.focus = null;
  } else {
    let spread = 0, mx = 0;
    for (const e of near) { spread = Math.max(spread, Math.abs(e.x - P.x)); mx += e.x; }
    tz = !near.length ? 1.07 : clamp(1.2 - spread / 900 - Math.max(0, foes.length - 2) * 0.05, 1.0, 1.18);
    if (P.st === 'atk' && (P.mv === 'whirl' || P.mv === 'dragon')) tz = Math.min(tz, 1.04);
    fxw = near.length ? P.x * 0.65 + (mx / near.length) * 0.35 : P.x + CAM.lead;
    if (shots.length) fxw = fxw * 0.7 + shots[0].x * 0.3;
    fyw = (P.y - P.z * 0.5) - 92;
  }
  // impact punch-in: a short zoom pulse leaning toward the blow
  const k = CAM.kick; CAM.kick = Math.max(0, CAM.kick - dt * 0.35);
  if (k > 0) { fxw = fxw * (1 - k * 4) + CAM.kx * k * 4; fyw = fyw * (1 - k * 4) + CAM.ky * k * 4; }
  CAM.z += (tz + k - CAM.z) * Math.min(1, dt * rate);
  CAM.vx += (fxw - camX - CAM.vx) * Math.min(1, dt * rate * 1.3);
  CAM.vy += (fyw - CAM.vy) * Math.min(1, dt * rate);
  const hw = W / (2 * CAM.z), hh = H / (2 * CAM.z), hx = P.x - camX;
  CAM.vx = clamp(clamp(CAM.vx, hx - hw + 50, hx + hw - 50), hw, W - hw);
  CAM.vy = clamp(CAM.vy, hh, H - hh);
}

// ---------------------------------------------------------------- draw
const FONT = "Anton, Impact, 'Arial Narrow Bold', sans-serif";
let F3 = [];
function clipTime(e, c) {
  const d = c.dur, t = e.t;
  if (e.rev) return Math.max(0, d - t);
  return c.loop ? t % d : Math.min(t, d);
}
// the fly-back clip: rest the lowest point of the body on the arc the game controls (smoothly between samples)
function dropOf(e, c) {
  if (e.clip !== 'launched') return 0;
  const u = clipTime(e, c) * c.fps, i = Math.min(c.f.length - 1, Math.floor(u)), j = Math.min(c.f.length - 1, i + 1), w = u - i;
  return -((c.f[i][5] + c.f[i][3]) * (1 - w) + (c.f[j][5] + c.f[j][3]) * w);
}
function drawFighter(e, sx, sy) {
  const c = clipOf(e), k = e.scale || 1, z = CAM.z, drop = dropOf(e, c);
  let alpha = 1;
  if (e.inv > 0 && e.kind === 'hero' && Math.floor(e.inv * 16) % 2) alpha = 0.45;
  if (e.st === 'dead') alpha = Math.max(0, e.fade);
  const px = sx, py = sy + drop * k;
  F3.push({ key: e, spr: e.spr, clip: e.clip, t: clipTime(e, c), x: z * px + W / 2 - z * CAM.vx, y: z * py + H / 2 - z * CAM.vy, depth: e.y, s: 81 * k * z, face: e.face, alpha, bulk: e.bulk || 1, skin: e.skin || null,
    tint: e.boss ? [0.72, 0.66, 0.66] : e.tint || null });
}
// burning fist or foot on fire moves, from the wind-up through the strike
function drawFireTip(e, sx, sy) {
  const mv = e.st === 'atk' && MOVES[e.mv]; if (!mv || !mv.fire) return;
  const c = clipOf(e), i = frameIdx(e), f = c.f[i], k = e.scale || 1, lead = c.impact - i, drop = dropOf(e, c);
  if (lead <= 4 && lead >= -mv.cut - 1) {
    const tx = sx + e.face * f[6] * k, ty = sy + (f[7] + drop) * k;
    drawFlame(tx, ty + 10, 0.55 * k, e.t * 1.7);
    if (Math.random() < .5) fx.push({ type: 'fire', x: e.x + e.face * f[6] * k, y: e.y + 1, z: e.z - (f[7] + drop) * k - 4, t: 0, life: 0.3, s: 0.4, drift: -e.face * 70, rise: 40 });
  }
}
// one flame from the rendered fire loop, additive so it glows over the night street
function drawFlame(x, y, s, t, alpha = 1) {
  const F = SPR.fx && SPR.fx.clips.fire; if (!F) return;
  const n = F.f.length, i = ((Math.floor(t * F.fps) % n) + n) % n || 0;
  if (!(s > 0) || !isFinite(x + y)) return;
  const [fx_, fy, fw, fh, ox, oy] = F.f[i];
  cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = alpha;
  cx.translate(Math.round(x), Math.round(y)); cx.scale(s, s); cx.drawImage(SPR.fx.img, fx_, fy, fw, fh, ox, oy, fw, fh); cx.restore();
}
function drawBlood(p, x, y) {
  const B = SPR.fx && SPR.fx.clips.blood; if (!B || p.t < 0) return;
  const i = Math.min(B.f.length - 1, Math.floor(p.t * B.fps)), [fx_, fy, fw, fh, ox, oy] = B.f[i];
  cx.save(); cx.translate(Math.round(x), Math.round(y)); cx.scale(p.face * p.s, p.s);
  cx.drawImage(SPR.fx.img, fx_, fy, fw, fh, ox, oy, fw, fh); cx.restore();
}
function drawDecal(d, x, y) {
  const B = SPR.fx && SPR.fx.clips.blood; if (!B) return;
  const [fx_, fy, fw, fh, ox, oy] = B.f[B.f.length - 1];
  cx.save(); cx.globalAlpha = d.a; cx.translate(Math.round(x), Math.round(y)); cx.scale(d.s, d.s * 0.28); cx.rotate(d.rot);
  cx.filter = 'brightness(0.55)'; cx.drawImage(SPR.fx.img, fx_, fy, fw, fh, -fw / 2, -fh / 2, fw, fh); cx.restore();
}
function draw() {
  const sx = shake ? rnd(-shake, shake) : 0, sy = shake ? rnd(-shake, shake) * 0.6 : 0;
  cx = cxBot;
  cx.setTransform(RES, 0, 0, RES, 0, 0); cx.fillStyle = '#05060a'; cx.fillRect(0, 0, W, H);
  const z = CAM.z, zt = () => cx.setTransform(z * RES, 0, 0, z * RES, (W / 2 - z * CAM.vx) * RES, (H / 2 - z * CAM.vy) * RES); zt();
  const cam = Math.round(camX - sx);
  if (IMG.street) { const q = IMG.street.height / H; cx.drawImage(IMG.street, cam * q, 0, W * q, H * q, 0, Math.round(sy), W, H); }
  for (const d of decals) drawDecal(d, d.x - cam, d.y + sy);
  // shadows, then fighters back to front
  const list = ents.slice().sort((a, b) => a.y - b.y);
  for (const e of list) {
    const k = e.scale || 1, r = 26 * k * Math.max(0.5, 1 - e.z / 200);
    cx.fillStyle = `rgba(0,0,0,${0.5 * (e.st === 'dead' ? Math.max(0, e.fade) : 1)})`;
    cx.beginPath(); cx.ellipse(Math.round(e.x - cam), Math.round(e.y + sy), r, r * 0.26, 0, 0, Math.PI * 2); cx.fill();
  }
  F3 = []; for (const e of list) drawFighter(e, e.x - cam, e.y - e.z + sy);
  window.KR3D.frame(F3, drawDt);
  cx = cxTop; cx.setTransform(RES, 0, 0, RES, 0, 0); cx.clearRect(0, 0, W, H); zt();
  for (const e of list) drawFireTip(e, e.x - cam, e.y - e.z + sy);
  for (const p of fx) {
    const x = p.x - cam, y = p.y - p.z + sy;
    if (p.type === 'blood') drawBlood(p, x, y);
    else { const u = p.t / p.life; drawFlame(x, y, p.s * (1 - u * 0.6), p.t + p.x * 0.01, 1 - u * u); }
  }
  for (const s of shots) {
    const x = s.x - cam, y = s.y - s.z - Math.sin(s.age * 14) * 9 + sy, fade = Math.min(1, s.life * 3);
    for (let i = 0; i < 3; i++) drawFlame(x + s.face * i * 9 - s.face * 8, y + 26 - i * 3, (1.05 - i * 0.15), s.age * 1.3 + i * 0.37, fade);
  }
  cx.setTransform(RES, 0, 0, RES, 0, 0);
  if (callout) {
    const u = 1 - callout.t / 1.4, sc = 1 + Math.max(0, 0.25 - u) * 2;
    cx.save(); cx.globalAlpha = Math.min(1, callout.t * 3); cx.translate(W / 2, H * 0.3); cx.scale(sc, sc);
    txt(callout.text.toUpperCase(), 0, -22, 44, '#ff4a2a', 'center'); cx.restore();
  }
  drawHud();
}
function txt(s, x, y, size, col, align = 'left') {
  cx.font = `${size}px ${FONT}`; cx.textAlign = align; cx.textBaseline = 'top';
  cx.fillStyle = '#000'; cx.fillText(s, x + 2, y + 2); cx.fillStyle = col; cx.fillText(s, x, y);
}
function bar(x, y, w, v, max, c) {
  cx.fillStyle = '#000'; cx.fillRect(x - 2, y - 2, w + 4, 12); cx.fillStyle = '#2a0b0e'; cx.fillRect(x, y, w, 8);
  cx.fillStyle = c; cx.fillRect(x, y, Math.max(0, w * v / max), 8); cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(x, y, Math.max(0, w * v / max), 2);
}
function drawHud() {
  if (SHOWCASE) return;
  if (state !== 'play' && state !== 'pause') return;
  txt(P.name.toUpperCase(), 14, 8, 18, '#ffb347'); bar(14, 32, 168, P.hp, P.max, '#e8a33a');
  txt('x' + Math.max(0, P.lives), 204, 27, 16, '#e6e9ef');
  txt(String(P.score).padStart(7, '0'), W - 14, 8, 20, '#e6e9ef', 'right');
  const f = bossRef && bossRef.hp > 0 ? bossRef : (lastHitT > 0 && lastHitFoe ? lastHitFoe : null);
  if (f) { txt(f.name.toUpperCase(), W - 14, 34, 15, f.boss ? '#ff5a4a' : '#c9d2de', 'right'); bar(W - 184, 54, 170, Math.max(0, f.hp), f.max, '#c4202b'); }
  if (goT > 0 && !waveLive && wave < WAVES.length && Math.floor(goT * 3) % 2 === 0) txt('GO  >', W - 24, H / 2 - 30, 34, '#ffb347', 'right');
  if (stageClear) txt('STREET CLEARED', W / 2, H / 2 - 40, 40, '#ffb347', 'center');
}

// ---------------------------------------------------------------- screens and loop
let state = 'title', paused = false;
function showScreen(n) {
  state = n;
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('hide', s.id !== n));
  document.getElementById('touch').classList.toggle('hide', n !== 'play');
  document.getElementById('bPause').classList.toggle('hide', n !== 'play');
  if (n === 'over') { document.getElementById('overScore').textContent = 'Score ' + P.score; music(false); }
  if (n === 'clear') { document.getElementById('clearScore').textContent = 'Score ' + P.score; }
}
function startGame() { audioInit(); resetStage(); showScreen('play'); music(true); paused = false; }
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
  if (deck) deck.style.top = portrait ? Math.round(cv.getBoundingClientRect().top + H * s + 10) + 'px' : '';
}
addEventListener('resize', fit); if (window.visualViewport) visualViewport.addEventListener('resize', fit);
let last = performance.now(), acc = 0, drawDt = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; drawDt = dt;
  if ((state === 'play' && !paused) || SHOWCASE || state === 'title') { acc += dt; while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60; } }
  draw(); requestAnimationFrame(loop);
}
window.setAssist = v => { ASSIST = v; try { localStorage.setItem('kr-assist', v ? '1' : '0'); } catch (e) {} document.querySelectorAll('.bAssist').forEach(b => b.textContent = 'Assist: ' + (v ? 'On' : 'Off')); };
window.__kr = { get P() { return P; }, get ents() { return ents; }, get camX() { return camX; }, get wave() { return wave; }, SPR, resetStage, startGame, update, draw, VERSION, MOVES, spawn: (type, x, y, boss) => { const e = newThug(x, y, boss, type); ents.push(e); return e; } };
async function boot() {
  if (!window.KR3D) await new Promise(r => addEventListener('kr3d', r, { once: true }));
  window.KR3D.init(cvGl);
  fit(); document.documentElement.classList.add('sc-wait');
  try { await Promise.all([document.fonts.load("20px Anton"), document.fonts.load("600 14px 'Archivo Narrow'"), document.fonts.load("700 14px 'Archivo Narrow'")]); } catch (e) {}
  const meta = await fetch('img/street1.json').then(r => r.json()).catch(() => null); if (meta) STAGE_LEN = meta.width;
  await Promise.all([loadImg('img/street1.webp').then(i => IMG.street = i), loadSprite('hero'), loadSprite('thug'), loadSprite('fx')]);
  resetStage();
  if (SHOWCASE) { document.documentElement.classList.add('sc'); state = 'play'; showScreen('none'); document.getElementById('touch').classList.add('hide'); parent.postMessage({ jssCap: 'Knuckle Row: clear the street, one punch at a time' }, '*'); }
  else { setupTouch(); showScreen('title'); }
  document.documentElement.classList.remove('sc-wait');
  const on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; };
  on('bStart', startGame); on('bHelp', () => showScreen('help')); on('bHelpBack', () => showScreen('title'));
  on('bResume', togglePause); on('bQuit', () => { paused = false; music(false); showScreen('title'); resetStage(); });
  on('bRetry', startGame); on('bOverTitle', () => { showScreen('title'); resetStage(); }); on('bAgain', startGame); on('bClearTitle', () => { music(false); showScreen('title'); resetStage(); });
  on('bPause', togglePause);
  document.getElementById('ver').textContent = 'v' + VERSION;
  document.querySelectorAll('.bAssist').forEach(b => b.onclick = () => setAssist(!ASSIST)); setAssist(ASSIST);
  requestAnimationFrame(loop);
}
boot();
})();
