// Window dragging, double-click maximize and resizing use Tauri's native hit testing.
;(()=>{
 const win=window.__TAURI__?.window?.getCurrentWindow?.();
 const minimize=document.getElementById('vm-minimize');
 const maximize=document.getElementById('vm-maximize');
 const close=document.getElementById('vm-close-window');
 function label(button,text){
   button.title=vt(text);
   button.setAttribute('aria-label',button.title);
 }
 function translate(){
   label(minimize,'Minimize|Свернуть|最小化|Minimizar');
   label(maximize,maximize.classList.contains('restore')
     ?'Restore|Восстановить|还原|Restaurar':'Maximize|Развернуть|最大化|Maximizar');
   label(close,'Close|Закрыть|关闭|Cerrar');
 }
 translate();vmI.onChange(translate);
 if(!win)return;
 let timer;
 async function sync(){
   maximize.classList.toggle('restore',await win.isMaximized());
   translate();
 }
 window.addEventListener('resize',()=>{
   clearTimeout(timer);
   timer=setTimeout(()=>sync().catch(console.error),80);
 });
 sync().catch(console.error);
 minimize.onclick=()=>win.minimize().catch(vmError);
 maximize.onclick=()=>win.toggleMaximize().then(sync).catch(vmError);
 close.onclick=async()=>{
   if(close.disabled||vmSwitching)return;
   close.disabled=true;
   try{
     if(readyToSave)await flushProgress();
     await win.close();
   }catch(error){
     close.disabled=false;
     vmError(error);
   }
 };
})();
