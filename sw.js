/* Jakey Snakey Studios: offline play.
   One service worker for the whole site (scope /). The Showcase saves a game by copying every file of its
   repo into a cache named jss-g-<slug>, with a manifest at /__jss/<slug>.json ({complete, files:{path:sha}}).
   Saved games are served from that cache, so they play with no connection. Games that aren't saved go
   straight to the network as before.
   Staying current: opening a saved game while online first fetches its page. If the page is unchanged
   (same ETag), the whole game runs from the cache. If it changed, that visit runs from the network and
   refreshes the cache as it goes, and the Showcase's next sync tops up anything else that changed. */
const SHELL = 'jss-shell-28', GP = 'jss-g-';
const SLUGS = ['scrap-dome', 'void-ace', 'storm-talon', 'crumple-zone', 'wreck-rally', 'dead-mans-hand', 'steel-badge', 'mech-storm', 'dead-aim', 'erebus', 'bunker-zero', 'gun-range', 'snakey-quest', 'demo-blaster', 'motion-bowling', 'motion-golf'];
const SHELL_LIST = ['/', '/index.html', '/showcase/', '/showcase/index.html', '/showcase/games.js', '/manifest.json', '/studio/jss-pad.js',
  '/arcade/icon-180.png', '/arcade/icon-192.png', '/arcade/icon-512.png',
  '/arcade/fonts/monoton-latin-400-normal.woff2', '/arcade/fonts/sora-latin-400-normal.woff2', '/arcade/fonts/sora-latin-700-normal.woff2',
  ...SLUGS.flatMap(s => [`/arcade/tex/logo-${s}.webp`, `/arcade/tex/scr-${s}.webp`])];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(SHELL_LIST.map(async p => { try { const r = await fetch(p, { cache: 'no-store' }); if (r.ok) await c.put(p, await keep(r)) } catch (er) {} }));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('jss-shell-') && k !== SHELL) await caches.delete(k);
  // drop saved copies of games no longer in the Showcase
  for (const k of await caches.keys()) if (k.startsWith(GP) && !SLUGS.includes(k.slice(GP.length))) await caches.delete(k);
  await self.clients.claim();
})()));

// which games are fully saved (a manifest marked complete)
let saved = null;
async function savedSet() {
  if (saved) return saved;
  const s = new Set();
  for (const k of await caches.keys()) {
    if (!k.startsWith(GP)) continue; const slug = k.slice(GP.length);
    try { const m = await (await caches.open(k)).match(`/__jss/${slug}.json`); if (m && (await m.json()).complete) s.add(slug) } catch (er) {}
  }
  return (saved = s);
}
self.addEventListener('message', e => { if (e.data && e.data.jss === 'saved') saved = null });

const SHARED = ['/crumple-zone/assets/cars/', '/crumple-zone/assets/hdri/night.exr'], isShared = p => SHARED.some(x => x.endsWith('/') ? p.startsWith(x) : p === x);
const mode = {};   // slug -> 'cache' (page unchanged: play from the cache) or 'net' (page changed: network first)

// a copy of a response that can live in the cache: plain body, its type, and the ETag it came with
async function keep(r) {
  const h = new Headers();
  for (const k of ['content-type', 'etag', 'last-modified']) { const v = r.headers.get(k); if (v) h.set(k === 'etag' ? 'x-etag' : k, v) }
  return new Response(await r.blob(), { status: 200, headers: h });
}
const keyOf = u => { let p = u.pathname; if (p.endsWith('/')) p += 'index.html'; return p };
async function match(u) { return (await caches.match(keyOf(u), { ignoreSearch: true })) || null }
const slugOf = p => p.split('/')[1] || '';
function timed(p, ms) { return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]) }

// audio and video ask for byte ranges; answer them from a cached file
async function ranged(req, res) {
  const rg = req.headers.get('range'); if (!rg) return res;
  const m = /bytes=(\d*)-(\d*)/.exec(rg); if (!m) return res;
  const b = await res.blob(), n = b.size; let a = m[1] === '' ? n - +m[2] : +m[1], z = m[2] === '' || m[1] === '' ? n - 1 : +m[2];
  a = Math.max(0, a); z = Math.min(n - 1, z);
  const h = new Headers(res.headers); h.set('content-range', `bytes ${a}-${z}/${n}`); h.set('content-length', String(z - a + 1)); h.set('accept-ranges', 'bytes');
  return new Response(b.slice(a, z + 1), { status: 206, headers: h });
}

function offlinePage(slug) {
  const name = slug ? slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'This Page';
  return new Response(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Offline</title>
<style>html,body{height:100%;margin:0;background:#05060a;color:#e9f2ff;font:16px system-ui,sans-serif;display:grid;place-items:center;text-align:center}
h1{font-size:22px;letter-spacing:.06em;text-transform:uppercase;margin:0 0 8px}p{color:#8a97ad;margin:0 0 22px}
a{display:inline-block;padding:14px 24px;background:#3fd0ff;color:#05060a;font-weight:700;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;border-radius:4px}</style>
<div><h1>${name} Isn't Saved</h1><p>Save it from the Showcase next time you're online.</p><a href="/showcase/">Back To Games</a></div>`, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin || u.pathname === '/sw.js') return;
  if (u.pathname.startsWith('/showcase/clips/')) return;   /* preview clips stream straight from the network (Safari plays video ranges best without a worker in the way) */
  e.respondWith(handle(e, r, u));
});

async function handle(e, r, u) {
  // the Showcase's own downloads always go to the network
  if (r.cache === 'no-store' || r.cache === 'reload') return fetch(r);
  const seg = slugOf(u.pathname), nav = r.mode === 'navigate';
  const shell = !seg || seg === 'showcase' || seg === 'arcade' || seg === 'index.html' || seg === 'manifest.json' || u.pathname === '/studio/jss-pad.js';   // the Showcase's controller kit
  let from = nav ? seg : ''; try { if (!nav && r.referrer) { const ru = new URL(r.referrer); if (ru.origin === location.origin) from = slugOf(ru.pathname) } } catch (er) {}
  const ss = await savedSet();

  if (shell) {   // the Showcase: network first, the cached copy when offline or slow
    const c = await match(u);
    try { const res = await timed(fetch(r), c ? 4000 : 60000); if (res.ok && res.type === 'basic' && !r.headers.get('range') && SHELL_LIST.includes(u.pathname)) e.waitUntil(caches.open(SHELL).then(async k => k.put(keyOf(u), await keep(res.clone())))); return res }
    catch (er) { if (c) return ranged(r, c); if (nav) return offlinePage(''); return Response.error() }
  }

  const own = ss.has(seg) ? seg : ss.has(from) ? from : '';
  if (!own) {   // not saved: straight to the network
    if (!nav) return fetch(r);
    try { return await fetch(r) } catch (er) { return offlinePage(seg) }
  }
  const cname = GP + own;

  if (nav) {
    // a page without its trailing slash: send it to the folder so the game's relative links work
    if (!u.pathname.endsWith('/') && !/\.[a-z0-9]+$/i.test(u.pathname) && await match(new URL(u.pathname + '/', u))) {
      try { const res = await timed(fetch(r), 3000); if (res.ok || res.type === 'opaqueredirect') return res } catch (er) {}
      return Response.redirect(u.pathname + '/' + u.search + u.hash, 302);
    }
    const c = await match(u);
    let res = null; try { res = await timed(fetch(r), c ? 3500 : 60000) } catch (er) {}
    if (!res || !res.ok) { mode[own] = 'cache'; return c || res || offlinePage(seg) }
    const et = res.headers.get('etag');
    if (c && et && c.headers.get('x-etag') === et) { mode[own] = 'cache'; return c }
    mode[own] = 'net';
    if (res.type === 'basic') e.waitUntil(caches.open(cname).then(async k => k.put(keyOf(u), await keep(res.clone()))));
    return res;
  }

  if ((mode[from] || mode[own] || 'cache') === 'cache') {
    const c = await match(u); if (c) return ranged(r, c);
  }
  try {
    const res = await fetch(r);
    if (res.ok && res.status === 200 && res.type === 'basic' && !r.headers.get('range')) e.waitUntil(caches.open(isShared(u.pathname) ? 'jss-shared' : cname).then(async k => k.put(keyOf(u), await keep(res.clone()))));
    return res;
  } catch (er) {
    const c = await match(u); if (c) return ranged(r, c);
    return Response.error();
  }
}
