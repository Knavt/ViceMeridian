-- Inject the stats script at the comment below. See docs/progress.md.
local tick
local events, storage = {}, {}
local enabled, looted, vehicle, driver, count = true, false, "", "player", 2
local scoop, box = "0x30C4EDFF75B22870", "0x1BEED6BAC0323AC3"
local object = scoop
local returned = scoop
local vise = {
    mm3_64 = function(name) return name end,
    log = function(line) if string.find(line, "VM_ACTION") then table.insert(events, line) end end,
    storage = {set = function(key, value) storage[key] = value end},
    on_tick = function(fn) tick = fn end,
    native = {
        available = function() return enabled end,
        handle_valid = function(h) return h ~= "" end,
        call = function(name, signature, a, b, c, d, model)
            if name == "PLAYER::PLAYER_PED_ID" then return "player"
            elseif name == "STATS::STAT_ID_GET_INT" then
                local base = buffer.readu32(a, 0)
                if base == 0x3A9437FC then
                    assert(buffer.readu32(a, 4) == 0xDD245B9C and buffer.readu32(a, 8) == 0xC71DBE0E)
                    buffer.writei32(b, 0, count)
                end
                return true
            elseif name == "PED::GET_VEHICLE_PED_IS_USING" then return vehicle
            elseif name == "VEHICLE::GET_PED_IN_VEHICLE_SEAT" then
                assert(signature == "h,i32->h" and b == -1)
                return driver
            elseif name == "ENTITY::GET_ENTITY_MODEL" then return if a == "object" then returned else vehicle
            elseif name == "ENTITY::GET_ENTITY_COORDS" then
                if a == "player" then return 11, 15, 2 end
                return 10, 20, 2
            elseif name == "ENTITY::DOES_ENTITY_EXIST" then return a == "object"
            elseif name == "OBJECT::GET_CLOSEST_OBJECT_OF_TYPE" then
                return if string.upper(model) == string.upper(object) then "object" else ""
            elseif name == "ENTITY::_IS_ENTITY_FULLY_LOOTED" then return looted
            elseif name == "WEAPON::HAS_PED_GOT_WEAPON" then return false
            elseif name == "INVENTORY::_INVENTORY_GET_ITEM_QUANTITY_WITH_ITEMID" then return 0
            else return 1 end
        end,
    },
}
do
-- STATS_SCRIPT
end
local function advance(n)
    for i = 1,n do tick(0.21) end
end
advance(9)
assert(#events == 0)
looted = true
advance(3)
assert(#events == 0)
advance(6)
assert(#events == 1 and events[1] == "VM_ACTION LOOT 30c4edff75b22870 10.00 20.00 2.00 opened")
object = box
advance(6)
assert(#events == 1) -- wrong model
returned = box
advance(6)
assert(#events == 2 and events[2] == "VM_ACTION LOOT 1beed6bac0323ac3 10.00 20.00 2.00 seen")
object = ""
vehicle = "tempesta"
advance(6)
vehicle, count = "", 3
advance(6)
assert(#events == 3 and events[3] == "VM_ACTION RANDY tempesta")
driver, vehicle = "passenger", "banshee"
advance(6)
count = 4
advance(6)
driver = "player"
advance(6)
count = 6
advance(6)
enabled = false
advance(3)
enabled, count = true, 7
advance(6)
vehicle = ""
advance(83)
count = 8
advance(150)
assert(#events == 3) -- passenger, jump, reload, expired model
assert(storage.done_json == "[]" and string.len(storage.verified_json) > 1000)
return "PASS Luau object and delivery confirmations, failure paths, stats and inventory"
