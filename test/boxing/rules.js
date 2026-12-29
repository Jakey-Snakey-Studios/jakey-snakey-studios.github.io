/* The fight itself. No drawing in here, so node can play it (check.mjs). */
export const LEVELS = { easy: { name: 'Easy', hp: 180, tell: .95, dmg: 9, gap: [1, 2], block: .3 }, normal: { name: 'Normal', hp: 300, tell: .68, dmg: 12, gap: [.6, 1.4], block: .5 } };
/* beats: what makes this blow miss. A raised guard takes the sting out of all of them */
export const BLOWS = { jab: { tell: .85, dmg: .75, beats: ['duck', 'lean'], back: .45, call: 'Jab' }, cross: { tell: 1, dmg: 1.1, beats: ['duck', 'lean'], back: .65, call: 'Cross' }, hook: { tell: 1.15, dmg: 1.3, beats: ['duck'], back: .85, call: 'Hook' }, upper: { tell: 1.25, dmg: 1.5, beats: ['lean'], back: 1, call: 'Uppercut' } };
export const HURT = { straight: 4, hook: 6, upper: 8 }; const STRIKE = .14, ROUND = 90, LATE = .2;
export class Fight {
  constructor({ level = 'normal', rnd = Math.random } = {}) { this.L = LEVELS[level]; this.level = level; this.rnd = rnd; this.t = 0; this.left = ROUND; this.p = { hp: 100, open: 0, landed: 0, thrown: 0, dodged: 0, blocked: 0, recent: [] }; this.e = { hp: this.L.hp, full: this.L.hp, state: 'wait', t: 0, for: 1.8, blow: null }; this.seen = { duck: -9, lean: -9, guard: -9 }; this.over = null; this.ev = []; }
  say(type, o = {}) { this.ev.push({ type, ...o }); }
  go(state, time, o = {}) { Object.assign(this.e, { state, t: 0, for: time }, o); }
  gap() { const [a, b] = this.L.gap; return (a + (b - a) * this.rnd()) * (this.e.hp < this.e.full * .35 ? .75 : 1); }
  /* one punch from the player */
  punch({ kind, hand, power = 1 }) {
    const P = this.p, e = this.e; if (this.over) return; P.thrown++; P.recent = P.recent.filter(t => this.t - t < 2); P.recent.push(this.t);
    /* flailing: more than four in two seconds and there is nothing behind them */ const tired = P.recent.length > 4 ? .4 : 1, open = e.state === 'back' || e.state === 'hurt', counter = P.open > 0 && e.state !== 'strike';
    if (e.state === 'wait' && !counter && this.rnd() < this.L.block * (kind === 'straight' ? 1.2 : kind === 'hook' ? .6 : .8)) { this.say('foe-blocks', { kind, hand }); this.go('cover', .3, { angry: this.rnd() < .5 }); return; }
    const d = HURT[kind] * power * tired * (counter ? 1.8 : open ? 1.35 : 1); P.landed++; e.hp = Math.max(0, e.hp - d); this.say('hit', { kind, hand, d, counter, big: d > 7 }); if (counter) P.open = 0;
    if (e.hp <= 0) { this.go('down', 99); this.end('ko'); return; }
    /* a big one stops what he was about to do. Small ones don't, or he would never get a blow away */ if (e.state === 'strike' || e.state === 'tell' && d < 7) return; if (e.state === 'hurt' && e.t < .12) return; const chain = e.state === 'hurt' ? (e.chain || 0) + 1 : 0; if (chain > 1) { this.go('cover', .25, { angry: true }); this.say('foe-covers'); return; } this.go('hurt', d > 7 ? .6 : .34, { chain, kind, hand });
  }
  end(how) { const a = this.p.hp / 100, b = this.e.hp / this.e.full; this.over = how === 'time' ? { win: a > b, how } : { win: how === 'ko', how }; this.say('over', this.over); }
  /* me: { duck, lean, guard } right now */
  step(dt, me = {}) {
    this.t += dt; const P = this.p, e = this.e; for (const k in this.seen) if (me[k]) this.seen[k] = this.t; if (this.over) { e.t += dt; return this.flush(); }
    this.left -= dt; P.open = Math.max(0, P.open - dt); if (this.left <= 0) { this.left = 0; this.end('time'); return this.flush(); }
    e.t += dt; if (e.t < e.for) return this.flush();
    if (e.state === 'wait' || e.state === 'cover' && e.angry) { e.angry = false; const r = this.rnd(), b = r < .36 ? 'jab' : r < .62 ? 'cross' : r < .84 ? 'hook' : 'upper', side = b === 'jab' ? 'l' : b === 'cross' ? 'r' : this.rnd() < .5 ? 'l' : 'r'; this.go('tell', this.L.tell * BLOWS[b].tell, { blow: b, side }); this.say('tell', { blow: b, side }); }
    else if (e.state === 'tell') { this.go('strike', STRIKE); this.say('strike', { blow: e.blow }); }
    /* the webcam is a moment behind the player, so a dodge seen in the last fifth of a second counts */
    else if (e.state === 'strike') { const B = BLOWS[e.blow], at = k => this.t - this.seen[k] < LATE, how = B.beats.find(at); if (how) { P.dodged++; P.open = 1.1; this.say('miss', { blow: e.blow, how }); this.go('back', B.back + .35); } else { const g = at('guard'), d = this.L.dmg * B.dmg * (g ? .25 : 1); if (g) P.blocked++; P.hp = Math.max(0, P.hp - d); this.say(g ? 'blocked' : 'ouch', { blow: e.blow, d }); this.go('back', B.back); if (P.hp <= 0) this.end('down'); } }
    else this.go('wait', e.state === 'back' ? this.gap() : .25 + this.gap() * .4);
    return this.flush();
  }
  flush() { const a = this.ev; this.ev = []; return a; }
}
