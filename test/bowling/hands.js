/* Hands-free menus: raise a hand to move a pointer, hold it still on a button to press it.
   Copy unchanged into other webcam games. Aim and Dwell are plain maths (tested in design/check_hands.mjs), createHands joins them to the page. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* where the hand points, 0..1 across and down. Measured from the shoulders in shoulder widths, so distance from the camera and height don't matter */
const place = (h, side) => { const x = clamp((h.x * side + .7) / 2.4, -.02, 1.02); return { x: side < 0 ? 1 - x : x, y: clamp((.7 - h.y) / 1.5, -.02, 1.02) }; };
export class Aim {
  /* where a hand that is still being raised will point, so the pointer starts right there */
  static spot(lm, aspect, side, least = 0) { const w = Math.max(.02, least, Math.abs(lm[11].x - lm[12].x) * aspect), a = lm[side > 0 ? 16 : 15]; return place({ x: ((lm[11].x + lm[12].x) / 2 - a.x) * aspect / w, y: ((lm[11].y + lm[12].y) / 2 - a.y) / w }, side); }
  constructor() { this.reset(); }
  reset() { this.up = false; this.side = 0; this.w = 0; this.p = null; this.t = 0; this.lost = 0; }
  /* lm: picture landmarks (not mirrored: the player's right is the smaller x), aspect: picture width / height, t: seconds */
  push(lm, aspect, t, least = 0) {
    const vis = i => (lm[i].visibility ?? 1) > .5, dt = clamp(t - this.t, .001, .2); this.t = t;
    if (!vis(11) || !vis(12)) return this.miss(dt);
    const w = Math.max(.02, /* side-on the shoulders look narrow: least keeps the hand from racing about */ least, Math.abs(lm[11].x - lm[12].x) * aspect); this.w = this.w ? this.w + (w - this.w) * (w > this.w ? .08 : .03) : w;
    const cx = (lm[11].x + lm[12].x) / 2, cy = (lm[11].y + lm[12].y) / 2, of = i => ({ x: (cx - lm[i].x) * aspect / this.w, y: (cy - lm[i].y) / this.w, ok: (lm[i].visibility ?? 1) > .4 && lm[i].y < 1.03 });
    const R = of(16), L = of(15), at = s => s > 0 ? R : L;
    /* the higher hand leads, and keeps the lead until it goes down */
    if (!this.up || !at(this.side).ok || at(this.side).y < -1.15) { const s = R.ok && (!L.ok || R.y >= L.y) ? 1 : -1; if (at(s).ok && at(s).y > -.95) { if (this.side !== s || !this.up) this.p = null; this.side = s; this.up = true; } else return this.miss(at(this.side || 1).ok ? 1 : dt); }
    this.lost = 0; const h = at(this.side), raw = place(h, this.side);
    if (!this.p) return this.p = { ...raw, vx: 0, vy: 0 };
    /* steady when slow, quick when fast */
    for (const k of ['x', 'y']) { const v = (raw[k] - this.p[k]) / dt, s = this.p['v' + k] += (v - this.p['v' + k]) * (1 - Math.exp(-dt * 14)), a = 1 - Math.exp(-dt * 6.28 * (1 + Math.abs(s) * 5)); this.p[k] += (raw[k] - this.p[k]) * a; }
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
  /* a click: whatever the hand has been on for the last moment, since closing a hand moves it a little */
  grab(now) { const k = this.key ?? (now - this.leftAt < .35 ? this.left : null); if (k === null || k === undefined) return null; this.t = 0; this.used = k; this.away = 0; return k; }
  /* a new screen: the hand may already be over a button, so nothing counts until it has moved or been lowered */
  fresh() { this.key = null; this.t = 0; this.used = null; this.away = 0; this.from = null; this.seen = 0; this.armed = false; }
  push(p, boxes, dt) {
    if (!p) { this.key = null; this.t = 0; this.used = null; this.armed = true; return { key: null, k: 0 }; }
    /* the first readings are off by up to 70 pixels, so the starting spot is where the pointer settles */ this.seen += dt; if (!this.from || this.seen < .3) this.from = { x: p.x, y: p.y }; if (!this.armed && Math.hypot(p.x - this.from.x, p.y - this.from.y) > 90) this.armed = true;
    const d = b => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h)), now = boxes.find(b => b.key === this.key);
    let hit = now && d(now) < (boxes.some(b => b !== now && !d(b)) ? 14 : 24) ? now : null; if (!hit) { let best = 12; for (const b of boxes) { const q = d(b); if (q < best) { best = q; hit = b; } } }
    const key = hit?.key ?? null; this.clock = (this.clock || 0) + dt; if (key !== this.key) { if (this.key !== null) { this.left = this.key; this.leftAt = this.clock; } this.key = key; this.t = 0; } /* a shaky hand drifts just off the edge, or onto the next button, and back: only a hand that has really left lets the same button be pressed again */ const u = this.used !== null && boxes.find(b => b.key === this.used); if (key === this.used) this.away = 0; else if (!(u && d(u) < 70) && (this.away += dt) > .45) this.used = null;
    if (key === null || !this.armed || this.used === key) return { key, k: 0 };
    this.t += dt; if (this.t >= this.need) { this.t = 0; this.used = key; this.away = 0; return { key, k: 1, press: true }; }
    return { key, k: this.t / this.need };
  }
}
/* both hands held above the head */
export const bothUp = lm => [0, 11, 12, 15, 16].every(i => (lm[i].visibility ?? 1) > .5) && Math.max(lm[15].y, lm[16].y) < lm[0].y - .02;

/* an open hand and a closed one, drawn for the player's right hand (the left is its mirror) */
const lines = d => `<path d="${d}" class="o"/><path d="${d}"/>`, HAND = `<svg viewBox="0 0 48 48" aria-hidden="true"><g class="open">${lines('M16 25L14 11M21.5 23L21 7M27 23L28 7.5M32 25L34 12M17 35L7 25M19 29H30V38H19Z')}</g><g class="fist">${lines('M17 21H31V36H17ZM17 21V25M22 19V25M27 19V25M31 21V25M17 32L24 30')}</g></svg>`;
/* root(): the screen in use, or null. skip: ids the hand can't press. onAim(): a button came under the hand.
   size(): the least shoulder width to believe. extra(): more spots to hold still on, [{ key, x, y, w, h, press }]. onGlide(way, dt): over a button with data-glide, which works for as long as the hand is there */
export function createHands({ root, skip = [], onAim = () => {}, onPress = () => {}, size = () => 0, extra = () => [], onGlide = () => {}, onSpot = () => {}, art = false, how = () => 'Raise a hand to point. Hold still on a button to press it' }) {
  const aim = new Aim(), dwell = new Dwell(), glide = new Glide(); let goal = null, goalAt = 0; const el = document.createElement('div'), tip = document.createElement('div'); el.id = 'hand'; tip.id = 'tip'; el.innerHTML = '<i></i>'; if (art) { el.classList.add('art'); el.innerHTML += HAND; }
  for (const q of [el, tip]) { q.popover = 'manual'; document.body.append(q); } let at = null, last = 0, lit = null, shown = '', seen = 0;
  const top = (q, on) => { if (on !== q.matches(':popover-open')) on ? q.showPopover() : q.hidePopover(); }, light = b => { if (lit === b) return; lit?.classList.remove('aimed'); lit = b; if (b) { b.classList.add('aimed'); onAim(); } };
  const idOf = b => b.id || `${b.parentElement.id}:${b.dataset.k}`;
  function off() { el.classList.remove('rising'); goal = null; if (!at) return top(el, false); at = null; light(null); top(el, false); top(tip, false); shown = ''; aim.reset(); dwell.fresh(); }
  function say(t) { if (t !== shown) { shown = t; tip.textContent = t; } top(tip, !!t); }
  /* a hand is on its way up: a ring fills where it is, so the player knows it has been seen */
  function rising(k, x, y) { top(el, k > 0); el.classList.toggle('rising', k > 0); goal = k > 0 ? { x, y, vx: 0, vy: 0 } : null; goalAt = performance.now(); if (k > 0) el.style.setProperty('--k', k); }
  /* call once for every drawn frame: moves the pointer smoothly between camera pictures */
  function tick(dt) { const q = glide.tick(goal, dt, (performance.now() - goalAt) / 1000); if (q) el.style.transform = `translate(${(q.x * innerWidth).toFixed(1)}px,${(q.y * innerHeight).toFixed(1)}px)`; }
  function push(lm, aspect, t, grab = false) {
    const r = root(); if (!r) { /* a ring filling for a raised hand is not ours to hide */ if (!at && goal && performance.now() - goalAt < 150) return; return off(); } const dt = clamp(t - last, 0, .1); last = t;
    /* a new screen opens above the pointer, so lift the pointer back on top of it */
    if (r !== at) { at = r; el.classList.remove('rising'); light(null); dwell.fresh(); top(el, false); top(tip, false); shown = ''; }
    const p = lm ? aim.push(lm, aspect, t, size()) : aim.miss(dt); if (lm) seen = t;
    goal = p; goalAt = performance.now();
    if (!p) { dwell.push(null, [], dt); light(null); top(el, false); return say(t - seen > 1.5 ? 'Step into view to use your hands' : how()); }
    const x = p.x * innerWidth, y = p.y * innerHeight, all = new Map(), boxes = [];
    /* near the end of a card row, the row slides */
    let slides = false; for (const s of r.querySelectorAll('.strip')) { const b = s.getBoundingClientRect(), z = b.width * .13; if (y < b.top - 10 || y > b.bottom + 10) continue; const v = x > b.left - 30 && x < b.left + z ? (x - b.left - z) / z : x > b.right - z && x < b.right + 30 ? (x - b.right + z) / z : 0, room = v < 0 ? s.scrollLeft > 2 : s.scrollLeft < s.scrollWidth - s.clientWidth - 2; if (v && room) { s.scrollLeft += clamp(v, -1, 1) * 900 * dt + Math.sign(v) * 2; slides = true; } }
    let over = null; if (!slides) for (const b of r.querySelectorAll('button')) { if (b.dataset.glide) { const q = b.getBoundingClientRect(); if (q.width && x > q.left - 12 && x < q.right + 12 && y > q.top - 12 && y < q.bottom + 12) { over = b; onGlide(+b.dataset.glide, dt); } continue; } if (b.disabled || !b.offsetParent || skip.includes(b.id)) continue; let q = b.getBoundingClientRect(), l = q.left, rt = q.right; const s = b.closest('.strip'); if (s) { const c = s.getBoundingClientRect(); l = Math.max(l, c.left); rt = Math.min(rt, c.right); if (rt - l < q.width * .4) continue; } const key = idOf(b); all.set(key, b); boxes.push({ key, x: l, y: q.top, w: rt - l, h: q.height }); }
    const spots = over || slides ? [] : extra(); for (const q of spots) boxes.push(q);
    const o = dwell.push({ x, y }, boxes, dt); if (grab && !o.press) { const k = dwell.grab(dwell.clock); if (k !== null && boxes.some(q => q.key === k)) { o.key = k; o.press = true; } } say(''); top(el, true); el.style.setProperty('--k', o.k); if (art) el.classList.toggle('left', aim.side < 0); el.classList.toggle('slide', slides); const b = all.get(o.key) || null, spot = spots.find(q => q.key === o.key); light(over || b); onSpot(spot ?? null); if (o.press) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); if (spot) spot.press(); else b.click(); onPress(); } return true;
  }
  return { push, off, rising, tick, get p() { return aim.p; }, get over() { return lit; }, get up() { return aim.up; }, get side() { return aim.side; }, shut(on) { el.classList.toggle('shut', on); } };
}
/* true when both arms are coming up together, close to the body: the pause sign, not a bowling swing with the other arm out for balance */
export class Twin {
  constructor() { this.b = []; }
  push(lm, right, aspect, t) {
    const M = right ? 16 : 15, O = right ? 15 : 16, w = Math.max(.02, Math.abs(lm[11].x - lm[12].x) * aspect), cx = (lm[11].x + lm[12].x) / 2, cy = (lm[11].y + lm[12].y) / 2; if ((lm[O].visibility ?? 1) < .5) { this.b = []; return false; }
    if (this.b.length && t < this.b[this.b.length - 1].t) this.b = []; /* from the shoulders, over the average width: one shaky width must not look like an arm moving */ this.b.push({ t, w, m: lm[M].y - cy, o: lm[O].y - cy }); while (this.b[0].t < t - .25) this.b.shift(); const a = this.b[0], z = this.b[this.b.length - 1], W = this.b.reduce((s, q) => s + q.w, 0) / this.b.length, m = (a.m - z.m) / W, o = (a.o - z.o) / W;
    return m > .35 && o > m * .7 && Math.abs(lm[O].x - cx) * aspect / w < 1.4;
  }
}
