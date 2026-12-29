/* Starts body tracking. Usually on its own thread (tracker.worker.js); in a browser that can't do that, on the page like before.
   look(video, t): send the newest camera picture. onPose(lm, wl, t) comes back a few milliseconds later. Of the pictures that arrive while one is being read, the newest is kept and read straight after */
const SMALL = 640;
export async function createTracker({ onPose, page = false }) {
  let w = null, on = ''; if (!page) try { [w, on] = await thread(); } catch (e) { console.info('tracking stays on the page:', e.message); }
  if (w) {
    let busy = false, id = 0, sent = 0, sentAt = 0, next = null;
    /* the picture itself is kept, with its own time: the video would already show a later one */
    const keep = (video, t) => { if (next) { me.skipped++; next.pic.close(); next = null; } if (window.VideoFrame) try { next = { pic: new VideoFrame(video), t }; } catch { /* no picture to keep */ } else me.skipped++; };
    const none = () => { next?.pic.close(); next = null; };
    const more = () => { if (busy || !next) return; const q = next; next = null; send(q.pic, q.t, () => q.pic.close()); };
    const me = {
      on, ms: 0, thread: true, skipped: 0, drop() { id++; none(); },
      /* read the pointing hand as well. crop: { x, y, s } in camera pixels, or null */
      palm() { return new Promise(ok => { me.palmReady = ok; setTimeout(ok, 8000); w.postMessage({ palm: 1 }); }); }, crop: null, hms: 0,
      look(video, t) {
        const now = performance.now(); if (busy && now - sentAt < 2000) return keep(video, t); none(); send(video, t);
      },
    };
    /* the body reader works at 256 across, so half a picture is plenty, and quicker to hand over. The pointing hand is cut from the full one */
    const send = (pic0, t, done = () => {}) => {
        const now = performance.now(), n = ++id; busy = true; sentAt = now; sent = n;
        const c = me.crop; Promise.all([createImageBitmap(pic0, { resizeWidth: SMALL, resizeHeight: Math.round(SMALL * (pic0.videoHeight || pic0.displayHeight) / (pic0.videoWidth || pic0.displayWidth)) || SMALL }), c ? createImageBitmap(pic0, c.x, c.y, c.s, c.s, { resizeWidth: 256, resizeHeight: 256 }).catch(() => null) : null]).then(([pic, hand]) => w.postMessage({ pic, hand, t, at: now, id: n }, hand ? [pic, hand] : [pic]), () => { if (sent === n) busy = false; }).finally(done);
    };
    w.onmessage = ({ data: d }) => { if (d.palm) { me.palmOn = d.palm > 0; me.palmReady?.(); return; } /* an answer from before a long stall */ if (d.id !== sent) return; busy = false; if (d.hand !== undefined) me.hms += (d.hms - me.hms) * .1; me.ms += (d.ms - me.ms) * .1; if (d.bad) { console.error(d.bad); return more(); } try { if (d.id === id) onPose(d.lm, d.wl, d.t, d.hand); } finally { more(); } };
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
