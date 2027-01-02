// Several game pages open at once and one gun: only one page can hold its port. No browser, no real gun: node studio/qa/guntabs.mjs [studio/gunlink.js]
import path from 'node:path'; import fs from 'node:fs'; import './fakegun.js';
const file = path.resolve(process.argv[2] || 'studio/gunlink.js'), { createGunLink } = await import('data:text/javascript;base64,' + fs.readFileSync(file).toString('base64'));
globalThis.addEventListener ??= () => {}; const zz = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n) };
/* one real gun; each page sees it through a port of its own, and the system lets one page in at a time */
function world() { const gun = __mkGun(1); let held = null; const pages = [], chans = [];
  const page = (on = true) => { const L = {}, P = { focus: false, shown: true }; const port = { getInfo: gun.port.getInfo, async open(o) { if (held) throw new DOMException('Failed to open serial port.', 'NetworkError'); held = port; try { await gun.port.open(o); port.readable = gun.port.readable; port.writable = gun.port.writable } catch (e) { held = null; throw e } }, setSignals: s => gun.port.setSignals(s), async close() { if (port.writable.locked || port.readable.locked) throw new TypeError('locked'); if (held === port) { held = null; gun.dtr = false } } };
    const hear = t => (t2, f) => (L[t + t2] = L[t + t2] || []).push(f), fire = k => (L[k] || []).forEach(f => f({}));
    const doc = { hasFocus: () => P.focus, get visibilityState() { return P.shown ? 'visible' : 'hidden' }, addEventListener: hear('d') }, win = { addEventListener: hear('w') };
    const chan = { onmessage: null, postMessage(m) { for (const c of chans) if (c !== chan) setTimeout(() => c.onmessage && c.onmessage({ data: m })) } }; chans.push(chan);
    P.front = () => { for (const q of pages) if (q !== P) { q.focus = false; if (q.shown) { q.shown = false; q.fire('dvisibilitychange') } } P.shown = P.focus = true; P.fire('dvisibilitychange'); P.fire('wfocus') }; P.fire = fire; P.load = () => { P.link = createGunLink({ serial: __mkSerial([{ port }]), on, doc, win, chan }); return P }; P.has = () => P.link.guns.length === 1; pages.push(P); return P };
  return { gun, page, holder: () => held } }
const tests = [
  async () => { const w = world(), a = w.page(), b = w.page(); a.front(); a.load(); await zz(80); ok('first game has the gun', a.has()); b.front(); b.load(); await zz(3600); ok('a second game opened in another tab gets the gun', b.has() && !a.has());
    a.front(); await zz(1500); ok('back to the first game: the gun comes back', a.has() && !b.has()) },
  async () => { const w = world(), a = w.page(), b = w.page(); a.front(); a.load(); await zz(80); a.link.play(true); await zz(200); ok('in play the kick is ours', w.gun.sync); b.front(); b.load(); b.link.play(true); await zz(1500); b.link.shot('pistol'); await zz(100); ok('the second game kicks while the first was left in play', w.gun.kicks() === 1 && b.has());
    a.front(); await zz(1500); a.link.play(true); a.link.shot('pistol'); await zz(100); ok('and the first kicks again after going back', w.gun.kicks() === 2) },
  async () => { const w = world(), a = w.page(), b = w.page(); a.front(); a.load(); await zz(80); b.shown = false; b.load(); await zz(1500); ok('a game loading in a tab behind does not take the gun away', a.has() && !b.has()) },
  async () => { const w = world(), a = w.page(), b = w.page(); a.front(); a.load(); await zz(80); a.focus = false; b.shown = b.focus = true; b.load(); await zz(1500); ok('two windows side by side: the one in use has the gun', b.has() && !a.has()); b.focus = false; a.focus = true; a.fire('wfocus'); await zz(1500); ok('and it follows when the other is clicked', a.has() && !b.has()) },
  async () => { const w = world(), L = [w.page(), w.page(), w.page(), w.page(), w.page()]; for (const p of L) { p.front(); p.load(); await zz(1200) } ok('five games open: the last one has the gun', L[4].has() && L.filter(p => p.has()).length === 1) } ];
await Promise.all(tests.map(t => t())); console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
