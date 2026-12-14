// Knuckle Row live fighters: Meshy models on Mixamo skeletons, drawn in 3D between the street and the effects.
// The game logic stays 2D; this draws each fighter at its screen spot with the same camera angle the sprites had.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from '../lib/jsm/environments/RoomEnvironment.js';

const PITCH = THREE.MathUtils.degToRad(13), YAW = THREE.MathUtils.degToRad(70), BLEND = 0.09;
let renderer, scene, camera, W = 640, H = 360;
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
}
function resize(w, h, r) {
  W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * r), Math.round(h * r), false);
  camera.left = 0; camera.right = w; camera.top = 0; camera.bottom = -h; camera.updateProjectionMatrix();
}
async function load(name, url) {
  const g = await new GLTFLoader().loadAsync(url);
  const clips = {}; for (const c of g.animations) {
    // body moves come from the clip; only the hips may travel (bone lengths stay the wearer's own)
    c.tracks = c.tracks.filter(t => !t.name.endsWith('.scale') && (!t.name.endsWith('.position') || /Hips\.position$/.test(t.name)));
    clips[c.name] = c;
  }
  g.scene.traverse(o => {
    if (o.isSkinnedMesh) fixUnweighted(o);
    if (o.isMesh) {
      o.frustumCulled = false;
      const m = o.material; if (m) { m.envMapIntensity = 0.6; if (m.map) m.map.anisotropy = 4; }
    }
  });
  MODELS[name] = { scene: g.scene, clips }; POOL[name] = [];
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
function cloneSkinned(src) {
  const map = new Map(), out = src.clone(true);
  const a = [], b = []; src.traverse(o => a.push(o)); out.traverse(o => b.push(o)); a.forEach((o, i) => map.set(b[i], o));
  const bones = {}; out.traverse(o => { if (o.isBone) bones[o.name] = o; });
  out.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const s = map.get(o);
    o.bind(new THREE.Skeleton(s.skeleton.bones.map(x => bones[x.name]), s.skeleton.boneInverses), s.bindMatrix);
    o.material = o.material.clone();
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
  return { name, root, flip, model, mats, base, maps, skin: null, mixer: new THREE.AnimationMixer(model), acts: {}, cur: null, curT: 0, prev: null, prevT: 0, bt: 1, tint: null };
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
    if (!I || I.name !== it.spr) { if (I) { I.root.visible = false; POOL[I.name].push(I); } I = POOL[it.spr].pop() || make(it.spr); I.cur = null; I.bt = 1; LIVE.set(it.key, I); }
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
    I.root.position.set(it.x, -it.y, it.depth); I.root.scale.setScalar(it.s); I.flip.scale.x = it.face < 0 ? -1 : 1;
    const bulk = it.bulk || 1; I.model.scale.set(bulk, 1, bulk);
    if (I.skin !== it.skin) { I.skin = it.skin; I.mats.forEach((m, i) => { m.map = it.skin ? skinTex(it.skin) : I.maps[i]; m.needsUpdate = true; }); }
    const al = it.alpha == null ? 1 : it.alpha, tc = it.tint ? TC.setRGB(it.tint[0], it.tint[1], it.tint[2]) : null;
    I.mats.forEach((m, i) => {
      m.transparent = al < 0.999; m.opacity = al;
      m.color.copy(I.base[i]); if (tc) m.color.multiply(tc);
    });
  }
  for (const [k, I] of LIVE) if (!seen.has(k)) { I.root.visible = false; POOL[I.name].push(I); LIVE.delete(k); }
  renderer.render(scene, camera);
}
window.KR3D = { init, resize, load, frame, THREE, get dbg() { return { renderer, scene }; } };
dispatchEvent(new Event('kr3d'));
