// A file written to VISE is only a queued command. Wait for its sequence in the live log.
let wpRequest=0,wpTimeout,wpPin,wpRollback,wpEcho;
function sameDestination(a,b){
 return a&&b?Math.hypot(a.x-b.x,a.y-b.y)<=2:!a&&!b;
}
function waypointMatches(p){
 return !!waypoint&&(!wpPin||wpPin===p.id)&&Math.hypot(waypoint.x-p.x,waypoint.y-p.y)<=2;
}
function restoreDestination(){
 const previous=wpRollback;
 wpRollback=wpEcho=null;pendingWpAck=null;lastLocalWpSendAt=0;
 if(previous){
   wpPin=previous.id;
   applyLocalWaypoint(previous.wp,previous.mapZ);
 }
}
async function submitDestination(wp,label='',liveOnly=false,mapZ,pin){
 if(pin&&typeof vmPoints!=='undefined'&&vmPoints.get(pin)?.c==='jump_reference')return false;
 const index=++wpRequest,t=tripText;
 // Consecutive clicks must not turn another unconfirmed preview into the rollback target.
 wpRollback??={wp:waypoint,id:wpPin,mapZ:wpPin?waypoint?.z:undefined};
 // More than one superseded command can still be echoed before the next
 // waypoint poll. Bound the history even if the game remains paused.
 wpEcho={original:wpRollback.wp,previous:[...(wpEcho?.previous||[]),waypoint].slice(-8),resume:true};
 wpPin=pin;
 clearTimeout(wpTimeout);pendingWpAck=null;lastLocalWpSendAt=Date.now();
 // The local beam and its label follow the pin on the mesh. VISE needs the object's height.
 applyLocalWaypoint(wp,mapZ);
 const failed=t('Could not send waypoint. Check VISE.','Не удалось передать точку. Проверьте VISE.','无法发送目标点，请检查 VISE。','No se pudo enviar el destino. Revisa VISE.');
 showWpToast(t('Marking in game…','Установка метки в игре…','正在游戏中标记…','Marcando en el juego…'));
 try{
   const res=await invoke('set_waypoint',wp?{...wp,name:label,clear:false,liveOnly}:{clear:true});
   if(index!==wpRequest)return;
   if(!res.ok){restoreDestination();console.error(res.error);showWpToast(failed,'err');return}
   pendingWpAck={seq:res.seq,label,mode:wp?'set':'clear'};
   if(!res.live){
     // GPS samples also stop when the pause map is open. Only an ACK
     // confirms the waypoint. A quiet GPS stream says nothing about launch.
     showWpToast(t('GPS queued · waiting for the game','GPS в очереди · жду ответа игры','导航指令已排队，等待游戏响应','GPS en cola · esperando al juego'));
   }else{
     wpTimeout=setTimeout(()=>{
       if(pendingWpAck?.seq===res.seq)showWpToast(t('No reply from VISE yet','Пока нет подтверждения от VISE','尚未收到 VISE 确认','VISE aún no ha respondido'),'err');
     },6000);
   }
 }catch(e){if(index===wpRequest){restoreDestination();showWpToast(failed,'err')}}
}
function setGameWaypoint(x,y,z=10,label='',liveOnly=false,mapZ,pin){return submitDestination({x,y,z},label,liveOnly,mapZ,pin)}
function clearGameWaypoint(){return submitDestination(null)}
function onLiveData(d) {
 if(d?.hasPos===false&&d.updatedAt===0){
   player.hasPos=false;player.updatedAt=0;player.gameHour=null;player.gameMin=null;
   checkProximityRadar(true);
 }
 if(d?.hasPos&&vmGameSession&&d.updatedAt<vmGameSession)return;
 if(wpEcho&&pendingWpAck&&d?.live===false)wpEcho.resume=true;
 if(d?.wpAckSeq&&pendingWpAck?.seq===d.wpAckSeq){
   const t=tripText;
   clearTimeout(wpTimeout);
   if(d.wpAckMode==='ERR')restoreDestination();
   else{
     wpRollback=null;
     if(wpEcho)wpEcho.resume=true;
   }
   if(d.wpAckMode==='ERR')showWpToast(t('VISE failed to set the destination','VISE не выполнил команду GPS','VISE 无法执行导航命令','VISE no pudo cambiar el destino'),'err');
   else if(pendingWpAck.mode==='clear')showWpToast(t('In-game marker removed','Метка в игре удалена','已移除游戏内标记','Marcador eliminado del juego'),'ok');
   else showWpToast(t('Marked in game','Метка в игре установлена','已在游戏中标记','Marcado en el juego')+(pendingWpAck.label?' · '+pendingWpAck.label:''),'ok');
   pendingWpAck=null;
 }
 // VISE reports a move beyond 2 m. Ignore echoes (including terrain Z) so
 // they keep the mesh height and don't cancel a pending route advance.
 if(d?.live&&d.hasPos&&'waypoint' in d){
   const gw=d.waypoint;
   if(gw===null||Number.isFinite(gw?.x)&&Number.isFinite(gw?.y)){
     // Position and ACK can resume before the next 500 ms waypoint poll.
     // Consecutive clicks may also leave the first command in flight.
     if(wpEcho?.resume){wpEcho.resume=false;lastLocalWpSendAt=Date.now()}
     const newChoice=wpEcho&&!sameDestination(gw,wpEcho.original)&&!wpEcho.previous.some(wp=>sameDestination(gw,wp));
     if(sameDestination(gw,waypoint)){lastLocalWpSendAt=0;wpEcho=null}
     else if(newChoice||!lastLocalWpSendAt||Date.now()-lastLocalWpSendAt>1800){
       // A new in-game choice supersedes the previous request, including
       // a route waiting on a worker, a progress write or a fresh GPS fix.
       ++wpRequest;
       clearTimeout(wpTimeout);pendingWpAck=null;
       wpPin=wpRollback=wpEcho=null;lastLocalWpSendAt=0;
       applyLocalWaypoint(gw);
     }
   }
 }
