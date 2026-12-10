#!/usr/bin/env python3
"""Stepped-clock capture: film a web game at a true frame rate on a slow (no GPU) machine.

The page's clock is replaced: performance.now, Date.now and requestAnimationFrame only move when we say so.
Each step advances exactly 1/fps seconds, runs one animation frame, then grabs the canvas. So the game
simulates as if it ran at a perfect fps however long each frame takes to render here.

Use as a module:
    from stepcap import StepCap
    async with StepCap(url, w, h, fps=30) as cap:
        await cap.run_free(8)              # let it load in real time (clock unfrozen)
        await cap.page.evaluate('...')     # set up the moment
        await cap.film(3.0, 'out.mp4')     # 3 s of game time at fps, written as video
"""
import asyncio, base64, os, subprocess, tempfile, shutil
from playwright.async_api import async_playwright

CLOCK = r"""
(() => {
  const realNow = performance.now.bind(performance), realDate = Date.now, realRAF = window.requestAnimationFrame.bind(window), realCAF = window.cancelAnimationFrame.bind(window);
  const C = window.__clk = { frozen: false, t: 0, off: 0, q: new Map(), id: 1 };
  performance.now = () => C.frozen ? C.t : realNow() + C.off;
  Date.now = () => Math.round(realDate() - realNow() + performance.now());
  window.requestAnimationFrame = cb => { if (!C.frozen) { const id = C.id++; C.q.set(id, { cb, rid: realRAF(ts => { if (!C.frozen) { C.q.delete(id); cb(ts + C.off) } }) }); return id } const id = C.id++; C.q.set(id, { cb }); return id };
  window.cancelAnimationFrame = id => { const e = C.q.get(id); if (e && e.rid) realCAF(e.rid); C.q.delete(id) };
  C.freeze = () => { C.t = realNow() + C.off; C.frozen = true };
  C.step = ms => { C.t += ms; const q = [...C.q.values()]; C.q.clear(); for (const e of q) { if (e.rid) realCAF(e.rid); try { e.cb(C.t) } catch (er) { console.error(er) } } };
  C.thaw = () => { C.off = C.t - realNow(); C.frozen = false; const q = [...C.q.values()]; C.q.clear(); for (const e of q) window.requestAnimationFrame(e.cb) };
})();
"""

class StepCap:
    def __init__(self, url, w=844, h=390, fps=30, mobile=True, args=None):
        self.url, self.w, self.h, self.fps, self.mobile = url, w, h, fps, mobile
        self.args = args or ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
    async def __aenter__(self):
        self.pw = await async_playwright().start()
        self.b = await self.pw.chromium.launch(args=self.args)
        self.ctx = await self.b.new_context(viewport={'width': self.w, 'height': self.h}, is_mobile=self.mobile, has_touch=self.mobile, device_scale_factor=1)
        await self.ctx.add_init_script(CLOCK)
        # canvases keep their pixels so we can read them after the frame
        await self.ctx.add_init_script("(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){if(/webgl/.test(t))o=Object.assign({},o,{preserveDrawingBuffer:true});return g.call(this,t,o)}})()")
        self.page = await self.ctx.new_page(); self.errors = []
        self.page.on('pageerror', lambda e: self.errors.append(str(e)[:300]))
        await self.page.goto(self.url)
        return self
    async def __aexit__(self, *a):
        await self.b.close(); await self.pw.stop()
    async def run_free(self, sec):
        await self.page.wait_for_timeout(int(sec * 1000))
    async def step(self, n=1):
        """advance n frames of game time without filming"""
        await self.page.evaluate(f"(()=>{{const C=window.__clk; if(!C.frozen)C.freeze(); for(let i=0;i<{n};i++)C.step({1000 / self.fps})}})()")
    async def film(self, sec, out, shot='screen', crop=None):
        """film sec seconds of game time; shot='screen' = page screenshot (includes HTML HUD)"""
        tmp = tempfile.mkdtemp(); n = int(round(sec * self.fps))
        await self.page.evaluate("window.__clk.frozen||window.__clk.freeze()")
        for i in range(n):
            await self.page.evaluate(f"window.__clk.step({1000 / self.fps})")
            await self.page.screenshot(path=f'{tmp}/f{i:05d}.jpg', type='jpeg', quality=82, clip=crop)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(self.fps), '-i', f'{tmp}/f%05d.jpg', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', out], check=True)
        shutil.rmtree(tmp); return out
    async def thaw(self):
        await self.page.evaluate("window.__clk.frozen&&window.__clk.thaw()")
