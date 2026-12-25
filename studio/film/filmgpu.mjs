/* Films the PUBLIC games on the RTX, on a stepped clock: every frame is exactly 1/60 s of game time, however long it takes to draw.
   node filmgpu.mjs <slug> scout 60          one picture a second into OUT/scout/<slug>/
   node filmgpu.mjs <slug> film 4-14,20-26   those seconds into OUT/<slug>-raw.mp4 (1920x1080, 60 fps)
   OUT is the output folder (default ./clips). dir/<slug>.live.js runs before the clock stops, dir/<slug>.js after it.
   The clock is stopped between frames, so a rest for a warm card never shows: it rests at 77 C until 68 C. gpu.mjs still ends the run at 85 C. */
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const HERE = import.meta.dirname, REPOS = path.resolve(HERE, '../../..'), imp = p => import(pathToFileURL(path.join(REPOS, p)).href);
const { chromium } = await imp('bunker-zero/tools/node_modules/playwright-core/index.mjs'), { takeGpu, cap60 } = await imp('demo-blaster/tools/qa/gpu.mjs');
const [slug, mode, span] = process.argv.slice(2), OUT = process.env.OUT || path.join(HERE, 'clips'), URLS = { 'dead-mans-hand': 'dead-mans-hand/proto/' };
const INIT = fs.readFileSync(path.join(HERE, 'film.js'), 'utf8').match(/const INIT=`([\s\S]*?)`;\r?\n/)[1].replace('${+seed}', process.env.SEED || '7');
const REST = +(process.env.REST || 77); /* REST=70 for a game that heats the card fast */
const smi = () => +execFileSync('nvidia-smi', ['--query-gpu=temperature.gpu', '--format=csv,noheader']).toString(), zz = ms => new Promise(r => setTimeout(r, ms));
/* ROOT=<folder> films local copies of the public builds (git archive origin/main, one folder per game): no download inside the test slot */
let BASE = 'https://jakey-snakey-studios.github.io/'; const ROOT = process.env.ROOT, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' };
if (ROOT) { const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; fs.readFile(path.join(ROOT, u), (e, d) => { if (e) console.log('missing', u); r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(u)] || 'application/octet-stream' }); r.end(d) }) }).listen(0, '127.0.0.1'); await new Promise(r => srv.on('listening', r)); BASE = `http://127.0.0.1:${srv.address().port}/` }
await takeGpu(); const T0 = Date.now(), el = () => Math.round((Date.now() - T0) / 1000) + 's';
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'] });
const lim = setTimeout(async () => { console.log('TIME LIMIT'); await br.close(); process.exit(1) }, +(process.env.LIMIT || 400) * 1000); let top = 0;
try {
  const p = await br.newPage({ viewport: { width: 1920, height: 1080 } }); let ne = 0; p.on('pageerror', e => { if (ne++ < 4) console.log('ERR', e.message.slice(0, 160)) });
  await p.addInitScript(INIT); await cap60(p); await p.goto(`${BASE}${URLS[slug] || slug + '/'}${process.env.Q || ''}#showcase`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForLoadState('networkidle', { timeout: 90000 }).catch(() => {}); await zz(2500); await p.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
  await p.addStyleTag({ content: '#jssBack,.rb,#jssPadHint{display:none!important}' + (process.env.CSS || '') });
  const run = async f => { const q = path.join(HERE, 'dir', f); if (fs.existsSync(q)) await p.evaluate(fs.readFileSync(q, 'utf8')) };
  if (fs.existsSync(path.join(HERE, 'dir', slug + '.live.js'))) { await run(slug + '.live.js'); await p.waitForFunction('window.__ready', null, { timeout: 120000, polling: 100 }) }
  await p.evaluate('__clk.freeze()'); await run(slug + '.js'); console.log(slug, 'loaded', el(), smi() + ' C');
  let hot = 0, next = 0;
  const step = async (n, quiet) => {
    if (Date.now() - hot > 700) { hot = Date.now(); let t = smi(); top = Math.max(top, t); if (t >= REST) while ((t = smi()) > REST - 9) await zz(3000) }
    await p.evaluate(([n, q]) => { for (let i = 0; i < n; i++) { __clk.skip = q && i < n - 1; __clk.step(1000 / 60) } __clk.skip = false }, [n, quiet && process.env.SKIP !== '0']); /* SKIP=0 draws every frame: for a game that paints something once, like the Void Ace sky */
    next = Math.max(next + (quiet ? 40 : 34), Date.now()); await zz(Math.max(0, next - Date.now()));
  };
  if (process.env.GO) for (let i = 0; i < 400; i++) { await step(10, true); if (await p.evaluate('!!window.__go')) { console.log('go after', i * 10, 'frames'); break } }
  if (mode === 'scout') {
    const d = path.join(OUT, 'scout', slug); fs.mkdirSync(d, { recursive: true });
    for (let s = 1; s <= +span; s++) { for (let k = 0; k < 6; k++) await step(10, true); await p.screenshot({ path: path.join(d, String(s).padStart(3, '0') + '.jpg'), type: 'jpeg', quality: 72 }) }
  } else {
    fs.mkdirSync(OUT, { recursive: true }); let at = 0, n = 0;
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-pix_fmt', 'yuv420p', path.join(OUT, slug + '-raw.mp4')]);
    for (const [a, b] of span.split(',').map(x => x.split('-').map(v => Math.round(+v * 60)))) {
      while (at < a) { const k = Math.min(10, a - at); await step(k, true); at += k }
      while (at < b) { await step(1, false); at++; n++; const j = await p.screenshot({ type: 'jpeg', quality: 95, timeout: 0 }); if (!ff.stdin.write(j)) await new Promise(r => ff.stdin.once('drain', r)) }
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(n, 'frames');
  }
  if (process.env.SAY) console.log('say', JSON.stringify(await p.evaluate(process.env.SAY))); /* SAY=<js>: prints something from the game at the end */
  console.log(slug, mode, 'done', el(), 'errors', ne, 'hottest', top + ' C');
} finally { clearTimeout(lim); await br.close() }
process.exit(0);
