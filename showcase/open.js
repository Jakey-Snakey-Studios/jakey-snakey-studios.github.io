/* Opens the Showcase from Junior's tiles, full screen (Jacob, Dec 29, 2026).
   Junior's page: <script src="https://jakey-snakey-studios.github.io/showcase/open.js"></script>
   A tile's own click or tap calls: JSSOpen('ios') / 'controller' / 'lightgun' / 'motion', JSSOpen('void-ace') for one game, JSSOpen() for the front page.
   Call it straight from the click, with nothing awaited first: browsers allow full screen only in the moment of a real press.
   - Computer, iPad: the Showcase opens as a layer over Junior and the layer goes full screen. It stays full screen in and out of games.
   - iPhone: Safari has no full screen for pages, and iOS never opens a link in a saved Home Screen icon. If Junior itself was opened from
     its Home Screen icon there are no Safari bars, so the layer fills the screen there too.
   - Junior on a plain http address: browsers switch off controllers and webcams inside such a page, so the Showcase opens as its own page
     instead (?full=1) and goes full screen on the first click or key.
   Saves: browsers keep a game's progress inside Junior apart from its progress when the Showcase is opened by itself. */
(function () {
  var me = document.currentScript, HOME = new URL('.', me.src).href, PAGE = me.dataset.page || HOME, layer = null;
  function close() { if (!layer) return; var l = layer; layer = null; l.remove(); var d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); window.focus() }
  window.JSSOpen = function (id) {
    var hash = id ? '#' + (/^(ios|controller|lightgun|motion)$/.test(id) ? 'open-' : '') + id : '';
    if (!window.isSecureContext) { location.href = PAGE + '?full=1' + hash; return }
    if (layer) layer.remove();
    var f = layer = document.createElement('iframe'); f.title = 'Game Showcase';
    f.allow = 'autoplay; camera; fullscreen; gamepad; pointer-lock; screen-wake-lock'; f.allowFullscreen = true;
    f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;margin:0;background:#08090b;z-index:2147483000';
    f.src = PAGE + hash; document.body.appendChild(f);
    var go = f.requestFullscreen || f.webkitRequestFullscreen; if (go) try { var p = go.call(f); if (p && p.catch) p.catch(function () {}) } catch (e) {}
    f.onload = function () { f.focus() };
  };
  addEventListener('message', function (e) { if (layer && e.source === layer.contentWindow && e.origin === new URL(HOME).origin && e.data && e.data.jss === 'close') close() });
})();
