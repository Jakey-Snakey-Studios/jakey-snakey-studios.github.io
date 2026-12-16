(function () { /* JSS-FIT v3 (Jakey Snakey Studios, Dec 16 2026). Home Screen fit: iOS gives installed web apps a viewport
     that stops short of the bottom of the screen (a black strip, bottom buttons cut off). When running from the Home Screen,
     find the real screen height and stretch window.innerHeight, html/body and every full-screen layer to it.
     v3: newer iOS reports 100lvh just as short, so fall back to the screen itself (Storm Talon fix, Dec 13, now in every game);
     layers go back to normal when the gap goes away (turning the phone left them the old height, off the screen);
     full-screen layers added inside the game (menus, overlays) are stretched too; re-checks after a turn settles. */
  var sa = navigator.standalone === true || (window.matchMedia && (matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches));
  if (!sa) return;
  var de = document.documentElement, pr = document.createElement('div');
  pr.style.cssText = 'position:absolute;left:-9px;top:0;width:1px;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
  de.appendChild(pr);
  var d = Object.getOwnPropertyDescriptor(window, 'innerHeight') || Object.getOwnPropertyDescriptor(Window.prototype, 'innerHeight');
  var raw = function () { return d && d.get ? d.get.call(window) : de.clientHeight };
  var H = 0, st = document.createElement('style'); de.appendChild(st);
  function measure() { // cheap; the page is only touched when the answer actually changes
    var sw = Math.min(screen.width, screen.height), sh = Math.max(screen.width, screen.height);
    var w = window.innerWidth, ih = raw(), p = pr.offsetHeight, cap = (w > ih ? sw : sh) + 2;
    var h = (p > ih + 16 && p - ih < 160 && p <= cap) ? p : 0;
    if (!h) { var s = cap - 2; if (s > ih + 16 && s - ih < 160) h = s } // 100lvh is short too: use the screen itself
    if (h === H) return false; H = h; return true }
  try { Object.defineProperty(window, 'innerHeight', { configurable: true, get: function () { return H || raw() } }) } catch (e) {}
  function fit(el) { var c; if (el.dataset.jssFit) { el.style.height = H ? H + 'px' : ''; el.style.bottom = H ? 'auto' : ''; return }
    if (!H) return; c = getComputedStyle(el); if (c.position !== 'fixed' || c.top !== '0px' || c.bottom !== '0px') return;
    el.dataset.jssFit = 1; el.style.height = H + 'px'; el.style.bottom = 'auto' }
  function all() { st.textContent = H ? 'html,body{height:' + H + 'px!important;min-height:' + H + 'px}' : '';
    if (!document.body) return; var a = document.body.querySelectorAll(H ? '*' : '[data-jss-fit]'); for (var i = 0; i < a.length; i++) fit(a[i]) }
  var pend = [], raf = 0;
  function added(ms) { if (!H) return; for (var i = 0; i < ms.length; i++) for (var n = ms[i].addedNodes, k = 0; k < n.length; k++) if (n[k].nodeType === 1) pend.push(n[k]);
    if (pend.length && !raf) raf = requestAnimationFrame(function () { raf = 0; var p = pend; pend = [];
      for (var i = 0; i < p.length; i++) if (p[i].isConnected) { fit(p[i]); var q = p[i].children.length ? p[i].querySelectorAll('*') : []; if (q.length < 400) for (var j = 0; j < q.length; j++) fit(q[j]) } }) }
  function check() { if (measure()) all() }
  function soon() { check(); setTimeout(check, 300); setTimeout(check, 900) }
  measure();
  addEventListener('DOMContentLoaded', function () { all(); try { new MutationObserver(added).observe(document.body, { childList: true, subtree: true }) } catch (e) {} });
  addEventListener('load', function () { check(); all(); setTimeout(check, 400); setTimeout(check, 1200) });
  addEventListener('resize', check); addEventListener('orientationchange', soon); addEventListener('pageshow', soon);
  if (window.visualViewport) visualViewport.addEventListener('resize', check);
})();
