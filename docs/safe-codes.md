# Коды сейфов и дверей

## Что открывают коды на карточках предметов и машин

У 44 меток за пределами категории «Сейфы и коды» подпись рядом с цифрами объясняет, где их вводить. У 15 из них отмечен сам вход. Остальные 29 помогают добраться до предмета или выполнить задание. У этих подсказок в результатах поиска видна категория объекта. Поиск по цифрам по-прежнему находит и замок, и связанные с ним предметы.

| Машина | Где вводить комбинацию |
| --- | --- |
| Infernus 1996 года, заказ Рэнди | `5270` открывает дверь к лестнице на полицейском паркинге в Кросстауне. Поиск по `5270` сначала показывает вход, затем машину. |
| Vamos, заказ Мозеса | `2727` открывает боковую дверь гаража. Там же за машиной лежит карточка Тейлора Бланка. |
| Crawler Нэнси | `6156` открывает гараж в Моро. |
| Cheetah за пять муралов | `1010` нужен у гаража Southside Storage. Сначала сфотографируй все пять муралов и дождись сообщения с фотографией гаража. |
| Spiderweb Coquette | `092319` открывает заднюю дверь гаража. |
| Emancipator Stallion и Applesauce Bobcat | Для гаража со Stallion нужен `120113`, для гаража с Bobcat нужен `360782`. |

В [таблице кодов](../src/desktop/safes.json) поле `target` задаёт подпись на карточке. Для 11 магазинов и отделений банка назначение комбинации указано в основной базе. Подпись сама по себе не добавляет точку в фильтр замков. Для Black Eagle сохранены две строки с отдельными комбинациями входа и сейфа. Назначения сверены с описаниями в базе и источниками ниже. В игре все комбинации заново не проверялись.

## Сверка 25 декабря 2026 года

В приложении выбери «Сейфы и коды» → «С кодом». На сайте включи «Сейфы и коды» и фильтр «С кодами». При отключённых остальных слоях и фильтрах в чистом профиле получится **102 метки**. Если включены дополнительные категории, на сайте появятся также подсказки для товаров, машин и предметов из этих категорий.

- Ящики вынесены в «Ящики с добычей». Из 398 меток сейфов и замков у 87 есть комбинации. К ним добавляются 15 входов, отмеченных прямо на существующих объектах карты. Число меток и прогресс по машинам, заданиям и коллекциям из-за этой привязки не меняются.
- У 88 из 102 точек указан один вариант для каждого замка, включая 12 с пометкой «Возможный код». Для 14 мест есть несколько вариантов. В Black Eagle два разных замка. Для них подписаны дверь и сейф.
- Ещё 29 карточек показывают код как подсказку к предмету или месту. Итого в поиске 131 карточка с кодами. Подсказка на карточке предмета не создаёт новый сейф.

Сверены все привязки из [таблицы кодов](../src/desktop/safes.json) с итоговой базой. В [обновлении Open GTA 6 Map](https://github.com/fbritoferreira/gta6/blob/7bbe9a61fbe80784319a262453da1a9705dc9459/public/data/locations.json) добавились шесть сейфов с номерами 337, 338, 340–343. Для 340 и 342 источник явно указывает, что комбинация не требуется. Для остальных четырёх цифр пока нет. У сейфа береговой охраны код ищи этажом ниже у видеозаписей, а в студии Капри осмотри комнату с синтезатором. [Береговая охрана](https://gtaafterdark.com/guides/safe-100/), [студия Капри](https://gtaafterdark.com/guides/safe-135/).

### Исправленные привязки

| Место | Код | Что проверили | Источники |
| --- | --- | --- | --- |
| Southside Storage, Salton | `1010` | После пяти фото муралов дождись сообщения со снимком гаража. Ошибочное `61484` осталось только в исходном идентификаторе и старом описании. | [GTA6 Land](https://gta6land.com/en/guides/gta-6-rainbow-cheetah-1010-cheetah), [Magic Game World](https://www.magicgameworld.com/gta-6-1010-murals-guide-all-five-photos-garage-code-and-cheetah/) |
| Гараж Нэнси, Moreau | `6156` | Метка перенесена с лесопилки к гаражу рядом с домом Нэнси и Crawler. Опорная точка `ec_garage_-4551_7520` совпадает с окрестностями машины в Open GTA 6 Map. | [GTA Jim](https://gtajim.com/locations/place/standout-vehicle-006/), [GTA Registry](https://gtaregistry.com/location/nancys-garage) |
| Паркинг полиции, Crosstown | `5270` | Раньше метка стояла у участка Теквесты. Теперь она у Vice-Dale Police Parking в Кросстауне рядом с Infernus по заявке Рэнди. Код открывает дверь к лестнице. | [AllThingsHow](https://allthings.how/gta-6-pegassi-infernus-location/), [GTA BOOM](https://www.gtaboom.com/gta-6-randys-wish-list-pegassi-infernus-location-code-and-payout-8bc2) |
| Brooks Boatworks | `6823` | Код относится к верхнему этажу главного склада. Второй сейф западнее вскрывается силой. Убрали повторную привязку к офису. | [GTA6Karte](https://gta6karte.de/en/locations/brooks-boatworks/), [GTA6SafeCode](https://gta6safecode.com/safe/brooks-boatworks/) |
| Штаб No Flusher | `8554013` | На обороте записки у панели семь цифр. В одной из записей сообщества была лишняя восьмёрка. | [GTA Boss](https://www.gtaboss.gg/gta-6/guides/gta-6-no-flusher-tags), [GameTa](https://gameta.gg/gta6/guides/the-final-flush/) |

### Коды входов

Метка показывает объект, для которого нужен доступ. Координаты гаража, здания или машины могут отличаться от положения самой клавиатуры. Для поисковых запросов сохраняются ведущие нули.

| Где | Что открывает код | Источники |
| --- | --- | --- |
| Black Eagle, Balsero | `789987` открывает офис, `031462` открывает сейф с Kalinga .50 | [Vice City Hustle](https://www.vicecityhustle.com/guides/gta-6-safe-codes), [LeonidaTake](https://leonidatake.com/codes/) |
| Pelican Valley | `0212` открывает лодочный ангар с сумкой. В лаборатории пароль компьютера `CLEAVES`, код сейфа `0072` | [Vice City Hustle](https://www.vicecityhustle.com/guides/gta-6-safe-codes), [GTA6SafeCode](https://gta6safecode.com/) |
| Cigar Import Front | `1426` открывает дверь за магазином или у кассы | [GTA Playbook](https://gtaplaybook.com/gta6/answers/gang-hideouts/), [GTA6Smash](https://gta6smash.com/guides/gta-6-cigar-import-front-safe-code-loot/) |
| Kitty Litter, North Balsero | `1999` открывает ворота лаборатории | [GamesRadar](https://www.gamesradar.com/games/grand-theft-auto/gta-6-kitty-litter-labs/), [VICE](https://www.vice.com/en/article/balsero-lab-gta-6-garage-code/) |
| Заявка Мозеса, Grayson | `2727` открывает боковую дверь гаража с Vamos | [GamesRadar](https://www.gamesradar.com/games/grand-theft-auto/gta-6-declasse-vamos-code/), [VGC](https://www.videogameschronicle.com/guide/gta-6-moses-declasse-vamos-door-code/) |
| Другие гаражи | `120113` у Emancipator Stallion, `092319` у Spiderweb Coquette, `360782` у Applesauce Bobcat | [Vice City Hustle](https://www.vicecityhustle.com/guides/gta-6-safe-codes), [GTA6SafeCode](https://gta6safecode.com/) |
| Бункеры | `3612` во Фрэмптоне, `010317` на Шарктуте, `085355` на люке в Биг-Пайн. У сейфа на Шарктуте остаётся `2975` | [GTA6SafeCode](https://gta6safecode.com/), [Open GTA 6 Map](https://github.com/fbritoferreira/gta6/blob/7bbe9a61fbe80784319a262453da1a9705dc9459/public/data/locations.json) |
| Hamlet | `8651` открывает офис с ящиком на полке | [GTA Town](https://gtatown.com/locations/cash-box-office-code-8651), [ExploreGTA6](https://exploregta6.com/locations/hidden-package/cash-box-office-code-8651) |
| Evergreen Cabin и Moonstone Boutique | `7304` нужен на втором этаже после фотографирования двух писем, `0420` нужен в задании Lab Fees | [SixStash](https://sixstash.com/g/safe-codes-robberies), [Vice City Hustle](https://www.vicecityhustle.com/guides/gta-6-safe-codes) |
| Вышка на горе Калага | `69185` открывает сарай. Подсказка на фиолетовой записке наверху | [Every Easter Egg](https://everyeasteregg.com/egg/fire-tower-shed-code-69185), [Vice City Hustle](https://www.vicecityhustle.com/guides/gta-6-safe-codes) |

Сообщения о кодах при повторных ограблениях расходятся. Для Prairie Court проверь записку у ноутбука, на Catalan Key проверь записку у входа. Если есть несколько вариантов или только сообщение игрока, подсказка в самой игре надёжнее. [Vice City Hustle](https://www.vicecityhustle.com/guides/gta-6-safe-codes), [LeonidaTake](https://leonidatake.com/codes/), [GTA6 Land](https://gta6land.com/en/guides/gta-6-safe-codes).

## Архив сверки каталога 2.1

В базовой установке 2.1 без личных правок в двух категориях было 1 570 точек, включая 1 178 ящиков. Остальные 392 записи распределялись так.

- У 88 точек есть комбинации. У 74 указана одна, включая два случая с пометкой «Возможный код». У 14 источники дают несколько вариантов.
- У 131 точки в описании прямо сказано, что код не нужен или его нет. Места с несколькими сейфами, один из которых требует код, сюда не входят.
- Ещё в 31 описании упоминается нужный код или подсказка к нему, но цифры пока не привязаны.
- У 142 точек, включая причал с зачёркнутыми числами, данных недостаточно для вывода.

Считаются метки. В одном здании может быть несколько сейфов. Карта не определяет комбинацию по сохранению и не меняет её при перезапуске. Несколько значений остаются под «Возможные коды», если по источникам нельзя выбрать одно.

| Место | Код | Как сопоставили | Источники |
| --- | --- | --- | --- |
| Отель Marbelle | `955214` | Сейф у лестницы на нижнем этаже. Рядом находятся часы и пасхалка отеля. | [GTA Town](https://gtatown.com/news/gta-6-marbelle-hotel-scare-hides-a-safe-and-crowex-watch), [Vice Hub](https://vice-hub.com/gta-6-safe-codes/) |
| Яхта у Белпойнта | `731997` | Картина в затопленной каюте и часы B&G Ark Royal Ashore. У причала отдельная метка. | [GTA6Smash](https://gta6smash.com/guides/gta-6-belpoint-yacht-safe-code/), [GTA Playbook](https://gtaplaybook.com/gta6/answers/safe-codes/) |
| Gabriella | `0521` | Сейф на затонувшем судне рядом с капитанской фуражкой. | [LeonidaTake](https://leonidatake.com/lock-codes/sunken-freighter-gabriella-bridge-safe-0521/), [TechWiser](https://techwiser.com/gta-6-safe-code-locations/) |
| Гараж у Ocean Beach | `02605` | Вход закрыт поддонами. В том же гараже лежит карточка Maleek Rivers. | [Magic Game World](https://www.magicgameworld.com/gta-6-how-to-open-the-last-garage-south-of-acai-dreams-and-find-the-02605-safe/), [CollectPin](https://collectpin.com/en/gta-6/collectibles/safes/) |
| Лаборатория в Пеликан-Вэлли | `0072` | В одной лаборатории совпали две метки. Старые идентификаторы учтены для прогресса. `0212` относится к двери лодочного ангара. | [PlayStationTrophies](https://www.playstationtrophies.org/game/grand-theft-auto-6/guide/gta-6-how-to-open-the-safe-in-the-pelican-valley-outpost), [GTA6Details](https://gta6details.com/en/codes) |
| Подводная база BURG | `80085` | Сейф с фрагментом метеорита. | [ViceCityDB](https://vicecitydb.org/codes/burg-underwater-meteorite-safe), [GTA6Details](https://gta6details.com/en/codes) |
| Гараж Ванессы | `92665` | Вход на бульваре Дель-Рио. Подсказка на ноутбуке Ванессы. Позиция совпадает с гаражом и Growler. | [GTA Town](https://gtatown.com/locations/safe-vanessa-vice-city), [Rare Thief](https://rarethief.com/gta-vi-vanessas-pink-growler-and-laptop-password-guide/) |
| Prairie Court | `5710` | Снимок записки в доме возле ноутбука. | [Heist Homie](https://heisthomie.com/gems/tp-port-gellhorn-trailer-house-prairie-court-sa-916ace), [TechWiser](https://techwiser.com/gta-6-safe-code-locations/) |
| White Sand Jewelry Pawn | `5951` | Записка у стола в подсобке. | [Heist Homie](https://heisthomie.com/gems/tp-white-sand-jewelry-pawn-safe-code-in-rockrid-87bb26), [TechWiser](https://techwiser.com/gta-6-safe-code-locations/) |
| Pawn Stash | `3681`, `2702` | Два снимка для одной точки в Ла-Перль. | [AllThingsHow](https://allthings.how/gta-6-robbery-safe-codes/) |
| Причал у Белпойнта | — | В каталоге перечислены зачёркнутые числа. Такая же записка показана в другом месте. Показ чисел отключён, метка сохранена. | [Clutchbase](https://clutchbase.app/gta6/guides/gta-6-hit-kingpin-bowling) |

Сверка сделана по открытым руководствам и локальным данным. Коды не проверялись вводом в игре. Ведущие нули входят в комбинацию. Если у точки нет кода в базе, это само по себе ничего не говорит о наличии клавиатуры.

Для проверки каталога запусти `node test-details.mjs` и `node test-safe-links.mjs` из `src/desktop`. Тест интерфейса также проверяет число меток, поиск, отображение цифр и возврат к обычным категориям. В веб-версии `web/tests/check.mjs` сверяет сжатую базу после сборки.
