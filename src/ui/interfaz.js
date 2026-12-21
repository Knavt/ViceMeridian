// Comportamiento del rediseño: píldora de pestañas, pestañas de la guía,
// interruptor del logo animado y Esc para cerrar la configuración.
(function () {
  function placePill(seg) {
    if (!seg) return;
    const pill = seg.querySelector('.lm-pill');
    const btn = seg.querySelector('button.active, button.on');
    if (!pill || !btn || !btn.offsetWidth) return;
    pill.style.width = btn.offsetWidth + 'px';
    pill.style.transform = 'translateX(' + btn.offsetLeft + 'px)';
  }
  window.lmPlacePills = function () { document.querySelectorAll('.lm-seg').forEach(placePill); };

  // La configuración cambia de pestaña desde varios lugares: se sigue con un observador.
  const setModal = document.getElementById('settings-modal');
  const setBg = document.getElementById('settings-modal-bg');
  const helpBg = document.getElementById('help-modal-bg');
  const obs = new MutationObserver(() => requestAnimationFrame(window.lmPlacePills));
  if (setModal) obs.observe(setModal, { attributes: true, subtree: true, attributeFilter: ['class', 'hidden', 'style'] });
  if (setBg) obs.observe(setBg, { attributes: true, attributeFilter: ['class'] });
  if (helpBg) obs.observe(helpBg, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', window.lmPlacePills);

  // Pestañas de la guía
  const helpSeg = document.getElementById('lm-help-seg');
  if (helpSeg) {
    helpSeg.querySelectorAll('button[data-hp]').forEach(b => {
      b.addEventListener('click', () => {
        helpSeg.querySelectorAll('button[data-hp]').forEach(x => x.classList.toggle('on', x === b));
        document.querySelectorAll('#help-modal .lm-pane').forEach(p => p.classList.toggle('on', p.dataset.hp === b.dataset.hp));
        placePill(helpSeg);
      });
    });
  }

  // Logo animado al abrir (se guarda en este equipo)
  const tg = document.getElementById('set-splash-toggle');
  if (tg) {
    let off = false;
    try { off = localStorage.getItem('leonida_splash') === 'off'; } catch (e) {}
    tg.classList.toggle('on', !off);
    tg.addEventListener('click', () => {
      const on = tg.classList.toggle('on');
      try { localStorage.setItem('leonida_splash', on ? 'on' : 'off'); } catch (e) {}
    });
  }

  // Esc también cierra la configuración
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && setBg && setBg.classList.contains('open')) setBg.classList.remove('open');
  });
})();

// Capas del mapa: un botón que abre los interruptores de edificios, calles, nombres y límites.
// Cada interruptor usa el botón original (oculto), así la lógica del mapa no cambia.
(function () {
  const btn = document.getElementById('btn-layers');
  const pop = document.getElementById('lm-layers');
  if (!btn || !pop) return;
  const rows = [...pop.querySelectorAll('.lm-lay')];
  function sync() {
    let off = 0;
    rows.forEach(r => {
      const orig = document.getElementById(r.dataset.for);
      const on = !orig || orig.classList.contains('active');
      if (!on) off++;
      r.querySelector('.lm-toggle').classList.toggle('on', on);
    });
    btn.classList.toggle('some-off', off > 0);
    btn.classList.toggle('active', !pop.hidden);
  }
  function place() {
    const r = btn.getBoundingClientRect();
    pop.style.left = (r.right + 10) + 'px';
    pop.style.top = Math.max(10, Math.min(r.top - 6, innerHeight - pop.offsetHeight - 10)) + 'px';
  }
  btn.addEventListener('click', e => {
    e.stopPropagation();
    pop.hidden = !pop.hidden;
    if (!pop.hidden) place();
    sync();
  });
  rows.forEach(r => r.addEventListener('click', e => {
    e.stopPropagation();
    const orig = document.getElementById(r.dataset.for);
    if (orig) orig.click();
    sync();
  }));
  document.addEventListener('click', e => {
    if (pop.hidden || pop.contains(e.target) || e.target.closest('#btn-layers, #btn-bld, #btn-routes, #btn-labels, #btn-borders')) return;
    pop.hidden = true; sync();
  });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { pop.hidden = true; sync(); } });
  window.addEventListener('resize', () => { if (!pop.hidden) place(); });
  // el texto de ayuda del botón en inglés
  document.addEventListener('DOMContentLoaded', () => {
    const I = window.LEONIDA_I18N;
    const tip = () => btn.setAttribute('data-tip', I && I.isEn() ? 'Map layers' : 'Capas del mapa');
    if (I && I.onChange) I.onChange(tip);
    tip(); sync();
  });
})();
