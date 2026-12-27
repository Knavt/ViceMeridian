const supported=l=>['en','ru','zh','es'].includes(l)?l:'en';
const initialLanguage=supported(disk.lang||_savedLang||'en');
window.updateSplashLanguage?.(initialLanguage);
const prefixes=Object.keys(words).filter(k=>k.length>=10).sort((a,b)=>b.length-a.length);
function translate(es,en,lang){
 if(lang==='es')return es;
 if(lang==='en'||!en)return en||es;
 const key=words[en]?en:prefixes.find(k=>en.startsWith(k));
 return words[key]?.[lang==='ru'?0:1]||en;
}
function localized(c,dict,lang,group=false){
 if(!c)return '';
 const id=c.id;
 const base=c.name||c.label||id;
 const row=group&&id==='secretos'?['Секреты, испытания и коллекции','秘密、挑战与收藏品']:names[id];
 const en=row?.[2]||dict[id]||base;
 return lmNoEmoji(({es:row?.[3]||base,en,ru:row?.[0]||base,zh:row?.[1]||en})[lang]);
}
for(const code of ['ru','zh'])document.getElementById('set-lang-'+code).onclick=()=>window.LEONIDA_I18N.setLang(code);
window.LEONIDA_I18N = {
 lang:initialLanguage,
 isEn(){return this.lang!=='es'},
 t(es,en){return translate(es,en,this.lang)},
 catName(c){return c?.names?.[{en:0,ru:1,zh:2,es:3}[this.lang]]??localized(c,I18N_CAT_EN,this.lang)},
 groupName(g){return localized(g,I18N_GRP_EN,this.lang,true)},
 sfLabel(sf){if(sf?.names)return sf.names[{en:0,ru:1,zh:2,es:3}[this.lang]];return sf?translate(sf.label,I18N_SF_EN[sf.id]||sf.label,this.lang):''},
