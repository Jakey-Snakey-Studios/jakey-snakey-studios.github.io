/* The stage: loads any alley, swaps between them, and draws lane, pins, ball, mirror and cameras.
   Light is baked in Blender (design/alley_kit.py); moving things are lit live to match. */
import * as THREE from 'three';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './lib/jsm/libs/meshopt_decoder.module.js';
import { RGBELoader } from './lib/jsm/loaders/RGBELoader.js';
import { ALLEYS, BONUS, BALLS, PINS } from './alleys.js';

/* Same film look as Blender's "AgX - Medium High Contrast" */
{ const src = THREE.ShaderChunk.tonemapping_pars_fragment, a = src.indexOf('vec3 AgXToneMapping'), b = src.indexOf('\n}', a) + 2;
  const mine = src.slice(a, b).replace('vec3 AgXToneMapping', 'vec3 CustomToneMapping').replace(/(color = agxDefaultContrastApprox\( color \);)/, '$1\n\tcolor = pow( color, vec3( 1.18 ) ); { float l = dot( color, vec3( .2126, .7152, .0722 ) ); color = l + 1.12 * ( color - l ); }');
  THREE.ShaderChunk.tonemapping_pars_fragment = src.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', '') + '\n' + mine; }


function rightWayRound(m) {
  const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); g.computeBoundingBox(); const o = g.boundingBox.getCenter(new THREE.Vector3());
    const N = g.index ? g.index.count : p.count, at = i => g.index ? g.index.getX(i) : i; let vol = 0, out = 0;
    for (let i = 0; i < N; i += 3) { a.fromBufferAttribute(p, at(i)).sub(o); b.fromBufferAttribute(p, at(i + 1)).sub(o); c.fromBufferAttribute(p, at(i + 2)).sub(o); vol += a.dot(b.cross(c)); }
    for (let i = 0; i < p.count; i++) out += a.fromBufferAttribute(p, i).sub(o).dot(b.fromBufferAttribute(n, i));
    if (vol < 0) { if (!g.index) g.setIndex([...Array(p.count).keys()]); const I = g.index; for (let i = 0; i < N; i += 3) { const t = I.getX(i); I.setX(i, I.getX(i + 2)); I.setX(i + 2, t); } }
    if (out < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
}
export async function createStage(scene, R, HZ, onStep = () => {}) {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(), hl = new RGBELoader(); R.toneMapping = THREE.CustomToneMapping;
  const [pinHi, pinLo, laneG] = await Promise.all([gl.loadAsync('./assets/models/pin.glb'), gl.loadAsync('./assets/models/pin_low.glb'), gl.loadAsync('./assets/lane/lane.glb')]); onStep(.2);
  let ballGeo; laneG.scene.traverse(o => { if (o.isMesh && o.name.startsWith('ballmesh')) ballGeo = o.geometry; });
  const res = new THREE.Vector2(), mir = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 2 }), vc = new THREE.PerspectiveCamera(), O = new THREE.Object3D(), C = new THREE.Color();
  const dim = { value: 1 }, tint = { value: new THREE.Color(1, 1, 1) };
  const shiny = (map, S, gain) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, S: { value: S }, mir: { value: mir.texture }, res: { value: res }, gain: { value: gain }, dim, tint },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D map, mir; uniform float S, gain, dim; uniform vec3 tint; uniform vec2 res; varying vec2 vU; varying vec3 vW;
      void main(){ vec3 c = texture2D(map, vU).rgb * S * dim * tint; vec2 u = gl_FragCoord.xy / res; u.y = 1. - u.y; vec3 V = cameraPosition - vW; float d = length(V), f = .04 + .96 * pow(1. - V.y / d, 5.);
        vec3 m = vec3(0.); float w = 0.; for (int i = -4; i <= 4; i++) { float x = float(i), g = exp(-x * x * .12); m += g * texture2D(mir, clamp(u + vec2(x * .0004, x * .0032), .001, .999)).rgb; w += g; } m /= w;
        f *= gain * mix(.35, 1., smoothstep(3.5, 21., d)); gl_FragColor = vec4(c * (1. - f * .55) + m * f, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const baked = (map, S, rough, e, spec, cut) => { const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: S, roughness: rough, envMapIntensity: e, specularIntensity: spec }); m.userData.S = S; m.userData.e = e; if (cut) { m.alphaMap = null; m.map = map; m.alphaTest = .5; m.side = THREE.DoubleSide; } return m; };

  /* pool water: the baked tiles ripple */
  const wt = { value: 0 }, wavy = m => { m.onBeforeCompile = h => { h.uniforms.wt = wt; h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wt;').replace('#include <emissivemap_fragment>', 'vec2 wv = vEmissiveMapUv + .006 * vec2(sin(vEmissiveMapUv.y * 70. + wt * 1.7) + sin(vEmissiveMapUv.x * 38. - wt * 1.1), cos(vEmissiveMapUv.x * 52. + wt * 1.4) + cos(vEmissiveMapUv.y * 31. - wt * .9)); totalEmissiveRadiance *= texture2D(emissiveMap, wv).rgb * (1. + .28 * pow(.5 + .5 * sin(wv.x * 160. + 2. * sin(wv.y * 90. + wt)), 6.));'); }; return m; };
  const SPIN = { mv_spin_fan: 3.2, mv_spin_disco: .5, mv_spin_earth: .35, mv_spin_saturn: .05 }, FLICK = { retro: 1, diner: 1, loft: 1, arcade: 1 };
  /* the modelled disco ball bakes badly, so hang the game's own mirror ball in its place */
  function mirror(v, o) { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), q = (b.max.x - b.min.x) / 2, m = new THREE.Mesh(new THREE.SphereGeometry(q, 40, 28), new THREE.MeshPhysicalMaterial({ map: bt('disco'), metalness: 1, roughness: .1, envMapIntensity: 1.8, emissive: 0xffffff, emissiveMap: bt('disco'), emissiveIntensity: .25 })), rod = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, b.max.y - b.min.y - q * 2 || .01, 8), new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 1, roughness: .3 })); v.remove(o); v.add(m, rod); m.position.copy(v.worldToLocal(new THREE.Vector3(c.x, b.min.y + q, c.z))); rod.position.copy(v.worldToLocal(new THREE.Vector3(c.x, (b.max.y + b.min.y + q * 2) / 2, c.z))); }
  function drift(t, dt) { wt.value = t; for (const m of now.movers) { const o = m.o; if (m.kind === 'spin') o.rotation.y += dt * (SPIN[m.name] || .4); else if (m.kind === 'spinz') o.rotation.z = m.name === 'mv_spinz_wheel' ? .5 * Math.sin(t * .35) : t * .4; else if (m.kind === 'sway') { o.rotation.z = .028 * Math.sin(t * .9 + m.p); o.rotation.x = .018 * Math.sin(t * .7 + m.p * 2); } else if (m.kind === 'bob') { o.position.y = m.y + .012 * Math.sin(t * 1.3 + m.p); o.rotation.y += dt * .06 * Math.sin(t * .2 + m.p); o.rotation.z = .02 * Math.sin(t * 1.1 + m.p); } }
    const g = now.mats.glow; if (g) { let k = api.pulse.glow ?? 1; /* a neon tube that buzzes now and then */ if (FLICK[now.id] && k === 1) { const q = (t * .13) % 1; if (q < .02) k = Math.sin(t * 90) > 0 ? 1 : .45; } g.emissiveIntensity = g.userData.S * dim.value * k; } }

  /* ---- loading an alley ---- */
  const cache = new Map();
  async function load(id, step = () => {}) {
    if (cache.has(id)) return cache.get(id);
    const T = id === 'bonus' ? BONUS : ALLEYS[id], D = T.dir || `./assets/alleys/${id}/`; let n = 0, all = 16; const s = v => (step(Math.min(1, ++n / all)), v), get = p => p.then(s);
    const scale = await get(fetch(D + 'bake.json').then(r => r.json())), keys = Object.keys(scale).filter(k => k !== 'cut'), cut = scale.cut || []; all = keys.length + 5;
    const [glb, env, spots, sky, ...maps] = await Promise.all([get(gl.loadAsync(D + 'set.glb')), get(hl.loadAsync(D + 'env.hdr')), get(fetch(D + 'spots.json').then(r => r.json())), get(tl.loadAsync(D + 'sky.webp')), ...keys.map(k => get(tl.loadAsync(D + k + '.webp')))]);
    const tex = {}; keys.forEach((k, i) => { const t = maps[i]; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 16; tex[k] = t; }); env.mapping = THREE.EquirectangularReflectionMapping;
    const M = k => { const S = scale[k], c = cut.includes(k);
      if (k === 'lane') return shiny(tex.lane, S, id === 'cosmic' || id === 'ice' ? .85 : .62); if (k === 'approach') return shiny(tex.approach, S, .4);
      if (k === 'rails') return baked(tex[k], S, .3, .4, .35); if (k === 'walls') return baked(tex[k], S, .3, .5, .4); if (k === 'ground') return baked(tex[k], S, id === 'cosmic' ? .25 : .85, id === 'cosmic' ? .6 : .12, id === 'cosmic' ? .8 : .3); if (k === 'mv_water') return wavy(baked(tex[k], S, .06, .9, 1)); if (k === 'far' || k === 'high' || k === 'mv_ship') return baked(tex[k], S, .95, .05, .1, c);
      return baked(tex[k], S, id === 'ice' || id === 'cosmic' ? .3 : .6, id === 'ice' || id === 'cosmic' ? .5 : .28, .5, c); };
    const mats = {}, g = glb.scene, under = [], move = {}; g.updateMatrixWorld(true);
    g.traverse(o => { if (!o.isMesh) return; const k = o.name in scale || ['mark', 'pit', 'sky', 'chrome', 'ballmesh'].includes(o.name) ? o.name : o.name.replace(/[._]?\d+$/, ''); o.frustumCulled = false; if (k === 'ballmesh') { o.visible = false; return; }
      if (k === 'chrome') o.material = new THREE.MeshStandardMaterial({ color: 0xccccd2, metalness: 1, roughness: .16, envMapIntensity: .9 }); else if (k === 'mark') { o.material = new THREE.MeshBasicMaterial({ color: id === 'cosmic' ? 0x22e6ff : id === 'ice' ? 0x0a3a7a : 0x140a07 }); o.position.y += .0015; o.renderOrder = 1; } else if (k === 'pit') o.material = new THREE.MeshBasicMaterial({ color: 0x1c1512 });
      else if (k === 'sky') { sky.colorSpace = THREE.SRGBColorSpace; sky.flipY = false; o.material = new THREE.MeshBasicMaterial({ map: sky }); } else o.material = mats[k] || (mats[k] = M(k)); if (['lane', 'approach', 'mark'].includes(k)) under.push(o); if (k === 'mv_ship') move.ship = o; if (k === 'sky') move.sky = o; });
    /* the sky goes on past both edges, mirrored, so no camera sees where it stops */
    if (move.sky) { const k = move.sky, b = new THREE.Box3().setFromObject(k); k.material.side = THREE.DoubleSide; for (const e of [b.min.x, b.max.x]) { const c = k.clone(); c.scale.x *= -1; c.position.x = 2 * e - k.position.x; k.parent.add(c); } }
    /* the ground goes on behind the throwing line the same way: the tutorial camera sees past the edge of the walk-up floor. The raised strip beside the rails is left out, it would come up through that floor */
    if (mats.ground) { const k = g.getObjectByName('ground'); if (k?.isMesh) { const G0 = k.geometry, P0 = G0.attributes.position, I0 = G0.index, w = new THREE.Vector3(), low = []; const ok = i => { w.fromBufferAttribute(P0, i).applyMatrix4(k.matrixWorld); return w.y < -.05 || Math.abs(w.x) > 3.5; };
      for (let i = 0, n = I0 ? I0.count : P0.count; i < n; i += 3) { const t = [0, 1, 2].map(q => I0 ? I0.getX(i + q) : i + q); if (t.every(ok)) low.push(...t); }
      const G1 = new THREE.BufferGeometry(); for (const n in G0.attributes) G1.setAttribute(n, G0.attributes[n]); G1.setIndex(low); const c = new THREE.Mesh(G1, k.material), e = new THREE.Box3().setFromObject(k).max.z; c.position.copy(k.position); c.quaternion.copy(k.quaternion); c.scale.copy(k.scale); c.scale.z *= -1; c.position.z = 2 * e - k.position.z; c.frustumCulled = false; k.parent.add(c); } }
    /* the walls and ceiling stop just behind the throwing line. The tutorial cameras stand further back, so the shell goes on, mirrored, in those views only */
    { const end = o => new THREE.Box3().setFromObject(o).max.z, k = g.getObjectByName('room'), e = k ? end(k) : 0;
      /* furniture that stands against that last stretch goes along, or its baked shadow is left on the wall as a black panel. The cave's edge is ragged, so its two halves overlap */
      if (e > 1) { const c = new THREE.Group(), at = id === 'stone' ? e - .4 : e; g.updateWorldMatrix(true, true); const more = []; g.traverse(o => { if (o.isMesh && /^props/.test(o.name) && end(o) > 1) more.push(o); });
        for (const o of [k, ...more]) { const q = o.clone(); q.matrixAutoUpdate = true; o.matrixWorld.decompose(q.position, q.quaternion, q.scale); q.frustumCulled = false; c.add(q); }
        c.scale.z = -1; c.position.z = 2 * at; c.visible = false; c.name = 'behind'; g.add(c); } }
    /* moving parts turn or swing about the point the builder wrote down for them */
    const movers = []; for (const s of spots) { if (!s[0].startsWith('mv_')) continue; const o = g.getObjectByName(s[0]); if (!o) continue; const v = new THREE.Group(); v.position.set(s[1], s[3], -s[2]); g.add(v); v.updateMatrixWorld(true); v.attach(o); if (s[0] === 'mv_spin_disco') mirror(v, o); movers.push({ o: v, kind: s[0].split('_')[1], name: s[0], y: v.position.y, p: s[1] * 3 + s[2] }); }
    const A = { id, T, group: g, env, mats, under, move, tex, sky, spots, movers }; g.visible = false; scene.add(g); cache.set(id, A); return A;
  }
  function free(id) { const A = cache.get(id); if (!A || A === now) return; cache.delete(id); scene.remove(A.group); A.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); Object.values(A.tex).forEach(t => t.dispose()); A.sky?.dispose(); A.env.dispose(); }
  let now = null; const listeners = [];
  function use(id) { const A = cache.get(id), T = A.T; if (now) now.group.visible = false; now = A; A.group.visible = true; scene.environment = A.env; scene.background = new THREE.Color(T.sky ?? 0x05060a); R.toneMappingExposure = T.exp;
    top.color.set(T.key[0]); top.intensity = T.key[1]; hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); hemi.intensity = T.hemi[2]; lamp.color.set(T.lamp[0]); lamp.intensity = T.lamp[1]; lamp.distance = T.wide ? 9 : 5; lamp.position.set(0, .95, HZ + (T.wide ? 3 : 1.5)); mach.mats.paint.color.set(T.card || '#b3160f'); makeBulbs(A); wide = !!T.wide; dim.value = 1; listeners.forEach(f => f(A)); return A; }
  let wide = false;

  /* ---- light for moving things ---- */
  const lamp = new THREE.SpotLight(0xfff2dc, 9, 5, 1.15, .7, 1.6); lamp.target.position.set(0, .15, HZ - .4); scene.add(lamp, lamp.target);
  const top = new THREE.DirectionalLight(0xffe2b8, 1.1); top.position.set(.6, 4, 2.5); const hemi = new THREE.HemisphereLight(0xbfe6e6, 0xc98a4a, .55); scene.add(top, hemi);
  const flash = new THREE.PointLight(0xffffff, 0, 14, 1.4); flash.position.set(0, 1.6, HZ + 1.6); scene.add(flash); const burst = { k: 0, x: 0, c: new THREE.Color(0xffffff) }; listeners.push(() => { burst.k = 0; flash.intensity = 0; }); function glare(c, k, x = 0) { burst.c.set(c); burst.x = x; burst.k = Math.max(burst.k, k); if (flash.intensity < .3) { flash.color.copy(burst.c); flash.position.x = x; } }

  /* ---- pins ---- */
  const pinM = [new THREE.MeshPhysicalMaterial(), new THREE.MeshPhysicalMaterial()], geos = {};
  for (const [k, src] of [['hi', pinHi], ['lo', pinLo]]) { geos[k] = []; src.scene.updateMatrixWorld(true); src.scene.traverse(m => { if (!m.isMesh) return; rightWayRound(m); const q = m.geometry.clone().applyMatrix4(m.matrixWorld).scale(.94, 1, .94); geos[k][/trip/i.test(m.material.name) ? 1 : 0] = q; }); }
  const sets = { hi: geos.hi.map((g, i) => new THREE.InstancedMesh(g, pinM[i], 10)), lo: geos.lo.map((g, i) => new THREE.InstancedMesh(g, pinM[i], 100)) }; for (const k in sets) for (const m of sets[k]) { m.frustumCulled = false; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  const sign = [-1, 1].map(s => { const g = new THREE.Group(); geos.hi.forEach((q, i) => g.add(new THREE.Mesh(q, new THREE.MeshPhysicalMaterial({ color: i ? 0xc40d12 : 0xf2efe8, roughness: .22, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .55 })))); g.position.set(s * .1, .7, HZ + .48); g.rotation.z = -s * .62; g.scale.setScalar(1.75); scene.add(g); return g; });
  listeners.push(A => sign.forEach(g => { g.visible = A.id === 'retro'; }));
  function pinStyle(k) { const P = PINS[k] || PINS.classic; [P.a, P.b].forEach((d, i) => { pinM[i].setValues({ color: 0xffffff, roughness: .3, metalness: 0, clearcoat: 0, clearcoatRoughness: .05, iridescence: 0, emissive: 0x000000, emissiveIntensity: 1, envMapIntensity: .55, ...d }); if (d.metalness) pinM[i].envMapIntensity = 1.1; pinM[i].needsUpdate = true; }); }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), one = new THREE.Vector3(1, 1, 1), Q = new THREE.Quaternion(), V = new THREE.Vector3(), MX = new THREE.Matrix4();
  function drawPins(P) { const k = P.length > 10 ? 'lo' : 'hi'; for (const q in sets) for (const m of sets[q]) m.visible = q === k; for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.gone || (p.held && p.y > (wide ? 2.8 : .78))) MX.copy(zero); else MX.compose(V.set(p.x, p.y, p.z), Q.set(...p.q), one); sets[k][0].setMatrixAt(i, MX); sets[k][1].setMatrixAt(i, MX); } for (const m of sets[k]) m.instanceMatrix.needsUpdate = true; }

  /* ---- ball ---- */
  const ballT = {}, bt = f => ballT[f] || (ballT[f] = (() => { const t = tl.load(`./assets/balls/${f}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t; })());
  const ball = new THREE.Mesh(ballGeo, new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .03 })); scene.add(ball); let ballId = '';
  function ballStyle(k) { const d = BALLS[k]; ballId = k; const m = ball.material; m.map = bt(k); m.emissiveMap = d.glow ? bt(k + '_e') : null; m.emissive.set(d.glow ? 0xffffff : 0); m.emissiveIntensity = d.glow || 0; m.roughness = d.rough ?? .15; m.metalness = d.metal || 0; m.clearcoat = d.coat ?? 1; m.iridescence = d.irid || 0; m.envMapIntensity = d.metal ? 1.3 : 1; m.needsUpdate = true; return d; }
  /* the planet turning inside Cosmic's neon rings */
  const planet = new THREE.Mesh(ballGeo, new THREE.MeshPhysicalMaterial({ map: bt('galaxy'), emissiveMap: bt('galaxy_e'), emissive: 0xffffff, emissiveIntensity: 1.6, roughness: .3, clearcoat: 1 })); planet.scale.setScalar(2.5); planet.position.set(0, 1.06, HZ + .55); planet.visible = false; scene.add(planet); listeners.push(A => { planet.visible = A.id === 'cosmic'; });
  /* the pin machine: a sweep bar on two arms that slide through overhead pivots, and a table with a cup for every pin */
  const mach = await gl.loadAsync('./assets/machine/machine.glb').then(g => { const nm = tl.load('./assets/machine/metal_n.webp'), rm = tl.load('./assets/machine/metal_r.webp'); for (const t of [nm, rm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    const mats = { paint: new THREE.MeshPhysicalMaterial({ color: 0xb3160f, roughness: .42, roughnessMap: rm, clearcoat: .7, clearcoatRoughness: .18, normalMap: nm, normalScale: new THREE.Vector2(.25, .25), envMapIntensity: .6 }), steel: new THREE.MeshStandardMaterial({ color: 0xc4c7cf, metalness: 1, roughness: .55, roughnessMap: rm, normalMap: nm, normalScale: new THREE.Vector2(.5, .5), envMapIntensity: .9 }), dark: new THREE.MeshStandardMaterial({ color: 0x23262c, metalness: .7, roughness: .75, roughnessMap: rm, normalMap: nm, envMapIntensity: .8 }), rubber: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .85, envMapIntensity: .4 }), bulb: new THREE.MeshBasicMaterial({ color: 0xffffff }) };
    const m = { mats }; g.scene.updateMatrixWorld(true); for (const k of ['bar', 'bar_wide', 'arm', 'pivot', 'table', 'cup', 'table_wide']) { const o = g.scene.getObjectByName(k); o.removeFromParent(); o.traverse(q => { if (q.isMesh) { q.material = mats[q.material.name] || mats.steel; q.frustumCulled = false; } }); const h = new THREE.Group(); h.add(o); m[k] = h; } return m; });
  const rake = new THREE.Group(), side = [-1, 1].map(s => ({ s, arm: mach.arm.clone(), pivot: mach.pivot.clone() })), cups = []; rake.add(mach.bar, mach.bar_wide, mach.table, mach.table_wide, ...side.flatMap(q => [q.arm, q.pivot]));
  mach.cup.updateMatrixWorld(true); mach.cup.traverse(q => { if (!q.isMesh) return; const I = new THREE.InstancedMesh(q.geometry, q.material, 100), X = new THREE.Matrix4(); I.frustumCulled = false; for (let r = 0; r < 10; r++) for (let i = 0; i < 10; i++) I.setMatrixAt(r * 10 + i, X.makeTranslation((i - 4.5 + (r % 2 ? .25 : -.25)) * .31, 0, 1.7 - r * .27).multiply(q.matrixWorld)); cups.push(I); }); mach.table_wide.add(...cups);
  rake.visible = false; scene.add(rake); let mw = false; listeners.push(A => { mw = !!A.T.wide; mach.bar.visible = mach.table.visible = !mw; mach.bar_wide.visible = mach.table_wide.visible = mw; const c = A.T.bulb; mach.mats.bulb.color.setRGB(c[0] * .8, c[1] * .8, c[2] * .8); });
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  /* y, z: the bar as the physics has it. lift: how far the table hangs above its grip on standing pins */
  function machine(y, z, lift) {
    rake.visible = true; const w = mw, px = w ? 1.69 : .74, py = w ? 3.25 : 1.15, pz = HZ + (w ? 1.2 : -.3); (w ? mach.bar_wide : mach.bar).position.set(0, y, z);
    for (const q of side) { const ay = y + .09, az = z - .03; q.arm.position.set(q.s * px, ay, az); q.arm.quaternion.setFromUnitVectors(up, dir.set(0, py - ay, pz - az).normalize()); q.pivot.position.set(q.s * px, py, pz); q.pivot.quaternion.copy(q.arm.quaternion); q.arm.scale.y = w ? 1.95 : .62; q.arm.visible = q.pivot.visible = y < (w ? 3 : .5); }
    (w ? mach.table_wide : mach.table).position.set(0, lift, HZ);
  }

  /* ---- soft contact shadows ---- */
  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.35, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }), 101); sh.renderOrder = 2; sh.frustumCulled = false; scene.add(sh);
  function shadows(b, show, P, half) { let n = 0; const put = (x, z, s) => { O.position.set(x, .002, z); O.scale.set(s, 1, s); O.updateMatrix(); sh.setMatrixAt(n++, O.matrix); }; const r = b.scale.x; if (show && b.position.y > .05) put(b.position.x, b.position.z, .34 * r * (1 + Math.max(0, b.position.y - .11 * r) * .7)); for (const p of P) if (!p.gone && !p.held && p.cy > 0 && p.cy < .24 && Math.abs(p.cx) < half + .02 && p.cz > HZ - .95) put(p.cx, p.cz, .2); sh.count = n; sh.instanceMatrix.needsUpdate = true; }

  /* ---- bulbs that chase the ball ---- */
  const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.7)'); r.addColorStop(.25, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  let bulbs, glow, BL = [], pos, col;
  function makeBulbs(A) { if (bulbs) { scene.remove(bulbs, glow); bulbs.dispose(); glow.geometry.dispose(); } BL = A.spots.filter(s => s[0] === 'bulb'); const n = BL.length; pos = new Float32Array(n * 3); col = new Float32Array(n * 3); bulbs = new THREE.InstancedMesh(bulbG, bulbM, n); bulbs.frustumCulled = false; BL.forEach((b, i) => { O.scale.setScalar(1); O.position.set(b[1], b[3], -b[2]); O.updateMatrix(); bulbs.setMatrixAt(i, O.matrix); pos.set([b[1], b[3], -b[2]], i * 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); glow = new THREE.Points(g, glowM); glow.frustumCulled = false; scene.add(bulbs, glow); }
  const bulbG = new THREE.SphereGeometry(.0145, 12, 8), bulbM = new THREE.MeshBasicMaterial({ color: 0xffffff }), glowM = new THREE.PointsMaterial({ size: .16, map: glowT, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  function lights(t, ballY, party) { const c = now.T.bulb; for (let i = 0; i < BL.length; i++) { const b = BL[i], rail = b[3] < .3; let k = 1.15 + .25 * Math.sin(t * 2 + b[2]); if (rail && ballY !== null) k = .3 + 2.2 * Math.exp(-((b[2] - ballY) ** 2) * 1.2); if (party) k = (i + Math.floor(t * 10)) % 3 ? .25 : 2.6; C.setRGB(c[0] * k, c[1] * k, c[2] * k); bulbs.setColorAt(i, C); col.set([.18 * c[0] * k, .18 * c[1] * k, .18 * c[2] * k], i * 3); } if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true; glow.geometry.attributes.color.needsUpdate = true; }
  /* whole-room dimming for the strike shows */
  let tt = 0, dimTo = 1; function setDim(k) { dimTo = k; }
  function tick(dt) { planet.rotation.y += dt * .5; dim.value += (dimTo - dim.value) * (1 - Math.exp(-dt * 4)); for (const k in now.mats) { const m = now.mats[k]; if (m.userData.S) { m.emissiveIntensity = m.userData.S * dim.value * (api.pulse[k] ?? 1); m.envMapIntensity = m.userData.e * dim.value; } } hemi.intensity = now.T.hemi[2] * (.35 + .65 * dim.value); top.intensity = now.T.key[1] * (.2 + .8 * dim.value); drift(tt += dt, dt); if (now.move.sky) now.move.sky.material.color.setScalar(.3 + .7 * dim.value); const e = 1 - Math.exp(-dt * 9); flash.intensity += (burst.k - flash.intensity) * e; flash.color.lerp(burst.c, e); flash.position.x += (burst.x - flash.position.x) * e; burst.k *= Math.exp(-dt * 3); }

  /* ---- cameras, measured from arcade games: hor is the horizon's height on screen from the top ---- */
  const tan = f => Math.tan(f * Math.PI / 360), K = { x: 0, y: .65, z: 5.1, fov: 20, hor: .44, yaw: 0 }; let shot = 'aim', shakeA = 0, T0 = 0;
  const shake = v => { shakeA = Math.min(.035, shakeA + v); };
  function shoot(cam, name, { x = 0, ballZ = 0, t = 0, side = 1 }, dt) {
    const w = wide, zf = Math.max(HZ + (w ? 6.6 : 5.2), ballZ + (w ? 4.4 : 3.2)); T0 += dt;
    const g = { aim: w ? { x: x * .3, y: 1.0, z: 5.6, fov: 17.6, hor: .41 } : { x: x * .35, y: .65, z: 5.1, fov: 15, hor: .44 }, hold: w ? { x: x * .7 + side * .55, y: .9, z: 5.3, fov: 29, hor: .43, yaw: side * .08 } : { x: x * .7 + side * .4, y: 1.02, z: 4.7, fov: 28, hor: .39, yaw: side * .065 }, follow: w ? { x: 0, y: 1.0, z: Math.min(5.6, zf), fov: 30, hor: .36 } : { x: 0, y: .6, z: Math.min(5.1, zf), fov: 23, hor: .43 }, pins: w ? { x: 0, y: 1.02, z: HZ + 5.4, fov: 34, hor: .3 } : { x: 0, y: .42, z: HZ + 2.35, fov: 26, hor: .5 },
      party: { x: Math.sin(T0 * .5) * .25, y: .85, z: HZ + 8.4, fov: 27, hor: .62 }, replay: { x: side * (w ? 2.6 : 1.02), y: w ? .9 : .5, z: HZ + (w ? 4.4 : 1.7) - t * .35, fov: w ? 46 : 40, hor: .4, yaw: side * (w ? .5 : .62) }, ball: { x: .05, y: .2, z: 1.3, fov: 28, hor: .3 }, learn: side > 0 ? { x: 1.15, y: 1.35, z: 5.2, fov: 32, hor: .42, yaw: .36 } : { x: -1.9, y: 1.35, z: 5.2, fov: 32, hor: .42, yaw: -.2 }, learnCam: { x: side > 0 ? 1.2 : -1.6, y: 1.3, z: 5.9, fov: 33, hor: .42, yaw: side > 0 ? .38 : -.02 }, rack: { x: Math.sin(T0 * .3) * .12, y: .4, z: HZ + 2.2, fov: 25, hor: .42 }, menu: now?.id === 'retro' ? { x: Math.sin(T0 * .16) * .4, y: .7, z: 5 + Math.sin(T0 * .09) * .6, fov: 22, hor: .42, yaw: Math.sin(T0 * .16) * .02 } : { x: Math.sin(T0 * .16) * .55, y: .95 + Math.sin(T0 * .11) * .15, z: 4.2 + Math.sin(T0 * .09) * 1.2, fov: 24, hor: .43, yaw: Math.sin(T0 * .16) * .035 } }[name];
    const cut = name !== shot && ['pins', 'replay', 'party', 'aim'].includes(name) && !(name === 'aim' && (shot === 'menu' || shot === 'hold')) || name !== shot && shot === 'replay', k = cut ? 1 : 1 - Math.exp(-dt * (name === 'follow' ? 7 : name === 'hold' ? 4 : name === 'menu' || name === 'ball' || name.startsWith('learn') || name === 'rack' ? 2.6 : 5)); shot = name; g.yaw ??= 0; const more = now?.group.getObjectByName('behind'); if (more) more.visible = name.startsWith('learn');
    for (const q in g) K[q] += (g[q] - K[q]) * k; shakeA *= Math.exp(-dt * 7);
    api.eye.set(K.x, K.y, K.z); cam.position.set(K.x + (Math.random() - .5) * shakeA, K.y + (Math.random() - .5) * shakeA, K.z); cam.rotation.order = 'YXZ'; cam.rotation.set(-Math.atan((.5 - K.hor) * 2 * tan(K.fov)), K.yaw, 0); if (cam.fov !== K.fov) { cam.fov = K.fov; cam.updateProjectionMatrix(); }
  }
  /* one plane clips the mirror pass at floor level */
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 100); R.clippingPlanes = [clip]; const noMirror = [sh];
  function render(cam) {
    R.getDrawingBufferSize(res); const w = res.x >> 1, h = res.y >> 1; if (mir.width !== w || mir.height !== h) mir.setSize(w, h);
    vc.copy(cam, false); vc.position.y = -cam.position.y; vc.rotation.order = 'YXZ'; vc.rotation.set(-cam.rotation.x, cam.rotation.y, 0); vc.updateMatrixWorld(true); const U = now.under.concat(noMirror);
    for (const o of U) { o.userData.v = o.visible; o.visible = false; } clip.constant = -.001; R.setRenderTarget(mir); R.render(scene, vc); R.setRenderTarget(null); clip.constant = 100; for (const o of U) o.visible = o.userData.v; R.render(scene, cam);
  }
  const api = { pulse: {}, eye: new THREE.Vector3(0, 1, 5), ballTex: bt, load, free, use, get now() { return now; }, cache, onUse: f => listeners.push(f), drawPins, pinStyle, ball, ballStyle, get ballId() { return ballId; }, rake, machine, shadows, lights, setDim, tick, shoot, shake, render, flash, glare, glowT, gl, noMirror, geos }; return api;
}
