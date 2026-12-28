/* A 3D human figure moved by body points. The coach plays a demonstration; the player's own figure copies the webcam.
   Figure space, metres: +x the bowler's right, +y up, -z toward the pins. The camera picture itself is never drawn. */
import * as THREE from 'three';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './lib/jsm/libs/meshopt_decoder.module.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const LIMBS = [['upperarm', 'lowerarm', 'sh', 'el'], ['lowerarm', 'hand', 'el', 'wr'], ['thigh', 'calf', 'hp', 'kn'], ['calf', 'foot', 'kn', 'an']];
const basis = (right, up) => { const r = right.clone().normalize(), f = V().crossVectors(r, up).normalize(), u = V().crossVectors(f, r).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, f)); };
/* the model's own bone names (dots removed by the loader) to the short names used here */
const BONES = { hips: 'pelvis', spine001: 'spine_01', spine002: 'spine_02', spine003: 'spine_03', neck: 'neck_01', head: 'head' }; for (const s of ['l', 'r']) for (const [a, b] of [['upper_arm', 'upperarm'], ['forearm', 'lowerarm'], ['hand', 'hand'], ['thigh', 'thigh'], ['shin', 'calf'], ['foot', 'foot'], ['f_middle02', 'middle_02']]) BONES[a + s] = `${b}_${s}`;
const nick = b => { const n = b.name.toLowerCase().replace(/^def-/, '').replace(/\./g, ''); return BONES[n] || n; };
let gl; export async function makeFigure({ body = 0xf3ead6, joint = 0xcdbf9f, ghost = false } = {}) {
  gl ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const g = await gl.loadAsync('./assets/actors/figure.glb'), o = new THREE.Group(), m = g.scene, B = {}; o.add(m);
  m.traverse(b => { if (b.isBone) B[nick(b)] = b; if (b.isMesh) { b.frustumCulled = false; b.material = new THREE.MeshPhysicalMaterial({ color: /joint/i.test(b.material.name) ? joint : body, roughness: .38, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .6, transparent: ghost, opacity: ghost ? .35 : 1 }); } });
  m.updateMatrixWorld(true); const P = n => V().setFromMatrixPosition(B[n].matrixWorld), rest = {}, dir = {}; for (const n in B) rest[n] = B[n].getWorldQuaternion(Q());
  for (const s of ['l', 'r']) for (const [a, b] of LIMBS) dir[a + s] = P(`${b}_${s}`).sub(P(`${a}_${s}`)).normalize();
  const upR = P('neck_01').sub(P('pelvis')).normalize(), qRest = basis(P('upperarm_r').sub(P('upperarm_l')), upR).invert(), hip0 = P('pelvis'), foot0 = Math.min(P('foot_l').y, P('foot_r').y), root = m.getWorldQuaternion(Q()), legs = P('thigh_r').y - foot0;
  const want = {}, cur = {}, tQ = Q(), order = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']; let px = 0, py = hip0.y, tx = 0, ty = hip0.y, fresh = true;
  const W = {}; /* world turns wanted this moment */
  function pose(J, x = 0) {
    const mid = (a, b) => a.clone().add(b).multiplyScalar(.5), up = mid(J.shl, J.shr).sub(mid(J.hpl, J.hpr)); if (up.lengthSq() < .01) return;
    const dS = basis(J.shr.clone().sub(J.shl), up).multiply(qRest), dH = basis(J.hpr.clone().sub(J.hpl), up.clone().lerp(V(0, up.length(), 0), .6)).multiply(qRest), put = (n, d) => { W[n] = d.clone().multiply(rest[n]); };
    put('pelvis', dH); put('spine_01', dH.clone().slerp(dS, .33)); put('spine_02', dH.clone().slerp(dS, .66)); put('spine_03', dS); put('neck_01', dS.clone().slerp(qRest.clone().premultiply(basis(V(1, 0, 0), V(0, 1, 0))), .4)); put('head', dS.clone().slerp(qRest.clone().premultiply(basis(V(1, 0, 0), V(0, 1, 0))), .75));
    let low = 9; for (const s of ['l', 'r']) { let D = null, y = 0; for (const [a, b, p, c] of LIMBS) { if (a === 'upperarm') D = dS.clone(); if (a === 'thigh') { D = dH.clone(); y = 0; } const t = J[c + s].clone().sub(J[p + s]); if (t.lengthSq() > 1e-5) { t.normalize(); const now = dir[a + s].clone().applyQuaternion(D); D = tQ.setFromUnitVectors(now, t).clone().multiply(D); } put(`${a}_${s}`, D); if (a === 'thigh' || a === 'calf') y += dir[a + s].clone().applyQuaternion(D).y * legs / 2; if (a === 'calf') low = Math.min(low, y); } put(`hand_${s}`, D ? W[`lowerarm_${s}`].clone().multiply(rest[`lowerarm_${s}`].clone().invert()) : dS); put(`foot_${s}`, dH.clone().slerp(basis(V(1, 0, 0), V(0, 1, 0)).multiply(qRest), .8)); }
    /* hands: the last limb worked on was the leg, so take each hand's turn from its own forearm */
    for (const s of ['l', 'r']) { const d = W[`lowerarm_${s}`].clone().multiply(rest[`lowerarm_${s}`].clone().invert()); put(`hand_${s}`, d); }
    tx = x; ty = foot0 - low + (hip0.y - foot0 - legs); for (const n in W) want[n] = W[n];
  }
  const inv = Q(), pw = Q(); const chain = []; m.traverse(b => { if (b.isBone) chain.push(b); });
  function update(dt, speed = 16) {
    if (!want.pelvis) return; const k = fresh ? 1 : 1 - Math.exp(-dt * speed); fresh = false; px += (tx - px) * k; py += (ty - py) * k; const world = new Map();
    for (const b of chain) { const n = nick(b); pw.copy(world.get(b.parent) || root); if (want[n]) { cur[n] ||= want[n].clone(); cur[n].slerp(want[n], k); b.quaternion.copy(inv.copy(pw).invert().multiply(cur[n])); world.set(b, cur[n].clone()); } else world.set(b, pw.clone().multiply(b.quaternion)); }
    if (B.pelvis) { const p = V(hip0.x + px, py, hip0.z); B.pelvis.parent.worldToLocal(p.applyMatrix4(o.matrixWorld)); B.pelvis.position.copy(p); }
  }
  const at = V(); return { o, pose, update, hand: s => { o.updateMatrixWorld(true); const a = V().setFromMatrixPosition(B[`hand_${s}`].matrixWorld), b = V().setFromMatrixPosition(B[`middle_02_${s}`]?.matrixWorld || B[`hand_${s}`].matrixWorld); return at.copy(a).lerp(b, .8); }, reset() { fresh = true; }, tint(c) { m.traverse(q => { if (q.isMesh) q.material.emissive.set(c); }); } };
}
/* tracker points to figure points. wl: metres around the hips, not mirrored. */
const ID = { shl: 11, shr: 12, ell: 13, elr: 14, wrl: 15, wrr: 16, hpl: 23, hpr: 24, knl: 25, knr: 26, anl: 27, anr: 28 };
export function fromTracker(wl, lm) {
  const J = {}; for (const k in ID) { const p = wl[ID[k]]; J[k] = V(-p.x, -p.y, p.z * .8); }
  const see = i => (lm[i].visibility ?? 1) > .5 && lm[i].y < 1.03; if (!(see(23) && see(24))) { J.hpl.set(-.1, 0, 0); J.hpr.set(.1, 0, 0); }
  for (const [h, k, a, s] of [['hpl', 'knl', 'anl', 25], ['hpr', 'knr', 'anr', 26]]) if (!see(s) || !see(s + 2)) { J[k] = J[h].clone().add(V(h === 'hpl' ? -.02 : .02, -.42, -.02)); J[a] = J[k].clone().add(V(0, -.42, .03)); } return J;
}
/* the demonstration: where the bowling hand is through the move, measured from its shoulder */
const HAND = { chest: [-.13, -.2, -.27], low: [.06, -.54, .02], back: [.1, -.4, .36], front: [.03, -.12, -.52], up: [.0, .22, -.46], curl: [-.36, .2, -.36], across: [-.22, .2, -.44], out: [.24, .2, -.44] };
export const TIMES = { chest: 0, hold: 1.1, low: 1.5, back: 1.95, low2: 2.3, front: 2.52, up: 2.72, end: 3.6, total: 4.6 };
const T = TIMES, ease = (t, a, b) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const clampT = (v, a, b) => Math.max(a, Math.min(b, v));
export function demo(t, kind = 'swing', side = 1) {
  /* side 1 right-handed, -1 left-handed: built right-handed, then mirrored */
  const mixv = (a, b, k) => V(...a).lerp(V(...b), k); let h, two = 0, slide = 0, bend = 0, x = 0, step = 0;
  if (kind === 'stand') { h = V(.07, -.5, .03).add(V(.01 * Math.sin(t * 1.6), 0, 0)); }
  else if (kind === 'line') { const p = t % 4.4; x = .5 * (ease(p, .2, 1) - 2 * ease(p, 1.5, 2.5) + ease(p, 3.1, 3.9)); step = Math.abs(Math.sin(t * 7)) * (Math.abs(x) > .02 && Math.abs(x) < .48 ? 1 : 0); h = V(.07, -.5, .03); }
  else if (kind === 'hold') { const p = t % 3.4; two = ease(p, .3, .9) - ease(p, 2.8, 3.3); h = mixv([.07, -.5, .03], HAND.chest, two); }
  else if (kind === 'point') { const p = t % 4.2, k = ease(p, .3, .9) - ease(p, 3.5, 4.1), s = Math.sin(clampT(p - 1.1, 0, 2.2) * 2.85); h = mixv([.07, -.5, .03], [.14 + .16 * s, .06 + .05 * s, -.34], k); }
  else { const p = t % T.total, end = kind === 'left' ? HAND.across : kind === 'right' ? HAND.out : HAND.up, side_ = kind === 'left' ? -.1 : kind === 'right' ? .1 : 0; h = mixv(HAND.chest, HAND.low, ease(p, T.hold, T.low)); if (p > T.low) h = mixv(HAND.low, HAND.back, ease(p, T.low, T.back)); if (p > T.back) h = mixv(HAND.back, HAND.low, ease(p, T.back, T.low2)); if (p > T.low2) h = mixv(HAND.low, [HAND.front[0] + side_, HAND.front[1], HAND.front[2]], (p - T.low2) / (T.front - T.low2)); if (p > T.front) h = mixv([HAND.front[0] + side_, HAND.front[1], HAND.front[2]], end, ease(p, T.front, T.up)); if (kind === 'curl' && p > T.front - .02) h = mixv(HAND.front, HAND.curl, ease(p, T.front - .02, T.front + .26)); if (p > T.end) h = h.clone().lerp(V(...HAND.chest), ease(p, T.end, T.total)); two = p < T.end ? 1 - ease(p, T.hold - .05, T.hold + .3) : ease(p, T.end, T.total); slide = ease(p, T.back, T.front) - ease(p, T.end, T.total); bend = ease(p, T.low, T.low2) - ease(p, T.up, T.end); }
  const lean = .22 * bend, sy = 1.42 - .12 * bend, hy = .95 - .1 * bend, J = { hpr: V(.1, hy, 0), hpl: V(-.1, hy, -.02), shr: V(.18, sy, -lean + .05 * bend), shl: V(-.18, sy, -lean - .05 * bend) }; J.wrr = J.shr.clone().add(h);
  const elbow = (s, w, pole) => { const d = w.clone().sub(s), L = Math.min(.555, d.length()), a = .29, b = .27, c = (a * a - b * b + L * L) / (2 * L), r = Math.sqrt(Math.max(0, a * a - c * c)); d.normalize(); const q = pole.clone().sub(d.clone().multiplyScalar(pole.dot(d))).normalize(); return s.clone().add(d.multiplyScalar(c)).add(q.multiplyScalar(r)); };
  J.elr = elbow(J.shr, J.wrr, V(.35, -.6, .7)); J.wrl = J.shl.clone().add(V(-.1 - .22 * bend, -.49 + .2 * bend, -.05 + .1 * bend)); /* the free hand holds the ball too, until the swing starts */ if (two) J.wrl.lerp(J.wrr.clone().add(V(-.17, -.02, .01)), two); J.ell = elbow(J.shl, J.wrl, V(-.5, 0, .8).lerp(V(-.35, -.6, .7), two));
  J.anl = V(-.11, .08 + .05 * step, -.05 - .36 * slide); J.anr = V(.11 - .1 * slide, .08 + .1 * slide, .02 + .42 * slide); const knee = (h_, a_) => { const d = a_.clone().sub(h_), L = Math.min(.865, d.length()), c = L / 2, r = Math.sqrt(Math.max(0, .44 * .44 - c * c)); d.normalize(); const q = V(0, 0, -1).sub(d.clone().multiplyScalar(-d.z)).normalize(); return h_.clone().add(d.multiplyScalar(c)).add(q.multiplyScalar(r)); }; J.knl = knee(J.hpl, J.anl); J.knr = knee(J.hpr, J.anr);
  if (side < 0) { const M = {}; for (const k in J) { const v = J[k].clone(); v.x *= -1; M[k.slice(0, 2) + (k[2] === 'l' ? 'r' : 'l')] = v; } return { J: M, x: -x }; } return { J, x };
}
/* the same demonstration as tracker samples, so a test can prove the shown move really throws a ball */
export function demoSample(t, kind, side = 1) { const { J } = demo(t, kind, side), w = side > 0 ? J.wrr : J.wrl, hy = (J.hpl.y + J.hpr.y) / 2, sy = (J.shl.y + J.shr.y) / 2; return { t, x: w.x, up: w.y - hy, torso: sy - hy }; }
/* the same again as whole tracker pictures: lm in the picture, wl in metres. dist: metres to the camera, x0: how far to the player's right */
export function demoPicture(t, kind, side = 1, { dist = 2, asp = 16 / 9, x0 = 0, fov = 1 } = {}) {
  const { J, x } = demo(t, kind, side), hy = (J.hpl.y + J.hpr.y) / 2, lm = Array.from({ length: 33 }, () => ({ x: .5, y: .5, visibility: 0 })), wl = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 })), k = 1 / (dist * fov); J.no = new THREE.Vector3((J.shl.x + J.shr.x) / 2, (J.shl.y + J.shr.y) / 2 + .24, -.1);
  for (const [n, i] of Object.entries({ ...ID, no: 0 })) { const q = J[n]; wl[i] = { x: -q.x, y: -(q.y - hy), z: q.z / .8 }; const y = .42 - (q.y - 1.42) * k; lm[i] = { x: .5 - (q.x + x + x0) * k / asp, y, visibility: y > 1.02 ? .1 : 1 }; }
  return { lm, wl };
}
