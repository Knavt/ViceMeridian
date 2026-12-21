# 🧩 Instalación del Mod de GTA VI (`leonida_tracker.luau`)

Este mod liviano para **VISE (Luau)** conecta tu partida de GTA VI en tiempo real con **Leonida Map** (tanto en la App de Windows como en la App de Android por Wi-Fi).

---

## ⚙️ ¿Qué hace exactamente el mod?

- **GPS en tiempo real (`100 ms`):** lee tus coordenadas y dirección (`PLAYER::PLAYER_PED_ID`, `ENTITY::GET_ENTITY_COORDS`, `ENTITY::GET_ENTITY_HEADING`) y escribe `LEONIDA_POS x y z heading` en `vise.log`.
- **Sincronización bidireccional de Waypoints (`500 ms`):**
  - **Juego → Mapa:** lee el destino activo (`MAP::IS_WAYPOINT_ACTIVE`, `MAP::_GET_WAYPOINT_COORDS`) y registra `LEONIDA_WP x y z` (o `LEONIDA_WP OFF`).
  - **Mapa → Juego:** cuando apretás **🎯 Fijar Destino en el Juego** desde PC o Android, la app genera un comando temporal `leonida_waypoint_cmd.luau` que VISE recarga automáticamente para colocar el destino en el GPS del juego.
- **Reloj del juego (`500 ms`):** lee `CLOCK::GET_CLOCK_HOURS` y `CLOCK::GET_CLOCK_MINUTES` (`LEONIDA_TIME HH MM`) para sincronizar automáticamente la iluminación Día / Atardecer / Noche del mapa 3D.

> **Seguridad y rendimiento:** No modifica archivos originales del juego ni toca tu partida guardada. Solo lee posición, waypoint y hora, y corre con un consumo prácticamente nulo.

---

## 🚀 Opción 1 — Instalación Automática en 1 Clic (Recomendada)

Si usás la **App Nativa de Windows (`Leonida Map - Mapa Interactivo.exe`)**, no hace falta copiar archivos a mano:

1. Abrí **Leonida Map** en tu PC.
2. Pasá el mouse por el botón **Jugar** (abajo a la izquierda) y tocá la **tuerquita** para abrir **Juego y mods**.
3. En la pestaña **Juego**, verificá la carpeta detectada (`vodka-win64`, o `bin` según el port). Si la tenés en otro lado, elegila con **Cambiar**.
4. En la pestaña **Mapa en vivo**, tocá **Instalar**.
   - Copia `leonida_tracker.luau` automáticamente en `vodka-win64\scripts\`.
   - Activa `enable_luau_watch = true` en `vodka-win64\vise.ini` para habilitar los waypoints desde el mapa hacia el juego.
5. Iniciá GTA VI. Al entrar a la partida vas a ver el indicador **`EN VIVO`** en verde.

---

## 🛠️ Opción 2 — Instalación Manual paso a paso

1. **Requisitos:** Tener **VISE** instalado en tu carpeta de GTA VI (`vodka-win64`).
2. **Copiar el script:** Copiá [`leonida_tracker.luau`](leonida_tracker.luau) dentro de:
   ```text
   <Tu carpeta de GTA VI>\vodka-win64\scripts\leonida_tracker.luau
   ```
3. **Habilitar hot-reload en `vise.ini`** (necesario para fijar destinos desde Leonida Map hacia el juego):
   Abrí `<Tu carpeta de GTA VI>\vodka-win64\vise.ini` con cualquier editor de texto y verificá esta línea:
   ```ini
   enable_luau_watch = true
   ```
4. **Probar:** Iniciá GTA VI y abrí **Leonida Map**.

---

## 📲 App del teléfono (`leonida_phone.luau`, opcional)

Una app **Leonida Map** dentro del iFruit del personaje: secretos cerca tuyo, GPS en un toque, Ruta del Portal, categorías y avisos de cercanía. Se sincroniza sola con el mapa de la PC.

- **Desde la app de PC:** **Juego y mods** → pestaña **App del teléfono** → **Instalar en el teléfono**. Copia el script, los datos, las imágenes y las fuentes que necesita.
- **Manual:** copiá a `<Tu carpeta de GTA VI>\vodka-win64\scripts\`:
  - `leonida_phone.luau`
  - la carpeta `lib\` (los `leonida_phone_data_*.luau`)
  - la carpeta `leonida_map\` (`icon.png`, `cats.png`, `ui.png`), y dentro de ella copiá `C:\Windows\Fonts\segoeui.ttf` como `fuente.ttf` y `segoeuib.ttf` como `fuente_bold.ttf`.
- **En el juego:** abrí el teléfono y buscá el ícono **Leonida Map**. Si no aparece, reiniciá el juego una vez.
- **Avisos:** en **Ajustes** del teléfono, **Avisos** se puede poner en Sutiles, Del juego o Apagados.

---

## 🔍 Verificación y Solución de Problemas

- **¿Cómo sé si el mod cargó bien?**
  Abrí `<Tu carpeta de GTA VI>\vodka-win64\vise.log` mientras el juego está abierto. Deberías ver:
  ```text
  leonida_tracker: bidirectional sync active (pos + waypoint + clock)
  LEONIDA_POS ...
  LEONIDA_TIME ...
  ```
- **Veo mi posición pero no se fijan los destinos desde el mapa hacia el juego:**
  Revisá que `enable_luau_watch = true` esté activo en `vise.ini` (sin `#` ni `;` adelante) y reiniciá el juego.
- **En Android no me aparece mi posición en vivo:**
  1. Abrí la app de Windows → tocá **`📱 CELU`** → **`Iniciar Host Wi-Fi`**.
  2. Hacé clic una vez en **`🛡️ Abrir Firewall (1 clic)`** para permitir el puerto `8787` en tu red Wi-Fi.
  3. Asegurate de que tu PC y tu teléfono estén en la misma red Wi-Fi y tocá **`🔄 PC` → `🔎 Buscar PC en Wi-Fi`** en Android.

---

## 🗑️ Desinstalación

- **Desde la app de PC:** **Juego y mods** → pestaña **Mapa en vivo** o **App del teléfono** → **Desinstalar**.
- **Manual (mapa en vivo):** borrá `vodka-win64\scripts\leonida_tracker.luau` (y `leonida_waypoint_cmd.luau` si existiera).
- **Manual (teléfono):** borrá `leonida_phone.luau`, `leonida_phone_sync.luau`, `lib\leonida_phone_data_*.luau` y la carpeta `leonida_map`.
