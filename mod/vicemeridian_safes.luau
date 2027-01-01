-- ViceMeridian. One-frame HUD, independent of map filters, route and blips.
-- XYZ of the safe itself, model, source of the code, options, job, encounter.
-- Keep combinations as strings. The ranges and sources are documented in mod/README.md.
local safes = {
    {-1437.392, 178.677, 2.157, "0x5d0fc75b2979b549", "fixed", "8046", "", ""}, -- native_safe_c47d33c70487bffc
    {116.355, 360.397, 6.137, "0x5d0fc75b2979b549", "fixed", "5800", "", "", 0xC41C3DEF, 0x6CEC4EAD}, -- native_safe_1bbf83f77a10eabe og6_safe-028
    {-2310.419, 703.26, 3.332, "0x5d0fc75b2979b549", "fixed", "9256", "", "", 0x5FE3C3EA, 0x709D847A}, -- native_safe_bdb321e893bdaccf og6_safe-023
    {-1174.599, 3736.992, 37.469, "0x5d0fc75b2979b549", "fixed", "2121", "", "", 0x43CBEA22, 0xF01BA75C}, -- native_safe_81bdf82aff407ccc og6_safe-012
    {-1139.249, 379.787, 5.518, "0x5d0fc75b2979b549", "fixed", "1965", "", "", 0x2163727E, 0x128D726E}, -- native_safe_b3d78fda76f85388 og6_safe-027
    {-1561.734, 595.695, 7.721, "0x5d0fc75b2979b549", "fixed", "1122", "", "", 0xAE6567C4, 0x14992DED}, -- native_safe_41979cf27151eb59 safe_-1562_596
    {-3475.732, -4563.721, 1.405, "0x5d0fc75b2979b549", "fixed", "6769", "", ""}, -- native_safe_d4d2b7960994253c
    {-6858.535, 3978.501, 16.101, "0x5d0fc75b2979b549", "fixed", "6969", "", "", 0xD07A0139, 0xA39646D3}, -- native_safe_30ad574c26d68789 safe_-6858_3979
    {-6368.433, 3225.814, 4.353, "0x5d0fc75b2979b549", "fixed", "0300", "", "", 0xAB25EE93, 0xC8134591}, -- native_safe_d093a73b76545ed0 safe_-6368_3226
    {-4574.661, -2929.665, 5.232, "0x5d0fc75b2979b549", "fixed", "1819", "", "", 0x70E97B95, 0x2AC63AE1}, -- native_safe_ec99827a6199ce17 safe_-4575_-2930
    {-2486.062, -3402.21, 8.872, "0x5d0fc75b2979b549", "fixed", "7777", "", "", 0x8E304CE4, 0xB394172F}, -- native_safe_d0ca4715f71466ce safe_-2486_-3402
    {-1264.702, 1200.606, 3.416, "0x5d0fc75b2979b549", "fixed", "4444", "", "", 0x0199CF00, 0x9E0D9D1C}, -- native_safe_00faee5abad56000 og6_safe-022
    {-592.832, -291.206, 2.444, "0x5d0fc75b2979b549", "pool", "6749 8256 1561 1264 2935", "", ""}, -- native_safe_c2833520a41dae62
    {-719.761, -154.174, 2, "0x5d0fc75b2979b549", "pool", "2155 0541 8794 1641 3652", "", ""}, -- native_safe_09780faadcb26c02
    {-773.504, -227.958, 3.018, "0xde55f231ac12bd35", "possible", "", "0161", ""}, -- native_safe_3c15423009966b57
    {-614.304, -156.819, 3.298, "0xde55f231ac12bd35", "possible", "", "2532", ""}, -- native_safe_07bf01f7c63c8628
    {-700.021, -96.666, 2.001, "0x5d0fc75b2979b549", "possible", "", "6815", ""}, -- native_safe_4ef1693e97946acf
    {-1282.869, -1687.869, 2.986, "0x5d0fc75b2979b549", "pool", "2155 0541 8794 1641 3652", "", ""}, -- native_safe_5ae5c58fe29e87d6
    {-1203.685, -1708.17, 2.944, "0x5d0fc75b2979b549", "possible", "0104", "", ""}, -- native_safe_9ca2aa9c07e41d87
    {-197.522, 4077.886, 5.624, "0x5d0fc75b2979b549", "possible", "1282 9665", "", ""}, -- native_safe_f0463b2b5f12b948
    {-126.343, 3979.611, 5.623, "0x5d0fc75b2979b549", "possible", "", "2407", ""}, -- native_safe_4e098cd2ef2cc5da
    {-288.964, 2214.24, 6.116, "0x5d0fc75b2979b549", "possible", "9010 2025", "1632", ""}, -- native_safe_27f72f240d555878
    {-317.582, 2306.969, 3.469, "0xde55f231ac12bd35", "possible", "", "0502", ""}, -- native_safe_b71b4a233545371e
    {-332.634, 2278.083, 2.04, "0x5d0fc75b2979b549", "possible", "", "7256", ""}, -- native_safe_05c3760eeaa67380
    {-454.426, 1815.97, 8.461, "0x422ac5ed6cced611", "possible", "2217", "", ""}, -- native_safe_0d39107cd8fdd38b
    {-769.523, 888.036, 2.551, "0x5d0fc75b2979b549", "possible", "3340", "", ""}, -- native_safe_91bc691824dcc396
    {1147.19, 2314.998, 4.741, "0x422ac5ed6cced611", "possible", "8880", "", ""}, -- native_safe_e28215b7829348d3
    {1506.357, 1834.283, 4.915, "0x5d0fc75b2979b549", "pool", "2155 0541 8794 1641 3652", "", ""}, -- native_safe_eca052dcec1fa342
    {1776.986, 1166.259, 3.09, "0x5d0fc75b2979b549", "pool", "4265 7148 4300 0285 9640", "", ""}, -- native_safe_2695723a0e556e30
    {1782.609, 1015.938, 3.605, "0x5d0fc75b2979b549", "possible", "1680", "", ""}, -- native_safe_673e8ed90780bcde
    {1759.947, 1295.773, 2.858, "0x5d0fc75b2979b549", "pool", "6749 8256 1561 1264 2935", "", ""}, -- native_safe_cf43fae967cb9372
    {1769.747, 676.967, 3.273, "0x5d0fc75b2979b549", "possible", "", "5853", ""}, -- native_safe_45359d2b4680ade4
    {1557.578, 230.379, 7.996, "0x5d0fc75b2979b549", "possible", "", "7468", ""}, -- native_safe_6a80a289294f57b3
    {1710.197, 54.899, 2.373, "0x5d0fc75b2979b549", "pool", "4519 9142 6267 8140 2892 7244 5228 1747", "9283", ""}, -- native_safe_0edc4d3bcbe13a37
    {1627.663, 32.852, 2.165, "0x5d0fc75b2979b549", "pool", "6749 8256 1561 1264 2935", "", ""}, -- native_safe_e3dab5983e485ac5
    {-1176.049, 1109.512, 4.322, "0x5d0fc75b2979b549", "possible", "5951", "", ""}, -- native_safe_b307ccad842f5eb1
    {-1353.578, 622.851, 26.481, "0x5d0fc75b2979b549", "fixed", "5454", "", ""}, -- native_safe_c252f207491a032a
    {-665.955, 1544.043, 3.861, "0x422ac5ed6cced611", "possible", "0695 7448 4138 6961", "", ""}, -- native_safe_788faf5042bac3bc
    {-624.048, 1666.523, 2.24, "0x5d0fc75b2979b549", "possible", "3681 2702", "", ""}, -- native_safe_aec1fb7522e95f06
    {-1449.162, -574.061, 2.153, "0x5d0fc75b2979b549", "possible", "3562", "", ""}, -- native_safe_30dc219c89e774bf
    {-1734.239, -498.075, 3.717, "0x5d0fc75b2979b549", "pool", "2155 0541 8794 1641 3652", "", ""}, -- native_safe_c9fce053f9a64443
    {-2700.743, -6141.424, 3.884, "0x5d0fc75b2979b549", "pool", "4519 9142 6267 8140 2892 7244 5228 1747", "", ""}, -- native_safe_6d32d4eae793e96c
    {-6348.273, 3371.631, 4.897, "0x5d0fc75b2979b549", "possible", "8668", "", ""}, -- native_safe_448871add0d716e9
    {-6491.443, 3792.163, 12.128, "0x422ac5ed6cced611", "possible", "5710", "", ""}, -- native_safe_1a6f73750d90b88a
    {-6379.739, 3848.368, 16.679, "0x5d0fc75b2979b549", "possible", "5107", "", "6943"}, -- native_safe_beca8990e82941be
    {-2224.985, -3265.446, 9.433, "0x5d0fc75b2979b549", "fixed", "1046", "", ""}, -- native_safe_b78f10b2b63cc3c7
    {-6940.236, 287.018, 17.345, "0x5d0fc75b2979b549", "pool", "2526 4654 7432 0660 5287", "", ""}, -- native_safe_fda58ab5fff9d416
    {-6837.654, 221.164, 12.733, "0x5d0fc75b2979b549", "possible", "1237", "", ""}, -- native_safe_0880d181f0f2068a
    {-4575.44, -3234.644, 8.651, "0x422ac5ed6cced611", "fixed", "0135", "", ""}, -- native_safe_ab4772bca5f0784e
    {424.649, 1418.14, 6.737, "0x5d0fc75b2979b549", "possible", "3502", "", ""}, -- native_safe_7cdc2e3863eb1725
    {-363.033, -2629.422, 6.403, "0x5d0fc75b2979b549", "possible", "4567", "", ""}, -- native_safe_cd37edbf60764c17
    {-1156.778, 5334.771, 34.341, "0x5d0fc75b2979b549", "fixed", "1818", "", ""}, -- native_safe_33f5c6ab83e3d017
    {-2023.962, 3915.048, 24.478, "0x5d0fc75b2979b549", "fixed", "1982", "", "", 0x06F093E8, 0x62594B3E}, -- native_safe_dc2b98d54bebded3 og6_safe-011
    {-978.779, 1494.981, 7.19, "0xde55f231ac12bd35", "fixed", "4124", "", "", 0x8D415898, 0x4F219949}, -- native_safe_659aecc4cd6ab480 og6_safe-018
    {-2106.271, 315.547, 9.335, "0x57df03b5f643befc", "fixed", "5721", "", ""}, -- native_safe_7ab7f35e20296117
    {-398.811, 1273.048, 2.911, "0x2801ce58677fbca4", "fixed", "7869", "", ""}, -- native_safe_fb5c728fb8918e29
    {1792.031, 305.69, 3.748, "0x2801ce58677fbca4", "fixed", "1739", "", ""}, -- native_safe_3d6d86735c854d7b
    {-8774.167, -6755.377, -43.164, "0x5b0a420bc93c830c", "fixed", "80085", "", ""}, -- native_safe_76b33dcd8119e419
    {-6495.325, -4399.85, 5.023, "0x5c5dd3fbe570ffe9", "fixed", "0521", "", ""}, -- native_safe_11ffd2379ab901b3
    {-3884.591, 8582.141, 3.206, "0x5d0fc75b2979b549", "possible", "0278 5594", "", "", 0xD8E66F3B, 0xC7887CC1}, -- native_safe_143224d4d5f3854c safe_-3885_8582
    {-6560.83, 4320.487, 4.893, "0x5d0fc75b2979b549", "fixed", "6823", "", ""}, -- native_safe_93cdcbd71baeaa6d
    {-5388.633, -3117.523, 7.019, "0x5d0fc75b2979b549", "fixed", "1886", "", "", 0xDFBBA237, 0x4397CD0D}, -- native_safe_69bda208fd504b26 og6_safe-035
    {-6383.489, 3591.056, 7.587, "0x2801ce58677fbca4", "fixed", "2008", "", ""}, -- native_safe_a50d950524776ca6
    {-4084.39, 2038.574, 11.138, "0x422ac5ed6cced611", "fixed", "23554", "", ""}, -- native_safe_5b827637e81ee3d9
    {-3841.076, -4955.832, 3.197, "0x422ac5ed6cced611", "fixed", "44017", "", ""}, -- native_safe_29d11c936ab12c1a
    {-644.44, 658.875, 3.168, "0x2801ce58677fbca4", "fixed", "955214", "", ""}, -- native_safe_bf6599e73897bcbe
    {-2807.823, 4507.312, 23.697, "0x5b0a420bc93c830c", "fixed", "4242", "", ""}, -- native_safe_f403f4bbd0bcd2b0
    {-2049.436, 3791.047, 25.252, "0x5b0a420bc93c830c", "fixed", "62412", "", ""}, -- native_safe_2047a881a2e91afa
    {-2610.044, 1390.908, 7.568, "0x5c5dd3fbe570ffe9", "fixed", "031462", "", ""}, -- native_safe_ccc65969b0634379
    {-3952.983, -4096.832, 2.42, "0x5c5dd3fbe570ffe9", "fixed", "0072", "", ""}, -- native_safe_6c80ba90cfadebd0
    {148.499, 5274.981, -0.063, "0x5c5dd3fbe570ffe9", "fixed", "2975", "", ""}, -- native_safe_7b3dda4905f817bd
    {2035.026, -499.741, 3.052, "0x422ac5ed6cced611", "fixed", "02605", "", ""}, -- native_safe_b91f58971485aaa4
    {-8353.795, -327.387, 0.979, "0x5b0a420bc93c830c", "fixed", "731997", "", ""}, -- native_safe_7fcb05465548fef4
    {-762.91, 4373.326, 19.146, "0x5c5dd3fbe570ffe9", "fixed", "3718", "", ""}, -- native_safe_6c5298fae6a7aca3
}

local UI = require("ui_kit")
local native = vise.native
local function read(name, sig, ...)
    local ok, a, b, c = pcall(native.call, name, sig, ...)
    if ok then return a, b, c end
    return nil
end

local function valid(h)
    return type(h) == "string" and native.handle_valid(h)
end

local function point(h)
    local x, y, z = read("ENTITY::GET_ENTITY_COORDS", "h,b->v3", h, true)
    if type(x) == "number" and type(y) == "number" and type(z) == "number"
        and math.abs(x) < 50000 and math.abs(y) < 50000 and math.abs(z) < 50000
        and (x ~= 0 or y ~= 0) then return x, y, z end
    return nil
end

local function distance2(s, x, y, z)
    return (x-s[1])^2 + (y-s[2])^2 + (z-s[3])^2
end

-- A location is never proof of opening. Check only the matching prop and
-- only joints the object reports as present. Ignore unsupported readings.
-- Some mission props never receive a readable handle. For operations with
-- exactly one identified safe, check its own reward in the current save.
-- Slot order is not stable. Weapon, vehicle and watch pickups don't count.
local slots = {0x1A4B1E08,0x28C1BAF5,0x76FB5767,0x8544F3FA}
local sid, out = buffer.create(12), buffer.create(8)
local function stat(name, base, slot, owner)
    buffer.writeu32(sid,0,base)
    buffer.writeu32(sid,4,slot)
    buffer.writeu32(sid,8,owner)
    buffer.writeu32(out,0,0)
    if read(name,"buf,buf->b",sid,out)==true then return buffer.readu32(out,0) end
    return nil
end
local function taken(s)
    if not s[9] then return false end
    for _,slot in ipairs(slots) do
        if stat("STATS::STAT_ID_GET_INT",0x6112A557,slot,s[9])==s[10] then
            return stat("STATS::STAT_ID_GET_BOOL",0x0E3A164E,slot,s[9])==1
        end
    end
    return false
end

local function state(s)
    local obj = read("OBJECT::GET_CLOSEST_OBJECT_OF_TYPE", "v3,f32,u64,u64,b->h",
        s[1], s[2], s[3], 1.0, s[4], 0, false)
    if not valid(obj) or read("ENTITY::DOES_ENTITY_EXIST", "h->b", obj) ~= true then return nil end
    local model = read("ENTITY::GET_ENTITY_MODEL", "h->u64", obj)
    if type(model) ~= "string" or string.lower(model) ~= s[4] then return nil end
    local x, y, z = point(obj)
    if not x or distance2(s,x,y,z) > 0.8^2 then return nil end
    if read("ENTITY::_IS_ENTITY_FULLY_LOOTED", "h->b", obj) == true then return "looted" end
    if read("OBJECT::_DOES_ENTITY_HAVE_OBJECT_JOINTS", "h->b", obj) == true then
        for joint = 0, 1 do
            if read("OBJECT::_HAS_ENTITY_OBJECT_JOINT", "h,i32->b", obj, joint) == true then
                local angle = read("OBJECT::_GET_CURRENT_OBJECT_JOINT_OPEN_RATIO", "h,i32->f32", obj, joint)
                if type(angle) == "number" and math.abs(angle) >= 0.08 and math.abs(angle) <= 1.01 then
                    return "open"
                end
            end
        end
    end
    return "present"
end

local Draw = UI.draw
local ink, white, teal, amber = {15,19,29,.91}, {252,253,255,1}, {92,239,206,1}, {255,209,112,1}
if UI.need_text then pcall(UI.need_text, "Варианты Возможные коды Ясмани Встреча") end

-- Keep the game's weapon, cash and ammo area free. Each line owns its
-- entire row, including on builds with different Cyrillic font metrics.
local function card(s)
    local fixed = s[5] == "fixed"
    local accent = if fixed then teal else amber
    local rows = {}
    local function row(text, cap, tracking, color)
        local opts = { size=Draw.cap_size(cap, "bold"), face="bold", color=color,
            capline=true, tracking=tracking, align="center" }
        table.insert(rows, {text=text, cap=cap, opts=opts})
    end
    if fixed then
        row(s[6], 22, 3, white)
    elseif s[6] ~= "" then
        row(if s[5]=="pool" then "Варианты" else "Возможные коды", 14, .4, accent)
        local codes = string.split(s[6], " ")
        for i=1,#codes,4 do
            row(table.concat(codes, "    ", i, math.min(i+3, #codes)), 17, 1, white)
        end
    end
    if s[7] ~= "" then row("Ясмани   " .. s[7], 17, .5, white) end
    if s[8] ~= "" then row("Встреча   " .. s[8], 17, .5, white) end
    local height = 28 + rows[1].cap + (#rows-1)*30
    return UI.hud(function()
        if UI.busy() then return end
        local content = 78
        for _,r in ipairs(rows) do
            content = math.max(content, Draw.measure(r.text, r.opts.size, r.opts.face, r.opts.tracking))
        end
        local width = math.ceil(content) + 80
        -- Leave room for the compass and the waypoint's distance below it.
        local x, y = math.floor((Draw.width()-width)/2), 124
        local cx, cy = x+24, y+height/2
        -- Inset the corners without stacking translucent backgrounds.
        Draw.rect(x+3,y,width-6,2,ink)
        Draw.rect(x,y+2,width,height-4,ink)
        Draw.rect(x+3,y+height-2,width-6,2,ink)
        Draw.rect(cx-6,cy-9,3,7,accent)
        Draw.rect(cx+3,cy-9,3,7,accent)
        Draw.rect(cx-4,cy-11,8,3,accent)
        Draw.rect(cx-8,cy-3,16,13,accent)
        Draw.rect(cx-1.5,cy+1,3,5,ink)
        Draw.rect(x+47,cy-11,1,22,{255,255,255,.24})
        for i,r in ipairs(rows) do
            UI.text(r.text, x+48+(width-48)/2, y+14+(i-1)*30, r.opts)
        end
    end)
end

local active, panel, lastPlayer = nil, nil, nil
local resolved, observed, age, nextStat = false, false, 0, 0
local function clear()
    if panel then panel:remove() end
    active, panel, resolved, observed, age, nextStat = nil, nil, false, false, 0, 0
end

local function check()
    if not native.available() then clear() return end
    local ped = read("PLAYER::PLAYER_PED_ID", "->h")
    if not valid(ped) then clear() return end
    if ped ~= lastPlayer then clear() lastPlayer = ped end
    local x, y, z = point(ped)
    if not x then clear() return end
    local nearest, best = nil, math.huge
    for _,s in ipairs(safes) do
        if math.abs(s[1]-x) <= 2.8 and math.abs(s[2]-y) <= 2.8 then
            local d = distance2(s,x,y,z)
            local radius = if s == active then 2.8 else 2.5
            if d <= radius*radius and d < best then nearest, best = s, d end
        end
    end
    if nearest ~= active then clear() active = nearest end
    if not active or resolved then return end
    local wasTaken = false
    if active[9] and age >= nextStat then
        nextStat = age + .45
        wasTaken = taken(active)
    end
    local status = if wasTaken then "looted" else state(active)
    -- A missing handle gives no door state. Avoid leaving an old code over
    -- the game indefinitely. Stepping away and back requests it again.
    local timeout = not status and age >= (if active[5]=="fixed" then 12 else 24)
    if status == "looted" or status == "open" or timeout then
        if panel then panel:remove() panel = nil end
        resolved = true
        return
    end
    -- Streamed-out props must not leave a stale card behind. Before the
    -- first model match, use the verified XYZ if VISE cannot expose a prop.
    if status then observed = true end
    if not status and observed then
        if panel then panel:remove() panel = nil end
        return
    end
    if not panel then panel = card(active) end
end

local elapsed = 1
vise.on_tick(function(dt)
    local hadPanel = panel ~= nil
    if active then age += dt or 1/60 end
    elapsed += dt or 1/60
    if elapsed >= (if active then 0.1 else 0.2) then
        elapsed = 0
        check()
    end
    -- Flush the last overlay draw list on the first frame without the card.
    if panel or hadPanel then UI.tick(dt) end
end)
vise.on_unload(clear)
vise.log("ViceMeridian safes: ready " .. tostring(#safes) .. " (reward check)")
