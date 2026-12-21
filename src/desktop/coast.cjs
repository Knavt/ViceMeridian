// Original vector scenery. Generate once during packaging, no runtime drawing loop.
module.exports=function coast(){
 let seed=684;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const int=n=>Math.floor(rand()*n);
 let city='',stars='',water='',bridge='';
 for(let i=0;i<135;i++)stars+='<circle cx="'+int(1600)+'" cy="'+int(355)+'" r="'+(.4+rand()).toFixed(1)+'" opacity="'+(.15+rand()*.65).toFixed(2)+'"/>';
 for(let layer=0;layer<3;layer++){
   let x=0;
   while(x<1600){
     const w=10+int(35),h=10+int((layer===2?50:105)+Math.exp(-((x-932)**2)/25000)*(layer===1?150:60));
     const y=608-h+layer*7;
     const fill=['#a84567','#452750','#171936'][layer];
     city+='<path fill="'+fill+'" d="M'+x+' '+y+'h'+w+'V639H'+x+'Z"/>';
     if(h>95)city+='<path fill="'+fill+'" d="M'+(x+4)+' '+y+'v-6h'+(w-10)+'v6h-8v-19h-2v19Z"/>';
     if(layer>0){
       for(let j=4;j<w-2;j+=5)for(let k=y+6;k<611;k+=8){
         if(rand()<.24)city+='<path stroke="'+(rand()<.82?'#ffac80':'#90e3e3')+'" opacity=".65" d="M'+(x+j)+' '+k+'h3"/>';
       }
     }
     x+=w+int(7);
   }
 }
 for(let i=0;i<380;i++){
   const y=int(249),x=1150+(rand()-.5)*(375+y*3);
   water+='<path stroke="'+(i%4?'#ff9874':'#ffd89c')+'" stroke-width="'+(1+int(3))+'" opacity="'+(.5*rand()*(1-y/250)).toFixed(2)+'" d="M'+Math.round(x)+' '+(633+y)+'h'+(3+int(58))+'"/>';
 }
 for(let x=0;x<1600;x+=65){
   const y=672-.00007*(x-720)**2;
   bridge+='<path d="M'+x+' '+Math.round(y)+'v51h8v-51" fill="#14142e"/>';
 }
 function palm(x,y,size,angle){
   let leaves='';
   for(let i=0;i<11;i++){
     const a=-61+int(108),w=135+int(135),d=55+int(45);
     let edge='';
     for(let j=0;j<52;j++){
       const t=j/52,b=Math.sin(t*Math.PI),l=(14+rand()*32)*b;
       edge+='M'+Math.round(w*t)+' '+Math.round(t*t*d-14*b)+'l'+Math.round(11*b)+' '+Math.round(l)+' -9 '+Math.round(-l)+'Z';
     }
     leaves+='<g transform="scale('+(i%2?-1:1)+' 1) rotate('+a+')"><path d="M0 0 Q'+w*.5+' -35 '+w+' '+d+' Q'+w*.42+' -10 0 7Z '+edge+'"/></g>';
   }
   return '<g fill="#0b1026" transform="translate('+x+' '+y+') scale('+size+') rotate('+angle+')"><path d="M-12 0Q-12 182 72 534L108 534Q0 198 9 -3Z"/>'+leaves+'</g>';
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>
 <linearGradient id="vmSky" x2="0" y2="1">
 <stop stop-color="#111333"/><stop offset=".31" stop-color="#563464"/><stop offset=".52" stop-color="#df5472"/><stop offset=".7" stop-color="#ffac68"/><stop offset="1" stop-color="#18162d"/>
 </linearGradient>
 <radialGradient id="vmAura"><stop stop-color="#ffca7b" stop-opacity=".85"/><stop offset="1" stop-color="#fa5b6b" stop-opacity="0"/></radialGradient>
 <linearGradient id="vmSun" x2="0" y2="1"><stop stop-color="#fff5be"/><stop offset=".55" stop-color="#ffb965"/><stop offset="1" stop-color="#ff6372"/></linearGradient>
 <linearGradient id="vmBay" x2="0" y2="1"><stop stop-color="#cc506d"/><stop offset=".46" stop-color="#522951"/><stop offset="1" stop-color="#10142a"/></linearGradient>
 <clipPath id="vmBands"><path d="M920 190h460v230H920z M920 424h460v28H920z M920 458h460v24H920z M920 490h460v20H920z M920 520h460v15H920z M920 547h460v12H920z M920 573h460v8H920z"/></clipPath>
 </defs>
 <path fill="url(#vmSky)" d="M0 0H1600V900H0Z"/><circle cx="1150" cy="485" r="572" fill="url(#vmAura)"/>
 <g fill="#fff5eb">${stars}</g>
 <g fill="none" stroke="#ffe0bd" opacity=".34">
 <circle cx="1150" cy="430" r="229"/><circle cx="1150" cy="430" r="252" stroke-dasharray="1 9" stroke-width="8"/>
 <circle cx="1150" cy="430" r="346" stroke-dasharray="4 11"/>
 <path d="M1150 62V680 M760 430H1530M706 498Q1170 93 1590 349"/>
 </g>
 <path d="M1150 160l-5 19 5-4 5 4Z" fill="#fff4e0"/>
 <g class="vm-rise"><circle cx="1150" cy="430" r="193" clip-path="url(#vmBands)" fill="url(#vmSun)"/></g>
 <path d="M0 366L972 398 656 405Z M1334 334L1600 301V335Z M1212 357L1600 337V365Z" fill="#ffb490" opacity=".39"/>
 ${city}
 <path d="M0 629H1600V900H0Z" fill="url(#vmBay)"/>${water}
 ${bridge}<path d="M0 636Q720 708 1600 617" fill="none" stroke="#14142e" stroke-width="10"/>
 <path d="M0 631Q720 703 1600 612" fill="none" stroke="#ffbf8f" stroke-width="2" stroke-dasharray="5 23"/>
 <path d="M0 688Q410 702 643 744T1062 817Q1355 718 1600 693V900H0Z" fill="#0b1026"/>
 ${palm(1476,274,1.22,-7)}${palm(1390,451,.76,9)}${palm(250,495,.71,-13)}
 </svg>`;
};
