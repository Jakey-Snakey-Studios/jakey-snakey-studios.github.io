/* Knuckle Row — Jakey Snakey Studios. Giant robot pit fights, one on one.
   Robots: Meshy models on Mixamo skeletons with rigid armour, animated with Mixamo motion capture and drawn live in 3D (three.js, bundled in lib/).
   The Scrapyard Pit and its crusher: built and rendered in Blender from the studio library (ambientCG textures, Poly Haven props).
   Sound: studio library (Mechanical Wave, Pole Position, Jake Fielding, BluezoneCorp, David Dumais, Justsoundeffects, Unreal SFX, Bolt, 344 Audio, Rogue Waves, The Soundcatcher).
   Moves: Mixamo motion capture (Brannigan's set plus the Pro Melee Axe, Creature and Sword and Shield packs). Music: "Fight" by JonasBlakewood (Pixabay). */
(() => {
'use strict';
const VERSION = '0.19.0';
const H = 360; let W = 640;
const AW = 1000, FEET = 322;                  // arena width (game units) and the floor line the robots stand on
const SHOWCASE = /showcase/.test(location.hash);
const cv = document.getElementById('cv'), cvTop = document.getElementById('top'), cvGl = document.getElementById('gl');
const cxBot = cv.getContext('2d'), cxTop = cvTop.getContext('2d');
let cx = cxBot, RES = 1;

// ---------------------------------------------------------------- robots
// k: size on screen; sp: top walk speed; acc: how fast it gets going (giants take a moment); hp; dmg: damage multiplier;
// rate: attack speed; heavy: shrugs off light hits; pitch: how deep its machinery sounds
// moves: p3 ends the punch chain, fk is forward + kick, s1 is the special, s2 is forward + special
const ROBOTS = {
  anvil:  { name: 'Anvil', tag: 'Heavy Hitter', k: 1.28, sp: 80, acc: 2.4, hp: 240, dmg: 1, rate: 0.82, heavy: 1, pitch: 0.8, col: '#f2b631', jumpV: 430, jumpX: 105,
            moves: { p3: 'hammer', fk: 'sweep', s1: 'drop', s2: 'charge' },
            // the kick swings the back leg through: the foot is only out at full stretch on frame 12, so the blow lands there
            imp: { kick: 12 },
            blurb: 'Slow, armoured and built to flatten.' },
  hornet: { name: 'Hornet', tag: 'Blade Striker', k: 1.2, sp: 112, acc: 5.5, hp: 220, dmg: 1.0, rate: 1.3, heavy: 0, pitch: 1.08, col: '#e0353b', jumpV: 520, jumpX: 165, jets: 1,
            moves: { p3: 'slash', fk: 'jetkick', s1: 'stinger', s2: 'dive' },
            blurb: 'Light, fast and mean. Blade flurries, a jet-powered kick and a dive from above.' },
};
// moves. clip: animation; spd: playback speed; dmg; kb: knockback; react: hurt | launch | down (slammed to the floor)
// imp: frame the blow lands (else the frame of furthest reach); cut: frames of follow-through kept after impact
// from: frame the move starts on (skips the idle lead-in of the mocap, so a blow starts at its wind-up: Anvil's jab lands in 10 frames, Hornet's in 7); win: [from, to] share of the clip that can hit (multi-hit moves); lunge: forward push; go: [from, to, speed] frames of
// forward travel; armor: can't be interrupted; heavyMv: big swing sounds; snd: impact sounds
const MOVES = {
  jab:     { clip: 'jab', spd: 1.9, from: 3, dmg: 6, kb: 50, react: 'hurt', cut: 4, snd: ['hit1'], stop: 0.06 },
  cross:   { clip: 'cross', spd: 1.7, from: 4, dmg: 8, kb: 70, react: 'hurt', cut: 4, snd: ['hit2', 'barrel'], stop: 0.07, lunge: 50 },
  hammer:  { clip: 'hammer', spd: 1.7, from: 5, dmg: 15, kb: 90, react: 'down', imp: 13, cut: 6, snd: ['heavy', 'sub'], stop: 0.13, shake: 7, lunge: 40, heavyMv: 1, dust: 1 },
  slash:   { clip: 'slash', spd: 1.5, from: 4, dmg: 12, kb: 150, react: 'hurt', imp: 14, cut: 5, snd: ['blade', 'hit2'], stop: 0.09, lunge: 90, range: 70 },
  upper:   { clip: 'upper', spd: 1.4, from: 4, dmg: 15, kb: 220, react: 'launch', imp: 10, inside: 0.8, cut: 5, snd: ['heavy', 'sub'], stop: 0.13, shake: 6, lunge: 80, heavyMv: 1 },
  kick:    { clip: 'kick', spd: 1.5, from: 4, dmg: 12, kb: 230, react: 'hurt', cut: 5, snd: ['hit3', 'barrel'], stop: 0.09, heavyMv: 1 },
  sweep:   { clip: 'sweep', spd: 1.6, from: 11, dmg: 14, kb: 250, react: 'launch', imp: 20, cut: 6, snd: ['heavy', 'barrel'], stop: 0.12, shake: 6, lunge: 60, heavyMv: 1 },
  jetkick: { clip: 'air', spd: 1.1, dmg: 12, kb: 220, react: 'launch', cut: 99, snd: ['hit3', 'plate'], stop: 0.1, shake: 4, hop: 250, lunge: 340, jets: 1 },
  air:     { clip: 'air', spd: 1.1, dmg: 12, kb: 200, react: 'launch', cut: 99, snd: ['hit3', 'barrel'], stop: 0.1, shake: 4 },
  drop:    { clip: 'drop', spd: 1.6, from: 12, dmg: 24, kb: 300, react: 'launch', imp: 26, cut: 8, snd: ['quake', 'heavy', 'sub'], stop: 0.16, shake: 12, armor: 1, go: [11, 25, 285], quake: 210, heavyMv: 1, spc: 1 },
  charge:  { clip: 'charge', spd: 1.2, dmg: 20, kb: 380, react: 'launch', snd: ['heavy', 'barrel', 'sub'], stop: 0.14, shake: 9, armor: 1, dur: 0.95, run: 400, spc: 1 },
  stinger: { clip: 'combo', spd: 1.35, dmg: 5, kb: 60, react: 'hurt', cut: 3, snd: ['plate', 'blade'], stop: 0.04, win: [0.15, 0.85], lunge: 380, armor: 1, multi: 4, jets: 1, spc: 1 },
  dive:    { clip: 'dive', spd: 1.4, from: 3, dmg: 20, kb: 280, react: 'launch', imp: 18, cut: 7, snd: ['heavy', 'blade', 'sub'], stop: 0.14, shake: 8, armor: 1, go: [5, 18, 260], jets: 1, dust: 1, spc: 1, range: 90 },
};
const PUNCHES = ['jab', 'cross'];

// ---------------------------------------------------------------- assets
const IMG = {}, SPR = {}, SFX = {}, PUFF = {};
const SOUNDS = ['hit1', 'hit2', 'hit3', 'smash', 'fall', 'boom', 'crush', 'swing', 'step', 'power', 'steam', 'alarm', 'spark',
  'stomp', 'servo', 'whir', 'whoosh', 'barrel', 'blade', 'plate', 'heavy', 'grind', 'quake', 'hiss', 'jet', 'ko', 'wreck', 'powerdown', 'rumble', 'sub', 'clang'];
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function loadRobot(n) {
  const [, js] = await Promise.all([window.KR3D.load(n, 'models/' + n + '.glb'), fetch('models/' + n + '.json').then(r => r.json())]);
  for (const c of Object.values(js.clips)) {
    // the frame where the robot reaches furthest forward is the moment a strike lands
    let best = 0, bx = -1e9; c.f.forEach((f, i) => { if (f[4] + f[2] > bx) { bx = f[4] + f[2]; best = i; } });
    c.impact = best; c.reach = bx;
    // footfalls: the frames where the body sits lowest in its stride
    // (a stride has two steps, half a cycle apart)
    if (c.loop) { const top = c.f.map(f => f[5]), n = top.length, s0 = top.indexOf(Math.max(...top)); c.steps = [s0, (s0 + Math.round(n / 2)) % n]; }
  }
  SPR[n] = { clips: js.clips };
}
async function loadFx() {
  const [img, js, puff] = await Promise.all([loadImg('img/fx.webp'), fetch('img/fx.json').then(r => r.json()), loadImg('img/puff.png')]);
  SPR.fx = { img, clips: js.clips };
  // the soft puff, tinted once into dust, steam and smoke
  for (const [k, col] of Object.entries({ dust: '#9a8a72', steam: '#e6ecf0', smoke: '#2c2a28' })) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.drawImage(puff, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, 128, 128); PUFF[k] = c;
  }
}
let AC = null, master = null, musicEl = null;
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = SHOWCASE ? 0 : 0.9;
    // a touch of compression keeps stacked metal hits loud without clipping
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master.connect(comp); comp.connect(AC.destination);
    for (const n of SOUNDS) fetch('sfx/' + n + '.wav').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(buf => SFX[n] = buf).catch(() => {});
  } catch (e) {}
}
function sfx(n, vol = 1, rate = 1) {
  if (!AC || !SFX[n] || SHOWCASE || state !== 'play') return;
  const s = AC.createBufferSource(); s.buffer = SFX[n]; s.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
  const g = AC.createGain(); g.gain.value = vol; s.connect(g); g.connect(master); s.start();
}
function music(on) {
  if (SHOWCASE) return;
  if (!musicEl) { musicEl = new Audio('sfx/music.mp3'); musicEl.loop = true; musicEl.volume = 0.3; }
  if (on) { const p = musicEl.play(); if (p && p.catch) p.catch(() => {}); } else musicEl.pause();
}

// ---------------------------------------------------------------- input
const keys = {}, latch = { pun: false, kck: false, spc: false, jmp: false }, pad = { x: 0, y: 0 }, btn = { pun: false, kck: false, spc: false, blk: false }, prev = {};
const KEYMAP = { KeyJ: 'pun', KeyZ: 'pun', KeyK: 'kck', KeyX: 'kck', KeyL: 'spc', KeyC: 'spc' };
addEventListener('keydown', e => {
  if (!e.repeat) { if (KEYMAP[e.code]) latch[KEYMAP[e.code]] = true; if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) latch.jmp = true; }
  keys[e.code] = true; litKey(e.code, true); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  audioInit(); if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
});
addEventListener('keyup', e => { keys[e.code] = false; litKey(e.code, false); });
// mouse players: left click punches, right click kicks (only during a fight, and not on the Pause button)
addEventListener('mousedown', e => {
  if (state !== 'play' || paused || e.target.closest('button')) return;
  audioInit(); if (e.button === 0) { latch.pun = true; litKey('KeyJ', true, 160); } else if (e.button === 2) { latch.kck = true; litKey('KeyK', true, 160); }
});
addEventListener('contextmenu', e => { if (state === 'play') e.preventDefault(); });
// the key legend on computers: each key lights while it's held, so you can see the game heard it
const KEYLIT = { KeyJ: 'J', KeyZ: 'J', KeyK: 'K', KeyX: 'K', KeyL: 'L', KeyC: 'L', KeyS: 'S', ArrowDown: 'S', ShiftLeft: 'S', ShiftRight: 'S', KeyW: 'W', ArrowUp: 'W', Space: 'W', KeyA: 'M', KeyD: 'M', ArrowLeft: 'M', ArrowRight: 'M' };
function litKey(code, on, ms) {
  const k = KEYLIT[code]; if (!k) return; const el = document.querySelector('#keys [data-k="' + k + '"]'); if (!el) return;
  el.classList.toggle('lit', on); if (ms) setTimeout(() => el.classList.remove('lit'), ms);
}
// ---- game controller ----
// Fighting reads the pad in readInput(); Start is read every frame in padTick() (the fight loop stops while paused);
// the menus use the Studio Pad Kit (js/jss-pad.js). Attract demos (#showcase) never read the pad.
function getPad() {
  if (SHOWCASE) return null;
  if (window.JSSPAD) return JSSPAD.pad();
  const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of ps) if (g && g.connected) return g; return null;
}
let padStartPrev = false, padGlyphs = '';
function padTick() {
  const gp = getPad(), st = !!(gp && gp.buttons[9]?.pressed);
  if (st && !padStartPrev) { if (state === 'play' || state === 'pause') togglePause(); else if (state === 'title') showScreen('select'); }
  padStartPrev = st;
  // the key legend shows pad buttons while the pad is in use
  const want = window.JSSPAD && JSSPAD.active ? (JSSPAD.ps ? 'ps' : 'xb') : 'kb';
  if (want !== padGlyphs) {
    padGlyphs = want;
    const G = { kb: { M: 'A D', J: 'J', K: 'K', L: 'L', S: 'S', W: 'W' }, xb: { M: 'Stick', J: 'X', K: 'B', L: 'Y', S: 'LB', W: 'A' }, ps: { M: 'Stick', J: '\u25a1', K: '\u25cb', L: '\u25b3', S: 'L1', W: '\u2715' } }[want];
    document.querySelectorAll('#keys [data-k]').forEach(el => { const b = el.querySelector('b'); if (b) b.textContent = G[el.dataset.k]; });
  }
}
// light the legend from the pad too, like the keys
function padLegend(gp, ax, ay) {
  const p = i => !!gp.buttons[i]?.pressed, L = { M: Math.abs(ax) > .3 || p(14) || p(15), J: p(2), K: p(1), L: p(3), S: ay > .6 || p(13) || p(4) || p(5), W: ay < -.6 || p(12) || p(0) };
  for (const k in L) { const el = document.querySelector('#keys [data-k="' + k + '"]'); if (el && el.dataset.pl !== String(L[k])) { el.dataset.pl = L[k]; el.classList.toggle('lit', L[k]); } }
}
window.JSS_PAD = {
  playing: () => state === 'play' && !paused,
  start: () => {},   // padTick() handles Start
  back: () => {
    if (state === 'help' || state === 'select') { showScreen('title'); return true; }
    if (state === 'pause') { togglePause(); return true; }
    return state === 'title' || state === 'over';   // nothing to go back to
  }
};
function readInput() {
  let x = 0, up = false;
  if (keys.ArrowLeft || keys.KeyA) x -= 1; if (keys.ArrowRight || keys.KeyD) x += 1;
  let pun = keys.KeyJ || keys.KeyZ || btn.pun, kck = keys.KeyK || keys.KeyX || btn.kck, spc = keys.KeyL || keys.KeyC || btn.spc;
  let blk = keys.ArrowDown || keys.KeyS || keys.ShiftLeft || keys.ShiftRight || btn.blk;
  const gp = getPad();
  if (gp) {
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (Math.abs(ax) > .3) x = Math.sign(ax); if (ay < -.6) up = true; if (ay > .6) blk = true;
    if (gp.buttons[14]?.pressed) x = -1; if (gp.buttons[15]?.pressed) x = 1; if (gp.buttons[12]?.pressed) up = true; if (gp.buttons[13]?.pressed) blk = true;
    pun = pun || gp.buttons[2]?.pressed; kck = kck || gp.buttons[1]?.pressed; spc = spc || gp.buttons[3]?.pressed; up = up || gp.buttons[0]?.pressed; blk = blk || gp.buttons[4]?.pressed || gp.buttons[5]?.pressed;
    // Start is read in padTick(), which runs every frame, so it can resume as well as pause
    padLegend(gp, ax, ay);
  }
  if (pad.x || pad.y) { x = Math.abs(pad.x) > .35 ? Math.sign(pad.x) : 0; if (pad.y < -.6) up = true; if (pad.y > .6) blk = true; }
  const r = { x, blk, pun: (pun && !prev.pun) || latch.pun, kck: (kck && !prev.kck) || latch.kck, spc: (spc && !prev.spc) || latch.spc, jmp: (up && !prev.up) || latch.jmp, tap: x !== 0 && x !== prev.x };
  latch.pun = latch.kck = latch.spc = latch.jmp = false; prev.pun = pun; prev.kck = kck; prev.spc = spc; prev.up = up; prev.x = x;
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
let shake = 0, hitStop = 0, slowT = 0, callout = null, fx = [], decals = [];
const CAM = { z: 1.1, vx: AW / 2, vy: 200, kick: 0, kx: 0, ky: 0, focus: null };
const GRAV = 1150;

// ---------------------------------------------------------------- fighters
let R = [], round = 1, wins = [0, 0], clock = 99, phase = 'intro', phaseT = 0, pick = 'anvil', crusher, scars = [[], []];
function newRobot(id, side, ai) {
  const D = ROBOTS[id];
  return { id, D, spr: id, name: D.name, side, ai, x: AW / 2 + side * 150, z: 0, vx: 0, vz: 0, face: -side, hp: D.hp, max: D.hp, pow: 0, k: D.k,
    st: 'intro', clip: 'intro', t: 0, spd: 1, mv: null, hits: 0, combo: 0, comboT: 0, stun: 0, inv: 0, block: false, blockT: 0, think: rnd(0.4, 0.9),
    lieT: 0, smoke: 0, juggle: 0, wounds: [], buf: null, bufT: 0, landT: 0, lastF: -1, tapT: 9, tapX: 0, dash: 0, dead: 0 };
}
function clipOf(e) { return SPR[e.spr].clips[e.clip]; }
function hasClip(e, c) { return !!SPR[e.spr].clips[c]; }
function play(e, clip, spd = 1) { if (e.clip !== clip) { e.t = 0; e.lastF = -1; } e.clip = clip; e.spd = spd; }
function restart(e, clip, spd = 1) { e.clip = clip; e.t = 0; e.spd = spd; e.lastF = -1; }
function frameIdx(e) { const c = clipOf(e), n = c.f.length, i = Math.floor(e.t * c.fps); return c.loop ? ((i % n) + n) % n : Math.min(n - 1, i); }
function clipDone(e) { const c = clipOf(e); return e.t * c.fps >= c.f.length; }
function foeOf(e) { return R[0] === e ? R[1] : R[0]; }
function resetRound() {
  const a = R[0], b = R[1];
  R = [newRobot(a ? a.id : pick, -1, a ? a.ai : SHOWCASE || state !== 'play'), newRobot(b ? b.id : (pick === 'anvil' ? 'hornet' : 'anvil'), 1, true)];
  // both robots power up and show off before the bell
  R.forEach((e, i) => { e.wounds = scars[i]; });
  for (const e of R) { const c = SPR[e.spr].clips.intro; e.spd = Math.min(1.5, c.dur / 2.4); e.t = Math.max(0, c.dur - 2.4 * e.spd); }
  fx = []; slowT = 0; callout = null; clock = 99; phase = 'intro'; phaseT = 2.6; hitStop = 0;
  Object.assign(CAM, { z: 1.12, vx: AW / 2, vy: 200, kick: 0, focus: null });
  crusher = { t: rnd(9, 13), st: 'up', y: CRUSH.rest, warn: 0 };
  callout = { text: 'Round ' + round, sub: '', t: 1.6, big: 1 };
  sfx('power', 0.7); sfx('servo', 0.5, 0.8); sfx('hiss', 0.4);
}
function newMatch(playerBot) {
  if (playerBot) pick = playerBot;
  round = 1; wins = [0, 0]; decals = []; R = []; scars = [[], []];
  if (window.KR3D.repair) { window.KR3D.repair('r-1'); window.KR3D.repair('r1'); window.KR3D.clearDebris(); }
  resetRound();
}
function canHit(t) { return t.st !== 'down' && t.st !== 'getup' && t.st !== 'ko' && t.inv <= 0; }
function moveName(e, slot) { return e.D.moves[slot]; }

// ---------------------------------------------------------------- effects
function sparks(x, y, dir, n, col) {
  for (let i = 0; i < n; i++) { const a = rnd(-1.2, 1.2) + (dir > 0 ? 0 : Math.PI); const v = rnd(180, 620); fx.push({ type: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rnd(60, 220), t: 0, life: rnd(0.18, 0.5), col }); }
  if (fx.length > 500) fx.splice(0, fx.length - 500);
}
// soft clouds: dust kicked up by feet, steam from vents, smoke from wrecked machinery
function puff(kind, x, y, s, vx = 0, vy = -20, life = 0.9, a = 0.6) { fx.push({ type: 'puff', kind, x, y, s, vx, vy, t: 0, life, a, rot: rnd(0, 6) }); }
function dustRing(x, n, s) { for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1; puff('dust', x + d * rnd(10, 50), FEET - rnd(0, 10), s * rnd(0.5, 0.8), d * rnd(60, 220), -rnd(8, 30), rnd(0.6, 1.0), 0.42); } }
function chunks(x, n, dir) { for (let i = 0; i < n; i++) fx.push({ type: 'scrap', x: x + rnd(-30, 30), y: FEET - 4, vx: (dir || (Math.random() < .5 ? -1 : 1)) * rnd(40, 260), vy: -rnd(200, 520), r: rnd(0, 6), vr: rnd(-12, 12), s: rnd(2, 6), t: 0, life: 1.6, stone: 1 }); }
function arcs(e, n) { for (let i = 0; i < n; i++) fx.push({ type: 'arc', x: e.x + rnd(-30, 30) * e.k, y: FEET - e.z - rnd(40, 170) * e.k, t: 0, life: rnd(0.08, 0.16), len: rnd(16, 40), seed: Math.random() * 99 }); }
// thrusters: Hornet's back and heel jets fire a burst of steam and blue-white sparks
function jets(e, n = 1) {
  for (let i = 0; i < n; i++) {
    const bx = e.x - e.face * 22 * e.k, by = FEET - e.z - rnd(60, 120) * e.k;
    if (Math.random() < 0.5) puff('steam', bx, by, rnd(0.1, 0.18) * e.k, -e.face * rnd(80, 220), rnd(30, 110), rnd(0.25, 0.4), 0.3);
    fx.push({ type: 'spark', x: bx, y: by, vx: -e.face * rnd(200, 500), vy: rnd(60, 260), t: 0, life: rnd(0.1, 0.25), col: '#9fe4ff' });
  }
}
// oil: robots bleed black, a burst from the hit and a slick on the floor
function oil(t, dir) {
  fx.push({ type: 'oil', x: t.x + rnd(-6, 6), y: FEET - 125 * t.k, t: 0, s: rnd(0.6, 0.9) * t.k, face: dir });
  decals.push({ x: t.x + dir * rnd(20, 60), y: FEET + rnd(-3, 6), s: rnd(0.6, 1.0), a: 0.9, rot: rnd(0, 6) });
  if (decals.length > 30) decals.shift();
}
function shakeBy(n) { shake = Math.max(shake, n); }


// ---------------------------------------------------------------- damage
// As a robot takes a beating its armour comes apart: a plate tears off at each stage, and every wound keeps sparking.
// The damage lasts the whole match. The match-winning knockout rips off a head or an arm.
const STAGES = [0.72, 0.48, 0.25];
const PLATES = [['shoulderL', 'shoulderR'], ['chest', 'thighL', 'thighR'], ['forearmL', 'forearmR', 'back']];
function tearOff(t, part, dir, power = 1) {
  const at = window.KR3D.tear('r' + t.side, part, dir, power); if (!at) return null;
  t.wounds.push(part);
  sparks(at.x, at.y, dir, 30, '#ffd27a'); sparks(at.x, at.y, -dir, 10, '#bfe6ff'); fx.push({ type: 'arc', x: at.x, y: at.y, t: 0, life: 0.2, len: 36, seed: Math.random() * 99 });
  oil(t, dir); puff('smoke', at.x, at.y, 0.35, dir * 40, -50, 1, 0.5);
  sfx('heavy', 0.8, 0.9); sfx('clang', 0.8, 0.8); sfx('spark', 0.6); shakeBy(6); hitStop = Math.max(hitStop, 0.1);
  return at;
}
function wear(t, dir) {
  const f = t.hp / t.max;
  while (t.wounds.length < STAGES.length && f < STAGES[t.wounds.length]) {
    const opts = PLATES[t.wounds.length].filter(p => !t.wounds.includes(p)), part = opts[Math.floor(Math.random() * opts.length)];
    if (!tearOff(t, part, dir)) t.wounds.push(part);
  }
}
// wounds spit sparks, leak oil and, once a robot is badly hurt, trail smoke
function woundFx(e, dt) {
  if (!e.wounds.length || !window.KR3D.joint) return;
  if (Math.random() < dt * (1.2 + e.wounds.length)) {
    const w = e.wounds[Math.floor(Math.random() * e.wounds.length)], at = window.KR3D.joint('r' + e.side, w); if (!at) return;
    if (Math.random() < 0.6) sparks(at.x, at.y, Math.random() < .5 ? 1 : -1, 5, Math.random() < .3 ? '#bfe6ff' : '#ffc36a');
    else fx.push({ type: 'arc', x: at.x, y: at.y, t: 0, life: 0.1, len: 18, seed: Math.random() * 99 });
    if (e.wounds.length >= 2 && Math.random() < 0.5) puff('smoke', at.x, at.y, 0.18 * e.k, rnd(-20, 20), -rnd(30, 60), rnd(0.8, 1.3), 0.4);
    if (Math.random() < 0.08) sfx('spark', 0.15, rnd(1, 1.4));
  }
}
// the finishing blow decides what comes off and what the finisher is called
const FINISH = { upper: ['head', 'Decapitated'], jetkick: ['head', 'Decapitated'], air: ['head', 'Decapitated'], dive: ['head', 'Skewered'], hammer: ['head', 'Flattened'], drop: ['head', 'Pancaked'],
  sweep: ['arm', 'Disarmed'], kick: ['arm', 'Disarmed'], charge: ['arm', 'Bulldozed'], slash: ['arm', 'Dismembered'], stinger: ['arm', 'Shredded'], jab: ['arm', 'Scrapped'], cross: ['arm', 'Scrapped'] };

// ---------------------------------------------------------------- combat
function impOf(e, mv) { const c = SPR[e.spr].clips[mv.clip], own = e.D && e.D.imp && e.D.imp[e.mv]; const f = own != null ? own : mv.imp; return f != null ? Math.min(f, c.f.length - 1) : c.impact; }
// every blow reaches at least to the rival's chest at the stand-off distance (CLOSE), so nobody has to stand inside the other to land one
function reachOf(a, name) { const mv = MOVES[name], c = SPR[a.spr].clips[mv.clip]; return Math.max(REACH, mv.range || c.reach) * a.k; }
function strike(a) {
  const mv = MOVES[a.mv], t = foeOf(a);
  if (!canHit(t) && !(t.st === 'launch' && t.z > 0 && t.juggle < 2)) return false;
  const dx = (t.x - a.x) * a.face;
  if (dx < -20 || dx > reachOf(a, a.mv) + 24 || Math.abs(t.z - a.z) > 90) return false;
  hit(t, a, mv); return true;
}
function hitSounds(mv, a, big) {
  const p = a.D ? a.D.pitch || 1 : 1;
  mv.snd.forEach((s, i) => sfx(s, i ? 0.7 : 1, (s === 'sub' ? 1 : p)));
  if (big) sfx('spark', 0.35);
}
function hit(t, a, mv) {
  const vsYou = a.ai && t.ai === false, dmg = mv.dmg * (a.D ? a.D.dmg : 1) * (vsYou ? 0.82 : 1), dir = Math.sign(t.x - a.x) || a.face, big = mv.dmg >= 12;
  const hy = FEET - t.z - 120 * t.k;
  // blocking (facing the attacker, on the ground): chip damage, a shove back, a screech of metal on metal
  if (t.block && t.z <= 0 && t.face === -dir && !mv.quake) {
    t.hp -= dmg * (mv.spc ? 0.3 : 0.15); t.vx = dir * mv.kb * 0.7; t.blockT = 0.3; restart(t, 'blockhit', 1.6); a.pow = Math.min(100, a.pow + 3);
    sparks(t.x - dir * 30 * t.k, hy, -dir, big ? 18 : 10, '#bfe6ff'); sfx('clang', 0.8, t.D.pitch); sfx('grind', big ? 0.6 : 0.35, t.D.pitch);
    hitStop = Math.max(hitStop, big ? 0.08 : 0.05); if (big) shakeBy(3);
    if (t.hp <= 0) t.hp = 1;
    return;
  }
  if (vsYou && a.think != null) a.think = Math.max(a.think, rnd(0.45, 0.75));   // the CPU gives you a turn after it lands one
  t.hp -= dmg; t.face = -dir; a.pow = Math.min(100, a.pow + dmg * 0.9); t.pow = Math.min(100, t.pow + dmg * 0.6);
  sparks(t.x - dir * 20 * t.k, hy, dir, big ? 28 : 14, '#ffb45a');
  if (big) { oil(t, dir); puff('smoke', t.x, hy, 0.4 * t.k, dir * 40, -30, 0.8, 0.4); }
  hitSounds(mv, a, big);
  hitStop = Math.max(hitStop, mv.stop); if (mv.shake) shakeBy(mv.shake); t.jolt = mv.stop; t.joltA = big ? 5 : 3;
  CAM.kick = Math.max(CAM.kick, big ? 0.06 : 0.025); CAM.kx = t.x; CAM.ky = hy;
  if (t.hp <= 0) { t.hp = 0; return ko(t, a, dir); }
  wear(t, dir);
  if (t.st === 'atk' && MOVES[t.mv].armor) return;           // specials power through
  if (t.st === 'atk' && t.D.heavy && MOVES[t.mv].heavyMv && mv.dmg < 10 && !mv.spc) { sparks(t.x, hy, -dir, 8, '#bfe6ff'); return; }   // Anvil's big swings shrug off light blows
  if (mv.react === 'down') { launch(t, dir, mv.kb, 120); sfx('rumble', 0.5); return; }
  if (mv.react === 'launch' || (t.st === 'launch' && t.z > 0)) launch(t, dir, mv.kb);
  else if (t.D.heavy && mv.dmg < 8) { t.vx = dir * mv.kb * 0.4; }
  else { t.st = 'hurt'; restart(t, Math.random() < .5 ? 'hurt' : 'hurt2', 1.5); t.vx = dir * mv.kb * (t.D.heavy ? 0.6 : 1); t.stun = t.D.heavy ? 0.32 : 0.42; t.mv = null; }
}
function launch(t, dir, kb, vz) {
  t.st = 'launch'; restart(t, 'launched', 1.05); t.vx = dir * Math.max(kb, 140) * (t.D.heavy ? 0.75 : 1); t.vz = vz != null ? vz : t.z > 0 ? 240 : 380; t.z = Math.max(t.z, 1); t.mv = null;
  t.juggle = (t.juggle || 0) + 1;
}
// a knockout: the robot's machinery fails, it crashes down and powers off. The last round ends in a finisher.
function ko(t, a, dir) {
  launch(t, dir, 300); t.dying = true; t.smoke = 6; phase = 'ko'; phaseT = 3.4;
  const other = foeOf(t), last = wins[R.indexOf(other)] + 1 >= 2;
  slowT = last ? 0.9 : 0.5; hitStop = Math.max(hitStop, 0.22); shakeBy(11); CAM.focus = { e: t, t: last ? 1.7 : 1 };
  sfx('ko', 1); sfx('powerdown', 0.6, t.D.pitch); sparks(t.x, FEET - 130 * t.k, dir, 50, '#ffd27a'); oil(t, dir); oil(t, -dir); arcs(t, 6);
  if (last) {
    sfx('wreck', 0.9); t.smoke = 9;
    for (let i = 0; i < 16; i++) fx.push({ type: 'scrap', x: t.x, y: FEET - rnd(60, 180) * t.k, vx: dir * rnd(60, 420) + rnd(-80, 80), vy: -rnd(160, 520), r: rnd(0, 6), vr: rnd(-12, 12), s: rnd(3, 9), t: 0, life: 2.5 });
    for (let i = 0; i < 6; i++) puff('smoke', t.x + rnd(-30, 30), FEET - rnd(60, 160) * t.k, rnd(0.6, 1.1), rnd(-40, 40), -rnd(30, 80), rnd(1.2, 2), 0.6);
  }
  let name = last ? 'Scrapped' : 'Knockdown';
  if (a.crusher) { name = 'Crushed'; if (last) { tearOff(t, 'head', dir, 0.7); tearOff(t, 'armL', -1, 0.8); tearOff(t, 'armR', 1, 0.8); } }
  else if (last && a.mv && FINISH[a.mv]) {
    const [what, called] = FINISH[a.mv]; name = called;
    if (what === 'head') tearOff(t, 'head', dir, 1.3); else tearOff(t, Math.random() < .5 ? 'armL' : 'armR', dir, 1.2);
    if (a.mv === 'stinger') tearOff(t, 'chest', dir);
  } else if (t.wounds.length < STAGES.length) { const opts = PLATES[t.wounds.length].filter(p => !t.wounds.includes(p)); tearOff(t, opts[0], dir); }
  callout = { text: name, sub: other.name + ' takes the round', t: 2.2, big: 1 };
}
function startMove(e, name) {
  const mv = MOVES[name]; e.st = 'atk'; e.mv = name; e.atkN = (e.atkN || 0) + 1; restart(e, mv.clip, mv.spd * e.D.rate); if (mv.from) e.t = mv.from / 15;
  e.done = 0; e.hits = 0; e.lastHitI = -9; e.swung = 0; e.buf = null; e.runT = mv.dur || 0;
  const p = e.D.pitch;
  sfx(mv.heavyMv ? 'servo' : 'whir', mv.heavyMv ? 0.45 : 0.4, p * rnd(0.9, 1.1));
  if (mv.lunge) e.vx = e.face * mv.lunge;
  if (mv.hop) { e.z = 1; e.vz = mv.hop; }
  if (mv.spc) { sfx('hiss', 0.55, p); sfx('power', 0.4, 1.3); for (let i = 0; i < 3; i++) puff('steam', e.x - e.face * rnd(10, 30) * e.k, FEET - rnd(110, 150) * e.k, rnd(0.18, 0.28), -e.face * rnd(40, 120), -rnd(40, 90), 0.6, 0.45); }
  if (mv.jets) { sfx('jet', 0.6); jets(e, 6); }
  if (name === 'charge') sfx('stomp', 0.8, 0.8);
}
function physicsAir(e, dt) {
  e.z += e.vz * dt; e.vz -= GRAV * dt; e.x += e.vx * dt;
  if (e.z <= 0) {
    e.z = 0;
    if (e.st === 'launch') {
      if (Math.abs(e.vz) > 280 && !e.bounced) { e.vz = 150; e.z = 1; e.bounced = true; e.vx *= 0.5; sfx('fall', 0.9); sfx('stomp', 0.7, 0.7); shakeBy(e.D.heavy ? 8 : 6); dustRing(e.x, 6, 0.6); return; }
      e.st = 'down'; e.lieT = e.dying ? 99 : 0.45; e.vx = 0; e.bounced = false; e.juggle = 0;
      sfx('fall', 1); sfx('rumble', 0.7); sfx('stomp', 0.8, 0.6); shakeBy(e.D.heavy ? 10 : 7);
      sparks(e.x, FEET - 6, 1, 8, '#ffb45a'); sparks(e.x, FEET - 6, -1, 8, '#ffb45a'); dustRing(e.x, 10, 0.8); chunks(e.x, 4);
    }
  }
}
function walls(e) {
  const L = 40, Rr = AW - 40;
  if (e.x < L || e.x > Rr) {
    // slammed into the pit wall: bounce off it, the steel rings
    if ((e.st === 'launch' || e.st === 'hurt') && Math.abs(e.vx) > 120) {
      e.vx = -e.vx * 0.45; if (e.st === 'launch') e.vz = Math.max(e.vz, 140);
      sfx('crush', 0.7, 1.2); sfx('clang', 0.6, 0.7); shakeBy(7); sparks(e.x, FEET - 100, Math.sign(-e.vx), 18, '#ffb45a'); puff('dust', e.x, FEET - 120, 0.7, -Math.sign(e.vx) * -30, 10, 1, 0.5);
    }
    e.x = clamp(e.x, L, Rr);
  }
}
// robots never stand inside each other: at the closest they stand chest to chest, fists reaching the other's armour
const CLOSE = 100, REACH = 94;
function separate() {
  const [a, b] = R; if (a.z > 40 || b.z > 40) return;
  // an inside blow (the uppercut) is thrown from closer in
  const ins = Math.min(...R.map(e => e.st === 'atk' && MOVES[e.mv].inside || 1));
  const min = CLOSE * ins * (a.k + b.k) / 2, d = b.x - a.x;
  if (Math.abs(d) < min) { const p = (min - Math.abs(d)) / 2, s = Math.sign(d) || 1; a.x -= s * p; b.x += s * p; }
}
// footfalls: a giant's step thuds, shakes the pit (Anvil more) and kicks up dust
function footfall(e, loud = 1) {
  const h = e.D.heavy;
  sfx('step', (h ? 0.8 : 0.5) * loud, h ? 0.8 : 1.1); if (h) sfx('stomp', 0.45 * loud, rnd(0.75, 0.9));
  shakeBy(h ? 2.2 * loud : 0.7 * loud);
  puff('dust', e.x + e.face * rnd(-10, 20) * e.k, FEET - 2, (h ? 0.38 : 0.26) * e.k, rnd(-30, 30), -rnd(8, 25), 0.8, 0.45);
}
function stepEvents(e) {
  const c = clipOf(e); if (!c.steps || !c.steps.length) return;
  const i = frameIdx(e);
  if (i !== e.lastF) { if (e.lastF >= 0 && c.steps.includes(i)) footfall(e); e.lastF = i; }
}
// the quake from Anvil's landing: everything on the floor nearby gets thrown
function quake(a, mv) {
  const x = a.x + a.face * 50 * a.k;
  dustRing(x, 16, 1.1); chunks(x, 12); shakeBy(14); sparks(x, FEET - 4, 1, 14, '#ffb45a'); sparks(x, FEET - 4, -1, 14, '#ffb45a');
  CAM.kick = Math.max(CAM.kick, 0.07); CAM.kx = x; CAM.ky = FEET - 60;
  hitSounds(mv, a, true); hitStop = Math.max(hitStop, 0.1);
  const t = foeOf(a);
  if (Math.abs(t.x - x) < mv.quake * a.k && t.z < 40 && canHit(t)) hit(t, a, mv);
}

// ---------------------------------------------------------------- one robot
function robotUpdate(e, dt, inp) {
  if (e.inv > 0) e.inv -= dt; if (e.blockT > 0) e.blockT -= dt; e.comboT -= dt; e.tapT += dt;
  if (e.bufT > 0) { e.bufT -= dt; if (e.bufT <= 0) e.buf = null; }
  if (inp.pun) { e.buf = 'pun'; e.bufT = 0.5; } if (inp.kck) { e.buf = 'kck'; e.bufT = 0.5; }
  if (e.smoke > 0) { e.smoke -= dt; if (Math.random() < dt * 9) puff('smoke', e.x + rnd(-20, 20) * e.k, FEET - e.z - rnd(40, 120) * e.k, rnd(0.3, 0.6) * e.k, rnd(-15, 15), -rnd(40, 90), rnd(1, 1.6), 0.5); if (Math.random() < dt * 4) arcs(e, 1); }
  woundFx(e, dt);
  const o = foeOf(e);
  if (e.st === 'intro') { e.t += dt * e.spd; if (clipDone(e)) play(e, 'idle', 0.8); if (phase !== 'intro') { e.st = 'idle'; play(e, 'idle'); } return; }
  if (e.st === 'win') { e.t += dt * e.spd; if (clipDone(e)) { e.st = 'ko'; play(e, 'idle', 0.8); } return; }
  // knocked down: back up quicker, and quicker still if you hammer Punch or Kick
  if (e.st === 'down') { e.lieT -= dt; if (!e.ai && (inp.pun || inp.kck) && !e.dying) { e.lieT -= 0.12; e.buf = null; } if (e.lieT <= 0) { e.st = 'getup'; restart(e, 'getup', 2.1); sfx('servo', 0.5, e.D.pitch * 0.8); sfx('hiss', 0.35); } return; }
  if (e.st === 'getup') { e.t += dt * e.spd; if (clipDone(e)) { e.st = 'idle'; e.inv = 0.5; footfall(e); } return; }
  if (e.st === 'launch') { e.t += dt * e.spd; physicsAir(e, dt); walls(e); return; }
  if (e.st === 'hurt') { e.t += dt * e.spd; e.stun -= dt; e.x += e.vx * dt; e.vx *= 0.86; walls(e); skid(e, dt); if (e.stun <= 0) e.st = 'idle'; return; }
  if (e.st === 'ko' || phase === 'ko' || phase === 'over') { play(e, 'idle', 0.8); e.t += dt * e.spd; e.x += e.vx * dt; e.vx *= 0.9; return; }
  if (e.st === 'land') { e.landT -= dt; e.vx *= 0.7; e.x += e.vx * dt; skid(e, dt); play(e, 'idle', 0.8); e.t += dt; if (e.landT <= 0) e.st = 'idle'; return; }
  if (e.st === 'atk') return attackUpdate(e, dt, inp);
  if (e.st === 'jump') {
    physicsAir(e, dt); walls(e);
    const c = SPR[e.spr].clips.jump; e.clip = 'jump'; e.t = Math.min(c.dur * 0.6, e.t + dt * 0.9);
    if (e.D.jets && e.vz > 100 && Math.random() < 0.5) jets(e);
    if ((inp.pun || inp.kck) && e.z > 20) { startMove(e, 'air'); e.vx = e.face * 140; e.t = Math.max(0, (SPR[e.spr].clips.air.impact - 3) / SPR[e.spr].clips.air.fps); }
    if (e.z <= 0) landed(e);
    return;
  }
  // on the ground and free
  e.face = Math.sign(o.x - e.x) || e.face;
  e.block = !!inp.blk && e.z <= 0;
  if (e.block) {
    if (e.blockT <= 0) { if (e.clip !== 'block') { sfx('whir', 0.3, e.D.pitch * 0.8); } play(e, 'block', 1); } e.t += dt * e.spd;
    e.vx *= 0.82; e.x += e.vx * dt; walls(e); skid(e, dt); return;
  }
  const fwd = inp.x === e.face;
  // double tap: Hornet fires its jets for a quick dash, Anvil lunges a heavy step
  if (inp.x && inp.tap) { if (e.tapT < 0.28 && e.tapX === inp.x) { dash(e, inp.x); e.tapT = 9; return; } e.tapT = 0; e.tapX = inp.x; }
  if (inp.spc && e.pow >= 50) { e.pow -= 50; startMove(e, moveName(e, fwd ? 's2' : 's1')); return; }
  if (inp.jmp) { jump(e, inp.x); return; }
  if (e.buf === 'kck') { e.buf = null; startMove(e, fwd ? moveName(e, 'fk') : 'kick'); return; }
  if (e.buf === 'pun') { e.buf = null; punch(e, fwd); return; }
  walk(e, dt, inp.x);
}
function punch(e, fwd) {
  if (fwd && !(e.comboT > 0)) { startMove(e, 'upper'); return; }
  e.combo = e.comboT > 0 ? e.combo + 1 : 0;
  startMove(e, e.combo >= 2 ? moveName(e, 'p3') : PUNCHES[e.combo]);
  if (e.combo >= 2) e.combo = -1;
}
// knocked back on its feet, a giant's feet drag across the floor: dust kicks up and the metal grinds
function skid(e, dt) {
  const v = Math.abs(e.vx);
  if (v < 45 || e.z > 0) { e.skidding = 0; return; }
  if (!e.skidding) { e.skidding = 1; if (v > 90) sfx('grind', Math.min(0.5, v / 500), e.D.pitch * 0.9); }
  if (Math.random() < dt * (6 + v / 25)) { const back = Math.sign(e.vx); puff('dust', e.x + back * rnd(10, 26) * e.k, FEET - 2, rnd(0.18, 0.3) * e.k, back * rnd(30, 70), -rnd(10, 30), rnd(0.5, 0.8), 0.35); }
  if (v > 160 && Math.random() < dt * 20) sparks(e.x + Math.sign(e.vx) * 18 * e.k, FEET - 4, Math.sign(e.vx), 2, '#ffc36a');
}
// ground speed of a walk clip at normal rate, in game units per second
function gaitOf(e, clip) { const k = e.spr + clip; if (gaitOf[k] == null) gaitOf[k] = window.KR3D.gait ? window.KR3D.gait(e.spr, clip) * 81 * e.k : 0; return gaitOf[k]; }
// walking has weight: a giant takes a moment to get going and to stop
function walk(e, dt, x) {
  const back = x && x !== e.face, top = e.D.sp * (back ? 0.75 : 1);
  e.vx += (x * top - e.vx) * Math.min(1, dt * (x ? e.D.acc : e.D.acc * 1.4));
  if (e.dash > 0) e.dash -= dt; else if (Math.abs(e.vx) > top * 1.05) e.vx *= 0.9;
  e.x += e.vx * dt; walls(e);
  const v = Math.abs(e.vx);
  if (v > 12) {
    // play the walk at the rate that keeps the planted foot still on the floor
    const movingBack = Math.sign(e.vx) !== e.face, clip = movingBack && hasClip(e, 'walkb') ? 'walkb' : 'walk', g = gaitOf(e, clip);
    const s = g ? clamp(v / g, 0.3, 2) : clamp(v / e.D.sp, 0.35, 1.4);
    play(e, clip, movingBack && clip === 'walk' ? -s : s); e.t += dt * s;
    stepEvents(e);
  } else { play(e, 'idle', 1); e.t += dt * (e.D.heavy ? 0.85 : 1); }
}
function dash(e, x) {
  if (e.D.jets) { e.vx = x * 430; e.z = 1; e.vz = 120; e.st = 'jump'; restart(e, 'jump', 1); e.t = SPR[e.spr].clips.jump.dur * 0.3; sfx('jet', 0.6); jets(e, 8); }
  else { e.vx = x * 230; e.dash = 0.35; sfx('stomp', 0.7, 0.8); sfx('hiss', 0.4, 0.8); footfall(e, 1.3); }
}
function jump(e, x) {
  e.st = 'jump'; e.vz = e.D.jumpV; e.z = 1; e.vx = x * e.D.jumpX; restart(e, 'jump', 1); e.t = SPR[e.spr].clips.jump.dur * 0.25;
  sfx('hiss', 0.5, e.D.pitch); sfx('stomp', 0.5, 0.9); dustRing(e.x, 6, 0.6);
  if (e.D.jets) { sfx('jet', 0.55); jets(e, 8); }
}
function landed(e) {
  e.st = 'land'; e.landT = e.D.heavy ? 0.22 : 0.12; e.vx *= 0.4;
  sfx('step', 0.9, e.D.heavy ? 0.75 : 1); sfx('stomp', e.D.heavy ? 0.9 : 0.5, e.D.heavy ? 0.7 : 1); if (e.D.heavy) sfx('rumble', 0.45);
  shakeBy(e.D.heavy ? 8 : 3); dustRing(e.x, e.D.heavy ? 10 : 6, e.D.heavy ? 0.9 : 0.6);
}
function attackUpdate(e, dt, inp) {
  const mv = MOVES[e.mv], c = clipOf(e), n = c.f.length, imp = impOf(e, mv);
  let i = frameIdx(e);
  // weight: a slow wind-up, a fast swing through the blow, then the follow-through
  const warp = mv.win || mv.dur ? 1 : i < imp - 3 ? (mv.heavyMv ? 0.82 : 1) : i <= imp + 1 ? 1.35 : 0.95;
  e.t += dt * e.spd * warp; i = frameIdx(e);
  if (mv.go) { if (i >= mv.go[0] && i <= mv.go[1]) e.vx = e.face * mv.go[2]; else e.vx *= 0.85; e.x += e.vx * dt; }
  else if (mv.dur) { e.runT -= dt; e.vx = e.face * mv.run; e.x += e.vx * dt; stepEvents(e); if (Math.random() < 0.3) puff('dust', e.x - e.face * 20, FEET - 2, 0.35, -e.face * 60, -20, 0.7, 0.4); }
  else { if (e.z <= 0) e.x += e.vx * dt; e.vx *= mv.lunge > 200 ? 0.95 : 0.88; }
  // step in: during the wind-up, a robot whose rival is in range closes to chest-to-chest, so the blow lands fist on armour
  if (!mv.go && !mv.dur && !mv.win && e.z <= 0 && i < imp) {
    const t = foeOf(e), gap = (t.x - e.x) * e.face, close = CLOSE * (mv.inside || 1) * (e.k + t.k) / 2;
    if (t.z < 40 && gap > close && gap < reachOf(e, e.mv) + 40) {
      const left = Math.max(1 / 60, (imp - e.t * c.fps) / (c.fps * e.spd));
      e.x += e.face * Math.min(420, (gap - close) / left) * dt;
    }
  }
  walls(e);
  if (mv.jets && Math.random() < 0.35) jets(e);
  if (e.z > 0) { physicsAir(e, dt); if (e.z <= 0) { landed(e); return; } }
  // the swing: a heavy rush of air just before the blow lands
  if (!e.swung && !mv.win && !mv.dur && i >= imp - 2) { e.swung = 1; sfx(mv.heavyMv ? 'whoosh' : 'swing', mv.heavyMv ? 0.6 : 0.45, e.D.pitch * (mv.heavyMv ? 0.9 : 1)); }
  if (mv.dur) {
    if (!e.hits && strike(e)) { e.hits = 1; const t = foeOf(e); t.vx *= 1.2; }
    if (e.runT <= 0 || e.hits || e.x <= 41 || e.x >= AW - 41) { e.st = 'idle'; e.vx *= 0.3; footfall(e, 1.5); if (e.x <= 41 || e.x >= AW - 41) { sfx('crush', 0.6); shakeBy(6); } }
    return;
  }
  if (mv.quake) { if (i >= imp && !e.done) { e.done = 1; quake(e, mv); } }
  else {
    const live = mv.win ? i >= Math.floor(n * mv.win[0]) && i <= Math.ceil(n * mv.win[1]) : i >= imp - 1 && i <= imp + 1;
    if (live && e.hits < (mv.multi || 1) && i - e.lastHitI >= 3) { if (strike(e)) { e.hits++; e.lastHitI = i; } }
    if (mv.dust && i >= imp && !e.done) { e.done = 1; dustRing(e.x + e.face * 50 * e.k, 6, 0.7); shakeBy(4); sfx('stomp', 0.6, 0.8); }
  }
  // a combo can cancel the follow-through once the blow has landed
  if (e.buf && i >= imp + 2 && !mv.spc && e.z <= 0) { const fwd = inp.x === e.face, b = e.buf; e.buf = null; e.comboT = 0.4; if (b === 'pun') punch(e, fwd); else startMove(e, fwd ? moveName(e, 'fk') : 'kick'); return; }
  if (i >= imp + (mv.cut || 4) || clipDone(e)) { e.st = e.z > 0 ? 'jump' : 'idle'; e.comboT = 0.45; }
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
      c.y = CRUSH.drop; c.st = 'hold'; c.t = 0.7; shake = Math.max(shake, 12); hitStop = Math.max(hitStop, 0.08); sfx('crush', 1); sfx('smash', 0.8); sfx('rumble', 0.6); dustRing((CRUSH.x0 + CRUSH.x1) / 2, 14, 1); chunks((CRUSH.x0 + CRUSH.x1) / 2, 6);
      sparks(CRUSH.x0 + 10, FEET - 4, -1, 16, '#ffb45a'); sparks(CRUSH.x1 - 10, FEET - 4, 1, 16, '#ffb45a');
      for (const e of R) if (e.x > CRUSH.x0 - 10 && e.x < CRUSH.x1 + 10 && e.st !== 'ko') {
        const dir = e.x < (CRUSH.x0 + CRUSH.x1) / 2 ? -1 : 1, mv = { dmg: 30, kb: 380, react: 'launch', snd: ['heavy', 'sub'], stop: 0.15, shake: 12, quake: 1 };
        e.inv = 0; e.block = false; hit(e, { x: e.x - dir * 10, face: dir, D: { dmg: 1, pitch: 1 }, name: 'The Crusher', crusher: 1, pow: 0 }, mv);
      }
    }
  } else if (c.st === 'hold') { c.t -= dt; if (c.t <= 0) { c.st = 'rise'; sfx('steam', 0.7); } }
  else if (c.st === 'rise') { c.y -= 110 * dt; if (c.y <= CRUSH.rest) { c.y = CRUSH.rest; c.st = 'up'; c.t = rnd(10, 15); c.warn = 0; } }
}

// ---------------------------------------------------------------- the computer's robot
function aiInput(e, dt) {
  const o = foeOf(e), r = { x: 0, blk: false, pun: false, kck: false, spc: false, jmp: false, tap: false };
  e.think -= dt;
  // in range once its blows reach, or once it's as close as the robots can stand (chest to chest)
  const dist = Math.abs(o.x - e.x), dir = Math.sign(o.x - e.x) || 1, reach = Math.max(reachOf(e, 'cross'), CLOSE * (e.k + o.k) / 2 + 12);
  // stay out of the crusher's way when it warns
  const underC = e.x > CRUSH.x0 - 30 && e.x < CRUSH.x1 + 30;
  if (crusher.st === 'warn' && underC) { r.x = 1; return r; }
  // decide once per incoming attack whether to block it
  if (o.st === 'atk' && o.atkN !== e.sawN) { e.sawN = o.atkN; if (dist < reachOf(o, o.mv) + 60 && !MOVES[o.mv].quake && Math.random() < (o.ai ? 0.35 : 0.22)) e.guard = 0.55; }
  if (e.guard > 0) { e.guard -= dt; r.blk = true; return r; }
  if (o.st === 'down' && dist < 70) { r.x = -dir; return r; }
  // from range: close in, or open with a special that crosses the pit
  if (dist > reach + 10) {
    r.x = dir;
    if (e.think <= 0) {
      e.think = rnd(0.4, 0.9);
      if (e.pow >= 50 && dist > 200 && dist < 420 && Math.random() < 0.35) { r.spc = true; return r; }   // charge or dive
      if (e.D.jets && dist > 160 && Math.random() < 0.15) { r.tap = true; e.tapT = 0.05; e.tapX = dir; }  // jet dash in
      else if (Math.random() < 0.04) r.jmp = true;
    }
    return r;
  }
  if (e.think <= 0) {
    e.think = rnd(0.3, 0.75) * (e.D.heavy ? 1.2 : 0.85) * (o.ai ? 1 : 1.25);   // against you it's a beat slower
    const p = Math.random();
    if (e.pow >= 50 && p < 0.3) { r.spc = true; if (Math.random() < 0.3) r.x = dir; }   // close in: the special (sometimes the forward one)
    else if (p < 0.55) r.pun = true;
    else if (p < 0.68) { r.pun = true; r.x = dir; }
    else if (p < 0.8) r.kck = true;
    else if (p < 0.88) { r.kck = true; r.x = dir; }
    else { r.x = -dir; e.think = 0.35; }
  }
  return r;
}

function fxUpdate(dt) {
  for (const e of R) if (e.jolt > 0) e.jolt -= dt;
  for (const p of fx) {
    p.t += dt;
    if (p.type === 'spark') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; if (p.y > FEET) { p.y = FEET; p.vy *= -0.3; p.vx *= 0.6; } }
    else if (p.type === 'scrap') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 1100 * dt; p.r += p.vr * dt; if (p.y > FEET - 2) { p.y = FEET - 2; p.vy *= -0.35; p.vx *= 0.6; p.vr *= 0.5; } }
    else if (p.type === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.98; }
  }
  fx = fx.filter(p => p.type === 'oil' ? p.t < 0.6 : p.t < p.life);
}
// ---------------------------------------------------------------- update
function update(dt) {
  if (callout) { callout.t -= dt; if (callout.t <= 0) callout = null; }
  // hit-stop freezes the two robots for a beat, but the sparks keep flying, the camera keeps shaking and the robot that
  // was hit shudders in place, so the freeze reads as an impact and not a stutter
  if (hitStop > 0) { hitStop -= dt; fxUpdate(dt); if (shake > 0) shake = Math.max(0, shake - dt * 30); cameraUpdate(dt); return; }
  if (slowT > 0) { slowT -= dt; dt *= 0.3; }
  phaseT -= dt;
  if (phase === 'intro' && phaseT <= 0) { phase = 'fight'; callout = { text: 'Fight', t: 0.9, big: 1 }; sfx('boom', 0.6, 1.3); sfx('sub', 0.6); }
  const live = phase === 'fight';
  const idle = { x: 0, blk: false };
  // the winner shows off over the wreck
  if (phase === 'ko' && phaseT < 2.4) for (const e of R) if (e.hp > 0 && !e.won && e.z <= 0 && !['launch', 'hurt', 'down', 'getup'].includes(e.st)) {
    e.won = 1; e.st = 'win'; const c = SPR[e.spr].clips.intro; restart(e, 'intro', 1.2); e.t = c.dur * 0.15; e.vx = 0; sfx('servo', 0.5, e.D.pitch); sfx('hiss', 0.4);
  }
  for (const e of R) robotUpdate(e, dt, !live ? idle : e.ai ? aiInput(e, dt) : readInput());
  if (live || phase === 'ko') separate();
  crusherUpdate(dt);
  fxUpdate(dt);
  if (live) {
    clock -= dt;
    if (clock <= 0) { clock = 0; const [a, b] = R; const wi = a.hp / a.max >= b.hp / b.max ? 0 : 1; const l = R[1 - wi], m = R[wi].mv; l.hp = 0; R[wi].mv = null; ko(l, R[wi], Math.sign(l.x - R[wi].x) || 1); R[wi].mv = m; callout.text = 'Time'; }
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
  if (W / CAM.z > AW) CAM.z = W / AW;
  const hw = W / (2 * CAM.z), hh = H / (2 * CAM.z);
  // the floor stays in shot: however hard the camera punches in, both robots keep their feet on screen
  CAM.vy = Math.max(CAM.vy, FEET + 14 - hh);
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
const NOPLANT = new Set(['launched', 'getup', 'jump', 'air', 'drop', 'dive']);
function toScreen(x, y) { return [CAM.z * (x - CAM.vx) + W / 2, CAM.z * (y - CAM.vy) + H / 2]; }
function drawRobot(e, ox, oy) {
  const c = clipOf(e), drop = dropOf(e, c);
  let t = clipTime(e, c);
  if (e.clip === 'walk' && e.spd < 0) t = c.dur - (e.t % c.dur);   // walking backwards
  const jx = e.jolt > 0 ? (Math.random() < .5 ? -1 : 1) * e.joltA * (e.jolt / 0.15 + 0.3) : 0;   // shudders while the hit freezes it
  const [sx, sy] = toScreen(e.x + ox + jx, FEET - e.z + drop * e.k + oy);
  const blend = ['hurt', 'hurt2', 'launched', 'blockhit'].includes(e.clip) ? 0.05 : e.st === 'atk' ? 0.08 : e.D.heavy ? 0.18 : 0.12;
  // feet stay on the floor whenever the robot stands (clips that leave the ground on purpose are left alone)
  const plant = e.z <= 0 && !NOPLANT.has(e.clip);
  F3.push({ key: 'r' + e.side, plant, turn: e.D.heavy ? 0.3 : 0.17, spr: e.spr, clip: e.clip, t, x: sx, y: sy, depth: e.side * 4, s: 81 * e.k * CAM.z, face: e.face, alpha: 1, bulk: 1, skin: null, blend,
    tint: e.dying ? [0.55, 0.55, 0.6] : e.blockT > 0 ? [0.75, 0.9, 1.3] : e.inv > 0 && e.st === 'atk' ? [1.3, 1.2, 1.0] : null });
}
function drawPuff(p) {
  const im = PUFF[p.kind]; if (!im) return;
  const u = p.t / p.life, sz = 100 * p.s * (1 + u * 1.1);
  cx.save(); cx.globalAlpha = p.a * (1 - u) * Math.min(1, p.t * 8); cx.translate(p.x, p.y); cx.rotate(p.rot + u);
  cx.drawImage(im, -sz / 2, -sz / 2, sz, sz); cx.restore();
}
// a crackle of electricity: a short jagged bolt that flickers out
function drawArc(p) {
  let r = p.seed; const rr = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 - 0.5; };
  cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 1 - p.t / p.life;
  for (const [w, col] of [[3, 'rgba(80,170,255,.5)'], [1.2, '#e8f6ff']]) {
    r = p.seed; cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath(); cx.moveTo(p.x, p.y);
    let x = p.x, y = p.y; for (let i = 0; i < 5; i++) { x += rr() * p.len * 0.8; y += rr() * p.len * 0.8; cx.lineTo(x, y); } cx.stroke();
  }
  cx.restore();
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
  // contact shade: a soft dark pool right under the feet (the floodlights cast the real shadow in 3D); it fades as the robot leaves the floor
  for (const e of R) {
    const fx0 = window.KR3D.feetX ? window.KR3D.feetX('r' + e.side) : null, sx = fx0 == null ? e.x : fx0;
    const up = clamp(e.z / 200, 0, 1), r = 46 * e.k * (1 - up * 0.4), a = 0.5 * (1 - up * 0.75);
    cx.save(); cx.translate(sx, FEET + 1); cx.scale(1, 0.16);
    const g = cx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.6, `rgba(0,0,0,${a * 0.55})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, r, 0, Math.PI * 2); cx.fill(); cx.restore();
  }
  for (const p of fx) if (p.type === 'puff' && p.kind === 'dust') drawPuff(p);
  F3 = []; for (const e of R) drawRobot(e, ox, oy);
  window.KR3D.setCam({ z: CAM.z, vx: CAM.vx, vy: CAM.vy, floor: FEET, aw: AW }); window.KR3D.frame(F3, drawDt);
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
      if (p.stone) { cx.fillStyle = '#6b6157'; cx.fillRect(-p.s, -p.s * 0.6, p.s * 2, p.s * 1.2); cx.fillStyle = '#8d8378'; cx.fillRect(-p.s, -p.s * 0.6, p.s * 2, 1); } else { cx.fillStyle = '#3a3630'; cx.fillRect(-p.s, -p.s * 0.4, p.s * 2, p.s * 0.8); cx.fillStyle = '#c9a23a'; cx.fillRect(-p.s, -p.s * 0.4, p.s * 2, 1.2); } cx.restore();
    } else if (p.type === 'oil') drawOil(p, p.x, p.y);
    else if (p.type === 'puff' && p.kind !== 'dust') drawPuff(p);
    else if (p.type === 'arc') drawArc(p);
  }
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
  document.getElementById('keys').classList.toggle('hide', n !== 'play');
  if (n === 'over') {
    const you = R[0];
    document.getElementById('overHead').textContent = overWinner === 0 ? 'You Win' : 'You Lose';
    document.getElementById('overText').textContent = overWinner === 0 ? you.name + ' scrapped ' + R[1].name + '.' : R[1].name + ' scrapped ' + you.name + '.';
  }
}
function startGame(bot) { audioInit(); state = 'play'; newMatch(bot || pick); R[0].ai = false; showScreen('play'); music(true); paused = false; sfx('power', 0.7); }
function togglePause() { if (state !== 'play' && state !== 'pause') return; paused = !paused; showScreen(paused ? 'pause' : 'play'); music(!paused);
  if (!paused) prev.pun = prev.kck = prev.spc = prev.up = true;   // a button still held from the menu (A on Resume) doesn't fire on the way back in
}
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
  // Placed from the real screen size, never by centring in the page: after a turn iPhone Safari can keep the old
  // page height for a while, which pushed the whole fight half off the bottom of a landscape screen
  const cw = Math.floor(W * s), ch = Math.floor(H * s);
  const top = portrait ? (parseFloat(getComputedStyle(document.body).paddingTop) || 46) : Math.max(0, Math.round((vh - ch) / 2));
  Object.assign(cv.style, { position: 'fixed', width: cw + 'px', height: ch + 'px', left: Math.max(0, Math.round((vw - cw) / 2)) + 'px', top: top + 'px' });
  if (scrollX || scrollY) scrollTo(0, 0);
  const r = cv.getBoundingClientRect();
  for (const c of [cvGl, cvTop]) Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  // Pause sits just under the round clock, never on top of it
  const bp = document.getElementById('bPause'); if (bp) bp.style.top = Math.round(r.top + 76 * s) + 'px';
  const deck = document.getElementById('deck');
  if (deck) deck.style.top = portrait ? Math.round(r.top + H * s + 10) + 'px' : '';
}
addEventListener('resize', fit); if (window.visualViewport) visualViewport.addEventListener('resize', fit);
// a turn can report the old size at first: measure again once the phone has settled
addEventListener('orientationchange', () => { for (const t of [80, 250, 600, 1200]) setTimeout(fit, t); });
let last = performance.now(), acc = 0, drawDt = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; drawDt = dt;
  padTick();   // before the paused check, so Start can resume
  if (!paused) { acc += dt; while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60; } }
  draw(); requestAnimationFrame(loop);
}
window.__kr = { ROBOTS, get R() { return R; }, get phase() { return phase; }, get crusher() { return crusher; }, get wins() { return wins; }, SPR, MOVES, newMatch, update, draw, VERSION, CAM, startMove, get fx() { return fx; } };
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
