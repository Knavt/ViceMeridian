// Logo animado al iniciar: se ve mientras carga el mapa y se va solo cuando está listo.
(function () {
  const sp = document.getElementById('lm-splash');
  if (!sp) return;
  let off = false, en = false;
  try { off = localStorage.getItem('leonida_splash') === 'off'; en = localStorage.getItem('leonida_lang') === 'en'; } catch (e) {}
  if (off) { sp.remove(); window.__lmSplashDone = function () {}; return; }
  sp.classList.toggle('lang-en', en);
  const skip = sp.querySelector('.lm-skip');
  if (skip) skip.textContent = en ? 'Skip ›' : 'Saltar ›';

  const MIN_MS = 3700;            // la animación completa (pin + letras) dura ~3,6 s
  const t0 = performance.now();
  let loaded = false, gone = false;

  function hide() {
    if (gone) return;
    gone = true;
    sp.classList.add('out');
    window.removeEventListener('keydown', onKey, true);
    setTimeout(() => sp.remove(), 650);
  }
  function check() {
    if (gone || !loaded) return;
    const left = MIN_MS - (performance.now() - t0);
    if (left <= 0) hide(); else setTimeout(hide, left);
  }
  function onKey(e) {
    // mientras se ve el logo, las teclas no llegan al mapa
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') hide();
  }
  window.__lmSplashDone = function () { loaded = true; check(); };
  window.addEventListener('keydown', onKey, true);
  sp.addEventListener('pointerdown', hide);
  setTimeout(hide, 15000);        // por las dudas, nunca queda trabado

  requestAnimationFrame(() => sp.classList.add('play'));
})();
