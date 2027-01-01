// Presentation only. Several locations may lead to one mission, and some
// optional tasks have no map marker. Never infer progress from these groups.
// Keep exact pin IDs separate from the journal hashes in beta-story.js.
// Chapter guide and quest links: docs/quest-links.tsv and
// https://www.powerpyx.com/gta-6-full-walkthrough-all-missions/
// Optional task strands: https://vicepedium.com/en/guides/side-activities
// Additional scene labels: https://www.leonidapedia.wiki/missions/
const locations=new Map(),tasks=new Map(),ranks=new Map();

function add(id,names,order,pins,hashes=[]){
  const branch=id.startsWith('main_')?'main':'side';
  const group=Object.freeze({id,branch,names:Object.freeze(names.split('|')),order});
  for(const pin of pins)locations.set(pin,group);
  hashes.forEach((hash,index)=>{
    tasks.set(hash,group);
    ranks.set(hash,index+1);
  });
}

// The prologue shares the first chapter in the journal. The four entries
// marked vmStoryMixed are optional and appear with their own story here.
// Extra starts and endings stay in their chapter without gaining a save ID.
add('main_1','Chapter 1|Глава 1|第1章|Capítulo 1',1,[
  'v_0x07560abe_-2689_-6150','v_0x69342474_-2350_-5536','v_0xfe5bfe97_-6347_-6678','v_0x97628e9f_-2692_-2952',
  'v_0xa4f1724d_-2247_-5274','v_0xf59bc26a_-1098_938','v_0x10be4c94_-2684_-6050','v_0x4cb8cc47_-2548_-5863',
  'v_0x2f494854_-2351_-5527','v_0xec68edb2_-3296_-3614','v_0xcc31ef42_-2145_-5531','v_0x03da4607_-1739_-4256',
  'v_0x21d03e4f_-2741_-6418','v_0x1a05c1ab_-2351_-5523','v_0x617a1865_-2012_-5711','v_0x349c946f_-3090_-6606',
  'v_0x2d7d2164_-2950_-6374','v_0xc8513199_-2214_-5454','v_0x62131f35_-1783_-1913','v_0x420623af_-2352_-5529',
  'v_0x30f17e42_-2542_-5829','v_0x8b35b6cc_-3406_-6843','v_0x8b35b6cc_-2352_-5528','v_0x5ae70594_-1487_-4756'
]);
add('main_2','Chapter 2|Глава 2|第2章|Capítulo 2',2,[
  'v_0xf7fabd00_-6361_3589','v_0xd5c39cb8_-5059_3654','v_0x0bda9996_-5340_3509','v_0x9b42c930_-5367_3480',
  'v_0x0a2f20f8_-5369_3482','v_0xbcb712d0_-6340_4491','v_0x80c53aad_-5350_3460','v_0x145c5b23_-5282_3589',
  'v_0x6b92d0ba_-6438_3280','v_0x635cc097_-6325_3285','v_0xe5de4b4d_-5340_3509','v_0xa3e62b5f_-5363_3483',
  'v_0x91e56ead_-6438_3692','v_0x3c9b93b4_-5368_3482'
]);
add('main_3','Chapter 3|Глава 3|第3章|Capítulo 3',3,[
  'v_0xce6ef82c_-679_1226','v_0xef2899ea_-473_1237','v_0x5c5386eb_-476_1231','v_0xee41dcf6_-2595_-3884',
  'v_0xb5c5cbea_-625_955','v_0x75c603d9_-359_1694','v_0x8c6fadd2_-1042_1633','v_0xa10e570f_-366_1723',
  'v_0xd1e3e73e_-690_1206','v_0xf17f1279_-6846_176','v_0x5c00d590_-625_732','v_0x5c00d590_-471_1234',
  'v_0xe0b68a56_436_204','v_0x6bf5fc36_-341_1675','v_0x07134551_-1219_-1813','v_0xb68ccbec_-475_1237',
  'v_0x73bfc775_-686_1238','v_0x2b2ca2c9_-351_1677','v_0x5288aa0f_-55_3621','v_0x1fb50a82_-939_-1250',
  'v_0x02a29f45_-2592_-3177','v_0xe9816d77_-330_1670','v_0xb9f57af0_-5282_-2947','v_0xff79e6ec_-679_1242',
  'v_0x4f235ee9_-813_1421','v_0x44457a80_-1325_-1300'
]);
// "Find Raul" (28d10e08) has no separate journal row. Its chapter is
// inferred from the exact location it shares with Making Gainz (5184743f).
add('main_4','Chapter 4|Глава 4|第4章|Capítulo 4',4,[
  'v_0x87ea06e1_659_360','v_0x489055b6_1408_1765','v_0x1b5b1c56_2020_395','v_0x766ee092_-476_-294',
  'v_0x0a980553_1853_773','v_0x641c4974_1953_1574','v_0x3d819159_-351_1677','v_0x6f300b0f_-336_1681',
  'v_0x28d10e08_-331_1668','v_0x71431e6f_-694_1224','v_0x58fb9d4b_-3290_54','v_0x125aa80e_1965_1166',
  'v_0xc78679a8_-611_740','v_0x41183694_-549_189','v_0x5184743f_-331_1668','v_0x2625203a_-473_1238',
  'v_0xf8869e20_-2698_-79','v_0xb8033a30_-850_-1538','v_0x404ec96f_-1264_-426','v_0x34a82283_-2174_-1875',
  'v_0x10a6af1b_1960_1588','v_0xe3b184f3_1435_1740','v_0xc9bb6db9_-1901_-552','v_0x37108ffc_-351_1677',
  'v_0xd39f75a7_1538_2088'
]);
add('main_5','Chapter 5|Глава 5|第5章|Capítulo 5',5,[
  'v_0x5f04e6e1_4_-949','v_0xb55619a6_-549_189','v_0x050f6e37_-10_-941','v_0x3e56d9e3_1160_69',
  'v_0x7acf21d1_-549_189','v_0x74367573_-8_-918','v_0x16437c4f_-2545_-5815','v_0x99d28373_-1576_635',
  'v_0x22ceb912_-150_-916','v_0xdd0de1f0_-15_-929'
]);

// A group's order is for display, not an unlock condition. For example,
// Pete's middle two deliveries can be played in either order.
add('side_shirley',"Shirley’s errands|Поручения Ширли|雪莉的差事|Recados de Shirley",101,[
  'v_0x0eb9c7e8_-2479_-5973','og6_random-event-075'
], ['906b8d31','ed7417da']);
add('side_homecoming',"Lucia’s homecoming|К возвращению Лусии|迎接露西娅回家|El regreso de Lucía",102,[
  'v_0xf51ef13e_-2929_-6367','v_0x55224cae_-3205_-6682'
], ['30d513e9','f51ef13e','64957eea','55224cae','e77dd015','dd3cb651']);
add('side_donnie',"Donnie’s stashes|Тайники Донни|唐尼的藏货|Los alijos de Donnie",103,[
  'v_0xa3996c70_-3796_-4942','v_0x32c69ac9_-3297_-5294','v_0x61b9fb6d_-3997_-3502','v_0xb2ad7e36_-2349_-5519',
  'v_0x61eb6975_-162_-3448'
], ['79e44764','b2ad7e36']);
add('side_kenton',"Kenton’s treasure hunt|Сокровища Кентона|肯顿寻宝|Los tesoros de Kenton",104,[
  'v_0x8286bde8_-2012_-5711','v_0x8acced29_-2012_-5711'
]);
add('side_kirk',"Kirk and the Skunk Ape|Кирк и скунсовая обезьяна|柯克与臭鼬猿|Kirk y el mono mofeta",105,[
  'og6_side-mission-040','og6_side-mission-050','og6_side-mission-051','og6_side-mission-052',
  'v_0xcc35fe30_-3820_-3405','v_0xcb69e1a3_-3171_-5206'
]);
add('side_kyle',"McKittrick Farm|Ферма Маккитриков|麦基特里克农场|Granja McKittrick",106,[
  'og6_side-mission-041','v_0x82c3e446_-4059_4086','v_0x45376922_-4042_4084','v_0x8037df2a_-1283_3704',
  'v_0xd1d619dd_-3988_4038'
]);
add('side_gellhorn',"Gellhorn’s missing tourists|Пропавшие туристы Геллхорна|盖尔霍恩失踪游客|Turistas desaparecidos de Gellhorn",107,[
  'og6_side-mission-042','v_0xd3661f7e_-6531_3229'
]);
add('side_bret',"Hunting with Bret|Охота с Бретом|与布雷特打猎|De caza con Bret",108,[
  'v_0xa3bc7019_-2788_7371'
], ['a3bc7019']);
add('side_billy',"Billy’s robberies|Ограбления Билли|比利的抢劫计划|Atracos de Billy",109,[
  'v_0x03cdad54_-4820_4349','v_0x94e786df_-6402_3926','v_0x845ad609_1829_-94','v_0x408331e8_-2874_4255',
  'v_0x5efd1f79_-3779_4916'
], ['845ad609','408331e8','5efd1f79']);
add('side_wyman',"Wyman’s project cars|Машины Уаймана|怀曼的改装车|Coches de Wyman",110,[
  'v_0xe43aa821_-6014_-194','v_0xa9ada678_-6014_-194','v_0x4e937275_-6014_-194','v_0x35d2b794_-5982_-177'
]);
add('side_yago',"Racing with Yago|Гонки с Яго|与亚戈赛车|Carreras con Yago",111,[
  'v_0x3d8b5d44_-1178_14','v_0x028f9e1c_-1154_16'
], ['47dc640a','3d8b5d44','028f9e1c']);
add('side_cellerica',"Andy and Cellerica|Энди и Cellerica|安迪与塞勒丽|Andy y Cellerica",112,[
  'v_0x0018a952_-1435_2988','v_0xd06a1205_-1187_2707','v_0xcef46b49_-486_2294','v_0xb16a68e5_-1005_2921'
], ['d06a1205','cef46b49','b16a68e5']);
add('side_yasmani',"Yasmani’s tips|Наводки Ясмани|亚斯马尼的线报|Chivatazos de Yasmani",113,[
  'v_0xc483b298_-1215_-1714','v_0x06d00625_-682_-100','v_0xf469c81b_-2414_462','v_0xf492c869_-1276_-694',
  'v_0x06ce6ce4_-712_1161','v_0x2efceea2_-1151_1013','v_0xaa064e57_-1653_-2047','v_0xe362c837_-1296_1005',
  'v_0xcc3cd395_-309_132','v_0x96a1db7a_-356_2247','v_0x7efae630_-164_4025','v_0x56fa677a_1707_1121'
], ['56fa677a']);
add('side_randy',"Randy’s wish list|Заказы Рэнди|兰迪的心愿单|La lista de Randy",114,[
  'v_0x25b4b9ec_-1633_3498','v_0xe9ca2331_578_3744','v_0xe3d0f7e5_537_2291','v_0xe8e69f02_1732_-1491',
  'v_0x69804b7d_-2642_826'
], ['e3d0f7e5']);
add('side_tyrone',"Tyrone’s jobs|Поручения Тайрона|泰龙的差事|Encargos de Tyrone",115,[
  'v_0x11609837_-5159_6904','v_0xf05a46ad_1857_-117'
]);
add('side_audacity',"AudaCity|Аван-град|大胆城|AudaCity",116,[
  'v_0xe6001b17_1574_-357','v_0xc8f8c028_-1073_1497','v_0x512baeb5_-1127_-2036','v_0x2f8acfa0_-1054_-882',
  'v_0x2f8acfa0_-523_1581','v_0x2f8acfa0_1155_1912','v_0x2f8acfa0_1833_787','v_0x2f8acfa0_1898_-1476',
  'v_0x07acfa38_-510_-458','v_0xdaf120c1_-3764_-421','v_0x612225c1_-878_4477','v_0x45a85dea_-858_-800'
]);
add('side_couple',"Jason and Lucia|Джейсон и Лусия|杰森与露西娅|Jason y Lucía",117,[], ['8cfa0575','ff9d7107']);
add('side_felipe',"Felipe|Фелипе|菲利佩|Felipe",118,[
  'v_0x0aabbf63_-1106_6479'
], ['0aabbf63','4d41c9ff']);
add('side_drequan',"Dre’Quan|Дре'куан|德雷奎恩|Dre’Quan",119,[], ['5dcd3cd3']);
add('side_pete',"The Last Mile|Последняя миля|最后一英里|La última milla",120,[
  'v_0x4ac3eb03_-780_4374','v_0x62d61024_-7208_3478','v_0x62d61024_-4370_5581','v_0x62d61024_-2795_-4517',
  'v_0x62d61024_-785_4369'
], ['4ac3eb03','ee5fe964','8d14cfe4','74ed2fe5']);
add('side_bonus_cars',"Bonus cars|Бонусные машины|奖励车辆|Coches de bonificación",121,[], ['2007429b','2590efe8','8c9379f4']);
add('side_acosta',"Eddie Acosta’s party|Вечеринка Эдди Акосты|埃迪·阿科斯塔的派对|La fiesta de Eddie Acosta",122,[
  'v_0x8078614c_305_1127'
]);
add('side_dodos',"Dodos Rising|Восстание додо|嘟嘟鸟崛起|Dodos Rising",123,[
  'v_0x454bba7f_-2239_-1678','v_0xc14e510a_-2170_-1969','og6_strangers-011','v_0x75032933_-54_-1695',
  'v_0xdfdfe85f_17_-1841','v_0x143ade4f_-4840_-3402','v_0x42c1fe07_-4086_2557'
]);
add('side_merle',"No Flushers|Несмыватели|拒冲|Anticisterna",124,[
  'og6_side-mission-046','og6_side-mission-047','v_0xd4f31cf4_-1207_-1214','v_0x1fca43b4_-1207_-1220',
  'v_0x026788ef_331_-1507'
]);
add('side_capri',"Capri police|Полиция Капри|卡普里警察|Policía de Capri",125,[
  'v_0xc66e8b4e_-6911_226'
]);
add('side_manhunt',"Manhunt|Охота на человека|猎杀游戏|Cacería humana",126,[
  'og6_side-mission-044','og6_side-mission-045','og6_side-mission-048','og6_side-mission-049'
]);
add('side_ufo',"UFO encounters|Встречи с НЛО|UFO 遭遇|Encuentros con ovnis",127,[
  'og6_side-mission-043','v_0xc9b60901_-2653_-4166'
]);
add('side_russo',"President Russo’s bunkers|Бункеры президента Руссо|鲁索总统的地堡|Búnkeres del presidente Russo",128,[
  'og6_strangers-012'
]);

export function missionGroup(id){return locations.get(id)}
export function sideStoryGroup(hash){return tasks.get(hash)}
export function sideStoryRank(hash){return ranks.get(hash)}

// Two errands, one contact. The shop is the rum objective, the house is
// where both errands start. No confirmed pin for Peggy's parked scooter.
// https://www.powerpyx.com/gta-6-get-shirleys-rum-walkthrough/
// https://www.powerpyx.com/gta-6-steal-the-scooter-walkthrough/
const shirleyPlaces={
  rum:{
    names:["Get Shirley's Rum","Забрать ром для Ширли","拿到雪莉的朗姆酒","Consigue el ron de Shirley"],
    notes:[
      "First talk to Shirley at her house. At Three Sheets Liquor, ask the clerk for her rum and take it back to her.",
      "Сначала поговорите с Ширли у её дома. В магазине «Пьяные паруса» попросите у продавца ром для Ширли и отнесите ей бутылку.",
      "先在雪莉家门口与她交谈，再到三巡酒行向店员索要雪莉的朗姆酒，把酒送回她家。",
      "Habla primero con Shirley en su casa. Pide su ron al dependiente de Three Sheets Liquor y llévaselo a Shirley."
    ],
    aliases:["A Favor for Shirley","Услуга для Ширли","帮雪莉一个忙","Un favor para Shirley"]
  },
  home:{
    names:["Steal the Scooter · Shirley’s house","Угнать скутер · дом Ширли","偷走代步车 · 雪莉家","Roba la scooter · Casa de Shirley"],
    notes:[
      "Both errands start here. After delivering the rum, return when Shirley calls you over again. Peggy’s scooter is across the water beside the steps. Bring it inside Shirley’s house.",
      "Оба поручения начинаются здесь. После доставки рома дождитесь, когда Ширли снова вас окликнет. Скутер Пегги стоит у лестницы на другом берегу канала. Загоните его в дом Ширли.",
      "两项差事都从这里开始。送完酒后，等雪莉再次招呼你。佩吉的代步车停在水道对岸的台阶旁。把车开进雪莉家。",
      "Los dos recados empiezan aquí. Tras entregar el ron, espera a que Shirley vuelva a llamarte. La scooter de Peggy está junto a la escalera al otro lado del canal. Métela en casa de Shirley."
    ],
    aliases:["Shirley, the Neighbor","Ширли, соседка","邻居雪莉","Shirley, la vecina"]
  },
  warning:{
    names:["Shirley’s errands · Chapter 1","Поручения Ширли · Глава 1","雪莉的差事 · 第1章","Recados de Shirley · Capítulo 1"],
    notes:[
      "This pin marks the liquor store. Start at Shirley’s house in Key Lento. Bring her rum first, then steal Peggy’s scooter.",
      "Здесь магазин. Начните у дома Ширли в Ки-Ленто. Сначала принесите ей ром, затем угоните скутер Пегги.",
      "此处是酒行。先去基伦托的雪莉家，给她送朗姆酒，然后偷走佩吉的代步车。",
      "Aquí está la licorería. Empieza en casa de Shirley en Key Lento. Llévale el ron y luego roba la scooter de Peggy."
    ],
    aliases:["Shirley’s errands · Leonida Keys","Поручения Ширли · Леонида-Кис","雪莉的委托 · 雷奥奈达礁岛群","Encargos de Shirley · Cayos de Leónida"]
  }
};
export function shirleyDetails(role){return Object.hasOwn(shirleyPlaces,role)?shirleyPlaces[role]:undefined}
