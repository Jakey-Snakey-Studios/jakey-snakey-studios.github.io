/* Demo Blaster has no demo of its own: Downtown for 9 seconds, then Domino Run, then Four Towers, with the game's own aim helper doing the shooting */
(() => {
  const st = document.createElement('style'); st.textContent = '.h,#tools,#msg,#x,.panel,#turn{display:none!important}'; document.head.append(st);
  const D = window.__cd, L = [5, 6, 4]; let t = 0, k = 0;
  const go = () => { D.site(L[k++ % L.length]); D.show(null) }; go();
  setInterval(() => { t += .1; if (t >= 9) { t = 0; go() } }, 100);
  setInterval(() => { if (t < .5) return; const a = D.aim(); if (a) D.shoot(a[0] / innerWidth * 2 - 1, 1 - a[1] / innerHeight * 2) }, 330);
})()
