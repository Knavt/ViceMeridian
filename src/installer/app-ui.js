// Lógica real del instalador (reemplaza la simulación de la maqueta).
// Se agrega al final de ui/index.html al construir la app.
(async () => {
  const { invoke } = window.__TAURI__.core;
  const { listen } = window.__TAURI__.event;
  const appWin = window.__TAURI__.window.getCurrentWindow();
  const $ = id => document.getElementById(id);

  const info = await invoke('info');
  document.body.classList.toggle('mica', info.mica);
  let dir = info.dir;
  let busy = false, finished = false, mode = info.mode;

  // Barra de título: arrastrar, minimizar y cerrar
  document.querySelector('.titlebar').setAttribute('data-tauri-drag-region', '');
  document.querySelector('.titlebar .t').setAttribute('data-tauri-drag-region', '');
  const [btnMin, btnClose] = document.querySelectorAll('.titlebar .ctl span');
  btnMin.onclick = () => appWin.minimize();
  btnClose.onclick = () => { if (!busy) closeApp(); };

  const pathText = () => document.querySelector('.path .box span');
  function refreshTexts() {
    pathText().textContent = dir;
    const sp = document.querySelector('[data-i=space]');
    sp.innerHTML = (lang === 'es'
      ? `Espacio necesario: ${info.size_mb} MB · No pide permisos de administrador`
      : `Space required: ${info.size_mb} MB · No administrator rights needed`);
    // (la versión ya no se muestra en el instalador)
    $('un-path').textContent = dir;
  }
  const baseSetLang = window.setLang;
  window.setLang = l => { baseSetLang(l); refreshTexts(); if (mode === 'uninstall' && $('s-install').classList.contains('on')) document.querySelector('[data-i=installing]').innerHTML = T[l].uninstalling; };

  // Cambiar carpeta
  document.querySelector('.path .btn-ghost').onclick = async () => {
    const d = await invoke('pick_dir', { current: dir });
    if (d) { dir = d; refreshTexts(); }
  };

  // Progreso que manda Rust
  await listen('progreso', e => {
    const { pct, file, step } = e.payload;
    $('bar').style.width = pct + '%';
    $('pct').textContent = Math.floor(pct) + '%';
    if (step === 'links') $('file').textContent = T[lang].links;
    else if (file) $('file').textContent = (mode === 'uninstall' ? T[lang].removing : T[lang].copy) + file;
  });

  function showError(msg) {
    busy = false;
    const e = $('err');
    e.style.display = 'block';
    e.textContent = T[lang].errT + msg;
    $('file').textContent = '';
  }

  window.startInstall = async () => {
    if (busy) return;
    busy = true;
    $('err').style.display = 'none';
    show('install');
    const [desk, start] = document.querySelectorAll('#s-welcome .chk');
    try {
      await invoke('install', { dir, desktop: !desk.classList.contains('off'), startMenu: !start.classList.contains('off') });
      busy = false; finished = true;
      setTimeout(() => show('done'), 500);
    } catch (err) { showError(String(err)); }
  };

  window.startUninstall = async () => {
    if (busy) return;
    busy = true;
    $('err').style.display = 'none';
    $('facts').style.display = 'none';
    show('install');
    document.querySelector('[data-i=installing]').innerHTML = T[lang].uninstalling;
    try {
      await invoke('uninstall', { dir });
      busy = false; finished = true;
      document.querySelector('[data-i=doneT]').innerHTML = T[lang].unDoneT;
      document.querySelector('[data-i=doneP]').innerHTML = T[lang].unDoneP;
      document.querySelector('#s-done .chk').style.display = 'none';
      document.querySelector('#s-done [data-i=close]').style.display = 'none';
      setTimeout(() => show('done'), 500);
    } catch (err) { showError(String(err)); }
  };

  window.closeApp = () => invoke('quit');

  // Botones de la pantalla final
  document.querySelector('#s-done [data-i=close]').onclick = () => closeApp();
  document.querySelector('#s-done [data-i=finish]').onclick = async () => {
    const open = document.querySelector('#s-done .chk');
    if (mode === 'install' && !open.classList.contains('off')) await invoke('launch', { dir });
    closeApp();
  };

  // Modo desinstalador: pasar directo a la confirmación
  if (mode === 'uninstall') {
    document.querySelector('[data-i=title]').dataset.i = 'title';
    T.es.title = 'Desinstalar Leonida Map'; T.en.title = 'Uninstall Leonida Map';
    show('uninst');
  }
  setLang(lang);
  await appWin.show();
  play();
})();
