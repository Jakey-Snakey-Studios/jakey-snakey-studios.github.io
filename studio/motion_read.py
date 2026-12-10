#!/usr/bin/env python3
"""Motion Read: turn a video clip into things Claude can actually read.

  python3 motion_read.py clip.mp4 [--start 1.2] [--end 3.0] [--fps 30] [--out dir] [--crop x,y,w,h]

Writes to --out (default ./motion_<name>/):
  sheet_01.jpg ...  filmstrip sheets, 20 frames each, every frame labelled with its number and time
  trail.jpg         one picture of the whole clip: the first frame, with everything that moved painted
                    over it in colour by time (blue = early, red = late), so paths and arcs show at once
  graph.png         motion over time: how much of the screen changed, and how fast things moved
  key_*.jpg         full-size frames at the start of motion, the peak and where it settles
  report.txt        numbers in words: when motion starts, peaks and settles, speed, easing, held frames
"""
import argparse, os, subprocess, json, math
import cv2, numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('video'); ap.add_argument('--start', type=float, default=0); ap.add_argument('--end', type=float, default=None)
ap.add_argument('--fps', type=float, default=30); ap.add_argument('--out', default=None); ap.add_argument('--crop', default=None)
ap.add_argument('--per', type=int, default=20, help='frames per sheet')
a = ap.parse_args()
name = os.path.splitext(os.path.basename(a.video))[0]
out = a.out or f'motion_{name}'; os.makedirs(out, exist_ok=True)

# source info
pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,avg_frame_rate,width,height:format=duration', '-of', 'json', a.video], capture_output=True, text=True).stdout)
st = pr['streams'][0]; num, den = map(int, st['avg_frame_rate'].split('/')); src_fps = num / den if den else 0
dur = float(pr['format'].get('duration', 0)); end = a.end if a.end else dur

# frames at the requested rate (uint8 BGR), via ffmpeg
vf = [f'fps={a.fps}']
if a.crop: x, y, w, h = a.crop.split(','); vf.insert(0, f'crop={w}:{h}:{x}:{y}')
W0, H0 = st['width'], st['height']
if a.crop: W0, H0 = int(w), int(h)
scale = min(1.0, 960 / max(W0, H0)); W, H = int(W0 * scale) // 2 * 2, int(H0 * scale) // 2 * 2
vf.append(f'scale={W}:{H}')
raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a.start), '-to', str(end), '-i', a.video, '-vf', ','.join(vf), '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True).stdout
n = len(raw) // (W * H * 3); F = np.frombuffer(raw[:n * W * H * 3], np.uint8).reshape(n, H, W, 3)
if n < 2: raise SystemExit('not enough frames')
t = a.start + np.arange(n) / a.fps

# per-frame change and speed (optical flow at quarter size)
g = [cv2.cvtColor(cv2.resize(f, (W // 4, H // 4), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for f in F]
change, speed, ang, same = [0.0], [0.0], [0.0], []
for i in range(1, n):
    d = cv2.absdiff(g[i], g[i - 1]); change.append(float((d > 12).mean() * 100))
    if d.max() < 3: same.append(i)
    fl = cv2.calcOpticalFlowFarneback(g[i - 1], g[i], None, .5, 3, 15, 3, 5, 1.2, 0)
    mag = np.hypot(fl[..., 0], fl[..., 1]); mv = mag > .5
    if mv.any():
        speed.append(float(mag[mv].mean() * 4 * a.fps / scale))   # px per second in source pixels
        ang.append(float(math.degrees(math.atan2(-fl[..., 1][mv].mean(), fl[..., 0][mv].mean()))))
    else: speed.append(0.0); ang.append(0.0)
change, speed = np.array(change), np.array(speed)
sm = np.convolve(change, np.ones(3) / 3, 'same')

# sheets
per = a.per; cols = 5 if W >= H else 10; tw = 300 if W >= H else 150; th = int(tw * H / W)
for s in range(0, n, per):
    chunk = F[s:s + per]; rows = math.ceil(len(chunk) / cols)
    sheet = np.full((rows * (th + 22), cols * tw, 3), 18, np.uint8)
    for k, f in enumerate(chunk):
        r, c = divmod(k, cols); y0, x0 = r * (th + 22), c * tw
        sheet[y0 + 22:y0 + 22 + th, x0:x0 + tw] = cv2.resize(f, (tw, th), interpolation=cv2.INTER_AREA)
        i = s + k; lab = f'#{i}  {t[i]:.2f}s' + ('  =' if i in same else '')
        cv2.putText(sheet, lab, (x0 + 4, y0 + 16), cv2.FONT_HERSHEY_SIMPLEX, .45, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(f'{out}/sheet_{s // per + 1:02d}.jpg', sheet, [cv2.IMWRITE_JPEG_QUALITY, 85])

# trail: everything that moved, coloured by time
base = (F[0].astype(np.float32) * .45); acc = np.zeros((H, W, 3), np.float32); wsum = np.zeros((H, W), np.float32)
for i in range(1, n):
    m = cv2.absdiff(F[i], F[i - 1]).max(axis=2) > 25
    hue = int(120 * (1 - i / (n - 1)))   # OpenCV hue: 120 blue .. 0 red
    col = cv2.cvtColor(np.uint8([[[hue, 255, 255]]]), cv2.COLOR_HSV2BGR)[0, 0].astype(np.float32)
    acc[m] = acc[m] * .3 + (F[i][m].astype(np.float32) * .5 + col * .5) * .7; wsum[m] = 1
trail = np.where(wsum[..., None] > 0, acc, base).clip(0, 255).astype(np.uint8)
cv2.imwrite(f'{out}/trail.jpg', trail, [cv2.IMWRITE_JPEG_QUALITY, 88])

# graph
GW, GH = 900, 300; gr = np.full((GH, GW, 3), 20, np.uint8)
def plot(v, colr, top):
    v = np.asarray(v); mx = max(v.max(), 1e-6); pts = [(int(i / (n - 1) * (GW - 60)) + 50, int(GH - 30 - v[i] / mx * (GH - 60))) for i in range(n)]
    cv2.polylines(gr, [np.int32(pts)], False, colr, 2, cv2.LINE_AA); cv2.putText(gr, top, (55, 20 if colr[2] > 200 else 40), cv2.FONT_HERSHEY_SIMPLEX, .5, colr, 1, cv2.LINE_AA)
plot(sm, (80, 80, 255), f'screen changed (max {change.max():.0f}%)'); plot(speed, (255, 200, 60), f'speed (max {speed.max():.0f} px/s)')
span = max(t[-1] - t[0], 1e-6); step = next(v for v in (.1, .25, .5, 1, 2, 5, 10, 30) if span / v <= 12)
for k in range(int(span / step) + 1):
    x = int(k * step / span * (GW - 60)) + 50
    if x < GW: cv2.line(gr, (x, GH - 28), (x, GH - 22), (150, 150, 150), 1); cv2.putText(gr, f'{t[0] + k * step:.2f}s', (x - 16, GH - 8), cv2.FONT_HERSHEY_SIMPLEX, .38, (170, 170, 170), 1, cv2.LINE_AA)
for i in same: cv2.line(gr, (int(i / (n - 1) * (GW - 60)) + 50, GH - 30), (int(i / (n - 1) * (GW - 60)) + 50, GH - 40), (0, 0, 255), 1)
cv2.imwrite(f'{out}/graph.png', gr)

# report
thr = max(.5, sm.max() * .15); act = np.where(sm > thr)[0]
lines = [f'Clip: {a.video}  source {W0}x{H0} at {src_fps:.1f} fps, read {n} frames at {a.fps:g} fps ({t[0]:.2f}s to {t[-1]:.2f}s)']
if len(act):
    s0, s1, pk = act[0], act[-1], int(np.argmax(sm))
    lines += [f'Motion starts {t[s0]:.2f}s (frame {s0}), peaks {t[pk]:.2f}s (frame {pk}), settles {t[s1]:.2f}s (frame {s1}); active {t[s1] - t[s0]:.2f}s',
              f'Peak screen change {change.max():.0f}% of pixels in one frame; top speed {speed.max():.0f} px/s at {t[int(np.argmax(speed))]:.2f}s']
    seg = speed[s0:s1 + 1]
    if len(seg) > 4:
        q = len(seg) // 3; e0, e1, e2 = seg[:q].mean(), seg[q:2 * q].mean(), seg[2 * q:].mean()
        shape = 'speeds up then slows (ease in-out)' if e1 > e0 * 1.2 and e1 > e2 * 1.2 else 'fast start, slows down (ease out)' if e0 > e2 * 1.3 else 'slow start, speeds up (ease in)' if e2 > e0 * 1.3 else 'fairly even speed (linear)'
        lines.append(f'Speed shape: {shape}  (thirds: {e0:.0f} / {e1:.0f} / {e2:.0f} px/s)')
        dirs = np.array(ang[s0:s1 + 1]); dm = math.degrees(math.atan2(np.sin(np.radians(dirs)).mean(), np.cos(np.radians(dirs)).mean()))
        lines.append(f'Main direction of movement: {dm:.0f} deg (0 = right, 90 = up, 180 = left, -90 = down)')
    for k, (lab, i) in enumerate([('start', s0), ('peak', pk), ('settle', s1)]):
        cv2.imwrite(f'{out}/key_{k + 1}_{lab}.jpg', F[i], [cv2.IMWRITE_JPEG_QUALITY, 90])
else: lines.append('No clear motion found.')
uniq = n - len(same); lines.insert(1, f'Real frame rate in this clip: about {uniq / max(t[-1] - t[0], 1e-6):.0f} different frames per second ({len(same)} of {n} frames repeat the one before)')
held = [i for i in same if len(act) and act[0] <= i <= act[-1]]
lines.append(f'Held frames (no change from the one before) during motion: {len(held)}' + (f' at {", ".join(f"{t[i]:.2f}s" for i in held[:12])}' if held else ''))
lines.append('Frames marked "=" on the sheets repeat the frame before (a hitch, or the source dropped a frame).')
open(f'{out}/report.txt', 'w').write('\n'.join(lines) + '\n'); print('\n'.join(lines)); print('out:', out)
