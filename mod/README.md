# Обмен ViceMeridian с GTA через VISE

VISE загружает Luau из `scripts`. Скрипты читают GTA через `vise.native`, отправляют события через `vise.log` и сохраняют снимки через `vise.storage`. Пути получателей ниже указаны от [src/desktop](../src/desktop/).

## GPS и часы

[`leonida_tracker.luau`](leonida_tracker.luau) пишет в `vise.log` позицию и курс каждые 100 мс (`LEONIDA_POS`). Раз в 500 мс он проверяет цель (`LEONIDA_WP x y z` или `OFF`) и игровые часы (`LEONIDA_TIME HH MM`). Передаёт изменения и повторяет показания раз в 10 секунд для повторного подключения.

`main.rs` разбирает журнал и создаёт команду `leonida_waypoint_cmd.luau` для VISE. Ответы `LEONIDA_WP_OK` и `LEONIDA_WP_ERR` содержат номер команды. На паузе ответ может задержаться. В `session.mjs` сохраняй последние показания для отображения, часы ПК не подставляй. Переход маршрута к следующей цели проверяй в `trip.js`.

## Прогресс

[`leonida_stats.luau`](leonida_stats.luau) обрабатывает до восьми позиций за кадр. В `scripts/.data/leonida_stats.json` поле `done_json` содержит найденные ID. После двух совпавших обходов `verified_json` подтверждает пару списков найденных и проверенных ID. Ошибка чтения не означает нулевой прогресс.

- `goals_json` хранит счётчики, `valuables_json` — добычу банд. При изменениях и раз в 12 секунд скрипт обновляет `goals_rev`. Для целей и добычи `tracker/stats.rs` ждёт роста ревизии в текущем сеансе и проверяет свежесть до 40 секунд. Цель № 1 ограничена 102 дополнительными заданиями. Значение 102 означает достижение порога. По нему нельзя определить, какие задания пройдены.
- `VM_ACTION LOOT` и `VM_ACTION RANDY` идут через журнал в `tracker/actions.rs`. Для жёлтых ящиков и SCOOP `seen` даёт координаты объекта, только `opened` подтверждает обыск. Не повторяй события из старого журнала.
- `tracker/mod.rs` передаёт `leonida-collections` в `collection-ui.js`. Сопоставление и координаты проверяй в `sync.mjs` и `positions.js`, цели и ценности — в `beta-goals.js` и `beta-story.js`.

## Две панели

- **Меню VISE** (Alt+N или LB+Y). `beta.js` → `beta.rs` → `vicemeridian_beta_feed.luau` → [`vicemeridian_beta.luau`](vicemeridian_beta.luau). Обмен через `vm_beta:request` и `vm_beta:frame`. Первый номер кадра нужен для рукопожатия. Лимит 48 точек, очистка своих значков после 25 секунд без обновления или при выгрузке. Ответы `VMBETA` возвращаются через `main.rs` и событие `vm-beta`.
- **Панель Windows** (Alt+M) обслуживают `pause_map.rs` и `beta-map.js`. Для проверки достаточно предпросмотра. Игровые значки для синхронизации не нужны.

## Автономная проверка

Запускай нужную группу из `src/desktop`.

| Участок | Команды |
| --- | --- |
| GPS и маршрут | `node test-session.mjs`, `node beta-tools-route-test.cjs` |
| Статистика и координаты | `node test-sync.mjs`, `node test-scoop.mjs`, `node beta-positions-test.mjs`, `node beta-goals-test.mjs`, `node beta-story-test.mjs` |
| Меню VISE | `node beta-tools-vise-test.cjs` с Lua в PATH или переменной `VM_LUA` |
| Панель Windows | `node beta-map-test.cjs` |

Для проверки самого скрипта статистики во временной копии [test-actions.luau](../src/desktop/test-actions.luau) замени строку `-- STATS_SCRIPT` содержимым `leonida_stats.luau` и выполни копию в Luau. Тест подставляет ответы VISE.

Скрипты встроены в EXE через `vault.rs`, `beta.rs` и `main.rs`. Правка исходника не обновляет установленную копию. Подробнее о [панели](../docs/start-ru.md) и [проверке прогресса](../docs/progress.md).
