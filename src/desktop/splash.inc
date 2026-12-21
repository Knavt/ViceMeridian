const subtitle=sp.querySelector('#vm-subtitle'),status=sp.querySelector('#vm-state'),sectors=sp.querySelector('#vm-sectors'),meter=sp.querySelector('.vm-meter div');
let ready=false;
window.updateSplashLanguage = code => {
 const labels = {
  en:['Skip','Interactive map','Loading map','Map ready'],
  ru:['Пропустить','Интерактивная карта','Загрузка карты','Карта готова'],
  zh:['跳过','互动地图','正在加载地图','地图已就绪'],
  es:['Saltar','Mapa interactivo','Cargando mapa','Mapa listo']
 };
 lang=labels[code]?code:'en';
 const row=labels[lang];
 skip.textContent=row[0]+' ›';
 subtitle.textContent=row[1];status.textContent=row[ready?3:2];
};
window.vmSectorProgress=(n,total)=>{
 if(!sp.isConnected||!total)return;
 sectors.textContent=n+' / '+total;
 meter.style.transform='scaleX('+Math.min(1,n/total)+')';
 if(!ready&&n>=total){ready=true;window.updateSplashLanguage(lang)}
};
window.updateSplashLanguage(lang);
