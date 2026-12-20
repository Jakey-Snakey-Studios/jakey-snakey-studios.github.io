// Knuckle Row: giant monster wrestling in a city block. Jakey Snakey Studios.
// One module: arena (city kit buildings that break apart), two monsters on a shared Mixamo skeleton,
// free-movement brawling with grabs, throws and pins, an army that shoots at both, and the camera.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../lib/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from '../lib/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from '../lib/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../lib/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../lib/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../lib/jsm/postprocessing/OutputPass.js';

export const VERSION = '0.20.0';
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// ------------------------------------------------------------------ tuning
const ARENA = 76;            // walkable half size (m)
const ROAD = 28;             // half width of the two crossing streets
const MON_R = 6.5;           // body radius for pushing
const ROUND_TIME = 99;
const FIGHTERS = {
  reptile: { name: 'Reptile', model: 'models/reptile.glb', height: 40, speed: 15, run: 27, hp: 100, dmg: 1.0, roar: 'roar_rex', color: '#7fd16b',
             special: { move: 'sweep', label: 'Tail Lash' } },
  anvil:   { name: 'Anvil', model: 'models/anvil.glb', height: 42, speed: 12.5, run: 23, hp: 112, dmg: 1.12, roar: 'roar_big', color: '#f2b631',
             special: { move: 'drop', label: 'Drop Hammer' } },
};
// clip times are in source seconds (Anvil's Mixamo takes); hit = the frame the blow lands
const MOVES = {
  jab:    { clip: 'jab',    speed: 1.55, hit: 0.53, end: 1.0,  reach: 23, arc: 0.9, dmg: 4,  react: 'hurt2', push: 4,  sfx: 'hit1' },
  cross:  { clip: 'cross',  speed: 1.5,  hit: 0.67, end: 1.2,  reach: 25, arc: 0.9, dmg: 6,  react: 'hurt',  push: 7,  sfx: 'hit2' },
  hammer: { clip: 'hammer', speed: 1.3,  hit: 0.87, end: 1.55, reach: 24, arc: 0.8, dmg: 11, react: 'down',  push: 8,  sfx: 'heavy', shake: 1.2 },
  upper:  { clip: 'upper',  speed: 1.3,  hit: 0.47, end: 1.05, reach: 22, arc: 0.8, dmg: 9,  react: 'down',  push: 12, sfx: 'hit3', lift: 1 },
  kick:   { clip: 'kick',   speed: 1.35, hit: 0.67, end: 1.3,  reach: 25, arc: 0.8, dmg: 8,  react: 'hurt',  push: 10, sfx: 'hit3' },
  charge: { clip: 'charge', speed: 1.0,  hit: 0.35, end: 0.85, reach: 20, arc: 1.0, dmg: 10, react: 'down',  push: 16, sfx: 'heavy', lunge: 40, shake: 1 },
  sweep:  { clip: 'sweep',  speed: 1.3,  hit: 1.33, end: 1.95, reach: 27, arc: 1.6, dmg: 13, react: 'down',  push: 12, sfx: 'heavy', shake: 1.3, special: 1 },
  drop:   { clip: 'drop',   speed: 1.25, hit: 1.73, end: 2.6,  reach: 30, arc: 3.2, dmg: 15, react: 'down',  push: 14, sfx: 'boom',  shake: 2.2, special: 1, quake: 1 },
};

// ------------------------------------------------------------------ renderer and scene
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1b2233, 0.0021);
const camera = new THREE.PerspectiveCamera(34, 16 / 9, 2, 3000);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.5, 0.55, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; canvas.style.left = '0'; canvas.style.top = '0';
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// dusk sky dome
{
  const g = new THREE.SphereGeometry(2200, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: new THREE.Vector3(-0.55, 0.06, -0.83).normalize() } },
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vd; uniform vec3 sun;
      void main(){ float h = vd.y;
        vec3 top = vec3(0.03,0.05,0.12), mid = vec3(0.16,0.17,0.3), hor = vec3(0.95,0.45,0.2);
        vec3 c = mix(hor, mid, smoothstep(-0.02, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.6, h));
        float s = max(dot(vd, sun), 0.0); c += vec3(1.0,0.5,0.2) * pow(s, 24.0) * 0.6 * (1.0 - smoothstep(0.0, 0.3, h));
        if (h < 0.0) c = mix(hor * 0.5, vec3(0.06,0.06,0.08), smoothstep(0.0, -0.1, h));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  scene.add(new THREE.Mesh(g, m));
}
const hemi = new THREE.HemisphereLight(0x6577a8, 0x2a2118, 0.75); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffa86a, 2.4); key.position.set(-120, 110, -60); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 500 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.6;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x86a6ff, 1.5); rim.position.set(90, 80, -140); scene.add(rim);

// ------------------------------------------------------------------ loading
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const tl = new THREE.TextureLoader();
const loadGLB = url => new Promise((res, rej) => loader.load(url, res, undefined, rej));
const tex = (url, rep = 1, srgb = true) => { const t = tl.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

// ------------------------------------------------------------------ audio
const AC = window.AudioContext ? new AudioContext() : null;
const master = AC ? AC.createGain() : null; if (master) { master.gain.value = 0.9; master.connect(AC.destination); }
const BUF = {};
const SFX = ['hit1', 'hit2', 'hit3', 'heavy', 'boom', 'crush', 'fall', 'ko', 'clang', 'grind', 'roar_rex', 'roar_big', 'collapse', 'cannon', 'blast'];
async function loadSfx() {
  if (!AC) return;
  await Promise.all(SFX.map(async n => {
    const ext = ['roar_rex', 'roar_big', 'collapse', 'cannon', 'blast'].includes(n) ? '.mp3' : '.wav';
    try { const r = await fetch('sfx/' + n + ext); if (r.ok) BUF[n] = await AC.decodeAudioData(await r.arrayBuffer()); } catch (e) {}
  }));
}
function sfx(n, vol = 1, rate = 1) {
  if (!AC || !BUF[n] || muted) return;
  const s = AC.createBufferSource(); s.buffer = BUF[n]; s.playbackRate.value = rate * rnd(0.94, 1.06);
  const g = AC.createGain(); g.gain.value = vol; s.connect(g); g.connect(master); s.start();
}
let music = null, muted = false;
function startMusic() {
  if (music || !AC) return;
  music = new Audio('sfx/music_fight.mp3'); music.loop = true; music.volume = 0.42;
  const src = AC.createMediaElementSource(music); src.connect(master); music.play().catch(() => {});
}

// ------------------------------------------------------------------ ground and streets
function makeGround() {
  const asph = new THREE.MeshStandardMaterial({ map: tex('tex/asphalt_c.webp', 140), normalMap: tex('tex/asphalt_n.webp', 140, false), roughness: 0.92, color: 0x8a8a90 });
  asph.normalScale.set(0.6, 0.6);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), asph); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const conc = new THREE.MeshStandardMaterial({ map: tex('tex/concrete_c.webp', 1), roughness: 0.9, color: 0x9a9aa0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = 600; const geo = new THREE.BoxGeometry(w, 0.4, w);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 5, uv.getY(i) * w / 5);
    const s = new THREE.Mesh(geo, conc); s.position.set(sx * (ROAD + w / 2), 0.2, sz * (ROAD + w / 2)); s.receiveShadow = true; scene.add(s);
  }
  // lane lines and crosswalks
  const lineM = new THREE.MeshStandardMaterial({ color: 0xd8d0b0, roughness: 0.7 });
  const dashes = [];
  for (let i = -60; i <= 60; i++) { const p = i * 9; if (Math.abs(p) < ROAD + 4) continue; dashes.push([p, 0, 5, 0.45], [0, p, 0.45, 5]); }
  for (const s of [-1, 1]) for (let k = -7; k <= 7; k++) dashes.push([k * 3.4, s * (ROAD - 3), 1.6, 5], [s * (ROAD - 3), k * 3.4, 5, 1.6]);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 1), lineM, dashes.length);
  const m4 = new THREE.Matrix4();
  dashes.forEach((d, i) => { m4.makeScale(d[2], 1, d[3]); m4.setPosition(d[0], 0.03, d[1]); inst.setMatrixAt(i, m4); });
  inst.receiveShadow = true; scene.add(inst);
}

// skyline: textured blocks with lit windows beyond the playfield
function boxGeo(w, h, d, tile) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
  // faces in order +x -x +y -y +z -z, 4 verts each
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; const t = f === 2 || f === 3 ? 7 : tile;
    uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  g.translate(0, h / 2, 0); return g;
}
function makeSkyline() {
  const facs = [['facade016', 40], ['facade017', 26], ['facade021a', 34], ['facade022a', 34], ['facade024a', 28], ['facade025a', 26]];
  const roof = new THREE.MeshStandardMaterial({ map: tex('tex/roof_c.webp', 1), color: 0x6a6a6a, roughness: 0.95 });
  const mats = facs.map(([n, t]) => { const m = new THREE.MeshStandardMaterial({ map: tex('tex/' + n + '_c.webp'), emissiveMap: tex('tex/' + n + '_e.webp'),
    emissive: 0xffd6a0, emissiveIntensity: 2.4, roughness: 0.75, color: 0x9a9aa0 }); return [m, t]; });
  let seed = 9; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sides = mats.map(() => []), tops = [];
  const part = (g, groups) => { const idx = g.index.array, out = [];
    for (const gi of groups) { const gr = g.groups[gi]; for (let i = gr.start; i < gr.start + gr.count; i++) out.push(idx[i]); }
    const n = g.clone(); n.setIndex(out); n.clearGroups(); return n; };
  for (let gx = -14; gx <= 14; gx++) for (let gz = -14; gz <= 14; gz++) {
    const x = gx * 26 + (r() - 0.5) * 4, z = gz * 26 + (r() - 0.5) * 4;
    const far = Math.max(Math.abs(x), Math.abs(z));
    if (far < 124 || Math.abs(x) < ROAD + 12 || Math.abs(z) < ROAD + 12) continue;
    if (far > 380) continue;
    const mi = Math.floor(r() * mats.length), t = mats[mi][1];
    const h = 20 + r() * (far > 250 ? 90 : 55);
    const g = boxGeo(18 + r() * 5, h, 18 + r() * 5, t); g.translate(x, 0.4, z);
    sides[mi].push(part(g, [0, 1, 4, 5])); tops.push(part(g, [2, 3]));
  }
  sides.forEach((list, i) => { if (!list.length) return; const m = new THREE.Mesh(mergeGeometries(list), mats[i][0]); m.castShadow = true; m.receiveShadow = true; scene.add(m); });
  const rm = new THREE.Mesh(mergeGeometries(tops), roof); rm.receiveShadow = true; scene.add(rm);
}

// ------------------------------------------------------------------ city kit buildings (breakable)
const KIT = {};            // key -> template group
const buildings = [];      // breakable, inside the arena
const allB = [];           // every kit building, for fading the ones in front of the fight
const flying = [];         // collapse chunks in flight
const MERGED = {};          // key -> [{ geo, mat }] intact building, one mesh per material
function toFloat(g) {
  const n = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; if (!a) continue;
    const arr = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) arr[i * a.itemSize + j] = a.getComponent(i, j);
    n.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize)); }
  if (g.index) n.setIndex(Array.from(g.index.array));
  return n;
}
function mergedFor(key) {
  if (MERGED[key]) return MERGED[key];
  const t = KIT[key]; t.updateMatrixWorld(true); const inv = t.matrixWorld.clone().invert();
  const by = new Map();
  t.traverse(o => { if (!o.isMesh) return; const g = toFloat(o.geometry); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); const k = o.material.uuid; if (!by.has(k)) by.set(k, { mat: o.material, list: [] }); by.get(k).list.push(g); });
  MERGED[key] = [...by.values()].map(v => ({ mat: v.mat, geo: mergeGeometries(v.list) }));
  return MERGED[key];
}
function placeBuilding(keyName, x, z, yaw, s, breakable) {
  const g = new THREE.Group(); const mats = [];
  for (const { geo, mat } of mergedFor(keyName)) { const m = mat.clone(); mats.push(m); const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; g.add(me); }
  g.position.set(x, 0.4, z); g.rotation.y = yaw; g.scale.setScalar(s);
  scene.add(g); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  allB.push({ g, box, mats, op: 1 });
  if (breakable) buildings.push({ g, key: keyName, box, hp: 3, alive: true, h: box.max.y });
  return g;
}
function makeCity() {
  // inside the arena: the four corner blocks, two lots deep
  const lots = [[44, 44], [66, 44], [44, 66], [66, 66]];
  const names = ['small', 'medium', 'large'];
  let i = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [a, b] of lots) {
    const near = a < 50 && b < 50;
    const k = near ? (i % 2 ? 'small' : 'medium') : names[(i * 7) % 3];
    placeBuilding(k, sx * a + rnd(-1.5, 1.5), sz * b + rnd(-1.5, 1.5), [0, Math.PI / 2, Math.PI, -Math.PI / 2][i % 4], near ? 0.85 : 0.95, true);
    i++;
  }
  // the ring just outside the arena: same kit, not breakable
  for (let gx = -5; gx <= 5; gx++) for (let gz = -5; gz <= 5; gz++) {
    const x = gx * 26, z = gz * 26, far = Math.max(Math.abs(x), Math.abs(z));
    if (far < 90 || far > 118 || Math.abs(x) < ROAD + 10 || Math.abs(z) < ROAD + 10) continue;
    placeBuilding(names[(gx * 3 + gz * 5 + 99) % 3], x, z, [0, Math.PI / 2, Math.PI, -Math.PI / 2][(gx + gz + 8) % 4], rnd(1.0, 1.25), false);
  }
}
function buildingHit(b, dir, power) {
  if (!b.alive) return;
  b.hp -= power;
  shake(0.5); sfx('crush', 0.5, 0.8);
  const c = new THREE.Vector3(); b.box.getCenter(c);
  for (let k = 0; k < 6; k++) dust(c.x + rnd(-6, 6), rnd(4, b.h * 0.7), c.z + rnd(-6, 6), 0.6);
  if (b.hp <= 0) collapse(b, dir);
}
function collapse(b, dir) {
  b.alive = false; stats.collapse++;
  const c = new THREE.Vector3(); b.box.getCenter(c);
  sfx('collapse', 1.0); sfx('boom', 0.6, 0.7); shake(2.2);
  const real = KIT[b.key].clone(true); real.position.copy(b.g.position); real.rotation.copy(b.g.rotation); real.scale.copy(b.g.scale);
  scene.add(real); real.updateMatrixWorld(true); scene.remove(b.g);
  const chunks = []; real.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; chunks.push(o); } });
  for (const m of chunks) {
    scene.attach(m);
    const p = m.position; const hgt = p.y / Math.max(b.h, 1);
    const out = new THREE.Vector3(p.x - c.x, 0, p.z - c.z).normalize();
    const v = out.multiplyScalar(rnd(3, 9) * hgt).add(dir.clone().multiplyScalar(rnd(6, 16) * hgt));
    v.y = rnd(2, 10) * hgt;
    m.geometry.computeBoundingSphere();
    flying.push({ m, v, w: new THREE.Vector3(rnd(-1.5, 1.5), rnd(-1, 1), rnd(-1.5, 1.5)).multiplyScalar(0.6 + hgt), r: m.geometry.boundingSphere.radius * m.scale.x * 0.45, rest: false, delay: (1 - hgt) * 0.15 });
  }
  for (let k = 0; k < 14; k++) dust(c.x + rnd(-12, 12), rnd(1, b.h * 0.8), c.z + rnd(-12, 12), rnd(1.0, 1.8), true);
  for (let k = 0; k < 40; k++) rock(c.x + rnd(-8, 8), rnd(2, b.h), c.z + rnd(-8, 8), dir);
  fireAt(c.x + rnd(-4, 4), c.z + rnd(-4, 4));
}
function updateChunks(dt) {
  for (const f of flying) {
    if (f.rest) continue;
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.v.y -= 32 * dt;
    f.m.position.addScaledVector(f.v, dt);
    f.m.rotation.x += f.w.x * dt; f.m.rotation.y += f.w.y * dt; f.m.rotation.z += f.w.z * dt;
    if (f.m.position.y < f.r) {
      f.m.position.y = f.r;
      if (Math.abs(f.v.y) > 3) { dust(f.m.position.x, 1, f.m.position.z, 0.8); if (Math.random() < 0.15) sfx('crush', 0.25, rnd(0.7, 1.1)); }
      f.v.y = -f.v.y * 0.22; f.v.x *= 0.55; f.v.z *= 0.55; f.w.multiplyScalar(0.5);
      if (f.v.length() < 1.2) f.rest = true;
    }
  }
}

// ------------------------------------------------------------------ particles: dust, rocks, fire, flashes
const puffTex = tl.load('img/puff.png'); puffTex.colorSpace = THREE.SRGBColorSpace;
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffffff'); r.addColorStop(0.18, '#fff2c8'); r.addColorStop(0.45, 'rgba(255,170,70,0.45)'); r.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const sprites = [];
for (let i = 0; i < 360; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
  s.visible = false; scene.add(s); sprites.push({ s, life: 0, max: 1 });
}
let spI = 0;
function puff(x, y, z, o) {
  const p = sprites[spI = (spI + 1) % sprites.length];
  p.s.position.set(x, y, z); p.s.visible = true; p.life = 0; p.max = o.life || 1.6;
  p.v = o.v || new THREE.Vector3(rnd(-2, 2), rnd(1, 4), rnd(-2, 2)); p.size0 = o.size || 8; p.grow = o.grow || 1.8;
  p.a = o.alpha || 0.7; p.s.material.color.set(o.color || 0x8c8278); p.s.material.blending = o.add ? THREE.AdditiveBlending : THREE.NormalBlending;
  p.s.material.map = o.glow ? glowTex : puffTex;
  p.s.material.rotation = rnd(0, 6.28); p.drag = o.drag || 0.9;
}
function dust(x, y, z, scale = 1, big = false) {
  puff(x, y, z, { size: 6 * scale, grow: big ? 2.2 : 1.6, life: big ? rnd(1.6, 2.6) : rnd(0.8, 1.4), alpha: big ? 0.3 : 0.24, color: 0x5e5752,
    v: new THREE.Vector3(rnd(-4, 4), rnd(1, 5), rnd(-4, 4)).multiplyScalar(scale) });
}
function flash(x, y, z, size = 10, color = 0xffc070) { puff(x, y, z, { size: size * 1.4, grow: 0.5, life: 0.16, alpha: 1, color, add: true, glow: true, v: new THREE.Vector3() }); }
function updateSprites(dt) {
  for (const p of sprites) {
    if (!p.s.visible) continue;
    p.life += dt; const t = p.life / p.max;
    if (t >= 1) { p.s.visible = false; continue; }
    p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.pow(p.drag, dt * 10)); p.v.y += 0.6 * dt;
    const sz = p.size0 * (1 + p.grow * t); p.s.scale.set(sz, sz, 1);
    p.s.material.opacity = p.a * (t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9);
  }
}
// rocks: instanced chunks of concrete
const ROCKS = 500;
const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x5c5650, roughness: 1 }), ROCKS);
rockMesh.castShadow = true; rockMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(rockMesh);
const rocks = []; let rkI = 0;
for (let i = 0; i < ROCKS; i++) { rocks.push({ p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: 0, s: 1, live: false }); }
function rock(x, y, z, dir, power = 1) {
  const r = rocks[rkI = (rkI + 1) % ROCKS];
  r.p.set(x, y, z); r.v.set(rnd(-8, 8), rnd(4, 16), rnd(-8, 8)).multiplyScalar(power); if (dir) r.v.addScaledVector(dir, rnd(4, 12) * power);
  r.s = rnd(0.4, 1.6); r.w = rnd(2, 8); r.live = true;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _sv = new THREE.Vector3();
function updateRocks(dt) {
  for (let i = 0; i < ROCKS; i++) {
    const r = rocks[i];
    if (r.live) {
      r.v.y -= 30 * dt; r.p.addScaledVector(r.v, dt); r.r.x += r.w * dt; r.r.z += r.w * 0.7 * dt;
      if (r.p.y < r.s * 0.5) { r.p.y = r.s * 0.5; r.v.y *= -0.3; r.v.x *= 0.6; r.v.z *= 0.6; r.w *= 0.6; if (r.v.lengthSq() < 1) r.live = false; }
    }
    _q.setFromEuler(r.r); _sv.setScalar(r.s); _m4.compose(r.p, _q, _sv); rockMesh.setMatrixAt(i, _m4);
  }
  rockMesh.instanceMatrix.needsUpdate = true;
}
// fires left burning in the wreckage
const fires = [];
function fireAt(x, z) {
  const l = new THREE.PointLight(0xff7a2a, 0, 70, 1.6); l.position.set(x, 6, z); scene.add(l);
  fires.push({ x, z, l, t: 0 });
}
function updateFires(dt) {
  for (const f of fires) {
    f.t += dt; f.l.intensity = 2200 * (0.8 + 0.3 * Math.sin(f.t * 13) * Math.sin(f.t * 7.3));
    if (Math.random() < dt * 9) puff(f.x + rnd(-3, 3), rnd(1, 4), f.z + rnd(-3, 3), { size: rnd(4, 7), grow: 0.8, life: rnd(0.5, 0.9), alpha: 0.9, color: 0xff6a1c, add: true, v: new THREE.Vector3(rnd(-1, 1), rnd(5, 9), rnd(-1, 1)) });
    if (Math.random() < dt * 4) puff(f.x + rnd(-2, 2), rnd(6, 10), f.z + rnd(-2, 2), { size: rnd(8, 12), grow: 2.5, life: rnd(3, 5), alpha: 0.5, color: 0x221d1a, v: new THREE.Vector3(rnd(-1, 1), rnd(4, 7), rnd(-1, 1)), drag: 0.98 });
  }
}

// ------------------------------------------------------------------ army: tanks, gunships, cars
const tanks = [], ships = [], cars = [], tracers = [];
let TANK = null, SHIP = null; const CARS = [];
function makeArmy() {
  const spots = [[-12, 70, Math.PI], [14, 72, Math.PI], [70, -10, -Math.PI / 2], [-72, 12, Math.PI / 2], [-10, -72, 0], [16, -70, 0]];
  for (const [x, z, yaw] of spots) {
    const t = TANK.clone(true); t.scale.setScalar(7 / 34.4); t.position.set(x, 0.4, z); t.rotation.y = yaw;
    t.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); o.material.color.multiplyScalar(0.55); } });
    scene.add(t); tanks.push({ g: t, alive: true, cd: rnd(1, 4) });
  }
  for (let i = 0; i < 2; i++) {
    const s = SHIP.clone(true); s.scale.setScalar(12 / 18); scene.add(s);
    const spot = new THREE.SpotLight(0xdfe8ff, 900, 200, 0.12, 0.6, 1.2); spot.position.set(0, -1, 0); s.add(spot); s.add(spot.target);
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020, fog: false })); nav.position.set(0, 2.5, 0); s.add(nav);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 4.5, 1, 20, 1, true).translate(0, -0.5, 0),
      new THREE.MeshBasicMaterial({ color: 0xcfdcff, transparent: true, opacity: 0.025, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, fog: false }));
    scene.add(beam);
    ships.push({ g: s, a: i * Math.PI, spot, nav, beam, cd: rnd(2, 5) });
  }
  const carSpots = [[-20, -40], [22, -34], [-40, 18], [36, 20], [-6, 40], [8, -54], [-54, -8], [52, 6], [-30, 50], [30, -52]];
  carSpots.forEach(([x, z], i) => {
    const c = CARS[i % CARS.length].clone(true); c.position.set(x, 0.4, z); c.rotation.y = rnd(0, 6.28); c.scale.setScalar(1.1);
    c.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(c);
    cars.push({ g: c, v: new THREE.Vector3(), w: new THREE.Vector3(), fly: false, dead: false });
  });
}
const tracerGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 4); tracerGeo.rotateX(Math.PI / 2);
const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
function shoot(from, target) {
  const to = target.root.position.clone(); to.y = rnd(18, 32); to.x += rnd(-4, 4); to.z += rnd(-4, 4);
  const m = new THREE.Mesh(tracerGeo, tracerMat); scene.add(m);
  tracers.push({ m, a: from.clone(), b: to, t: 0, who: target });
  flash(from.x, from.y, from.z, 6, 0xffd080); sfx('cannon', 0.22, rnd(0.9, 1.15));
}
function updateArmy(dt) {
  if (!fight.on || fight.paused) return;
  const live = mons.filter(m => m.state !== 'ko');
  for (const t of tanks) {
    if (!t.alive) continue;
    t.cd -= dt;
    if (t.cd <= 0 && live.length) {
      const tgt = live.reduce((a, b) => (a.root.position.distanceTo(t.g.position) < b.root.position.distanceTo(t.g.position) ? a : b));
      const yaw = Math.atan2(tgt.root.position.x - t.g.position.x, tgt.root.position.z - t.g.position.z);
      t.g.rotation.y += angDiff(t.g.rotation.y, yaw) * 0.6;
      shoot(t.g.position.clone().add(new THREE.Vector3(Math.sin(yaw) * 5, 3.2, Math.cos(yaw) * 5)), tgt);
      t.cd = rnd(2.5, 5);
    }
  }
  for (const s of ships) {
    s.a += dt * 0.18;
    const mid = midpoint();
    s.g.position.set(mid.x + Math.cos(s.a) * 105, 78 + Math.sin(s.a * 2) * 5, mid.z + Math.sin(s.a) * 70 - 45);
    s.nav.visible = (performance.now() % 1000) < 120;
    const tgt = live[0] ? live[Math.floor(s.a) % live.length] : null;
    if (tgt) { s.spot.target.position.copy(s.g.worldToLocal(tgt.root.position.clone().setY(20))); s.g.lookAt(tgt.root.position.x, 30, tgt.root.position.z);
      const top = s.g.position, bot = tgt.root.position.clone().setY(0); const len = top.distanceTo(bot);
      s.beam.position.copy(top); s.beam.scale.set(1, len, 1); s.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), bot.clone().sub(top).normalize()); }
    s.cd -= dt;
    if (s.cd <= 0 && tgt) { shoot(s.g.position.clone(), tgt); s.cd = rnd(3, 6); }
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    const tr = tracers[i]; tr.t += dt / 0.16;
    const p = tr.a.clone().lerp(tr.b, Math.min(tr.t, 1));
    tr.m.position.copy(p); tr.m.lookAt(tr.b); tr.m.scale.set(1, 1, 6);
    if (tr.t >= 1) {
      scene.remove(tr.m); tracers.splice(i, 1);
      flash(tr.b.x, tr.b.y, tr.b.z, 9, 0xffa050); puff(tr.b.x, tr.b.y, tr.b.z, { size: 5, grow: 2, life: 1, alpha: 0.5, color: 0x333333 });
      if (tr.who.hp > 1 && !['ko', 'thrown', 'pinned'].includes(tr.who.state)) tr.who.hp -= 0.5;
      sfx('hit1', 0.15, 1.6);
    }
  }
}
function destroyTank(t, dir) {
  t.alive = false; sfx('blast', 0.9); sfx('boom', 0.6); shake(1);
  const p = t.g.position;
  for (let k = 0; k < 8; k++) puff(p.x + rnd(-3, 3), rnd(1, 6), p.z + rnd(-3, 3), { size: rnd(8, 14), grow: 1.5, life: rnd(0.4, 0.8), alpha: 1, color: 0xff7a2a, add: true, v: new THREE.Vector3(rnd(-6, 6), rnd(6, 14), rnd(-6, 6)) });
  for (let k = 0; k < 10; k++) rock(p.x, 3, p.z, dir, 0.8);
  t.g.rotation.z = rnd(-0.6, 0.6); t.g.rotation.x = rnd(-0.3, 0.3); t.g.position.y = 0.2;
  t.g.traverse(o => { if (o.isMesh) o.material.color.multiplyScalar(0.25); });
  fireAt(p.x, p.z);
}
function kickCar(c, dir, power) {
  if (c.fly || c.dead) return;
  c.fly = true; c.v.copy(dir).multiplyScalar(power).setY(power * 0.6); c.w.set(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6));
  sfx('clang', 0.5, 0.8);
}
function updateCars(dt) {
  for (const c of cars) {
    if (c.fly) {
      c.v.y -= 30 * dt; c.g.position.addScaledVector(c.v, dt);
      c.g.rotation.x += c.w.x * dt; c.g.rotation.y += c.w.y * dt; c.g.rotation.z += c.w.z * dt;
      if (c.g.position.y < 1) { c.g.position.y = 1; c.v.multiplyScalar(0.4); c.v.y = Math.abs(c.v.y); c.w.multiplyScalar(0.5); sfx('clang', 0.3, 0.7);
        if (c.v.length() < 3) { c.fly = false; c.dead = true; c.g.rotation.x = Math.round(c.g.rotation.x / Math.PI) * Math.PI; c.g.rotation.z = Math.round(c.g.rotation.z / Math.PI) * Math.PI; c.g.position.y = 0.4 + (Math.abs(Math.cos(c.g.rotation.x)) < 0.5 ? 1 : 0); } }
    }
  }
}

// ------------------------------------------------------------------ monsters
let CLIPS = {};                // name -> clip (Anvil's takes)
const mons = [];
class Monster {
  constructor(kind, gltf, clips, isPlayer) {
    this.kind = kind; this.cfg = FIGHTERS[kind]; this.isPlayer = isPlayer;
    this.root = new THREE.Group(); scene.add(this.root);
    const model = gltf.scene; this.model = model;
    model.traverse(o => { if (o.isSkinnedMesh) { const nb = repairWeights(o); if (nb) console.info(kind, 'repaired', nb, 'unweighted vertices'); } });
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      if (kind === 'reptile') { o.material.metalness = 0; o.material.metalnessMap = null; o.material.roughness = Math.max(0.55, o.material.roughness); o.material.emissive?.set(0); o.material.needsUpdate = true; } } });
    const box = new THREE.Box3().setFromObject(model);
    const s = this.cfg.height / (box.max.y - box.min.y); model.scale.setScalar(s); model.position.y = -box.min.y * s;
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {}; for (const [n, c] of Object.entries(clips)) this.actions[n] = this.mixer.clipAction(c);
    this.tail = []; model.traverse(o => { if (o.isBone && /^Tail\d/.test(o.name)) this.tail.push({ b: o, q: o.quaternion.clone() }); });
    this.reset();
  }
  reset() {
    this.hp = this.cfg.hp; this.power = 0; this.state = 'idle'; this.t = 0; this.move = null; this.combo = 0; this.hitDone = false;
    this.vel = new THREE.Vector3(); this.y = 0; this.vy = 0; this.downT = 0; this.mash = 0; this.lastHitBy = null;
    this.root.rotation.set(0, 0, 0); this.model.rotation.set(0, 0, 0);
    this.play('idle', 0.01);
  }
  play(name, fade = 0.18, { speed = 1, loop = true, from = 0 } = {}) {
    const a = this.actions[name]; if (!a) return;
    if (this.cur === a && loop) { a.timeScale = speed; return; }
    a.reset(); a.time = from; a.timeScale = speed; a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = !loop;
    a.setEffectiveWeight(1); a.play();
    if (this.cur && this.cur !== a) this.cur.crossFadeTo(a, fade, false);
    this.cur = a; this.curName = name;
  }
  get pos() { return this.root.position; }
  get facing() { return this.root.rotation.y; }
  set facing(v) { this.root.rotation.y = v; }
  fwd() { return new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)); }
  faceTo(p, k = 1) { const yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.facing += angDiff(this.facing, yaw) * k; }
  canAct() { return this.state === 'idle' || this.state === 'walk' || this.state === 'run'; }
}
// Some exported vertices carry no bone weights; skinned, they collapse to the armature origin and stretch into spikes.
// Give each one the weights of its nearest weighted neighbour, and normalise everything.
function repairWeights(mesh) {
  const g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  if (!SI || !SW) return 0;
  const n = P.count, bad = [], cell = 0.04 * (g.boundingSphere ? g.boundingSphere.radius : 1), grid = new Map();
  g.computeBoundingSphere(); const c = Math.max(1e-4, g.boundingSphere.radius * 0.02);
  const key = (x, y, z) => Math.floor(x / c) + ',' + Math.floor(y / c) + ',' + Math.floor(z / c);
  const neutral = mesh.skeleton.bones.findIndex(b => /neutral_bone/.test(b.name));
  if (neutral >= 0) for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) if (SI.getComponent(i, j) === neutral) SW.setComponent(i, j, 0);
  for (let i = 0; i < n; i++) {
    let s = SW.getX(i) + SW.getY(i) + SW.getZ(i) + SW.getW(i);
    if (s < 0.05) { bad.push(i); continue; }
    if (Math.abs(s - 1) > 0.01) SW.setXYZW(i, SW.getX(i) / s, SW.getY(i) / s, SW.getZ(i) / s, SW.getW(i) / s);
    const k = key(P.getX(i), P.getY(i), P.getZ(i)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i);
  }
  for (const i of bad) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let best = -1, bd = 1e9;
    for (let r = 0; r < 6 && best < 0; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      const a = grid.get((Math.floor(x / c) + dx) + ',' + (Math.floor(y / c) + dy) + ',' + (Math.floor(z / c) + dz)); if (!a) continue;
      for (const j of a) { const d = (P.getX(j) - x) ** 2 + (P.getY(j) - y) ** 2 + (P.getZ(j) - z) ** 2; if (d < bd) { bd = d; best = j; } }
    }
    if (best >= 0) { SI.setXYZW(i, SI.getX(best), SI.getY(best), SI.getZ(best), SI.getW(best)); SW.setXYZW(i, SW.getX(best), SW.getY(best), SW.getZ(best), SW.getW(best)); }
    else { SI.setXYZW(i, 0, 0, 0, 0); SW.setXYZW(i, 1, 0, 0, 0); }
  }
  SI.needsUpdate = SW.needsUpdate = true;
  return bad.length;
}
function retargetClips(src, from, to) {
  // Anvil's takes set the hips position outright; replay the hips *movement* on the reptile's own rest position, scaled to its size
  const out = {}; const k = 0.86;
  for (const c of src) {
    const cc = c.clone();
    for (const tr of cc.tracks) if (/Hips\.position$/.test(tr.name)) for (let i = 0; i < tr.values.length; i += 3)
      for (let j = 0; j < 3; j++) tr.values[i + j] = to[j] + (tr.values[i + j] - from[j]) * k;
    out[c.name] = cc;
  }
  return out;
}
function hipsRest(gltf) { let p = [0, 0, 0]; gltf.scene.traverse(o => { if (o.isBone && /Hips$/.test(o.name)) p = o.position.toArray(); }); return p; }

// ------------------------------------------------------------------ input
const keys = {}; const pressed = {};
addEventListener('keydown', e => {
  if (e.repeat) return; keys[e.code] = true; pressed[e.code] = true;
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (e.code === 'KeyM') { muted = !muted; if (music) music.muted = muted; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (AC && AC.state === 'suspended') AC.resume();
});
addEventListener('keyup', e => { keys[e.code] = false; });
const touch = { x: 0, y: 0, btn: {} };
let padPrev = [];
function readInput() {
  let x = 0, y = 0;
  if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
  if (keys.KeyW || keys.ArrowUp) y -= 1; if (keys.KeyS || keys.ArrowDown) y += 1;
  const inp = { x, y, run: !!(keys.ShiftLeft || keys.ShiftRight), punch: !!(pressed.KeyJ), kick: !!(pressed.KeyK), grab: !!(pressed.KeyL), special: !!(pressed.Space || pressed.KeyI) };
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (Math.hypot(ax, ay) > 0.25) { inp.x = ax; inp.y = ay; }
    const b = i => p.buttons[i] && p.buttons[i].pressed, was = i => padPrev[i];
    if (b(14)) inp.x = -1; if (b(15)) inp.x = 1; if (b(12)) inp.y = -1; if (b(13)) inp.y = 1;
    if (b(5) || b(7)) inp.run = true;
    if (b(2) && !was(2)) inp.punch = true; if (b(1) && !was(1)) inp.kick = true; if (b(0) && !was(0)) inp.grab = true; if (b(3) && !was(3)) inp.special = true;
    if (b(9) && !was(9)) togglePause();
    padPrev = p.buttons.map(q => q.pressed); break;
  }
  if (Math.hypot(touch.x, touch.y) > 0.2) { inp.x = touch.x; inp.y = touch.y; }
  for (const k of ['punch', 'kick', 'grab', 'special']) if (touch.btn[k]) { inp[k] = true; touch.btn[k] = false; }
  for (const k in pressed) pressed[k] = false;
  const l = Math.hypot(inp.x, inp.y); if (l > 1) { inp.x /= l; inp.y /= l; }
  return inp;
}

// ------------------------------------------------------------------ fight logic
const stats = { grab: 0, whiff: 0, clinch: 0, thrown: 0, smash: 0, collapse: 0, bhit: 0 };
const fight = { on: false, paused: false, round: 1, wins: [0, 0], time: ROUND_TIME, phase: 'none', phaseT: 0, hitStop: 0, slow: 1, pin: null };
let shakeAmt = 0; function shake(a) { shakeAmt = Math.min(3.5, shakeAmt + a); }
function midpoint() { return mons.length ? mons[0].pos.clone().add(mons[1].pos).multiplyScalar(0.5) : new THREE.Vector3(); }
function other(m) { return mons[0] === m ? mons[1] : mons[0]; }

function startMove(m, name) {
  const mv = MOVES[name]; if (!mv) return false;
  if (mv.special) { if (m.power < 50) return false; m.power -= 50; sfx(m.cfg.roar, 0.7, 1.1); }
  m.state = 'attack'; m.move = mv; m.moveName = name; m.t = mv.hit * 0 ; m.hitDone = false;
  m.faceTo(other(m).pos, 1);
  m.play(mv.clip, 0.08, { speed: mv.speed, loop: false });
  if (mv.lunge) m.vel.copy(m.fwd().multiplyScalar(mv.lunge));
  sfx('grind', 0.25, 0.6);
  return true;
}
function landHit(m) {
  const mv = m.move, o = other(m);
  const d = o.pos.clone().sub(m.pos); const dist = d.length();
  const ang = Math.abs(angDiff(m.facing, Math.atan2(d.x, d.z)));
  const fx = m.fwd();
  // world: tanks, cars and buildings in reach
  for (const t of tanks) if (t.alive && t.g.position.distanceTo(m.pos) < mv.reach + 4 && Math.abs(angDiff(m.facing, Math.atan2(t.g.position.x - m.pos.x, t.g.position.z - m.pos.z))) < mv.arc + 0.3) destroyTank(t, fx);
  for (const c of cars) if (!c.dead && c.g.position.distanceTo(m.pos) < mv.reach && Math.abs(angDiff(m.facing, Math.atan2(c.g.position.x - m.pos.x, c.g.position.z - m.pos.z))) < mv.arc + 0.3) kickCar(c, fx, 30);
  for (const b of buildings) {
    if (!b.alive) continue;
    const cp = new THREE.Vector3(clamp(m.pos.x, b.box.min.x, b.box.max.x), 0, clamp(m.pos.z, b.box.min.z, b.box.max.z));
    const dd = cp.distanceTo(new THREE.Vector3(m.pos.x, 0, m.pos.z));
    if (dd < mv.reach - 4 && Math.abs(angDiff(m.facing, Math.atan2(cp.x - m.pos.x, cp.z - m.pos.z))) < mv.arc) buildingHit(b, fx, mv.special ? 3 : (mv.dmg >= 9 ? 2 : 1));
  }
  if (mv.quake) { shake(mv.shake); for (let k = 0; k < 16; k++) dust(m.pos.x + fx.x * 14 + rnd(-10, 10), 2, m.pos.z + fx.z * 14 + rnd(-10, 10), 1.4); sfx('boom', 0.8, 0.8); }
  const hittable = !['down', 'ko', 'thrown', 'getup', 'pinned'].includes(o.state);
  if (dist < mv.reach && ang < mv.arc && hittable) {
    let dmg = mv.dmg * m.cfg.dmg * (m.isPlayer ? 1 : 0.8);
    o.hp = Math.max(0, o.hp - dmg); m.power = Math.min(100, m.power + dmg * 2.2); o.power = Math.min(100, o.power + dmg * 1.2);
    const hp = o.pos.clone().add(new THREE.Vector3(0, mv.lift ? 30 : 24, 0)).addScaledVector(d.normalize(), -6);
    flash(hp.x, hp.y, hp.z, 14, 0xffd090); for (let k = 0; k < 5; k++) rock(hp.x, hp.y, hp.z, fx, 0.4);
    sfx(mv.sfx, 0.9); if (dmg > 8) sfx('heavy', 0.5, 0.8);
    fight.hitStop = dmg > 8 ? 0.11 : 0.06; shake(mv.shake || dmg * 0.09);
    o.faceTo(m.pos, 1);
    if (o.hp <= 0) knockDown(o, fx, mv.push * 1.5, true);
    else if (mv.react === 'down') knockDown(o, fx, mv.push, false);
    else { o.state = 'hurt'; o.t = 0; o.play(mv.react, 0.05, { speed: 1.3, loop: false }); o.vel.copy(fx).multiplyScalar(mv.push); }
  } else if (dist < mv.reach + 2 && ang < mv.arc) sfx('grind', 0.2);
}
function knockDown(o, dir, push, ko) {
  o.state = ko ? 'ko' : 'down'; o.t = 0; o.downT = ko ? 99 : 1.6; o.vel.copy(dir).multiplyScalar(push);
  o.play('launched', 0.06, { speed: 1.25, loop: false });
  sfx('fall', 0.8); setTimeout(() => { sfx('boom', 0.6, 0.6); shake(1.4); for (let k = 0; k < 14; k++) dust(o.pos.x + rnd(-14, 14), 1.5, o.pos.z + rnd(-14, 14), 1.3); }, 600);
  if (ko) { sfx('ko', 0.9); banner('Down!', 1.2); fight.slow = 0.35; setTimeout(() => (fight.slow = 1), 900); }
}
function tryGrab(m) {
  const o = other(m); const d = o.pos.distanceTo(m.pos); stats.grab++;
  if (['down', 'ko'].includes(o.state) && d < 26) return startPin(m, o);
  if (d > 20 || !['idle', 'walk', 'run', 'attack', 'hurt'].includes(o.state)) { // whiff: lunge with arms out
    stats.whiff++; m.state = 'attack'; m.move = { ...MOVES.cross, dmg: 0, end: 1.0 }; m.hitDone = true; m.faceTo(o.pos); m.play('block', 0.08, { speed: 1.4, loop: false }); return;
  }
  // clinch: both lock up and mash
  fight.clinch = { a: m, b: o, t: 0, ca: 0, cb: 0 }; stats.clinch++;
  for (const x of [m, o]) { x.state = 'clinch'; x.faceTo(other(x).pos, 1); x.vel.set(0, 0, 0); x.play('block', 0.1, { speed: 0.6, loop: false }); }
  const mid = m.pos.clone().add(o.pos).multiplyScalar(0.5), dir = o.pos.clone().sub(m.pos).normalize();
  m.pos.copy(mid).addScaledVector(dir, -9); o.pos.copy(mid).addScaledVector(dir, 9);
  sfx('clang', 0.7, 0.6); sfx('grind', 0.6, 0.5); shake(0.8); banner('Grapple!', 0.8, true);
}
function updateClinch(dt) {
  const c = fight.clinch; if (!c) return;
  c.t += dt;
  for (const x of [c.a, c.b]) {
    if ((!x.isPlayer || dbg.auto) && Math.random() < dt * (x.kind === 'anvil' ? 8.5 : 9.5)) x === c.a ? c.ca++ : c.cb++;
  }
  // a little shove back and forth
  const dir = c.b.pos.clone().sub(c.a.pos).normalize(); const sway = Math.sin(c.t * 9) * 0.25 * dt * 20;
  c.a.pos.addScaledVector(dir, sway); c.b.pos.addScaledVector(dir, sway);
  if (c.t > 1.4) {
    const sa = c.ca + c.a.hp / 40, sb = c.cb + c.b.hp / 40;
    const [win, lose] = sa >= sb ? [c.a, c.b] : [c.b, c.a];
    fight.clinch = null; throwMonster(win, lose);
  }
}
function mash(m) { const c = fight.clinch; if (!c) return; if (c.a === m) c.ca++; else if (c.b === m) c.cb++; }
function throwMonster(w, l) {
  w.state = 'attack'; w.move = { ...MOVES.hammer, dmg: 0, end: 1.4 }; w.hitDone = true; w.play('hammer', 0.06, { speed: 1.6, loop: false, from: 0.35 });
  // throw toward the nearest standing building if one is roughly ahead, else straight ahead
  let dir = w.fwd();
  let best = null, bd = 1e9;
  for (const b of buildings) { if (!b.alive) continue; const c = new THREE.Vector3(); b.box.getCenter(c); c.y = 0;
    const v = c.clone().sub(w.pos); const d = v.length(); if (d < 70 && d < bd && v.normalize().dot(dir) > 0.2) { bd = d; best = v; } }
  if (best) { dir = best; w.facing = Math.atan2(dir.x, dir.z); }
  stats.thrown++; l.state = 'thrown'; l.t = 0; l.vel.copy(dir).multiplyScalar(best ? Math.min(52, 18 + bd * 0.62) : 36); l.vy = 24; l.y = 0;
  l.faceTo(w.pos, 1); l.play('launched', 0.05, { speed: 1.0, loop: false });
  sfx(w.cfg.roar, 0.8); sfx('heavy', 0.8, 0.7); shake(1.2);
}
function startPin(m, o) {
  m.state = 'pinning'; o.state = 'pinned'; m.faceTo(o.pos, 1);
  m.play('hammer', 0.1, { speed: 1.0, loop: false, from: 0.6 });
  fight.pin = { a: m, b: o, t: 0, count: 0, need: o.hp <= 0 ? 999 : Math.round(5 + (1 - o.hp / o.cfg.hp) * 16), got: 0 };
  sfx('heavy', 0.7, 0.6); shake(1);
}
function updatePin(dt) {
  const p = fight.pin; if (!p) return;
  p.t += dt;
  if ((!p.b.isPlayer || dbg.auto) && Math.random() < dt * 7) p.got++;
  if (p.got >= p.need) { // kicked out
    fight.pin = null; banner('Kick Out!', 0.9, true); sfx('heavy', 0.7);
    p.a.state = 'hurt'; p.a.t = 0; p.a.play('hurt', 0.05, { speed: 1.2, loop: false }); p.a.vel.copy(p.a.fwd()).multiplyScalar(-14);
    p.b.state = 'getup'; p.b.t = 0; p.b.play('getup', 0.1, { speed: 1.4, loop: false });
    return;
  }
  const c = Math.floor(p.t / 0.95);
  if (c > p.count) { p.count = c; if (c <= 3) { banner(['', 'One', 'Two', 'Three'][c], 0.7); sfx('clang', 0.8, 1.2 - c * 0.1); shake(0.6); } }
  if (p.t > 3.2) { fight.pin = null; roundOver(p.a); }
}
function roundOver(winner) {
  if (fight.phase === 'over') return;
  fight.phase = 'over'; fight.phaseT = 0;
  const wi = mons.indexOf(winner); if (wi >= 0) fight.wins[wi]++;
  if (winner) { winner.state = 'win'; winner.play('intro', 0.3, { speed: 1, loop: false, from: 0.6 }); sfx(winner.cfg.roar, 1); }
  banner(winner ? (winner.isPlayer ? 'You Win The Round' : winner.cfg.name + ' Wins The Round') : 'Time', 2.2);
  updateHud();
}

function updateMonster(m, inp, dt) {
  const o = other(m);
  m.t += dt;
  // tail sway on the reptile
  for (let i = 0; i < m.tail.length; i++) { const tb = m.tail[i]; tb.b.quaternion.copy(tb.q).multiply(_q.setFromEuler(new THREE.Euler(0, Math.sin(performance.now() / 600 + i * 0.7) * 0.12, 0))); }
  switch (m.state) {
    case 'idle': case 'walk': case 'run': {
      if (inp.grab) { tryGrab(m); break; }
      if (inp.special) { if (startMove(m, m.cfg.special.move)) break; }
      if (inp.punch) { const chain = ['jab', 'cross', 'hammer']; const n = (m.comboT > 0 && m.combo < 3) ? chain[m.combo] : 'jab';
        if (m.state === 'run') { startMove(m, 'charge'); break; }
        if (inp.y < -0.5 && camRel(inp).dot(o.pos.clone().sub(m.pos).normalize()) > 0.5 && m.combo === 0) startMove(m, 'upper');
        else { startMove(m, n); m.combo = (m.combo % 3) + 1; m.comboT = 1.4; }
        break; }
      if (inp.kick) { startMove(m, m.state === 'run' ? 'charge' : 'kick'); break; }
      const mv = camRel(inp); const l = mv.length();
      if (l > 0.15) {
        const run = inp.run && l > 0.5; const sp = (run ? m.cfg.run : m.cfg.speed) * l;
        m.vel.lerp(mv.multiplyScalar(sp / Math.max(l, 1e-3) * l), Math.min(1, dt * 4));
        const dist = o.pos.distanceTo(m.pos);
        const yaw = dist < 45 && !run ? Math.atan2(o.pos.x - m.pos.x, o.pos.z - m.pos.z) : Math.atan2(m.vel.x, m.vel.z);
        m.facing += angDiff(m.facing, yaw) * Math.min(1, dt * 6);
        if (m.state !== (run ? 'run' : 'walk')) { m.state = run ? 'run' : 'walk'; }
        m.play('walk', 0.2, { speed: (run ? 1.7 : 1.0) * (m.kind === 'anvil' ? 1.0 : 1.15) });
        m.stepT = (m.stepT || 0) + dt * (run ? 1.7 : 1);
        if (m.stepT > 0.72) { m.stepT = 0; sfx('boom', run ? 0.35 : 0.22, 0.55); shake(m.kind === 'anvil' ? 0.35 : 0.25); dust(m.pos.x + rnd(-5, 5), 1, m.pos.z + rnd(-5, 5), 0.7);
          for (const c of cars) if (!c.dead && c.g.position.distanceTo(m.pos) < 9) kickCar(c, m.vel.clone().normalize(), 18);
          for (const t of tanks) if (t.alive && t.g.position.distanceTo(m.pos) < 9) destroyTank(t, m.vel.clone().normalize()); }
        if (run) for (const b of buildings) if (b.alive && distToBox(m.pos, b.box) < MON_R + 1) { buildingHit(b, m.fwd(), 1.5); m.vel.multiplyScalar(-0.3); m.state = 'hurt'; m.t = 0; m.play('hurt2', 0.05, { loop: false }); }
      } else {
        m.vel.multiplyScalar(Math.pow(0.02, dt));
        if (m.state !== 'idle') { m.state = 'idle'; m.play('idle', 0.25); }
        m.faceTo(o.pos, Math.min(1, dt * 3));
      }
      break; }
    case 'attack': {
      const mv = m.move; const ct = m.cur ? m.cur.time : 0;
      if (!m.hitDone && ct >= mv.hit) { m.hitDone = true; landHit(m); }
      m.vel.multiplyScalar(Math.pow(mv.lunge ? 0.2 : 0.01, dt));
      if (ct >= mv.end) { m.state = 'idle'; m.play('idle', 0.25); }
      if (inp.punch && ct > mv.hit && m.combo > 0 && m.combo < 3 && m.moveName !== 'charge') { m.state = 'idle'; updateMonster(m, inp, 0); }
      break; }
    case 'hurt': {
      m.vel.multiplyScalar(Math.pow(0.05, dt));
      if (m.t > 0.55) { m.state = 'idle'; m.play('idle', 0.25); }
      break; }
    case 'down': case 'ko': {
      m.vel.multiplyScalar(Math.pow(0.08, dt));
      if (m.state === 'down') { m.downT -= dt; if (m.downT <= 0) { m.state = 'getup'; m.t = 0; m.play('getup', 0.15, { speed: 1.25, loop: false }); } }
      break; }
    case 'getup': {
      if (m.t > 1.55) { m.state = 'idle'; m.play('idle', 0.3); }
      break; }
    case 'thrown': {
      m.vy -= 40 * dt; m.y += m.vy * dt;
      for (const b of buildings) {
        if (b.alive && distToBox(m.pos, b.box) < MON_R && m.y < b.h) { collapse(b, m.vel.clone().normalize()); m.hp = Math.max(0, m.hp - 7); m.vel.multiplyScalar(0.15); banner('Smashed!', 0.8, true); }
      }
      if (m.y <= 0 && m.vy < 0) {
        m.y = 0; m.hp = Math.max(0, m.hp - 13 * other(m).cfg.dmg); sfx('boom', 1, 0.6); sfx('crush', 0.7); shake(2.4); fight.hitStop = 0.12;
        for (let k = 0; k < 12; k++) dust(m.pos.x + rnd(-14, 14), 1.5, m.pos.z + rnd(-14, 14), 1.3, true);
        for (let k = 0; k < 30; k++) rock(m.pos.x + rnd(-6, 6), 1, m.pos.z + rnd(-6, 6), null, 0.9);
        for (const c of cars) if (!c.dead && c.g.position.distanceTo(m.pos) < 18) kickCar(c, c.g.position.clone().sub(m.pos).normalize(), 22);
        for (const t of tanks) if (t.alive && t.g.position.distanceTo(m.pos) < 16) destroyTank(t, m.vel.clone().normalize());
        m.state = m.hp <= 0 ? 'ko' : 'down'; m.downT = 1.7; m.vel.multiplyScalar(0.25);
        if (m.hp <= 0) { sfx('ko', 0.9); banner('Down!', 1.2); }
      }
      break; }
    case 'clinch': if (inp.punch || inp.kick || inp.grab || inp.special) mash(m); break;
    case 'pinned': if (fight.pin && (inp.punch || inp.kick || inp.grab || inp.special || Math.abs(inp.x) > 0.6 && !m._lx)) fight.pin.got++; m._lx = Math.abs(inp.x) > 0.6; break;
    case 'pinning': break;
    case 'win': break;
  }
  if (m.comboT > 0) { m.comboT -= dt; if (m.comboT <= 0) m.combo = 0; }
  // integrate
  m.pos.x += m.vel.x * dt; m.pos.z += m.vel.z * dt;
  m.model.position.y = m.baseY + m.y;
  m.pos.x = clamp(m.pos.x, -ARENA, ARENA); m.pos.z = clamp(m.pos.z, -ARENA, ARENA);
  if (m.state !== 'thrown') for (const b of buildings) if (b.alive) {
    if (['hurt', 'down', 'ko'].includes(m.state) && m.vel.length() > 7 && distToBox(m.pos, b.box) < MON_R + 1.5) { stats.bhit++; buildingHit(b, m.vel.clone().normalize(), 2); m.hp = Math.max(0, m.hp - 3); m.vel.multiplyScalar(0.2); }
    pushOutOfBox(m.pos, b.box, MON_R);
  }
}
function camRel(inp) { return new THREE.Vector3(inp.x, 0, inp.y); } // camera looks along -z, so screen axes are world axes
function distToBox(p, box) { const dx = Math.max(box.min.x - p.x, 0, p.x - box.max.x), dz = Math.max(box.min.z - p.z, 0, p.z - box.max.z); return Math.hypot(dx, dz); }
function pushOutOfBox(p, box, r) {
  const cx = clamp(p.x, box.min.x, box.max.x), cz = clamp(p.z, box.min.z, box.max.z);
  const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
  if (d < r) { if (d < 1e-3) { p.x += r; return; } p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
}

// ------------------------------------------------------------------ CPU
const ai = { t: 0, want: null }, ai0 = { t: 0, want: null };
function cpuInput(m, dt, ai) {
  const o = other(m); const inp = { x: 0, y: 0, run: false, punch: false, kick: false, grab: false, special: false };
  const d = o.pos.clone().sub(m.pos); const dist = d.length(); d.normalize();
  if (m.state === 'clinch' || m.state === 'pinned') return inp;
  ai.t -= dt;
  if (['down', 'ko'].includes(o.state)) {
    if (dist > 22) { inp.x = d.x; inp.z = d.z; inp.y = d.z; inp.run = dist > 50; }
    else if ((o.state === 'ko' || o.hp < o.cfg.hp * 0.35) && ai.t <= 0) { inp.grab = true; ai.t = 0.8; }
    return inp;
  }
  if (!m.canAct()) return inp;
  if (dist > 24) { inp.x = d.x; inp.y = d.z; inp.run = dist > 60 && Math.random() < 0.6; return inp; }
  if (ai.t > 0) { if (ai.want === 'back') { inp.x = -d.x; inp.y = -d.z; } else if (ai.want === 'circle') { inp.x = -d.z; inp.y = d.x; } return inp; }
  const r = Math.random();
  ai.t = rnd(0.35, 0.8);
  if (m.power >= 50 && r < 0.12) inp.special = true;
  else if (r < 0.3 && dist < 19) inp.grab = true;
  else if (r < 0.58) inp.punch = true;
  else if (r < 0.74) inp.kick = true;
  else if (r < 0.88) { ai.want = 'back'; ai.t = rnd(0.4, 0.8); }
  else { ai.want = 'circle'; ai.t = rnd(0.5, 1); }
  return inp;
}

// ------------------------------------------------------------------ camera
const camPos = new THREE.Vector3(0, 80, 140), camLook = new THREE.Vector3();
function updateCamera(dt, intro) {
  const mid = midpoint(); const sep = mons.length ? mons[0].pos.distanceTo(mons[1].pos) : 30;
  let dist = clamp(sep * 1.15 + 100, 118, 185);
  let want = new THREE.Vector3(mid.x * 0.85, dist * 0.72, mid.z + dist * 0.74);
  let look = new THREE.Vector3(mid.x * 0.9, 14, mid.z - 2);
  if (intro) { const a = intro * 0.9; want = new THREE.Vector3(mid.x + Math.sin(a) * 90, 34 + intro * 10, mid.z + Math.cos(a) * 90); look = new THREE.Vector3(mid.x, 24, mid.z); }
  camPos.lerp(want, Math.min(1, dt * (intro ? 1.5 : 2.2))); camLook.lerp(look, Math.min(1, dt * 3));
  camera.position.copy(camPos);
  if (shakeAmt > 0.01) { camera.position.x += rnd(-1, 1) * shakeAmt; camera.position.y += rnd(-1, 1) * shakeAmt * 0.6; shakeAmt *= Math.pow(0.02, dt); }
  camera.lookAt(camLook);
  key.position.set(mid.x - 120, 110, mid.z - 60); key.target.position.set(mid.x, 0, mid.z);
}

function updateFade(dt) {
  const mid = midpoint(), cp = camera.position;
  for (const b of allB) {
    const c = b.box.getCenter(_sv);
    // in front of the fight (toward the camera) and inside the view corridor
    let want = 1;
    if (c.z > mid.z + 10 && c.z < cp.z && Math.abs(c.x - mid.x) < 38 + (c.z - mid.z) * 0.25) want = 0.22;
    b.op += (want - b.op) * Math.min(1, dt * 6);
    const tr = b.op < 0.98;
    for (const m of b.mats) { if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = b.op; m.depthWrite = !tr || b.op > 0.6; }
  }
}

// ------------------------------------------------------------------ HUD
function banner(text, dur = 1, small = false) {
  const b = $('#banner'); b.textContent = text; b.className = small ? 'small show' : 'show';
  clearTimeout(banner.t); banner.t = setTimeout(() => (b.className = ''), dur * 1000);
}
function updateHud() {
  if (!mons.length) return;
  mons.forEach((m, i) => {
    $('#hp' + i).style.width = (m.hp / m.cfg.hp * 100) + '%';
    $('#pw' + i).style.width = m.power + '%'; $('#pw' + i).classList.toggle('full', m.power >= 50);
    $('#nm' + i).textContent = m.cfg.name + (m.isPlayer ? '' : ' (CPU)');
    $('#wins' + i).textContent = '●'.repeat(fight.wins[i]) + '○'.repeat(Math.max(0, 2 - fight.wins[i]));
  });
  $('#time').textContent = Math.ceil(fight.time);
}

// ------------------------------------------------------------------ flow
let playerKind = 'reptile';
function placeFighters() {
  const a = mons[0], b = mons[1];
  a.reset(); b.reset();
  a.pos.set(-22, 0, 4); b.pos.set(22, 0, -4); a.faceTo(b.pos); b.faceTo(a.pos);
  for (const m of mons) m.baseY = m.model.position.y - m.y;
}
function startFight(kind) {
  playerKind = kind;
  const other = kind === 'reptile' ? 'anvil' : 'reptile';
  // player is always slot 0 (left on the HUD)
  if (mons[0].kind !== kind) mons.reverse();
  mons[0].isPlayer = true; mons[1].isPlayer = false;
  fight.wins = [0, 0]; fight.round = 1;
  startRound();
  startMusic();
}
function startRound() {
  placeFighters();
  fight.on = true; fight.paused = false; fight.time = ROUND_TIME; fight.phase = 'intro'; fight.phaseT = 0; fight.pin = null; fight.clinch = null;
  for (const m of mons) { m.state = 'intro'; m.play('intro', 0.2, { loop: false }); }
  setTimeout(() => sfx(mons[0].cfg.roar, 0.9), 500); setTimeout(() => sfx(mons[1].cfg.roar, 0.9), 1500);
  banner('Round ' + fight.round, 1.6);
  ['#title', '#select', '#over', '#pause'].forEach(s => $(s).classList.add('hide'));
  $('#hud').classList.remove('hide'); $('#keys').classList.remove('hide');
  updateHud();
}
function togglePause() {
  if (!fight.on || fight.phase === 'none') return;
  fight.paused = !fight.paused; $('#pause').classList.toggle('hide', !fight.paused);
  if (music) fight.paused ? music.pause() : music.play().catch(() => {});
}
function toTitle() {
  fight.on = false; fight.phase = 'none';
  ['#select', '#over', '#pause', '#hud', '#keys'].forEach(s => $(s).classList.add('hide')); $('#title').classList.remove('hide');
}

let last = performance.now(), introSpin = 0, fixedClock = null; const dbg = { cam: null, auto: false };
function frame(now) {
  requestAnimationFrame(frame);
  if (!fixedClock && now - last < 1000 / 60 - 1.5) return;   // 60 fps cap on fast displays
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (fixedClock) dt = fixedClock;
  step(dt);
  composer.render();
}
function step(dt) {
  if (fight.paused) return;
  if (fight.hitStop > 0) { fight.hitStop -= dt; updateCamera(dt); return; }
  dt *= fight.slow;
  let intro = 0;
  if (fight.on) {
    const inp = readInput();
    if (fight.phase === 'intro') {
      fight.phaseT += dt; intro = 1 + fight.phaseT; if (fight.phaseT > 3.2) { fight.phase = 'fight'; banner('Fight!', 0.9); for (const m of mons) { m.state = 'idle'; m.play('idle', 0.3); } }
    } else if (fight.phase === 'fight') {
      fight.time = Math.max(0, fight.time - dt);
      updateMonster(mons[0], dbg.auto ? cpuInput(mons[0], dt, ai0) : inp, dt); updateMonster(mons[1], cpuInput(mons[1], dt, ai), dt);
      updateClinch(dt); updatePin(dt);
      // bodies push apart
      const a = mons[0], b = mons[1]; const d = b.pos.clone().sub(a.pos); d.y = 0; const l = d.length();
      if (l < MON_R * 2 && a.state !== 'thrown' && b.state !== 'thrown') { d.normalize().multiplyScalar((MON_R * 2 - l) / 2); a.pos.sub(d); b.pos.add(d); }
      if (fight.time <= 0) { const w = a.hp / a.cfg.hp > b.hp / b.cfg.hp ? a : b; roundOver(w); }
    } else if (fight.phase === 'over') {
      fight.phaseT += dt;
      for (const m of mons) { if (m.state !== 'win') { m.vel.multiplyScalar(0.9); } m.model.position.y = m.baseY; }
      if (fight.phaseT > 3.5) {
        if (fight.wins[0] >= 2 || fight.wins[1] >= 2) {
          fight.on = false; fight.phase = 'none';
          const won = fight.wins[0] >= 2;
          $('#overHead').textContent = won ? 'You Win' : mons[1].cfg.name + ' Wins';
          $('#overText').textContent = won ? 'The city is rubble, but it is yours.' : 'Get up and take the city back.';
          $('#over').classList.remove('hide'); $('#hud').classList.add('hide'); $('#keys').classList.add('hide');
        } else { fight.round++; startRound(); }
      }
    }
    updateArmy(dt);
    updateHud();
  } else {
    introSpin += dt * 0.12; intro = 0;
    camPos.set(Math.sin(introSpin) * 150, 70, Math.cos(introSpin) * 150); camLook.set(0, 18, 0);
  }
  for (const m of mons) m.mixer.update(dt);
  updateChunks(dt); updateSprites(dt); updateRocks(dt); updateFires(dt); updateCars(dt);
  if (fight.on) updateFade(dt);
  if (dbg.cam) { camera.position.fromArray(dbg.cam[0]); camera.lookAt(new THREE.Vector3().fromArray(dbg.cam[1])); }
  else if (fight.on) updateCamera(dt, fight.phase === 'intro' ? intro : 0);
  else { camera.position.copy(camPos); camera.lookAt(camLook); }
}

// ------------------------------------------------------------------ touch controls
function setupTouch() {
  const zone = $('#stickZone'), stick = $('#stick'); let id = null, ox = 0, oy = 0;
  zone.addEventListener('pointerdown', e => { id = e.pointerId; ox = e.clientX; oy = e.clientY; zone.setPointerCapture(id); stick.classList.add('live'); stick.style.left = ox - 75 + 'px'; stick.style.top = oy - 75 + 'px'; });
  zone.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = (e.clientX - ox) / 60, dy = (e.clientY - oy) / 60; const l = Math.max(1, Math.hypot(dx, dy)); touch.x = dx / l; touch.y = dy / l; });
  const end = e => { if (e.pointerId !== id) return; id = null; touch.x = touch.y = 0; stick.classList.remove('live'); stick.style.left = ''; stick.style.top = ''; };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  for (const [sel, k] of [['#bPun', 'punch'], ['#bKck', 'kick'], ['#bGrb', 'grab'], ['#bSpc', 'special']])
    $(sel).addEventListener('pointerdown', e => { e.preventDefault(); touch.btn[k] = true; if (AC && AC.state === 'suspended') AC.resume(); });
  if (matchMedia('(pointer:coarse)').matches) $('#touch').classList.remove('hide');
}

// ------------------------------------------------------------------ boot
async function boot() {
  resize();
  $('#ver').textContent = 'v' + VERSION;
  const prog = $('#loadBar'); let done = 0; const total = 10;
  const tick = p => p.then(r => { done++; prog.style.width = (done / total * 100) + '%'; return r; });
  const [rep, anv, city, tank, ship, ...carG] = await Promise.all([
    tick(loadGLB('models/reptile.glb')), tick(loadGLB('models/anvil.glb')), tick(loadGLB('models/buildings.glb')),
    tick(loadGLB('models/tank.glb')), tick(loadGLB('models/gunship.glb')),
    ...['taxi', 'basiccar', 'copcar', 'simplecarhigh'].map(n => tick(loadGLB('models/car_' + n + '.glb'))), tick(loadSfx()),
  ]);
  for (const k of ['small', 'medium', 'large']) { const g = city.scene.getObjectByName(k); g.position.set(0, 0, 0); KIT[k] = g; }
  TANK = tank.scene; SHIP = ship.scene; carG.slice(0, 4).forEach(g => CARS.push(g.scene));
  makeGround(); makeSkyline(); makeCity(); makeArmy();
  const anvClips = {}; for (const c of anv.animations) anvClips[c.name] = c;
  const repClips = retargetClips(anv.animations, hipsRest(anv), hipsRest(rep));
  mons.push(new Monster('reptile', rep, repClips, true), new Monster('anvil', anv, anvClips, false));
  for (const m of mons) m.baseY = m.model.position.y;
  mons[0].pos.set(-22, 0, 4); mons[1].pos.set(22, 0, -4); mons[0].faceTo(mons[1].pos); mons[1].faceTo(mons[0].pos);
  $('#loading').classList.add('hide'); $('#title').classList.remove('hide');
  setupTouch();
  requestAnimationFrame(frame);
}
// menus
$('#bStart').onclick = () => { $('#title').classList.add('hide'); $('#select').classList.remove('hide'); if (AC) AC.resume(); };
$('#bHelp').onclick = () => $('#help').classList.remove('hide');
$('#bHelpBack').onclick = () => $('#help').classList.add('hide');
$('#bSelBack').onclick = () => { $('#select').classList.add('hide'); $('#title').classList.remove('hide'); };
$('#bReptile').onclick = () => startFight('reptile');
$('#bAnvil').onclick = () => startFight('anvil');
$('#bResume').onclick = () => togglePause();
$('#bQuit').onclick = () => { fight.paused = false; toTitle(); };
$('#bRetry').onclick = () => startFight(playerKind);
$('#bOverTitle').onclick = () => toTitle();

// test hook (headless checks drive a fixed clock)
window.__kaiju = { throwMonster, tryGrab, stats, dbg, CLIPS: () => Object.keys(mons[0].actions), fight, mons, tanksBox: () => tanks.map(t => new THREE.Box3().setFromObject(t.g).getSize(new THREE.Vector3()).toArray().map(v => +v.toFixed(1))), buildings, tanks, step, setClock: v => (fixedClock = v), startFight, render: () => composer.render(), VERSION };
boot().catch(e => { console.error(e); $('#loading').textContent = 'Could not load: ' + e.message; });
