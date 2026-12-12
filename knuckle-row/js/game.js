/* Knuckle Row — Jakey Snakey Studios. A belt-scrolling street brawler.
   Art: Pixelwright (studio library). Sound: Sonniss GDC bundles (studio library). */
(() => {
'use strict';
const VERSION = '0.9.3';
let ASSIST = (() => { try { const v = localStorage.getItem('kr-assist'); return v === null ? true : v === '1'; } catch (e) { return true; } })();
let W = 384; const H = 216;          // internal resolution (W widens to fill wide phones)
const FLOOR_TOP = 132, FLOOR_BOT = 208;
const STAGE_LEN = 2600;
const SHOWCASE = /showcase/.test(location.hash);

const cv = document.getElementById('cv'), cx = cv.getContext('2d');
cx.imageSmoothingEnabled = false;

// ---------------------------------------------------------------- assets
const IMG = {}, SHEET = {}, SFX = {};
const IMAGES = ['stage1-sky', 'stage1-street', 'props', 'hud-icons-16', 'melee-weapons-32'];
const SHEETS = ['brawler-hero', 'brawler-hero-pipe', 'street-thug', 'zombie-grunt', 'brute',
  'fx-hit-spark', 'fx-explosion-large', 'fx-electric-impact', 'fx-blood-spray', 'fx-coin-pickup',
  'fx-sword-slash', 'fx-ice-shatter', 'fx-smoke-loop', 'fx-fire-loop'];
const SOUNDS = ['punch1', 'punch2', 'punch3', 'punch4', 'whoosh', 'pipe', 'barrel', 'glass', 'thud', 'pickup', 'slash', 'grab'];

function loadImg(n) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'img/' + n + '.png'; }); }
async function loadSheet(n) {
  const [img, js] = await Promise.all([loadImg(n), fetch('img/' + n + '.json').then(r => r.json())]);
  const fr = Array.isArray(js.frames) ? js.frames : Object.values(js.frames);
  const tags = {};
  for (const t of (js.meta.frameTags || [])) tags[t.name] = [t.from, t.to];
  if (!Object.keys(tags).length) tags.all = [0, fr.length - 1];
  SHEET[n] = { img, frames: fr.map(f => ({ x: f.frame.x, y: f.frame.y, w: f.frame.w, h: f.frame.h, d: f.duration || 100 })), tags };
}
let AC = null, master = null, musicEl = null;
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = SHOWCASE ? 0 : 0.9; master.connect(AC.destination);
    for (const n of SOUNDS) fetch('sfx/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(buf => SFX[n] = buf).catch(() => {});
  } catch (e) {}
}
function sfx(n, vol = 1, rate = 1) {
  if (!AC || !SFX[n] || SHOWCASE || state !== 'play') return;
  const s = AC.createBufferSource(); s.buffer = SFX[n]; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
  const g = AC.createGain(); g.gain.value = vol; s.connect(g); g.connect(master); s.start();
}
function music(on) {
  if (SHOWCASE) return;
  if (!musicEl) { musicEl = new Audio('sfx/music.mp3'); musicEl.loop = true; musicEl.volume = 0.42; }
  if (on) { const p = musicEl.play(); if (p && p.catch) p.catch(() => {}); } else musicEl.pause();
}

// ---------------------------------------------------------------- input
const keys = {}, latch = { atk: false, jmp: false, spc: false }, pad = { x: 0, y: 0 }, btn = { atk: false, jmp: false, spc: false }, prev = { atk: false, jmp: false, spc: false };
addEventListener('keydown', e => { if (!e.repeat) { if (['KeyJ', 'KeyZ'].includes(e.code)) latch.atk = true; if (['KeyK', 'KeyX', 'Space'].includes(e.code)) latch.jmp = true; if (['KeyL', 'KeyC'].includes(e.code)) latch.spc = true; } keys[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); audioInit(); if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); });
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
    if (gp.buttons[14] && gp.buttons[14].pressed) x = -1; if (gp.buttons[15] && gp.buttons[15].pressed) x = 1;
    if (gp.buttons[12] && gp.buttons[12].pressed) y = -1; if (gp.buttons[13] && gp.buttons[13].pressed) y = 1;
    atk = atk || gp.buttons[2]?.pressed || gp.buttons[1]?.pressed; jmp = jmp || gp.buttons[0]?.pressed; spc = spc || gp.buttons[3]?.pressed;
    if (gp.buttons[9]?.pressed && !prev.start) togglePause(); prev.start = gp.buttons[9]?.pressed;
  }
  if (pad.x || pad.y) { x = Math.abs(pad.x) > .35 ? Math.sign(pad.x) : 0; y = Math.abs(pad.y) > .35 ? Math.sign(pad.y) : 0; }
  const r = { x, y, atk: (atk && !prev.atk) || latch.atk, jmp: (jmp && !prev.jmp) || latch.jmp, spc: (spc && !prev.spc) || latch.spc, atkHeld: atk };
  latch.atk = latch.jmp = latch.spc = false;
  prev.atk = atk; prev.jmp = jmp; prev.spc = spc;
  return r;
}

// ---------------------------------------------------------------- touch controls
function setupTouch() {
  const st = document.getElementById('stick'), knob = st.querySelector('.jssc-sk') ;
  let id = null, ox = 0, oy = 0;
  const zone = document.getElementById('stickZone');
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
let camX = 0, camLock = null, shake = 0, hitStop = 0, flash = 0;

// ---------------------------------------------------------------- animation
function anim(e, name, speed = 1, loop = true) {
  if (e.anim === name && e.loop === loop) return;
  e.anim = name; e.fi = 0; e.ft = 0; e.speed = speed; e.loop = loop; e.done = false;
}
function tickAnim(e, dt) {
  const sh = SHEET[e.sheet]; const t = sh.tags[e.anim]; if (!t) return;
  const n = t[1] - t[0] + 1; e.ft += dt * 1000 * e.speed;
  while (e.ft >= sh.frames[t[0] + Math.min(e.fi, n - 1)].d) {
    e.ft -= sh.frames[t[0] + Math.min(e.fi, n - 1)].d; e.fi++;
    if (e.fi >= n) { if (e.loop) e.fi = 0; else { e.fi = n - 1; e.done = true; e.ft = 0; break; } }
  }
}
function frameOf(e) { const sh = SHEET[e.sheet]; const t = sh.tags[e.anim]; return sh.frames[t[0] + e.fi]; }

// ---------------------------------------------------------------- entities
let ents = [], fx = [], items = [], props = [], floats = [];
const P = { // player
  kind: 'hero', sheet: 'brawler-hero', x: 60, y: 170, z: 0, vx: 0, vy: 0, vz: 0, face: 1, hp: 100, maxHp: 100,
  state: 'idle', st: 0, combo: 0, comboT: 0, weapon: null, lives: 3, score: 0, inv: 0, grab: null, knees: 0, name: 'Ace'
};
const MOVES = {
  jab:   { anim: 'jab',   speed: 3.8, hit: 2, dmg: 6,  kb: 1.2, range: 30, snd: 'punch1' },
  cross: { anim: 'cross', speed: 3.4, hit: 3, dmg: 8,  kb: 1.6, range: 32, snd: 'punch2' },
  hook:  { anim: 'hook',  speed: 2.3, hit: 2, dmg: 14, kb: 3.4, range: 34, snd: 'punch4', down: true, launch: 1 },
  pipe:  { anim: 'pipe_swing', speed: 3.0, hit: 5, dmg: 16, kb: 3, range: 44, snd: 'pipe', down: true, sheet: 'brawler-hero-pipe' },
  knee:  { anim: 'cross', speed: 3.4, hit: 3, dmg: 7, kb: 0, range: 20, snd: 'punch3' },
  dash:  { anim: 'hook',  speed: 2.2, hit: 1, dmg: 15, kb: 4, range: 36, snd: 'punch4', down: true },
  back:  { anim: 'hook',  speed: 2.6, hit: 1, dmg: 11, kb: 3, range: 32, snd: 'punch3', down: true },
};
const FOES = {
  thug:   { sheet: 'street-thug',  hp: 34, speed: 58, wind: 0.22, atk: { speed: 2.6, hit: 2, dmg: 7, kb: 1.5, range: 30, snd: 'punch1' }, cool: 0.9, name: 'Thug', score: 100 },
  zombie: { sheet: 'zombie-grunt', hp: 44, speed: 34, wind: 0.32, atk: { speed: 2.3, hit: 5, dmg: 9, kb: 1.5, range: 32, snd: 'slash' }, cool: 1.3, name: 'Zombie', score: 150 },
  brute:  { sheet: 'brute',        hp: 70, speed: 44, wind: 0.4, atk: { speed: 1.6, hit: 2, dmg: 13, kb: 3.2, range: 36, snd: 'punch4', down: true }, cool: 1.5, name: 'Brute', score: 250 },
  boss:   { sheet: 'brute',        hp: 240, speed: 52, wind: 0.34, atk: { speed: 1.7, hit: 2, dmg: 16, kb: 3.6, range: 42, snd: 'punch4', down: true }, cool: 1.1, name: 'Big Tony', score: 2000, scale: 1.35 },
};
function spawnFoe(type, x, y) {
  const d = FOES[type];
  const e = { kind: 'foe', type, sheet: d.sheet, x, y: y ?? rnd(FLOOR_TOP + 6, FLOOR_BOT - 4), z: 0, vx: 0, vy: 0, vz: 0, face: -1, hp: d.hp, maxHp: d.hp,
    state: 'enter', st: 0, cool: rnd(0.6, 1.6), d, scale: d.scale || 1, name: d.name, inv: 0, hits: 0 };
  anim(e, 'walk', type === 'zombie' ? 1 : 1.3); ents.push(e); return e;
}

// ---------------------------------------------------------------- stage
const WAVES = [
  { at: 280,  foes: [['thug', 1], ['thug', 1]] },
  { at: 760,  foes: [['thug', 1], ['zombie', -1], ['thug', -1]] },
  { at: 1260, foes: [['zombie', 1], ['zombie', 1], ['brute', 1]] },
  { at: 1780, foes: [['thug', 1], ['brute', -1], ['thug', 1], ['zombie', -1]] },
  { at: 2280, foes: [['boss', 1], ['thug', -1], ['thug', 1]], boss: true },
];
let wave = 0, waveLive = false, goT = 0, bossBar = null, stageClear = false, clearT = 0;
const PROPS = [[200, 'can'], [430, 'drum'], [620, 'crate'], [980, 'can'], [1140, 'drum'], [1420, 'crate'], [1650, 'can'], [1980, 'drum'], [2150, 'crate']];
const PROP_RECT = { can: [0, 0, 32, 48], drum: [32, 0, 32, 48], crate: [64, 0, 32, 48] };
const FOOD = { chicken: [96, 24, 32, 24, 60], apple: [128, 28, 16, 20, 25], soda: [144, 28, 16, 20, 15] };
const WEAPONS = ['pipe', 'bat', 'knife', 'bottle', 'chain', 'crowbar'];
const WDATA = { pipe: { uses: 10, melee: 1 }, bat: { uses: 9, melee: 1 }, crowbar: { uses: 12, melee: 1 }, chain: { uses: 8, melee: 1 }, knife: { uses: 1, throw: 1, dmg: 22 }, bottle: { uses: 1, throw: 1, dmg: 16 } };

function resetStage() {
  ents = [P]; fx = []; items = []; floats = []; props = [];
  Object.assign(P, { rec: 0, running: false, x: 60, y: 172, z: 0, vx: 0, vy: 0, vz: 0, face: 1, hp: P.maxHp, state: 'idle', inv: 2, grab: null, weapon: null, sheet: 'brawler-hero' });
  anim(P, 'idle');
  for (const [x, t] of PROPS) props.push({ kind: 'prop', z: 0, t, x, y: FLOOR_TOP + 4 + (x * 7 % 30), hp: t === 'crate' ? 12 : t === 'drum' ? 14 : 8, broke: false });
  items.push({ t: 'weapon', w: 'pipe', x: 520, y: 180, z: 0 });
  items.push({ t: 'weapon', w: 'knife', x: 1330, y: 160, z: 0 });
  items.push({ t: 'weapon', w: 'bat', x: 1880, y: 190, z: 0 });
  wave = 0; waveLive = false; camX = 0; camLock = null; bossBar = null; stageClear = false; clearT = 0; goT = 0;
}

// ---------------------------------------------------------------- combat
function hitbox(a, mv) {
  const s = a.scale || 1, r = mv.range * s;
  return { x0: a.face > 0 ? a.x + 4 : a.x - r, x1: a.face > 0 ? a.x + r : a.x - 4, y: a.y, z: a.z };
}
function overlap(hb, b, depth = 9) { const bw = 12 * (b.scale || 1); return b.x + bw > hb.x0 && b.x - bw < hb.x1 && Math.abs(b.y - hb.y) < depth && Math.abs(b.z - hb.z) < 30; }
function damage(t, src, mv, dir, dmgMul = 1) {
  const juggle = t.kind === 'foe' && t.state === 'down' && t.z > 4 && (t.juggles || 0) < 3 && src === P;
  if (t.inv > 0 || (t.state === 'down' && !juggle) || t.state === 'dead' || t.state === 'getup') return false;
  const dmg = Math.round(mv.dmg * dmgMul);
  t.hp -= dmg; t.face = -dir; hitStop = Math.max(hitStop, Math.min(0.13, 0.035 + dmg * 0.0045)); shake = Math.max(shake, mv.down ? 3 : 1.5);
  if (src === P && P.rec > 0) { const g = Math.min(P.rec, 3); P.rec -= g; P.hp = Math.min(P.maxHp, P.hp + g); }
  if (t === P) P.rec = 0;
  if (juggle) { t.juggles = (t.juggles || 0) + 1; t.vz = 110; t.vx = dir * 50; t.st = 0; sfx(mv.snd || 'punch2', 0.9); addFx('fx-hit-spark', t.x, t.y, t.z + 20, 1, dir < 0); if (t.kind === 'foe') { bossBar = t; P.score += 20; } return true; }
  addFx('fx-hit-spark', t.x + dir * 6, t.y, t.z + 34 * (t.scale || 1), 1, dir < 0);
  if (src && src.weapon === 'knife') addFx('fx-blood-spray', t.x, t.y, t.z + 30, 0.6, dir < 0);
  sfx(mv.snd || 'punch2', 0.9);
  if (t.kind === 'foe') { bossBar = t; t.hits++; P.score += 10; }
  if (t === P) { P.grab = null; P.sheet = 'brawler-hero'; P.state = 'idle'; }
  if (t.grabbed && (t.hp <= 0 || mv.down)) { t.grabbed = false; if (P.grab === t) P.grab = null; }
  if (t.hp <= 0 || mv.down || (t.kind === 'foe' && t.hits >= 4 && t.type !== 'boss')) knockDown(t, dir, mv.kb);
  else { t.state = 'hurt'; t.st = 0.32; anim(t, 'hurt', 1.4, false); t.vx = dir * mv.kb * 30; }
  return true;
}
function knockDown(t, dir, kb) {
  t.state = 'down'; t.st = 0; t.juggles = 0; t.vx = dir * (40 + kb * 18); t.vz = 120 + (kb > 3 ? 40 : 0); t.z = Math.max(t.z, 1); t.hits = 0;
  if (t === P) { P.sheet = 'brawler-hero'; dropWeapon(); }
  anim(t, 'knockdown', 1.4, false); if (t.grabbed) t.grabbed = false;
}
function attackHits(a, mv, dmgMul = 1, seen = null, quiet = false) {
  const hb = hitbox(a, mv); let any = false;
  const targets = a === P ? ents.filter(e => e.kind === 'foe') : [P];
  for (const t of targets) if ((t.hp > 0 || t.state === 'down') && !(seen && seen.has(t)) && overlap(hb, t)) { if (damage(t, a, mv, a.face, dmgMul)) { any = true; seen && seen.add(t); } }
  if (a === P) for (const p of props) if (!p.broke && !(seen && seen.has(p)) && overlap(hb, p, 12)) { hitProp(p, a.face); any = true; seen && seen.add(p); }
  if (!any && a === P && !quiet) sfx('whoosh', 0.45);
  return any;
}
function hitProp(p, dir) {
  p.hp -= 8; sfx(p.t === 'can' ? 'pipe' : 'barrel', 0.8); addFx('fx-hit-spark', p.x, p.y, 20, 1, dir < 0); p.wob = 0.2;
  if (p.hp <= 0) {
    p.broke = true; shake = 3;
    for (let i = 0; i < 10; i++) floats.push({ debris: 1, x: p.x, y: p.y, z: 18, vx: rnd(-60, 60), vy: rnd(-10, 10), vz: rnd(60, 160), c: p.t === 'crate' ? '#c08a2c' : p.t === 'drum' ? '#8f2f3d' : '#93a0b0', life: 1.2 });
    if (p.t === 'drum') { addFx('fx-explosion-large', p.x, p.y, 0, 0.5); sfx('thud', 1, 0.6); for (const e of ents) if (e.kind === 'foe' && Math.hypot(e.x - p.x, (e.y - p.y) * 2) < 60) damage(e, null, { dmg: 20, kb: 3, down: true, snd: 'thud' }, Math.sign(e.x - p.x) || 1); }
    const roll = Math.random();
    const drop = p.t === 'drum' ? null : roll < 0.45 ? 'chicken' : roll < 0.75 ? 'apple' : roll < 0.9 ? 'soda' : 'coin';
    if (drop === 'coin') items.push({ t: 'coin', x: p.x, y: p.y, z: 0, anim: 0 });
    else if (drop) items.push({ t: 'food', f: drop, x: p.x, y: p.y, z: 0 });
  }
}
function addFx(sheet, x, y, z, speed = 1, flip = false, loop = false) {
  const e = { sheet, x, y, z, flip, fi: 0, ft: 0, speed, loop, anim: Object.keys(SHEET[sheet].tags)[0], done: false };
  fx.push(e); return e;
}

// ---------------------------------------------------------------- player
let aiT = 0;
function aiInput() { // showcase autopilot
  const foes = ents.filter(e => e.kind === 'foe' && e.hp > 0 && e.state !== 'enter');
  let tx = P.x + 60, ty = 172, atk = false;
  const near = foes.sort((a, b) => Math.abs(a.x - P.x) + Math.abs(a.y - P.y) - Math.abs(b.x - P.x) - Math.abs(b.y - P.y))[0];
  if (near) { tx = near.x - Math.sign(near.x - P.x || 1) * 24; ty = near.y; if (Math.abs(near.y - P.y) < 6 && Math.abs(near.x - P.x) < 34) { atk = true; P.face = Math.sign(near.x - P.x) || 1; } }
  else { const it = items.find(i => i.x > P.x - 30 && Math.abs(i.x - P.x) < 140 && !(i.t === 'weapon' && P.weapon)); const pr = props.find(p => !p.broke && p.x > P.x + 4 && p.x - P.x < 120); if (pr) { tx = pr.x - 22; ty = pr.y; if (Math.abs(pr.y - P.y) < 5 && Math.abs(pr.x - 22 - P.x) < 6) { atk = true; P.face = 1; tx = P.x; } } else if (it) { tx = it.x; ty = it.y; if (Math.abs(it.x - P.x) < 10 && Math.abs(it.y - P.y) < 6) atk = true; } }
  aiT += 1 / 60;
  return { x: Math.abs(tx - P.x) > 4 ? Math.sign(tx - P.x) : 0, y: Math.abs(ty - P.y) > 3 ? Math.sign(ty - P.y) : 0, atk: atk && (aiT % 0.22 < 1 / 60 + 0.001), jmp: false, spc: P.hp > 40 && foes.filter(f => Math.abs(f.x - P.x) < 36 && Math.abs(f.y - P.y) < 10).length >= 3 && Math.random() < 0.02, atkHeld: atk };
}
function playerUpdate(dt, inp) {
  P.inv = Math.max(0, P.inv - dt);
  const sh = P.weapon && WDATA[P.weapon].melee ? 'brawler-hero-pipe' : 'brawler-hero';
  if (P.state === 'dead') { tickAnim(P, dt); P.st += dt; return; }
  if (P.state === 'down') { physicsDown(P, dt); if (P.state === 'getup' && P.hp <= 0) loseLife(); return; }
  if (P.state === 'getup') { P.st -= dt; if (P.st <= 0) { P.state = 'idle'; P.inv = 1.2; } return; }
  if (P.state === 'hurt') { P.st -= dt; P.x += P.vx * dt; P.vx *= 0.85; tickAnim(P, dt); if (P.st <= 0) P.state = 'idle'; return; }
  P.comboT -= dt;
  // jumping
  if (P.state === 'jump' || P.state === 'airkick') {
    P.x += P.vx * dt; P.vz -= 520 * dt; P.z += P.vz * dt;
    if (P.state === 'airkick') { if (!P.kicked) { if (attackHits(P, { dmg: 12, kb: 3, range: 34, down: true, snd: 'punch4' })) P.kicked = true; } }
    else if (inp.atk) { P.state = 'airkick'; P.kicked = false; P.sheet = 'brawler-hero'; anim(P, 'hook', 0.001, false); P.fi = 2; }
    if (P.z <= 0) { P.z = 0; P.vz = 0; P.state = 'idle'; sfx('thud', 0.3, 1.6); }
    clampPlayer(); return;
  }
  // grabbing
  if (P.state === 'grab') {
    const g = P.grab; if (!g || g.hp <= 0 || g.state === 'down') { P.state = 'idle'; P.grab = null; return; }
    g.x = P.x + P.face * 16; g.y = P.y; g.state = 'held'; anim(g, 'hurt', 0.0001, false);
    P.st += dt; if (P.st > 1.6) { P.state = 'idle'; P.grab = null; g.grabbed = false; g.state = 'idle'; return; }
    if (inp.atk) {
      if (inp.x === -P.face || P.knees >= 2) { // throw
        P.state = 'attack'; P.mv = MOVES.hook; P.sheet = 'brawler-hero'; anim(P, 'hook', 1.6, false); P.hitDone = true;
        g.grabbed = false; P.grab = null; g.x = P.x - P.face * 10; damage(g, P, { dmg: 18, kb: 4, down: true, snd: 'thud' }, -P.face); P.face = -P.face; g.vx = P.face * 190; g.thrown = true;
        sfx('grab', 0.7);
      } else { P.knees++; P.state = 'attack'; P.mv = MOVES.knee; P.sheet = 'brawler-hero'; anim(P, 'cross', MOVES.knee.speed, false); P.hitDone = false; P.backToGrab = true; P.st = 0; }
    }
    return;
  }
  if (P.state === 'attack') {
    tickAnim(P, dt);
    if (ASSIST && P.assistY != null && !P.hitDone) { P.y += (P.assistY - P.y) * Math.min(1, dt * 14); }
    if (P.done || P.hitDone) P.assistY = null;
    if (inp.atk || (ASSIST && inp.atkHeld)) P.buf = 0.3; P.buf = Math.max(0, (P.buf || 0) - dt);
    if (P.hitDone && P.buf > 0 && !P.backToGrab && P.fi >= P.mv.hit + 1 && P.mv !== MOVES.dash && !(P.weapon && WDATA[P.weapon].throw)) { P.buf = 0; P.done = true; P.state = 'idle'; return startAttack(); }
    if (P.hitDone && P.fi <= P.mv.hit + 1 && !P.backToGrab && P.seen) { if (attackHits(P, P.mv, 1, P.seen, true)) P.landed = true; }
    if (!P.hitDone && P.fi >= P.mv.hit) {
      P.hitDone = true; P.seen = new Set();
      if (P.backToGrab && P.grab) { damage(P.grab, P, P.mv, P.face); P.grab && (P.grab.state = 'held'); }
      else if (P.weapon && WDATA[P.weapon].melee) { addFx('fx-sword-slash', P.x + P.face * 22, P.y, 30, 1.4, P.face < 0); sfx('whoosh', 0.5, 0.8); if (attackHits(P, P.mv)) { P.wUses--; if (P.wUses <= 0) { floatText('Broke!', P.x, P.y, '#ffc75a'); P.weapon = null; } } }
      else if (attackHits(P, P.mv, 1, P.seen)) P.landed = true;
      if (P.mv === MOVES.dash) P.vx = 0;
    }
    if ((P.mv === MOVES.dash || P.dashSp) && !P.hitDone) { P.x += P.face * (P.dashSp ? 220 : 150) * dt; clampPlayer(); }
    if (P.done) P.dashSp = 0;
    if (P.done) { P.state = P.backToGrab && P.grab && P.grab.hp > 0 && P.grab.state !== 'down' ? 'grab' : 'idle'; P.backToGrab = false; }
    return;
  }
  if (P.state === 'special') { tickAnim(P, dt); P.st -= dt; if (P.st <= 0) P.state = 'idle'; return; }

  // free movement
  P.sheet = sh;
  // double-tap forward to run
  if (inp.x && inp.x !== P.lastX) { if (P.tapT > 0 && P.tapDir === inp.x) P.running = true; P.tapT = 0.25; P.tapDir = inp.x; }
  if (ASSIST && Math.abs(pad.x) > 0.95) { P.pushT = (P.pushT || 0) + dt; if (P.pushT > 0.35) P.running = true; } else P.pushT = 0;
  if (!inp.x) P.running = false; P.lastX = inp.x; P.tapT = Math.max(0, (P.tapT || 0) - dt);
  // back attack: Punch and Jump together
  if (inp.atk && (inp.jmp || btn.jmp || keys.KeyK || keys.KeyX || keys.Space) || (inp.jmp && P.atkRecent > 0)) { P.face = -P.face; P.mv = MOVES.back; P.state = 'attack'; P.hitDone = false; P.sheet = 'brawler-hero'; P.anim = null; anim(P, 'hook', MOVES.back.speed, false); return; }
  P.atkRecent = inp.atk ? 0.07 : Math.max(0, (P.atkRecent || 0) - dt);
  const spd = P.running ? 165 : 108;
  P.x += inp.x * spd * dt; P.y += inp.y * spd * (P.running ? 0.4 : 0.62) * dt;
  if (inp.x) P.face = inp.x;
  clampPlayer();
  if (P.running && !P.weapon) anim(P, 'run', 1.5); else if (inp.x || inp.y) anim(P, P.sheet === 'brawler-hero-pipe' ? 'pipe_walk' : 'walk', 1.9); else anim(P, P.sheet === 'brawler-hero-pipe' ? 'pipe_idle' : 'idle', 1);
  tickAnim(P, dt);
  if (inp.jmp) { P.state = 'jump'; P.vz = 210; P.vx = inp.x * 85; P.sheet = 'brawler-hero'; anim(P, 'run', 0.0001, false); P.fi = 1; sfx('whoosh', 0.3, 1.4); return; }
  if (inp.spc) { if (inp.x && !(ASSIST && surrounded())) offSpecial(); else special(); return; }
  // grab: walk into a foe
  if (inp.x) for (const e of ents) if (e.kind === 'foe' && e.hp > 0 && (e.state === 'idle' || e.state === 'hurt') && e.type !== 'boss' && Math.abs(e.y - P.y) < 6 && Math.abs(e.x - (P.x + P.face * 16)) < 6) {
    P.state = 'grab'; P.grab = e; e.grabbed = true; P.st = 0; P.knees = 0; P.sheet = 'brawler-hero'; anim(P, 'idle', 0.5); sfx('grab', 0.5, 1.2); return;
  }
  if (inp.atk || (ASSIST && inp.atkHeld && P.comboT > -0.2)) {
    // pick up an item under us
    const it = items.find(i => Math.abs(i.x - P.x) < 14 && Math.abs(i.y - P.y) < 8);
    if (it) return pickUp(it);
    if (P.weapon && WDATA[P.weapon].throw) return throwWeapon();
    if (P.running && !P.weapon) { P.running = false; P.mv = MOVES.dash; P.state = 'attack'; P.hitDone = false; P.sheet = 'brawler-hero'; P.anim = null; anim(P, 'hook', MOVES.dash.speed, false); return; }
    startAttack();
  }
}
function nearestFoe(maxX, maxY) {
  let best = null, bd = 1e9;
  for (const e of ents) if (e.kind === 'foe' && e.hp > 0 && e.state !== 'down' && e.state !== 'dead' && e.state !== 'enter') { const dx = Math.abs(e.x - P.x), dy = Math.abs(e.y - P.y); if (dx < maxX && dy < maxY && dx + dy * 2 < bd) { bd = dx + dy * 2; best = e; } }
  return best;
}
function startAttack() {
  if (ASSIST) { const t = nearestFoe(46, 16); if (t) { P.face = Math.sign(t.x - P.x) || P.face; P.assistY = t.y; } }
  if (P.weapon) { P.mv = MOVES.pipe; P.sheet = 'brawler-hero-pipe'; }
  else { const seq = ['jab', 'jab', 'cross', 'hook']; if (P.comboT <= 0) P.combo = 0; P.mv = MOVES[seq[P.combo % 4]]; P.combo = (P.combo + 1) % 4; P.comboT = 0.6; P.sheet = 'brawler-hero'; }
  P.state = 'attack'; P.hitDone = false; P.anim = null; anim(P, P.mv.anim, P.mv.speed, false);
}
function clampPlayer() {
  P.y = clamp(P.y, FLOOR_TOP, FLOOR_BOT);
  const lo = camX + 14, hi = camLock !== null ? camLock + W - 14 : Math.min(STAGE_LEN - 14, camX + W - 14);
  P.x = clamp(P.x, lo, hi);
}
function special() {
  if (P.hp <= 12) return;
  P.hp -= 10; P.rec = (P.rec || 0) + 10; P.state = 'special'; P.st = 0.55; P.sheet = 'brawler-hero'; anim(P, 'hook', 1.2, false); P.inv = 0.6;
  addFx('fx-electric-impact', P.x, P.y, 26, 1.3); flash = 0.15; shake = 4; sfx('punch4', 1, 0.7);
  for (const e of ents) if (e.kind === 'foe' && Math.abs(e.x - P.x) < 46 && Math.abs(e.y - P.y) < 16) damage(e, P, { dmg: 18, kb: 3.5, down: true, snd: 'punch4' }, Math.sign(e.x - P.x) || P.face);
}
function surrounded() { let l = 0, r = 0; for (const e of ents) if (e.kind === 'foe' && e.hp > 0 && Math.abs(e.y - P.y) < 14 && Math.abs(e.x - P.x) < 50) (e.x < P.x ? l++ : r++); return (l && r) || l + r >= 3; }
function offSpecial() {
  if (P.hp <= 12) return;
  P.hp -= 8; P.rec = (P.rec || 0) + 8; P.inv = 0.35; P.sheet = 'brawler-hero';
  P.mv = { anim: 'hook', speed: 1.8, hit: 1, dmg: 20, kb: 4.4, range: 44, snd: 'punch4', down: true };
  P.state = 'attack'; P.hitDone = false; P.anim = null; anim(P, 'hook', 1.8, false); P.dashSp = 1;
  addFx('fx-electric-impact', P.x + P.face * 24, P.y, 30, 1.8); sfx('whoosh', 0.8, 0.7); shake = 2;
}
function pickUp(it) {
  items.splice(items.indexOf(it), 1);
  if (it.t === 'food') { const v = FOOD[it.f][4]; P.hp = Math.min(P.maxHp, P.hp + v); floatText('+' + v, P.x, P.y, '#6ff0ff'); sfx('pickup', 0.7); }
  else if (it.t === 'coin') { P.score += 500; floatText('+500', P.x, P.y, '#ffc75a'); sfx('pickup', 0.7, 1.3); addFx('fx-coin-pickup', P.x, P.y, 20, 2); }
  else if (it.t === 'weapon') { if (P.weapon) dropWeapon(); P.weapon = it.w; P.wUses = WDATA[it.w].uses; floatText(it.w[0].toUpperCase() + it.w.slice(1), P.x, P.y, '#fff'); sfx('pipe', 0.5, 1.4); }
}
function dropWeapon() { if (P.weapon && WDATA[P.weapon].melee && P.wUses > 0) items.push({ t: 'weapon', w: P.weapon, x: P.x - P.face * 10, y: P.y, z: 0 }); P.weapon = null; }
let shots = [];
function throwWeapon() {
  shots.push({ w: P.weapon, x: P.x + P.face * 14, y: P.y, z: 30, vx: P.face * 260, rot: 0, dmg: WDATA[P.weapon].dmg });
  sfx('whoosh', 0.6, 1.2); P.weapon = null; P.state = 'attack'; P.mv = MOVES.jab; P.hitDone = true; P.sheet = 'brawler-hero'; anim(P, 'jab', 2.6, false);
}
function loseLife() {
  P.lives--;
  if (P.lives <= 0) { P.state = 'dead'; P.st = 0; P.sheet = 'brawler-hero'; anim(P, 'death', 1, false); if (state === 'play' && !SHOWCASE) setTimeout(() => { if (state === 'play') showScreen('over'); }, 1800); return; }
  P.hp = P.maxHp; P.inv = 2.5; P.state = 'idle'; P.weapon = null;
  for (const e of ents) if (e.kind === 'foe' && Math.abs(e.x - P.x) < 90) knockDown(e, Math.sign(e.x - P.x) || 1, 3);
  flash = 0.3; floatText('Get Up!', P.x, P.y, '#ff6fb4');
}
function physicsDown(e, dt) {
  e.st += dt;
  if (e.thrown && Math.abs(e.vx) > 50) for (const o of ents) if (o !== e && o.kind === 'foe' && o.state !== 'down' && o.hp > 0 && Math.abs(o.x - e.x) < 16 && Math.abs(o.y - e.y) < 9) damage(o, null, { dmg: 12, kb: 3, down: true, snd: 'thud' }, Math.sign(e.vx));
  if (e.z === 0 && e.st > 0.4) e.thrown = false; e.x += e.vx * dt; e.vx *= Math.pow(0.12, dt); e.vz -= 520 * dt; e.z += e.vz * dt;
  if (e.z <= 0) { if (e.vz < -60) { sfx('thud', 0.55); shake = Math.max(shake, 1.5); e.vz = -e.vz * 0.3; } else e.vz = 0; e.z = 0; }
  tickAnim(e, dt);
  if (e.x < camX + 8) e.x = camX + 8;
  if (e.st > 1.1 && e.z === 0) {
    if (e.hp <= 0) { if (e.kind === 'foe') { e.state = 'dead'; e.st = 0; } else { e.state = 'getup'; e.st = 0.5; } return; }
    e.state = 'getup'; e.st = 0.45; anim(e, 'idle', 1);
  }
}

// ---------------------------------------------------------------- foes
function foeUpdate(e, dt) {
  e.inv = Math.max(0, e.inv - dt);
  if (e.state === 'dead') { e.st += dt; if (e.st > 0.9) e.remove = true; return; }
  if (e.state === 'down') return physicsDown(e, dt);
  if (e.state === 'getup') { e.st -= dt; if (e.st <= 0) { e.state = 'idle'; e.inv = 0.5; } tickAnim(e, dt); return; }
  if (e.state === 'held') { tickAnim(e, dt); if (!e.grabbed) e.state = 'idle'; return; }
  if (e.state === 'hurt') { e.st -= dt; e.x += e.vx * dt; e.vx *= 0.85; tickAnim(e, dt); if (e.st <= 0) e.state = 'idle'; return; }
  if (e.state === 'windup') { e.st -= dt; if (e.st <= 0) { e.state = 'attack'; e.hitDone = false; anim(e, 'attack', e.d.atk.speed, false); } return; }
  if (e.state === 'attack') {
    tickAnim(e, dt);
    if (!e.hitDone && e.fi >= e.d.atk.hit) { e.hitDone = true; attackHits(e, e.d.atk); }
    if (e.done) { e.state = 'idle'; e.cool = e.d.cool * rnd(0.8, 1.3); }
    return;
  }
  if (e.state === 'enter') { e.x += e.face * e.d.speed * 1.5 * dt; tickAnim(e, dt); if (e.x > camX + 20 && e.x < camX + W - 20) e.state = 'idle'; return; }
  // chase
  e.cool -= dt;
  const attackers = ents.filter(o => o.kind === 'foe' && (o.state === 'attack' || o.state === 'windup')).length;
  const side = e.side || (e.side = ents.indexOf(e) % 2 ? 1 : -1, P.x < e.x ? 1 : -1);
  if (Math.random() < 0.004) e.side = -e.side;
  const want = e.cool <= 0 && attackers < 3;
  const tx = P.x + side * (want ? 24 * e.scale : 58 + (e.type === 'zombie' ? 0 : 20)), ty = P.y + (want ? 0 : (e.y > P.y ? 10 : -10));
  const dx = tx - e.x, dy = ty - e.y, sp = e.d.speed * (P.state === 'dead' ? 0 : 1);
  let mx = Math.abs(dx) > 3 ? Math.sign(dx) : 0, my = Math.abs(dy) > 2 ? Math.sign(dy) : 0;
  e.x += mx * sp * dt; e.y = clamp(e.y + my * sp * 0.6 * dt, FLOOR_TOP, FLOOR_BOT);
  e.face = P.x < e.x ? -1 : 1;
  anim(e, mx || my ? 'walk' : 'idle', mx || my ? 1.2 : 1);
  tickAnim(e, dt);
  if (want && Math.abs(P.y - e.y) < 6 && Math.abs(P.x - e.x) < e.d.atk.range * e.scale && P.state !== 'dead' && P.inv <= 0) {
    e.state = 'windup'; e.st = e.d.wind; anim(e, 'idle', 0.3);
  }
}

// ---------------------------------------------------------------- world update
function floatText(t, x, y, c) { floats.push({ text: t, x, y, z: 50, vz: 30, c, life: 1 }); }
function update(dt) {
  if (hitStop > 0) { hitStop -= dt; return; }
  const inp = SHOWCASE || state === 'title' ? aiInput() : readInput();
  playerUpdate(dt, inp);
  if (P.state !== 'down' && P.state !== 'dead' && P.state !== 'grab') for (const it of items.slice()) if (Math.abs(it.x - P.x) < 13 && Math.abs(it.y - P.y) < 8 && !(it.t === 'weapon' && P.weapon)) pickUp(it);
  for (const e of ents) if (e.kind === 'foe') foeUpdate(e, dt);
  // foe overlap separation
  for (const a of ents) for (const b of ents) if (a !== b && a.kind === 'foe' && b.kind === 'foe' && a.state !== 'down' && b.state !== 'down' && Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 5) { a.x += a.x < b.x ? -20 * dt : 20 * dt; }
  ents = ents.filter(e => !e.remove);
  // projectiles
  for (const s of shots) {
    s.x += s.vx * dt; s.rot += dt * 18;
    for (const e of ents) if (e.kind === 'foe' && e.hp > 0 && Math.abs(e.x - s.x) < 12 && Math.abs(e.y - s.y) < 8) { damage(e, P, { dmg: s.dmg, kb: 3, down: true, snd: s.w === 'bottle' ? 'glass' : 'slash' }, Math.sign(s.vx)); if (s.w === 'bottle') addFx('fx-ice-shatter', s.x, s.y, 0, 2.4); s.gone = true; break; }
    if (s.x < camX - 20 || s.x > camX + W + 20) s.gone = true;
  }
  shots = shots.filter(s => !s.gone);
  // fx
  for (const f of fx) { tickAnim(f, dt); }
  fx = fx.filter(f => !f.done);
  for (const f of floats) { f.life -= dt; if (f.debris) { f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= 500 * dt; f.z += f.vz * dt; if (f.z < 0) { f.z = 0; f.vz *= -0.3; f.vx *= 0.6; } } else { f.z += f.vz * dt; } }
  floats = floats.filter(f => f.life > 0);
  for (const p of props) if (p.wob) p.wob = Math.max(0, p.wob - dt);
  // waves and camera
  if (!waveLive && wave < WAVES.length && P.x > WAVES[wave].at) {
    const w = WAVES[wave]; waveLive = true; camLock = clamp(P.x - W * 0.45, 0, STAGE_LEN - W);
    w.foes.forEach(([t, side], i) => { const e = spawnFoe(t, side > 0 ? camLock + W + 20 + i * 26 : camLock - 20 - i * 26); e.face = side > 0 ? -1 : 1; });
    if (w.boss) { bossBar = ents.find(e => e.type === 'boss'); flash = 0.2; }
  }
  if (waveLive && !ents.some(e => e.kind === 'foe')) { waveLive = false; camLock = null; wave++; goT = 3; bossBar = null; if (wave >= WAVES.length) { stageClear = true; clearT = 0; } }
  goT = Math.max(0, goT - dt);
  const target = camLock !== null ? camLock : clamp(P.x - W * 0.4, 0, STAGE_LEN - W);
  camX += (Math.max(target, camLock !== null ? target : camX) - camX) * Math.min(1, dt * 6);
  if (camLock === null) camX = Math.max(camX, 0);
  shake = Math.max(0, shake - dt * 14); flash = Math.max(0, flash - dt);
  if (stageClear) { clearT += dt; if (clearT > 2.6 && !SHOWCASE && state === 'play') showScreen('clear'); if ((SHOWCASE || state === 'title') && clearT > 3) { resetStage(); } }
  if ((SHOWCASE || state === 'title') && P.state === 'dead' && P.st > 2) { P.lives = 3; resetStage(); }
}

// ---------------------------------------------------------------- draw
function drawSheet(e, sx, sy) {
  const f = frameOf(e), sh = SHEET[e.sheet], s = e.scale || 1;
  const dw = f.w * s, dh = f.h * s;
  cx.save(); cx.translate(Math.round(sx), Math.round(sy));
  if ((e.face || 1) < 0 || e.flip) cx.scale(-1, 1);
  cx.drawImage(sh.img, f.x, f.y, f.w, f.h, Math.round(-dw / 2), Math.round(-dh + 4 * s), dw, dh);
  cx.restore();
}
function draw() {
  const sx = shake ? rnd(-shake, shake) : 0, sy = shake ? rnd(-shake, shake) : 0;
  const cam = Math.round(camX + sx);
  cx.setTransform(1, 0, 0, 1, 0, Math.round(sy));
  // sky parallax
  const sky = IMG['stage1-sky'], so = Math.floor(cam * 0.25) % 384;
  cx.fillStyle = '#07081a'; cx.fillRect(0, 0, W, H);
  for (let x = -so; x < W; x += 384) cx.drawImage(sky, x, 0);
  // street
  const st = IMG['stage1-street'], o = cam % 512;
  for (let x = -o; x < W; x += 512) cx.drawImage(st, x, 0);
  // steam rising out of each alley (one per street tile, loops)
  const fireF = Math.floor(performance.now() / 110) % 8;
  for (let k = Math.floor(cam / 512); k <= Math.floor((cam + W) / 512); k++) {
    const x = k * 512 + 192 - cam; const fsh = SHEET['fx-smoke-loop'];
    if (fsh) { const fr = fsh.frames[fireF]; cx.globalAlpha = .7; cx.drawImage(fsh.img, fr.x, fr.y, fr.w, fr.h, x - 16, 30, 32, 64); cx.globalAlpha = 1; }
  }
  // depth-sorted drawables
  const list = [];
  for (const p of props) if (!p.broke) list.push({ y: p.y, d: () => { const r = PROP_RECT[p.t], wob = p.wob ? Math.sin(p.wob * 60) * 1.5 : 0; cx.drawImage(IMG.props, r[0], r[1], r[2], r[3], Math.round(p.x - cam - 16 + wob), Math.round(p.y - 46), 32, 48); } });
  for (const it of items) list.push({ y: it.y - 1, d: () => drawItem(it, cam) });
  for (const e of ents) list.push({ y: e.y, d: () => drawEnt(e, cam) });
  for (const s of shots) list.push({ y: s.y, d: () => { const i = WEAPONS.indexOf(s.w); cx.save(); cx.translate(Math.round(s.x - cam), Math.round(s.y - s.z)); cx.rotate(s.rot); cx.drawImage(IMG['melee-weapons-32'], i * 32, 0, 32, 32, -16, -16, 32, 32); cx.restore(); } });
  for (const f of fx) list.push({ y: f.y + 2, d: () => drawSheet(f, f.x - cam, f.y - f.z + (SHEET[f.sheet].frames[0].h / 2) - 4) });
  // shadows first
  for (const e of ents) { cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(Math.round(e.x - cam), Math.round(e.y + 1), 11 * (e.scale || 1) - Math.min(e.z / 10, 5), 3, 0, 0, 7); cx.fill(); }
  list.sort((a, b) => a.y - b.y).forEach(o => o.d());
  // debris and floating text
  for (const f of floats) {
    if (f.debris) { cx.fillStyle = f.c; cx.fillRect(Math.round(f.x - cam), Math.round(f.y - f.z), 2, 2); }
    else { cx.globalAlpha = Math.min(1, f.life * 2); txt(f.text, f.x - cam, f.y - f.z - 20, 8, f.c, 'center'); cx.globalAlpha = 1; }
  }
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (flash > 0) { cx.fillStyle = `rgba(255,255,255,${flash * 1.6})`; cx.fillRect(0, 0, W, H); }
  drawHud();
}
const tintC = document.createElement('canvas'), tintX = tintC.getContext('2d');
// Wind-up telegraph: a hot rim around the sprite, drawn behind it, so the fighter keeps every colour.
// (0.9.2 painted the whole sprite white at 70%, which read as an unpainted grey fighter in stills.)
function drawRim(e, sx, sy, col) {
  const f = frameOf(e), sh = SHEET[e.sheet], s = e.scale || 1; tintC.width = f.w; tintC.height = f.h;
  tintX.drawImage(sh.img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); tintX.globalCompositeOperation = 'source-in'; tintX.fillStyle = col; tintX.fillRect(0, 0, f.w, f.h); tintX.globalCompositeOperation = 'source-over';
  cx.save(); cx.translate(Math.round(sx), Math.round(sy)); if ((e.face || 1) < 0) cx.scale(-1, 1);
  const x0 = Math.round(-f.w * s / 2), y0 = Math.round(-f.h * s + 4 * s);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) cx.drawImage(tintC, x0 + dx, y0 + dy, f.w * s, f.h * s);
  cx.restore();
}
function drawEnt(e, cam) {
  if (e.state === 'dead' && e.kind === 'foe' && Math.floor(e.st * 14) % 2) return;
  if (e.inv > 0 && e.state !== 'down' && Math.floor(e.inv * 16) % 2 && e === P) return;
  if (e === P && P.state === 'grab') { P.sheet = 'brawler-hero'; }
  if (e.state === 'windup') drawRim(e, e.x - cam, e.y - e.z, Math.floor(e.st * 20) % 2 ? '#ff3b2f' : '#ffd23f');
  drawSheet(e, e.x - cam, e.y - e.z);
}
function drawItem(it, cam) {
  const x = Math.round(it.x - cam), y = Math.round(it.y);
  if (it.t === 'food') { const r = FOOD[it.f]; cx.drawImage(IMG.props, r[0], r[1], r[2], r[3], x - r[2] / 2, y - r[3] + 2, r[2], r[3]); }
  else if (it.t === 'weapon') { const i = WEAPONS.indexOf(it.w); cx.drawImage(IMG['melee-weapons-32'], i * 32, 0, 32, 32, x - 16, y - 26, 32, 32); }
  else if (it.t === 'coin') { const sh = SHEET['fx-coin-pickup']; const fr = sh.frames[Math.floor(performance.now() / 90) % 8]; cx.drawImage(sh.img, fr.x, fr.y, fr.w, fr.h, x - 16, y - 28, 32, 32); }
}
function txt(s, x, y, size, col, align = 'left', font = 'PS2P') {
  cx.font = `${size}px ${font === 'PS2P' ? "'Press Start 2P'" : "'Rubik Mono One'"}`; cx.textAlign = align; cx.textBaseline = 'top';
  cx.fillStyle = '#000'; cx.fillText(s, Math.round(x) + 1, Math.round(y) + 1); cx.fillStyle = col; cx.fillText(s, Math.round(x), Math.round(y));
}
function bar(x, y, w, v, max, c) { cx.fillStyle = '#000'; cx.fillRect(x - 1, y - 1, w + 2, 7); cx.fillStyle = '#3a0d14'; cx.fillRect(x, y, w, 5); cx.fillStyle = c; cx.fillRect(x, y, Math.max(0, w * v / max), 5); cx.fillStyle = 'rgba(255,255,255,.35)'; cx.fillRect(x, y, Math.max(0, w * v / max), 1); }
function drawHud() {
  if (state === 'title') return;
  txt(P.name.toUpperCase(), 8, 6, 8, '#ffc75a'); bar(8, 16, 100, P.hp + (P.rec || 0), P.maxHp, '#8a8f99'); cx.fillStyle = '#ffd23f'; cx.fillRect(8, 16, Math.max(0, 100 * P.hp / P.maxHp), 5);
  const hi = IMG['hud-icons-16']; for (let i = 0; i < P.lives; i++) cx.drawImage(hi, 96, 16, 16, 16, 112 + i * 13, 4, 16, 16);
  txt(String(P.score).padStart(7, '0'), W - 8, 6, 8, '#fff', 'right');
  if (P.weapon) { const i = WEAPONS.indexOf(P.weapon); cx.drawImage(IMG['melee-weapons-32'], i * 32, 0, 32, 32, 150, 0, 24, 24); }
  if (bossBar && bossBar.hp > 0) { txt(bossBar.name.toUpperCase(), 8, 26, 8, bossBar.type === 'boss' ? '#ff6fb4' : '#6ff0ff'); bar(8, 36, bossBar.type === 'boss' ? 180 : 70, bossBar.hp, bossBar.maxHp, bossBar.type === 'boss' ? '#ff3b6b' : '#6ff0ff'); }
  if (goT > 0 && !stageClear && Math.floor(goT * 3) % 2) { txt('GO', W - 56, 90, 16, '#ffc75a'); txt('>', W - 22, 90, 16, '#ffc75a'); }
  if (stageClear) txt('STAGE CLEAR', W / 2, 80, 12, '#ffc75a', 'center');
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
function startGame() { audioInit(); P.lives = 3; P.score = 0; resetStage(); showScreen('play'); music(true); paused = false; }
function togglePause() { if (state !== 'play' && state !== 'pause') return; paused = !paused; showScreen(paused ? 'pause' : 'play'); music(!paused); }
window.closeGame = () => { location.href = '../showcase/#knuckle-row'; };

function fit() {
  const v = window.visualViewport, vw = v ? v.width : innerWidth, vh = v ? v.height : innerHeight;
  const portrait = vh > vw;
  document.documentElement.classList.toggle('portrait', portrait);
  // landscape: widen the view (up to 480 px of street) so wide phones fill edge to edge
  W = portrait ? 384 : Math.max(384, Math.min(480, Math.round(H * vw / vh)));
  if (cv.width !== W) { cv.width = W; cx.imageSmoothingEnabled = false; }
  let s;
  if (portrait) s = vw / W;                    // portrait: full width, controls get the space below
  else s = Math.min(vw / W, vh / H);
  cv.style.width = Math.floor(W * s) + 'px'; cv.style.height = Math.floor(H * s) + 'px';
  const deck = document.getElementById('deck');
  if (deck) deck.style.top = portrait ? Math.round(cv.getBoundingClientRect().top + H * s + 10) + 'px' : '';
}
addEventListener('resize', fit); if (window.visualViewport) visualViewport.addEventListener('resize', fit);

let last = performance.now(), acc = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state === 'play' && !paused || SHOWCASE || state === 'title') {
    acc += dt; while (acc >= 1 / 60) { if (state === 'play' || SHOWCASE || state === 'title') update(1 / 60); acc -= 1 / 60; }
  }
  draw();
  requestAnimationFrame(loop);
}

// test hook
window.setAssist = v => { ASSIST = v; try { localStorage.setItem('kr-assist', v ? '1' : '0'); } catch (e) {} document.querySelectorAll('.bAssist').forEach(b => b.textContent = 'Assist: ' + (v ? 'On' : 'Off')); };
window.__kr = { P, aiInput, get props() { return props; }, get items() { return items; }, get camX() { return camX; }, get ents() { return ents; }, get wave() { return wave; }, resetStage, startGame, update, draw, VERSION };

async function boot() {
  fit();
  document.documentElement.classList.add('sc-wait');
  await Promise.all([...IMAGES.map(n => loadImg(n).then(i => IMG[n] = i)), ...SHEETS.map(loadSheet), document.fonts ? document.fonts.load("8px 'Press Start 2P'") : 0]);
  resetStage();
  if (SHOWCASE) { document.documentElement.classList.add('sc'); state = 'play'; showScreen('none'); document.getElementById('touch').classList.add('hide'); parent.postMessage({ jssCap: 'Knuckle Row: clear the street, one punch at a time' }, '*'); }
  else { setupTouch(); showScreen('title'); }
  document.documentElement.classList.remove('sc-wait');
  document.getElementById('bStart').onclick = startGame;
  document.getElementById('bHelp').onclick = () => showScreen('help');
  document.getElementById('bHelpBack').onclick = () => showScreen('title');
  document.getElementById('bResume').onclick = togglePause;
  document.getElementById('bQuit').onclick = () => { paused = false; music(false); showScreen('title'); };
  document.getElementById('bRetry').onclick = startGame;
  document.getElementById('bOverTitle').onclick = () => showScreen('title');
  document.getElementById('bAgain').onclick = startGame;
  document.getElementById('bClearTitle').onclick = () => { music(false); showScreen('title'); };
  document.getElementById('bPause').onclick = togglePause;
  document.getElementById('ver').textContent = 'v' + VERSION;
  document.querySelectorAll('.bAssist').forEach(b => b.onclick = () => setAssist(!ASSIST)); setAssist(ASSIST);
  requestAnimationFrame(loop);
}
boot();
})();
