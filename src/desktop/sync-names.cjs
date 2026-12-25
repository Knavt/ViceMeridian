// Developer-only input files, not needed by the app. See docs/localization.md.
const fs=require('node:fs'),path=require('node:path');
const dir=process.argv[2];
if(!dir)throw Error('Provide input directory');
const read=f=>JSON.parse(fs.readFileSync(path.resolve(dir,f),'utf8'));
const source=read('f08124aacf6ef06dd80ea9f821b279fe6a6b4430.json');
const update=read('1689bcaebdf485b3bd10668ea2c3eb0444f252e1.json');
const originals=new Map([...update,...source].map(p=>['og6_'+p.id,p]));
const base=require('../../data/pois.json'),extra=require('../../data/open-map.json');
const revision=require('../../data/revision2.json'),dict=require('../../data/i18n_en.json');
const weapons=require('./tracker/weapons.json'),items=[...base.items,...extra.items,...revision.items,...require('../../updates/catalog-v2.json').add];
const groups=new Map(items.map(p=>[p.id,p]));
function index(){
 const selected=new Map();
 for(const lang of ['en-US','ru-RU','zh-CN','es-ES']){
   for(const s of fs.readFileSync(path.join(dir,lang+'.tsv'),'utf8').split(/\r?\n/)){
     if(!s.includes('\tui\t'))continue;
     const [id,,,,label,kind,value]=s.split('\t');
     if(lang==='en-US'&&kind==='ui'&&value&&value.length<=95&&!/[~\[\]<>]/.test(value))selected.set(id,[id,label]);
     selected.get(id)?.push(value);
   }
 }
 return [...selected.values()].filter(r=>r.length===6&&r.slice(2).every(t=>t&&!/[~\[\]<>]/.test(t)));
}
const rows=index();
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/&/g,'and').replace(/[^\p{L}\d]/gu,'');
const english=p=>originals.get(p.id)?.name||dict[p.n]||p.n;
const tx=new Map(),kits=new Map(),wep=new Map();
for(const row of rows){
 const key=norm(row[2]);
 if(!tx.has(key))tx.set(key,[]);
 tx.get(key).push(row);
 if(row[1].startsWith('WEAPONKIT_'))kits.set(row[0].split('/').pop(),row);
 const num=row[1].match(/^PROG_WEAPONS_UNIQUE_(\d+)$/);
 if(num)wep.set(+num[1],row);
}
const hasCard=r=>/^PROG_COLLECT_.*CARD/.test(r[1])&&!r[1].includes('STAT');
const hasWeapon=r=>/^(?:PROG_WEAPONS_|WEAPONKIT_|WEAPONSPEC_)/.test(r[1]);
const hasVehicle=r=>/^PROG_VEHICLES_/.test(r[1]);
const match=(n,prefer)=>{
 if(!n||norm(n).length<2)return;
 let choices=(tx.get(norm(n))||[]).filter(r=>!/[?!]$/.test(r[2])||r[2]===n);
 if(prefer&&choices.some(prefer))choices=choices.filter(prefer);
 const exact=choices.filter(r=>r[2]===n);
 if(exact.length)choices=exact;
 const common=choices.filter(r=>r[0].startsWith('core/0898/'));
 if(common.length)choices=common;
 if(new Set(choices.map(r=>r.slice(2).join('|'))).size===1)return choices[0];
 // A labelled inventory entry takes precedence over dialogue and generic UI.
 const named=choices.filter(r=>/^(?:PROG_CONTACTS_|LOCATION_|DISCOVERABLE_NAME_|REGION_|PLYRM_TAB_CHAR_|PROG_VEHICLES_|PROG_WEAPONS_|WEAPONSPEC_|WEAPONKIT_)/.test(r[1]));
 if(named.length&&new Set(named.map(r=>r.slice(2).join('|'))).size===1)return named[0];
};
const locales=[0,1,2,3],ids={},pool=[],memo=new Map(),byCategory={};
const repeated=s=>locales.map(()=>s);
const game=r=>r.slice(2);
const join=(parts,sep=' · ')=>locales.map(i=>parts.filter(Boolean).map(t=>t[i]).filter(Boolean).join(sep));
const contactNames=['Jason Duval','Lucia Caminos','Bret Vogel','Pete Wozniak','Moses Watkins','Tyrone Russo','Kenton Rees','Dunk Porter','Randy Kozlov','Donnie Carter','Yasmani Cabrera','Brian Heder','Pilot Pete','Jason','Lucia','Raul','Tyrone','Donnie','Bret','Brian','Kenton','Shirley','EJ','Pete','Randy','Wyman','Roxy','Bae-Luxe','Francisco','Monty','Luis','Moses','Gil','Dunk','Yasmani','Kordell','Boobie','DWNPLY','Cal','Vicky','Stefanie','Billy','Lyle','Martha','Phil','Dwayne','Kai','Dre’Quan','Real Dimez','DreQuan Priest','Lori','Freddie','Vic','DreQuan','Rudi','Santiago','Zoe','Candy Suxxx','Bobby','Liz','Mike','Kirk','Valentina','Kyle','Dr. Merle','Samantha','José Bermúdez','Elena','Nate','Angela','Tiana','Nina','Tony'];
const contacts=[...new Set(contactNames.map(n=>match(n)||((tx.get(norm(n))||[]).find(r=>r[2]===n&&/[А-ЯЁ]/.test(r[3])&&r[3].length<40))).filter(r=>r&&r[2]!=='DRE'))];
// The original map combines Mexican Spanish and US English. es-MX is
// used solely for joining the source. User-facing Spanish stays es-ES.
const mx=new Map();
for(const line of fs.readFileSync(path.join(dir,'es-MX.tsv'),'utf8').split(/\r?\n/)){
 if(line.includes('\tui\t')){
   const [id,,,,,,text]=line.split('\t');
   mx.set(id,text);
 }
}
const core=new Map(),vehicles=new Map();
for(const row of rows){
 if(row[0].startsWith('core/')){
   const key=row[0].slice(-8);
   if(!core.has(key)||row[0].startsWith('core/0898/'))core.set(key,row);
 }
 if(!/^PROG_VEHICLES_UNIQUE_\w+_\d+$/.test(row[1]))continue;
 for(const label of [row[2],row[5],mx.get(row[0])]){
   if(!label)continue;
   const key=norm(label);
   if(!vehicles.has(key))vehicles.set(key,new Set());
   vehicles.get(key).add(row);
 }
}
function uniqueVehicle(p){
 const raw=english(p).replace(/\s+\(.+$/,'');
 for(const name of [p.n,raw,p.n.split(' ').slice(1).join(' '),raw.split(' ').slice(1).join(' ')]){
   const rows=vehicles.get(norm(name));
   if(rows?.size===1)return [...rows][0];
 }
}
const conflicts=[];
function recordName(p,raw){
 const key=p.id.match(/^v_0x([0-9a-f]{8})_/)?.[1];
 if(!key)return;
 const r=core.get(key);
 if(!r)return;
 if(![...game(r),mx.get(r[0])].some(t=>t&&(norm(t)===norm(p.n)||norm(t)===norm(raw)))){
   conflicts.push(p.id);
 }
 return r;
}
const manualWeapons={
 miss_prol_lucia_pistol:[2],miss_cap2_roxy_smg:[54],miss_cap2_baeluxe_smg:[55],miss_cap2_baeluxe_bat:[119],
 'og6_weapon-spawn-066':[22,21],'og6_unique-weapon-041':[102],
 uw_sec_bunker_bigpine:[93,24],uw_sec_pistol_ej:[14],
 // PROG_WEAPONS_UNIQUE_*_DESC distinguishes the yacht armory from
 // the emergency weapon, and specifies the two different diving sites.
 miss_cap4_raul_yacht_1:[91],miss_cap4_raul_yacht_2:[90],
 uw_sec_knife_hardin:[125],uw_sec_smg_yacht_wreck:[47],
 'og6_weapon-spawn-002':[3],'og6_weapon-spawn-033':[118],
 'og6_weapon-spawn-047':[106]
};
const links=new Map(Object.entries(revision.links).map(([id,target])=>[target,groups.get(id)]));
function arm(p){
 if(weapons[p.id])return weapons[p.id].map(h=>{if(!kits.has(h))throw Error('Missing kit '+h);return kits.get(h)});
 if(manualWeapons[p.id])return manualWeapons[p.id].map(id=>wep.get(id));
 if(p.c==='perdibles'&&links.get(p.id)?.c==='og6_unique')return arm(links.get(p.id));
 if(p.c==='og6_unique'){
   const label=english(p).replace(/\s+\(.+$/,'');
   const found=[...wep.values()].find(r=>norm(r[2])===norm(label))||match(label,hasWeapon);
   if(found&&hasWeapon(found))return [found];
 }
}
// Known catalogue spellings of the same named cards. Do not select a
// different card merely because the name or its coordinates are nearby.
const cardCorrections={
 'Amie':'Aimie','The Fornicator':'Fornicator','Lupin de Juarez':'Lupin Juarez','Right Wing vs Left Wing':'Right vs. Left',
 'Benjamin Guintana':'Benjamin Quintana','Back R. Heffer':'Beck R. Heffer','BAM Shovel':'Shovel',
 'Emma Groydon':'Emma Croydon','Ratster':'The Ratster','The Diddler':'Diddler','Antoine Bell':'Antoine Bello',
 'Si Woo Chod':'Si-Woo Choo','Atonga Alaatatoa':'Atonga Alaalatoa','Red White Boom':'Red White & Boom',
 'Jacob Snowman':'Jacob Schneeman','Captain Krueks':'Captain Kreuks','Legends of Ratface':'The Legends of Ratface',
 'Nine1Nine':'NINE1NINE Dancers','Delights':'Delights Dancers','Jack of Hearts':'Jack of Hearts Dancers'
};
function card(p){
 let raw=english(p).trim(),group='';
 if(raw.includes(' · ')){
   const [person,team]=raw.split(' · ');group=team.replace(/ card$/i,'');raw=person;
 }
 if(raw.includes(' card: '))[group,raw]=raw.split(' card: ');
 const variant=raw.match(/ \(([^()]+)\)$/)?.[1];
 raw=raw.replace(/ \([^()]+\)$/,'');
 if(/ card$/i.test(raw)){group=raw.slice(0,-5);raw=''}
 const list=[],parts=[];
 const variantWords={
   Signed:['Signed','С автографом','签名版','Firmada'],Rookie:['Rookie','Новичок','新秀','Debutante'],
   'Hotshot Rookie':['Hotshot Rookie','Звёздный новичок','明星新秀','Debutante estrella'],
   Underdog:['Underdog','Аутсайдер','冷门','Revelación']
 };
 const add=(name,cardName)=>{
   if(!cardName&&variantWords[name]){parts.push(variantWords[name]);return}
   if(!name)return;
   const key=cardCorrections[name]||name;
   const r=cardName?(match(key,hasCard)||(tx.get(norm(key))||[]).find(hasCard)):
     uiRow(key,({Gold:'Золото',Silver:'Серебро',Standard:'Стандартный',Bronze:'Бронза'})[key]);
   if(r&&(!cardName||hasCard(r))){list.push(r);parts.push(game(r))}
   else {const actor=contacts.find(r=>r[2]===name);if(actor){parts.push(game(actor));list.push(actor)}else parts.push(repeated(name))}
 };
 add(group,true);
 const person=cardCorrections[raw]||raw;
 const printed=variant&&(tx.get(norm(person+' '+variant))||[]).filter(r=>r[0].startsWith('story/0615/'));
 const edition=printed&&(printed.find(r=>r[2].endsWith(')'))||printed[0]);
 if(edition){
   list.push(edition);parts.push(game(edition));
   return {list,forms:join(parts),level:'edition'};
 }
 add(raw,true);add(variant,false);
 return {list,forms:join(parts),level:raw&&list.some(r=>hasCard(r)&&norm(r[2])===norm(cardCorrections[raw]||raw))?'card':'partial'};
}
const pickupAliases={
 'Jerry Can':'Gas Can','Ratchet Wrench':'Wrench',
 'Sticky Bombs':'Sticky Bomb','Frag Grenades':'Frag Grenade','Molotov Cocktails':'Molotov','Molotov Cocktail':'Molotov',"Molotov's":'Molotov',
 'Sniper SM69 - Early game':'Shrewsbury SM-69','Hobo Shotgun':'Shrewsbury Hobo','Gun Nut House: SMS-01':'Gun Nut SMS-01',
 'SM-69 Sniper Rifle':'Shrewsbury SM-69','Laird 350 Sniper Rifle':'Fortune & Son Laird 350','Comshot 12':'Goodwin Comshot 12',
 'Kozlov KZ-59 Assault Rifle':'Kozlov KZ-59','Shrewsbury SM69 Sniper Rifle':'Shrewsbury SM-69','LMG 6':'Goodwin LMG 6',
 'Shovels':'Shovel','Shrewsbury SM-69 Longarm':'Shrewsbury SM-69','Hauners H-AT Rocket Launchers':'Hauners H-AT',
 'ES9 (Quarter Mile)':'Quarter Mile ES9','FF-SR Sniper Rifle':'Fairview FF-SR','Gorse Shotgun':'Fortune & Son Gorse 425',
 'W-22 Small Hunting Rifle':'Wortham W-22','Hauners H-AT Rocket Launcher':'Hauners H-AT',
 'Duke Arms Mustang .357':'Duke Mustang .357','Gorse 425':'Fortune & Son Gorse 425','Twin Laird 350 Sniper Rifle':"Twin's Laird 350",
 'Rocket Launcher H-AT':'Hauners H-AT','Laird 350 Longarm Rifle':'Fortune & Son Laird 350','Fairview FF-SR Sniper Rifle':'Fairview FF-SR',
 'Scraper VF5C':'Scrapper VF5C','ADB M350 Longarm':'AdB M350'
};
const districts=fs.readFileSync('districts.txt','utf8').trim().split(/\r?\n/).map(x=>x.split('|')).map(x=>['core/0898/'+x[5],'REGION',x[0],x[1],x[2],x[4]]);
const streets=fs.readFileSync('streets.txt','utf8').trim().split(/\r?\n/).map(x=>x.split('|')).map(x=>['core/0898/'+x[4],'STREET',...x.slice(0,4)]);
const geo=new Map([...streets,...districts].map(x=>[norm(x[2]),x]));
const esc=s=>s.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&');
function tokenMap(list){
 const entries=new Map(list.filter(r=>r[2].length>2||r[2]==='EJ').map(r=>[r[2].toLowerCase(),r]));
 if(entries.has('raul'))entries.set('raúl',entries.get('raul'));
 if(entries.has('lucia'))entries.set('lucía',entries.get('lucia'));
 const pattern=new RegExp(String.raw`(?<![\p{L}\d])(?:`+[...entries.keys()].sort((a,b)=>b.length-a.length).map(esc).join('|')+String.raw`)(?![\p{L}\d])`,'giu');
 return (text,i,record)=>text.replace(pattern,key=>{
   const row=entries.get(key.toLowerCase());
   if(contacts.includes(row)&&key[0]===key[0].toLowerCase())return key;
   if(record)record.add(row);
   return row[2+i];
 });
}
const substitute=tokenMap([...contacts,...streets,...districts]);
const localActor=tokenMap(contacts);
const npcVariants=new Map(contacts.filter(r=>r[2].includes(' ')&&/^(?:PLYRM_TAB_CHAR|PROG_CONTACTS)/.test(r[1])).map(r=>[r[2].split(' ')[0],r]));
const traffic=rows.filter(r=>hasVehicle(r)&&!/STAT|CLASS|DESC|_TYPE|BONUS/.test(r[1]));
const vehicleKeys=new Map();
const vehicleKey=s=>norm(s.replace(/['’](\d\d)\b/g,''));
for(const r of traffic){
 const k=vehicleKey(r[2]);
 if(!vehicleKeys.has(k))vehicleKeys.set(k,[]);
 vehicleKeys.get(k).push(r);
}
function vehicle(label){
 const plain=label.replace(/\s*\(.*$/,'');
 const exact=match(plain,hasVehicle);
 if(exact&&hasVehicle(exact))return exact;
 const list=vehicleKeys.get(vehicleKey(plain))||[],year=plain.match(/['’](\d\d)\b/)?.[1];
 // Avoid adding a model year to a point that never specified one.
 return year?list.find(r=>r[2].includes("'"+year)):null;
}
function pickup(label){
 const names=(pickupAliases[label]||label.replace(/ \(.+/,'')).split(/, | and | (?<!Fortune )& (?!Son )/);
 const direct=match(pickupAliases[label]||label.replace(/ \(.+/,''),hasWeapon);
 if(direct)return [direct];
 const parts=names.map(n=>match(pickupAliases[n]||n,hasWeapon));
 if(parts.every(Boolean))return parts;
}
// Generic marker types describe map points, not necessarily named inventory
// entries. Use a game noun where one exists. Unlabelled editorial suffixes
// are retained; they can identify separate pickups at the same address.
const uiRow=(name,desired)=>{
 const options=(tx.get(norm(name))||[]).filter(r=>r[2]===name);
 return options.find(r=>desired&&r[3]===desired)||match(name)||options.find(r=>/[а-яё]/i.test(r[3])&&!/[.!?]$/.test(r[3]));
};
const types=[
 [/^(?:ATM(?: ATM| Teller)?|Automatic Teller Machine)(?: \(ATM\))?(?: \((.+)\))?$/i,'ATM'],
 [/^Arcade Room \((\d+) (?:machines|máquinas)\)$/i,'Arcade Machine'],
 [/^Lootable Chest\/Crate$/i,['Lootable chest','Ящик с добычей','战利品箱','Caja con botín']],
 [/^Cofres Robables \(x(\d+)\)$/i,['Lootable chests','Ящики с добычей','战利品箱','Cajas con botín']],
 [/^Reinforced Safe \/ With Keypad$/i,['Safe with keypad','Сейф с кодовым замком','密码保险箱','Caja fuerte con teclado'],'Safe'],
 [/^Yellow (?:Loot Box|box)(.*)$/i,['Yellow loot box','Жёлтый ящик с добычей','黄色战利品箱','Caja amarilla con botín']],
 [/^Black Loot Box(.*)$/i,['Black loot box','Чёрный ящик с добычей','黑色战利品箱','Caja negra con botín']],
 [/^SCOOP (?:Containers?|Box|Crate)(.*)$/i,['SCOOP container','Контейнер SCOOP','SCOOP 货箱','Contenedor SCOOP']],
 [/^Meteorite(?: Fragments?)?(.*)$/i,'Meteorite'],
 [/^Cocaine Flamingos?(.*)$/i,['Cocaine flamingo','Кокаиновый фламинго','可卡因火烈鸟','Flamenco de cocaína'],'Cocaine Flamingos'],
 [/^Gold Doubloons?(.*)$/i,'Gold Doubloon'],
 [/^Scuba Gear(.*)$/i,'Scuba Gear'],
 [/^Luxury Watch(?:: )?(.*)$/i,['Luxury watch','Эксклюзивные часы','豪华手表','Reloj de lujo']],
 [/^Ahol Street Art(?:: )?(.*)$/i,'Ahol Street Art'],
 [/^Under the Bridge: (.+)$/i,'Under the Bridge'],
 [/^Stunt Jump: (.+)$/i,'Stunt Jump'],
 [/^(.+) Knife Flight$/i,'Knife Flight'],
 [/^Knife Flight: (.+)$/i,'Knife Flight'],
 [/^(?:BASE Jump|Basejump): (.+)$/i,['BASE jump','Бейсджамп','定点跳伞','Salto BASE']],
 [/^Book: (.+)$/i,['Book','Книга','书籍','Libro']],
 [/^Tattoo Magazine(?:: )?(.*)$/i,['Tattoo magazine','Журнал татуировок','纹身杂志','Revista de tatuajes'],'Magazine'],
 [/^Styling Magazine(?:: )?(.*)$/i,['Styling magazine','Журнал стиля','造型杂志','Revista de estilo'],'Magazine'],
 [/^Collectible Card(?: \((.+)\))?$/i,'Collectible Card'],
 [/^Card basketball$/i,['Basketball card','Баскетбольная карточка','篮球卡','Carta de baloncesto'],'Collectible Card'],
 [/^Football card$/i,['Football card','Карточка по американскому футболу','橄榄球卡','Carta de fútbol americano'],'Collectible Card'],
 [/^card & cash in yellow container$/i,['Card and cash in a yellow container','Карточка и деньги в жёлтом контейнере','黄色货箱内的卡片与现金','Carta y efectivo en un contenedor amarillo'],'Collectible Card'],
 [/^Target Deck (\d+)(?:\: (.+))?$/i,['Target deck','Колода целей','目标牌组','Baraja de objetivos']],
 [/^Cash Box(.*)$/i,['Cash box','Ящик с деньгами','现金箱','Caja de dinero']],
 [/^Mailbox(.*)$/i,['Mailbox','Почтовый ящик','邮箱','Buzón']],
 [/^Cocaine( \(.+\))?$/i,'Cocaine'],
 [/^Weed( \(.+\))?$/i,'Weed'],
 [/^Lockbox( \(.+\))?$/i,'Lockbox']
];
function generic(p,raw,known){
 for(const [re,type,also] of types){
   const parts=raw.match(re);if(!parts)continue;
   const prefix=typeof type==='string'?uiRow(type):null;
   if(!prefix&&!Array.isArray(type))continue;
   if(prefix)known.add(prefix);
   let noun=also&&uiRow(also);
   if(noun)known.add(noun);
   const blocks=[prefix?game(prefix):type];
   for(const part of parts.slice(1).filter(Boolean)){
     const sub=part.replace(/^[:\s-]+/,'').replace(/^\((.+)\)$/,'$1');
     if(!sub)continue;
     const r=lookupName(sub)||uiRow(sub);
     if(r){known.add(r);blocks.push(game(r));continue}
     const ru=p.n.match(/ \(([^)]+)\)$/)?.[1];
     const head=sub.split(' (')[0];
     if(head!==sub&&ru){
       const base=lookupName(head)||uiRow(head);
       if(base)known.add(base);
       blocks.push(base?game(base):locales.map(i=>substitute(head,i,known)));
       const qualifier=sub.slice(head.length+2,-1);
       blocks.push(locales.map(i=>substitute(i===1?ru:qualifier,i,known)));
       continue;
     }
     const detail=locales.map(i=>substitute(i===1&&ru&&part.includes('(')?ru:sub,i,known));
     blocks.push(detail);
   }
   return join(blocks);
 }
}

const keepNumbers=new Set(['saltos','vuelo','saltos_base','pesca_caza','og6_hoop','og6_meteorite','og6_bridge','og6_knife','og6_stunt','og6_mural','og6_bookswap','og6_basejump','og6_bottle']);

const lookupName=(s)=>geo.get(norm(s))||match(s);
const general=[
 [/^Hoop (\d+) - (.+)$/,['Hoop','Кольцо','篮筐','Aro']],
 [/^Book Swap (\d+)$/i,['Book swap','Книгообмен','图书交换','Intercambio de libros']],
 [/^Message in a Bottle (\d+)$/i,['Message in a bottle','Послание в бутылке','漂流瓶','Mensaje en una botella']],
 [/^(?:Stunt Jump|Salto Acrobático) #?(\d+)$/i,['Stunt jump','Каскадёрский прыжок','特技跳跃','Salto acrobático']],
 [/^(?:Flight Challenge|Desafío de Vuelo) #?(\d+)$/i,['Flight challenge','Лётное испытание','飞行挑战','Desafío de vuelo']],
 [/^(?:Base Jump|Salto Base) #?(\d+) \((\d+ m)\)$/i,['BASE jump','Бейсджамп','定点跳伞','Salto BASE']],
 [/^(?:Fishing Spot|Punto de Pesca) #?(\d+)$/i,['Fishing spot','Место для рыбалки','钓鱼点','Punto de pesca']],
 [/^(?:ATM Tow|Towable ATM|ATM to Tow)(?: - (.+))?$/i,['Towable ATM','Буксируемый банкомат','可拖曳的自动取款机','Cajero remolcable']],
 [/^(?:Safe|Locked Safe) - (.+)$/i,['Safe','Сейф','保险箱','Caja fuerte']],
 [/^Hotspot - (.+)$/i,['Fishing','Рыбалка','钓鱼','Pesca']],
 [/^(.+) Knife Flight$/i,['Knife flight','Полёт на ребре','侧飞','Vuelo a cuchillo']],
 [/^(.+) Stunt Jump$/i,['Stunt jump','Каскадёрский прыжок','特技跳跃','Salto acrobático']],
 [/^(.+) Under (?:the )?Bridge$/i,['Under the bridge','Пролёт под мостом','桥下穿行','Vuelo bajo el puente']]
];
// Descriptive markers without an inventory ID. Keep the model and make
// the circumstances clear. The source wording remains a search alias.
const contextual={
 miss_cap1_phoenix_impound:['Imponte Phoenix (1977) · Impound','Imponte Phoenix (1977) · Штрафстоянка','Imponte Phoenix (1977) · 扣车场','Imponte Phoenix (1977) · Depósito'],
 miss_cap1_keys_side:['Leonida Keys · Shirley / Brian','Леонида-Кис · Поручения Ширли и Брайана','雷奥奈达礁岛群 · 雪莉与布莱恩的委托','Cayos de Leónida · Encargos de Shirley y Brian'],
 miss_cap2_dwnply_car:["DWNPLY’s Benefactor Schutzen",'Benefactor Schutzen Даунплея','D调的 Benefactor Schutzen','Benefactor Schutzen de DWNPLY'],
 miss_cap2_sfb1000:['Iridescent Nagasaki SFB 1000 · Cash City','Переливающийся Nagasaki SFB 1000 · Cash City','炫彩 Nagasaki SFB 1000 · Cash City','Nagasaki SFB 1000 iridiscente · Cash City'],
 miss_cap3_pete_plane:["Pilot Pete’s plane and deliveries",'Самолёт и доставки Пилота Пита','老飞手皮特的飞机与送货任务','Avión y entregas de Pete el piloto'],
 miss_cap4_kordell_cars:['Kordell and Francisco · Gang cars','Машины банды Корделла и Франсиско','科德尔和弗朗西斯科的帮派车辆','Coches de la banda de Kordell y Francisco'],
 miss_cap4_tempesta_raul:["Raul’s Pegassi Tempesta · Export",'Pegassi Tempesta Рауля · Экспорт','拉乌尔的 Pegassi Tempesta · 出口','Pegassi Tempesta de Raúl · Exportación'],
 miss_cap5_end_warning:['Weapon storage limit','Ограничение на хранение оружия','武器存储上限','Límite de armas guardadas']
};
const hints={
 miss_cap3_pete_rifle:['Check Pete’s hangar in Waning Sands during his Chapter 3 deliveries, before he retires.','Заберите оружие в Уэйнинг-Сэндс в главе 3, пока Пит ещё выполняет авиадоставки.','在第3章为皮特送货时，前往晚宁沙地的机库。请在皮特退休前取走武器。','Visita el hangar de Pete en Waning Sands durante sus entregas del capítulo 3, antes de que se jubile.']
};
const russianNotes={
 'og6_unique-weapon-073':'Награда за задание «Помочь Кирку найти мистера Мангрового». Отправляйтесь к озеру Коттонмаут ночью.',
 'og6_unique-weapon-084':'После задания Билли «Газуй, бей, хватай» ищите оружие рядом с телом гонщика И-Джея у железнодорожных путей в каньоне Манифест.',
 'og6_unique-weapon-098':'В главе 4 во время задания «Закат» перед побегом с плавучего дома загляните в оружейный шкаф Рауля. Рядом лежит 556 Рауля для ограблений.',
 'og6_unique-weapon-099':'В главе 4 во время задания «Закат» перед побегом с плавучего дома загляните в оружейный шкаф Рауля. Рядом лежит 556 Рауля для ближнего боя.',
 'og6_clothing-pickups-014':'После побочного задания Кэла «Бей в колокол!» вернитесь сюда за двумя футболками и кепкой.',
 'og6_easter-egg-030':'Лодка, которую Майкл теряет в задании «Отец и сын» в GTA V.',
 'og6_easter-egg-268':'Вернитесь в туалет клуба NINE1NINE после истории с доктором Мерлем. Он снова будет там, но не вспомнит, как его смыло.',
 'og6_vehicle-spawn-087':'Ищите выше по течению на болоте после задания Донни по возврату брикетов кокаина.'
};
const notes={
 'og6_unique-weapon-074':['On the table near the safe during Pete’s mission “The Last Mile”.','Во время задания «Последняя миля» загляните в ангар Пита Возняка. Оружие лежит на столе у сейфа.','在皮特的任务“最后一英里”中，位于保险箱旁边的桌上。','Sobre la mesa junto a la caja fuerte en la misión de Pete «La última milla».']
};
const possessives={'Пит':'Пита','Брайан':'Брайана','Лусия':'Лусии','Рауль':'Рауля','Фредди':'Фредди','Уайман':'Уаймана','Ширли':'Ширли','Брет':'Брета','Леонида':'Леониды','Данк':'Данка','Нейт':'Нейта'};
function readHintForms(raw){
 return raw.map((s,i)=>i===1?s.replace(/([А-ЯЁ][а-яё]+)['’]s\b/g,(a,w)=>possessives[w]||w):s);
}
// Generic loot descriptions identify a type, not a particular weapon kit.
// Do not promote proximity to a model match or a tracker binding.
const looseItems={
 '003':['Shotgun','传说霰弹枪','Escopeta legendaria'],
 '004':['Weapons','枪迷之家','Casa del fanático de las armas'],
 '015':['Shotgun','泵动式霰弹枪','Escopeta de corredera'],
 '019':['Baseball Bat','洛圣都 Corkers 棒球棒','Bate de béisbol de Los Santos Corkers'],
 '025':['Revolver','黄金左轮手枪','Revólver de oro'],
 '029':['','榴弹发射器','Lanzagranadas'],
 '034':['Assault Rifle','556 Shortcut','556 Shortcut'],
 '038':['Pistol','.50 口径手枪','Pistola del calibre .50'],
 '068':['','信号枪','Pistola de bengalas'],
 '082':['','信号枪','Pistola de bengalas'],
 '089':['Weapons','两辆停放车辆里的武器','Armas en dos coches aparcados'],
 '094':['Armor','榴弹发射器与防弹衣','Lanzagranadas y chaleco antibalas'],
 '098':['Weapons','藏有武器的房屋','Casa con alijo de armas'],
 '123':['Focus','两个箱子（专注力）','Dos cajas (concentración)'],
 '126':['Small Game Rifle','小口径步枪（屋顶）','Rifle de caza menor (azotea)','Малокалиберная винтовка (на крыше)'],
 '135':['Baseball Bat','Smasher 棒球棒','Bate de béisbol Smasher'],
 '157':['Shovel','截短的铲子','Pala recortada'],
 '169':['Assault Rifle','556 突击步枪（Rodgers Ranch，8 号射击位）','Fusil de asalto 556 (Rodgers Ranch, puesto 8)'],
 '173':['Baseball Bat','Smasher 铝制球棒','Bate de aluminio Smasher'],
 '178':['Revolver','Scorpio 左轮手枪（广告牌）','Revólver Scorpio (valla publicitaria)'],
 '223':['','Whee 飞盘','Disco Whee','Диск Whee'],
 '246':['Weapons','武器藏匿点（军械库）','Alijo de armas (armería)'],
 '255':['Football','橄榄球和迷你橄榄球','Balón de fútbol americano y minibalón','Мяч для американского футбола и мини-мяч']
};
const looseKeys={
 rococo_rich:['Rococo Rich'],fleeca_oceanbeach:['Fleeca','Ocean Beach',['Back room','Подсобка','后室','Trastienda']],
 richardson_jewelry:[['Richardson Jewelry','Ювелирный магазин «Ричардсон»','理查森珠宝店','Joyería Richardson']],
 icegem:['ICEGEM','East Royale'],covgari:['Covgari'],roval:['Roval Jewelry'],blanc_giroux:['Blanc & Giroux'],
 kowalski:['Kowalski','Evergreen Mall'],skala:['Skala','Evergreen Mall'],donovan:['Donovan Banks & Co.'],
 casa_empeno:[['Pawn shop','Ломбард','当铺','Casa de empeños'],'Ocean Beach'],
 shady_grove_mall:['Shady Grove Mall'],
 legendary_jewelry:[['Jewelry store · two safes in the back','Ювелирный магазин · два сейфа в подсобке','珠宝店 · 后室的两个保险箱','Joyería · dos cajas fuertes en la trastienda']],
 brian_lockup_hamlet:[['Brian’s warehouse','Склад Брайана','布莱恩的仓库','Almacén de Brian'],'Hamlet'],
 brian_lockup_isla_tropical:[['Brian’s warehouse','Склад Брайана','布莱恩的仓库','Almacén de Brian'],'Club Isla Tropical'],
 savannah_waxman:[['Savannah’s hideout','Убежище Саванны','萨凡娜的藏身处','Escondite de Savannah'],'Waxman Island'],
 vcpd_parking:[['Police garage','Полицейская стоянка','警局停车场','Aparcamiento policial'],'Infernus'],
 vanessa_lockup:[['Vanessa’s gift','Подарок Ванессы','凡妮莎的礼物','Regalo de Vanessa'],'La Perle'],
 '1010_storage':[['Reward warehouse 1010','Склад с наградой 1010','1010 奖励仓库','Almacén de la recompensa de 1010']],
 franks_waffles:["Frank's Waffles",'Vice City'],
 nancy_garage:[['Nancy Buchanan’s garage','Гараж Нэнси Бьюкенен','南希·布坎南的车库','Garaje de Nancy Buchanan'],'Moreau'],
 burg_sub:['Burg Industries',['Underwater station','Подводная станция','水下站','Estación submarina']],
 burg_pelican:['Burg Industries','Pelican Valley'],
 kingfishers_dock:[['Dock safe · Rhett’s note','Сейф на причале · записка Ретта','码头保险箱 · 雷特的便条','Caja fuerte del muelle · nota de Rhett']],
 belpoint_dock:[['Boat and dock','Лодка и причал','船与码头','Barco y muelle'],'Belpoint']
};
function safeName(p,save){
 const key=p.id.substring(5,p.id.lastIndexOf('_'));
 const code=p.n.match(/^Claves? ([\d#-]+(?: · [\d#-]+)*)/)?.[1];
 if(!code||!looseKeys[key])throw Error(p.id);
 const text=looseKeys[key].map(s=>{
   if(Array.isArray(s))return s;
   const r=geo.get(norm(s))||uiRow(s);
   return r?game(save(r)):repeated(s);
 });
 return join([repeated(code),...text]);
}
const issues=new Map(rows.filter(r=>/ - Issue \d+$/.test(r[2])).map(r=>[norm(r[2].split(' - Issue ')[0]),r]));
function issueName(label){
 const m=label.match(/^(.+?)(?: (\d)| #(\d+)| Number (\d+))?$/);
 const row=issues.get(norm(m[1]));
 if(!row)return;
 const explicit=m[3]||m[4];
 if(explicit&&!row[2].endsWith(' '+explicit))return;
 return [row,m[2]];
}
function render(p){
 const raw=english(p),known=new Set(),extraTerms=new Set();
 const save=r=>{if(r)known.add(r);return r};
 const emit=(forms,level)=>{
   const npc=new Set();
   localActor(raw,1,npc);
   if(p.d||p.h)localActor((p.d||'')+' '+(p.h||''),1,npc);
   if(/^The Last Mile(?:$|:)/.test(raw)||p.id==='miss_cap3_pete_rifle'||p.id==='og6_unique-weapon-074'){
     npc.add(contacts.find(r=>r[2]==='Pete Wozniak'));
     npc.add(contacts.find(r=>r[2]==='Pilot Pete'));
     const series=match('The Last Mile');
     if(series)for(const text of game(series))extraTerms.add(text);
     // No one-to-one pin links exist for the four deliveries. Their full
     // names find the series without inventing a location for each episode.
     if(raw==='The Last Mile')for(const title of storyExtra){
       if(title[2].startsWith('The Last Mile: ')&&!title[2].endsWith('Passing the Torch'))for(const text of game(title))extraTerms.add(text);
     }
   }
   for(const r of npc){
     const full=npcVariants.get(r[2]==='Pilot Pete'?'Pete':r[2])||r;
     for(const f of [...game(r),...game(full)])extraTerms.add(f);
   }
   for(const r of known)for(const text of game(r))if(text&&text.length>2&&!forms.some(v=>v.includes(text)))extraTerms.add(text);
   if(raw!==p.n&&!forms.includes(raw))extraTerms.add(raw);
   const idList=[...known].map(r=>r[0]);
   const values=[...readHintForms(forms),[...extraTerms],idList,level];
   const k=JSON.stringify(values);
   if(!memo.has(k)){memo.set(k,pool.length);pool.push(values)}
   ids[p.id]=memo.get(k);
   (byCategory[p.c]??={})[level]=1+(byCategory[p.c][level]||0);
 };
 if(p.id.startsWith('code_'))return emit(safeName(p,save),known.size?'parts':'template');
 if(p.c==='og6_magazine'){
   const issue=issueName(raw);
   if(issue){
     const [row,copy]=issue;
     const label=game(save(row));
     return emit(copy?join([label,repeated('#'+copy)]):label,copy?'parts':'name');
   }
 }
 const loose=p.id.startsWith('og6_weapon-spawn-')&&looseItems[p.id.slice(-3)];
 if(loose&&p.c==='og6_pickup'){
   const [base,zh,es,ru]=loose;
   if(base)save(uiRow(base,({Pistol:'Пистолет',Focus:'Концентрация',Football:'Футбольный мяч'})[base]));
   return emit([raw,ru||p.n,zh,es],'family');
 }
 const hashed=recordName(p,raw);
 if(hashed)return emit(game(save(hashed)),p.c==='misiones'?'mission':'id');
 if(['veh_raros','og6_special','og6_request','og6_spawn'].includes(p.c)){
   const r=uniqueVehicle(p);
   if(r&&(p.c==='veh_raros'||!raw.includes(' (')))return emit(game(save(r)),'vehicle');
 }
 if(contextual[p.id])return emit(contextual[p.id],'template');
 const kit=arm(p);
 if(kit?.length)return emit(join(kit.map(x=>game(save(x))),' + '),weapons[p.id]?'kit':'weapon');
 if(p.c==='og6_card'){
    const c=card(p);c.list.forEach(save);
    if(c.list.length&&!raw.startsWith('Collectible Card ('))return emit(c.forms,c.level);
 }
 if(p.c==='misiones'){
    const label=raw==='Give it Mamba!'?p.n:raw;
    const r=match(label)||matchesMission(label);
    if(r)return emit(game(save(r)),'mission');
 }
 const generics=generic(p,raw,known);
 if(generics)return emit(generics,known.size?'parts':'template');
 const exact=lookupName(raw);
 if(exact&&raw.length>2&&!/^\d+$/.test(raw)&&!keepNumbers.has(p.c)&&norm(raw)===norm(exact[2])&&
   !/^[?!]/.test(exact[2])&&!/[.!?]$/.test(exact[2])&&(!['og6_event','og6_special','lugares'].includes(p.c)||exact[1]||exact[2]===raw))
   return emit(game(save(exact)),'name');
 if(p.c==='og6_pickup'){
    const set=pickup(raw);
    if(set?.length){
      const parts=set.map(x=>game(save(x)));
      const hint=p.n.match(/ \(([^)]+)\)$/)?.[1];
      if(hint&&raw.includes(' (')&&!/Quarter Mile|Hunters event reward/.test(raw)){
        const text=raw.match(/ \(([^)]+)\)$/)?.[1]||hint;
        parts.push([text,substitute(hint,1,known),substitute(text,2,known),text]);
      }
      return emit(join(parts),'pickup');
    }
 }
 if(['og6_special','og6_request','veh_raros','og6_spawn'].includes(p.c)){
   const r=vehicle(raw);
   if(r){
      save(r);
      const note=raw.match(/\((.+)\)$/)?.[1];
      if(!note)return emit(game(r),'vehicle');
      const actor=match(note.replace(/['’]s? request$/i,''));
      const variants=actor?game(save(actor)):locales.map(i=>substitute(note,i,known));
      const sourceNote=p.n.match(/\(([^)]+)\)$/)?.[1];
      if(!actor&&sourceNote&&/[а-яё]/i.test(sourceNote)&&!/[а-яё]/i.test(variants[1]))variants[1]=substitute(sourceNote,1,known);
      if(!actor)variants[1]=({gold:'золотистый',stripped:'без обвеса',military:'военный',police:'полицейский',"vanessa's":'Ванессы'})[note.toLowerCase()]||variants[1];
      return emit(join([game(r),variants]),'parts');
   }
 }
 for(const [re,prefix] of general){
   const m=raw.match(re)||p.n.match(re);if(!m)continue;
   const parts=[prefix];
   for(let field of m.slice(1).filter(Boolean)){
     if(field==='Red Northern Snapper')field='Northern Red Snapper';
     const item=lookupName(field);
     parts.push(item?game(save(item)):locales.map(i=>substitute(field,i,known)));
   }
   return emit(join(parts),known.size?'parts':'template');
 }
 // Community descriptions are not game strings. Do not invent a game
 // name for a point where only an author-provided title exists.
 const fallback=[raw,/\p{Script=Cyrillic}/u.test(p.n)?p.n:raw,raw,p.id.startsWith('og6_')?raw:p.n];
 const forms=fallback.map((s,i)=>substitute(s,i,known));
 return emit(forms,known.size?'parts':'source');
}
function matchesMission(label){
 const subset=(tx.get(norm(label))||[]).filter(r=>r[0].startsWith('core/0898/')&&r[2]===label);
 return subset.find(r=>!r[3].endsWith('.'))||subset[0];
}
const storyExtra=rows.filter(r=>r[0].startsWith('core/0898/')&&
 (/^The Last Mile: /.test(r[2])||['Help Kirk Find Mr. Mangrove','No Paws Clause','Ring the Bell!'].includes(r[2])));
for(const item of items)render(item);
require('./review-labels.cjs')({ids,pool},items,english);
const audit={};
for(const [cat,values] of Object.entries(byCategory)){
 for(const [k,n] of Object.entries(values))audit[k]=(audit[k]||0)+n;
}
const assigned=Object.keys(ids).length;
const missions=[...new Set(items.filter(p=>p.c==='misiones').map(p=>ids[p.id]))].map(i=>pool[i].slice(0,4)).filter(row=>row[0].length>=7&&(row[0].includes(' ')||row[0]==='Sunset'));
for(const r of storyExtra)missions.push(game(r));
const output={ids,pool,notes,hints,russianNotes,missions,conflicts,actors:contacts.map(r=>[r[0],...game(r)])};
// Check the direct joins again before publishing the compact index.
const originalRows=new Map(rows.map(r=>[r[0],game(r)]));
for(const row of pool){
 if(row[5].length===1&&['id','mission','name','kit','weapon','vehicle'].includes(row[6])&&
   row.slice(0,4).join('|')!==originalRows.get(row[5][0])?.join('|'))throw Error('Unverified single name '+row[0]);
 for(const id of row[5])if(!originalRows.has(id))throw Error('Missing game row '+id);
}
const namedMissions=new Map();
for(const p of items.filter(p=>p.c==='misiones')){
 const row=pool[ids[p.id]],id=row[5][0];
 if(!id.endsWith(p.id.slice(4,12))||row.slice(0,4).join('|')!==originalRows.get(id).join('|'))throw Error(p.id);
 namedMissions.set(id,row.slice(0,4));
}
const missionList=['use\ttext_id\ten-US\tru-RU\tzh-CN\tes-ES'];
for(const [id,forms] of namedMissions)missionList.push(['map',id,...forms].join('\t'));
for(const r of storyExtra)if(!namedMissions.has(r[0]))missionList.push(['reference',r[0],...game(r)].join('\t'));
fs.writeFileSync('../../docs/mission-names.tsv',missionList.join('\n')+'\n');
fs.writeFileSync('../../data/game-names.json',JSON.stringify(output));
console.log({assigned,audit,distinct:pool.length});
if(process.env.VM_AUDIT)fs.writeFileSync(path.join(dir,'audit-names.json'),JSON.stringify(byCategory,null,2));
