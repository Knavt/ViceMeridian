# Коды сейфов и дверей

Фильтр «С кодом» объединяет метки двух каталогов сейфов, включая кодовые двери и гаражи. Состав пересчитывается после объединения записей и применения пакета обновлений. Остальные фильтры и прогресс используют прежние категории. Метка магазина, оружия или карточки не считается отдельным сейфом только из-за подсказки с числом.

## Сверка каталога 2.1

В базовой установке без личных правок в двух категориях 1 570 точек, включая 1 178 ящиков. Остальные 392 записи распределены так.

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

Для проверки каталога запусти `node test-details.mjs` из `src/desktop`. Тест интерфейса также проверяет число меток, поиск, отображение цифр и возврат к обычным категориям.
