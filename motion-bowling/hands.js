/* Hands-free menus: raise a hand to move a pointer, hold it still on a button to press it.
   Copy unchanged into other webcam games. Aim and Dwell are plain maths (tested in design/check_hands.mjs), createHands joins them to the page. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* where the hand points, 0..1 across and down. Measured from the shoulders in shoulder widths, so distance from the camera and height don't matter */
export class Aim {
  constructor() { this.reset(); }
  reset() { this.up = false; this.side = 0; this.w = 0; this.p = null; this.t = 0; this.lost = 0; }
  /* gap: seconds between two readings, measured by camrate.js. More readings mean less shake to hide, so the pointer follows the hand more closely on a fast camera (k) */
  gap = 1 / 30;
  /* lm: picture landmarks (not mirrored: the player's right is the smaller x), aspect: picture width / height, t: seconds */
  push(lm, aspect, t) {
    const vis = i => (lm[i].visibility ?? 1) > .5, dt = t > this.t ? clamp(t - this.t, .004, .2) : this.gap, k = Math.min(2, Math.max(1, Math.sqrt(1 / 30 / this.gap))); this.t = t;
    if (!vis(11) || !vis(12)) return this.miss(dt);
    const w = Math.max(.02, Math.abs(lm[11].x - lm[12].x) * aspect); this.w = this.w ? this.w + (w - this.w) * (1 - Math.exp(-dt * (w > this.w ? 2.5 : .9))) : w;
    const cx = (lm[11].x + lm[12].x) / 2, cy = (lm[11].y + lm[12].y) / 2, of = i => ({ x: (cx - lm[i].x) * aspect / this.w, y: (cy - lm[i].y) / this.w, ok: (lm[i].visibility ?? 1) > .4 && lm[i].y < 1.03 });
    const R = of(16), L = of(15), at = s => s > 0 ? R : L;
    /* the higher hand leads, and keeps the lead until it goes down */
    if (!this.up || !at(this.side).ok || at(this.side).y < -1.15) { const s = R.ok && (!L.ok || R.y >= L.y) ? 1 : -1; if (at(s).ok && at(s).y > -.95) { if (this.side !== s || !this.up) this.p = null; this.side = s; this.up = true; } else return this.miss(at(this.side || 1).ok ? 1 : dt); }
    this.lost = 0; const h = at(this.side), raw = { x: clamp((h.x * this.side + .7) / 2.4, -.02, 1.02), y: clamp((.7 - h.y) / 1.5, -.02, 1.02) }; if (this.side < 0) raw.x = 1 - raw.x;
    if (!this.p) return this.p = { ...raw, vx: 0, vy: 0 };
    /* steady when slow, quick when fast */
    for (const q of ['x', 'y']) { const v = (raw[q] - this.p[q]) / dt, s = this.p['v' + q] += (v - this.p['v' + q]) * (1 - Math.exp(-dt * 14)), a = 1 - Math.exp(-dt * 6.28 * k * (1 + Math.abs(s) * 5)); this.p[q] += (raw[q] - this.p[q]) * a; }
    return this.p;
  }
  /* a blurred picture or two is normal, so keep the last spot for a moment */
  miss(dt) { this.lost += dt; if (this.lost > .4) { this.up = false; this.p = null; } return this.p; }
}
/* The pointer as drawn. A webcam sends 15 to 30 pictures a second and the screen shows far more, so between pictures the pointer carries on the way the hand was going, then settles.
   p: what Aim last gave, age: seconds since that picture */
export class Glide {
  constructor() { this.at = null; }
  tick(p, dt, age = 0) {
    if (!p) return this.at = null; const lead = Math.min(age, .07) * .7, x = p.x + p.vx * lead, y = p.y + p.vy * lead; if (!this.at) return this.at = { x, y };
    /* small shakes are followed gently, real moves at once */ const a = 1 - Math.exp(-dt * (5 + 35 * Math.min(1, Math.hypot(x - this.at.x, (y - this.at.y) * .56) / .012))); this.at.x += (x - this.at.x) * a; this.at.y += (y - this.at.y) * a; return this.at;
  }
}
/* boxes: [{ key, x, y, w, h }] in pixels. Returns { key, k: 0..1 filled, press } */
export class Dwell {
  constructor(need = 1.1) { this.need = need; this.fresh(); }
  /* a new screen: the hand may already be over a button, so nothing counts until it has moved or been lowered */
  fresh() { this.key = null; this.t = 0; this.used = null; this.away = 0; this.from = null; this.armed = false; }
  push(p, boxes, dt) {
    if (!p) { this.key = null; this.t = 0; this.used = null; this.armed = true; return { key: null, k: 0 }; }
    this.from ||= { x: p.x, y: p.y }; if (!this.armed && Math.hypot(p.x - this.from.x, p.y - this.from.y) > 90) this.armed = true;
    const d = b => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h)), now = boxes.find(b => b.key === this.key);
    let hit = now && d(now) < (boxes.some(b => b !== now && !d(b)) ? 14 : 24) ? now : null; if (!hit) { let best = 12; for (const b of boxes) { const q = d(b); if (q < best) { best = q; hit = b; } } }
    const key = hit?.key ?? null; if (key !== this.key) { this.key = key; this.t = 0; } if (key === this.used) this.away = 0; else if ((this.away += dt) > .45) this.used = null;
    if (key === null || !this.armed || this.used === key) return { key, k: 0 };
    this.t += dt; if (this.t >= this.need) { this.t = 0; this.used = key; return { key, k: 1, press: true }; }
    return { key, k: this.t / this.need };
  }
}
/* both hands held above the head */
export const bothUp = lm => [0, 11, 12, 15, 16].every(i => (lm[i].visibility ?? 1) > .5) && Math.max(lm[15].y, lm[16].y) < lm[0].y - .02;

/* root(): the screen in use, or null. skip: ids the hand can't press. onAim(): a button came under the hand */
export function createHands({ root, skip = [], onAim = () => {}, onPress = () => {} }) {
  const aim = new Aim(), dwell = new Dwell(), glide = new Glide(), el = document.createElement('div'), tip = document.createElement('div'); el.id = 'hand'; tip.id = 'tip'; el.innerHTML = '<i></i>';
  for (const q of [el, tip]) { q.popover = 'manual'; document.body.append(q); } let at = null, last = 0, lit = null, shown = '', seen = 0, goal = null, goalAt = 0;
  const top = (q, on) => { if (on !== q.matches(':popover-open')) on ? q.showPopover() : q.hidePopover(); }, light = b => { if (lit === b) return; lit?.classList.remove('aimed'); lit = b; if (b) { b.classList.add('aimed'); onAim(); } };
  const idOf = b => b.id || `${b.parentElement.id}:${b.dataset.k}`;
  function off() { goal = null; if (!at) return; at = null; light(null); top(el, false); top(tip, false); shown = ''; aim.reset(); dwell.fresh(); }
  function say(t) { if (t !== shown) { shown = t; tip.textContent = t; } top(tip, !!t); }
  /* call once for every drawn frame: moves the pointer smoothly between camera pictures */
  function tick(dt) { const q = glide.tick(goal, dt, (performance.now() - goalAt) / 1000); if (q) el.style.transform = `translate(${(q.x * innerWidth).toFixed(1)}px,${(q.y * innerHeight).toFixed(1)}px)`; }
  function push(lm, aspect, t) {
    const r = root(); if (!r) return off(); const dt = clamp(t - last, 0, .1); last = t; if (t < seen) seen = t;
    /* a new screen opens above the pointer, so lift the pointer back on top of it */
    if (r !== at) { at = r; light(null); dwell.fresh(); top(el, false); top(tip, false); shown = ''; }
    const p = lm ? aim.push(lm, aspect, t) : aim.miss(dt); if (lm) seen = t; goal = p; goalAt = performance.now();
    if (!p) { dwell.push(null, [], dt); light(null); top(el, false); return say(t - seen > 1.5 ? 'Step into view to use your hands' : 'Raise a hand to point. Hold still on a button to press it'); }
    const x = p.x * innerWidth, y = p.y * innerHeight, all = new Map(), boxes = [];
    /* near the end of a card row, the row slides */
    let slides = false; for (const s of r.querySelectorAll('.strip')) { const b = s.getBoundingClientRect(), z = b.width * .13; if (y < b.top - 10 || y > b.bottom + 10) continue; const v = x > b.left - 30 && x < b.left + z ? (x - b.left - z) / z : x > b.right - z && x < b.right + 30 ? (x - b.right + z) / z : 0, room = v < 0 ? s.scrollLeft > 2 : s.scrollLeft < s.scrollWidth - s.clientWidth - 2; if (v && room) { s.scrollLeft += clamp(v, -1, 1) * 900 * dt + Math.sign(v) * 2; slides = true; } }
    if (!slides) for (const b of r.querySelectorAll('button')) { if (b.disabled || !b.offsetParent || skip.includes(b.id)) continue; let q = b.getBoundingClientRect(), l = q.left, rt = q.right; const s = b.closest('.strip'); if (s) { const c = s.getBoundingClientRect(); l = Math.max(l, c.left); rt = Math.min(rt, c.right); if (rt - l < q.width * .4) continue; } const key = idOf(b); all.set(key, b); boxes.push({ key, x: l, y: q.top, w: rt - l, h: q.height }); }
    const o = dwell.push({ x, y }, boxes, dt); say(''); top(el, true); el.style.setProperty('--k', o.k); el.classList.toggle('slide', slides); const b = all.get(o.key) || null; light(b); if (o.press) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); b.click(); onPress(); }
  }
  return { push, off, tick, set gap(s) { aim.gap = s; } };
}
/* true when both arms are coming up together, close to the body: the pause sign, not a bowling swing with the other arm out for balance */
export class Twin {
  constructor() { this.b = []; }
  push(lm, right, aspect, t) {
    const M = right ? 16 : 15, O = right ? 15 : 16, w = Math.max(.02, Math.abs(lm[11].x - lm[12].x) * aspect), cx = (lm[11].x + lm[12].x) / 2; if ((lm[O].visibility ?? 1) < .5) { this.b = []; return false; }
    /* the camera was opened again: its clock starts over */ if (this.b.length && t < this.b[this.b.length - 1].t) this.b = [];
    this.b.push({ t, m: lm[M].y / w, o: lm[O].y / w }); while (this.b[0].t < t - .25) this.b.shift(); const a = this.b[0], z = this.b[this.b.length - 1], m = a.m - z.m, o = a.o - z.o;
    return m > .35 && o > m * .7 && Math.abs(lm[O].x - cx) * aspect / w < 1.4;
  }
}
