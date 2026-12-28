/* How To Play: a 3D coach shows each move on the real lane. With the webcam on, a second figure copies the player
   and each step ticks itself off when the player does it. The camera picture is never shown. */
import * as THREE from 'three';
import { makeFigure, fromTracker, demo, TIMES } from './coach.js';
import { Turn } from './turn.js';
import { SwingTracker, laneAngle, ballSpeed, view, handUp, tooClose } from './swing.js';
const $ = id => document.getElementById(id), LET_GO = 2.47, LOOP = 7.4;
export function createLearn({ scene, S, P, A, world, hand, big }) {
  let coach, you, ball2, rings = [], on = false, L = null; const swing = new SwingTracker(), turn = new Turn(), side = () => hand() === 'right' ? 1 : -1;
  const across = () => hand() === 'right' ? 'left' : 'right', away = () => hand() === 'right' ? 'right' : 'left';
  const STEPS = [
    { k: 'stand', t: 'Stand Back', d: () => 'Stand where the camera sees you from the waist up, about 1.2 metres away. Your legs can be out of view.', todo: 'Stand still until the ring turns green' },
    { k: 'line', t: 'Line Up', d: () => 'Step left or right to choose where the ball starts.', todo: 'Step to the left, then to the right' },
    { k: 'hold', t: 'Pick Up the Ball', d: () => 'Hold both hands together at your chest for a moment, as if the ball were in them. It jumps into your bowling hand.', todo: 'Hold both hands at your chest' },
    { k: 'swing', t: 'Swing', d: () => 'Drop your bowling hand down and back, then swing it up in front of you. The game lets go of the ball for you.', todo: 'Throw two straight balls. The game learns your arm from these' },
    { k: 'aim', t: 'Aim', d: () => `Swing across your body to send the ball ${across()}. Swing outward to send it ${away()}.`, todo: 'Throw one to each side' },
    { k: 'curl', t: 'Hook', d: () => `As the ball leaves, keep going and curl your arm across your body. The ball bends ${across()}.`, todo: 'Throw one with a curl' },
    { k: 'point', t: 'Point With Your Hand', d: () => 'Between throws, raise one hand and hold it for a moment. It becomes a pointer. Close your hand on a button to press it, or hold still. Lower it to bowl.', todo: 'Raise one hand and hold it there' },
  ];
  async function load() {
    if (coach) return; [coach, you] = await Promise.all([makeFigure(), makeFigure({ body: 0xffc63d, joint: 0xe0a22a })]); scene.add(coach.o, you.o); ball2 = new THREE.Mesh(S.ball.geometry, S.ball.material); scene.add(ball2);
    rings = [0, 1].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(.4, .46, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false })); r.renderOrder = 3; scene.add(r); S.noMirror.push(r); return r; }); hide();
  }
  function hide() { if (!coach) return; coach.o.visible = you.o.visible = ball2.visible = false; rings.forEach(r => { r.visible = false; }); }
  const dots = () => { $('lDots').innerHTML = STEPS.map((s, i) => `<i class="${i === L.step ? 'on' : ''} ${L.done[i] ? 'ok' : ''}"></i>`).join(''); };
  function show() { const s = STEPS[L.step]; $('lNo').textContent = `Step ${L.step + 1} of ${STEPS.length}`; $('lT').textContent = s.t; $('lD').textContent = s.d(); $('lBack').disabled = !L.step; $('lNext').textContent = L.step === STEPS.length - 1 ? 'Finish' : L.cam && !L.done[L.step] ? 'Skip Step' : 'Next'; $('lCam').hidden = L.cam; $('lYou').hidden = !L.cam; status(s.todo); dots(); }
  function status(t, ok = false) { if ($('lYou').textContent !== t) $('lYou').textContent = t; $('lYou').className = ok ? 'ok' : ''; }
  function go(i) { if (i >= STEPS.length) return finish(); L.step = Math.max(0, i); L.t = 0; L.thrown = false; L.ok = 0; L.left = L.right = false; L.next = 0; L.n = 0; turn.lowered(); turn.rest(swing); P.removeBall(world); P.resetPins(world); show(); }
  function win(t) { if (L.next) return; L.done[L.step] = true; status(t, true); A.play('confirm', .7); L.next = 2; dots(); $('lNext').textContent = L.step === STEPS.length - 1 ? 'Finish' : 'Next'; }
  let ended = () => {};
  function finish() { const g = L.cam && L.raws.length === 2 ? { warm: L.raws.map(r => ({ raw: r.raw, hook: r.hook || 0 })), bias: (L.raws[0].raw + L.raws[1].raw) / 2, hookBias: ((L.raws[0].hook || 0) + (L.raws[1].hook || 0)) / 2 } : null; ended({ cam: L.cam, learned: g }); }
  function start(cb) { ended = cb; on = true; L = { step: 0, t: 0, done: [], cam: false, raws: [], x: 0, tx: 0 }; coach.reset(); you.reset(); turn.reset(); swing.sleep(); $('learn').hidden = false; go(0); }
  function stop() { on = false; $('learn').hidden = true; hide(); P.removeBall(world); P.resetPins(world); }
  function camOn() { L.cam = true; L.t = 0; P.removeBall(world); P.resetPins(world); show(); }
  function throwBall(o) { P.resetPins(world); P.throwBall(world, o); A.land(o.speed, o.x); }

  /* ---- the player, from the webcam ---- */
  let handOk = false, seen = 0;
  function lookAt(lm) { const v = i => (lm[i].visibility ?? 1) > .5 && lm[i].x > -.02 && lm[i].x < 1.02 && lm[i].y < 1.02, W = side() > 0 ? 16 : 15; if (!v(11) || !v(12)) return 'I need to see both shoulders'; const cx = (lm[11].x + lm[12].x) / 2; if (cx < .22) return 'Step to your left'; if (cx > .78) return 'Step to your right'; if (tooClose(lm)) return 'Step back a little'; if ((lm[23].y + lm[24].y - lm[11].y - lm[12].y) / 2 < .13) return 'Come a little closer'; handOk = v(W); return handOk ? '' : `I can't see your ${hand()} hand`; }
  function onPose(lm, wl, t, asp = 16 / 9) {
    if (!on || !L.cam) return; turn.see(t, lm, asp); if (!lm) return; /* a skipped picture or two is normal: update() says so once you have been gone a while */ seen = performance.now(); L.miss = lookAt(lm); you.pose(fromTracker(wl, lm), 0); L.tx = Math.max(-.42, Math.min(.42, (.5 - (lm[11].x + lm[12].x) / 2) * 2.1 * view.k)); const k = STEPS[L.step].k, W = side() > 0 ? 16 : 15;
    const can = ['hold', 'swing', 'aim', 'curl'].includes(k) && !world.ball && !L.next, right = side() > 0;
    if (L.next && swing.state !== 'follow') return; /* the curl of a throw is read after it is let go */ if (k === 'point') { if (turn.push(t, lm, swing, right, false) === 'raise') win('That hand is your pointer now'); else if (!turn.fresh) status('Lower your hands first'); else status(STEPS[L.step].todo); return; } if (k === 'line') { if (L.tx < -.16) L.left = true; if (L.tx > .16) L.right = true; if (L.left && L.right) win('That\'s it'); else if (L.left || L.right) status(`Now to the ${L.left ? 'right' : 'left'}`); return; }
    if (k === 'stand') return; const e = (lm[W].visibility ?? 1) >= .05 ? swing.push({ t, x: -wl[W].x, ...handUp(wl, lm, W) }) : null; if (e) event(e, k);
    /* one hand up is only a pointer in its own step */
    const c = turn.push(t, lm, swing, right, can && !world.ball); if (c === 'raise') turn.lowered(); if (c === 'throw') event({ type: 'ready' }, k); if (c === 'rest' && !world.ball && !L.next) status('Hold both hands at your chest');
  }
  function event(e, k) {
    const bias = L.raws.length === 2 ? (L.raws[0].raw + L.raws[1].raw) / 2 : 0, straight = k === 'swing';
    if (e.type === 'swing') return; if (e.type === 'ready') { A.play('pop', .7); if (k === 'hold') win('Got it'); else status('Got the ball. Drop back and swing'); return; } if (k === 'hold') return;
    if (e.type === 'slow') return status('A bit faster on the way up'); if (e.type === 'cancel') return status('Hold both hands at your chest again');
    if (e.type === 'release') { const d = straight ? 0 : e.raw - bias; throwBall({ x: L.x, angle: laneAngle(d, true), speed: ballSpeed(e.peak) }); L.wait = 0;
      if (straight) { L.raws.push({ raw: e.raw }); if (L.raws.length > 2) L.raws.shift(); if (++L.n >= 2) win('Two good throws. I know your swing now'); else status('Good throw. One more, straight'); }
      if (k === 'aim') { if (d < -5) L.left = true; if (d > 5) L.right = true; if (L.left && L.right) win('Both ways'); else status(Math.abs(d) <= 5 ? 'That one was straight. Swing more to the side' : `Now send one ${L.left ? 'right' : 'left'}`); } return; }
    if (e.type === 'hook') { const hb = L.raws.length === 2 ? ((L.raws[0].hook || 0) + (L.raws[1].hook || 0)) / 2 : 0, v = e.raw - hb; if (straight && L.raws.length) { L.raws[L.raws.length - 1].hook = e.raw; return; } if (k === 'curl') { if (Math.abs(v) > .1) { if (world.ball) world.ball.hook = Math.sign(v) * Math.min(1, Math.abs(v) / .25) * .7; win('Look at it bend'); } else status('Curl further across, right as it leaves'); } }
  }

  /* ---- every picture ---- */
  function update(dt) {
    if (!on) return; const s = STEPS[L.step]; L.t += dt; const t = L.t % LOOP, round = Math.floor(L.t / LOOP), kind = s.k === 'aim' ? (round % 2 ? 'right' : 'left') : s.k, sd = side(), k3 = kind === 'aim' ? 'left' : kind, shown = sd < 0 && (k3 === 'left' || k3 === 'right') ? (k3 === 'left' ? 'right' : 'left') : k3, throwing = ['swing', 'aim', 'curl'].includes(s.k), d = demo(throwing ? Math.min(t, TIMES.total) : L.t, shown, sd);
    const cx = L.cam ? -1.2 : 0; coach.o.visible = true; coach.o.position.set(cx, 0, .95); coach.pose(d.J, d.x); coach.update(dt, 30); const h = coach.hand(sd > 0 ? 'r' : 'l'); const holdT = L.t % 3.4, has = throwing ? t < LET_GO || t > TIMES.total + .6 && !world.ball : s.k === 'hold' ? holdT > .95 && holdT < 2.9 : false;
    ball2.visible = has; ball2.position.copy(h); ball2.position.y -= .05; ball2.rotation.set(t, 0, 0); rings[0].visible = true; rings[0].position.set(cx + d.x, .004, .95); rings[0].material.color.set(0xffffff);
    if (!L.cam && throwing) { if (t < .1) L.thrown = false; if (t >= LET_GO && !L.thrown) { L.thrown = true; throwBall({ x: sd * .12, angle: s.k === 'aim' ? (kind === 'left' ? -.6 : .6) : -sd * .16, speed: 8 }); } if (s.k === 'curl' && world.ball && !world.ball.hook) world.ball.hook = -sd * .5; if (t < .15 && world.ball) { P.removeBall(world); P.resetPins(world); } }
    if (L.cam) {
      const fresh = performance.now() - seen < 700; you.o.visible = fresh; L.x += (L.tx - L.x) * Math.min(1, dt * 12); you.o.position.set(L.x, 0, .95); you.update(dt, 20); const good = fresh && !L.miss; rings[1].visible = true; rings[1].position.set(L.x, .004, .95); rings[1].material.color.set(good ? 0x3aff7a : 0xffb020);
      if (!fresh) L.miss = 'I can\'t see you yet'; if (s.k === 'stand' && !L.next) { L.ok = good ? L.ok + dt : 0; if (L.ok > 1.2) win('Perfect spot'); else status(L.miss || 'Hold it there'); } else if (L.miss && !L.next && !world.ball) status(L.miss); else if (!L.miss && !L.next && Object.values(BAD).some(b => $('lYou').textContent.startsWith(b))) status(s.todo);
      if (world.ball && world.ball.done && (L.wait = (L.wait || 0) + dt) > 1.6) { L.wait = 0; P.removeBall(world); P.resetPins(world); }
      if (L.next && (L.next -= dt) <= 0) { L.next = 0; go(L.step + 1); if (!on) return; }
    } else { you.o.visible = false; rings[1].visible = false; }
  }
  const BAD = ['I need', 'Step to your', 'Step back', 'Come a', 'I can\'t'];
  /* the ball the player holds or lines up with */
  function placeBall(B) { const s = STEPS[L.step]; if (world.ball) return false; if (!L.cam) { B.visible = false; return true; } const held = swing.state === 'ready' || swing.state === 'swing'; if (held && you.o.visible) { B.visible = true; B.position.copy(you.hand(side() > 0 ? 'r' : 'l')); B.position.y -= .05; } else { B.visible = s.k !== 'stand'; B.position.set(L.x, world.R, 0); } return true; }
  $('lNext').onclick = () => { if (on) go(L.step + 1); }; $('lBack').onclick = () => { if (on) go(L.step - 1); };
  return { load, start, stop, camOn, onPose, update, placeBall, hide, get on() { return on; }, get cam() { return !!L?.cam; }, get state() { return L; }, get figures() { return { coach, you, ball2 }; }, close: () => ended({ cam: L.cam, quit: true }) };
}

/* the small figure in the corner during webcam play, drawn over the game in its own window */
export async function createMini(R) {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 4 / 3, .1, 20), f = await makeFigure({ body: 0xffc63d, joint: 0xe0a22a }), bg = new THREE.Color(0x0a2c2c); sc.background = bg; sc.add(f.o, new THREE.HemisphereLight(0xffffff, 0x3a6a68, 2.2)); const l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(1.5, 3, 3); sc.add(l);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 14), new THREE.MeshBasicMaterial({ color: 0xe8291c })); sc.add(dot); cam.position.set(0, 1.25, 3.9); cam.lookAt(0, .98, 0); let seen = -9e9, sd = 'r';
  return { pose(lm, wl, side) { seen = performance.now(); sd = side; f.pose(fromTracker(wl, lm), 0); }, render(el, dt, state) { const b = el.getBoundingClientRect(); if (!b.width) return; f.update(dt, 22); f.o.visible = dot.visible = performance.now() - seen < 900; dot.position.copy(f.hand(sd)); dot.material.color.set(state === 'ready' || state === 'swing' ? 0x3aff7a : 0xe8291c); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); const H = innerHeight; R.setScissorTest(true); R.setScissor(b.left, H - b.bottom, b.width, b.height); R.setViewport(b.left, H - b.bottom, b.width, b.height); R.render(sc, cam); R.setScissorTest(false); R.setViewport(0, 0, innerWidth, H); } };
}
