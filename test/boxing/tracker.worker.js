/* Body tracking on its own thread, so the picture never waits for the camera. Gets one camera picture at a time and answers with the body points. */
/* Nothing leaves this computer. The page's own rule (Content-Security-Policy) does not reach into a worker, and the tracking library would send usage statistics to Google about once a minute */
const home = u => { const q = new URL(typeof u === 'string' ? u : u.url ?? String(u), location.href); return q.origin === location.origin || q.protocol === 'blob:' || q.protocol === 'data:'; }, realFetch = self.fetch, realOpen = XMLHttpRequest.prototype.open; self.blocked = 0;
self.fetch = (u, o) => home(u) ? realFetch.call(self, u, o) : (self.blocked++, Promise.resolve(new Response('', { status: 200 })));
XMLHttpRequest.prototype.open = function (m, u, ...r) { return realOpen.call(this, m, home(u) ? u : (self.blocked++, 'data:,'), ...r); };
let marker = null, palm = null, loading = false;
onmessage = async ({ data: d }) => {
  if (d.start) {
    try {
      const { FilesetResolver, PoseLandmarker } = await import('./lib/vision_bundle.mjs'), files = await FilesetResolver.forVisionTasks(new URL('./lib/wasm', location.href).href);
      const make = delegate => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: new URL('./lib/pose_landmarker_lite.task', location.href).href, delegate }, runningMode: 'VIDEO', numPoses: 1 });
      let on = 'GPU'; try { marker = await make('GPU'); } catch { on = 'CPU'; marker = await make('CPU'); }
      /* the first few readings are slow while the card gets ready: spend them on an empty picture, not on the player */
      try { const c = new OffscreenCanvas(1280, 720); c.getContext('2d').fillRect(0, 0, 1280, 720); for (let i = 1; i < 4; i++) marker.detectForVideo(c, i); } catch (e) { console.info('no warm-up:', e?.message); }
      postMessage({ ready: on });
    } catch (e) { postMessage({ failed: String(e?.message || e) }); }
    return;
  }
  /* the hand reader comes in only for games that point with a hand, after the body tracker is up */
  if (d.palm) { if (palm || loading) return; loading = true; try { const { FilesetResolver, HandLandmarker } = await import('./lib/vision_bundle.mjs'), files = await FilesetResolver.forVisionTasks(new URL('./lib/wasm', location.href).href), make = delegate => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: new URL('./lib/hand_landmarker.task', location.href).href, delegate }, runningMode: 'IMAGE', numHands: 1, minHandDetectionConfidence: .4 }); let q; try { q = await make('GPU'); } catch { q = await make('CPU'); } const c = new OffscreenCanvas(256, 256); c.getContext('2d').fillRect(0, 0, 256, 256); q.detect(c); palm = q; postMessage({ palm: 1 }); } catch (e) { console.info('no hand reader, holding still still works:', e?.message); postMessage({ palm: -1 }); } return; }
  const t0 = performance.now(); let lm = null, wl = null, bad = null; try { const r = marker.detectForVideo(d.pic, d.at); lm = r.landmarks[0] || null; wl = r.worldLandmarks[0] || null; } catch (e) { bad = String(e?.message || e); }
  const ms = performance.now() - t0; let hand; if (d.hand) { hand = null; if (palm) try { const r = palm.detect(d.hand); hand = r.worldLandmarks[0] || null; } catch { /* the next picture will do */ } d.hand.close(); }
  d.pic.close(); postMessage({ lm, wl, t: d.t, id: d.id, bad, ms, hand, hms: performance.now() - t0 - ms });
};
