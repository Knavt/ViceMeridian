const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');

function versionFor(run) {
  assert(Number.isSafeInteger(run) && run > 0, 'Invalid workflow run number');
  // The last 2.1 build was run 23. Keep the update code above every 2.2 preview.
  if (run <= 23) return {release: `2.1.${run}`, version: run + 2};
  const offset = run - 24;
  return {release: `2.${2 + Math.floor(offset / 10000)}.${offset % 10000}`, version: 22005 + offset};
}

function prepare({release, version}) {
  const app = JSON.parse(fs.readFileSync('updates/app.json'));
  const tauri = JSON.parse(fs.readFileSync('src/desktop/tauri.conf.json'));
  assert.equal(tauri.version, app.release);
  for (const name of ['Cargo.toml', 'Cargo.lock']) {
    const file = 'src/desktop/' + name;
    const text = fs.readFileSync(file, 'utf8');
    const pattern = /^(name = "leonida-knavt"\r?\nversion = ")([^"]+)"/m;
    assert.equal(text.match(pattern)?.[2], app.release, file);
    fs.writeFileSync(file, text.replace(pattern, (_, prefix) => prefix + release + '"'));
  }
  fs.writeFileSync('src/desktop/tauri.conf.json', JSON.stringify({...tauri, version: release}, null, 2) + '\n');
  fs.writeFileSync('updates/app.json', JSON.stringify({...app, version, release, notes: 'Windows x64 · Setup & Portable'}) + '\n');
}

function gh(...args) {
  return execFileSync('gh', args, {encoding:'utf8', stdio:['ignore','pipe','inherit']}).trim();
}

function newerThan(tag, other) {
  if (!other) return true;
  const parts = value => {
    assert.match(value, /^v\d+\.\d+\.\d+$/);
    return value.slice(1).split('.').map(Number);
  };
  const a = parts(tag), b = parts(other);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

function releaseNotes(repo, tag, sha, runId) {
  const url = 'https://github.com/' + repo;
  const download = url + '/releases/download/' + tag;
  const prefix = download + '/ViceMeridian-' + tag.slice(1);
  return [
    '**Windows x64**  ·  [Setup](' + prefix + '-Setup.exe)  ·  [Portable ZIP](' + prefix + '-Portable.zip)  ·  [SHA-256](' + download + '/SHA256SUMS.txt)',
    ...(tag === 'v2.2.13' ? [
      '### Что нового в 2.2.13',
      '**Книгообмен.** Исправили привязку всех семи шкафов к кодам игры. Приложение сверяет прежние автоматические отметки по сохранённым кодам. Ручные отметки и отмены сохраняются.',
      '**Карта.** Проверили 143 расхождения. Объединили 50 дублей, перенесли 32 метки, у 54 сохранили исходные координаты. Ещё семь исправлений относятся к книгообмену. В базе 20 теперь 12 159 мест и 11 100 целей.',
      '**Сейфы.** Скрипт для VISE показывает код рядом с сейфом. Подсказка исчезает при отходе или получении подтверждения об открытии.',
      '**In 2.2.13** · Fixed tracking for all seven book swaps, merged 50 duplicate locations, moved 32 markers and added nearby safe codes for VISE. Manual progress and exclusions are preserved.',
      '[Сверка 143 меток](' + url + '/blob/' + tag + '/docs/coordinates-20.tsv) · [Скриншоты · Screenshots](' + url + '/blob/' + tag + '/docs/gallery/README.md)'
    ] : []),
    ...(tag === 'v2.2.12' ? [
      '### Что нового в 2.2.12',
      '**Метеориты Burg.** № 092 находится в сейфе, № 326 и № 327 лежат на дне у большого камня. Отметьте № 327 вручную. Его код повторяется в сохранениях. Старую автоматическую отметку приложение перенесёт на сейф, если сохранился однозначный код подбора.',
      '**Карта.** В базе 14 и приложении уточнены высоты 22 подводных реликвий, 14 мест сбора гонщиков и семи ящиков. Исправлены точки у гаража Нэнси, затонувшей машины и лагеря Freedom Raft. В карточках ICEGEM и Covgari указано, для каких заданий Ясмани подходят коды.',
      '**Прогресс.** На карте 12 215 мест и 11 156 целей. В синем здании у баскетбольной площадки отдельно отмечены ящик у электрощитов и телефонный ящик на стене. Лишняя метка перенесена в неподтверждённые места. Ваши отметки сохраняются.',
      '**In 2.2.12** · Corrected Burg meteorite tracking, underwater and racing elevations, garage and camp locations, and job-specific safe hints. Mark meteorite 327 manually.',
      '[Скриншоты · Screenshots](' + url + '/blob/' + tag + '/docs/gallery/README.md) · [Lava.top](https://app.lava.top/vicemeridian) · [Hipolink](https://hipolink.net/vicemeridian)'
    ] : []),
    ...(tag === 'v2.2.11' ? [
      '### Что нового в 2.2.11',
      '**Стрит-арт Ahol.** В базе 12 исправлены 109 из 112 привязок. Теперь «Конус 344» и «Контейнер 415» засчитываются на месте. При открытии профиля приложение переносит автоматические отметки по сохранённым кодам игры. Ручные отметки и отмены сохраняются.',
      '**Карта.** Розовую карточку Брианны Блю ищите в доме справа от стула. У водяного колеса можно переключаться между столом и опорой с блоком. В списке заданий разделены поручения Ширли. Уточнены подсказки к журналам вышек.',
      '**Значки в GTA.** В режиме «Как в ViceMeridian» у сканов WAiNK появился глаз в рамке. В настройках обновите скрипт VISE. Если игра не принимает рисунок, используется штатный значок.',
      '**In 2.2.11** · Fixed 109 Ahol scan mappings. Saved scan codes restore automatic marks while manual choices stay intact. Updated mission hints, pickup locations and in-game icons.',
      '[Скриншоты · Screenshots](' + url + '/blob/' + tag + '/docs/gallery/README.md) · [Lava.top](https://app.lava.top/vicemeridian) · [Hipolink](https://hipolink.net/vicemeridian)'
    ] : []),
    ...(tag === 'v2.2.10' ? [
      '### Что нового в 2.2.10',
      'В «Сюжете и заданиях» теперь две ветки. Основной сюжет разбит на 5 глав, побочные задания сгруппированы по 25 историям и сериям на карте.',
      'Поиск над списком сокращает его по мере ввода. После очистки остаются видны и подсвечены последний выбранный раздел или строка.',
      '150 старых ориентиров и две спорные точки в лесу скрыты. Их можно посмотреть в «Настройки → Основные». Они исключены из прогресса и передачи в GTA. Прежние отметки сохранены.',
      'На карте 12 215 мест, в прогрессе 11 157 целей. Для этой версии подходит база 11.',
      '**In 2.2.10** · Choose a story chapter or a side mission series. Search above the list and clear the query to return to the highlighted row. Unverified locations are optional and stay out of game GPS and progress.',
      '[Скриншоты · Screenshots](' + url + '/blob/' + tag + '/docs/gallery/README.md) · [Lava.top](https://app.lava.top/vicemeridian) · [Hipolink](https://hipolink.net/vicemeridian)'
    ] : []),
    ...(tag === 'v2.2.9' ? [
      '### Что нового в 2.2.9',
      'В карточках 213 меток появились подсказки о пройденных заданиях и пропускаемых предметах. Завершение миссии не отмечает находки автоматически.',
      'В базе 11 теперь 12 215 мест и 11 159 целей. Добавлены 39 игровых высот. Объединены дубли Grotti RSX и фламинго, старые отметки сохранены.',
      'Исправлены значки 368 мест, включая мини-гольф. Совпадающие игровые значки рисуются один раз. Каждое задание по-прежнему можно выбрать отдельно.',
      'Исправлены возврат старой цели GPS после паузы, повторные кнопки входа и ошибки наборов фильтров. При временной блокировке файлов VISE приложение повторяет запись.',
      '**In 2.2.9** · Mission hints at 213 locations, 39 new GPS heights and corrected icons at 368 locations. Duplicate pins share a single in-game icon while objectives remain separate. Includes fixes for GPS after a pause, VISE file updates, sign-in and filter presets.',
      '[Скриншоты · Screenshots](' + url + '/blob/' + tag + '/docs/gallery/README.md) · [Lava.top](https://app.lava.top/vicemeridian) · [Hipolink](https://hipolink.net/vicemeridian)'
    ] : []),
    ...(tag === 'v2.2.8' ? [
      '### Что нового в 2.2.8',
      'В разделе «Настройки → Основные → Поддержите меня» теперь можно выбрать Lava.top или Hipolink.',
      '**In 2.2.8** · Choose Lava.top or Hipolink in Settings → General → Support me.',
      '♥ **Support me · Поддержите меня · 支持我 · Apóyame**  \n[Lava.top](https://app.lava.top/vicemeridian) · [Hipolink](https://hipolink.net/vicemeridian)'
    ] : []),
    ...(tag === 'v2.2.7' ? [
      '### Что нового в 2.2.7',
      'В разделе «Настройки → Основные» появилась кнопка «Поддержите меня». Она открывает Lava.top в браузере.',
      '**In 2.2.7** · Open Settings → General to support the project in your browser.',
      '♥ [Support me · Поддержите меня · 支持我 · Apóyame](https://app.lava.top/vicemeridian)'
    ] : []),
    ...(tag === 'v2.2.6' ? [
      '### Что нового в 2.2.6',
      [
        '- Панель карты учитывает фильтры и применяет F7 и F8 к свежему результату поиска. Радар пропускает собранные выпуски карточек. Поиск двери по коду сохраняет выбранные категории.',
        '- После отказа игры GPS можно поставить повторно. Переключение на соседнюю метку больше не снимает предыдущую по ошибке.',
        '- Защитили прохождения от записи с телефона после смены профиля. Исправили удаление заметок и перенос личных меток через резервную копию.',
        '- В базе 10 исправлены русские названия четырёх пролётов, парковки и прыжка, а также район карточки Хесуса де Фуэнте.'
      ].join('\n'),
      '**In 2.2.6** · Fixed panel selection, GPS retries, nearby targets, filters and card radar. Protected profile switching and note updates over LAN. Preserved personal pins on import. Includes database 10 with seven marker corrections.'
    ] : []),
    ...(tag === 'v2.2.5' ? [
      '### Что нового в 2.2.5',
      [
        '- Заметка на текущей метке больше не создаёт дубликат после перезапуска. Ручная отмена находки сохраняется, даже если в старом профиле осталась копия отметки.',
        '- После паузы маршрут учитывает установку и снятие цели в игре. Карта теперь замечает перемещения GPS больше двух метров.',
        '- Команда «Все» в группе сбрасывает вложенный выбор этой группы. Поиск учитывает избранное и другие условия отбора.'
      ].join('\n'),
      '**In 2.2.5** · Fixed duplicate pins and progress after adding notes, manual GPS overrides after a pause, small waypoint moves, group filters and filtered search.'
    ] : []),
    ...(tag === 'v2.2.4' ? [
      '### Что нового в 2.2.4',
      [
        '- Заметка, фото, вход или результат проверки больше не возвращают метку на старое место после перезапуска. Исправлена повторная привязка задания Пита к стройке. Ваши ручные координаты остаются в приоритете.',
        '- Луч GPS на 3D-карте привязан к значку. В игру передаётся высота самого объекта.',
        '- Исправлен ложный зачёт соседнего ящика. База №9 включает 4 621 дополнительную игровую высоту и 37 поправок высоты значков по сравнению с базой №7.'
      ].join('\n'),
      '**In 2.2.4** · Saved notes, photos and entrances keep the current pin location. Manual positions still take priority. The 3D beam follows the pin while game GPS uses the object height. Includes database 9 and a fix for a nearby loot box triggering the wrong marker.'
    ] : []),
    ...(tag === 'v2.2.3' ? [
      '### Что нового в 2.2.3',
      [
        '- Включите «Ставить метку маршрута в игре». Теперь кнопки «Построить» и «Перестроить» передают цель в GPS. Если игра на паузе, приложение ждёт свежих координат.',
        '- Снизили нагрузку на видеокарту при работе с панелью поверх игры. Уведомление GPS теперь помещается над кнопками. В справке указаны клавиши панели.',
        '- Исправили выбор ближайшей точки с кодом и подсчёт собранных карточек при выборе нескольких серий. Базы можно найти по названию банды.',
        '- Уточнили 56 названий и высоту 81 значка. Добавили в фильтр буксируемых банкоматов ещё 12 групп. Из 473 меток банкоматов 133 отмечены зелёным.'
      ].join('\n'),
      '**In 2.2.3** · Planning or rebuilding a route now sends the destination to GPS when enabled. The map panel uses less GPU time. GPS messages are compact, and Help lists panel shortcuts. Fixed nearest-pin selection and card counts, updated 56 labels and 81 pin heights, and identified 12 more groups with towable ATMs.'
    ] : []),
    ...(tag === 'v2.2.2' ? [
      '### Что нового в 2.2.2',
      [
        '- Выровняли счётчики в списке фильтров. Раскройте категорию стрелкой и выберите несколько пунктов. При следующем запуске выбор восстановится.',
        '- В разделе «Базы банд» 43 места разбиты по группам. Можно показать сразу несколько банд.',
        '- В разделе «Банкоматы» теперь 352 обычных банкомата и 121 буксируемый. Если метки накладываются друг на друга, зелёный значок буксируемого банкомата виден поверх обычного.',
        '- В списке осталось 68 категорий. На карте по-прежнему 12 220 мест, в прогрессе 11 164 цели.'
      ].join('\n'),
      '**In 2.2.2** · Filter counts line up in one column. Pick several gangs or other filters at once and keep your selection between sessions. Green towable ATM pins appear above overlapping standard ATM pins.'
    ] : []),
    ...(tag === 'v2.2.1' ? [
      '### Что нового в 2.2.1',
      [
        '- Уточнили 550 названий и координаты 76 меток. Бар отеля Bello теперь отмечен на Капри, а пистолет Kalinga .50 — у сейфа на складе Black Eagle.',
        '- На 101 метке SCOOP заменили «контейнер» на «ящик». Семь чёрных ящиков перенесли в «Другие ящики», восемь предметов добавили в фильтр «Уникальное оружие».',
        '- Объединили 15 дублей, в том числе шесть сейфов. На карте 12 220 мест, в прогрессе 11 164 цели.'
      ].join('\n'),
      '**In 2.2.1** · Updated 550 labels and 76 pin locations, corrected SCOOP crate labels and weapon filters, and merged 15 duplicate locations.'
    ] : []),
    ...(tag === 'v2.2.0' ? [
      '### Что нового в 2.2',
      [
        '- **Карта поверх игры.** Нажмите Alt + M, найдите точку и передайте её в GPS. Следующая остановка маршрута выбирается и после ручной отметки.',
        '- **Карта и прогресс.** В каталоге 12 231 место, в прогрессе 11 174 цели. Справочные объекты и дополнительные адреса одной карточки больше не вызывают путаницы.',
        '- **Быстрые отметки.** ПКМ по значку ставит или снимает отметку. ПКМ по категории предлагает отметить оставшиеся цели с подтверждением и резервной копией.',
        '- **Альбом и задания.** Проверяйте 480 выпусков карточек, сравнивайте транспорт и отслеживайте 96 ценностей отдельно от 39 операций банд.'
      ].join('\n'),
      '![ViceMeridian · Карта и поиск](https://raw.githubusercontent.com/' + repo + '/' + sha + '/docs/screens/atlas-22.jpg)',
      '**In 2.2** · Open the in-game map panel with Alt + M, toggle a pin with right-click or confirm a whole category. Follow the next stop after a manual pickup, browse the collection album and track gang loot separately from completed operations.'
    ] : []),
    '### Установка и обновление',
    'Закройте приложение и сохраните копию профиля. Запустите Setup или распакуйте весь Portable ZIP в доступную для записи папку. Для обновления установленной карты с папкой `data` достаточно [ViceMeridian.exe](' + download + '/ViceMeridian.exe). Обновите скрипты VISE в разделе **Настройки → Игра**.',
    'Back up your profile, then run Setup or extract the entire Portable ZIP. The standalone EXE requires an existing data folder. Update VISE scripts under **Settings → Game**. Microsoft Edge WebView2 is required. Binaries are unsigned.',
    '[Инструкция](' + url + '/blob/' + tag + '/docs/start-ru.md) · [Commit ' + sha.slice(0,8) + '](' + url + '/commit/' + sha + ') · [Build and tests](' + url + '/actions/runs/' + runId + ')'
  ].join('\n\n');
}

function run(command) {
  const app = versionFor(Number(process.env.GITHUB_RUN_NUMBER));
  const tag = 'v' + app.release;
  const sha = process.env.GITHUB_SHA;
  const repo = process.env.GITHUB_REPOSITORY;
  assert.equal(gitHead(), sha, 'Expected the pushed commit');
  console.log(repo, tag, sha);
  if (command === 'prepare') return prepare(app);

  assert.equal(process.env.GH_REPO, repo);
  const names = [`ViceMeridian-${app.release}-Setup.exe`, `ViceMeridian-${app.release}-Portable.zip`, 'ViceMeridian.exe', 'SHA256SUMS.txt', 'app.json'];
  const view = () => JSON.parse(gh('release', 'view', tag, '--json', 'targetCommitish,isDraft,assets'));
  if (command === 'upload') {
    const dir = path.join('.build', 'releases', tag);
    const files = names.map(name => path.join(dir, name));
    const notes = releaseNotes(repo, tag, sha, process.env.GITHUB_RUN_ID);
    // Reuse only a draft belonging to this build. Never overwrite published files.
    const releases = JSON.parse(gh('release','list','--limit','100','--json','tagName'));
    if (!releases.some(r => r.tagName === tag)) {
      gh('release','create',tag,'--target',sha,'--draft','--title','ViceMeridian ' + app.release,'--notes',notes);
    }
    const draft = view();
    assert.equal(draft.targetCommitish, sha);
    if (!draft.isDraft) return;
    gh('release','upload',tag,'--clobber',...files);
    const verify = fs.mkdtempSync('.build/verify-');
    gh('release','download',tag,'--dir',verify);
    const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    names.forEach((name,i) => assert.equal(hash(path.join(verify,name)),hash(files[i]),name));
    console.log('Verified all uploaded files');
    return;
  }
  assert.equal(command, 'publish');
  const draft = view();
  assert.equal(draft.targetCommitish, sha);
  if (!draft.isDraft) return;
  assert.deepEqual(draft.assets.filter(a => a.size > 0 && a.state === 'uploaded').map(a => a.name).sort(), names.sort());
  const releases = JSON.parse(gh('release','list','--limit','100','--json','tagName,isLatest'));
  const latest = releases.find(r => r.isLatest)?.tagName;
  console.log(gh('release','edit',tag,'--draft=false','--latest=' + newerThan(tag,latest)));
}

function gitHead() {
  return execFileSync('git', ['rev-parse','HEAD'], {encoding:'utf8'}).trim();
}
if (require.main === module) run(process.argv[2]);
module.exports = {versionFor, newerThan, prepare, releaseNotes};
