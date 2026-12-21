const photoBar=document.createElement('div');
photoBar.className='lm-view-tools';
photoLightbox.append(photoBar);
photoLightbox.setAttribute('role','dialog');
photoLightbox.setAttribute('aria-modal','true');
let scale=1,px=0,py=0,drag=null,priorFocus;
function transformPhoto(next=scale){
 scale=Math.min(8,Math.max(1,next));
 const bound=(v,size)=>Math.max(-size*(scale-1)/2,Math.min(v,size*(scale-1)/2));
 px=bound(px,plbImg.clientWidth);py=bound(py,plbImg.clientHeight);
 plbImg.style.transform='translate('+px+'px,'+py+'px) scale('+scale+')';
 plbImg.style.cursor=scale===1?'zoom-in':'grab';
}
function closePhoto(){
 photoLightbox.classList.remove('open');
 drag=null;
 priorFocus?.focus?.({preventScroll:true});
}
function showPhoto(){
 priorFocus=document.activeElement;
 photoLightbox.classList.add('open');
 photoBar.replaceChildren();
 for(const [label,action] of [['−',()=>transformPhoto(scale/1.4)],['+',()=>transformPhoto(scale*1.4)],[T('Ajustar','Fit'),()=>transformPhoto(1)],['×',closePhoto]]){
   const b=document.createElement('button');
   b.textContent=label;b.onclick=action;
   if(label==='×')b.setAttribute('aria-label',T('Cerrar','Close'));
   photoBar.append(b);
 }
 photoBar.lastChild.focus();
 plbImg.alt=plbCap.textContent;
 transformPhoto(1);
}
photoLightbox.onclick=e=>{if(e.target===photoLightbox)closePhoto()};
photoLightbox.onwheel=e=>{e.preventDefault();e.stopPropagation();transformPhoto(scale*(e.deltaY<0?1.2:1/1.2))};
plbImg.draggable=false;
plbImg.ondblclick=()=>transformPhoto(scale===1?2:1);
plbImg.onpointerdown=e=>{
 plbImg.setPointerCapture(e.pointerId);
 drag=[e.clientX-px,e.clientY-py];
};
plbImg.onpointermove=e=>{if(drag){px=e.clientX-drag[0];py=e.clientY-drag[1];transformPhoto()}};
plbImg.onlostpointercapture=()=>{drag=null};
window.addEventListener('keydown',e=>{
 if(!photoLightbox.classList.contains('open'))return;
 e.stopImmediatePropagation();
 if(e.key==='Escape')closePhoto();
 if(e.key==='+'||e.key==='=')transformPhoto(scale*1.4);
 if(e.key==='-')transformPhoto(scale/1.4);
 if(e.key==='0')transformPhoto(1);
},true);
