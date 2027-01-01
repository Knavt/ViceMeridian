// A tick belongs to this profile. It is never proof that another scene,
// a particular ending or a missable pickup was completed in the game.
const garage='og6_easter-egg-127',mine='og6_random-event-687';
const investigation=new Set(['og6_side-mission-042','v_0x06b37ff4_-6422_3356',
  ...['905','922','044','862','916'].map(n=>'og6_random-event-'+n)]);

// Rebuild after catalog changes. A single journal entry may cover several
// places (e.g. Tourist Trap). In that case keep the wording conditional.
export function missionJournalKeys(items,chapters,extras){
  const keys=new Map(),unique=new Map();
  for(const p of items){
    if(p.c!=='misiones')continue;
    const key=/^v_0x([0-9a-f]{8})_/.exec(p.id)?.[1];
    if(key)unique.set(key,unique.has(key)?null:p.id);
  }
  for(const [prefix,rows] of [['m',chapters.flat()],['o',extras]]){
    for(const [key] of rows)if(unique.get(key))keys.set(unique.get(key),prefix+key);
  }
  return keys;
}

export function missionHint(poi,found,completed=false){
  const {id,c}=poi;
  if(c==='pin')return '';
  if(id==='miss_cap1_keys_side'||id==='v_0x0eb9c7e8_-2479_-5973'||id==='og6_random-event-075'){
    if(completed&&id!=='miss_cap1_keys_side')return 'You marked this errand complete in the journal.|В журнале это поручение отмечено как выполненное.|你已在日志中将这项差事标记为完成。|Has marcado este recado como completado en el diario.';
    return 'Finish both errands before starting Tourist Trap in Chapter 1. If you have started it, you can skip this stop.|Выполните оба поручения до начала «Экстремального туризма» в первой главе. Если уже начали эту миссию, точку можно пропустить.|在第1章开始“游客陷阱”之前完成两项差事。如果已开始该任务，就可以跳过这里。|Completa los dos recados antes de empezar Trampa para turistas en el capítulo 1. Si ya has empezado esa misión, puedes saltarte esta parada.';
  }
  if(/^og6_easter-egg-12[3-6]$/.test(id)){
    if(found.has(garage))return 'The garage is marked in this profile. If you finished the investigation, skip this clue.|Гараж уже отмечен в этом профиле. Если расследование закончено, к этой улике возвращаться не нужно.|此档案已标记车库。如果调查已结束，可以跳过这条线索。|El garaje ya está marcado en este perfil. Si terminaste la investigación, puedes saltarte esta pista.';
    return 'Already checked the notebook in the garage? You can skip this stop. Earlier clues may be gone.|Уже осмотрели блокнот в гараже? Эту точку можно пропустить. Прежних улик на месте может уже не быть.|已经查看过车库里的笔记本？可以跳过这里，之前的线索可能已消失。|¿Ya miraste la libreta del garaje? Puedes saltarte esta parada. Las pistas anteriores podrían haber desaparecido.';
  }
  if(id===garage)return 'If you already finished the encounter here, the garage marks where it happened. You can move on.|Если развязка в гараже уже была, ждать новой встречи здесь не нужно.|如果已经看过车库的结局，就不用在这里等了。|Si ya viste el desenlace en el garaje, no hace falta esperar a que se repita.';
  if(id==='og6_random-event-518')return 'If you already confronted the killer upstairs, you can skip this stop.|Если уже разобрались с убийцей наверху, эту точку можно пропустить.|如果已在楼上与凶手交手，可以跳过这里。|Si ya te enfrentaste al asesino arriba, puedes saltarte esta parada.';
  if(investigation.has(id)){
    if(found.has(mine))return 'The mine is marked in this profile. If you finished the case, skip the earlier leads.|Шахта уже отмечена в этом профиле. Если дело закрыто, искать прежние улики не нужно.|此档案已标记矿井。如果案件已结束，可以跳过之前的线索。|La mina ya está marcada en este perfil. Si cerraste el caso, puedes saltarte las pistas anteriores.';
    return 'If you already solved the Gellhorn case, you can skip this stop. The scene may have changed.|Если вы уже нашли пропавших туристов Геллхорна, эту точку можно пропустить. Обстановка здесь могла измениться.|如果已查清盖尔霍恩游客失踪案，可以跳过这里。现场可能已经变了。|Si ya resolviste el caso de los turistas de Gellhorn, puedes saltarte esta parada. La escena podría haber cambiado.';
  }
  if(id===mine)return 'If the case is closed, skip the rescue. The ghost is a separate encounter.|Если дело уже закрыто, возвращаться ради спасения не нужно. Встреча с призраком — отдельное событие.|如果案件已结束，就不用再来救人了。幽灵是单独的事件。|Si el caso está cerrado, omite el rescate. El fantasma es un encuentro aparte.';
  if(id==='og6_random-event-1133')return 'Only check the wheel if Zach went missing. If he survived, skip this stop.|Проверьте колесо, только если Зак пропал. Если он выжил, эту точку можно пропустить.|只有扎克失踪才需要检查摩天轮。如果他还活着，可以跳过这里。|Busca en la noria solo si Zach desapareció. Si sobrevivió, puedes saltarte esta parada.';
  if(id==='og6_clothing-pickups-094')return 'Check your wardrobe after the fight. Finishing the case alone does not confirm the pickup.|После драки проверьте гардероб. Дело может быть закрыто, даже если вы не подобрали очки.|打完后查看衣柜。案件结束并不代表已拿到眼镜。|Tras la pelea, revisa el armario. Resolver el caso no garantiza que hayas recogido las gafas.';
  if(id==='og6_meditation-002')return 'Past chapter 1? Skip this scene and look for another meditation spot.|Первая глава уже позади? Пропустите эту сцену и выберите другое место для медитации.|已经通关第一章？可以跳过这段剧情，去别处冥想。|¿Ya pasaste el capítulo 1? Omite esta escena y busca otro lugar para meditar.';
  if(id==='og6_easter-egg-196')return 'After the rescue mission, there is no need to sail out here.|Если спасательная миссия уже закончилась, плыть сюда за Тимом не нужно.|救援任务结束后就不用再来这里找蒂姆了。|Si ya terminaste el rescate, no hace falta navegar hasta aquí para buscar a Tim.';
  if(c==='misiones'&&completed)return 'Marked complete in your journal. You can skip the starting point.|В журнале задание отмечено как пройденное. К месту старта можно не возвращаться.|日志中已标记为完成。可以跳过起点。|El diario indica que completaste la misión. Puedes saltarte el punto de inicio.';
  if(id==='og6_clothing-pickups-002')return 'Past chapter 1? Check your wardrobe instead of returning to the sale.|После первой главы проверьте гардероб. Возвращаться на распродажу уже поздно.|第一章结束后，去衣柜看看吧。庭院拍卖已经结束了。|Si ya pasaste el capítulo 1, mira en el armario. La venta ya terminó.';
  if(id==='og6_random-event-136')return 'Already took Gene home? Check your watches for the Novak Laurent.|Уже отвезли Джина домой? Проверьте, есть ли у вас часы Novak Laurent.|已经送吉恩回家了？看看有没有拿到 Novak Laurent 手表。|¿Ya llevaste a Gene a casa? Busca el Novak Laurent entre tus relojes.';
  if(['og6_random-event-319','og6_unique-weapon-078','og6_unique-weapon-097'].includes(id))return 'Already escaped? Check your weapons for the CPD Moreland 850. The car may be gone.|Уже сбежали? Поищите Moreland 850 полиции Капри среди своего оружия. Машины на месте может уже не быть.|已经逃出来了？看看武器里有没有 CPD Moreland 850。警车可能已离开。|¿Ya escapaste? Busca la Moreland 850 de la policía de Capri entre tus armas. Puede que el coche ya no esté.';
  if(c==='perdibles'&&!['miss_cap1_phoenix_impound','miss_cap2_gil_pistol'].includes(id)){
    if(found.has(id))return '';
    return 'This location may be empty after the mission. Finishing the mission alone does not confirm the pickup.|После задания здесь может быть пусто. Отмечайте находку, только если успели её забрать.|任务结束后，这里可能已空无一物。只有拿到后才标记。|El lugar puede quedar vacío tras la misión. Marca el hallazgo solo si lo recogiste.';
  }
  if(c==='misiones'){
    if(found.has(id))return 'You marked this location. If you already finished the mission, skip the starting point.|Место уже отмечено. Если задание пройдено, к старту можно не возвращаться.|地点已标记。如果任务已完成，可以跳过起点。|Ya marcaste este lugar. Si completaste la misión, puedes saltarte el inicio.';
    return 'Already finished this mission? The start icon may be gone. You can skip this stop.|Уже прошли задание? Значок старта мог исчезнуть. Эту точку можно пропустить.|已经完成任务？起点图标可能已消失，可以跳过这里。|¿Ya completaste la misión? El icono de inicio puede haber desaparecido. Puedes saltarte esta parada.';
  }
  return '';
}
