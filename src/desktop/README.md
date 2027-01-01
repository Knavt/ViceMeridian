# Сборка ViceMeridian для Windows x64

Нужны Node.js 24, Rust с MSVC, Visual Studio C++ Build Tools, Windows SDK и WebView2. Для установщика нужен NSIS. Полные ресурсы карты хранятся отдельно. Адрес и SHA-256 исходного архива указаны в [build.ps1](../../.github/scripts/build.ps1). Распакуйте его каталог `data` и укажите путь в `VM_RAW`.

Из корня проекта запустите следующие команды.

```powershell
node .github/scripts/catalog.mjs check
node .github/scripts/test-release.cjs
Set-Location src/desktop
node prepare.cjs $env:VM_RAW
node test-app-update.mjs
node test-marker-groups.mjs
node test-filter-groups.mjs
node test-ahol.mjs
node beta-symbols-test.cjs
node test-map-index.mjs
node test-heights.mjs $env:VM_RAW
cargo test --release --locked
cargo build --release --locked
node package.cjs $env:VM_RAW ../../.build/package
```

Указывайте новую папку упаковки. В ней появятся `payload` и `setup.nsi`. Для Portable замените в копии `payload` файл `vm-installed.flag` пустым `portable.flag`, создайте пустую папку `profile` и упакуйте содержимое каталога. В [сценарии сборки](../../.github/scripts/build.ps1) приведены полный список тестов и порядок упаковки.

## Интерфейс

[prepare.cjs](prepare.cjs) применяет преобразования к [шаблону](../../data/mobile_ui.html), проверяет синтаксис и генерирует две страницы. [lan-mobile.cjs](lan-mobile.cjs) адаптирует карту для телефона. Перезапускайте подготовку после изменения JS или CSS. Папка `ui` пересоздаётся, а Tauri встраивает её в EXE.

[Каталог](../../data/README.md) ревизии 12 содержит 12 215 точек в 70 исходных категориях. После [распределения раздела «Другое»](marker-groups.mjs) остаётся 69 категорий. На этом этапе [тест прогресса](test-marker-groups.mjs) проверяет 11 159 целей и 943 справочные метки. Затем [группировка фильтров](filter-groups.mjs) объединяет две категории банкоматов, распределяет 43 базы по группам и исключает из прогресса две неподтверждённые находки. [Тест фильтров](test-filter-groups.mjs) проверяет итоговые 11 157 целей и 945 справочных мест. Из 68 категорий 67 видны по умолчанию.

[Тест Ahol](test-ahol.mjs) проверяет 112 кодов и перенос автоматических отметок по [таблице привязок](../../docs/ahol-scans.tsv). [Тест значков](beta-symbols-test.cjs) сверяет рисунки на карте и данные для VISE. Для проверки в игре установите скрипты из приложения. Оно объединяет код мода и встроенные изображения.

Для [проверки окна](beta-map-ui-test.cjs) нужен Chrome и пакет playwright-core в `.build/tools/node_modules` от корня проекта. Укажите `VM_MAP_DATA` и при необходимости `VM_BROWSER`. Значение `VM_WHOLE=1` включает всю геометрию. В тесте используются синтетические данные и имитация команд Tauri. Для [проверки скриптов VISE](beta-tools-vise-test.cjs) укажите исполняемый файл Lua в `VM_LUA`.

## Выпуск

[Workflow Windows](../../.github/workflows/release.yml) собирает каждый выпуск из конкретного коммита main. Запуск № 35 соответствует версии 2.2.11 с кодом обновления 22016. Повтор запуска сохраняет оба номера. Локальный исходный номер указан в [app.json](../../updates/app.json), Cargo.toml, Cargo.lock и tauri.conf.json. Проверка актуальности приложения использует манифест из последнего опубликованного выпуска.

[Синхронизация прогресса](tracker/README.md) · [Обмен с VISE](../../mod/README.md) · [Инструкция для игрока](../../docs/start-ru.md)
