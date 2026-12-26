/* Lane, ball and pin physics on Bullet (lib/ammo.wasm, zlib licence). Metres, seconds, kilograms.
   Lane runs toward -z, foul line at z=0, +x is the player's right. */
export const LANE_HALF = 0.5334, HEAD_Z = -22, BALL_R = 0.108, PIN_H = 0.381;
const SP = 0.3048, ROW = 0.264, IN = 0.0254, MP = 1.53, DECK = HEAD_Z - 1.0;
/* regulation pin outline: height, diameter (inches) */
const OUT = [[0, 2.03], [.75, 2.828], [2.25, 3.906], [3.375, 4.51], [4.5, 4.766], [5.875, 4.563], [7.25, 3.703], [8.625, 2.472], [9.375, 1.965], [10, 1.797], [10.875, 1.87], [11.75, 2.094], [12.625, 2.406], [13.5, 2.547], [14.2, 2.2], [14.7, 1.45], [15, .3]];
/* feel: bounce of pins, ball and side walls, pin grip, spin drag, rolling drag, extra drag once a pin is lying down (slide, spin) */
export const TUNE = { pin: .4, ball: .5, side: .3, grip: .15, spin: .25, roll: .004, lieV: .9, lieW: .995, mass: 5.2, rack: .006, air: .04, fat: 1 };
let A, tv, tq, tr;
export async function load(factory) { A = await factory(); tv = new A.btVector3(0, 0, 0); tq = new A.btQuaternion(0, 0, 0, 1); tr = new A.btTransform(); }
const V = (x, y, z) => { tv.setValue(x, y, z); return tv; };
export const RAKE_Z = HEAD_Z + .28;
export function pinSpots() {
  const a = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) a.push([(i - r / 2) * SP, HEAD_Z - r * ROW]);
  return a;
}
/* the bonus lane: 100 pins, 10 staggered rows of 10 */
export const WIDE = { half: 1.75, sp: .31, row: .27 };
export function bonusSpots() { const a = []; for (let r = 0; r < 10; r++) for (let i = 0; i < 10; i++) a.push([(i - 4.5 + (r % 2 ? .25 : -.25)) * WIDE.sp, HEAD_Z + 1.7 - r * WIDE.row]); return a; }
/* balance point and inertia of the solid pin, from its outline */
const PIN = (() => {
  let m = 0, my = 0, iy = 0, ix = 0; const rad = h => { let i = 1; while (OUT[i][0] < h) i++; const [a, b] = [OUT[i - 1], OUT[i]]; return (b[1] * (h - a[0]) + a[1] * (b[0] - h)) / (b[0] - a[0]) / 2 * IN; };
  const N = 600, dh = 15 / N; for (let i = 0; i < N; i++) { const h = (i + .5) * dh, r2 = rad(h) ** 2, y = h * IN; m += r2; my += r2 * y; iy += r2 * r2 / 2; ix += r2 * (r2 / 4 + y * y); }
  const cg = my / m; return { cg, iy: MP * iy / m, ix: MP * (ix / m - cg * cg) };
})();
export const PIN_CG = PIN.cg;
function body(w, shape, m, x, y, z, inertia, rest, fric) {
  tr.setIdentity(); tr.setOrigin(V(x, y, z)); const ms = new A.btDefaultMotionState(tr), I = new A.btVector3(...inertia), ci = new A.btRigidBodyConstructionInfo(m, ms, shape, I), b = new A.btRigidBody(ci);
  b.setRestitution(rest); b.setFriction(fric); A.destroy(ci); A.destroy(I); return b;
}
function box(w, x, y, z, sx, sy, sz, rest, fric, rz = 0) {
  const s = new A.btBoxShape(V(sx / 2, sy / 2, sz / 2)); s.setMargin(.002); const b = body(w, s, 0, x, y, z, [0, 0, 0], rest, fric);
  if (rz) { tr.setIdentity(); tr.setOrigin(V(x, y, z)); tq.setValue(0, 0, Math.sin(rz / 2), Math.cos(rz / 2)); tr.setRotation(tq); b.setWorldTransform(tr); }
  w.dyn.addRigidBody(b); return b;
}
export function makeWorld(rand = Math.random, wide = false) {
  const cfg = new A.btDefaultCollisionConfiguration(), dyn = new A.btDiscreteDynamicsWorld(new A.btCollisionDispatcher(cfg), new A.btDbvtBroadphase(), new A.btSequentialImpulseConstraintSolver(), cfg);
  dyn.setGravity(V(0, -9.81, 0));
  const w = { dyn, rand, t: 0, hitT: 0, hits: [], falls: [], ball: null, pins: [], wide, half: wide ? WIDE.half : LANE_HALF };
  /* the lane and pin deck, gutters, side boards and the pit with its hanging cushion */
  const len = -DECK + 1.5, mid = 1.5 - len / 2, H = w.half, KB = wide ? H + .02 : .813;
  box(w, 0, -.1, mid, H * 2, .2, len, .45, .4);
  for (const s of [-1, 1]) {
    box(w, s * (H + .125), -.135, mid, .25, .1, len, .2, .4);
    box(w, s * (H + .035), -.075, mid, .12, .02, len, .2, .4, -s * .7); box(w, s * (H + .215), -.075, mid, .12, .02, len, .2, .4, s * .7);
    box(w, s * (H + .25 + .15), 0, .2 - (-HEAD_Z - .2) / 2, .3, .2, -HEAD_Z - .2, .4, .3);
    box(w, s * (KB + .1), .3, HEAD_Z + (wide ? .35 : -.75), .2, 1.6, wide ? 4.8 : 2.4, TUNE.side, .3);
  }
  box(w, 0, -.55, DECK - .5, 2 * KB + .4, .1, 1.2, .1, .8); box(w, 0, .3, DECK - .82, 2 * KB + .4, 1.8, .1, .08, .7); box(w, 0, .85, HEAD_Z + .1, 2 * KB + .4, .1, 4.4, .2, .4);
  /* pin: body and head as two solid hulls around the balance point */
  const comp = new A.btCompoundShape(); tr.setIdentity();
  for (const [a, b] of [[0, 9], [9, OUT.length - 1]]) { const h = new A.btConvexHullShape(), n = wide ? 10 : 20; h.setMargin(.0015); for (let i = a; i <= b; i++) for (let k = 0; k < n; k++) { const t = k / n * 2 * Math.PI, r = Math.max(.001, OUT[i][1] / 2 * IN - .0015); h.addPoint(V(Math.cos(t) * r, Math.min(PIN_H - .0015, Math.max(.0015, OUT[i][0] * IN)) - PIN.cg, Math.sin(t) * r), true); } comp.addChildShape(tr, h); }
  w.pins = (wide ? bonusSpots() : pinSpots()).map(([x, z], id) => { const b = body(w, comp, MP, x, PIN.cg, z, [PIN.ix, PIN.iy, PIN.ix], wide ? .6 : TUNE.pin, wide ? .5 : TUNE.grip); b.setDamping(TUNE.air, TUNE.spin); b.setRollingFriction(TUNE.roll); if (!wide) { b.setCcdMotionThreshold(.03); b.setCcdSweptSphereRadius(.025); } return { id, hx: x, hz: z, b, inWorld: false, x, y: 0, z, q: [0, 0, 0, 1], up: 1, down: false, gone: false, lift: 0, v: [0, 0, 0] }; });
  const BR = w.R = wide ? .23 : BALL_R, BM = w.M = wide ? 26 : TUNE.mass, bs = new A.btSphereShape(BR), Ib = .4 * BM * BR ** 2; w.bb = body(w, bs, BM, 0, BR, 0, [Ib, Ib, Ib], TUNE.ball, .25); w.bb.setCcdMotionThreshold(.05); w.bb.setCcdSweptSphereRadius(.08);
  const rs = new A.btBoxShape(V(wide ? KB - .02 : .79, .11, .02)); w.rake = body(w, rs, 0, 0, 2, HEAD_Z + .4, [0, 0, 0], .1, .4); w.rake.setCollisionFlags(w.rake.getCollisionFlags() | 2); w.rake.setActivationState(4); w.rakeAt = { y: 2, z: HEAD_Z + .4 }; dyn.addRigidBody(w.rake);
  resetPins(w); return w;
}
function place(w, p, x, z) {
  const b = p.b; tr.setIdentity(); tr.setOrigin(V(x, PIN.cg + .0005, z)); b.setWorldTransform(tr); b.getMotionState().setWorldTransform(tr); b.setLinearVelocity(V(0, 0, 0)); b.setAngularVelocity(V(0, 0, 0)); b.clearForces();
  if (!p.inWorld) { w.dyn.addRigidBody(b); p.inWorld = true; } b.forceActivationState(1); b.activate(true); Object.assign(p, { x, z, y: 0, q: [0, 0, 0, 1], up: 1, down: false, gone: false, held: false, cx: x, cy: PIN.cg, cz: z, v: [0, 0, 0] });
}
function take(w, p) { if (p.inWorld) { w.dyn.removeRigidBody(p.b); p.inWorld = false; } }
/* each rack is set down a hair differently, as a real machine does */
const jog = w => w.wide ? 0 : (w.rand() - .5) * 2 * TUNE.rack;
export function resetPins(w) { rake(w, 1, RAKE_Z); for (const p of w.pins) place(w, p, p.hx + jog(w), p.hz + jog(w)); }
/* the pinsetter: lift what still stands, clear the rest, put the standing pins back where they stood */
export function pickUp(w) { for (const p of w.pins) if (!p.down && !p.gone) { take(w, p); p.held = true; p.q = [0, 0, 0, 1]; } }
export function clearDeck(w) { for (const p of w.pins) if (!p.held) { take(w, p); p.gone = true; } }
/* wide lane: swept pins vanish once they are past the deck */
export function intoPit(w) { for (const p of w.pins) if (p.inWorld && !p.held && p.cz < DECK) { take(w, p); p.gone = true; } }
export function newRack(w) { for (const p of w.pins) { take(w, p); Object.assign(p, { held: true, gone: false, down: false, up: 1, x: p.hx + jog(w), z: p.hz + jog(w), y: 0, q: [0, 0, 0, 1] }); } }
export function putDown(w) { for (const p of w.pins) if (p.held) { p.held = false; place(w, p, p.x, p.z); } }
/* pins lying in the gutters are below the bar: they get carried back with it */
export function drag(w, z) { for (const p of w.pins) if (p.inWorld && !p.held && p.cz > z - .05) { const v = p.b.getLinearVelocity(); p.b.activate(true); p.b.setLinearVelocity(V(v.x() * .8, v.y(), -3.4)); } }
export function rake(w, y, z) { w.rakeAt = { y, z }; tr.setIdentity(); tr.setOrigin(V(0, y, z)); w.rake.getMotionState().setWorldTransform(tr); }
export function removeBall(w) { if (w.ball) { if (w.ball.inWorld) w.dyn.removeRigidBody(w.bb); w.ball = null; } }
export function throwBall(w, { x = 0, angle = 0, speed = 8, hook = 0 }) {
  removeBall(w); const a = angle * Math.PI / 180, vx = Math.sin(a) * speed, vz = -Math.cos(a) * speed, b = w.bb;
  tr.setIdentity(); tr.setOrigin(V(x, w.R, 0)); b.setWorldTransform(tr); b.getMotionState().setWorldTransform(tr); w.dyn.addRigidBody(b); b.forceActivationState(4); b.clearForces(); b.setLinearVelocity(V(vx, 0, vz)); b.setAngularVelocity(V(vz / w.R, 0, -vx / w.R));
  w.ball = { x, y: w.R, z: 0, vx, vz, hook, q: [0, 0, 0, 1], gutter: 0, done: false, inWorld: true }; w.t = 0; w.hitT = 0; w.hits.length = w.falls.length = 0; w.still = 0;
}
export function step(w, dt) {
  w.t += dt; const b = w.ball, B = w.bb;
  if (b && b.inWorld && !b.gutter && b.z < HEAD_Z * .35 && b.z > HEAD_Z + .1 && b.hook) B.applyCentralForce(V(b.hook * .3957 * w.M, 0, 0));
  w.dyn.stepSimulation(dt, 0);
  if (b && b.inWorld) {
    const t = B.getWorldTransform(), o = t.getOrigin(), q = t.getRotation(), v = B.getLinearVelocity(); b.x = o.x(); b.y = o.y(); b.z = o.z(); b.q = [q.x(), q.y(), q.z(), q.w()]; b.vx = v.x(); b.vz = v.z();
    if (!b.gutter && b.z > HEAD_Z - 1 && !w.wide && Math.abs(b.x) > w.half) { b.gutter = Math.sign(b.x); w.hits.push(-1); if (!w.hitT && b.z > HEAD_Z + .3) b.lost = true; }
    if (b.z > DECK && b.z < -.5 && b.vz > -1.6) B.setLinearVelocity(V(b.vx, v.y(), -1.6)); /* never lets the ball stall on the lane */
    if (b.z < DECK - .12 || w.t > 18) { if (!b.done) { b.done = true; b.doneT = w.t; if (!w.hitT) w.hitT = w.t; } if (b.y < -.3 || w.t > 18 || w.t - b.doneT > .8) { w.dyn.removeRigidBody(B); b.inWorld = false; } }
  }
  let move = 0;
  for (const p of w.pins) {
    if (!p.inWorld) continue; const t = p.b.getWorldTransform(), o = t.getOrigin(), q = t.getRotation(), v = p.b.getLinearVelocity(), n = p.b.getAngularVelocity();
    const x = q.x(), y = q.y(), z = q.z(), s = q.w(), ux = 2 * (x * y - s * z), uy = 1 - 2 * (x * x + z * z), uz = 2 * (y * z + s * x);
    p.q = [x, y, z, s]; p.up = uy; p.cx = o.x(); p.cy = o.y(); p.cz = o.z(); p.x = o.x() - ux * PIN.cg; p.y = o.y() - uy * PIN.cg; p.z = o.z() - uz * PIN.cg;
    const lie = uy < .4 && p.y < .16 && p.y > -.1; if (lie !== p.lie) { p.lie = lie; if (lie && w.t > .1) w.falls.push(o.x()); p.b.setDamping(lie ? TUNE.lieV : TUNE.air, lie ? TUNE.lieW : TUNE.spin); }
    const a = [v.x(), v.y(), v.z()], dv = Math.hypot(a[0] - p.v[0], a[1] - p.v[1], a[2] - p.v[2]); p.v = a; if (dv > .35 && w.t > .1) { w.hits.push(dv); if (!w.hitT) w.hitT = w.t; }
    if (o.y() > -.2) move = Math.max(move, Math.hypot(...a), .06 * Math.hypot(n.x(), n.y(), n.z()));
  }
  w.still = move < .035 ? (w.still || 0) + dt : 0;
}
const stands = p => p.up > .96 && p.y > -.03 && p.y < .06;
/* a pin only counts as down once everything has stopped moving */
export function dispose(w) { for (const p of w.pins) take(w, p); removeBall(w); }
export function judge(w) { let n = 0; for (const p of w.pins) { if (p.gone) continue; p.down = !stands(p); if (!p.down) n++; } return n; }
export const looksUp = p => !p.gone && !p.down && p.up > .8 && p.y > -.05;
export function settled(w) { if (!w.ball || !w.ball.done) return false; const s = w.t - Math.max(w.hitT, w.ball.doneT); return s > 5 || s > .7 && w.still > .25; }
export const standing = w => w.pins.filter(p => !p.down && !p.gone).length;
