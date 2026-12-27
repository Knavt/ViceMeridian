// A still-running game can stop producing GPS samples while a menu is open.
// A held sample is display-only. No pickup, GPS capture or auto-advance may use it.
export function holdFix(player,session){
 return !player.live&&player.hasPos&&Number.isSafeInteger(session)&&session>0&&
   Number.isSafeInteger(player.updatedAt)&&player.updatedAt>=session;
}
export function hasClock(player,session){
 return (player.live||holdFix(player,session))&&
   Number.isInteger(player.gameHour)&&player.gameHour>=0&&player.gameHour<=23&&
   Number.isInteger(player.gameMin)&&player.gameMin>=0&&player.gameMin<=59;
}
export function raiseGoals(saved,values,targets,tasks){
 if(!values||typeof values!=='object'||Array.isArray(values))return false;
 let changed=false;
 for(const [k,v] of Object.entries(values)){
   if(!/^(0|[1-9][0-9]?)$/.test(k)||!targets[k]||!Number.isSafeInteger(v)||v<=0||v>targets[k][0])continue;
   if(k==='1'&&tasks){
     // Beta 2 capped the game counter at 100 and stored no provenance.
     // Keep the old value recoverable when a fresh, verified reading is lower.
     if(tasks.manual){
       if(tasks.observed!==v){tasks.observed=v;changed=true}
       continue;
     }
     if(saved[k]===100&&!tasks.measured&&v<100){
       tasks.previous=100;
       saved[k]=v;tasks.measured=true;changed=true;continue;
     }
     if(v>(saved[k]??0))tasks.measured=true;
   }
   if(v>(saved[k]??0)){saved[k]=v;changed=true}
 }
 return changed;
}
