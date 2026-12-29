/* A stand-in room: the Loft from Motion Bowling, light already baked in. Its open floor is the ring for now. */
import * as THREE from 'three';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './lib/jsm/libs/meshopt_decoder.module.js';
import { RGBELoader } from './lib/jsm/loaders/RGBELoader.js';
const D = './assets/room/';
export async function makeRoom(scene, step = () => {}) {
  const tl = new THREE.TextureLoader(), got = p => p.then(v => (step(), v)), scale = await fetch(D + 'bake.json').then(r => r.json()), cut = scale.cut || [], keys = Object.keys(scale).filter(k => k !== 'cut');
  const [glb, env, sky, ...maps] = await Promise.all([got(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(D + 'set.glb')), got(new RGBELoader().loadAsync(D + 'env.hdr')), got(tl.loadAsync(D + 'sky.webp')), ...keys.map(k => got(tl.loadAsync(D + k + '.webp')))]);
  env.mapping = THREE.EquirectangularReflectionMapping; scene.environment = env; scene.environmentIntensity = .75; scene.background = new THREE.Color(0x05060a); const mats = {};
  keys.forEach((k, i) => { const t = maps[i]; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; mats[k] = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color().setScalar(scale[k]), ...(cut.includes(k) ? { alphaTest: .5, side: THREE.DoubleSide } : {}) }); });
  const g = glb.scene; g.traverse(o => { if (!o.isMesh) return; const k = o.name in scale || ['mark', 'pit', 'sky', 'chrome', 'ballmesh'].includes(o.name) ? o.name : o.name.replace(/[._]?\d+$/, ''); o.frustumCulled = false; if (k === 'ballmesh' || k === 'mark') o.visible = false; else if (k === 'chrome') o.material = new THREE.MeshStandardMaterial({ color: 0xccccd2, metalness: 1, roughness: .16 }); else if (k === 'pit') o.material = new THREE.MeshBasicMaterial({ color: 0x1c1512 }); else if (k === 'sky') { sky.colorSpace = THREE.SRGBColorSpace; sky.flipY = false; o.material = new THREE.MeshBasicMaterial({ map: sky }); } else if (mats[k]) o.material = mats[k]; });
  scene.add(g);
  const key = new THREE.SpotLight(0xffe2bd, 60, 9, .62, .6, 1.6); key.position.set(1.1, 3.6, 4.4); key.target.position.set(0, .9, 1.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.camera.near = 1; key.shadow.camera.far = 8; const rim = new THREE.SpotLight(0xff7a5a, 26, 8, .8, .8, 1.6); rim.position.set(-1.8, 2.9, -.8); rim.target.position.set(0, 1.2, 1.6); scene.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0xb8c8e8, 0x7a4a2a, .5));
  /* only the shadow is drawn here; the floor's own light is baked */
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(6, 5).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .55 })); sh.position.set(0, .006, 2.4); sh.receiveShadow = true; scene.add(sh); return g;
}
