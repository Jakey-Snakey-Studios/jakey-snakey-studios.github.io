// Knuckle Row live fighters: Meshy models on Mixamo skeletons, drawn in 3D between the street and the effects.
// The game logic stays 2D; this draws each fighter at its screen spot with the same camera angle the sprites had.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from '../lib/jsm/loaders/DRACOLoader.js';
// 0.18.2: the robots ship Draco-compressed (decoder bundled in lib/draco, no CDN)
const DRACO = new DRACOLoader().setDecoderPath('lib/draco/').setDecoderConfig({ type: 'wasm' });
import { RoomEnvironment } from '../lib/jsm/environments/RoomEnvironment.js';

const PITCH = THREE.MathUtils.degToRad(13), YAW = THREE.MathUtils.degToRad(70), BLEND = 0.09;
let renderer, scene, camera, W = 640, H = 360, sun, floor;
const MODELS = {}, POOL = {}, LIVE = new Map(), TC = new THREE.Color();

function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;
  camera = new THREE.OrthographicCamera(0, W, 0, -H, -3000, 3000);
  // night street: warm sodium key from upper left and front, cyan neon rim from behind right, cool fill
  const key = new THREE.DirectionalLight(0xffa05a, 3.4); key.position.set(-0.8, 1.0, 0.9);
  const rim = new THREE.DirectionalLight(0x4fd0ff, 4.2); rim.position.set(1.0, 0.55, -0.8);
  const rim2 = new THREE.DirectionalLight(0xff7a4a, 1.6); rim2.position.set(-1.0, 0.3, -0.7);
  const fill = new THREE.DirectionalLight(0xb8c0dc, 0.9); fill.position.set(0.2, 0.2, 1);
  scene.add(key, rim, rim2, fill, new THREE.HemisphereLight(0x5a6680, 0x1c140e, 0.55));
  // Floor shadows: the pit's overhead floodlights throw each robot's real silhouette onto the floor. The light adds no light
  // (intensity 0); it only casts. The floor is an invisible plane at the robots' feet that shows nothing but shadow.
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun = new THREE.DirectionalLight(0xffffff, 0); sun.castShadow = true;
  const touch = matchMedia('(pointer: coarse)').matches; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
  sun.shadow.radius = 4; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.5;
  scene.add(sun, sun.target);
  floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: 0x0a0604, opacity: 0.62, depthWrite: false }));
  floor.receiveShadow = true; floor.renderOrder = -1; floor.rotation.x = PITCH - Math.PI / 2; scene.add(floor);
}
// where the light sits: overhead and a little in front of the pit, from the left, so shadows fall back and to the right
const SUN = new THREE.Vector3(-0.42, 1, 0.55).normalize();
function placeSun() {
  if (!sun) return;
  const span = Math.max(W, H) * 1.3, cx = W / 2, cy = -H / 2;
  sun.target.position.set(cx, cy, 0); sun.position.set(cx + SUN.x * 2000, cy + SUN.y * 2000, SUN.z * 2000);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 5000 });
  sun.shadow.camera.updateProjectionMatrix(); sun.target.updateMatrixWorld();
  floor.scale.set(W * 4, 6000, 1);
}
function resize(w, h, r) {
  W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * r), Math.round(h * r), false);
  camera.left = 0; camera.right = w; camera.top = 0; camera.bottom = -h; camera.updateProjectionMatrix();
  placeSun();
}
async function load(name, url) {
  const g = await new GLTFLoader().setDRACOLoader(DRACO).loadAsync(url);
  const clips = {}; for (const c of g.animations) {
    // body moves come from the clip; only the hips may travel (bone lengths stay the wearer's own)
    c.tracks = c.tracks.filter(t => !t.name.endsWith('.scale') && (!t.name.endsWith('.position') || /Hips\.position$/.test(t.name)));
    clips[c.name] = c;
  }
  // the sole: how far the toe joints sit above the bottom of the feet in the model's rest pose
  g.scene.updateMatrixWorld(true);
  let toeY = Infinity, minY = Infinity;
  g.scene.traverse(o => {
    if (o.isBone && /(Left|Right)(ToeBase|Foot)$/.test(o.name)) toeY = Math.min(toeY, V.setFromMatrixPosition(o.matrixWorld).y);
    if (o.isSkinnedMesh) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) minY = Math.min(minY, V.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).y); }
  });
  const sole = isFinite(toeY) && isFinite(minY) ? Math.max(0, toeY - minY) : 0;
  g.scene.traverse(o => {
    if (o.isSkinnedMesh) fixUnweighted(o);
    if (o.isMesh) {
      o.frustumCulled = false;
      const m = o.material; if (m) { m.envMapIntensity = 0.6; if (m.map) m.map.anisotropy = 4; cavity(m); }
    }
  });
  MODELS[name] = { scene: g.scene, clips, sole }; POOL[name] = [];
}
// A few vertices of a Meshy model can come with no skin weights; the exporter pins them to a "neutral" bone that never
// moves, so they get left behind and stretch into spikes. Give each one the weights of its nearest properly weighted vertex.
function fixUnweighted(mesh) {
  const bones = mesh.skeleton.bones, nb = bones.findIndex(b => /neutral/i.test(b.name)); if (nb < 0) return;
  const g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = P.count;
  const onNeutral = i => { for (let j = 0; j < 4; j++) if (SI.getComponent(i, j) === nb && SW.getComponent(i, j) > 0.01) return true; return false; };
  const bad = [], good = [];
  for (let i = 0; i < n; i++) (onNeutral(i) ? bad : good).push(i);
  for (const i of bad) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let best = -1, bd = Infinity;
    for (const k of good) { const d = (P.getX(k) - x) ** 2 + (P.getY(k) - y) ** 2 + (P.getZ(k) - z) ** 2; if (d < bd) { bd = d; best = k; } }
    if (best < 0) continue;
    for (let j = 0; j < 4; j++) { SI.setComponent(i, j, SI.getComponent(best, j)); SW.setComponent(i, j, SW.getComponent(best, j)); }
  }
  SI.needsUpdate = SW.needsUpdate = true;
}
// the inside of the armour shell: where a plate has been torn off, the faces seen from inside are a dark cavity
function cavity(m) {
  m.side = THREE.DoubleSide;
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
    '#include <dithering_fragment>\n if (!gl_FrontFacing) gl_FragColor.rgb = gl_FragColor.rgb * 0.18 + vec3(0.20, 0.06, 0.015);'); };
  m.customProgramCacheKey = () => 'cavity';
}
function cloneSkinned(src) {
  const map = new Map(), out = src.clone(true);
  const a = [], b = []; src.traverse(o => a.push(o)); out.traverse(o => b.push(o)); a.forEach((o, i) => map.set(b[i], o));
  const bones = {}; out.traverse(o => { if (o.isBone) bones[o.name] = o; });
  out.traverse(o => {
    if (o.isMesh) o.castShadow = true;
    if (!o.isSkinnedMesh) return;
    const s = map.get(o);
    o.bind(new THREE.Skeleton(s.skeleton.bones.map(x => bones[x.name]), s.skeleton.boneInverses), s.bindMatrix);
    o.material = o.material.clone(); cavity(o.material);
    const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(s.geometry.attributes)) g.setAttribute(n, a);
    g.setIndex(new THREE.BufferAttribute(s.geometry.index.array.slice(), 1)); o.geometry = g; o.userData.src = s.geometry;
  });
  return out;
}
function make(name) {
  const M = MODELS[name], model = cloneSkinned(M.scene);
  const root = new THREE.Group(), flip = new THREE.Group(), pitch = new THREE.Group(), yaw = new THREE.Group();
  pitch.rotation.x = PITCH; yaw.rotation.y = YAW;
  root.add(flip); flip.add(pitch); pitch.add(yaw); yaw.add(model); scene.add(root);
  const mats = []; model.traverse(o => { if (o.isMesh) mats.push(o.material); });
  const base = mats.map(m => m.color.clone()), maps = mats.map(m => m.map);
  let skinned = null; model.traverse(o => { if (o.isSkinnedMesh && !skinned) skinned = o; });
  const feet = []; model.traverse(o => { if (o.isBone && /(Left|Right)(ToeBase|Foot)$/.test(o.name)) feet.push(o); });
  return { name, root, flip, pitch, yaw, model, skinned, feet, baseY: model.position.y, lift: 0, footX: null, torn: new Set(), face: 0, turnP: 1, mats, base, maps, skin: null, mixer: new THREE.AnimationMixer(model), acts: {}, cur: null, curT: 0, prev: null, prevT: 0, bt: 1, tint: null };
}
// outfit textures for thug types, loaded once and shared
const SKINS = {};
function skinTex(url) {
  if (!SKINS[url]) { const t = new THREE.TextureLoader().load(url); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; SKINS[url] = t; }
  return SKINS[url];
}
function act(I, clip) {
  if (!I.acts[clip]) { const a = I.mixer.clipAction(MODELS[I.name].clips[clip]); a.play(); a.setEffectiveWeight(0); I.acts[clip] = a; }
  return I.acts[clip];
}
// items: [{key, spr, clip, t, x, y, depth, s, face, alpha, tint:[r,g,b]}]  x,y,s already in screen units
function frame(items, dt) {
  const seen = new Set();
  for (const it of items) {
    let I = LIVE.get(it.key);
    if (!I || I.name !== it.spr) { if (I) { I.root.visible = false; repair(I); POOL[I.name].push(I); } I = POOL[it.spr].pop() || prewarm(make(it.spr)); I.cur = null; I.bt = 1; LIVE.set(it.key, I); }
    seen.add(it.key); I.root.visible = true;
    if (I.cur !== it.clip) {
      if (I.cur) { I.prev = I.cur; I.prevT = I.curT; I.bt = 0; } else { I.prev = null; I.bt = 1; }
      I.cur = it.clip;
    }
    I.curT = it.t; I.bt = Math.min(1, I.bt + dt / (it.blend || BLEND));
    for (const [n, a] of Object.entries(I.acts)) a.setEffectiveWeight(0);
    const a = act(I, it.clip); a.time = it.t; a.setEffectiveWeight(I.prev ? I.bt : 1);
    if (I.prev && I.bt < 1 && I.prev !== it.clip) { const p = act(I, I.prev); p.time = I.prevT; p.setEffectiveWeight(1 - I.bt); } else I.prev = null;
    I.mixer.update(0);
    I.root.position.set(it.x, -it.y, it.depth); I.root.scale.setScalar(it.s);
    // a giant turns round: it swings to face the camera, swaps sides there, then swings out the other way
    if (!I.face) { I.face = it.face; I.turnP = 1; }
    if (it.face !== I.face && I.turnP >= 1) { I.from = I.face; I.face = it.face; I.turnP = 0; }
    else if (it.face !== I.face) { I.face = it.face; I.from = -it.face; I.turnP = 1 - I.turnP; }
    I.turnP = Math.min(1, I.turnP + dt / (it.turn || 0.16));
    const tp = I.turnP, ease = tp < 0.5 ? 1 - 2 * tp : 2 * tp - 1;
    I.flip.scale.x = (tp < 0.5 ? I.from : I.face) < 0 ? -1 : 1; I.yaw.rotation.y = YAW * ease;
    const bulk = it.bulk || 1; I.model.scale.set(bulk, 1, bulk);
    plant(I, it, dt);
    if (I.skin !== it.skin) { I.skin = it.skin; I.mats.forEach((m, i) => { m.map = it.skin ? skinTex(it.skin) : I.maps[i]; m.needsUpdate = true; }); }
    const al = it.alpha == null ? 1 : it.alpha, tc = it.tint ? TC.setRGB(it.tint[0], it.tint[1], it.tint[2]) : null;
    I.mats.forEach((m, i) => {
      m.transparent = al < 0.999; m.opacity = al;
      m.color.copy(I.base[i]); if (tc) m.color.multiply(tc);
    });
  }
  for (const [k, I] of LIVE) if (!seen.has(k)) { I.root.visible = false; repair(I); POOL[I.name].push(I); LIVE.delete(k); }
  debrisUpdate(Math.min(dt, 0.05));
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- feet on the floor
// A Mixamo pose doesn't always stand on its origin: crouches, guards and lunges leave the feet hovering or sunk.
// While a robot is on the ground, find its lowest sole in this exact pose and settle the body so that foot is on the floor.
const IP = new THREE.Matrix4();
function plant(I, it, dt) {
  I.model.position.y = I.baseY + I.lift;
  I.root.updateMatrixWorld(true);
  IP.copy(I.pitch.matrixWorld).invert();
  let low = Infinity, sx = 0, n = 0;
  for (const b of I.feet) { V.setFromMatrixPosition(b.matrixWorld); sx += V.x; n++; V.applyMatrix4(IP); low = Math.min(low, V.y); }
  if (n) I.footX = sx / n;
  if (!n || !isFinite(low)) return;
  const sole = MODELS[I.name].sole, err = low - sole;                        // > 0: floating, < 0: sunk into the floor
  if (!it.plant) return;                                                     // in the air or lying down: keep the last settle
  const want = THREE.MathUtils.clamp(I.lift - err, -0.6, 0.6);
  // snap down quickly (a landing), ease up gently
  const k = want < I.lift ? 30 : 18;
  I.lift += (want - I.lift) * Math.min(1, dt * k);
  I.model.position.y = I.baseY + I.lift;
}
function feetX(key) { const I = LIVE.get(key); return I && I.footX != null ? toGame(I.footX, 0).x : null; }

// ---------------------------------------------------------------- gait
// For a walk cycle played in place, the planted foot slides backwards at exactly the speed the robot should travel.
// Measure that, so the game can play the walk at the rate that keeps feet planted on the floor.
const GAIT = {};
function gait(name, clip) {
  const id = name + ':' + clip; if (GAIT[id] != null) return GAIT[id];
  const M = MODELS[name], C = M && M.clips[clip]; if (!C) return 0;
  const I = POOL[name].pop() || make(name); I.root.visible = false;
  const mixer = new THREE.AnimationMixer(I.model), a = mixer.clipAction(C); a.play();
  const bones = {}; I.model.traverse(o => { if (o.isBone) { const n = short(o); if (n === 'LeftToeBase' || n === 'RightToeBase' || n === 'LeftFoot' || n === 'RightFoot') bones[n] = o; } });
  const feet = [bones.LeftToeBase || bones.LeftFoot, bones.RightToeBase || bones.RightFoot].filter(Boolean);
  const N = 48, dur = C.duration, samples = feet.map(() => []);
  I.root.updateMatrixWorld(true); const inv = new THREE.Matrix4();
  for (let i = 0; i <= N; i++) {
    a.time = dur * i / N; mixer.update(0); I.model.updateMatrixWorld(true); inv.copy(I.model.matrixWorld).invert();
    feet.forEach((b, j) => samples[j].push(V.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv).clone()));
  }
  // a planted foot slides steadily backwards (-z) while the other swings forward: take the typical backward speed
  const back = [];
  for (const S of samples) for (let i = 1; i < S.length; i++) { const v = (S[i].z - S[i - 1].z) / (dur / N); if (v < 0) back.push(-v); }
  back.sort((x, y) => x - y); const sum = back.length ? back[Math.floor(back.length / 2)] : 0, cnt = back.length ? 1 : 0;
  mixer.stopAllAction(); mixer.uncacheRoot(I.model); POOL[name].push(I);
  return (GAIT[id] = cnt ? sum / cnt : 0);
}

// ---------------------------------------------------------------- damage: armour and limbs that tear off
// parts: which bones a piece hangs on, and whether it's an outer plate (the outermost shell only) or the whole limb
const PARTS = {
  shoulderL: { bones: ['LeftShoulder', 'LeftArm'], plate: 0.2 }, shoulderR: { bones: ['RightShoulder', 'RightArm'], plate: 0.2 },
  chest: { bones: ['Spine', 'Spine1', 'Spine2'], plate: 0.25, front: 1 }, back: { bones: ['Spine', 'Spine1', 'Spine2'], plate: 0.25, front: -1 },
  thighL: { bones: ['LeftUpLeg'], plate: 0.25 }, thighR: { bones: ['RightUpLeg'], plate: 0.25 }, forearmL: { bones: ['LeftForeArm'], plate: 0.25 }, forearmR: { bones: ['RightForeArm'], plate: 0.25 },
  head: { bones: ['Neck', 'Head', 'HeadTop_End'] },
  armL: { bones: ['LeftArm', 'LeftForeArm', 'LeftHand'], tree: 1 }, armR: { bones: ['RightArm', 'RightForeArm', 'RightHand'], tree: 1 },
};
const short = b => b.name.replace(/^mixamorig:?/, '');
let CAMS = { z: 1, vx: 0, vy: 0, floor: 322 };
const DEBRIS = [], V = new THREE.Vector3(), V2 = new THREE.Vector3();
// which triangles make up a part, worked out once per robot model
function partTris(I, part) {
  const M = MODELS[I.name]; M.parts = M.parts || {}; if (M.parts[part]) return M.parts[part];
  const mesh = I.skinned, g = mesh.userData.src, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, idx = g.index.array;
  const bones = mesh.skeleton.bones, def = PARTS[part];
  let want = new Set(bones.map((b, i) => def.bones.includes(short(b)) ? i : -1).filter(i => i >= 0));
  if (def.tree) for (const [i, b] of bones.entries()) { let p = b.parent; while (p) { if (p.isBone && def.bones.includes(short(p))) { want.add(i); break; } p = p.parent; } }
  const dom = v => { let bj = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = SW.getComponent(v, j); if (w > bw) { bw = w; bj = SI.getComponent(v, j); } } return bj; };
  // bone positions in the model's rest pose
  const bpos = bones.map((b, i) => new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()).applyMatrix4(mesh.bindMatrixInverse));
  const list = [], dist = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2], da = dom(a);
    const bone = da === dom(b) || da === dom(c) ? da : dom(b);
    if (!want.has(bone)) continue;
    V.set((P.getX(a) + P.getX(b) + P.getX(c)) / 3, (P.getY(a) + P.getY(b) + P.getY(c)) / 3, (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3);
    if (def.front && Math.sign(V.z - bpos[bone].z) !== def.front) continue;
    list.push(t); dist.push(V.distanceTo(bpos[bone]));
  }
  let out = list;
  if (def.plate) { const sorted = dist.slice().sort((x, y) => x - y), cut = sorted[Math.floor(sorted.length * def.plate)] || 0; out = list.filter((t, i) => dist[i] >= cut); }
  const main = bones.findIndex(b => short(b) === def.bones[def.bones.length > 2 && !def.tree ? 1 : 0]);
  return (M.parts[part] = { tris: out, bone: main >= 0 ? main : 0 });
}
function toGame(x, y) { return { x: (x - W / 2) / CAMS.z + CAMS.vx, y: (-y - H / 2) / CAMS.z + CAMS.vy }; }
// a joint's position in game units, for sparks and oil out of a wound
function joint(key, part) {
  const I = LIVE.get(key); if (!I) return null;
  const pt = partTris(I, part); I.model.updateMatrixWorld(true);
  V.setFromMatrixPosition(I.skinned.skeleton.bones[pt.bone].matrixWorld); return toGame(V.x, V.y);
}
// rip a part off: its triangles leave the robot and fly as a separate piece of textured armour
function tear(key, part, dir = 1, power = 1) {
  const I = LIVE.get(key); if (!I || I.torn.has(part)) return null;
  const pt = partTris(I, part), mesh = I.skinned, idx = mesh.geometry.index, arr = idx.array;
  const live = pt.tris.filter(t => !(arr[t] === 0 && arr[t + 1] === 0 && arr[t + 2] === 0));
  if (live.length < 12) return null;
  I.torn.add(part);
  I.model.updateMatrixWorld(true); mesh.skeleton.update();
  const src = mesh.userData.src, UV = src.attributes.uv, pos = new Float32Array(live.length * 9), uv = new Float32Array(live.length * 6);
  const C = new THREE.Vector3(); let k = 0;
  for (const t of live) for (let j = 0; j < 3; j++) {
    const v = arr[t + j]; mesh.getVertexPosition(v, V2); V2.applyMatrix4(mesh.matrixWorld);
    pos[k * 3] = V2.x; pos[k * 3 + 1] = V2.y; pos[k * 3 + 2] = V2.z; C.add(V2);
    if (UV) { uv[k * 2] = UV.getX(v); uv[k * 2 + 1] = UV.getY(v); } k++;
  }
  C.divideScalar(k);
  const sc = I.root.scale.x; let rad = 0;
  for (let i = 0; i < k; i++) { pos[i * 3] = (pos[i * 3] - C.x) / sc; pos[i * 3 + 1] = (pos[i * 3 + 1] - C.y) / sc; pos[i * 3 + 2] = (pos[i * 3 + 2] - C.z) / sc; rad = Math.max(rad, Math.hypot(pos[i * 3], pos[i * 3 + 1])); }
  for (const t of live) { arr[t] = arr[t + 1] = arr[t + 2] = 0; } idx.needsUpdate = true;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (UV) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = mesh.material.clone(); cavity(m); m.color.copy(I.base[0]).multiplyScalar(0.8);
  const piece = new THREE.Mesh(g, m); piece.frustumCulled = false; piece.castShadow = true; scene.add(piece);
  const unit = sc / CAMS.z, at = toGame(C.x, C.y);
  const big = !!PARTS[part].tree || part === 'head';
  DEBRIS.push({ mesh: piece, x: at.x, y: at.y, z: C.z, unit, r: rad * unit, vx: dir * (big ? 160 : 220) * power * (0.7 + Math.random() * 0.6), vy: -(big ? 380 : 300) * power * (0.7 + Math.random() * 0.5),
    axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, 1).normalize(), spin: dir * (big ? 7 : 12) * (0.6 + Math.random()), rest: 0, q: new THREE.Quaternion() });
  if (DEBRIS.length > 14) { const d = DEBRIS.shift(); scene.remove(d.mesh); d.mesh.geometry.dispose(); }
  return at;
}
// compile the torn-piece shader when a robot first appears, so the first tear doesn't hitch
function prewarm(I) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2)); g.computeVertexNormals();
  const m = I.skinned.material.clone(); cavity(m); const piece = new THREE.Mesh(g, m); piece.frustumCulled = false; scene.add(piece);
  try { renderer.compile(scene, camera); } catch (e) {} scene.remove(piece); g.dispose();
  return I;
}
function repair(I) { if (!I || !I.torn.size) return; const a = I.skinned.geometry.index; a.array.set(I.skinned.userData.src.index.array); a.needsUpdate = true; I.torn.clear(); }
function repairKey(key) { repair(LIVE.get(key)); }
function clearDebris() { for (const d of DEBRIS) { scene.remove(d.mesh); d.mesh.geometry.dispose(); } DEBRIS.length = 0; }
function debrisUpdate(dt) {
  const z = CAMS.z;
  for (const d of DEBRIS) {
    if (!d.rest) {
      d.vy += 1150 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      d.q.multiplyQuaternions(new THREE.Quaternion().setFromAxisAngle(d.axis, d.spin * dt), d.q);
      const floor = CAMS.floor - d.r * 0.35;
      if (d.y > floor) { d.y = floor; d.vy *= -0.3; d.vx *= 0.55; d.spin *= 0.5; if (Math.abs(d.vy) < 60) { d.vy = 0; d.vx *= 0.8; if (Math.abs(d.vx) < 8) d.rest = 1; } }
      if (d.x < 30 || d.x > CAMS.aw - 30) { d.vx = -d.vx * 0.4; d.x = Math.max(30, Math.min(CAMS.aw - 30, d.x)); }
    }
    d.mesh.position.set(z * (d.x - CAMS.vx) + W / 2, -(z * (d.y - CAMS.vy) + H / 2), d.z);
    d.mesh.quaternion.copy(d.q); d.mesh.scale.setScalar(d.unit * z);
  }
}
function setCam(c) {
  CAMS = c;
  // the shadow floor sits on the pit's floor line wherever the camera is
  if (floor) floor.position.set(W / 2, -(c.z * (c.floor - c.vy) + H / 2), 0);
}
window.KR3D = { init, resize, load, frame, gait, tear, joint, feetX, repair: repairKey, clearDebris, setCam, THREE, get dbg() { return { renderer, scene, LIVE }; } };
dispatchEvent(new Event('kr3d'));
