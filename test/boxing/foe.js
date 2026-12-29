/* The other man: a real cast model, his recorded moves, closed fists. The rules decide what he does; this only shows it. */
import * as THREE from 'three';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';
import { unpack, inPlace } from './clips.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), plain = n => { n = n.replace(/^mixamorig:?_?/i, ''); return n === 'neck' ? 'Neck' : n; };
/* clip, where it starts, the picture in which the blow lands, where it may stop. Measured for the brawler */
const LOOK = { jab: ['cross', .26, .43, .6], cross: ['cross', .5, .7, 1], hook: ['jab', .3, .53, .9], upper: ['upper', .36, .62, 1] };
/* how the finger bones turn to close: toward the palm, which faces the ground in the resting pose */
function fists(sk, bone) {
  const F = [], at = {}, M = new THREE.Matrix4(); sk.bones.forEach((b, i) => { const p = V(), q = Q(); M.copy(sk.boneInverses[i]).invert().decompose(p, q, V()); at[b.name] = { p, q, up: b.parent?.name }; });
  for (const s of ['Left', 'Right']) { const h = at[s + 'Hand'], m = at[s + 'HandMiddle1'] || at[s + 'HandIndex1'], x = at[s + 'HandIndex1'], y = at[s + 'HandPinky1'] || at[s + 'HandThumb2']; if (!h || !m || !x || !y) continue; const dir = m.p.clone().sub(h.p).normalize(), palm = x.p.clone().sub(y.p).cross(dir).normalize(); if (palm.y > 0) palm.negate(); const axis = dir.clone().cross(palm).normalize();
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) for (const n of [1, 2, 3]) { const k = s + 'Hand' + f + n, b = at[k]; if (!b || !bone[k]) continue; const up = at[b.up], rest = (up ? up.q.clone().invert() : Q()).multiply(b.q), turn = Q().setFromAxisAngle(axis.clone().applyQuaternion(b.q.clone().invert()).normalize(), f === 'Thumb' ? [.25, .5, .6][n - 1] : [1.25, 1.65, 1.1][n - 1]); F.push([bone[k], rest.multiply(turn)]); } }
  return F;
}
export async function makeFoe(step = () => {}) {
  const [g, buf] = await Promise.all([new GLTFLoader().loadAsync('./assets/actors/rb_shave.glb'), fetch('./assets/actors/moves.bin').then(r => { if (!r.ok) throw Error('moves ' + r.status); return r.arrayBuffer(); })]); step();
  const o = new THREE.Group(), m = g.scene, bone = {}; o.add(m); let sk; m.traverse(b => { if (b.isBone) { b.name = plain(b.name); bone[b.name] = b; } if (b.isMesh) { b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false; if (b.isSkinnedMesh) sk ||= b.skeleton; } });
  const clips = unpack(buf), h = clips.idle.tracks[0].values, up = Math.abs(h[1]) >= Math.abs(h[2]) ? 1 : 2; for (const k in clips) inPlace(clips[k], 0, up); clips.guard = THREE.AnimationUtils.subclip(clips.roll, 'guard', 0, 8, 30);
  const F = fists(sk, bone); const mx = new THREE.AnimationMixer(m), act = {}; let now = null, name = '', key = '', to = 9, home = 0, z = 0, side = 0, push = 0, after = null;
  function play(n, { from = 0, end, time, rate = 1, fade = .1, loop = false, again = true } = {}) { if (!again && name === n) return; const c = clips[n]; if (!c) return console.error('no move called', n); end ??= c.duration; if (time) rate = (end - from) / time; const k = name === n && now ? (key === n ? n + '*' : n) : n, a = act[k] ||= mx.clipAction(k === n ? c : c.clone()); a.reset(); a.enabled = true; a.setLoop(loop === 'pong' ? THREE.LoopPingPong : loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.time = from; a.timeScale = rate; a.setEffectiveWeight(1); a.play(); if (now && now !== a) { now.fadeOut(fade); a.fadeIn(fade); } now = a; name = n; key = k; to = end; }
  /* a boxer's guard: no recorded one yet, so his arms are put there. w: how much, tight: covering up */
  let w = 1, wTo = 1, tight = 0, tTo = 0; const a1 = V(), a2 = V(), a3 = V(), tq = Q(), pq = Q(), aim = (b, from, was, want) => { tq.setFromUnitVectors(was.clone().sub(from).normalize(), want.clone().sub(from).normalize()).multiply(b.getWorldQuaternion(Q())); b.quaternion.copy(b.parent.getWorldQuaternion(pq).invert().multiply(tq)); b.updateWorldMatrix(false, true); };
  function arm(s, sx, goal, w) { const U = bone[s + 'Arm'], L = bone[s + 'ForeArm'], H = bone[s + 'Hand']; if (!U || !L || !H) return; const sh = U.getWorldPosition(a1).clone(), el = L.getWorldPosition(a2).clone(), wr = H.getWorldPosition(a3).clone(), hd = bone.Head.getWorldPosition(V()), l1 = sh.distanceTo(el), l2 = el.distanceTo(wr);
    /* his left hand leads. Sizes in metres from the middle of his head */ const t = goal ? hd.add(goal) : hd.add(new THREE.Vector3(sx * (.1 - .035 * tight), -.1 + .09 * tight, (sx > 0 ? .3 : .2) - .06 * tight)); t.lerpVectors(wr, t, w); const d = t.clone().sub(sh), D = Math.min(d.length(), (l1 + l2) * .995); d.normalize(); t.copy(sh).addScaledVector(d, D); const pole = goal ? new THREE.Vector3(sx, -.25, -.1) : new THREE.Vector3(sx * .35, -1, .1); pole.addScaledVector(d, -pole.dot(d)).normalize(); const c = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))), knee = sh.clone().addScaledVector(d, l1 * c).addScaledVector(pole, l1 * Math.sqrt(1 - c * c)); knee.lerpVectors(el, knee, w);
    aim(U, sh, el, knee); const e2 = L.getWorldPosition(V()); aim(L, e2, H.getWorldPosition(V()), t);
    /* the wrist in line with the forearm, knuckles forward */ if (w > .5) H.quaternion.slerp(restH[s], w); }
  const restH = {}; for (const s of ['Left', 'Right']) restH[s] = Q();
  /* the recorded moves have no hook to the head (theirs goes low), so this one is put together: out to the side, round at head height, and through */
  const hk = { on: false, sx: 1, k: 0, to: 0, rate: 1, w: 0 }, PATH = [[.1, -.1, .28], [.44, -.12, .1], [-.02, -.04, .66], [-.34, -.08, .46]];
  function swing(dt) { hk.w += ((hk.on ? 1 : 0) - hk.w) * (1 - Math.exp(-dt * (hk.on ? 22 : 8))); if (hk.w < .01) { m.rotation.y = 0; return; } hk.k = Math.min(hk.to, hk.k + dt * hk.rate); const i = Math.min(2, Math.floor(hk.k)), f = hk.k - i, g = new THREE.Vector3(...PATH[i]).lerp(new THREE.Vector3(...PATH[i + 1]), f); g.x *= hk.sx; m.rotation.y = -hk.sx * hk.w * (hk.k < 1 ? -.3 * hk.k : -.3 + .85 * Math.min(1, hk.k - 1)); m.updateMatrixWorld(true); arm(hk.sx > 0 ? 'Left' : 'Right', hk.sx, g, hk.w); }
  const idle = (fade = .2) => play('guard', { loop: 'pong', rate: .45, fade, again: false });
  return {
    o, bone, clips, at: (n, v) => (bone[n] || m).getWorldPosition(v),
    /* f: how long he takes over it */
    show(type, v, f) {
      wTo = type === 'wait' || type === 'cover' ? 1 : 0; tTo = type === 'cover' ? 1 : 0;
      if (type === 'tell' && v.blow === 'hook') { Object.assign(hk, { on: true, sx: v.side === 'r' ? -1 : 1, k: 0, to: 1, rate: 1 / (f * .7) }); idle(.12); wTo = 1; home = .08; return; }
      if (hk.on) { if (type === 'strike') { hk.to = 2; hk.rate = (2 - hk.k) / f; home = -.16; wTo = 1; return; } if (type === 'back') { if (hk.to < 3) { hk.to = 3; hk.rate = 7; } wTo = 1; home = 0; setTimeout(() => { if (hk.to === 3) hk.on = false; }, 170); return; } hk.on = false; }
      if (type === 'tell') { const [c, w, at] = LOOK[v.blow]; after = LOOK[v.blow]; play(c, { from: Math.max(0, w - .1), end: w + (at - w) * .4, time: f, fade: .16 }); home = .1; }
      else if (type === 'strike') { if (now) { const at = after[2]; to = after[3]; now.timeScale = Math.max(.1, at - now.time) / f; } home = -.04; }
      else if (type === 'back') { if (now && after) now.timeScale = Math.max(.1, after[3] - now.time) / Math.max(.2, f * .8); home = 0; }
      else if (type === 'hurt') { const c = v.kind === 'upper' ? 'bigF' : v.d > 7 ? (v.hand === 'l' ? 'bigL' : 'bigR') : v.kind === 'hook' ? (v.hand === 'l' ? 'smallL' : 'smallR') : 'smallF'; play(clips[c] ? c : 'hurt', { from: .1, end: Math.min((clips[c] || clips.hurt).duration, .9), time: f + .1, fade: .04 }); home = .12; push = .1; }
      else if (type === 'cover') { play('blockhit', { fade: .05 }); home = .05; }
      else if (type === 'down') { play('fallB', { from: .2, rate: 1.3, fade: .08 }); home = .1; }
      else if (type === 'wait') { idle(); home = 0; }
    },
    step(dt, t, still) { if (now && now.loop === THREE.LoopOnce && now.time >= to) { now.time = to; now.timeScale = 0; } mx.update(dt); for (const [b, q] of F) b.quaternion.copy(q); push *= Math.exp(-dt * 8); z += (home - z) * (1 - Math.exp(-dt * (home < 0 ? 16 : 7))); side += ((still ? 0 : .13 * Math.sin(t * .7) + .06 * Math.sin(t * 1.7)) - side) * (1 - Math.exp(-dt * 3)); m.position.set(side, 0, -z - push * .5); o.updateMatrixWorld(true); w += (wTo - w) * (1 - Math.exp(-dt * (wTo ? 9 : 16))); tight += (tTo - tight) * (1 - Math.exp(-dt * 18)); const h = hk.w > .01 || hk.on; if (w > .01) { if (!h || hk.sx < 0) arm('Left', 1, null, w); if (!h || hk.sx > 0) arm('Right', -1, null, w); } swing(dt); },
    reset() { play('guard', { loop: 'pong', rate: .45, fade: .01 }); home = z = push = 0; hk.on = false; hk.w = 0; w = wTo = 1; tight = tTo = 0; }
  };
}
