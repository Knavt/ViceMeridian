// A file written to VISE is only a queued command. Wait for its sequence in the live log.
let wpRequest=0,wpTimeout;
async function submitDestination(wp,label='',liveOnly=false){
 const index=++wpRequest,t=tripText;
 clearTimeout(wpTimeout);pendingWpAck=null;lastLocalWpSendAt=Date.now();
 applyLocalWaypoint(wp);
 const failed=t('Could not send waypoint. Check VISE.','Не удалось передать точку. Проверьте VISE.','无法发送目标点，请检查 VISE。','No se pudo enviar el destino. Revisa VISE.');
 showWpToast(t('Sending to GTA…','Отправка в GTA…','正在发送到 GTA…','Enviando a GTA…'));
 try{
   const res=await invoke('set_waypoint',wp?{...wp,name:label,clear:false,liveOnly}:{clear:true});
   if(index!==wpRequest)return;
   if(!res.ok){console.error(res.error);showWpToast(failed,'err');return}
   pendingWpAck={seq:res.seq,label,mode:wp?'set':'clear'};
   if(!res.live){
     showWpToast(t('Queued until GTA starts','Команда в очереди до запуска GTA','已排队，等待 GTA 启动','En espera hasta que se inicie GTA'));
   }else{
     wpTimeout=setTimeout(()=>{
       if(pendingWpAck?.seq===res.seq)showWpToast(t('No reply from VISE yet','Пока нет подтверждения от VISE','尚未收到 VISE 确认','VISE aún no ha respondido'),'err');
     },6000);
   }
 }catch(e){if(index===wpRequest)showWpToast(failed,'err')}
}
function setGameWaypoint(x,y,z=10,label='',liveOnly=false){return submitDestination({x,y,z},label,liveOnly)}
function clearGameWaypoint(){return submitDestination(null)}
function onLiveData(d) {
 if(d?.wpAckSeq&&pendingWpAck?.seq===d.wpAckSeq){
   const t=tripText;
   clearTimeout(wpTimeout);
   if(d.wpAckMode==='ERR')showWpToast(t('VISE failed to set the destination','VISE не выполнил команду GPS','VISE 无法执行导航命令','VISE no pudo cambiar el destino'),'err');
   else if(pendingWpAck.mode==='clear')showWpToast(t('GTA destination cleared','Точка в GTA удалена','GTA 目标已清除','Destino eliminado en GTA'),'ok');
   else showWpToast(t('GTA waypoint set','Точка в GTA установлена','已在 GTA 设置目标','Destino marcado en GTA')+(pendingWpAck.label?' · '+pendingWpAck.label:''),'ok');
   pendingWpAck=null;
 }
