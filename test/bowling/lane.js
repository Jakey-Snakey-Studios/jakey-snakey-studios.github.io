/* The arcade lane: Blender-baked light in textures, a live mirror on the lane, and the four camera shots.
   Built by design/lane_kit.py. Each alley can swap the baked set and keep everything else. */
import * as THREE from 'three';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from './lib/jsm/loaders/RGBELoader.js';

/* Same film look as Blender's "AgX - Medium High Contrast" */
{ const src = THREE.ShaderChunk.tonemapping_pars_fragment, a = src.indexOf('vec3 AgXToneMapping'), b = src.indexOf('\n}', a) + 2;
  const mine = src.slice(a, b).replace('vec3 AgXToneMapping', 'vec3 CustomToneMapping').replace(/(color = agxDefaultContrastApprox\( color \);)/, '$1\n\tcolor = pow( color, vec3( 1.18 ) ); { float l = dot( color, vec3( .2126, .7152, .0722 ) ); color = l + 1.12 * ( color - l ); }');
  THREE.ShaderChunk.tonemapping_pars_fragment = src.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', '') + '\n' + mine; }

export async function buildLane(scene, R, HZ, spots, onStep = () => {}) {
  const D = './assets/lane/', gl = new GLTFLoader(), tl = new THREE.TextureLoader(); let n = 0; const step = v => (onStep(++n / 13), v);
  const get = p => p.then(step), names = ['lane', 'approach', 'rails', 'panel', 'walls', 'mask', 'high'];
  const [glb, pinG, env, bulbsAt, scale, ballMap, ...maps] = await Promise.all([get(gl.loadAsync(D + 'lane.glb')), get(gl.loadAsync('./assets/models/pin.glb')), get(new RGBELoader().loadAsync(D + 'env.hdr')), get(fetch(D + 'bulbs.json').then(r => r.json())), get(fetch(D + 'bake.json').then(r => r.json())), get(tl.loadAsync(D + 'ball.webp')), ...names.map(k => get(tl.loadAsync(D + k + '.webp')))]);
  R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = 1.27;
  env.mapping = THREE.EquirectangularReflectionMapping; scene.environment = env; scene.background = new THREE.Color().setRGB(.0175, .021, .035);
  const T = {}; names.forEach((k, i) => { const t = maps[i]; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 16; T[k] = t; }); ballMap.colorSpace = THREE.SRGBColorSpace; ballMap.flipY = false;

  /* mirror: the scene seen from under the lane, reused upside down */
  const mir = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 2 }), res = new THREE.Vector2(), vc = new THREE.PerspectiveCamera();
  const shiny = (k, gain) => new THREE.ShaderMaterial({ uniforms: { map: { value: T[k] }, S: { value: scale[k] }, mir: { value: mir.texture }, res: { value: res }, gain: { value: gain } },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D map, mir; uniform float S, gain; uniform vec2 res; varying vec2 vU; varying vec3 vW;
      void main(){ vec3 c = texture2D(map, vU).rgb * S; vec2 u = gl_FragCoord.xy / res; u.y = 1. - u.y; vec3 V = cameraPosition - vW; float d = length(V), f = .04 + .96 * pow(1. - V.y / d, 5.);
        vec3 m = vec3(0.); float w = 0.; for (int i = -4; i <= 4; i++) { float x = float(i), g = exp(-x * x * .12); m += g * texture2D(mir, clamp(u + vec2(x * .0004, x * .0032), .001, .999)).rgb; w += g; } m /= w;
        f *= gain * mix(.35, 1., smoothstep(3.5, 12., d)); gl_FragColor = vec4(c * (1. - f * .55) + m * f, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const baked = (k, rough, coat, e, spec = 1) => new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: T[k], emissiveIntensity: scale[k], roughness: rough, clearcoat: coat, clearcoatRoughness: .12, envMapIntensity: e, specularIntensity: spec });
  const mats = { lane: shiny('lane', .62), approach: shiny('approach', .4), rails: baked('rails', .3, 0, .4, .35), panel: baked('panel', .6, .25, .35), walls: baked('walls', .3, 0, .5, .4), mask: baked('mask', .5, .3, .3), high: baked('high', .9, 0, .1), pit: new THREE.MeshBasicMaterial({ color: 0x2a211b }), chrome: new THREE.MeshStandardMaterial({ color: 0xccccd2, metalness: 1, roughness: .16, envMapIntensity: .9 }), mark: new THREE.MeshBasicMaterial({ color: 0x140a07 }) };
  const under = [], root = glb.scene; let ballGeo; root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; const k = o.name.replace(/[._]?\d+$/, ''); if (k === 'ballmesh') { ballGeo = o.geometry; o.visible = false; return; } o.material = mats[k] || mats.panel; if (k === 'lane' || k === 'approach' || k === 'mark') under.push(o); if (k === 'mark') { o.position.y += .0015; o.renderOrder = 1; } o.frustumCulled = false; });
  scene.add(root);

  /* the pin model arrives inside out: turn any such part the right way round */
  const flipped = []; pinG.scene.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); g.computeBoundingBox(); const o = g.boundingBox.getCenter(new THREE.Vector3());
    const N = g.index ? g.index.count : p.count, at = i => g.index ? g.index.getX(i) : i; let vol = 0, out = 0;
    for (let i = 0; i < N; i += 3) { a.fromBufferAttribute(p, at(i)).sub(o); b.fromBufferAttribute(p, at(i + 1)).sub(o); c.fromBufferAttribute(p, at(i + 2)).sub(o); vol += a.dot(b.cross(c)); }
    for (let i = 0; i < p.count; i++) out += a.fromBufferAttribute(p, i).sub(o).dot(b.fromBufferAttribute(n, i));
    if (vol < 0) { if (!g.index) g.setIndex([...Array(p.count).keys()]); const I = g.index; for (let i = 0; i < N; i += 3) { const t = I.getX(i); I.setX(i, I.getX(i + 2)); I.setX(i + 2, t); } }
    if (out < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    flipped.push([m.material.name, vol < 0, out < 0]);
  });
  /* pins and ball */
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf2efe8, roughness: .22, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .55 }), red = new THREE.MeshPhysicalMaterial({ color: 0xc40d12, roughness: .22, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .55 });
  const pins = spots.map(() => { const g = new THREE.Group(), o = pinG.scene.clone(true); o.traverse(m => { if (m.isMesh) m.material = /trip/i.test(m.material.name) ? red : white; }); o.scale.set(.94, 1, .94); g.add(o); scene.add(g); return g; });
  /* the bar that sweeps fallen pins away */
  const rake = new THREE.Group(), rb = new THREE.Mesh(new THREE.BoxGeometry(1.58, .15, .03), new THREE.MeshPhysicalMaterial({ color: 0xb3160f, roughness: .3, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: .5 })), rc = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 1.58, 20).rotateZ(Math.PI / 2), mats.chrome); rb.position.y = -.035; rc.position.y = .06; rake.add(rb, rc); rake.visible = false; scene.add(rake);
  /* the crossed pins on the sign are the same real pin model */
  for (const s of [-1, 1]) { const o = pinG.scene.clone(true); o.traverse(m => { if (m.isMesh) m.material = /trip/i.test(m.material.name) ? red : white; }); const g = new THREE.Group(); g.add(o); g.position.set(s * .1, .7, HZ + .48); g.rotation.z = -s * .62; g.scale.setScalar(1.75); scene.add(g); }
  const ball = new THREE.Mesh(ballGeo, new THREE.MeshPhysicalMaterial({ map: ballMap, roughness: .15, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1 })); scene.add(ball);
  const lamp = new THREE.SpotLight(0xfff2dc, 9, 5, 1.15, .7, 1.6); lamp.position.set(0, .95, HZ + 1.5); lamp.target.position.set(0, .15, HZ - .4); scene.add(lamp, lamp.target);
  const top = new THREE.DirectionalLight(0xffe2b8, 1.1); top.position.set(.6, 4, 2.5); scene.add(top, new THREE.HemisphereLight(0xbfe6e6, 0xc98a4a, .55));

  /* soft contact shadows, drawn over the lane */
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; { const g = sc.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.35, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const sm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }), sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sh = [];
  for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(sg, sm); m.renderOrder = 2; m.scale.setScalar(i ? .2 : .34); scene.add(m); under.push(m); sh.push(m); }

  /* bulbs and their glow */
  const bg = new THREE.SphereGeometry(.0145, 12, 8), bulbs = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbsAt.length), O = new THREE.Object3D(), C = new THREE.Color(), pos = new Float32Array(bulbsAt.length * 3), col = new Float32Array(bulbsAt.length * 3);
  const B = bulbsAt.map(([x, y, z], i) => { O.position.set(x, z, -y); O.updateMatrix(); bulbs.setMatrixAt(i, O.matrix); pos.set([x, z, -y], i * 3); return { rail: z < .5, y, x }; }); bulbs.frustumCulled = false; scene.add(bulbs);
  const gc = document.createElement('canvas'); gc.width = gc.height = 64; { const g = gc.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.7)'); r.addColorStop(.25, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const glow = new THREE.Points(pg, new THREE.PointsMaterial({ size: .16, map: new THREE.CanvasTexture(gc), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.frustumCulled = false; scene.add(glow);
  const wp = []; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) wp.push(s * 2.7, 1.05, -(1.2 + i * 2.45));
  const halo = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)), new THREE.PointsMaterial({ size: 1.1, color: 0xb07a40, map: glow.material.map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.frustumCulled = false; scene.add(halo);
  function lights(t, ballY, party) {
    for (let i = 0; i < B.length; i++) { const b = B[i]; let k = 1.15 + .25 * Math.sin(t * 2 + b.y); if (b.rail && ballY !== null) k = .3 + 2.2 * Math.exp(-((b.y - ballY) ** 2) * 1.2); if (party) k = (i + Math.floor(t * 10)) % 2 ? 2.4 : .2; C.setRGB(3 * k, 1.9 * k, .85 * k); bulbs.setColorAt(i, C); col.set([.55 * k, .33 * k, .13 * k], i * 3); }
    bulbs.instanceColor.needsUpdate = true; pg.attributes.color.needsUpdate = true;
  }

  /* camera shots, measured from arcade games: horizon is its height on screen from the top */
  const tan = f => Math.tan(f * Math.PI / 360), K = { x: 0, y: .65, z: 5.1, fov: 18, hor: .4 }; let shot = 'aim';
  function shoot(cam, name, { x = 0, ballZ = 0 }, dt) {
    const zf = Math.max(HZ + 5.2, ballZ + 3.2);
    const g = name === 'pins' ? { x: 0, y: .42, z: HZ + 2.35, fov: 26, hor: .5 } : name === 'follow' ? { x: 0, y: .6, z: Math.min(5.1, zf), fov: 22, hor: .4 } : { x: x * .35, y: .65, z: 5.1, fov: 18, hor: .4 };
    const k = name !== shot && (name === 'pins' || shot === 'pins') ? 1 : 1 - Math.exp(-dt * (name === 'follow' ? 7 : 5)); shot = name;
    for (const q in g) K[q] += (g[q] - K[q]) * k;
    cam.position.set(K.x, K.y, K.z); cam.rotation.set(-Math.atan((.5 - K.hor) * 2 * tan(K.fov)), 0, 0); if (cam.fov !== K.fov) { cam.fov = K.fov; cam.updateProjectionMatrix(); }
  }
  /* one plane clips the mirror pass at floor level; the main pass pushes it out of the way */
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 100); R.clippingPlanes = [clip];
  function render(cam) {
    R.getDrawingBufferSize(res); const w = res.x >> 1, h = res.y >> 1; if (mir.width !== w || mir.height !== h) mir.setSize(w, h);
    vc.copy(cam, false); vc.position.y = -cam.position.y; vc.rotation.set(-cam.rotation.x, 0, 0); vc.updateMatrixWorld(true);
    for (const o of under) { o.userData.v = o.visible; o.visible = false; } clip.constant = -.001; R.setRenderTarget(mir); R.render(scene, vc); R.setRenderTarget(null); clip.constant = 100; for (const o of under) o.visible = o.userData.v;
    R.render(scene, cam);
  }
  function shadows(b, show, P) { sh[0].visible = show && b.y > .05; sh[0].position.set(b.x, .002, b.z); P.forEach((p, i) => { const s = sh[i + 1]; s.visible = !p.gone && !p.held && p.cy > 0 && p.cy < .24 && Math.abs(p.cx) < .55 && p.cz > HZ - .95; s.position.set(p.cx, .002, p.cz); }); }
  return { pins, ball, lights, shoot, render, shadows, mats, lamp, top, flipped, rake };
}
