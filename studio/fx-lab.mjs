/* Pictures and timing for jss-fx, stepped frame by frame. node studio/fx-lab.mjs [night] ; waits for the shared graphics-card lock. */
import { chromium } from '../../bunker-zero/tools/node_modules/playwright-core/index.mjs'; import { takeGpu } from '../../demo-blaster/tools/qa/gpu.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const D = import.meta.dirname, OUT = path.join(D, '..', '.shots'), Q = process.argv[2] || ''; fs.mkdirSync(OUT, { recursive: true });
const M = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = u.startsWith('/_three/') ? path.join(D, '../../demo-blaster/lib', u.slice(8)) : path.join(D, u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': M[path.extname(f)] || 'x' }); r.end(d) }) }); await new Promise(k => srv.listen(0, k));
const SOFT = !!process.env.SOFT; /* SOFT=1 draws on the processor: pictures only, no timing, no lock */
if (!SOFT) await takeGpu(); const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', ...(SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])] });
try { const pg = await br.newPage({ viewport: { width: 1280, height: 720 } }), er = []; pg.on('response', r => r.status() >= 400 && !r.url().includes('favicon') && er.push('MISSING ' + r.url())); pg.on('pageerror', e => er.push(e.message)); pg.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && er.push(m.text()));
  await pg.goto(`http://localhost:${srv.address().port}/fx-lab.html?${Q}`); await pg.waitForFunction(() => window.__ready, null, { timeout: 30000 }).catch(() => { }); if (er.length) console.log('ERR', er.slice(0, 5));
  const shot = n => pg.screenshot({ path: path.join(OUT, `${Q || 'day'}-${n}.png`) });
  await pg.evaluate(() => { F.explosion(-9, 1, 0, 1); F.explosion(6, 1, 0, 1.8); go(.08) }); await shot('a08'); for (const [n, s] of [['b25', .17], ['c60', .35], ['d120', .6], ['e240', 1.2]]) { await pg.evaluate(s => go(s), s); await shot(n) }
  await pg.evaluate(() => { F.clear(); F.flame(-12, 0, 0, 3); F.sheets.shock.add({ x: 0, y: 6, z: 0, life: .9, s0: 3, s1: 7, r: 0 }); F.flame(-8, 0, 0, 1.6, { small: true }); F.burst(-3, 3, 0, 1.5, { n: { x: 0, y: 0, z: 1 } }); F.puff(1, 1.5, 0, 2); for (let i = 0; i < 6; i++) F.smoke(5, 1 + i * .8, 0, 1.6); F.muzzle(11, 3, 0, { x: -1, y: 0, z: 0 }, 3); go(.034) }); await shot('f_small'); await pg.evaluate(() => go(.4)); await shot('g_small');
  if (!SOFT) console.log('ms median,p95 idle', await pg.evaluate(async () => { F.clear(); return cost(60) }), 'five blasts', await pg.evaluate(async () => { for (let i = 0; i < 5; i++) F.explosion(-12 + i * 6, 1, 0, 1.4); return cost(90) }));
  console.log(await pg.evaluate(() => { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL) }));
} finally { await br.close(); srv.close() } process.exit(0);
