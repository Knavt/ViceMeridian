// Labels are keyed by GTA text IDs. Localized names: Xbox build 1.0.2.1,
// CyberLeek, https://github.com/psviethoa/gta6-text-lang (table core/0898).
// Save-field references (IDs and observations, no save editor code):
// https://github.com/NotHGM/gta6-hash-database/tree/main/data/save
// https://github.com/NotHGM/save-garage/tree/main/engine (missions, gangs,
// tasks, socialposts, compendium and garage). Chapters and valuables checked
// against https://www.shacknews.com/article/151598/gta6-mission-list and
// https://gtanswers.com/guides/gang-hideouts-loot-and-safe-codes/.
// Chapter order is a suggested route. Some strands can run in parallel.
const vmStoryChapters=[
 [
  ["62131f35","Prologue|Пролог|序幕|Prólogo"],
  ["03da4607","Gone Fishing|Крупный улов|垂钓|Día de pesca"],
  ["cc31ef42","Gear Up|Экипировка|整装待发|Equípate"],
  ["349c946f","Just a Scratch|Просто царапина|小剐蹭而已|Es solo un rasguño"],
  ["2d7d2164","Lab Fees|Плата за лабораторию|作坊费用|Costes de laboratorio"],
  ["5ae70594","Unwanted Attention|Ненужное внимание|避人耳目|Atención no deseada"],
  ["c8513199","Pipework|Прочистка труб|管道活|Fontanería"],
  ["21d03e4f","Hey Arnold!|Эй, Арнольд!|嘿，阿诺德！|¡Oye, Arnold!"],
  ["617a1865","Island Dreams|Острова мечты|岛屿之梦|Island Dreams"],
  ["2f494854","Feng Shui|Фэншуй|风水|Feng Shui"],
  ["97628e9f","Coming Home|Пора домой|回家|De vuelta a casa"],
  ["07560abe","Buck Me|BuckMe|元交|BuckMe"],
  ["063d968f","Clean Up After Donnie|Уборка за Донни|给唐尼擦屁股|Arreglando el entuerto de Donnie"],
  ["4cb8cc47","Down to Earth|С небес на землю|如梦方醒|Con los pies en la tierra"],
  ["69342474","Building a Life|Строим свою жизнь|组建新生活|Construyendo una vida"],
  ["fe5bfe97","Clear Skies|Чистое небо|朗朗晴空|Cielos despejados"],
  ["a4f1724d","Day Release|Однодневный отпуск|自在一日|Libertad por un día"],
  ["30f17e42","Swamped|По уши в болоте|沼泽困境|Terreno pantanoso"],
  ["10be4c94","Don Gone|Исчезновение Дона|消失的老唐|Don Desaparecido"],
  ["420623af","Recalibration|Плавник помощи|渔过天晴|Recalibración"],
  ["8b35b6cc","Tourist Trap|Экстремальный туризм|游客陷阱|Trampa para turistas"],
  ["1a05c1ab","Home Sweet Home|Дом, милый дом|甜蜜的家|Hogar, dulce hogar"],
  ["f59bc26a","Discharge Time|Время выписываться|出院时间|Hora del alta"]
 ],
 [
  ["3c9b93b4","What's in the Bag?|Что в сумке?|包中何物？|¿Qué hay en la bolsa?"],
  ["43449fd5","Ambulance Chaser|Скорейшая помощь|追击救护车|Persiguiendo ambulancias"],
  ["145c5b23","Just Moved In|Только заселились|初来乍到|Recién mudados"],
  ["a3e62b5f","Play Nurse|Игра в доктора|客串护士|Jugando a las enfermeras"],
  ["80c53aad","Girls' Trip|Девчачьи дела|姐妹出游|Viaje de chicas"],
  ["e5de4b4d","Overnight Charges|Ночной тариф|过夜费用|Precio por noche"],
  ["0bda9996","Behind on Payments|Просроченная оплата|欠缴房费|Retraso en los pagos"],
  ["6b92d0ba","Moses|Мозес|摩西|Moses"],
  ["bcb712d0","Daily Driver|Машина на каждый день|代步座驾|Vehículo de diario"],
  ["91e56ead","Slam Dunk|Слэм-Данк|稳操“邓”券|Donde las Dunk, las toman"],
  ["9b42c930","Breakfast Run|Утренний моцион|早餐行动|Desayuno turbulento"],
  ["2c9251ad","Coffee Break|Перерыв на кофе|咖啡小憩|Pausa para el café"],
  ["f7fabd00","Afternoon Delight|Неописуемый восторг|偷欢快感|Delicias vespertinas"],
  ["0a2f20f8","Checking Out|Выезд из номера|退房|Hora de salida"],
  ["03cdad54","Thrillbillies|Князи грязи|嗨土|Paletos sobre ruedas"],
  ["94e786df","Twist Wrist, Smash, Grab|Газуй, бей, хватай|拧油门，打砸抢|Acelera, ataca y atraca"]
 ],
 [
  ["44457a80","Welcome to Vice City|Добро пожаловать в Вайс‑Сити|罪恶城欢迎您|Bienvenidos a Vice City"],
  ["d1e3e73e","Dealer's Choice|Дилемма дилера|毒贩之选|A elección del repartidor"],
  ["b68ccbec","Meet the Heders|Встреча с Хедерами|再会赫德|De cena con los Heder"],
  ["5c00d590","Dubious Provenance|Сомнительное происхождение|来路不明|De dudosa procedencia"],
  ["07134551","Mami Knows Best|Мами лучше знает|老妈最懂|Sabiduría materna"],
  ["02a29f45","South Leonida Real Estate|Недвижимость южной Леониды|南雷奥奈达地产|La vivienda en Leónida Sur"],
  ["4f235ee9","Tyrone|Тайрон|泰龙|Tyrone"],
  ["04914e8d","Here, Kitty Kitty|Кис-кис-кис|过来，小猫咪|Ven, gatito, gatito"],
  ["2be94893","Car Service|Услуги шофера|车辆服务|Servicio de vehículos"],
  ["ff79e6ec","Top Billing|Аншлаг|聚光灯下|Artista principal"],
  ["ce6ef82c","Boobie Time|Время Буби|波比时间|Intimando con Boobie"],
  ["e0b68a56","First Impressions|Первые впечатления|第一印象|Primeras impresiones"],
  ["5c5386eb","Caught Slipping|Не пойман – не вор|逮个正着|Pillados"],
  ["8c6fadd2","Crosstown Traffic|Сплетение путей|穿城而过|Tráfico en Crosstown"],
  ["75c603d9","Credit Check|Проверка кредитоспособности|能力评估|Comprobación de crédito"],
  ["1fb50a82","Sinfrontera National Bank|Национальный банк Sinfrontera|无疆国家银行|Sinfrontera National Bank"],
  ["5288aa0f","Security Expert|Эксперт по безопасности|安保专家|Especialista en seguridad"],
  ["73bfc775","Ride or Die|Гони или сдохни|不飙车毋宁死|Correr o morir"],
  ["ee41dcf6","Company Property|Имущество компании|公司财产|Propiedad de la empresa"],
  ["b9f57af0","The Missing Link|Недостающее звено|缺失的一环|El eslabón perdido"],
  ["2b2ca2c9","Safe Word|Взлом без смазки|芝麻开门|Palabra de seguridad"],
  ["b5c5cbea","Cooties|Cooties|脏病传播|Cooties"],
  ["ef2899ea","Bricked Up|Отоваривание|砖家楼|Fardo a fardo"],
  ["6bf5fc36","Hidden Charges|Заряд на успех|暗中悄炸|Costes explosivos"],
  ["e9816d77","The Cartel Heist|Ограбление картеля|抢劫贩毒集团|El golpe del cártel"],
  ["11609837","Spin on This|Кручу-верчу|甩一甩|Spin on This"]
 ],
 [
  ["2625203a","Ocean Beach|Оушен-Бич|大洋海滩|Ocean Beach"],
  ["0044803f","Another Life|Другая жизнь|恍若隔世|Otra vida"],
  ["c90e04b5","Dubious Provenance|Сомнительное происхождение|来路不明|De dudosa procedencia"],
  ["641c4974","Company Cars|Служебные машины|公务车|Coches de empresa"],
  ["41183694","Lawyer Up|Услуги адвоката|请个律师|Asesoramiento jurídico"],
  ["f8869e20","Party Hard|Захват аудитории|龙虎派对|Juerga de cristal"],
  ["c78679a8","Heavy Lifting|Разминка|负重在肩|Pesos pesados"],
  ["b8033a30","Photo/Shoot|Фото/Ловушка|拍/射|Dispara la cámara"],
  ["5184743f","Making Gainz|Набор массы|健美增肌|Se va notando"],
  ["489055b6","Blood Sweat and Gear|Кровь, пот и дозы|血汗与装备|Sangre, sudor y ciclos"],
  ["d39f75a7","Watch It|Часы ожидания|“表”面功夫|La hora de la verdad"],
  ["1b5b1c56","Cash Injections|Капитал на стероидах|注射资金|Inyección de capital"],
  ["6fb30a0f","Amateur Hour|Любительская съемка|素人表演|Solo amateurs"],
  ["6f300b0f","Dirty Work|Интимное дело|脏活累活|Trabajo sucio"],
  ["c9bb6db9","Too Much Baggage|Проверка багажа|全是行李|Exceso de equipaje"],
  ["87ea06e1","Adventures in Babysitting|Приключения няньки|带小孩大冒险|Aventuras de canguro"],
  ["71431e6f","Fresh Evidence|Улики Аль-Данте|证据“弗”现|Pruebas dantescas"],
  ["404ec96f","Power Play|Демонстрация силы|秀下肌肉|Despliegue ofensivo"],
  ["766ee092","Child's Play|Недетские забавы|过个家家|Cosas de críos"],
  ["125aa80e","Headliners|Гвоздь программы|头版头条|Cabezas de cartel"],
  ["0a980553","Close Surveillance|Под наблюдением|贴脸监视|Monitoreo"],
  ["3d819159","Delivery Method|Способ доставки|配送方式|Método de entrega"],
  ["e3b184f3","Team Building|Сплочение коллектива|团队建设|Espíritu de equipo"],
  ["58fb9d4b","Fully Catered|Полное обслуживание|全包餐|A pedir de boca"],
  ["37108ffc","VCIA Takedown|Разборка в МАВС|罪恶城国际机场行动|Robo en el AIVC"],
  ["10a6af1b","Sunset|Закат|撞南墙|Ocaso"],
  ["34a82283","Starting From Zero|По нулям|从零开始|Empezar de cero"]
 ],
 [
  ["5f04e6e1","Bird in the Hand|Синица в руке|有“机”可乘|Pájaro en mano"],
  ["b55619a6","Honest Abe|Честный Эйб|诚实的亚伯|Abe el Honesto"],
  ["74367573","Taking Liberties|Либеральное воспитание|“自”意妄为|Demasiadas libertades"],
  ["dd0de1f0","VC Baby|Дитя Вайс-Сити|罪恶城宝贝|Yo nací en VC"],
  ["58ca4532","Doggie Bag|Собачья жизнь|打包带狗|A cara de perro"],
  ["050f6e37","Operation Savage Glory|Операция «Звериная ярость»|野性荣耀行动|Operación Bestia Gloriosa"],
  ["7acf21d1","Protective Custody|Обеспечение безопасности|保护性拘留|Custodia preventiva"],
  ["070c0c9b","The End of the Road|Конец пути|路的尽头|El final del camino"],
  ["69804b7d","Delivery Day|День доставки|送货日|Día de entrega"]
 ]
];
// A subset of side objectives with distinct localized text and observed
// IDs. This list is not the game's "100 optional tasks" counter.
const vmStoryExtras=[
 ["e3d0f7e5","¡Dale Mamba!|¡Dale Mamba!|冲啊曼巴！|¡Dale Mamba!"],
 ["0aabbf63","Bad Driver!|Плохой водитель!|烂司机！|¡Mal conductor!"],
 ["028f9e1c","Brother to Brother|Брат за брата|好兄弟|Entre hermanos"],
 ["3d8b5d44","Bumper to Bumper|Бампер за бампером|碰碰车|Entre motores"],
 ["4d41c9ff","Collect Felipe's Gift|Забрать подарок Фелипе|收取菲利佩的礼物|Recoge el regalo de Felipe"],
 ["2007429b","Collect your '55 Vapid Stanier|Забрать Vapid Stanier 1955 года|收取您的'55威皮史塔尼亚|Recoge tu Vapid Stanier (1955)"],
 ["2590efe8","Collect your Dominator Buggy|Забрать багги Dominator|收取您的公路霸者巴吉版|Recoge tu Dominator Buggy"],
 ["8c9379f4","Collect your Venturas BLVD Elegy|Забрать Venturas BLVD Elegy|收取您的文加斯大道挽歌|Recoge tu Elegy de Venturas BLVD"],
 ["5dcd3cd3","Dre'Quan's Gift|Подарок Дре'куана|德雷奎恩的礼物|Regalo de Dre'Quan"],
 ["8cfa0575","Explore Capri Together|Изучить Капри вместе|一起探索卡普里|Explorad Capri juntos"],
 ["79e44764","Find the Lost Drugs|Найти пропавшие вещества|找到丢失毒品|Encuentra las drogas perdidas"],
 ["f51ef13e","Flowers For a Lady|Цветы для дамы|鲜花予你|Flores para una dama"],
 ["55224cae","Get the Chop|Постричься|剪个头发|Ve a la pelu"],
 ["dd3cb651","Go Home and Sleep|Вернуться домой и поспать|回家睡觉|Vete a casa a dormir"],
 ["5efd1f79","Hometown Heroes|Местные герои|家乡英雄|Héroes de la ciudad"],
 ["e77dd015","If the Clothes Fit|Идеальный размер|合身就行|Hecha a medida"],
 ["ff9d7107","It's a Date!|Свидание|来约会！|¡De cita!"],
 ["47dc640a","Join a Street Race|Поучаствовать в уличной гонке|参加一场街头竞速|Únete a una carrera urbana"],
 ["64957eea","Keepsake|Сувенир|纪念礼物|Valor sentimental"],
 ["845ad609","Mall Rats|Поездка по магазинам|商场老鼠|Ratas de centro comercial"],
 ["d06a1205","PEACH!|ПЕСЕЦ!|谨遵塞旨！|¡CUQUI!"],
 ["30d513e9","Pick Up Groceries|Съездить за продуктами|选购杂货|Haz la compra"],
 ["b16a68e5","Puff Puff Pass|Дай затянуться|口口相传|Caladita y lo pasas"],
 ["cef46b49","Read the Label|Читайте этикетки|查看标签|Lee la letra pequeña"],
 ["b2ad7e36","Recover Stashed Cocaine|Забрать спрятанный кокаин|找回藏匿的可卡因|Recupera la cocaína escondida"],
 ["56fa677a","That's Where The Money Is...|Так вот где деньги...|因为那里有钱......|Ahí es donde está el dinero..."],
 ["408331e8","The Impaler|Impaler|刺刑官|El Impaler"],
 ["ee5fe964","The Last Mile: Hostile Takeover|Последняя миля: рейдерский захват|最后一英里：强制接管|La última milla: OPA hostil"],
 ["74ed2fe5","The Last Mile: Over and Out|Последняя миля: до связи|最后一英里：通话完毕|La última milla: Cambio y corto"],
 ["4ac3eb03","The Last Mile: Passing the Torch|Последняя миля: передача эстафеты|最后一英里：交接重任|La última milla: Pasar el testigo"],
 ["8d14cfe4","The Last Mile: Stormy Weather|Последняя миля: штормовая погода|最后一英里：狂风暴雨|La última milla: Vientos de tormenta"],
 ["a3bc7019","Veteran Hunted|Ветеранская охота|老兵猎人|Cazado por veteranos"]
];
// These hashes identify localized text only. Keep them outside the save
// import list until each errand has its own verified completion record.
const vmStoryManualExtras=[
 ["906b8d31","Get Shirley's Rum|Забрать ром для Ширли|拿到雪莉的朗姆酒|Consigue el ron de Shirley",{
   pin:'v_0x0eb9c7e8_-2479_-5973',label:'Store|Магазин|商店|Tienda',
   hint:'Show the store on the map|Показать магазин на карте|在地图上查看商店|Mostrar la tienda en el mapa'
 }],
 ["ed7417da","Steal the Scooter|Угнать скутер|偷走代步车|Roba la scooter",{
   pin:'og6_random-event-075',label:'Start point|Место старта|起点|Punto de inicio',
   hint:'The task starts at Shirley’s house. The scooter location is unconfirmed.|Задание начинается у дома Ширли. Точное место скутера неизвестно.|任务从雪莉家开始。代步车的位置尚未确认。|La tarea comienza en casa de Shirley. Se desconoce la ubicación exacta de la scooter.'
 }]
];
const vmStoryManualKeys=new Set(vmStoryManualExtras.map(([id])=>'o'+id));
const vmStoryGroups={
 KING:"Kingfishers|Зимородки|翠鸟帮|Kingfishers",
 KOLT:"Kolt & Associates|Кольты и партнеры|寇特联帮|Kolt & Associates",
 M7:"M7|М7|M7|M7",
 POLILLA:"La Polilla Negra|Черные мотыльки|黑蛾帮|La Polilla Negra",
 FINAL:"Final Chapter|Последний чаптер|终章帮|Final Chapter",
 S4S:"San4San|Кровь за кровь|血寨|San4San",
 PTT:"PTT Youngin$|Зеленые курки|扣扳机青年帮$|PTT Youngin$",
 GUARDIA:"The Guardia Brothers|«Братья Гуардиа»|瓜迪亚兄弟|Guardia Brothers",
 CRIMINAL:"Criminals|Преступники|罪犯|Delincuentes"
};
// Owner, group, name, operation pin, individual rewards. An empty pin
// links only to its operation: a nearby object is not evidence of a match.
// a/b = two distinct safes. w = weapon, c = vehicle, t = watch, d = cash.
const vmStoryOperations=[
 ["2e7a0f25","KING","Fishing Shacks|Рыбацкие домики|渔棚|Cabañas de pesca","cmp_cmp_kingfishersfishingshacks",{"w":"uw_cmp_kf_shacks"}],
 ["0043448f","KING","Manatee Motel|Мотель «Ламантин»|海牛汽车旅馆|Motel Manatee","cmp_cmp_kingfishers_seedy_motel",{"s":"og6_safe-037","w":"uw_cmp_kf_motel"}],
 ["96c8a5c5","KING","Sunrise RV Park|Трейлер-парк «Восход»|日出房车营地|Parque de caravanas Sunrise","cmp_cmp_kingfishers_breedingcamp",{"a":"og6_safe-038","b":"safe_-3476_-4564","w":"uw_cmp_kf_camp"}],
 ["56e1500e","KOLT","Brooks Boatworks|Верфь «Брукс»|布鲁克斯船厂|Brooks Boatworks","og6_gang-operation-007",{"a":"og6_safe-006","b":"og6_safe-004","w":"og6_unique-weapon-031","c":"uveh_caracara4x4_cmp_kolt_docks_prese_-6554_4288"}],
 ["3953cce8","KOLT","June Warehouse|Склад «Джун»|六月仓库|Almacén June","og6_gang-operation-005",{"s":"og6_safe-013","w":"og6_weapon-spawn-062","c":"uveh_caracara4x4_unique_portgellhorn__-6475_3558"}],
 ["ab25ee93","KOLT","Kingpin Bowling|Боулинг-клуб «Воротила»|大佬保龄球|Bolera Kingpin","cmp_cmp_koltbowlingalley",{"s":"safe_-6368_3226","w":"uw_cmp_kolt_bowling","t":"og6_luxury-watch-006"}],
 ["d07a0139","KOLT","La Cascara Motel|Мотель «Ла Каскара»|拉卡斯卡拉汽车旅馆|Motel La cáscara","cmp_cmp_koltabandonedhotel",{"s":"safe_-6858_3979","w":"uw_cmp_kolt_hotel","c":"uveh_dominator_cmp_kolt_abandoned_hot_-6841_3970"}],
 ["4a01380e","KOLT","Stash House|Притон|藏匿屋|Narcopiso","cmp_cmp_koltstashhousebase",{"s":"og6_safe-005","w":"uw_cmp_kolt_stash"}],
 ["8e304ce4","M7","Nova Auto Junkyard|Автосвалка «Нова»|诺瓦修车行废品场|Desguace Nova Auto","cmp_cmp_m7junkyard",{"s":"safe_-2486_-3402","w":"uw_cmp_m7_junkyard","c":"uveh_manana_cmp_m7_junkyard_preset1_-2487_-3411"}],
 ["2c2805fa","M7","Weed Grow|Плантация марихуаны|大麻种植场|Plantación de hierba","cmp_cmp_m7weedgrow",{"a":"og6_safe-003","b":"og6_safe-002","w":"uw_cmp_m7_weed","c":"uveh_buccaneer_m7_weed_grow_reward_pr_-1383_7119"}],
 ["dfbba237","POLILLA","Palmer Fishing Warehouse|Рыбный склад «Палмер»|帕尔默鱼仓库|Almacén de Palmer Fishing","og6_gang-operation-011",{"s":"og6_safe-035","w":"og6_weapon-spawn-063","t":"og6_luxury-watch-021"}],
 ["70e97b95","POLILLA","Watson Bay Safehouse|Убежище в Уотсон-Бэй|沃森湾藏身处|Piso franco de Watson Bay","cmp_cmp_lapolillanegra_safehouse",{"s":"safe_-4575_-2930","w":"uw_cmp_lpn_watson","c":"uveh_kamacho_cmp_polilla_safehouse_pr_-4586_-2934","t":"og6_luxury-watch-023"}],
 ["06f093e8","FINAL","Biker Hideout|Убежище байкеров|摩托帮藏身点|Escondite de moteros","og6_gang-operation-013",{"s":"og6_safe-011","w":"uw_cmp_fc_clubhouse","c":"uveh_avarus_front_bikerbar_preset1_-2029_3930"}],
 ["43cbea22","FINAL","Farm Fix Meth Lab|Фабрика мета Farm Fix|农家妙药冰毒实验室|Laboratorio de meta de Farm Fix","cmp_cmp_finalchaptermethfacility",{"s":"og6_safe-012","w":"uw_cmp_fc_meth","c":"uveh_zombieb_cmp_finalchapter_methfac_-1179_3741"}],
 ["9571600d","FINAL","Hog Stars Garage|Гараж «Звездные кабаны»|野豚星车行|Taller Hog Stars","cmp_cmp_finalchaptercarwash",{"s":"og6_safe-008","w":"uw_cmp_fc_carwash","c":"uveh_gauntlet4_cmp_finalchapter_carwa_-2777_4062"}],
 ["7bdf2ca6","FINAL","Irons Building Supply|Магазин стройматериалов «Айронс»|群铁建筑用品|Materiales de construcción Irons","cmp_cmp_finalchapterclubhouse",{"s":"og6_safe-010","w":"og6_unique-weapon-030"}],
 ["8d415898","S4S","Illegal Sneaker Trade|Нелегальная торговля кроссовками|非法运动鞋交易|Comercio ilegal de zapatillas","v_0x35846d38_-1001_1489",{"s":"og6_safe-018"}],
 ["0199cf00","S4S","Janjak's Garage|Гараж «У Жанжака»|詹贾克汽修厂|Taller Janjak","cmp_cmp_san4san_import_garage",{"s":"og6_safe-022","w":"uw_cmp_s4s_garage","c":"uveh_tulip2_cmp_s4s_importgarage_pres_-1270_1205"}],
 ["67370147","S4S","La Perle Trap House|Притон в Ла-Перль|珍珠区毒窝|Narcopiso de La Perle","cmp_cmp_san4sandrughouse",{"w":"uw_cmp_s4s_drug","c":"uveh_toros_cmp_san4san_drug_house_pre_-771_1710"}],
 ["0c5eab74","S4S","Parlor Apartments|Жилой комплекс «Салон»|帕洛公寓|Apartamentos Parlor","cmp_cmp_san4santowerblock",{"s":"og6_safe-024","w":"uw_cmp_s4s_tower"}],
 ["ae66d898","S4S","Sound4Sound Studio|Студия Sound4Sound|血寨之声录音室|Estudio Sound4Sound","cmp_cmp_san4sanrecordingstudio",{"s":"og6_safe-017","w":"uw_cmp_s4s_studio","c":"uveh_windsor2_cmp_san4san_rec_studio__-409_1929"}],
 ["cbc14f15","PTT","Kamar Devon Community Center|Общественный центр «Камар Дэвон»|卡玛德文社区中心|Centro comunitario Kamar Devon","cmp_cmp_pttyabandonedcommunitycenter",{"w":"uw_cmp_ptty_center","t":"og6_luxury-watch-032"}],
 ["889f3695","PTT","Southside Trap House|Притон в Саутсайде|南区毒窝|Narcopiso de Southside","cmp_cmp_ptty_houselockup",{"t":"og6_luxury-watch-040"}],
 ["2163727e","GUARDIA","Casa Guardia|Дом «Братьев Гуардиа»|瓜迪亚之家|Casa Guardia","cmp_cmp_guardiabrothersstagingpoint",{"s":"og6_safe-027","w":"uw_cmp_guardia_staging","c":"uveh_schafters_cmp_guardia_stagingpoi_-1122_416","t":"og6_luxury-watch-029"}],
 ["ae6567c4","GUARDIA","Saber Shipping Facility|Распределительный центр Saber Shipping|军刀货运中心|Instalaciones de Saber Shipping","cmp_cmp_guardiadistributioncenter",{"s":"safe_-1562_596","w":"uw_cmp_guardia_dist","t":"og6_luxury-watch-041"}],
 ["f7cab3c1","GUARDIA","Saber Shipping Yard|Склад Saber Shipping|军刀货运场|Depósito de Saber Shipping","cmp_cmp_boatyardbase",{"s":"","w":"uw_cmp_guardia_boatyard","c":"uveh_chino_cmp_guardia_boatyard_prese_-1394_165"}],
 ["7fc09fac","CRIMINAL","Backroom Weed Front|Подпольная торговля марихуаной|后屋大麻门面|Tapadera de hierba de la trastienda","og6_gang-operation-031",{"s":"og6_safe-014"}],
 ["d8e66f3b","CRIMINAL","Carter Mining Boathouse|Лодочная станция «Картер»|卡特矿业船屋|Cobertizo para barcas de Carter Mining","cmp_cmp_criminalnarbr",{"s":"safe_-3885_8582"}],
 ["c41c3def","CRIMINAL","Chatfield Storage & Logistics|Логистические решения «Чатфилд»|查菲尔德仓储物流公司|Almacenaje y logística Chatfield","cmp_cmp_criminalcartheftring",{"s":"og6_safe-028","w":"uw_cmp_cartheft","c":"uveh_emerus_cmp_cartheftring_preset1_97_368"}],
 ["fb08eb6e","CRIMINAL","Cigar Import Front|Контрабанда сигар|雪茄进口门面|Tapadera de importación de puros","og6_gang-operation-029",{"s":"og6_safe-019"}],
 ["ca5c31e9","CRIMINAL","Exotic Animals Front|Торговля животными|奇珍动物门面|Tapadera de animales exóticos","og6_gang-operation-025",{"d":"og6_safe-061"}],
 ["aac2bafb","CRIMINAL","Gas Station Meth Front|Торговля метом|加油站门面的冰毒窝点|Gasolinera tapadera de meta","og6_gang-operation-030",{"s":"og6_safe-016"}],
 ["4b3cabc3","CRIMINAL","Industrial Weed Grow|Промышленное выращивание марихуаны|工业化大麻种植场|Plantación de hierba industrial","cmp_cmp_criminalindustrialweedgrow",{"s":"","w":"og6_unique-weapon-025","c":"uveh_sandkingxt_cmp_ind_weed_grow_pre_-5360_-1142"}],
 ["5fe3c3ea","CRIMINAL","Leonida Carrier Warehouse|Склад Leonida Carrier|雷奥奈达物流仓库|Almacén de Leonida Carrier","cmp_cmp_criminalweaponsexport",{"s":"og6_safe-023","w":"uw_cmp_wpnex","c":"uveh_kamacho_cmp_criminal_weaponsexpo_-2318_680","t":"og6_luxury-watch-019"}],
 ["c6168629","CRIMINAL","Mill Station Radar Base|Радар «Милл-Стейшн»|磨坊站雷达基地|Estación de radar Mill Station","cmp_cmp_criminalgrlab",{"s":"og6_safe-033","w":"uw_cmp_grlab"}],
 ["865ff13b","CRIMINAL","Ocean Beach Lab|Лаборатория в Оушен-Бич|大洋海滩实验室|Laboratorio de Ocean Beach","cmp_cmp_criminalecstasygarage",{"s":"og6_safe-025","w":"uw_cmp_ecstasy"}],
 ["28173bc2","CRIMINAL","Slator Towing Inc|Эвакуационная служба «Слейтор»|斯雷特拖车公司|Slator Towing Inc","cmp_cmp_criminalvehiclechopshop",{"s":"og6_safe-031","c":"uveh_phoenix_mis_cmp_chopshop_preset1_-1423_-1341"}],
 ["4058221e","CRIMINAL","Vespucci Mansion|Особняк в Веспуччи|威斯普奇豪宅|Mansión de Vespucci","cmp_cmp_criminaldrugkingpin",{"a":"og6_safe-020","b":"og6_safe-021","w":"uw_cmp_kingpin","c":"og6_standout-vehicle-044"}],
 ["e1be0096","CRIMINAL","Walker Farm|Ферма Уокеров|沃克农场|Granja Walker","cmp_cmp_criminalmushroomgrow",{"s":"og6_safe-007"}]
];
const vmStoryMixed=new Set(['03cdad54','94e786df','11609837','69804b7d']);
// Multiple records may mean alternate branches, not additional missions.
// Completion of a mission must not imply completion of its neighbors.
const vmStoryVariants={
 '62131f35':['98c85f2a'],'cc31ef42':['5cb7db5c','ab5b5242'],'349c946f':['d244cb70','e48c934a'],
 '97628e9f':['e5a812fe','7e930962'],'063d968f':['0094c57a','eab842ac'],'4cb8cc47':['3aa96629'],
 '8b35b6cc':['bbbbebf6'],'a3e62b5f':['030b538d','ea21629b'],'e5de4b4d':['9d45afc5'],
 '0bda9996':['cc9c15c2','d87e30f8'],'0a2f20f8':['23bf8778','e0f59574'],
 '8c6fadd2':['d30cf4ae','8d56c37d'],'2625203a':['32367abd'],'58fb9d4b':['af46f8c6'],
 '37108ffc':['360a9f27'],'070c0c9b':['9530ab91','96f9a142','9fd04b65']
};
const vmStoryChapterIds=['01612dbb','63f7f2eb','35c1167e','47b03a5c','98175b29'];
// Story000 Enterprises, Tasks: pickup label (0x4D461418), or Description
// if the label is absent, grouped by operation and collectible type. The
// array order in Tasks does not match the runtime slot order. See tracker/README.md.
const vmStoryRewards={
 '2e7a0f25':{w:'111243ee'},
 '0043448f':{s:'75bdc074',w:'15c91700'},
 '96c8a5c5':{a:'691bceb2',b:'af92fd7c',w:'15c91700'},
 '56e1500e':{w:'15c91700',b:'03e1b604',a:'81ea3213',c:'214f74f7'},
 '3953cce8':{w:'15c91700',s:'b6fb4e0f',c:'06986915'},
 'ab25ee93':{s:'c8134591',w:'15c91700',t:'6a3946ae'},
 'd07a0139':{s:'a39646d3',w:'15c91700',c:'06986915'},
 '4a01380e':{s:'5a21ff87',w:'15c91700'},
 '8e304ce4':{w:'15c91700',s:'b394172f',c:'06986915'},
 '2c2805fa':{a:'a0cc8099',b:'a0cc8099',w:'b28b2416',c:'207afff4'},
 'dfbba237':{s:'4397cd0d',w:'15c91700',t:'0368ccbe'},
 '70e97b95':{s:'2ac63ae1',c:'06986915',w:'15c91700',t:'415c4713'},
 '06f093e8':{s:'62594b3e',c:'06986915',w:'15c91700'},
 '43cbea22':{s:'f01ba75c',w:'15c91700',c:'f9b9ccb4'},
 '9571600d':{c:'dd720568',s:'7655311f',w:'daeefb4e'},
 '7bdf2ca6':{s:'15475845',w:'e5b9646b'},
 '8d415898':{s:'4f219949'},
 '0199cf00':{s:'9e0d9d1c',w:'15c91700',c:'06986915'},
 '67370147':{w:'15c91700',c:'06986915'},
 '0c5eab74':{s:'a19135fb',w:'15c91700'},
 'ae66d898':{c:'06986915',w:'35c2bad6',s:'71611173'},
 'cbc14f15':{w:'15c91700',t:'b92fdddb'},
 '889f3695':{t:'ee789964'},
 '2163727e':{s:'128d726e',w:'15c91700',c:'06986915',t:'b0f0574a'},
 'ae6567c4':{w:'15c91700',s:'14992ded',t:'cf04c5b9'},
 'f7cab3c1':{s:'39929752',c:'06986915',w:'883fe265'},
 '7fc09fac':{s:'216552c8'},
 'd8e66f3b':{s:'c7887cc1'},
 'c41c3def':{s:'6cec4ead',c:'06986915',w:'15c91700'},
 'fb08eb6e':{s:'55ae97e0'},
 'ca5c31e9':{d:'83e256d7'},
 'aac2bafb':{s:'3825210a'},
 '4b3cabc3':{w:'15c91700',s:'07f7d07a',c:'06986915'},
 '5fe3c3ea':{c:'39a9bae8',w:'fd6b9053',t:'9654ebf3',s:'709d847a'},
 'c6168629':{s:'9d77d30c',w:'f86189e0'},
 '865ff13b':{s:'9ba583f2',w:'15c91700'},
 '28173bc2':{s:'9ca9a3d6',c:'06986915'},
 '4058221e':{a:'c0e4c7ba',b:'c0e4c7ba',w:'8081672c',c:'37704fa0'},
 'e1be0096':{s:'3486022e'}
};
// Older exports may use a generic item name. Always require a taken slot,
// a matching operation and a known item of that type in the operation.
const vmStoryLegacyItems={
 w:['15c91700'],c:['06986915','214f74f7','f9b9ccb4'],
 t:['6a3946ae','0368ccbe','b0f0574a','9654ebf3','cf04c5b9','b92fdddb','415c4713','ee789964','f68c21a0','7966aa6a'],
 s:['c8134591','3825210a','15475845','4397cd0d','83e256d7','5a21ff87','128d726e','39929752','691bceb2','81ea3213',
   'f01ba75c','14992ded','6cec4ead','af92fd7c','a39646d3','03e1b604','b394172f','4f219949','216552c8']
};
const vmStoryLegacyKind=new Map(Object.entries(vmStoryLegacyItems).flatMap(([kind,ids])=>ids.map(id=>[id,kind])));
function vmStorySlotKind(owner,label){
 const matches=Object.keys(vmStoryRewards[owner]).filter(type=>vmStoryRewards[owner][type]===label);
 // At two locations the safes share a label. Both slots must be taken
 // before we can tick either specific safe without guessing.
 if(matches.length>1)return 's';
 return matches[0]||vmStoryLegacyKind.get(label);
}
const vmStoryItemSlots=new Set(['1a4b1e08','28c1baf5','76fb5767','8544f3fa']);
const vmStorySiteById=new Map(vmStoryOperations.map(row=>[row[0],row]));
const vmStorySafeNames={
 '96c8a5c5':['Office safe|Сейф в офисе|办公室保险箱|Caja de la oficina','Dock safe|Сейф у причала|码头保险箱|Caja del muelle'],
 '56e1500e':['Office safe|Сейф в офисе|办公室保险箱|Caja de la oficina','Warehouse safe|Сейф на складе|仓库保险箱|Caja del almacén'],
 '2c2805fa':['Safe near the office|Сейф рядом с офисом|办公室旁的保险箱|Caja cerca de la oficina','Trailer safe|Сейф в трейлере|拖车保险箱|Caja de la caravana'],
 '4058221e':['Safe 1|Сейф 1|保险箱 1|Caja fuerte 1','Safe 2|Сейф 2|保险箱 2|Caja fuerte 2']
};
const vmStoryValueNames={s:'Safe|Сейф|保险箱|Caja fuerte',d:'Cash stash|Тайник с деньгами|藏匿的现金|Dinero oculto',
 w:'Weapon|Оружие|武器|Arma',c:'Vehicle|Транспорт|载具|Vehículo',t:'Watch|Часы|手表|Reloj'};
function vmStoryRead(){
 const data=vmBetaRead('story',{});
 return {flags:{...data?.flags},chapter:[1,2,3,4,5].includes(data?.chapter)?data.chapter:0,
   percent:Number.isFinite(data?.percent)&&data.percent>0&&data.percent<=100?data.percent:0};
}
function vmStoryImport(facts,current=vmStoryRead()){
 const add=new Set(),markers=[],passed=new Set(),tasks=new Set(),medals=new Set(facts.medals);
 const include=key=>{if(!Object.hasOwn(current.flags,key))add.add(key)};
 for(const [id,type] of facts.missions){
   if(type===1||type===3)passed.add(id);
   if(type===2||type===3)tasks.add(id);
 }
 for(const chapter of vmStoryChapters)for(const [id] of chapter){
   if(id==='5c00d590'){
     // Three records in chapter 3. Recovery in chapter 4 has its own ID.
     let complete=true;
     for(const [owner,...aliases] of [['5c00d590','3ad0562c'],['f17f1279'],['ae78970f','de5b4ebf']]){
       if(medals.has(owner)||[owner,...aliases].some(v=>passed.has(v)))include('p'+owner);
       else if(!current.flags['p'+owner])complete=false;
     }
     if(complete)include('m'+id);
   }else if(medals.has(id)||passed.has(id)||vmStoryVariants[id]?.some(v=>passed.has(v)))include('m'+id);
 }
 for(const [id] of vmStoryExtras)if(tasks.has(id))include('o'+id);
 for(const id of new Set(facts.cleared)){
   const op=vmStorySiteById.get(id);
   if(op){include('g'+id);markers.push(op[3])}
 }
 // The slot index alone has no fixed meaning. Join item label and pickup
 // by both operation and slot, even if the two rows use different stat types.
 const labels=new Map(),seen=new Map();
 for(const [owner,slot,label] of facts.labels){
   if(!vmStorySiteById.has(owner)||!vmStoryItemSlots.has(slot))continue;
   const key=owner+slot;
   if(!labels.has(key)||labels.get(key)===label)labels.set(key,label);
   else labels.set(key,null);
 }
 for(const [owner,slot] of facts.taken){
   const label=labels.get(owner+slot);
   if(!label)continue;
   const kind=vmStorySlotKind(owner,label);
   const pins=vmStorySiteById.get(owner)[4];
   if(!kind)continue;
   if(kind==='s'&&Object.hasOwn(pins,'a')){
     if(!seen.has(owner))seen.set(owner,new Set());
     seen.get(owner).add(slot);
     // Two safes in the same building cannot be distinguished by proximity.
     if((owner==='96c8a5c5'||owner==='56e1500e')&&['c8134591','39929752','691bceb2','81ea3213','f01ba75c','14992ded','6cec4ead'].includes(label))include('v'+owner+'a');
     if(owner==='56e1500e'&&label==='af92fd7c')include('v'+owner+'b');
   }else if(Object.hasOwn(pins,kind))include('v'+owner+kind);
 }
 for(const [owner,slots] of seen)if(slots.size===2){include('v'+owner+'a');include('v'+owner+'b')}
 const active=new Set(facts.tags.map(id=>vmStoryChapterIds.indexOf(id)+1).filter(Boolean));
 const chapter=active.size===1&&[...active][0]>current.chapter?[...active][0]:0;
 const percent=facts.percent>current.percent&&facts.percent<=100?facts.percent:0;
 const keys=[...add],changes=keys.filter(k=>!k.startsWith('p')).length;
 return {keys,markers,chapter,percent,count:changes||Number(Boolean(chapter||percent||keys.length))};
}
// The game sends triples only after the pickup flag and the label agree
// across two complete sweeps. Never infer loot from a cleared operation.
function vmStoryLive(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>168)return 0;
 const labels=rows.filter(r=>Array.isArray(r)&&r.length===3&&r.every(n=>typeof n==='string'&&/^[0-9a-f]{8}$/.test(n)));
 if(labels.length!==rows.length)return 0;
 const change=vmStoryImport({labels,taken:labels,missions:[],medals:[],cleared:[],tags:[]});
 return change.keys.length?vmStoryApply(change,3):0;
}
function vmStoryApply(change,source=1){
 const state=vmStoryRead();
 let n=0,dirty=false;
 for(const key of change.keys){
   if(vmStoryManualKeys.has(key)||Object.hasOwn(state.flags,key))continue;
   state.flags[key]=source;dirty=true;
   if(!key.startsWith('p'))n++;
 }
 if(change.chapter>state.chapter){state.chapter=change.chapter;dirty=true}
 if(change.percent>state.percent){state.percent=change.percent;dirty=true}
 if(!dirty)return 0;
 vmBetaSave('story',state);
 return n||1;
}
const vmStorySideTitle='Side missions|Побочные задания|支线任务|Misiones secundarias';
function vmStoryPreview(host,change){
 const summary=[];
 for(const [code,title] of [['m','Missions|Миссии|任务|Misiones'],['o',vmStorySideTitle],
   ['g','Operations|Операции|行动|Operaciones'],['v','Valuables|Ценности|贵重物品|Objetos de valor']]){
   const count=change.keys.filter(key=>key.startsWith(code)).length;
   if(count)summary.push(vt(title)+' +'+count);
 }
 if(change.chapter)summary.push(vt('Chapter|Глава|章节|Capítulo')+' '+change.chapter);
 if(change.percent)summary.push(vt('Story|Сюжет|剧情|Historia')+' '+vmStoryPercent(change.percent));
 vx(host,'span',summary.join(' · ')||vt('Mission progress|Этапы миссии|任务进度|Progreso de misión'));
}
function vmStoryPercent(n){
 // Do not round a percentage below 100 up to the ending.
 return Math.floor(n*100)/100+'%';
}
// The journal records completion by hash. A task can have several map
// locations, or none at all, and still has exactly one checkbox here.
function vmStorySideGroups(){
 const groups=new Map();
 for(const row of [...vmStoryExtras,...vmStoryManualExtras]){
   const {id,names,order}=sideStoryGroup(row[0]);
   if(!groups.has(id))groups.set(id,{id,title:vt(names.join('|')),order,rows:[]});
   groups.get(id).rows.push(row);
 }
 for(const g of groups.values())g.rows.sort(([a],[b])=>sideStoryRank(a)-sideStoryRank(b));
 return [...groups.values()].sort((a,b)=>a.order-b.order);
}
function vmStory(main){
 const state=vmStoryRead(),mapPin=id=>id?vmPoints.get(canonical(id)):null;
 const flags=state.flags,open=new Map();
 const isDone=key=>Object.hasOwn(flags,key)?Boolean(flags[key]):key.startsWith('g')&&foundSet.has(canonical(vmStorySiteById.get(key.slice(1))?.[3]));
 const chapterLabel=vt('Chapter|Глава|章节|Capítulo'),episodeLabel=vt('Mission|Миссия|任务|Misión');
 const modes=[['m',vt('Story|Сюжет|剧情|Historia')],['o',vt(vmStorySideTitle)],['g',vt('Gangs|Банды|帮派|Bandas')]];
 const root=vx(main,'div','','vm-story'),tabs=vx(root,'div','','vs-tabs');
 let mode='m',unmasked=false,remaining=false,selected='';
 const chapters=vmStoryChapters.map((rows,i)=>({title:chapterLabel+' '+(i+1),id:'chapter'+i,rows,chapter:i+1}));
 const extras=vmStorySideGroups();
 const groups=Object.entries(vmStoryGroups).map(([key,name])=>({title:vt(name),id:key,rows:vmStoryOperations.filter(r=>r[1]===key)}));
 const body={m:chapters,o:extras,g:groups};
 const currentChapter=()=>state.chapter||chapters.find(g=>g.rows.some(([id])=>!vmStoryMixed.has(id)&&!isDone('m'+id)))?.chapter||5;
 const count=(rows,prefix)=>rows.filter(([id])=>isDone(prefix+id)).length;
 const valueCount=([id,,,pin,values])=>Object.keys(values).filter(type=>isDone('v'+id+type)).length;
 const buttons=modes.map(([id,title])=>vb(tabs,title,()=>{
   mode=id;search.value='';selected='';list.scrollTop=0;render();
 }));
 const total=vx(root,'div','','vs-total');
 const bar=vx(root,'div','','vs-bar'),search=vx(bar,'input');
 search.type='search';search.maxLength=96;search.placeholder=vt('Search this section|Поиск по разделу|在此分类搜索|Buscar en esta sección');search.ariaLabel=search.placeholder;
 const undone=vb(bar,vt('Remaining|Осталось|未完成|Pendientes'),()=>{remaining=!remaining;render()});
 const spoilers=vb(bar,'',()=>{unmasked=!unmasked;render()});
 const list=vx(root,'div','','vs-list');
 search.oninput=()=>render(true);
 search.onkeydown=e=>{
   if(e.key==='Escape'&&search.value&&!e.isComposing){e.preventDefault();search.value='';search.oninput()}
 };
 function select(row){
   list.querySelector('[aria-current]')?.removeAttribute('aria-current');
   row?.setAttribute('aria-current','true');
   selected=row?.querySelector('[data-story-key]').dataset.storyKey||'';
 }
 const selectEntry=e=>{
   const row=e.target.closest('.vs-entry');
   if(row&&(selected||search.value.trim()))select(row);
 };
 list.addEventListener('focusin',selectEntry);
 list.addEventListener('pointerdown',selectEntry);
 function link(host,pin,location){
   const p=mapPin(pin);
   if(!p)return;
   const button=vb(host,vt(location?.label||'Map|Карта|地图|Mapa'),()=>{vmDlg.close();tripUi.visit(p)},'vs-map');
   button.title=location?vt(location.hint):placeTitle(p);
 }
 function check(host,key,name,hint=''){
   const on=isDone(key),row=vx(host,'div','','vs-entry');
   const label=vx(row,'label'),input=vx(label,'input');
   input.type='checkbox';input.checked=on;
   input.dataset.storyKey=key;
   vx(label,'span',name);
   if(hint)vx(row,'small',hint);
   if(on)row.classList.add('vs-done');
   if(flags[key]===1)label.title=vt('From save|Из сохранения|来自存档|De la partida');
   if(flags[key]===3)label.title=vt('In game|Из игры|来自游戏|En el juego');
   input.onchange=()=>{
     const value=input.checked,top=list.scrollTop;
     // A manual veto survives subsequent imports into this profile.
     flags[key]=value?2:0;
     vmBetaSave('story',state);
     render();
     list.querySelector('[data-story-key="'+key+'"]')?.focus({preventScroll:true});
     list.scrollTop=top;
     if(value&&typeof vmBetaToast==='function')vmBetaToast({title:modes.find(([id])=>id===mode)[1],text:name,kind:'story'});
   };
   return row;
 }
 function fold(host,key,title,stat,initial){
   const details=vx(host,'details');
   details.dataset.storyGroup=key;
   details.open=!!search.value.trim()||(open.get(key)??initial);
   const summary=vx(details,'summary');
   vx(summary,'span',title);vx(summary,'b',stat);
   details.ontoggle=()=>{if(details.isConnected&&!search.value.trim())open.set(key,details.open)};
   return details;
 }
 function valueText(owner,key,pin){
   if(key==='a'||key==='b')return vt(vmStorySafeNames[owner][key==='a'?0:1]);
   const p=mapPin(pin);
   if(p&&(key==='w'||key==='c'||key==='t'))return placeTitle(p);
   return vt(vmStoryValueNames[key]);
 }
 function render(restore=false){
   for(const [i,[id]] of modes.entries())buttons[i].setAttribute('aria-pressed',String(id===mode));
   undone.setAttribute('aria-pressed',String(remaining));
   spoilers.hidden=mode==='g';
   spoilers.textContent=vt(unmasked?'Hide spoilers|Скрыть спойлеры|隐藏剧透|Ocultar spoilers':'Show titles|Показать названия|显示标题|Mostrar títulos');
   list.replaceChildren();total.replaceChildren();
   const normalize=s=>s.toLowerCase().replaceAll('ё','е');
   const terms=normalize(search.value.trim()).split(/\s+/).filter(Boolean);
   const matches=(...parts)=>terms.every(term=>parts.some(s=>normalize(s).includes(term)));
   const current=currentChapter(),all=body[mode].flatMap(g=>g.rows);
   const active=mode==='o'&&extras.find(g=>g.rows.some(([id])=>!isDone('o'+id)));
   let headline=modes.find(([id])=>id===mode)[1]+'  '+count(all,mode)+' / '+all.length;
   if(mode==='m')headline=chapterLabel+' '+current+(state.percent?' · '+vmStoryPercent(state.percent):'')+'  ·  '+vt('Missions|Миссии|任务|Misiones')+' '+count(all,'m')+' / '+all.length;
   if(mode==='g')headline+='  ·  '+vt('Valuables|Ценности|贵重物品|Objetos de valor')+' '+all.reduce((n,row)=>n+valueCount(row),0)+' / '+all.reduce((n,row)=>n+Object.keys(row[4]).length,0);
   if(mode==='o')headline=vt('Tracked tasks|Задания в списке|跟踪任务|Tareas en la lista')+' '+count(all,'o')+' / '+all.length;
   vx(total,'strong',headline);
   const progress=vx(total,'progress');progress.max=all.length;progress.value=count(all,mode);progress.ariaLabel=headline;
   for(const group of body[mode]){
     const {id,rows,title,chapter}=group,done=count(rows,mode);
     const next=chapter===current?rows.findIndex(([key])=>!vmStoryMixed.has(key)&&!isDone('m'+key)):-1;
     const rowsToShow=[];
     rows.forEach((entry,i)=>{
       const [owner,name,native,pin,values]=entry,key=mode+owner,checked=isDone(key);
       if(mode==='g'){
         const taken=valueCount(entry),loot=Object.entries(values).map(([type,id])=>[type,id,valueText(owner,type,id)]);
         const label=vt(native);
         if(remaining&&checked&&taken===loot.length)return;
         const full=matches(label,title);
         const items=loot.filter(([type,,s])=>(!remaining||!isDone('v'+owner+type))&&matches(label,title,s));
         if(!full&&!items.length)return;
         rowsToShow.push(host=>{
           const sub=fold(host,key,label,(checked?'✓  ':'')+taken+' / '+loot.length,false);
           if(full)link(check(sub,key,vt('Operation cleared|Операция завершена|行动完成|Operación completada')),pin);
           for(const [type,item,text] of items){
             link(check(sub,'v'+owner+type,text),item||pin);
           }
         });
       }else{
         if(remaining&&checked)return;
         const visible=unmasked||checked||(mode==='m'&&(chapter<current||chapter===current&&i<=next));
         const text=visible?vt(name):(mode==='o'?vt('Task|Задание|任务|Tarea'):episodeLabel)+' '+(i+1);
         // Future titles never enter the DOM or search results while hidden.
         if(!matches(text,title))return;
         // The Last Mile is already the group heading. Keep the full name searchable.
         const suffix=mode==='o'&&text.startsWith(title)&&text.slice(title.length).match(/^[:：]\s*(.+)/)?.[1];
         const label=suffix?suffix[0].toUpperCase()+suffix.slice(1):text;
         if(mode==='o'&&native){
           rowsToShow.push(host=>{
             const row=check(host,key,label,vt('Manual|Вручную|手动|Manual'));
             if(visible)link(row,native.pin,native);
           });
           return;
         }
         const partial=owner==='5c00d590'&&!checked?['5c00d590','f17f1279','ae78970f'].filter(id=>flags['p'+id]).length:0;
         rowsToShow.push(host=>check(host,key,label,partial?partial+' / 3':i===next?vt('Next|Дальше|下一步|Siguiente'):
           vmStoryMixed.has(owner)?vt('Side|Доп.|支线|Extra'):visible?'':'•••'));
       }
     });
     if(!rowsToShow.length)continue;
     const details=fold(list,id,title,done+' / '+rows.length,group===active||chapter===current);
     for(const row of rowsToShow)row(details);
   }
   if(!list.childElementCount)vx(list,'small',vt('No matches|Нет совпадений|没有匹配|Sin resultados'));
   const input=(selected&&list.querySelector('[data-story-key="'+selected+'"]'))||
     (terms.length?list.querySelector('[data-story-key]'):null);
   const row=input?.closest('.vs-entry');
   select(row);
   if(restore&&row&&!terms.length){
     for(let group=row.closest('details');group;group=group.parentElement.closest('details')){
       group.open=true;open.set(group.dataset.storyGroup,true);
     }
   }
   if(restore)row?.scrollIntoView({block:terms.length?'nearest':'center'});
 }
 main.vmStoryRefresh=()=>{
   const top=list.scrollTop;
   // Manual toggles reuse this same object. Keep any live pickups received
   // while the story panel is open when the next checkbox writes to disk.
   Object.assign(flags,vmStoryRead().flags);
   if(mode==='g'){render();list.scrollTop=top}
 };
 render();
}
