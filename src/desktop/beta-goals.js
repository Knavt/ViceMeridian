// betaV1 is private to the active playthrough. Keep the original counter at
// goals[1] for backups and old readers. Never infer task counts from map pins.
function vmOptionalTasks(){
 return (disk.betaV1??={}).optionalTasks??={};
}
function vmTaskEditor(row,field,goals){
 const state=vmOptionalTasks();
 row.title=vt('Any eligible tasks count, including deliveries and meditations.|Подходят любые задания, в том числе заказы машин и медитации.|包括车辆交付和冥想在内的任意可选任务。|Cuentan los encargos de autos y las meditaciones, entre otras tareas.');
 const button=vb(row,'',()=>{
   if(state.manual){
     delete state.manual;
     if(Number.isInteger(state.observed))goals[1]=state.observed;
     delete state.observed;
   }else if(state.previous===100){
     state.observed=goals[1];
     state.manual=true;
     goals[1]=100;
   }
   field.value=goals[1]||0;
   vmUpdateCounters();writeProgress();
 });
 function render(manual){
   if(manual&&!state.manual){state.observed=goals[1]||0;state.manual=true}
   button.hidden=!state.manual&&state.previous!==100;
   button.textContent=state.manual?vt('Auto|Авто|自动|Auto'):vt('Restore 100|Вернуть 100|恢复到 100|Restaurar 100');
 }
 render(false);
 return render;
}
