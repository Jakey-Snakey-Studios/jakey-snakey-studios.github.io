/* Studio cursor rule (Jacob, 20 Dec 2026): once a controller or light gun takes over, hide the mouse pointer; a real
   mouse move brings it back. Only changes count (a newly pressed button, a stick that moved), so a stuck button or a
   resting axis never hides it. Mouse moves within a second of pad input are ignored: some light guns are a pad and a
   mouse at once, and the pointer would flicker. Shared as studio/jss-cursor.js and at the end of studio/jss-pad.js. */
(function () {
  if (window.__jssCursor) return; window.__jssCursor = 1;
  var root = document.documentElement, st = document.createElement('style'), prev = {}, padT = -1e9, mx = -1, my = -1;
  st.textContent = 'html.jss-nocur,html.jss-nocur *{cursor:none!important}'; (document.head || root).appendChild(st);
  function show() { root.classList.remove('jss-nocur') }
  addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var far = mx >= 0 && Math.abs(e.screenX - mx) + Math.abs(e.screenY - my) > 6; mx = e.screenX; my = e.screenY;
    if (far && performance.now() - padT > 1000) show();
  }, true);
  (function tick() {
    requestAnimationFrame(tick);
    var ps = navigator.getGamepads ? navigator.getGamepads() : [], hit = false;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i]; if (!p || !p.connected) continue;
      var was = prev[p.index] || { b: [], a: [] }, now = { b: [], a: [] };
      for (var j = 0; j < p.buttons.length; j++) { now.b[j] = !!(p.buttons[j] && p.buttons[j].pressed); if (now.b[j] && !was.b[j] && was.b.length) hit = true }
      for (var k = 0; k < p.axes.length; k++) { now.a[k] = p.axes[k]; if (was.a.length && Math.abs(p.axes[k] - was.a[k]) > .2 && Math.abs(p.axes[k]) > .3) hit = true }
      prev[p.index] = now;
    }
    if (hit) { padT = performance.now(); root.classList.add('jss-nocur') }
  })();
})();
