// Shared journal.js is also part of the desktop/web catalogue compatibility key.
// Add the desktop-only hooks when bundling this build.
module.exports=source=>{
 const start=source.indexOf('async function vmProfiles(main){');
 const fields=source.indexOf(' const row=vr(main),name=',start);
 const copies=source.indexOf(" const group=vx(main,'section');",fields);
 const end=source.indexOf('\n}',copies);
 if(start<0||fields<0||copies<0||end<0)throw Error('Profile settings');
 source=source.slice(0,start)+'function vmProfiles(main){\n'+source.slice(fields,copies)+' vmProfileCopies(main);'+source.slice(end);
 const hint=source.indexOf(" vx(main,'p',vt('Confirmed game counters");
 const option=source.indexOf(' const option=vr(main),auto=',hint);
 if(hint<0||option<0)throw Error('Checklist text');
 source=source.slice(0,hint)+source.slice(option);
 source=source.replace('Читать цели из GTA через VISE','Обновлять из игры');
 // The game's displayed denominator is 100, but 100 tasks contribute 99%,
 // 101 contribute 99.99%, and 102 complete this line of the 100% checklist.
 // https://github.com/NotHGM/save-garage/blob/main/engine/tasks.py#L8-L28
 if(!source.includes("[100,'Optional tasks|")||!source.includes('field.value=goals[i];done.classList'))throw Error('Optional tasks hook');
 source=source.replace("[100,'Optional tasks|Дополнительные задания|可选任务|Tareas opcionales']",
   "[102,'Any optional tasks|Любые дополнительные задания|任意可选任务|Tareas opcionales a elegir']");
 source=source.replace('const vmTargets=[',require('node:fs').readFileSync(require('node:path').join(__dirname,'beta-goals.js'),'utf8')+'\nconst vmTargets=[');
 source=source.replace('field.onchange=()=>{goals[i]=','field.onchange=()=>{if(i===1)taskEdit(true);goals[i]=');
 source=source.replace('   counters.push(()=>{if(field!==document.activeElement)',
   '   const taskEdit=i===1?vmTaskEditor(row,field,goals):null;\n   counters.push(()=>{if(i===1)taskEdit(false);if(field!==document.activeElement)');
 if(!source.includes('if(i===1)taskEdit(true)')||!source.includes('const taskEdit=i===1')||!source.includes("[102,'Any optional tasks|"))throw Error('Optional tasks editor');
 if(!source.includes("function vmLog(auto){"))throw Error('Journal hook');
 source=source.replace("function vmLog(auto){","function vmLog(auto,advance=true){");
 if(!source.includes(" if(changes.length)disk.activity"))throw Error('Journal hook');
 source=source.replace(" if(changes.length)disk.activity"," if(changes.length){\n   if(advance&&!auto&&changes.length===1&&changes[0].on)tripUi?.manual(changes[0].id);\n   if(advance)try{vmBetaFound(changes,auto)}catch(e){console.error(e)}\n }\n if(changes.length)disk.activity");
 if(!source.includes("saveFound();updateProgressUI();"))throw Error('Journal hook');
 source=source.replace("saveFound();updateProgressUI();","saveFound(false,false);updateProgressUI();");
 if(!source.includes("vmBlank=()=>({found"))throw Error('Journal hook');
 source=source.replace("vmBlank=()=>({found","vmBlank=()=>({betaV1:{},cats:null,tripAutoNext:true,found");
 // A LAN save may have joined the write queue while the checkpoint was pending.
 if(!source.includes("if(backup)await invoke('restore_checkpoint'"))throw Error('Profile write barrier');
 source=source.replace("if(backup)await invoke('restore_checkpoint'", "await writeChain;\n   if(backup)await invoke('restore_checkpoint'");
 return source;
};
