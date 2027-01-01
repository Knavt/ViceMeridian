-- Inject the stats script at the comment below. See docs/progress.md.
local tick
local item_reads, bronze, invalid_counter = 0, 0, false
local events, storage = {}, {}
local enabled, looted, vehicle, driver, count = true, false, "", "player", 2
local scoop, box = "0x30C4EDFF75B22870", "0x1BEED6BAC0323AC3"
local object = scoop
local returned = scoop
local story = 100
local phase, sweeps, reads = "normal", 0, 0
local slotTaken, slotLabel = 1, 0xc8134591
local values = {
    [0x2494118A] = { [0] = 102 },
    [0x66C83505] = { [0x336165A1] = 37 },
    [0x85209C63] = { [0xFF8E60AB] = 21, [0x394A10CC] = 6, [0x03DB1CA3] = 32, [0x9FD5C77F] = 48 },
    [0xD5188146] = { [0x986F9D9B] = 110000, [0x830D57D1] = 17000, [0xF2100F6E] = 270000, [0x45D2D4C4] = 220000 },
    [0x06907D0C] = { [0] = 9 },
    [0xE07DDDC2] = { [0] = 15 },
    [0xD70BB3FC] = { [0] = 30 },
    [0x523F038C] = { [0x785B43AA] = 10 },
    [0x3568F5FE] = { [0] = 42 },
    [0x40AF8ECA] = { [0] = 4 },
    [0xE63546FD] = { [0xDA956BAB] = 5 },
    [0xEF2D00A2] = { [0] = 2 },
    [0xED95C41D] = { [0] = 42 },
    [0x44C9B543] = { [0x0A1A8FE7] = 123 },
    [0xA1A4B648] = { [0] = 70 },
    [0xA49F352B] = { [0] = 15 },
    [0x7AFE7032] = { [0x2B12592F] = 201, [0x8DC8C123] = 43, [0x75FA4D0C] = 91 },
}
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
            elseif name == "COLLECTABLE::_COLLECTABLE_GET_NUM_FOUND" then
                assert(signature == "u32->i32")
                item_reads += 1
                if a == 0x6ba59690 then return 1 end
                if a == 0x18c5df20 then return bronze end
                if a == 0xddc7ab2b then return 2 end
                if a == 0xff358ccb then error("unavailable") end
                if invalid_counter then return -1 end
                return 0
            elseif name == "STATS::STAT_ID_GET_INT" or name == "STATS::STAT_ID_GET_FLOAT" or name == "STATS::STAT_ID_GET_BOOL" then
                local base, item, owner = buffer.readu32(a, 0), buffer.readu32(a, 4), buffer.readu32(a, 8)
                if base ~= 0x3A9437FC then reads += 1 end
                assert(signature == "buf,buf->b")
                if base == 0x3A9437FC then
                    assert(item == 0xDD245B9C and owner == 0xC71DBE0E)
                    buffer.writei32(b, 0, count)
                elseif base == 0x0E3A164E then
                    assert(name == "STATS::STAT_ID_GET_BOOL")
                    if item == 0x28c1baf5 and owner == 0x56e1500e then buffer.writeu32(b, 0, slotTaken) end
                elseif base == 0x6112A557 then
                    assert(name == "STATS::STAT_ID_GET_INT" and item == 0x28c1baf5 and owner == 0x56e1500e)
                    buffer.writeu32(b, 0, slotLabel)
                elseif base == 0xD3526971 then
                    assert(name == "STATS::STAT_ID_GET_FLOAT" and item == 0xAE6E9C22 and owner == 0x5B5EEFFE)
                    buffer.writef32(b, 0, story)
                elseif values[base] then
                    assert(name == "STATS::STAT_ID_GET_INT")
                    assert(owner == (if base == 0x40AF8ECA then 0xE92206E3 else 0x5B5EEFFE))
                    if item == 0x75FA4D0C then sweeps += 1 end
                    buffer.writei32(b, 0, values[base][item])
                    if phase == "invalid" then
                        if item == 0x2B12592F then return false end
                        if item == 0x8DC8C123 then return 1 end
                        if item == 0x75FA4D0C then error("unavailable") end
                    end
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
local function advance(n, dt)
    for i = 1,n do
        reads, item_reads = 0, 0
        tick(dt or 0.21)
        assert(reads <= 8 and item_reads <= 8)
    end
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
advance(240)
assert(#events == 3) -- passenger, jump, reload, expired model
assert(storage.done_json == "[]" and string.len(storage.verified_json) > 1000)
local all = '{"0":1,"1":102,"2":37,"3":21,"4":6,"5":32,"6":48,"7":100000,"8":17000,"9":250000,"10":8,"11":200000,"17":15,"21":30,"22":10,"23":42,"24":4,"25":5,"26":2,"28":42,"29":123,"30":70,"31":15,"32":200,"33":43,"34":91}'
assert(storage.goals_json == all)
local function sweep(dt)
    local before = sweeps
    for _ = 1, 180 do
        advance(1, dt or 0.01)
        if sweeps > before then return end
    end
    error("unfinished sweep")
end
enabled = false
advance(1)
assert(storage.goals_json == "{}" and storage.verified_json == "[]")
enabled = true
sweep()
assert(storage.valuables_json == "[]")
assert(storage.goals_json == "{}" and storage.verified_json == "[]")
sweep()
assert(storage.valuables_json == '[["56e1500e","28c1baf5","c8134591"]]')
assert(storage.goals_json == all and storage.done_json == "[]")
local rev = tonumber(storage.goals_rev)
sweep()
assert(tonumber(storage.goals_rev) == rev)
sweep(0.21)
assert(tonumber(storage.goals_rev) > rev)
slotLabel = 0x15c91700
sweep()
assert(storage.valuables_json == "[]")
sweep()
assert(storage.valuables_json == '[["56e1500e","28c1baf5","15c91700"]]')
slotTaken = 0
sweep()
sweep()
assert(storage.valuables_json == "[]")

-- Changing a count invalidates only the goals. No partial story percentage,
-- failed native, non-boolean success, zero or negative counts are published.
phase, story = "invalid", 99.875
values[0x2494118A][0] = -1
values[0x66C83505][0x336165A1] = 0
sweep()
assert(storage.goals_json == "{}" and string.len(storage.verified_json) > 1000)
sweep()
assert(storage.goals_json == "{" .. string.match(all, '("3":.-"31":15)') .. "}")
story = 0 / 0
sweep()
assert(not string.find(storage.goals_json, '"0":', 1, true))
advance(1, 1.5)
assert(storage.verified_json == "[]" and storage.goals_json == "{}")
-- Only two completed matching sweeps can publish a collectible. Resuming
-- after a pause starts fresh even if the game returns the same ped.
enabled = false
advance(1)
enabled = true
advance(176, 1/60)
assert(storage.collectibles_json == "[]")
advance(176, 1/60)
local snapshot = storage.collectibles_json
assert(string.find(snapshot, '["6ba59690","ddc7ab2b"]', 1, true))
bronze = 1
advance(176, 1/60)
assert(storage.collectibles_json == snapshot)
advance(176, 1/60)
assert(string.find(storage.collectibles_json, '["18c5df20","6ba59690","ddc7ab2b"]', 1, true))
snapshot = storage.collectibles_json
invalid_counter = true
advance(352, 1/60)
assert(storage.collectibles_json ~= snapshot)
assert(string.find(storage.collectibles_json, '["18c5df20","6ba59690","ddc7ab2b"]', 1, true))
advance(1, 1.5)
assert(storage.collectibles_json == "[]")
print("PASS 1405 VISE counters, two matching sweeps, heartbeat, reload and read limits")
return "PASS Luau objects, deliveries, stats, inventory, 26 checklist goals, stability and read budget"
