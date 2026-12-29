/* The move library (tools/bake.mjs) as three.js clips, on the street skeleton. */
import * as THREE from 'three';
export function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), d = new Int16Array(buf, 4 + n), out = {};
  for (const [k, c] of Object.entries(head)) { const t = Float32Array.from({ length: c.n }, (_, i) => i / c.fps), hips = Float32Array.from(d.subarray(c.at, c.at + c.n * 3), v => v / (c.u || 5000)), tr = [new THREE.VectorKeyframeTrack('Hips.position', t, hips)]; c.bones.forEach((b, i) => { const o = c.at + c.n * 3 + i * c.n * 4; tr.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', t, Float32Array.from(d.subarray(o, o + c.n * 4), v => v / 32767))); }); out[k] = new THREE.AnimationClip(k, t[c.n - 1], tr); }
  return out;
}
/* the walk out of a clip: the rules move the man, the clip only moves his body. rise: keep the up and down */
export function inPlace(c, keep = 0, up = 1) { const h = c.tracks[0], v = h.values, n = v.length / 3; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) if (k !== up) v[i * 3 + k] = v[k] + (v[i * 3 + k] - v[k]) * keep; return c; }
