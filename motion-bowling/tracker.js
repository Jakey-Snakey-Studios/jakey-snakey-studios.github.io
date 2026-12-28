/* Starts body tracking. Usually on its own thread (tracker.worker.js); in a browser that can't do that, on the page like before.
   look(video, t): send the newest camera picture. onPose(lm, wl, t) comes back a few milliseconds later. Of the pictures that arrive while one is being read, the newest is kept and read straight after */
export async function createTracker({ onPose, page = false }) {
  let w = null, on = ''; if (!page) try { [w, on] = await thread(); } catch (e) { console.info('tracking stays on the page:', e.message); }
  if (w) {
    let busy = false, id = 0, sentAt = 0, next = null;
    const more = () => { const q = next; next = null; if (q && !busy) me.look(q[0], q[1]); };
    const me = {
      on, ms: 0, thread: true, skipped: 0, drop() { id++; next = null; },
      /* read the pointing hand as well. crop: { x, y, s } in camera pixels, or null */
      palm() { return new Promise(ok => { me.palmReady = ok; setTimeout(ok, 8000); w.postMessage({ palm: 1 }); }); }, crop: null, hms: 0,
      look(video, t) {
        const now = performance.now(); if (busy && now - sentAt < 2000) { if (next) me.skipped++; next = [video, t]; return; } next = null; busy = true; sentAt = now; const n = ++id;
        const c = me.crop; Promise.all([createImageBitmap(video), c ? createImageBitmap(video, c.x, c.y, c.s, c.s, { resizeWidth: 256, resizeHeight: 256 }).catch(() => null) : null]).then(([pic, hand]) => w.postMessage({ pic, hand, t, at: now, id: n }, hand ? [pic, hand] : [pic]), () => { busy = false; });
      },
    };
    w.onmessage = ({ data: d }) => { if (d.palm) { me.palmOn = d.palm > 0; me.palmReady?.(); return; } busy = false; if (d.hand !== undefined) me.hms += (d.hms - me.hms) * .1; me.ms += (d.ms - me.ms) * .1; if (d.bad) { console.error(d.bad); return more(); } try { if (d.id === id) onPose(d.lm, d.wl, d.t, d.hand); } finally { more(); } };
    return me;
  }
  const { FilesetResolver, PoseLandmarker } = await import('./lib/vision_bundle.mjs'), files = await FilesetResolver.forVisionTasks('./lib/wasm'); let marker;
  const make = delegate => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: './lib/pose_landmarker_lite.task', delegate }, runningMode: 'VIDEO', numPoses: 1 });
  on = 'GPU'; try { marker = await make('GPU'); } catch { on = 'CPU'; marker = await make('CPU'); }
  const me = {
    on, ms: 0, thread: false, skipped: 0, drop() {},
    look(video, t) { const now = performance.now(); let r; try { r = marker.detectForVideo(video, now); } catch (e) { return console.error(e); } me.ms += (performance.now() - now - me.ms) * .1; onPose(r.landmarks[0], r.worldLandmarks[0], t); },
  };
  return me;
}
function thread() {
  return new Promise((ok, no) => {
    if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) return no(new Error('not supported'));
    const w = new Worker(new URL('./tracker.worker.js', import.meta.url)), end = e => { clearTimeout(late); w.terminate(); no(new Error(e)); }, late = setTimeout(() => end('too slow to start'), 25000);
    w.onerror = e => end(e.message || 'could not start');
    w.onmessage = ({ data: d }) => { if (d.failed) return end(d.failed); clearTimeout(late); w.onerror = e => console.error(e.message); ok([w, d.ready]); };
    w.postMessage({ start: 1 });
  });
}
