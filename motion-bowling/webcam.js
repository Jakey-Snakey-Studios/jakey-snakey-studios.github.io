/* The one camera setup for every motion game and app. The master copy is in motion-bowling-test; copy it unchanged.
   It asks for the whole sensor, never a cropped picture, so people fit in view from closer.
   With more than one camera, the browser often hands over the laptop's own. A camera somebody plugged in is the one they want, so that one is used; nextWebcam() goes to the next one and remembers it. */
const KEY = 'jss-camera', want = id => ({ audio: false, video: { ...(id ? { deviceId: { exact: id } } : { facingMode: 'user' }), width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 100 }, resizeMode: 'none' } });
const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, stop = st => st.getTracks().forEach(t => t.stop());
/* built into the computer, or not a real camera at all */
export const builtIn = l => /integrated|built-?in|internal|facetime|chicony|usb2\.0 (hd )?(uvc )?(web)?cam|\b(front|rear|back)\b|easycamera|truevision|\bir\b/i.test(l), fake = l => /virtual|snap camera|droidcam source|ndi/i.test(l);
/* names are only given once the player has allowed a camera */
const list = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId);
/* now: the camera the browser gave. It is only left for one the player chose before, or for one that was plugged in */
export const bestWebcam = (cams, saved, now) => cams.find(c => saved && c.label === saved) ?? (now && !builtIn(now) && !fake(now) ? cams.find(c => c.label === now) : null) ?? cams.find(c => c.label && !builtIn(c.label) && !fake(c.label)) ?? cams.find(c => c.label === now && !fake(now)) ?? cams.find(c => !fake(c.label)) ?? cams[0];
export async function openWebcam() {
  let st = await navigator.mediaDevices.getUserMedia(want());
  try {
    const cams = await list(), now = st.getVideoTracks()[0], had = now.getSettings().deviceId, best = cams.length > 1 ? bestWebcam(cams, kept(), now.label) : null;
    if (best && best.deviceId !== had && best.label !== now.label) { stop(st); try { st = await navigator.mediaDevices.getUserMedia(want(best.deviceId)); } catch (e) { console.warn('camera', best.label, e.name); st = await navigator.mediaDevices.getUserMedia(want(had)); } }
  } catch (e) { if (st.getVideoTracks()[0]?.readyState !== 'live') throw e; console.warn('camera choice', e); }
  /* a sensor taller than 16:9: use its own shape, or the top and bottom are lost */
  try { const v = st.getVideoTracks()[0], c = v.getCapabilities?.(), a = c?.width?.max / c?.height?.max; if (a > 1 && a < 1.7) await v.applyConstraints({ width: { ideal: Math.round(720 * a) }, height: { ideal: 720 }, aspectRatio: { ideal: a }, frameRate: { ideal: 100 }, resizeMode: 'none' }); } catch (e) { console.warn('camera shape', e); }
  return st;
}
/* remember the camera after the one in use. Open the webcam again afterwards. Returns its name, or null when there is only one */
export async function nextWebcam(label) {
  const cams = await list(); if (cams.length < 2) return null; const c = cams[(cams.findIndex(q => q.label === label) + 1) % cams.length]; try { localStorage.setItem(KEY, c.label); } catch { /* private window: not remembered */ } return c.label;
}
/* a slower camera, for a computer whose tracking can't read every picture: an even 30 is better than an uneven 100 */
export const setSpeed = async (st, fps) => { const v = st?.getVideoTracks()[0], q = v?.getSettings(); if (q) try { await v.applyConstraints({ width: { ideal: q.width }, height: { ideal: q.height }, frameRate: { ideal: fps }, resizeMode: 'none' }); } catch (e) { console.warn('camera speed', e); } };
/* how much wider the picture is than 4:3, so a step sideways counts the same on every camera */
export const wideness = video => video.videoWidth / video.videoHeight * .75 || 1;
