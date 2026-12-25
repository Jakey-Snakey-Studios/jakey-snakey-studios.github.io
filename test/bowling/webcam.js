/* The one camera setup for every motion game and app. The master copy is in motion-bowling-test; copy it unchanged.
   It asks for the whole sensor, never a cropped picture, so people fit in view from closer. */
export async function openWebcam() {
  const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 }, resizeMode: 'none', facingMode: 'user' } });
  /* a sensor taller than 16:9: use its own shape, or the top and bottom are lost */
  try { const v = st.getVideoTracks()[0], c = v.getCapabilities?.(), a = c?.width?.max / c?.height?.max; if (a > 1 && a < 1.7) await v.applyConstraints({ width: { ideal: Math.round(720 * a) }, height: { ideal: 720 }, aspectRatio: { ideal: a }, frameRate: { ideal: 60 }, resizeMode: 'none' }); } catch (e) { console.warn('camera shape', e); }
  return st;
}
/* how much wider the picture is than 4:3, so a step sideways counts the same on every camera */
export const wideness = video => video.videoWidth / video.videoHeight * .75 || 1;
