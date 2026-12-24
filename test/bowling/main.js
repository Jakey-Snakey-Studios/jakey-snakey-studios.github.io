import * as THREE from 'three';
import * as P from './physics.js';
import { buildLane } from './lane.js';
import { frames, gameOver, freshRack, marks, soFar, streak as strikes } from './scoring.js';
import { SwingTracker, laneAngle, ballSpeed } from './swing.js';
const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- scene ---------- */
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(44, 1, 0.05, 60);
function size() { R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();
function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
const HZ = P.HEAD_Z;
const bar = $('goCam'), bar2 = $('goMouse'); bar.disabled = bar2.disabled = true; bar.textContent = 'Loading…';
await new Promise((ok, no) => { const s = document.createElement('script'); s.src = './lib/ammo.wasm.js'; s.onload = ok; s.onerror = no; document.head.append(s); }); await P.load(() => window.Ammo());
await Promise.all([document.fonts.load('40px Chango'), document.fonts.load('600 20px Fredoka')]);
const W = await buildLane(scene, R, HZ, P.pinSpots(), k => { bar.textContent = `Loading… ${Math.round(k * 100)}%`; });
bar.disabled = bar2.disabled = false; bar.textContent = 'Play with webcam';
const { pins, ball } = W;
const lineM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4, depthWrite: false });
const aim = new THREE.Mesh(new THREE.PlaneGeometry(.035, 1), lineM); aim.rotation.order = 'YXZ'; aim.rotation.x = -Math.PI / 2; scene.add(aim);
function setAim(x, deg, len) { const a = deg * Math.PI / 180; aim.scale.y = len; aim.rotation.y = -a; aim.position.set(x + Math.sin(a) * len / 2, .006, -Math.cos(a) * len / 2); }
/* streak behind the ball, and confetti */
const streak = new THREE.Mesh(new THREE.PlaneGeometry(.2, 1.7).translate(0, -.85, 0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(8, 128, (g) => { const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#8fe3ff99'); l.addColorStop(1, '#8fe3ff00'); g.fillStyle = l; g.fillRect(0, 0, 8, 128); }) }));
streak.rotation.order = 'YXZ'; streak.rotation.x = -Math.PI / 2; scene.add(streak);
const NC = 220, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.05, .075), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NC), bits = []; conf.frustumCulled = false; conf.visible = false; scene.add(conf);
let confT = 0; const oC = new THREE.Object3D(), cT = new THREE.Color();
for (let i = 0; i < NC; i++) { conf.setColorAt(i, cT.set([0xe8291c, 0x12a39c, 0xfff3d6, 0xffb52e, 0xffffff][i % 5])); bits.push({}); }
function party() { confT = 2.6; conf.visible = true; bits.forEach((b, i) => { const s = i % 2 ? 1 : -1; Object.assign(b, { x: s * 1.1, y: 1.1, z: HZ + 1, vx: -s * Math.random() * 1.9 + s * .4, vy: 1.6 + Math.random() * 2.6, vz: Math.random() * 2.2, r: Math.random() * 6, s: 4 + Math.random() * 9 }); }); }
function confetti(dt) {
  if (confT <= 0) return; confT -= dt; if (confT <= 0) { conf.visible = false; return; }
  bits.forEach((b, i) => { b.vy -= 3.4 * dt; b.vy = Math.max(b.vy, -1.3); b.vx *= 1 - dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.s * dt; oC.position.set(b.x, b.y, b.z); oC.rotation.set(b.r, b.r * .7, 0); oC.scale.setScalar(Math.min(1, confT * 2)); oC.updateMatrix(); conf.setMatrixAt(i, oC.matrix); });
  conf.instanceMatrix.needsUpdate = true;
}

/* ---------- sound (made in code) ---------- */
let ac, rollGain, noiseB;
function audio() {
  if (ac) return; ac = new AudioContext();
  noiseB = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noiseB; s.loop = true; f.type = 'lowpass'; f.frequency.value = 170;
  rollGain = ac.createGain(); rollGain.gain.value = 0; s.connect(f).connect(rollGain).connect(ac.destination); s.start();
  for (const n of ['stone1', 'stone2', 'stone3', 'stone4', 'crash']) fetch(`./assets/snd/${n}.mp3`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { S[n] = b; }).catch(console.error);
}
const S = {};
function play(n, vol = 1, rate = 1, delay = 0) { if (!ac || !S[n]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = S[n]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(ac.destination); s.start(ac.currentTime + delay); }
let crashT = -9;
function knock(v) {
  if (!ac) return; if (v < 0) return play('stone1', .7, .75);
  if (v > 3 && ac.currentTime - crashT > 2.5) { crashT = ac.currentTime; play('crash', .7, 1.15); }
  play('stone' + (2 + Math.floor(Math.random() * 3)), Math.min(.8, .15 + v * .12), 1.3 + Math.random() * .7);
}

/* ---------- game ---------- */
const world = P.makeWorld(), swing = new SwingTracker();
const G = { mode: 'menu', phase: 'menu', x: 0, tx: 0, rolls: [], warm: [], hand: 'right', help: true, before: 10, wait: 0, armed: false, lastAngle: 0 };
let bigT = 0;
const say = t => { if ($('msg').textContent !== t) $('msg').textContent = t; };
const big = t => { if (/Strike|Spare|Double|Turkey|row/.test(t)) party(); $('big').textContent = t; $('big').classList.add('on'); clearTimeout(bigT); bigT = setTimeout(() => $('big').classList.remove('on'), 1700); };
function board() {
  const fs = frames(G.rolls), cur = fs.findIndex(f => !f.done);
  $('score').innerHTML = fs.map((f, i) => `<div class="${i === cur ? 'on' : ''}"><em>${i + 1}</em><i>${marks(f).join('') || '&nbsp;'}</i><b>${f.total ?? ''}</b></div>`).join('') + `<div class="tot"><em>Total</em><b>${soFar(G.rolls)}</b></div>`;
}
let rackS = '';
function rack() { const k = world.pins.map(p => +P.looksUp(p)).join(''); if (k === rackS) return; rackS = k; $('rack').innerHTML = [[6, 7, 8, 9], [3, 4, 5], [1, 2], [0]].map(r => `<div>${r.map(i => `<i class="${k[i] === '1' ? 'up' : ''}"></i>`).join('')}</div>`).join(''); }
const warming = () => G.mode === 'cam' && G.warm.length < 2;
function prompt() {
  if (G.phase !== 'ready') return;
  const left = G.before < 10 ? `${G.before} pin${G.before > 1 ? 's' : ''} left. ` : '';
  if (G.mode === 'mouse') return say(left + 'Move to line up. Hold the button, flick up, and let go.');
  const w = warming() ? `Throw ${G.warm.length + 1} of 2 to learn your swing: go straight. ` : '';
  say((w || left) + (swing.state === 'swing' ? 'Swing it forward!' : swing.state === 'ready' ? 'Got the ball. Drop back and swing!' : 'Hold your hand at your chest.'));
}
function ready() { G.phase = 'ready'; P.removeBall(world); G.before = P.standing(world); swing.reset(); prompt(); }
function newGame() { G.rolls = []; P.resetPins(world); board(); ready(); }
function launch({ swingDeg, peak, hook = 0 }) {
  if (G.phase !== 'ready') return;
  G.lastAngle = laneAngle(swingDeg, G.help);
  G.x = G.tx;
  P.throwBall(world, { x: G.x, angle: G.lastAngle, speed: ballSpeed(peak), hook });
  G.phase = 'roll'; say(''); knock(-1);
  $('rA').textContent = Math.abs(swingDeg) < .5 ? 'Straight' : `${Math.abs(swingDeg).toFixed(0)}° ${swingDeg < 0 ? 'left' : 'right'}`;
  $('rS').textContent = `${peak.toFixed(1)} m/s`; $('rH').textContent = 'None';
}
function finish() {
  const n = G.before - P.judge(world), full = G.before === 10; G.phase = 'show'; G.wait = 1.2; G.warmThrow = false;
  G.rolls.push(n); board(); G.next = gameOver(G.rolls) ? 'over' : freshRack(G.rolls) ? 'fresh' : 'sweep';
  const row = strikes(G.rolls);
  if (!n) big(world.ball.lost ? 'Gutter' : 'Miss'); else if (n === G.before) big(!full ? 'Spare!' : row === 2 ? 'Double!' : row === 3 ? 'Turkey!' : row > 3 ? `${row} in a row!` : 'Strike!'); else big(String(n));
}
/* the pinsetter, on a clock: bar down, standing pins up, sweep, pins back down */
const ease = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function next() { G.phase = 'set'; G.st = 0; G.did = 0; P.removeBall(world); knock(.6); }
function pinsetter(dt) {
  const t = G.st += dt, keep = G.next === 'sweep', far = HZ - 1.25;
  if (G.did < 1 && t > .3) { G.did = 1; if (keep) P.pickUp(world); }
  if (G.did < 2 && t > 1.55) { G.did = 2; P.clearDeck(world); if (!keep) P.newRack(world); }
  P.rake(world, 1 - .875 * (ease(t, 0, .3) - ease(t, 2.05, 2.4)), P.RAKE_Z + (far - P.RAKE_Z) * (ease(t, .8, 1.5) - ease(t, 1.6, 2.05)));
  if (G.did && G.did < 3) for (const p of world.pins) if (p.held) p.y = .8 * (keep ? ease(t, .3, .8) - ease(t, 2, 2.6) : 1 - ease(t, 2, 2.6));
  if (G.did < 3 && t > 2.62) { G.did = 3; P.putDown(world); knock(.8); }
  if (t > 2.8) { if (G.next === 'over') { G.phase = 'over'; const s = frames(G.rolls)[9].total; big(String(s)); say(`Final score ${s}. Press R or click to play again.`); } else ready(); }
}

/* ---------- body tracking ---------- */
const track = { n: 0, hz: 0, ms: 0, ok: false, seen: 0 };
const video = document.createElement('video'); video.muted = true; video.playsInline = true;
let landmarker = null; const vg = $('v').getContext('2d');
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
let trail = [];
function camSay(t) { if ($('camMsg').textContent !== t) $('camMsg').textContent = t; }
/* lm: picture landmarks 0..1, wl: body landmarks in metres. The picture is not mirrored, so player's right = smaller x. */
function onPose(lm, wl, t) {
  const right = G.hand === 'right', W = right ? 16 : 15;
  if (!lm) return;
  const vis = i => (lm[i].visibility ?? 1) > .5 && lm[i].x > -.02 && lm[i].x < 1.02 && lm[i].y < 1.02;
  const body = vis(11) && vis(12), hips = vis(23) && vis(24);
  track.ok = !!body; tape(lm, wl, t);
  if (!body) { camSay('Get both shoulders in view'); prompt(); return; }
  const cx = (lm[11].x + lm[12].x) / 2;
  if (G.phase === 'ready' && swing.state !== 'swing') G.tx = clamp((.5 - cx) * 2.1, -.42, .42);
  /* mid-swing the hand blurs or dips out of the picture: keep following the tracker's estimate */
  const busy = swing.state !== 'idle', handOk = (lm[W].visibility ?? 1) > (busy ? .05 : .3) && lm[W].y < (busy ? 1.6 : 1.05);
  camSay(handOk ? (hips ? 'Tracking you' : 'Tracking you. Step back for a better swing') : `Can't see your ${G.hand} hand`);
  if (!handOk) return;
  const hy = (wl[23].y + wl[24].y) / 2, sy = (wl[11].y + wl[12].y) / 2, torso = Math.max(.25, hy - sy);
  trail.push([1 - lm[W].x, lm[W].y]); if (trail.length > 14) trail.shift();
  if (G.phase !== 'ready' && swing.state !== 'follow') return;
  const e = swing.push({ t, x: -wl[W].x, up: hy - wl[W].y, torso });
  if (!e) return;
  tapeEvent(t, e);
  if (e.type === 'release') {
    G.warmThrow = warming();
    if (G.warmThrow) G.warm.push({ raw: e.raw, hook: 0 });
    launch({ swingDeg: G.warmThrow ? 0 : e.swing, peak: e.peak });
    if (G.warm.length === 2 && G.warmThrow) swing.bias = (G.warm[0].raw + G.warm[1].raw) / 2;
  } else if (e.type === 'hook') {
    if (G.warmThrow) { G.warm[G.warm.length - 1].hook = e.raw; if (G.warm.length === 2) swing.hookBias = (G.warm[0].hook + G.warm[1].hook) / 2; }
    else if (world.ball) { world.ball.hook = e.hook * (G.help ? .7 : 1); $('rH').textContent = Math.abs(e.hook) < .05 ? 'None' : `${Math.round(Math.abs(e.hook) * 100)}% ${e.hook < 0 ? 'left' : 'right'}`; }
  } else {
    if (e.type === 'ready') knock(.5);
    prompt();
    if (e.type === 'slow') say('A bit faster on the way up');
  }
}
/* swing recorder: body points and what the game made of them, never video */
const TP = { frames: [], events: [], info: {} }, r4 = v => Math.round(v * 1e4) / 1e4; window.BOWL = TP;
function tape(lm, wl, t) {
  const a = [r4(t), G.phase, swing.state, r4(track.lag || 0)]; for (const i of [11, 12, 13, 14, 15, 16, 23, 24]) a.push([r4(lm[i].x), r4(lm[i].y), r4(lm[i].visibility ?? 1), r4(wl[i].x), r4(wl[i].y), r4(wl[i].z)]);
  TP.frames.push(a); if (TP.frames.length > 24000) TP.frames.shift();
}
function tapeEvent(t, e) { const o = { t: r4(t), throwNo: G.rolls.length + 1 }; for (const k in e) o[k] = typeof e[k] === 'number' ? r4(e[k]) : e[k]; TP.events.push(o); }
function saveTape() {
  if (!TP.frames.length) return big('No swings yet');
  Object.assign(TP.info, { saved: new Date().toISOString(), hand: G.hand, help: G.help, rolls: G.rolls, bias: swing.bias, detectMs: track.ms, delegate: track.on, points: 'left/right shoulder, elbow, wrist, hip: picture x, y, visibility, then metres x, y, z' });
  const u = URL.createObjectURL(new Blob([JSON.stringify(TP)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `bowling-swings-${Date.now()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); big('Saved');
}
$('save').onclick = saveTape;
function drawCam(lm) {
  const w = $('v').width, h = $('v').height;
  vg.save(); vg.translate(w, 0); vg.scale(-1, 1); vg.drawImage(video, 0, 0, w, h); vg.restore();
  if (!lm) return;
  const p = i => [(1 - lm[i].x) * w, lm[i].y * h];
  vg.lineWidth = 4; vg.lineCap = 'round'; vg.strokeStyle = '#19b5ae';
  for (const [a, b] of BONES) { vg.beginPath(); vg.moveTo(...p(a)); vg.lineTo(...p(b)); vg.stroke(); }
  vg.strokeStyle = '#ffcf1a'; vg.beginPath(); trail.forEach(([x, y], i) => i ? vg.lineTo(x * w, y * h) : vg.moveTo(x * w, y * h)); vg.stroke();
  vg.fillStyle = '#e8291c'; vg.beginPath(); vg.arc(...p(G.hand === 'right' ? 16 : 15), 9, 0, 7); vg.fill();
}
let lastV = -1;
function pump(now, meta) {
  if (video.readyState >= 2 && video.currentTime !== lastV) {
    lastV = video.currentTime; const t = performance.now();
    const r = landmarker.detectForVideo(video, t); track.ms += (performance.now() - t - track.ms) * .1; track.n++;
    const lm = r.landmarks[0]; drawCam(lm);
    track.lag = meta?.captureTime ? t - meta.captureTime : 0;
    /* time each picture by when the camera took it */
    if (lm && meta) onPose(lm, r.worldLandmarks[0], meta.mediaTime); else { track.ok = false; trail = []; camSay('I can\'t see you yet'); }
  }
  video.requestVideoFrameCallback(pump);
}
async function startCam() {
  $('err').textContent = ''; $('goCam').disabled = true; $('goCam').textContent = 'Starting camera…';
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, facingMode: 'user' } });
    video.srcObject = st; await video.play(); { const q = st.getVideoTracks()[0].getSettings(); TP.info.camera = { w: q.width, h: q.height, fps: q.frameRate }; }
    $('v').height = Math.round(320 * video.videoHeight / video.videoWidth);
    $('goCam').textContent = 'Loading tracker…';
    const { FilesetResolver, PoseLandmarker } = await import('./lib/vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks('./lib/wasm');
    const make = delegate => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: './lib/pose_landmarker_lite.task', delegate }, runningMode: 'VIDEO', numPoses: 1 });
    try { landmarker = await make('GPU'); track.on = 'GPU'; } catch { landmarker = await make('CPU'); track.on = 'CPU'; }
    $('cam').style.display = 'block'; begin('cam'); pump();
  } catch (e) {
    console.error(e); video.srcObject?.getTracks().forEach(t => t.stop());
    $('err').textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it from the icon in the address bar, then try again.' : e.name === 'NotFoundError' ? 'No camera found.' : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it, then try again.' : `The tracker didn't start: ${e.message || e}`;
  }
  $('goCam').disabled = false; $('goCam').textContent = 'Play with webcam';
}
function begin(mode) { G.mode = mode; $('save').style.display = mode === 'cam' ? 'block' : 'none'; $('menu').style.display = 'none'; $('read').style.display = 'block'; newGame(); }

/* ---------- input ---------- */
const setHand = h => { G.hand = h; $('hL').ariaPressed = h === 'left'; $('hR').ariaPressed = h === 'right'; };
const setHelp = v => { G.help = v; $('help').ariaPressed = v; $('help').textContent = `Aim help ${v ? 'on' : 'off'}`; };
$('hL').onclick = () => setHand('left'); $('hR').onclick = () => setHand('right'); $('help').onclick = () => setHelp(!G.help);
$('goCam').onclick = () => { audio(); startCam(); }; $('goMouse').onclick = () => { audio(); begin('mouse'); };
addEventListener('keydown', e => {
  if (G.mode === 'menu') return;
  if (e.code === 'KeyS' && G.mode === 'cam') saveTape();
  if (e.code === 'KeyR') { G.warmThrow = false; newGame(); }
  if (e.code === 'KeyH') { setHelp(!G.help); big(G.help ? 'Aim help on' : 'Aim help off'); }
  if (e.code === 'KeyC' && G.mode === 'cam') { G.warm = []; swing.bias = swing.hookBias = 0; G.warmThrow = false; newGame(); }
});
let drag = null;
$('c').addEventListener('pointermove', e => { if (G.mode !== 'mouse') return; if (drag) drag.push([e.clientX, e.clientY, e.timeStamp]); else if (G.phase === 'ready') G.tx = clamp((e.clientX / innerWidth - .5) * 1.6, -.42, .42); });
$('c').addEventListener('pointerdown', e => { if (G.mode === 'mouse' && G.phase === 'ready') drag = [[e.clientX, e.clientY, e.timeStamp]]; });
addEventListener('pointerdown', () => { if (G.phase === 'over') newGame(); });
addEventListener('pointerup', e => {
  if (!drag) return; const d = drag, z = [e.clientX, e.clientY, e.timeStamp]; drag = null; const a = d.find(q => z[2] - q[2] < 250) || d[0], up = a[1] - z[1];
  if (up < 40) return; launch({ swingDeg: Math.atan2(z[0] - a[0], up) * 57.3, peak: clamp(up / Math.max(20, z[2] - a[2]) * 1.5, .9, 4) });
});

/* ---------- loop ---------- */
const cap = Number(qs.get('cap')) || 0, fast = qs.has('test') && Number(qs.get('speed')) || 1; let prev = performance.now(), acc = 0, fN = 0, fT = prev, pinging = prev;
function frame(now) {
  requestAnimationFrame(frame);
  if (cap && now - prev < 1000 / cap - 2) return;
  const dt = Math.min(.05, (now - prev) / 1000); prev = now;
  if (G.phase === 'roll' || G.phase === 'show' || G.phase === 'set') { G.slow = Math.max(0, (G.slow || 0) - dt); acc += (G.slow > 0 ? dt * .45 : dt) * fast; while (acc > 1 / 240) { if (G.phase === 'set') pinsetter(1 / 240); P.step(world, 1 / 240); acc -= 1 / 240; } let n = 0; for (const h of world.hits.splice(0)) if (n++ < 4) knock(h); }
  if (G.phase === 'roll' && P.settled(world)) finish();
  if (G.phase === 'show' && (G.wait -= dt * fast) < 0) next();
  G.x += (G.tx - G.x) * Math.min(1, dt * 12);
  const b = world.ball, rolling = G.phase === 'roll' || G.phase === 'show' || G.phase === 'set';
  if (rolling) { ball.visible = !!b && b.inWorld; if (b) { ball.position.set(b.x, b.y, b.z); ball.quaternion.set(...b.q); } }
  else { ball.visible = true; ball.position.set(G.x, P.BALL_R, 0); ball.quaternion.identity(); }
  if (rollGain) rollGain.gain.setTargetAtTime(G.phase === 'roll' && b && !b.done ? .5 : 0, ac.currentTime, .08);
  aim.visible = G.phase === 'ready' || G.phase === 'roll' && !b.done;
  if (G.phase === 'ready') setAim(G.x, 0, 4.2); else if (b) setAim(G.x, G.lastAngle, -HZ - .3);
  world.pins.forEach((p, i) => {
    const g = pins[i]; g.visible = !p.gone && !(p.held && p.y > .55); g.position.set(p.x, p.y, p.z); g.quaternion.set(...p.q);
  });
  W.rake.visible = G.phase === 'set' && world.rakeAt.y < .55; W.rake.position.set(0, world.rakeAt.y, world.rakeAt.z);
  const shot = !rolling ? 'aim' : !b || b.z < HZ + 1.25 || b.done || G.phase === 'show' ? 'pins' : 'follow';
  if (shot === 'pins' && G.shot !== 'pins') G.slow = .7; G.shot = shot;
  W.shoot(cam, shot, { x: G.x, ballZ: b ? b.z : 0 }, dt); W.lights(now / 1000, G.phase === 'roll' && !b.done ? -b.z : null, confT > 0);
  W.shadows(ball.position, ball.visible, world.pins); $('cam').classList.toggle('off', !!rolling); $('msg').classList.toggle('off', !!rolling && G.phase !== 'over'); rack();
  streak.visible = G.phase === 'roll' && !b.done && !b.gutter; if (streak.visible) { streak.position.set(b.x, .008, b.z); streak.rotation.y = Math.atan2(-b.vx, -b.vz); streak.scale.y = Math.min(1, -b.z / 1.7); }
  confetti(dt);
  W.render(cam); fN++;
  if (now - fT > 1000) { const s = (now - fT) / 1000; $('rF').textContent = `${Math.round(fN / s)} fps`; $('rT').textContent = G.mode === 'cam' ? `${Math.round(track.n / s)}/s, ${track.ms.toFixed(0)} ms` : 'Mouse'; fN = track.n = 0; fT = now; }
  if (now - pinging > 20000) { pinging = now; 0; }
}
board(); requestAnimationFrame(frame);
setInterval(() => { if (document.hidden) 0; }, 60000);
if (qs.has('test')) window.T = { W, scene, cam, G, world, swing, P, frames, onPose, begin, launch, track, R };
