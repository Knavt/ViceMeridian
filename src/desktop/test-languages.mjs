import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('ui/index.html',import.meta.url),'utf8');
const langButtons=Array.from(html.matchAll(/class="set-lang-btn" id="set-lang-(\w+)"/g),m=>m[1]);
assert.deepEqual(langButtons,['en','ru','zh','es']);
const start=html.indexOf('let off = false, lang'),end=html.indexOf('const MIN_MS =',start);
assert(start>0&&end>start);
const early=html.slice(start,end);
const init=html.slice(html.indexOf('const supported=l=>'),html.indexOf('const prefixes=Object.keys(words)'));
for(const [stored,profile,label] of [[null,null,'Skip'],['en',null,'Skip'],['ru',null,'Пропустить'],['zh',null,'跳过'],['es',null,'Saltar'],['es','ru','Пропустить'],['invalid',null,'Skip']]){
 const skip={};
 const ctx={window:{},sp:{querySelector:k=>k==='.lm-skip'?skip:{}},localStorage:{getItem:k=>k==='leonida_lang'?stored:null},disk:{lang:profile},_savedLang:stored};
 vm.runInNewContext('(function(){'+early+'})();'+init,ctx);
 assert.equal(skip.textContent,label+' ›');
}
console.log('PASS: language order, splash in four languages, profile override and English fallback');
