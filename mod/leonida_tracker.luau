-- leonida_tracker.luau: bidirectional sync between GTA VI and the Leonida 3D interactive map.
--
-- 1) Every 100 ms logs player position to vise.log:
--      LEONIDA_POS x y z heading_rad
-- 2) Every 500 ms checks the in-game GPS waypoint & in-game clock and logs changes to vise.log:
--      LEONIDA_WP x y z   (or LEONIDA_WP OFF)
--      LEONIDA_TIME HH MM
-- 3) Incoming waypoints from the map app are applied via leonida_waypoint_cmd.luau (hot-reloaded by VISE).
-- To turn it off, delete this file or use "Desinstalar Mod" in Mapa de Leonida.

local INTERVAL_MS = 100

vise.log("leonida_tracker: bidirectional sync active (pos + waypoint + clock)")

vise.on_tick(function()
    local tick = 0
    local wp_known = false
    local last_wp_active = false
    local last_wx, last_wy = 0.0, 0.0
    local last_h, last_m = -1, -1

    while true do
        vise.wait(INTERVAL_MS)
        tick += 1
        if vise.native.available() then
            local ok_p, ped = pcall(vise.native.call, "PLAYER::PLAYER_PED_ID", "->h")
            if ok_p and vise.native.handle_valid(ped) then
                local ok_c, x, y, z = pcall(vise.native.call, "ENTITY::GET_ENTITY_COORDS", "h,b->v3", ped, true)
                local ok_h, heading = pcall(vise.native.call, "ENTITY::GET_ENTITY_HEADING", "h->f32", ped)
                if ok_c and (x ~= 0 or y ~= 0) then
                    vise.log(string.format(
                        "LEONIDA_POS %.2f %.2f %.2f %.4f",
                        x, y, z, if ok_h then heading else 0.0
                    ))
                end

                -- Repeat both values every ten seconds even when the clock is
                -- frozen, so reopening the app can recover a still waypoint.
                if tick % 5 == 0 then
                    local refresh = tick % 100 == 0
                    local ok_a, active = pcall(vise.native.call, "MAP::IS_WAYPOINT_ACTIVE", "->b")
                    if ok_a then
                        if active == true then
                            local ok_w, wx, wy, wz = pcall(vise.native.call, "MAP::_GET_WAYPOINT_COORDS", "->v3")
                            if ok_w and (wx ~= 0 or wy ~= 0) then
                                local dx = wx - last_wx
                                local dy = wy - last_wy
                                if refresh or (not wp_known) or (not last_wp_active) or (dx * dx + dy * dy > 4.0) then
                                    wp_known = true
                                    last_wp_active = true
                                    last_wx, last_wy = wx, wy
                                    vise.log(string.format("LEONIDA_WP %.2f %.2f %.2f", wx, wy, wz))
                                end
                            end
                        else
                            if refresh or (not wp_known) or last_wp_active then
                                wp_known = true
                                last_wp_active = false
                                last_wx, last_wy = 0.0, 0.0
                                vise.log("LEONIDA_WP OFF")
                            end
                        end
                    end

                    -- In-game clock (CLOCK::GET_CLOCK_HOURS / MINUTES)
                    local ok_ch, gh = pcall(vise.native.call, "CLOCK::GET_CLOCK_HOURS", "->i32")
                    local ok_cm, gm = pcall(vise.native.call, "CLOCK::GET_CLOCK_MINUTES", "->i32")
                    if ok_ch and ok_cm and gh >= 0 and gh <= 23 and gm >= 0 and gm <= 59 then
                        if refresh or gh ~= last_h or gm ~= last_m then
                            last_h, last_m = gh, gm
                            vise.log(string.format("LEONIDA_TIME %02d %02d", gh, gm))
                        end
                    end
                end
            end
        end
    end
end)
