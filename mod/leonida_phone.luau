-- leonida_phone.luau: app "Leonida Map" para el iFruit de GTA VI (VISE).
-- Generado por "Leonida Phone App/generar_app_telefono.js" (no editar a mano).
--
-- * Agrega el icono de Leonida Map a la pantalla de inicio del telefono.
-- * Al tocarlo abre la app: puntos cercanos, minimapa, GPS, progreso y ajustes.
-- * Avisos de cercania en el juego para coleccionables sin encontrar.
-- * Sincroniza los "encontrados" con la app de PC (Leonida Map - Mapa Interactivo):
--     PC -> juego: leonida_phone_sync.luau emite el evento "leonida:sync".
--     juego -> PC: lineas "LEONIDA_FOUND 1|0 <id>" en vise.log.

local GameUI = require("game_ui")
local PhoneApp = require("phone_app")
local Draw = require("ui_kit_draw")

-- La pantalla del teléfono aclara los colores (los toma como lineales y los vuelve
-- a corregir): se oscurecen antes con esta curva para que se vean como se pidieron.
local SCREEN_GAMMA = 2.2
local gamma_cache = setmetatable({}, { __mode = "k" })
local function G(c)
    if c == nil or SCREEN_GAMMA == 1 then
        return c
    end
    local hit = gamma_cache[c]
    if hit ~= nil then
        return hit
    end
    local out = {
        255 * ((c[1] or 255) / 255) ^ SCREEN_GAMMA,
        255 * ((c[2] or 255) / 255) ^ SCREEN_GAMMA,
        255 * ((c[3] or 255) / 255) ^ SCREEN_GAMMA,
        c[4] or 1,
    }
    gamma_cache[c] = out
    return out
end
local Dg = {}
function Dg.rect(x, y, w, h, c, hd) Draw.rect(x, y, w, h, G(c), hd) end
function Dg.round_rect(x, y, w, h, r, c) Draw.round_rect(x, y, w, h, r, G(c)) end
function Dg.shape(n, x, y, w, h, c, hd) Draw.shape(n, x, y, w, h, G(c), hd) end
function Dg.line(x1, y1, x2, y2, t, c) Draw.line(x1, y1, x2, y2, t, G(c)) end
function Dg.image(p, x, y, w, h, c, uv) Draw.image(p, x, y, w, h, G(c), uv) end
function Dg.text(str, x, y, o)
    local oo = {}
    for k, v in pairs(o or {}) do
        oo[k] = v
    end
    oo.color = G(oo.color)
    return Draw.text(str, x, y, oo)
end

local DATA_VERSION = "5edf2ce24e2df486"
local ICON_PATH = "leonida_map/icon.png"

-- { id, es, en, r, g, b, rare }
local CATS = {
    { "portal", "Portal de Vice City (Subestaciones)", "Vice City Portal (Substations)", 1.000, 0.361, 0.659, true, "Recorré las 12 subestaciones LPL en orden siguiendo la línea rosa. En cada una buscá el tablero eléctrico, cartel o pista del acertijo para avanzar en el misterio del Portal de Vice City.", "I went through the 12 LPL substations in order following the pink line. In each one, look for the electrical panel, sign or puzzle clue to advance in the mystery of the Vice City Portal." },
    { "perdibles", "Perdibles por Capítulo", "Missables by Chapter", 1.000, 0.478, 0.541, true, "Ítem, arma o misión que podés perder si avanzás al siguiente capítulo o terminás la misión sin recogerlo.", "Item, weapon or mission that you can lose if you advance to the next chapter or finish the mission without collecting it." },
    { "armas_unicas", "Armas Únicas", "Unique Weapons", 0.969, 0.788, 0.282, true, "Variante de arma única del compendio de GTA VI. Guardala en tu vehículo o refugio para que no se sobrescriba.", "Single weapon variant from the GTA VI compendium. Keep it in your vehicle or shelter so it doesn't get overwritten." },
    { "saltos", "Saltos Acrobáticos", "Stunt Jumps", 0.969, 0.725, 0.333, false, "Tomá carrera con un auto rápido o moto hacia la rampa marcada y aterrizá prolijo en la zona de caída para completar el Salto Acrobático.", "Race a fast car or motorcycle towards the marked ramp and land neatly in the drop zone to complete the Stunt Jump." },
    { "vuelo", "Bajo el Puente y Vuelo Acrobático", "Under the Bridge & Knife Flights", 0.486, 0.878, 0.957, true, "Volá con un avión ágil o helicóptero atravesando el pasaje bajo el puente o entre los edificios a la altura indicada sin tocar la estructura ni el agua.", "Fly with an agile plane or helicopter crossing the passage under the bridge or between the buildings at the indicated height without touching the structure or the water." },
    { "saltos_base", "Saltos Base (Paracaídas)", "Base Jumps (Parachute)", 0.553, 0.835, 0.984, true, "Subí hasta la azotea o estructura elevada (usá helicóptero o acceso del edificio), equipá el paracaídas y saltá hacia la zona de aterrizaje.", "Climb to the rooftop or elevated structure (use helicopter or building access), equip your parachute, and jump to the landing zone." },
    { "secretos", "Secretos y Easter Eggs", "Secrets & Easter Eggs", 0.894, 0.761, 1.000, true, "Ubicación de Easter Egg o escena oculta (ExCon). Acercate a pie y explorá bien los alrededores en busca de pistas, tallados, códigos o encuentros especiales.", "Easter Egg or hidden scene location (ExCon). Approach on foot and explore the surrounding area for clues, carvings, codes, or special encounters." },
    { "submarino", "Misterios Submarinos y Naufragios", "Underwater Mysteries & Shipwrecks", 0.486, 0.878, 0.957, true, "Llevá equipo de buceo o un sumergible para explorar estos restos bajo el mar. Revisá el fondo y el interior del naufragio buscando botín, tesoros o pistas.", "Bring scuba gear or a submersible to explore these remains under the sea. Search the bottom and interior of the shipwreck looking for loot, treasure or clues." },
    { "pistas", "Pistas, Meteoritos y Eventos", "Clues, Meteorites & Events", 0.847, 0.722, 1.000, true, "Inspeccioná la escena de cerca: según el evento podés sacar foto con Snapmatic, recoger fragmentos de meteorito (vendibles en casas de empeño) o abrir escondites.", "Inspect the scene closely: depending on the event, you can take a photo with Snapmatic, collect meteorite fragments (saleable at pawn shops) or open caches." },
    { "cajas_fuertes", "Cajas Fuertes, Claves y Puertas", "Safes, Codes & Doors", 0.961, 0.820, 0.361, false, "Activá \" Con Clave\" para ver todas las cajas fuertes, puertas, garajes y almacenes con su código exacto. Otros códigos de notas/encargos: 3101 (Yasmani) · 6823 (nota de Jay Norris) · 4124 (casa al otro lado del callejón, arriba 3ra puerta der.) · 7869 (Tyson Kowalski) · 120113 (garaje La Vieja) · 2727 (garaje) · 0420 (código oculto).", "Activate \" With Code\" to see all safes, doors, garages and warehouses with their exact code. Other notes/order codes: 3101 (Yasmani) · 6823 (note from Jay Norris) · 4124 (house across the alley, up 3rd door on the right) · 7869 (Tyson Kowalski) · 120113 (La Vieja garage) · 2727 (garage) · 0420 (hidden code)." },
    { "guaridas", "Guaridas y Bases Criminales", "Hideouts & Criminal Bases", 0.961, 0.545, 0.580, true, "Base controlada por una banda rival. Despejá a los enemigos o infiltrate para saquear el botín de la guarida y desbloquear su vehículo único.", "Base controlled by a rival gang. Clear out enemies or infiltrate to loot the lair's loot and unlock its unique vehicle." },
    { "veh_raros", "Vehículos Únicos (Por Método)", "Unique Vehicles (By Method)", 0.961, 0.835, 0.392, true, "Vehículo único de colección. Verificá la condición abajo: muchos requieren despejar la guarida, activar el evento ExCon/callejero o pasar en determinado horario.", "Unique collector's vehicle. Check the condition below: many require clearing the hideout, activating the ExCon/street event, or passing at a certain time." },
    { "pesca_caza", "Pesca, Caza y Legendarios", "Fishing, Hunting & Legendary", 0.596, 0.894, 0.816, true, "Llevá caña de pescar (en puntos de pesca) o rifle de caza (en reservas) para capturar especies de la zona y completar el registro de fauna.", "Bring a fishing rod (in fishing spots) or a hunting rifle (in reserves) to capture species in the area and complete the fauna record." },
    { "atms", "Cajeros Automáticos (ATM)", "ATMs", 0.690, 0.910, 0.737, false, "Acercate al cajero automático para depositar o retirar efectivo de tu cuenta.", "Go to the ATM to deposit or withdraw cash from your account." },
    { "arcades", "Máquinas Arcade", "Arcade Machines", 0.839, 0.722, 1.000, true, "Entrá al local y acercate al gabinete arcade para jugar el minijuego retro.", "Enter the store and approach the arcade cabinet to play the retro minigame." },
    { "misiones", "Misiones e Historia", "Missions & Story", 0.961, 0.812, 0.278, false, "Punto de inicio de misión de historia o encuentro secundario. Si todavía no aparece en el juego, avanzá en la historia principal o probá otro horario.", "Starting point for story mission or side encounter. If it still doesn't appear in the game, progress through the main story or try another time slot." },
}

-- { id, categoria, x, y, z, nombre_es, nombre_en? }
-- Los puntos viven en scripts/lib/leonida_phone_data_N.luau (VISE limita cada archivo a 256 KB).
local POIS = {}
for _, part in ipairs({ require("leonida_phone_data_1"), require("leonida_phone_data_2"), require("leonida_phone_data_3"), require("leonida_phone_data_4") }) do
    for i = 1, #part do
        POIS[#POIS + 1] = part[i]
    end
end

-- ---------------------------------------------------------------------------
-- Estado
-- ---------------------------------------------------------------------------

local RADII = { 50, 100, 200, 400 }
local ZOOMS = { 120, 300, 700, 1500 }
local SCOPES_ES = { "Coleccionables", "Portales y perdibles", "Todo" }
local SCOPES_EN = { "Collectibles", "Portals & missables", "Everything" }
local LANGS = { "Español", "English" }

local S = {
    lang = "es",
    found = {},
    pending = {},
    alerts = true,
    alert_style = 1,
    radius_idx = 2,
    scope_idx = 1,
    zoom_idx = 2,
    follow = true,
    arrive = true,
}

local ID_INDEX = {}
local CAT_TOTAL = {}
for i = 1, #POIS do
    local p = POIS[i]
    ID_INDEX[p[1]] = i
    CAT_TOTAL[p[2]] = (CAT_TOTAL[p[2]] or 0) + 1
end

local px, py, pz, ph = 0.0, 0.0, 0.0, 0.0
local have_pos = false

local tile_id = nil
local tile_retry = 0.0
local sync_requested = false
local incoming_sync = nil
local sync_seen = false

local mode = "home"
local list_scroll = 0
local detail_poi = nil
local nearest = {}
local map_points = {}
local notified = {}
local last_alert_at = -100.0
local clock = 0.0
local pos_timer = 0.0
local near_timer = 0.0
local alert_timer = 0.0
local overlay_token = 7351

local function T(es, en)
    if S.lang == "en" then
        return en
    end
    return es
end

local function cat_name(ci)
    local c = CATS[ci]
    if c == nil then
        return "?"
    end
    if S.lang == "en" then
        return c[3]
    end
    return c[2]
end

local function poi_name(p)
    if S.lang == "en" and p[7] ~= nil then
        return p[7]
    end
    return p[6]
end

-- Recorta por caracteres (UTF-8), no por bytes, para no partir tildes ni la eñe.
local function short(text, max)
    local U = rawget(_G, "utf8")
    local ok, n = false, nil
    if U ~= nil then
        ok, n = pcall(U.len, text)
    end
    if not ok or n == nil then
        -- Sin utf8 (VISE): recortar por bytes sin partir un caracter multibyte.
        if string.len(text) <= max then
            return text
        end
        local cut = max - 2
        while cut > 1 do
            local b = string.byte(text, cut + 1)
            if b == nil or b < 128 or b >= 192 then
                break
            end
            cut = cut - 1
        end
        return string.sub(text, 1, cut) .. ".."
    end
    if n <= max then
        return text
    end
    local cut = U.offset(text, max - 1)
    if cut == nil then
        return text
    end
    return string.sub(text, 1, cut - 1) .. ".."
end

-- ---------------------------------------------------------------------------
-- Guardado (vise.storage, maximo 64 KiB: se guardan indices, no ids)
-- ---------------------------------------------------------------------------

local function save_state()
    local parts = {}
    for i = 1, #POIS do
        if S.found[POIS[i][1]] then
            parts[#parts + 1] = tostring(i)
        end
    end
    local pend = {}
    for id, v in pairs(S.pending) do
        local i = ID_INDEX[id]
        if i ~= nil then
            pend[#pend + 1] = tostring(i) .. (v and "=1" or "=0")
        end
    end
    pcall(function()
        vise.storage.set("data_version", DATA_VERSION)
        vise.storage.set("found_idx", table.concat(parts, ","))
        vise.storage.set("pending_idx", table.concat(pend, ","))
        vise.storage.set("lang", S.lang)
        vise.storage.set("alerts", S.alerts)
        vise.storage.set("alert_style", S.alert_style)
        vise.storage.set("radius_idx", S.radius_idx)
        vise.storage.set("scope_idx", S.scope_idx)
        vise.storage.set("zoom_idx", S.zoom_idx)
        vise.storage.set("follow", S.follow)
        vise.storage.set("arrive", S.arrive)
    end)
end

local function load_state()
    local ok = pcall(function()
        if vise.storage.get("data_version") == DATA_VERSION then
            local f = vise.storage.get("found_idx")
            if type(f) == "string" then
                for s in string.gmatch(f, "%d+") do
                    local p = POIS[tonumber(s)]
                    if p ~= nil then
                        S.found[p[1]] = true
                    end
                end
            end
            local pend = vise.storage.get("pending_idx")
            if type(pend) == "string" then
                for s, v in string.gmatch(pend, "(%d+)=(%d)") do
                    local p = POIS[tonumber(s)]
                    if p ~= nil then
                        S.pending[p[1]] = (v == "1")
                    end
                end
            end
        end
        local l = vise.storage.get("lang")
        if l == "es" or l == "en" then
            S.lang = l
        end
        local a = vise.storage.get("alerts")
        if type(a) == "boolean" then
            S.alerts = a
        end
        local st = vise.storage.get("alert_style")
        if st == 1 or st == 2 then
            S.alert_style = st
        end
        local r = vise.storage.get("radius_idx")
        if type(r) == "number" and RADII[r] ~= nil then
            S.radius_idx = r
        end
        local sc = vise.storage.get("scope_idx")
        if type(sc) == "number" and SCOPES_ES[sc] ~= nil then
            S.scope_idx = sc
        end
        local fo = vise.storage.get("follow")
        if type(fo) == "boolean" then
            S.follow = fo
        end
        local ar = vise.storage.get("arrive")
        if type(ar) == "boolean" then
            S.arrive = ar
        end
        local z = vise.storage.get("zoom_idx")
        if type(z) == "number" and ZOOMS[z] ~= nil then
            S.zoom_idx = z
        end
    end)
    if not ok then
        vise.log("leonida_phone: no se pudo leer el guardado")
    end
end

load_state()

-- ---------------------------------------------------------------------------
-- Encontrados y sincronizacion con la PC
-- ---------------------------------------------------------------------------

local function set_found(id, value, from_phone)
    if value then
        S.found[id] = true
    else
        S.found[id] = nil
    end
    if from_phone then
        S.pending[id] = value
        vise.log("LEONIDA_FOUND " .. (value and "1 " or "0 ") .. id)
    end
    save_state()
end

local function apply_sync(payload)
    if type(payload.lang) == "string" and (payload.lang == "es" or payload.lang == "en") then
        S.lang = payload.lang
    end
    if type(payload.found) ~= "string" then
        save_state()
        return
    end
    local incoming = {}
    for id in string.gmatch(payload.found, "[^,]+") do
        incoming[id] = true
    end
    S.found = {}
    for id in pairs(incoming) do
        if ID_INDEX[id] ~= nil then
            S.found[id] = true
        end
    end
    -- Cambios hechos en el telefono que la PC todavia no tiene: se conservan
    -- y se vuelven a informar (por si la app de PC estaba cerrada).
    for id, v in pairs(S.pending) do
        local pc_has = incoming[id] == true
        if pc_has == v then
            S.pending[id] = nil
        else
            if v then
                S.found[id] = true
            else
                S.found[id] = nil
            end
            vise.log("LEONIDA_FOUND " .. (v and "1 " or "0 ") .. id)
        end
    end
    save_state()
end

if type(vise.events) == "table" and type(vise.events.on) == "function" then
    vise.events.on("leonida:sync", function(payload)
        if type(payload) == "table" then
            incoming_sync = payload
        end
    end)
end

-- ---------------------------------------------------------------------------
-- Posicion, distancias y GPS
-- ---------------------------------------------------------------------------

local function read_player()
    if not vise.native.available() then
        return
    end
    local ok, ped = pcall(vise.native.call, "PLAYER::PLAYER_PED_ID", "->h")
    if not ok or not vise.native.handle_valid(ped) then
        return
    end
    local ok_c, x, y, z = pcall(vise.native.call, "ENTITY::GET_ENTITY_COORDS", "h,b->v3", ped, true)
    if ok_c and type(x) == "number" and (x ~= 0 or y ~= 0) then
        px, py, pz = x, y, z
        have_pos = true
    end
    -- GTA VI 1.0.2.1 devuelve el heading en radianes (antihorario desde el norte).
    local ok_h, h = pcall(vise.native.call, "ENTITY::GET_ENTITY_HEADING", "h->f32", ped)
    if ok_h and type(h) == "number" then
        ph = h
    end
end

local CARD_ES = { "N", "NE", "E", "SE", "S", "SO", "O", "NO" }
local CARD_EN = { "N", "NE", "E", "SE", "S", "SW", "W", "NW" }

local function dist_text(p)
    local dx = p[3] - px
    local dy = p[4] - py
    local d = math.sqrt(dx * dx + dy * dy)
    local deg = math.deg(math.atan2(dx, dy)) % 360
    local idx = math.floor((deg + 22.5) / 45) % 8 + 1
    local card = S.lang == "en" and CARD_EN[idx] or CARD_ES[idx]
    local dtxt
    if d >= 1000 then
        dtxt = string.format("%.1f km", d / 1000)
    else
        dtxt = string.format("%d m", math.floor(d + 0.5))
    end
    return dtxt .. " " .. card, d
end

local function in_scope(ci, scope_idx)
    local c = CATS[ci]
    if c == nil then
        return false
    end
    if scope_idx == 3 then
        return true
    end
    if scope_idx == 2 then
        return c[1] == "portal" or c[1] == "perdibles"
    end
    return c[7] == true
end

-- Aviso sutil propio: una tarjetita chica a la derecha que entra, queda unos
-- segundos y se va. Lo dibuja draw_chip() desde el HUD.
local CHIP_TIME = 5.0
local chip = nil

local function show_chip(kind, p, line2, extra)
    chip = { kind = kind, p = p, line2 = line2, extra = extra or 0, born = clock }
end

local function toast(text)
    local ok, id = pcall(GameUI.notice, "toast", "Leonida Map", text)
    if ok and id ~= nil and id ~= false then
        return
    end
    pcall(GameUI.hint, "Leonida Map", text, 5)
end

local function set_waypoint(p, quiet)
    if not vise.native.available() then
        return false
    end
    -- ABI 1.0.2.1: f32,f32,f32,i32 sin empaquetar (nunca v3).
    local ok = pcall(vise.native.call, "HUD::_SET_NEW_WAYPOINT_AT_COORD", "f32,f32,f32,i32->", p[3], p[4], p[5], 0)
    if ok and not quiet then
        toast(T("Destino en el GPS: ", "GPS waypoint: ") .. poi_name(p))
    end
    return ok
end

local function clear_waypoint()
    if not vise.native.available() then
        return
    end
    pcall(vise.native.call, "MAP::SET_WAYPOINT_OFF", "->")
    pcall(vise.native.call, "MAP::CLEAR_GPS_PLAYER_WAYPOINT", "->")
    toast(T("Destino quitado del GPS", "GPS waypoint cleared"))
end

local function compute_nearest()
    local best = {}
    local R = ZOOMS[S.zoom_idx] * 1.5
    local pts = {}
    for i = 1, #POIS do
        local p = POIS[i]
        local dx = p[3] - px
        local dy = p[4] - py
        local d2 = dx * dx + dy * dy
        if not S.found[p[1]] and in_scope(p[2], S.scope_idx) then
            if #best < 6 or d2 < best[#best][2] then
                local pos = #best + 1
                for k = 1, #best do
                    if d2 < best[k][2] then
                        pos = k
                        break
                    end
                end
                table.insert(best, pos, { p, d2 })
                if #best > 6 then
                    table.remove(best)
                end
            end
        end
        if math.abs(dx) < R and math.abs(dy) < R then
            pts[#pts + 1] = p
        end
    end
    nearest = best
    map_points = pts
end

local function nearest_unfound_any()
    local bp, bd = nil, math.huge
    for i = 1, #POIS do
        local p = POIS[i]
        if not S.found[p[1]] and in_scope(p[2], S.scope_idx) then
            local dx = p[3] - px
            local dy = p[4] - py
            local d2 = dx * dx + dy * dy
            if d2 < bd then
                bp, bd = p, d2
            end
        end
    end
    return bp
end

-- ---------------------------------------------------------------------------
-- Avisos de cercania
-- ---------------------------------------------------------------------------

local function check_alerts()
    if not S.alerts or not have_pos then
        return
    end
    local radius = RADII[S.radius_idx]
    local forget = radius * 2 + 50
    local cand, cand_d = nil, math.huge
    local others = 0
    for i = 1, #POIS do
        local p = POIS[i]
        local dx = p[3] - px
        local dy = p[4] - py
        if math.abs(dx) < forget and math.abs(dy) < forget then
            local d = math.sqrt(dx * dx + dy * dy)
            if d > forget then
                notified[p[1]] = nil
            elseif d <= radius and not notified[p[1]] and not S.found[p[1]] and in_scope(p[2], S.scope_idx) then
                others = others + 1
                if d < cand_d then
                    cand, cand_d = p, d
                end
            end
        elseif notified[p[1]] then
            notified[p[1]] = nil
        end
    end
    -- Con muchos puntos juntos: uno solo por vez, más espaciado, y el resto como "+N".
    local gap = S.alert_style == 1 and 12.0 or 20.0
    if cand ~= nil and clock - last_alert_at > gap then
        notified[cand[1]] = true
        last_alert_at = clock
        local txt = dist_text(cand)
        if S.alert_style == 1 then
            show_chip("near", cand, txt, others - 1)
        else
            toast(T("Cerca: ", "Nearby: ") .. short(poi_name(cand), 40) .. " - " .. txt)
        end
    end
end

-- ---------------------------------------------------------------------------
-- Guías, siguiente punto, ruta del Portal, llegada y sesión
-- ---------------------------------------------------------------------------

local PORTAL_CI = nil
for ci = 1, #CATS do
    if CATS[ci][1] == "portal" then
        PORTAL_CI = ci
    end
end

-- Descripción del punto (p[8] español, p[9] inglés) y guía de la categoría.
local function poi_desc(p)
    if S.lang == "en" and p[9] ~= nil then
        return p[9]
    end
    return p[8]
end

local function cat_guide(ci)
    local c = CATS[ci]
    if c == nil then
        return nil
    end
    if S.lang == "en" and c[9] ~= nil then
        return c[9]
    end
    return c[8]
end

local function d2_from(p, x, y)
    local dx = p[3] - x
    local dy = p[4] - y
    return dx * dx + dy * dy
end

-- Paso del Portal más bajo que falta.
local function next_portal()
    if PORTAL_CI == nil then
        return nil
    end
    local best = nil
    for i = 1, #POIS do
        local p = POIS[i]
        if p[2] == PORTAL_CI and not S.found[p[1]] and p[11] ~= nil then
            if best == nil or p[11] < best[11] then
                best = p
            end
        end
    end
    return best
end

-- Los más cercanos sin encontrar de una categoría (el Portal, en orden de pasos).
local function nearest_in_category(ci, n)
    local list = {}
    for i = 1, #POIS do
        local p = POIS[i]
        if p[2] == ci and not S.found[p[1]] then
            list[#list + 1] = p
        end
    end
    if ci == PORTAL_CI then
        table.sort(list, function(a, b)
            return (a[11] or 99) < (b[11] or 99)
        end)
    else
        table.sort(list, function(a, b)
            return d2_from(a, px, py) < d2_from(b, px, py)
        end)
    end
    while #list > n do
        table.remove(list)
    end
    return list
end

-- El que sigue después de encontrar p: el próximo paso del Portal, o el más
-- cercano a p de su misma categoría.
local function next_in_category(p)
    if p[2] == PORTAL_CI then
        return next_portal()
    end
    local best, bd = nil, math.huge
    for i = 1, #POIS do
        local q = POIS[i]
        if q[2] == p[2] and q[1] ~= p[1] and not S.found[q[1]] then
            local d = d2_from(q, p[3], p[4])
            if d < bd then
                best, bd = q, d
            end
        end
    end
    return best
end

-- Sesión: lo encontrado desde que arrancó el juego (en el teléfono o en la PC).
local session_found = {}
local session_seen = {}
local function note_session(p)
    if p == nil or session_seen[p[1]] then
        return
    end
    session_seen[p[1]] = true
    session_found[#session_found + 1] = p[1]
end

-- Aviso al llegar: a menos de ARRIVE_DIST de un punto sin encontrar.
local ARRIVE_DIST = 15
local ARRIVE_FORGET = 40
local arrived = nil
local arrive_told = {}

local function check_arrival()
    if not S.arrive or not have_pos then
        return
    end
    if arrived ~= nil then
        local d = math.sqrt(d2_from(arrived, px, py))
        if d > ARRIVE_FORGET or S.found[arrived[1]] then
            arrive_told[arrived[1]] = nil
            arrived = nil
        else
            return
        end
    end
    local best, bd = nil, ARRIVE_DIST * ARRIVE_DIST
    for i = 1, #POIS do
        local p = POIS[i]
        local dx = p[3] - px
        if dx < ARRIVE_DIST and dx > -ARRIVE_DIST then
            local d = d2_from(p, px, py)
            if d <= bd and not S.found[p[1]] and in_scope(p[2], S.scope_idx) and math.abs((p[5] or pz) - pz) < 12 then
                best, bd = p, d
            end
        end
    end
    if best ~= nil then
        arrived = best
        if not arrive_told[best[1]] then
            arrive_told[best[1]] = true
            if S.alert_style == 1 then
                show_chip("arrive", best, T("Llegaste · marcalo en Leonida Map", "You're here · mark it in Leonida Map"))
            else
                toast(T("Llegaste a ", "You reached ") .. short(poi_name(best), 40)
                    .. T(". Abrí Leonida Map para marcarlo.", ". Open Leonida Map to mark it."))
            end
        end
    end
end

-- ---------------------------------------------------------------------------
-- La app (pantallas)
-- ---------------------------------------------------------------------------

local BRAND = { 1.00, 0.36, 0.66, 1.00 }

local app = PhoneApp.create_app({
    id = "leonida_map",
    title = "Leonida Map",
    subtitle = "",
    theme = {
        bg = { 0.04, 0.04, 0.07, 0.97 },
        header_bg = { 0.09, 0.07, 0.13, 0.98 },
        accent = BRAND,
        row_bg = { 0.10, 0.10, 0.15, 0.92 },
        row_selected = { 0.24, 0.12, 0.22, 0.98 },
    },
    rows = {},
})

local function count_found()
    local n = 0
    for _ in pairs(S.found) do
        n = n + 1
    end
    return n
end

local function update_subtitle()
    app.subtitle = string.format(T("%d de %d encontrados", "%d of %d found"), count_found(), #POIS)
end

local build_rows

-- Navegación: cada pantalla nueva guarda la anterior; Volver la recupera.
local nav_stack = {}
local cat_view = nil -- categoría abierta en "Categorías"
local info_pages = {} -- texto de "Cómo conseguirlo" partido en páginas
local info_page = 1

local function nav_push(new_mode)
    nav_stack[#nav_stack + 1] = { mode = mode, selected = app.selected, scroll = list_scroll, poi = detail_poi, cat = cat_view }
    mode = new_mode
    app.selected = 1
    list_scroll = 0
end

local function go_home()
    nav_stack = {}
    mode = "home"
    detail_poi = nil
    cat_view = nil
    app.selected = 1
    list_scroll = 0
    build_rows()
end

-- Vuelve a la pantalla anterior; false si ya estaba en el inicio.
local function go_back()
    local prev = table.remove(nav_stack)
    if prev == nil then
        if mode == "home" then
            return false
        end
        go_home()
        return true
    end
    mode = prev.mode
    detail_poi = prev.poi
    cat_view = prev.cat
    build_rows()
    app.selected = prev.selected
    list_scroll = prev.scroll
    if app.selected > #app.rows then
        app.selected = 1
    end
    return true
end

local function open_detail(p)
    nav_push("detail")
    detail_poi = p
    build_rows()
end

local function open_category(ci)
    nav_push("catlist")
    cat_view = ci
    build_rows()
end

-- Parte un texto en páginas que entren en la pantalla (el juego dibuja 360 sprites por cuadro).
local PAGE_CHARS = 190
local function paginate(text)
    local pages = {}
    local cur = ""
    for word in string.gmatch(text, "%S+") do
        local cand = (cur == "") and word or (cur .. " " .. word)
        if string.len(cand) > PAGE_CHARS and cur ~= "" then
            pages[#pages + 1] = cur
            cur = word
        else
            cur = cand
        end
    end
    if cur ~= "" then
        pages[#pages + 1] = cur
    end
    if #pages == 0 then
        pages[1] = T("Sin datos para este punto.", "No details for this point.")
    end
    return pages
end

local function open_info(p)
    local parts = {}
    local d = poi_desc(p)
    if d ~= nil then
        parts[#parts + 1] = d
    end
    local g = cat_guide(p[2])
    if g ~= nil then
        parts[#parts + 1] = g
    end
    info_pages = paginate(table.concat(parts, " "))
    info_page = 1
    nav_push("info")
    detail_poi = p
    build_rows()
end

-- Marca o desmarca desde el teléfono, con "seguir al siguiente".
local function toggle_found(p)
    local now_found = not (S.found[p[1]] == true)
    set_found(p[1], now_found, true)
    if now_found then
        note_session(p)
        if arrived ~= nil and arrived[1] == p[1] then
            arrived = nil
        end
        local nxt = S.follow and next_in_category(p) or nil
        if nxt ~= nil then
            set_waypoint(nxt, true)
            toast(T("Encontrado. Siguiente: ", "Found. Next: ") .. poi_name(nxt))
        else
            toast(T("Encontrado: ", "Found: ") .. poi_name(p))
        end
    end
    compute_nearest()
    update_subtitle()
    build_rows()
end

local function poi_row(p, extra)
    local txt = dist_text(p)
    return {
        kind = "action",
        label = poi_name(p),
        detail = extra and (txt .. "  " .. extra) or txt,
        poi = p,
        on_select = function()
            open_detail(p)
        end,
    }
end

local function home_rows()
    local rows = {}
    -- Llegaste a un punto: marcarlo con un botón.
    if arrived ~= nil and not S.found[arrived[1]] then
        local p = arrived
        rows[#rows + 1] = { kind = "header", label = T("Estás acá", "You are here") }
        rows[#rows + 1] = {
            kind = "action",
            label = poi_name(p),
            detail = T("A: marcar encontrado", "A: mark as found"),
            poi = p,
            on_select = function()
                toggle_found(p)
            end,
        }
    end
    rows[#rows + 1] = { kind = "header", label = T("Cerca tuyo", "Near you") }
    if not have_pos then
        rows[#rows + 1] = { kind = "info", label = T("Esperando tu posición...", "Waiting for your position...") }
    elseif #nearest == 0 then
        rows[#rows + 1] = { kind = "info", label = T("No queda nada por encontrar", "Nothing left to find") }
    end
    for k = 1, math.min(4, #nearest) do
        rows[#rows + 1] = poi_row(nearest[k][1])
    end
    rows[#rows + 1] = { kind = "header", label = T("Acciones", "Actions") }
    local portal = next_portal()
    rows[#rows + 1] = {
        kind = "action",
        label = T("Ruta del Portal", "Portal route"),
        detail = portal ~= nil and (T("Paso ", "Step ") .. tostring(portal[11] or "?") .. "/12") or T("Completa", "Done"),
        ci = PORTAL_CI,
        on_select = function()
            if portal ~= nil then
                open_detail(portal)
            else
                toast(T("Ya hiciste los 12 pasos del Portal", "You finished all 12 Portal steps"))
            end
        end,
    }
    rows[#rows + 1] = {
        kind = "action",
        label = T("Categorías", "Categories"),
        detail = tostring(count_found()) .. "/" .. tostring(#POIS),
        on_select = function()
            nav_push("cats")
            build_rows()
        end,
    }
    rows[#rows + 1] = {
        kind = "action",
        label = T("GPS al más cercano", "GPS to nearest"),
        on_select = function()
            local p = nearest_unfound_any()
            if p ~= nil then
                set_waypoint(p)
            end
        end,
    }
    rows[#rows + 1] = {
        kind = "action",
        label = T("Quitar destino", "Clear waypoint"),
        on_select = clear_waypoint,
    }
    rows[#rows + 1] = { kind = "header", label = T("Esta sesión", "This session") }
    if #session_found == 0 then
        rows[#rows + 1] = { kind = "info", label = T("Todavía no encontraste nada en esta sesión.", "Nothing found yet this session.") }
    else
        local last = POIS[ID_INDEX[session_found[#session_found]] or 0]
        local n = #session_found
        local head = (S.lang == "en") and (n .. (n == 1 and " found" or " found"))
            or (n .. (n == 1 and " encontrado" or " encontrados"))
        rows[#rows + 1] = {
            kind = "info",
            label = head .. (last ~= nil and (T(". Último: ", ". Last: ") .. poi_name(last)) or ""),
        }
    end
    rows[#rows + 1] = { kind = "header", label = T("Ajustes", "Settings") }
    rows[#rows + 1] = {
        kind = "choice",
        label = T("Avisos", "Alerts"),
        choices = S.lang == "en" and { "Subtle", "Game notice", "Off" } or { "Sutiles", "Del juego", "Apagados" },
        value = S.alerts and S.alert_style or 3,
        on_change = function(v)
            v = math.floor(v)
            if v == 3 then
                S.alerts = false
                chip = nil
            else
                S.alerts = true
                S.alert_style = v
            end
            save_state()
        end,
    }
    local radii = {}
    for i = 1, #RADII do
        radii[i] = RADII[i] .. " m"
    end
    rows[#rows + 1] = {
        kind = "choice",
        label = T("Distancia", "Distance"),
        choices = radii,
        value = S.radius_idx,
        on_change = function(v)
            S.radius_idx = math.floor(v)
            save_state()
        end,
    }
    rows[#rows + 1] = {
        kind = "choice",
        label = T("Mostrar", "Show"),
        choices = S.lang == "en" and SCOPES_EN or SCOPES_ES,
        value = S.scope_idx,
        on_change = function(v)
            S.scope_idx = math.floor(v)
            notified = {}
            save_state()
            compute_nearest()
        end,
    }
    rows[#rows + 1] = {
        kind = "toggle",
        label = T("Seguir al siguiente", "Follow to next"),
        value = S.follow,
        on_change = function(v)
            S.follow = v == true
            save_state()
        end,
    }
    rows[#rows + 1] = {
        kind = "toggle",
        label = T("Aviso al llegar", "Arrival notice"),
        value = S.arrive,
        on_change = function(v)
            S.arrive = v == true
            if not S.arrive then
                arrived = nil
            end
            save_state()
        end,
    }
    rows[#rows + 1] = {
        kind = "choice",
        label = T("Idioma", "Language"),
        choices = LANGS,
        value = S.lang == "en" and 2 or 1,
        on_change = function(v)
            S.lang = (math.floor(v) == 2) and "en" or "es"
            save_state()
            build_rows()
        end,
    }
    return rows
end

local function detail_rows(p)
    local rows = {}
    local is_found = S.found[p[1]] == true
    rows[#rows + 1] = {
        kind = "action",
        label = T("Poner en el GPS", "Set GPS waypoint"),
        on_select = function()
            set_waypoint(p)
        end,
    }
    rows[#rows + 1] = {
        kind = "action",
        label = is_found and T("Desmarcar", "Unmark") or T("Marcar encontrado", "Mark as found"),
        on_select = function()
            toggle_found(p)
        end,
    }
    rows[#rows + 1] = {
        kind = "action",
        label = T("Cómo conseguirlo", "How to get it"),
        on_select = function()
            open_info(p)
        end,
    }
    rows[#rows + 1] = { kind = "action", label = T("Volver", "Back"), on_select = go_back }
    return rows
end

local function cats_rows()
    local per = {}
    for id in pairs(S.found) do
        local i = ID_INDEX[id]
        if i ~= nil then
            local ci = POIS[i][2]
            per[ci] = (per[ci] or 0) + 1
        end
    end
    local rows = {}
    for ci = 1, #CATS do
        if (CAT_TOTAL[ci] or 0) > 0 then
            rows[#rows + 1] = {
                kind = "action",
                label = cat_name(ci),
                detail = tostring(per[ci] or 0) .. "/" .. tostring(CAT_TOTAL[ci]),
                ci = ci,
                on_select = function()
                    open_category(ci)
                end,
            }
        end
    end
    return rows
end

local function catlist_rows(ci)
    local rows = {}
    rows[#rows + 1] = { kind = "header", label = cat_name(ci) }
    if not have_pos then
        rows[#rows + 1] = { kind = "info", label = T("Esperando tu posición...", "Waiting for your position...") }
        return rows
    end
    local list = nearest_in_category(ci, 8)
    if #list == 0 then
        rows[#rows + 1] = { kind = "info", label = T("Encontraste todos los de esta categoría.", "You found everything in this category.") }
    end
    for _, p in ipairs(list) do
        local step = p[11] and ("#" .. tostring(p[11])) or nil
        rows[#rows + 1] = poi_row(p, step)
    end
    return rows
end

build_rows = function()
    update_subtitle()
    local sel = app.selected
    if mode == "detail" and detail_poi ~= nil then
        app:set_rows(detail_rows(detail_poi))
    elseif mode == "info" then
        app:set_rows({ { kind = "action", label = T("Volver", "Back"), on_select = go_back } })
    elseif mode == "cats" then
        app:set_rows(cats_rows())
    elseif mode == "catlist" and cat_view ~= nil then
        app:set_rows(catlist_rows(cat_view))
    else
        app:set_rows(home_rows())
    end
    if sel >= 1 and sel <= #app.rows then
        local r = app.rows[sel]
        if r.kind ~= "header" and r.kind ~= "info" then
            app.selected = sel
        end
    end
end

-- ---------------------------------------------------------------------------
-- Panel propio (VISE no dibuja dentro del vidrio del teléfono: es una capa
-- encima del juego). Se dibuja a la derecha, con nuestro estilo y letra grande.
-- ---------------------------------------------------------------------------

local FONT_PATH = "leonida_map/fuente.ttf"
local FONT_BOLD_PATH = "leonida_map/fuente_bold.ttf"
local fonts = { scale = 0, body = nil, small = nil, title = nil, bold = nil }

local function ui_scale()
    local vw, vh = vise.ui.viewport_size()
    if type(vh) ~= "number" or vh <= 0 then
        return 1.0, 1920, 1080
    end
    local s = vh / 1080
    if s < 0.75 then
        s = 0.75
    elseif s > 2.2 then
        s = 2.2
    end
    return s, vw, vh
end

local function ensure_fonts(s)
    if math.abs(fonts.scale - s) < 0.01 and fonts.body ~= nil then
        return
    end
    fonts.scale = s
    local function load(path, px)
        local ok, id = pcall(vise.ui.load_font, path, math.floor(px + 0.5))
        if ok and type(id) == "number" then
            return id
        end
        return nil
    end
    fonts.body = load(FONT_PATH, 19 * s)
    fonts.small = load(FONT_PATH, 15 * s)
    fonts.bold = load(FONT_BOLD_PATH, 19 * s) or fonts.body
    fonts.title = load(FONT_BOLD_PATH, 25 * s) or fonts.bold
end

local function text(x, y, str, c, font, alpha)
    vise.ui.draw_text(x, y, str, c[1], c[2], c[3], alpha or c[4] or 1, font)
end

local function text_w(str, font, fallback_px)
    local ok, w = pcall(vise.ui.measure_text, str, font)
    if ok and type(w) == "number" and w > 0 then
        return w
    end
    return string.len(str) * fallback_px
end

local C_TEXT = { 0.95, 0.95, 0.98, 1 }
local C_MUTED = { 0.66, 0.66, 0.74, 1 }
local C_DIM = { 0.45, 0.45, 0.52, 1 }

local function fit(str, font, max_w, px)
    if text_w(str, font, px) <= max_w then
        return str
    end
    local n = string.len(str)
    local lo = 1
    while n > lo do
        n = n - 1
        local candidate = short(str, n)
        if text_w(candidate, font, px) <= max_w then
            return candidate
        end
    end
    return ".."
end

-- Parte un texto en hasta dos líneas que entren en max_w.
local function wrap2(str, font, max_w, px)
    if text_w(str, font, px) <= max_w then
        return str, nil
    end
    local best = nil
    local pos = 1
    while true do
        local i = string.find(str, " ", pos, true)
        if i == nil then
            break
        end
        if text_w(string.sub(str, 1, i - 1), font, px) <= max_w then
            best = i
        else
            break
        end
        pos = i + 1
    end
    if best == nil then
        return fit(str, font, max_w, px), nil
    end
    return string.sub(str, 1, best - 1), fit(string.sub(str, best + 1), font, max_w, px)
end

local function draw_minimap(bx, by, bw, bh, s)
    local cx = bx + bw / 2
    local cy = by + bh / 2
    local R = ZOOMS[S.zoom_idx]
    local half = math.min(bw, bh) / 2 - 10 * s
    local scale = half / R
    local sn = math.sin(ph)
    local cs = math.cos(ph)

    vise.ui.draw_rect(bx, by, bw, bh, 0.02, 0.02, 0.04, 0.92, 12 * s)
    vise.ui.draw_rect_outline(cx - half, cy - half, half * 2, half * 2, 1, 1, 1, 0.12, half, 1.2 * s)
    vise.ui.draw_rect_outline(cx - half / 2, cy - half / 2, half, half, 1, 1, 1, 0.08, half / 2, 1.0 * s)

    local dot = 4.5 * s
    for k = 1, #map_points do
        local p = map_points[k]
        local dx = p[3] - px
        local dy = p[4] - py
        -- Vista girada: el frente del jugador siempre hacia arriba.
        local f = -dx * sn + dy * cs
        local r = dx * cs + dy * sn
        local sx = cx + r * scale
        local sy = cy - f * scale
        if (sx - cx) * (sx - cx) + (sy - cy) * (sy - cy) <= (half - dot) * (half - dot) then
            local c = CATS[p[2]]
            if S.found[p[1]] then
                vise.ui.draw_rect(sx - dot / 2, sy - dot / 2, dot, dot, c[4], c[5], c[6], 0.30, dot / 2)
            else
                vise.ui.draw_rect(sx - dot, sy - dot, dot * 2, dot * 2, 0, 0, 0, 0.55, dot)
                vise.ui.draw_rect(sx - dot + 1.5 * s, sy - dot + 1.5 * s, dot * 2 - 3 * s, dot * 2 - 3 * s, c[4], c[5], c[6], 1, dot)
            end
        end
    end

    -- Jugador: flecha rosa hacia arriba.
    local a = 11 * s
    vise.ui.draw_line(cx, cy - a, cx - a * 0.7, cy + a * 0.7, BRAND[1], BRAND[2], BRAND[3], 1, 3 * s)
    vise.ui.draw_line(cx, cy - a, cx + a * 0.7, cy + a * 0.7, BRAND[1], BRAND[2], BRAND[3], 1, 3 * s)
    vise.ui.draw_line(cx - a * 0.7, cy + a * 0.7, cx + a * 0.7, cy + a * 0.7, BRAND[1], BRAND[2], BRAND[3], 1, 3 * s)

    -- Norte.
    local nx = cx + sn * (half - 12 * s)
    local ny = cy - cs * (half - 12 * s)
    vise.ui.draw_rect(nx - 11 * s, ny - 11 * s, 22 * s, 22 * s, 0.1, 0.1, 0.14, 0.95, 11 * s)
    text(nx - 6 * s, ny - 10 * s, "N", C_TEXT, fonts.bold)
    local lbl = T("Radio ", "Radius ") .. R .. " m"
    vise.ui.draw_rect(bx + 8 * s, by + 8 * s, text_w(lbl, fonts.small, 7 * s) + 16 * s, 24 * s, 0.1, 0.1, 0.14, 0.95, 12 * s)
    text(bx + 16 * s, by + 11 * s, lbl, C_MUTED, fonts.small)
end

local function draw_panel()
    local s, vw, vh = ui_scale()
    ensure_fonts(s)
    local W = math.floor(440 * s)
    local H = math.floor(math.min(660 * s, vh * 0.82))
    local x = math.floor(vw - W - 48 * s)
    local y = math.floor((vh - H) / 2)
    local pad = 18 * s

    -- Fondo y borde con el rosa de la marca.
    vise.ui.draw_rect(x + 4 * s, y + 6 * s, W, H, 0, 0, 0, 0.35, 22 * s)
    vise.ui.draw_rect(x, y, W, H, 0.055, 0.045, 0.085, 0.96, 22 * s)
    vise.ui.draw_rect_outline(x, y, W, H, BRAND[1], BRAND[2], BRAND[3], 0.55, 22 * s, 1.6 * s)

    -- Encabezado: icono + título + progreso.
    local icon = 52 * s
    pcall(vise.ui.draw_image, ICON_PATH, x + pad, y + pad, icon, icon, 1, 1, 1, 1)
    local tx = x + pad + icon + 14 * s
    text(tx, y + pad + 2 * s, "Leonida Map", C_TEXT, fonts.title)
    text(tx, y + pad + 31 * s, app.subtitle, C_MUTED, fonts.small)
    local head_bottom = y + pad + icon + 14 * s
    vise.ui.draw_rect(x + pad, head_bottom, W - pad * 2, 2 * s, BRAND[1], BRAND[2], BRAND[3], 0.8, 1)

    -- Pie con los controles.
    local foot_h = 40 * s
    local foot_y = y + H - foot_h
    local hint
    if mode == "map" then
        hint = T("Izq/Der: zoom   Enter: GPS   Retroceso: volver", "Left/Right: zoom   Enter: GPS   Backspace: back")
    else
        hint = T("Flechas: mover   Enter: elegir   Retroceso: volver", "Arrows: move   Enter: select   Backspace: back")
    end
    text(x + pad, foot_y + 10 * s, fit(hint, fonts.small, W - pad * 2, 7 * s), C_DIM, fonts.small)

    local body_x = x + pad
    local body_y = head_bottom + 12 * s
    local body_w = W - pad * 2
    local body_h = foot_y - body_y - 6 * s

    vise.ui.push_clip_rect(x, body_y, W, body_h)
    if mode == "map" then
        draw_minimap(body_x, body_y, body_w, body_h - 36 * s, s)
        local p = nil
        if nearest[1] ~= nil then
            p = nearest[1][1]
        end
        if p ~= nil then
            local d = dist_text(p)
            text(body_x, body_y + body_h - 28 * s, fit(poi_name(p), fonts.body, body_w - 110 * s, 9 * s), C_TEXT, fonts.body)
            local dw = text_w(d, fonts.bold, 9 * s)
            text(body_x + body_w - dw, body_y + body_h - 28 * s, d, BRAND, fonts.bold)
        end
    else
        local row_h = 44 * s
        local hdr_h = 32 * s
        -- Mantener visible la fila elegida.
        local heights = {}
        for i = 1, #app.rows do
            local k = app.rows[i].kind
            if k == "header" then
                heights[i] = hdr_h
            elseif k == "info" then
                local _, l2 = wrap2(app.rows[i].label, fonts.body, body_w - 8 * s, 9 * s)
                heights[i] = l2 and (row_h + 22 * s) or row_h
            else
                heights[i] = row_h
            end
        end
        if app.selected <= list_scroll then
            list_scroll = math.max(0, app.selected - 2)
        end
        while true do
            local used = 0
            for i = list_scroll + 1, app.selected do
                used = used + (heights[i] or row_h)
            end
            if used <= body_h or list_scroll >= app.selected - 1 then
                break
            end
            list_scroll = list_scroll + 1
        end
        local cy = body_y
        for i = list_scroll + 1, #app.rows do
            if cy > body_y + body_h then
                break
            end
            local row = app.rows[i]
            if row.kind == "header" then
                text(body_x + 2 * s, cy + 10 * s, fit(row.label, fonts.bold, body_w - 4 * s, 7 * s), BRAND, fonts.small)
                cy = cy + hdr_h
            elseif row.kind == "info" then
                local l1, l2 = wrap2(row.label, fonts.body, body_w - 8 * s, 9 * s)
                text(body_x + 4 * s, cy + 11 * s, l1, C_TEXT, fonts.body)
                if l2 then
                    text(body_x + 4 * s, cy + 33 * s, l2, C_TEXT, fonts.body)
                end
                cy = cy + heights[i]
            else
                local sel = (i == app.selected)
                if sel then
                    vise.ui.draw_rect(body_x, cy + 2 * s, body_w, row_h - 4 * s, 0.30, 0.12, 0.24, 0.95, 10 * s)
                    vise.ui.draw_rect(body_x, cy + 8 * s, 4 * s, row_h - 16 * s, BRAND[1], BRAND[2], BRAND[3], 1, 2 * s)
                else
                    vise.ui.draw_rect(body_x, cy + 2 * s, body_w, row_h - 4 * s, 0.10, 0.09, 0.15, 0.85, 10 * s)
                end
                local right = row.detail
                if row.kind == "toggle" then
                    right = row.value == true and T("Sí", "On") or "No"
                elseif row.kind == "choice" and row.choices ~= nil and #row.choices > 0 then
                    local idx = type(row.value) == "number" and math.floor(row.value) or 1
                    if idx < 1 or idx > #row.choices then
                        idx = 1
                    end
                    right = "< " .. row.choices[idx] .. " >"
                end
                local rw = 0
                if right ~= nil and right ~= "" then
                    rw = text_w(right, fonts.body, 9 * s)
                    local rc = C_MUTED
                    if row.kind == "toggle" and row.value == true then
                        rc = BRAND
                    elseif sel then
                        rc = C_TEXT
                    end
                    text(body_x + body_w - 14 * s - rw, cy + 11 * s, right, rc, fonts.body)
                end
                local lw = body_w - 30 * s - rw - (rw > 0 and 12 * s or 0)
                text(body_x + 16 * s, cy + 11 * s, fit(row.label, sel and fonts.bold or fonts.body, lw, 9 * s), C_TEXT, sel and fonts.bold or fonts.body)
                cy = cy + row_h
            end
        end
    end
    vise.ui.pop_clip_rect()
end

-- ---------------------------------------------------------------------------
-- Pantalla del teléfono: la app se dibuja en la pantalla real del iFruit.
-- Se pide una pantalla propia (render target), se dibuja con el kit de VISE
-- (ui_kit_draw, sprites del propio juego) y se le presta al teléfono mientras
-- la app está abierta; al cerrar se le devuelve la suya. La forma de poner una
-- pantalla propia en el teléfono la descubrieron vise-trailer y Palmshift, y la
-- usa phone-kit (dazacode); este es código nuestro para lo mismo.
-- Si algo de esto no anda, la app vuelve al panel lateral de arriba.
-- ---------------------------------------------------------------------------

local RT_W, RT_H = 690, 1206
local RT_FORMAT = 28
local WARM_DRAWS = 3
local SETTLE = 0.5
local BLOCK_AFTER = 0.3
-- Controles que el teléfono y el jugador usan, bloqueados mientras la app está abierta.
local BLOCK = {
    0x911CB09E, 0x0DC15ADD, 0x6319DB71, 0x4403F97F, 0xB1DA5574, 0x05CA7C52,
    0xAD7FCC5B, 0x1AF81D9E, 0xA65EBAB4, 0x65F9EC5B, 0x82A9B758, 0xDEB34313,
    0x43DBF61F, 0x37933367, 0xC7B5340A, 0x308588E6, 0x22A3B800, 0x156F7119,
    0xD596CFB0, 0x771D6E13, 0x7C0162C0, 0x4CF871D0,
}
local CATS_PATH = "leonida_map/cats.png"
-- ui.png: tarjeta blanca redondeada (0,0 a 512,96) e ícono de la app (0,128 a 256,384).
-- Una tarjeta es un solo sprite (el juego muestra 360 por cuadro entre todos los scripts).
local UI_PATH = "leonida_map/ui.png"
local UV_CARD = { 0, 0, 1, 96 / 512 }
local UV_ICON = { 0, 128 / 512, 0.5, 384 / 512 }
-- Logo de la marca (pin + LEONIDA MAP / MAPA INTERACTIVO): 468x128 abajo a la izquierda.
local UV_LOGO = { 0, 384 / 512, 468 / 512, 1 }

local use_panel = false -- true: la pantalla del teléfono falló en esta sesión, se usa el panel
local rt = { id = nil, entity = nil, original = nil, attached = false, confirmed = false, draws = 0, restoring = false, settle = nil }
local rt_closing = false
local block_until = 0.0
local opened_at = 0.0
local pics = { cats = nil, ui = nil, tried = false }

local function ncall(name, sig, ...)
    return vise.native.call(name, sig, ...)
end

local function valid(e)
    return type(e) == "string" and vise.native.handle_valid(e)
end

local function handset()
    local ped = ncall("PLAYER::PLAYER_PED_ID", "->h")
    if not valid(ped) then
        return nil
    end
    local model = ncall("MOBILE::_GET_MOBILE_PHONE_MODEL_FOR_PED", "h->u32", ped)
    if type(model) ~= "number" or model == 0 then
        return nil
    end
    for _, native in ipairs({ "ENTITY::_GET_ENTITY_ATTACHED_TO_PED_RIGHT_HAND", "ENTITY::_GET_ENTITY_ATTACHED_TO_PED_LEFT_HAND" }) do
        local e = ncall(native, "h->h", ped)
        if valid(e) and ncall("ENTITY::GET_ENTITY_MODEL", "h->u32", e) == model then
            return e
        end
    end
    return nil
end

local function screen_of(e)
    return ncall("HUD::_GET_ENTITY_RENDER_TARGET_ID", "h,i32->i32", e, 0)
end

local function set_screen(e, id)
    return ncall("GRAPHICS::_UPDATE_RENDER_TARGET_ON_ENTITY", "h,i32,i32->i32", e, 0, id)
end

local function rt_reset()
    rt = { id = nil, entity = nil, original = nil, attached = false, confirmed = false, draws = 0, restoring = false, settle = nil }
end

-- Devuelve la pantalla original al teléfono y libera la nuestra. True cuando terminó.
local function give_back()
    if rt.id == nil then
        return true
    end
    if rt.attached and valid(rt.entity) then
        local now = screen_of(rt.entity)
        if not rt.restoring and (now == rt.id or now == rt.original or type(now) ~= "number" or now <= 0) then
            set_screen(rt.entity, rt.original)
            rt.restoring = true
            now = screen_of(rt.entity)
        end
        if rt.restoring and now ~= rt.original then
            return false
        end
    end
    if rt.settle == nil then
        rt.settle = clock + SETTLE
        return false
    end
    if clock < rt.settle then
        return false
    end
    ncall("GRAPHICS::_DEALLOCATE_RENDER_TARGET", "i32->", rt.id)
    rt_reset()
    return true
end

-- Colores (0-255, alfa 0-1)
local K_BG = { 12, 10, 19, 1 }
local K_CARD = { 27, 23, 40, 1 }
local K_SEL = { 72, 28, 60, 1 }
local K_TEXT = { 244, 244, 250, 1 }
local K_MUTED = { 168, 166, 188, 1 }
local K_DIM = { 112, 110, 132, 1 }
local K_PINK = { 255, 92, 168, 1 }

local function cat_rgb(ci, a)
    local c = CATS[ci]
    if c == nil then
        return { 255, 92, 168, a or 1 }
    end
    return { c[4] * 255, c[5] * 255, c[6] * 255, a or 1 }
end

local function load_pics()
    if pics.tried then
        return
    end
    pics.tried = true
    pics.cats = Draw.picture(CATS_PATH, "leonida_cats_v2")
    pics.ui = Draw.picture(UI_PATH, "leonida_ui_v2")
end

-- Tarjeta redondeada de un solo sprite (sin la imagen, una caja redondeada del kit).
local function card(x, y, w, h, c)
    if pics.ui ~= nil then
        Dg.image(pics.ui, x, y, w, h, c, UV_CARD)
    else
        Dg.round_rect(x, y, w, h, math.min(20, h / 2), c)
    end
end

-- Ícono de la categoría (del atlas de 4x4); sin atlas, un cuadrado del color del pin.
local function cat_icon(ci, x, y, size)
    if pics.cats ~= nil and ci ~= nil and ci >= 1 and ci <= 16 then
        local i = ci - 1
        local u = (i % 4) * 0.25
        local v = math.floor(i / 4) * 0.25
        Dg.image(pics.cats, x, y, size, size, nil, { u, v, u + 0.25, v + 0.25 })
    else
        Dg.round_rect(x, y, size, size, size * 0.22, cat_rgb(ci))
    end
end

-- La letra del juego no trae tildes ni eñe: se dibuja la letra base y la marca
-- encima a mano. Lo que no existe en esa letra pasa a un equivalente simple.
-- marca: 1 aguda, 2 diéresis, 3 virgulilla; mayúscula = true
local MARKS = {
    ["á"] = { "a", 1 }, ["é"] = { "e", 1 }, ["í"] = { "i", 1 }, ["ó"] = { "o", 1 }, ["ú"] = { "u", 1 },
    ["ü"] = { "u", 2 }, ["ñ"] = { "n", 3 },
    ["Á"] = { "A", 1, true }, ["É"] = { "E", 1, true }, ["Í"] = { "I", 1, true }, ["Ó"] = { "O", 1, true },
    ["Ú"] = { "U", 1, true }, ["Ü"] = { "U", 2, true }, ["Ñ"] = { "N", 3, true },
}
local PLAIN = {
    ["—"] = "-", ["–"] = "-", ["·"] = "-", ["•"] = "-", ["…"] = "...", ["¿"] = "", ["¡"] = "",
    ["“"] = '"', ["”"] = '"', ["‘"] = "'", ["’"] = "'", ["à"] = "a", ["è"] = "e", ["ç"] = "c",
}

-- La "í": si la letra del juego trae la i sin punto (ı) se usa esa; si no, la tilde va
-- por encima del punto para que no quede tapada.
local dotless_checked = false
local function check_dotless()
    if dotless_checked then
        return
    end
    dotless_checked = true
    local ok, wd, wq = pcall(function()
        return Draw.measure("ı", 30), Draw.measure("?", 30)
    end)
    if ok and type(wd) == "number" and type(wq) == "number" and wd > 0 and math.abs(wd - wq) > 0.5 then
        MARKS["í"][1] = "ı"
    end
end

-- Parte un texto UTF-8 en caracteres.
local function chars(str)
    local out = {}
    local i, n = 1, string.len(str)
    while i <= n do
        local b = string.byte(str, i)
        local len = 1
        if b >= 0xF0 then
            len = 4
        elseif b >= 0xE0 then
            len = 3
        elseif b >= 0xC0 then
            len = 2
        end
        out[#out + 1] = string.sub(str, i, i + len - 1)
        i = i + len
    end
    return out
end

-- Versión sin marcas (lo que realmente se escribe con la letra del juego).
local function base_text(str)
    check_dotless()
    local out = {}
    for _, ch in ipairs(chars(str)) do
        local m = MARKS[ch]
        if m ~= nil then
            out[#out + 1] = m[1]
        elseif PLAIN[ch] ~= nil then
            out[#out + 1] = PLAIN[ch]
        else
            out[#out + 1] = ch
        end
    end
    return table.concat(out)
end

local function tmeasure(str, size, face)
    return Draw.measure(base_text(str), size, face)
end

-- Corta con "..." para que entre en max_w.
local function cut_text(str, size, face, max_w)
    if tmeasure(str, size, face) <= max_w then
        return str
    end
    local cs = chars(str)
    local n = #cs
    while n > 0 do
        n = n - 1
        local cand = table.concat(cs, "", 1, n) .. "..."
        if tmeasure(cand, size, face) <= max_w then
            return cand
        end
    end
    return "..."
end

-- Parte en líneas por palabras.
local function wrap_text(str, size, face, max_w)
    local lines = {}
    local cur = ""
    for word in string.gmatch(str, "%S+") do
        local cand = (cur == "") and word or (cur .. " " .. word)
        if cur ~= "" and tmeasure(cand, size, face) > max_w then
            lines[#lines + 1] = cur
            cur = word
        else
            cur = cand
        end
    end
    if cur ~= "" or #lines == 0 then
        lines[#lines + 1] = cur
    end
    return lines
end

local function draw_mark(kind, cx, top, size, color)
    local t = math.max(2, size * 0.075)
    if kind == 1 then
        Dg.line(cx - size * 0.05, top - size * 0.04, cx + size * 0.08, top - size * 0.19, t, color)
    elseif kind == 2 then
        local d = size * 0.1
        Dg.shape("circle", cx - d - t / 2, top - size * 0.13, t * 1.2, t * 1.2, color)
        Dg.shape("circle", cx + d - t / 2, top - size * 0.13, t * 1.2, t * 1.2, color)
    else
        local w = size * 0.11
        local h = size * 0.05
        local yb = top - size * 0.08
        Dg.line(cx - w * 1.5, yb, cx - w * 0.5, yb - h, t * 0.8, color)
        Dg.line(cx - w * 0.5, yb - h, cx + w * 0.5, yb, t * 0.8, color)
        Dg.line(cx + w * 0.5, yb, cx + w * 1.5, yb - h, t * 0.8, color)
    end
end

local function draw_line_text(line, x, y, size, color, face, align)
    local plain = base_text(line)
    local w = Draw.measure(plain, size, face)
    local lx = x
    if align == "center" then
        lx = x - w / 2
    elseif align == "right" then
        lx = x - w
    end
    Dg.text(plain, lx, y, { size = size, color = color, face = face })
    -- Marcas: sobre la letra base, a la altura de las minúsculas o de las mayúsculas.
    local cs = chars(line)
    local prefix = {}
    local lh = Draw.line_height(size, face)
    local base_y = y + lh * 0.78
    for _, ch in ipairs(cs) do
        local m = MARKS[ch]
        if m ~= nil then
            local px0 = Draw.measure(base_text(table.concat(prefix)), size, face)
            local cw = Draw.measure(m[1], size, face)
            local top = base_y - size * ((m[3] or m[1] == "i") and 0.74 or 0.53)
            draw_mark(m[2], lx + px0 + cw / 2, top, size, color)
        end
        prefix[#prefix + 1] = ch
    end
    return w
end

-- Texto con tildes, alineación, corte ("max_width") y varias líneas ("wrap").
local function txt(str, x, y, size, color, opts)
    local o = opts or {}
    local face = o.face
    local lh = Draw.line_height(size, face)
    local lines
    if o.wrap ~= nil then
        lines = wrap_text(str, size, face, o.wrap)
    elseif o.max_width ~= nil then
        lines = { cut_text(str, size, face, o.max_width) }
    else
        lines = { str }
    end
    local widest = 0
    for i, line in ipairs(lines) do
        local w
        if o.measure then
            w = tmeasure(line, size, face)
        else
            w = draw_line_text(line, x, y + (i - 1) * lh, size, color, face, o.align)
        end
        if w > widest then
            widest = w
        end
    end
    return widest, #lines * lh
end

-- Pistas de botones al pie: { {botón, texto}, ... }
local function hints(list, y)
    local x = 34
    for _, h in ipairs(list) do
        if Draw.has_icon(h[1]) then
            Draw.icon(h[1], x, y, 36, 36)
            x = x + 44
        end
        local w = txt(h[2], x, y + 5, 24, K_MUTED)
        x = x + w + 26
    end
end

local function draw_header(W)
    Dg.rect(0, 0, W, 1080, K_BG)
    Dg.shape("fade_down", 0, 0, W, 300, { 255, 92, 168, 0.16 })
    local P = 34
    local found = count_found()
    if pics.ui ~= nil then
        -- El logo: 340 de ancho (proporción 468:128).
        Dg.image(pics.ui, P - 4, 56, 340, 93, nil, UV_LOGO)
    else
        txt("Leonida Map", P, 72, 44, K_TEXT, { face = "bold" })
    end
    -- Progreso a la derecha del logo.
    txt(tostring(found), W - P, 62, 44, K_PINK, { face = "bold", align = "right" })
    txt(T("de ", "of ") .. tostring(#POIS), W - P, 116, 24, K_MUTED, { align = "right" })
    local bw = W - P * 2
    Dg.rect(P, 168, bw, 6, { 255, 255, 255, 0.10 })
    local frac = (#POIS > 0) and (found / #POIS) or 0
    Dg.rect(P, 168, math.max(6, bw * frac), 6, K_PINK)
end

-- Alto de cada fila según su tipo.
local function row_height(row, W)
    if row.kind == "header" then
        return 64
    elseif row.kind == "info" then
        local _, h = txt(row.label, 0, 0, 28, nil, { wrap = W - 100, measure = true })
        return math.max(70, h + 30)
    elseif row.poi ~= nil then
        return 108
    elseif row.ci ~= nil then
        return 92
    end
    return 86
end

local function draw_row(row, i, x, y, w, h)
    if row.kind == "header" then
        txt(row.label, x + 6, y + 24, 26, K_PINK, { face = "bold", max_width = w - 12 })
        return
    end
    if row.kind == "info" then
        txt(row.label, x + 6, y + 16, 28, K_MUTED, { wrap = w - 20 })
        return
    end
    local sel = (i == app.selected)
    card(x, y + 6, w, h - 12, sel and K_SEL or K_CARD)
    if sel then
        Dg.rect(x + 2, y + 28, 6, h - 56, K_PINK)
    end
    local lx = x + 30
    if row.poi ~= nil then
        cat_icon(row.poi[2], x + 22, y + (h - 66) / 2, 66)
        lx = x + 106
    elseif row.ci ~= nil then
        cat_icon(row.ci, x + 22, y + (h - 52) / 2, 52)
        lx = x + 92
    end
    -- Lado derecho: detalle, interruptor o elección.
    local right_w = 0
    if row.kind == "toggle" then
        local on = row.value == true
        local tx = x + w - 30 - 76
        local ty = y + (h - 40) / 2
        Dg.shape("circle", tx, ty, 40, 40, on and K_PINK or { 70, 66, 90, 1 })
        Dg.shape("circle", tx + 36, ty, 40, 40, on and K_PINK or { 70, 66, 90, 1 })
        Dg.rect(tx + 20, ty, 36, 40, on and K_PINK or { 70, 66, 90, 1 })
        Dg.shape("circle", on and (tx + 40) or (tx + 4), ty + 4, 32, 32, K_TEXT)
        right_w = 76 + 16
    elseif row.kind == "choice" and row.choices ~= nil and #row.choices > 0 then
        local idx = type(row.value) == "number" and math.floor(row.value) or 1
        if idx < 1 or idx > #row.choices then
            idx = 1
        end
        local label = row.choices[idx]
        local cw = tmeasure(label, 26)
        local rx = x + w - 30
        Dg.shape("chevron_right", rx - 18, y + h / 2 - 11, 18, 22, sel and K_PINK or K_DIM)
        txt(label, rx - 28, y + h / 2 - 15, 26, sel and K_TEXT or K_MUTED, { align = "right" })
        Dg.shape("chevron_left", rx - 28 - cw - 28, y + h / 2 - 11, 18, 22, sel and K_PINK or K_DIM)
        right_w = cw + 80
    elseif row.detail ~= nil and row.detail ~= "" and row.poi == nil then
        local dw = txt(row.detail, x + w - 30, y + h / 2 - 15, 26, sel and K_TEXT or K_MUTED, { align = "right" })
        right_w = dw + 16
    elseif row.kind == "action" and row.poi == nil then
        Dg.shape("chevron_right", x + w - 44, y + h / 2 - 11, 18, 22, sel and K_PINK or K_DIM)
        right_w = 40
    end
    local max_w = x + w - 30 - right_w - lx
    if row.poi ~= nil then
        txt(row.label, lx, y + 22, 30, K_TEXT, { face = sel and "bold" or nil, max_width = w - (lx - x) - 26 })
        txt(row.detail or "", lx, y + 60, 26, K_PINK)
    else
        txt(row.label, lx, y + h / 2 - 16, 30, K_TEXT, { face = sel and "bold" or nil, max_width = max_w })
    end
end

-- Lista con desplazamiento que mantiene visible la fila elegida.
local function draw_list(rows, x, top, w, bottom, only_actions)
    local heights = {}
    for i = 1, #rows do
        local k = rows[i].kind
        if only_actions and (k == "header" or k == "info") then
            heights[i] = 0
        else
            heights[i] = row_height(rows[i], w)
        end
    end
    if app.selected <= list_scroll then
        list_scroll = math.max(0, app.selected - 2)
    end
    while true do
        local used = 0
        for i = list_scroll + 1, app.selected do
            used = used + (heights[i] or 86)
        end
        if used <= bottom - top or list_scroll >= app.selected - 1 then
            break
        end
        list_scroll = list_scroll + 1
    end
    Draw.clip({ 0, top, x + w + 40, bottom - top })
    local y = top
    local more = false
    for i = list_scroll + 1, #rows do
        if heights[i] > 0 and y + heights[i] > bottom then
            more = true
            break
        end
        if Draw.full() then
            break
        end
        local row = rows[i]
        if not only_actions or (row.kind ~= "header" and row.kind ~= "info") then
            draw_row(row, i, x, y, w, heights[i])
            y = y + heights[i]
        end
    end
    Draw.clip(nil)
    -- Indicador de que hay más abajo.
    if more then
        Dg.shape("tri_down", x + w / 2 - 12, bottom - 4, 24, 14, K_DIM)
    end
end

local function draw_detail_screen(W)
    local p = detail_poi
    if p == nil then
        return
    end
    local cx = W / 2
    cat_icon(p[2], cx - 50, 204, 100)
    txt(cat_name(p[2]), cx, 318, 26, cat_rgb(p[2]), { face = "bold", align = "center", max_width = W - 68 })
    local _, nh = txt(poi_name(p), cx, 356, 38, K_TEXT, { face = "bold", align = "center", wrap = W - 80 })
    local sub = {}
    if p[11] ~= nil then
        sub[#sub + 1] = T("Paso ", "Step ") .. tostring(p[11]) .. "/12"
    end
    if p[10] ~= nil then
        sub[#sub + 1] = p[10]
    end
    if #sub > 0 then
        txt(table.concat(sub, "  -  "), cx, 356 + nh + 6, 26, K_MUTED, { align = "center", max_width = W - 80 })
        nh = nh + 40
    end
    local found = S.found[p[1]] == true
    local line = dist_text(p) .. (found and T("  ·  encontrado", "  ·  found") or "")
    local ly = 356 + nh + 24
    -- Flecha que apunta al punto, girando con el jugador (arriba = hacia donde mirás).
    local lw = tmeasure(line, 30)
    local total = 64 + 16 + lw
    local ax = cx - total / 2
    Dg.shape("circle", ax, ly - 14, 64, 64, { 36, 32, 52, 1 })
    if have_pos then
        local dx = p[3] - px
        local dy = p[4] - py
        local sn = math.sin(ph)
        local cs = math.cos(ph)
        local f = -dx * sn + dy * cs
        local r = dx * cs + dy * sn
        local deg = math.deg(math.atan2(r, f))
        Dg.shape("arrow", ax + 12, ly - 2, 40, 40, K_PINK, deg - 90)
    end
    txt(line, ax + 80, ly + 2, 30, found and K_PINK or K_TEXT, { face = "bold" })
    local top = math.min(ly + 90, 720)
    draw_list(app.rows, 34, top, W - 68, 980, true)
end

local function draw_info_screen(W)
    local p = detail_poi
    if p == nil then
        return
    end
    cat_icon(p[2], 34, 210, 64)
    txt(T("Cómo conseguirlo", "How to get it"), 114, 212, 26, K_PINK, { face = "bold" })
    txt(poi_name(p), 114, 246, 28, K_TEXT, { max_width = W - 148 })
    Dg.rect(34, 300, W - 68, 2, { 255, 255, 255, 0.10 })
    txt(info_pages[info_page] or "", 34, 326, 30, K_TEXT, { wrap = W - 68 })
    if #info_pages > 1 then
        txt(tostring(info_page) .. " / " .. tostring(#info_pages), W / 2, 960, 26, K_MUTED, { align = "center" })
    end
end

local function screen_title(W, label)
    txt(label, 34, 204, 30, K_PINK, { face = "bold", max_width = W - 68 })
end

local function draw_phone()
    local W = Draw.width()
    load_pics()
    draw_header(W)
    if mode == "info" then
        draw_info_screen(W)
        local more = info_page < #info_pages
        hints({ { "btn_dpad", T("Página", "Page") }, { "btn_a", more and T("Seguir", "Next") or T("Listo", "Done") }, { "btn_b", T("Volver", "Back") } }, 1012)
    elseif mode == "cats" then
        screen_title(W, T("Categorías", "Categories"))
        draw_list(app.rows, 34, 256, W - 68, 990, false)
        hints({ { "btn_dpad", T("Mover", "Move") }, { "btn_a", T("Abrir", "Open") }, { "btn_b", T("Volver", "Back") } }, 1012)
    elseif mode == "detail" then
        draw_detail_screen(W)
        hints({ { "btn_dpad", T("Mover", "Move") }, { "btn_a", T("Elegir", "Select") }, { "btn_b", T("Volver", "Back") } }, 1012)
    else
        draw_list(app.rows, 34, 196, W - 68, 990, false)
        hints({ { "btn_dpad", T("Mover", "Move") }, { "btn_a", T("Elegir", "Select") }, { "btn_b", mode == "home" and T("Salir", "Exit") or T("Volver", "Back") } }, 1012)
    end
end

-- Dibuja un cuadro en nuestra pantalla y, tras unos cuadros, se la presta al teléfono.
local function render_phone(dt)
    local e = handset()
    if not e then
        -- El teléfono tarda un momento en llegar a la mano después de tocar el ícono.
        if rt.id == nil and clock - opened_at < 1.5 then
            return
        end
        error("el teléfono no está en la mano")
    end
    if rt.entity ~= nil and rt.entity ~= e then
        error("cambió el teléfono")
    end
    if rt.id == nil then
        local id = ncall("GRAPHICS::_ALLOCATE_RENDER_TARGET", "i32,i32,i32,b->i32", RT_W, RT_H, RT_FORMAT, false)
        if type(id) ~= "number" or id <= 0 then
            error("no hay pantalla propia")
        end
        rt.id, rt.entity = id, e
    end
    if rt.draws >= WARM_DRAWS then
        if not rt.attached then
            local orig = screen_of(e)
            if type(orig) ~= "number" or orig <= 0 or orig == rt.id then
                error("el teléfono no tiene pantalla para cambiar")
            end
            rt.original, rt.attached = orig, true
            set_screen(e, rt.id)
        else
            local now = screen_of(e)
            if now == rt.id then
                rt.confirmed = true
            elseif rt.confirmed then
                error("el juego recuperó la pantalla del teléfono")
            end
        end
    end
    local default = ncall("HUD::GET_DEFAULT_SCRIPT_RENDERTARGET_RENDER_ID", "->i32")
    Draw.begin_frame(dt)
    if Draw.backend() ~= "game" then
        Draw.end_frame()
        error("el dibujo del juego no está disponible (" .. tostring(Draw.backend()) .. ")")
    end
    local ow, oh = Draw.width(), Draw.height()
    Draw.set_screen(RT_W, RT_H)
    ncall("HUD::SET_TEXT_RENDER_ID", "i32->", rt.id)
    local ok, err = pcall(draw_phone)
    ncall("HUD::SET_TEXT_RENDER_ID", "i32->", default)
    Draw.set_screen(ow, oh)
    Draw.end_frame()
    if not ok then
        error(err)
    end
    rt.draws = rt.draws + 1
end

local function block_controls()
    for _, c in ipairs(BLOCK) do
        pcall(ncall, "PAD::DISABLE_CONTROL_ACTION", "i32,u32,b->", 0, c, false)
    end
end

local function set_overlay(active)
    pcall(function()
        if type(vise.gameui) == "table" and type(vise.gameui.phone) == "table"
            and type(vise.gameui.phone.overlay_set) == "function" then
            vise.gameui.phone.overlay_set(overlay_token, active, "Leonida Map")
        end
    end)
end

local function open_app()
    mode = "home"
    nav_stack = {}
    cat_view = nil
    detail_poi = nil
    app.selected = 1
    list_scroll = 0
    if have_pos then
        compute_nearest()
    end
    build_rows()
    app.visible = true
    opened_at = clock
    if use_panel then
        set_overlay(true)
    end
end

local function close_app()
    if not app.visible then
        return
    end
    app.visible = false
    set_overlay(false)
    if rt.id ~= nil then
        rt_closing = true
    end
    block_until = clock + BLOCK_AFTER
end

app._on_back = function()
    if not go_back() then
        close_app()
    end
end

-- ---------------------------------------------------------------------------
-- Ciclo principal
-- ---------------------------------------------------------------------------

local function register_tile()
    if tile_id ~= nil then
        return
    end
    if type(vise.gameui) ~= "table" or not vise.gameui.available() then
        return
    end
    local ok, id, err = pcall(GameUI.phone.app, {
        id = "leonida_map",
        label = "Leonida Map",
        icon_path = ICON_PATH,
        on_open = function()
            open_app()
        end,
    })
    if ok and type(id) == "number" then
        tile_id = id
        vise.log("leonida_phone: icono de Leonida Map agregado al telefono (id " .. tostring(id) .. ")")
    elseif ok then
        vise.log("leonida_phone: icono pendiente: " .. tostring(err))
    end
end

vise.on_tick(function(dt)
    local step = dt
    if type(step) ~= "number" or step ~= step or step <= 0 or step > 0.5 then
        step = 0.016
    end
    clock = clock + step

    pcall(GameUI.update)

    if tile_id == nil then
        tile_retry = tile_retry - step
        if tile_retry <= 0 then
            tile_retry = 3.0
            register_tile()
        end
    end

    if not sync_requested and clock > 1.0 then
        sync_requested = true
        pcall(vise.events.emit, "leonida:sync_request", {})
    end

    if incoming_sync ~= nil then
        local payload = incoming_sync
        incoming_sync = nil
        local before = {}
        for id in pairs(S.found) do
            before[id] = true
        end
        apply_sync(payload)
        -- Lo que la PC marcó mientras jugás también cuenta para la sesión.
        if sync_seen then
            for id in pairs(S.found) do
                if not before[id] and ID_INDEX[id] ~= nil then
                    note_session(POIS[ID_INDEX[id]])
                end
            end
        end
        sync_seen = true
        if app.visible then
            compute_nearest()
            build_rows()
        end
    end

    pos_timer = pos_timer - step
    if pos_timer <= 0 then
        pos_timer = 0.2
        read_player()
    end

    near_timer = near_timer - step
    if near_timer <= 0 and have_pos then
        near_timer = app.visible and 0.5 or 2.0
        if app.visible then
            compute_nearest()
            if mode == "home" then
                build_rows()
            end
        end
    end

    alert_timer = alert_timer - step
    if alert_timer <= 0 then
        alert_timer = 1.0
        check_alerts()
        local had = arrived
        check_arrival()
        if app.visible and mode == "home" and had ~= arrived then
            build_rows()
        end
    end

    if app.visible then
        local phone_open = true
        if type(vise.gameui) == "table" and type(vise.gameui.phone) == "table" then
            local ok, open = pcall(vise.gameui.phone.is_open)
            if ok and open == false then
                phone_open = false
            end
        end
        if not phone_open then
            close_app()
        else
            if not use_panel then
                block_controls()
            end
        end
        if not app.visible then
            -- cerrada recién: nada más
        elseif mode == "info" then
            if vise.input.just_pressed("RIGHT") or vise.input.pad_just_pressed("DPAD_RIGHT")
                or vise.input.just_pressed("ENTER") or vise.input.pad_just_pressed("A") then
                if info_page < #info_pages then
                    info_page = info_page + 1
                elseif vise.input.just_pressed("ENTER") or vise.input.pad_just_pressed("A") then
                    go_back()
                end
            elseif vise.input.just_pressed("LEFT") or vise.input.pad_just_pressed("DPAD_LEFT") then
                info_page = math.max(1, info_page - 1)
            elseif vise.input.just_pressed("BACKSPACE") or vise.input.pad_just_pressed("B") then
                go_back()
            end
        else
            app:handle_input()
        end
    end

    -- Pantalla del teléfono: dibujar mientras está abierta, devolverla al cerrar.
    if rt_closing then
        block_controls()
        local ok, done = pcall(give_back)
        if not ok or done then
            rt_closing = false
            if not ok then
                rt_reset()
            end
        end
    elseif clock < block_until then
        block_controls()
    end
    if app.visible and not use_panel and not rt_closing then
        local ok, err = pcall(render_phone, step)
        if not ok then
            vise.log("leonida_phone: la pantalla del teléfono no anduvo (" .. tostring(err) .. "); uso el panel lateral")
            use_panel = true
            set_overlay(true)
            if rt.id ~= nil then
                rt_closing = true
            end
        end
    end
end)

local function chip_text(x, y, str, c, font, a)
    vise.ui.draw_text(x, y, str, c[1], c[2], c[3], a, font)
end

local function draw_chip()
    if chip == nil then
        return
    end
    local age = clock - chip.born
    if age > CHIP_TIME or (chip.kind == "near" and not S.alerts) or S.found[chip.p[1]] then
        chip = nil
        return
    end
    -- Entra deslizando y se va con un fundido.
    local a = 1
    if age < 0.35 then
        a = age / 0.35
    elseif age > CHIP_TIME - 0.6 then
        a = (CHIP_TIME - age) / 0.6
    end
    local ease = 1 - (1 - math.min(1, age / 0.35)) ^ 3
    local s, vw, vh = ui_scale()
    ensure_fonts(s)
    local p = chip.p
    -- "Nombre — Categoría": el nombre arriba; distancia y categoría abajo.
    local name = poi_name(p)
    local catn = nil
    local cut = string.find(name, " — ", 1, true)
    if cut ~= nil then
        catn = string.sub(name, cut + string.len(" — "))
        name = string.sub(name, 1, cut - 1)
    end
    local line2 = chip.line2
    if chip.kind == "near" then
        line2 = dist_text(p)
        if catn ~= nil then
            line2 = line2 .. "  ·  " .. catn
        end
    end
    local maxw = 300 * s
    name = fit(name, fonts.bold, maxw, 9 * s)
    line2 = fit(line2, fonts.small, maxw + 40 * s, 7 * s)
    local badge = ""
    if chip.extra > 0 then
        badge = "+" .. chip.extra
    end
    local w1 = text_w(name, fonts.bold, 9 * s)
    local w2 = text_w(line2, fonts.small, 7 * s)
    local bw = 0
    if badge ~= "" then
        bw = text_w(badge, fonts.small, 7 * s) + 16 * s
    end
    local pad = 14 * s
    local dot = 9 * s
    local W = math.floor(pad + dot + 12 * s + math.max(w1 + (bw > 0 and bw + 8 * s or 0), w2) + pad)
    local H = math.floor(56 * s)
    local x = math.floor(vw - W - 36 * s + (1 - ease) * 40 * s)
    local y = math.floor(vh * 0.30)
    local c = cat_rgb(p[2])
    local cr, cg, cb = c[1] / 255, c[2] / 255, c[3] / 255
    if chip.kind == "arrive" then
        cr, cg, cb = BRAND[1], BRAND[2], BRAND[3]
    end

    vise.ui.draw_rect(x, y + 3 * s, W, H, 0, 0, 0, 0.22 * a, 14 * s)
    vise.ui.draw_rect(x, y, W, H, 0.06, 0.05, 0.09, 0.74 * a, 14 * s)
    vise.ui.draw_rect_outline(x, y, W, H, 1, 1, 1, 0.08 * a, 14 * s, 1 * s)
    -- Acento fino del color de la categoría a la izquierda.
    vise.ui.draw_rect(x, y + 12 * s, 3 * s, H - 24 * s, cr, cg, cb, 0.9 * a, 2 * s)
    local dx = x + pad
    local dy = y + H / 2 - dot / 2 - 9 * s
    vise.ui.draw_rect(dx, dy, dot, dot, cr, cg, cb, a, dot / 2)
    local tx = dx + dot + 12 * s
    chip_text(tx, y + 9 * s, name, C_TEXT, fonts.bold, 0.96 * a)
    local c2 = chip.kind == "arrive" and { BRAND[1], BRAND[2], BRAND[3] } or C_MUTED
    chip_text(tx, y + 31 * s, line2, c2, fonts.small, 0.92 * a)
    if bw > 0 then
        local bx = tx + w1 + 8 * s
        vise.ui.draw_rect(bx, y + 11 * s, bw, 19 * s, 1, 1, 1, 0.10 * a, 9 * s)
        chip_text(bx + 8 * s, y + 12 * s, badge, C_MUTED, fonts.small, 0.9 * a)
    end
end

vise.ui.on_hud(function()
    -- Con el teléfono abierto el aviso no hace falta.
    if not app.visible then
        pcall(draw_chip)
    end
    if not app.visible or not use_panel then
        return
    end
    draw_panel()
end)

vise.on_unload(function()
    set_overlay(false)
    pcall(give_back)
    if rt.id ~= nil and rt.attached and valid(rt.entity) then
        pcall(set_screen, rt.entity, rt.original)
    end
    if tile_id ~= nil then
        pcall(GameUI.phone.remove, "app", tile_id)
        tile_id = nil
    end
end)

vise.log("leonida_phone: app Leonida Map lista (" .. tostring(#POIS) .. " puntos, datos " .. DATA_VERSION .. ")")
