-- ViceMeridian Beta / local map companion. Only owns the blips it creates.
local ui = require("game_ui")
local input = vise.input
local current, pending, first = nil, nil, nil
local blips = {}
local recent = {}
local retryBlips, retryDelay = false, 0
local elapsed, choice, menu, lastNotice, retry = 0, 1, false, 0, 0
local function toast(s)
    local ok,id=pcall(ui.hud.show, "toast", "ViceMeridian", s)
    if not ok or not id then pcall(ui.hud.show,"hint","ViceMeridian",s,{seconds=3}) end
end
-- The waypoint style ignores per-pin colour overrides on this game build.
-- Register a look once per sprite + RGB pair. VISE has 64 style names per
-- game session across mods; reserve some for other scripts and fall back to
-- stock GTA colour modifiers for any extra looks.
local safehouse = 0xFA79D23F
local slots, styles, preferred = {}, {}, {}
local palette = {
    {0xFFD464,0x020EAFA0}, {0xAA81DE,0x3B249995}, {0x49AC59,0x0493C56C},
    {0xD8303A,0x4A03AC42}, {0x5DD5F0,0xBAA4FFB4}, {0xFAB708,0x1AD05544},
    {0xAB5215,0x5496DDC0}, {0xFF74A6,0x550E9B04}, {0xFFFFFF,0x3E772F40},
    {0x888888,0x4BDC0561}
}
local compatible = {
    [0xB9E6B9]=3,[0xA6EDAF]=3,[0x54EDB1]=3,[0xFF8189]=4,
    [0x22E8CD]=5,[0xFFAD79]=7,[0x9EB6F4]=2,[0xD9E6F9]=9
}
local function nearest(rgb)
    if compatible[rgb] then return palette[compatible[rgb]] end
    local best,score=palette[1],math.huge
    for _,entry in ipairs(palette) do
        local n=entry[1]
        local r=math.floor(rgb/65536)-math.floor(n/65536)
        local g=math.floor(rgb/256)%256-math.floor(n/256)%256
        local b=rgb%256-n%256
        local d=r*r+g*g+b*b
        if d<score then score=d best=entry end
    end
    return best
end
local function releaseUnusedStyles()
    if not ui.map or not ui.map.remove_style then return end
    local used={}
    for _,held in pairs(blips) do
        if held.style then used[held.style]=true end
    end
    for key,style in pairs(styles) do
        if not used[style.id] then
            local ok,removed=pcall(ui.map.remove_style,"vm2_slot_"..style.slot)
            if ok and removed then
                slots[style.slot],styles[key]=nil,nil
            else retryBlips=true end
        end
    end
end
local function register(rgb,sprite)
    if not ui.map or not ui.map.style then return nil end
    local key=string.format("%06x_%08x",rgb,sprite)
    if styles[key] then return styles[key].id end
    -- Reuse the same VISE look across visits. A name can be rebound only
    -- after the previous style and every blip using it have been released.
    local slot=preferred[key] or 1
    for _=1,48 do
        if not slots[slot] then break end
        slot=slot%48+1
    end
    if slots[slot] then return nil end
    local ok,style=pcall(ui.map.style,"vm2_slot_"..slot,{
        parent=safehouse,sprite=sprite,sprite_color=rgb,frame_color=0x151823
    })
    if not ok or type(style)~="number" or style==0 then return nil end
    preferred[key]=preferred[key] or slot
    slots[slot]=true
    styles[key]={id=style,slot=slot}
    return style
end
local function make(opts)
    local ok,handle,err=pcall(ui.blip,opts)
    if not ok or not handle or handle==0 then
        opts.text=nil
        ok,handle,err=pcall(ui.blip,opts)
    end
    if ok and type(handle)=="number" and handle~=0 then return handle end
    return nil,err
end
-- The desktop prepends its bundled icons. Feeds supply only a lookup key.
-- Decode on first use. Never swap a global GTA sprite or load a user path.
local custom={}
local function artwork(key)
    if not key or key=="" then return nil end
    if custom[key]~=nil then return custom[key] end
    local map=ui.map
    local runs=vmMapArtwork and vmMapArtwork[key]
    if not runs or not map or not map.sprite or not map.remove_sprite or not map.style then return nil end
    local pixels={}
    for count,r,g,b,a in runs:gmatch("(%x%x)(%x%x)(%x%x)(%x%x)(%x%x)") do
        local pixel=string.char(tonumber(r,16),tonumber(g,16),tonumber(b,16),tonumber(a,16))
        pixels[#pixels+1]=string.rep(pixel,tonumber(count,16))
    end
    local ok,id=pcall(map.sprite,"vm2_"..key,{rgba=table.concat(pixels),width=vmIconSize,height=vmIconSize,frame="none"})
    custom[key]=ok and type(id)=="number" and id>0 and id or false
    return custom[key]
end
local function create(p,stock)
    local sprite=vise.joaat(p.sprite~="" and p.sprite or "blip_discoverables")
    local icon=not stock and artwork(p.art)
    if icon then
        local look=register(0xFFFFFF,icon)
        if look then
            local h=make({coords={p.x,p.y,p.z},scale=0.78,text=p.name,style=look})
            if h then return h,1,p.color,look end
        end
    end
    local style=nil
    if not stock then style=register(p.color,sprite) end
    local opts={coords={p.x,p.y,p.z},scale=0.78,text=p.name,style=style}
    if style then
        local h=make(opts)
        if h then return h,1,p.color,style end
    end
    -- The sprite setter can reset tint. Apply a modifier only after creation.
    opts.style=safehouse
    opts.text=p.name
    opts.sprite=sprite
    local h=make(opts)
    if not h then return nil end
    local tone=nearest(p.color)
    if vise.native and vise.native.call then
        local ok,applied=pcall(vise.native.call,"MAP::BLIP_ADD_MODIFIER","i32,u32->b",h,tone[2])
        if ok and applied==true then return h,2,tone[1] end
    end
    return h,3,nil
end
-- Match the VISE GameUI existence check. DOES_BLIP_EXIST alone can return
-- false from a different game script. An unavailable native is inconclusive.
local function present(handle)
    local native=vise.native
    if not native or not native.call or not native.available() then return nil end
    local ok,x,y,z=pcall(native.call,"MAP::GET_BLIP_COORDS","i32->v3",handle)
    if not ok or type(x)~="number" or type(y)~="number" or type(z)~="number" then return nil end
    if x~=0 or y~=0 or z~=0 then return true end
    local valid,exists=pcall(native.call,"MAP::DOES_BLIP_EXIST","i32->b",handle)
    if valid and type(exists)=="boolean" then return exists end
end
local function visualKey(p,stock)
    local sprite=not stock and artwork(p.art) and p.art or (p.sprite~="" and p.sprite or "blip_discoverables")
    local rgb=stock and nearest(p.color)[1] or p.color
    return string.format("%.17g/%.17g/%.17g/%s/%06x",p.x+0,p.y+0,p.z+0,sprite,rgb)
end
local function updateBlips(frame)
    retryBlips,retryDelay=false,0
    local keep,blocked,available={},{},0
    local stock=frame and frame.palette==true
    if frame and frame.blips then
        -- A shooting range can have several challenges at exactly one spot.
        -- Share the drawing only. The menu and its indices use frame.pins.
        for _,p in ipairs(frame.pins) do
            local key=visualKey(p,stock)
            if not keep[key] then available=available+1 end
            if not keep[key] or (blips[key] and blips[key].p.id==p.id) then keep[key]=p end
        end
    end
    for key,held in pairs(blips) do
        local p=keep[key]
        if held.retiring and present(held.handle)==false then
            -- GameUI.update finished a queued removal between frames.
            blips[key]=nil
        elseif held.retiring or not p or p.name~=held.p.name or held.stock~=stock then
            -- VISE may queue removal until the owning game script ticks.
            -- Keep the handle and its style until removal really completes.
            local ok,removed=pcall(ui.remove_blip,held.handle)
            local alive=present(held.handle)
            if alive==false or (alive==nil and ok and removed) then
                blips[key]=nil
            else
                held.retiring=true
                blocked[held.p.id]=true
                retryBlips=true
            end
        elseif present(held.handle)==false then
            -- A save reload may have dropped the handle. Let GameUI release
            -- its text key before restoring the drawing on this fresh frame.
            pcall(ui.remove_blip,held.handle)
            blips[key]=nil
        else
            held.p=p
        end
    end
    -- Retiring blips still count against the user's selected limit.
    releaseUnusedStyles()
    for _ in pairs(blips) do available=available-1 end
    for key,p in pairs(keep) do
        if available>0 and not blips[key] and not blocked[p.id] then
            local handle,mode,rgb,style=create(p,stock)
            if handle then
                available=available-1
                blips[key]={handle=handle,p=p,mode=mode,rgb=rgb,stock=stock,style=style}
            end
        end
    end
    releaseUnusedStyles()
end
local function report(frame)
    local modes,colors,n,c={0,0,0},{},0,0
    for _,b in pairs(blips) do
        n=n+1
        modes[b.mode]=modes[b.mode]+1
        if b.rgb and not colors[b.rgb] then colors[b.rgb]=true c=c+1 end
    end
    vise.log("VMBETA "..frame.seq.." ready "..n.." "..modes[1].." "..modes[2].." "..modes[3].." "..c)
end
local function tell(action)
    vise.log("VMBETA "..current.seq.." "..action.." "..tostring(choice))
end
local function show()
    local p=current.pins[choice]
    toast(p and (tostring(choice).."/"..tostring(#current.pins).."   "..p.name) or "—")
end
local function down(fn,key)
    if not fn then return false end
    local ok,v=pcall(fn,key)
    return ok and v==true
end
local function controls()
    if not current.controls then menu=false return end
    local function pressed(key,button)
        return down(input.just_pressed,key) or down(input.pad_just_pressed,button)
    end
    if (down(input.is_down,"ALT") and down(input.just_pressed,"N")) or
       (down(input.pad_is_down,"LB") and down(input.pad_just_pressed,"Y")) then
        menu=not menu
        if menu then show() else toast("×") end
    elseif menu then
        if pressed("BACKSPACE","B") then menu=false
        elseif pressed("UP","DPAD_UP") then tell("prev")
        elseif pressed("DOWN","DPAD_DOWN") then tell("next")
        elseif #current.pins>0 then
            if pressed("LEFT","DPAD_LEFT") then choice=(choice-2)%#current.pins+1 show()
            elseif pressed("RIGHT","DPAD_RIGHT") then choice=choice%#current.pins+1 show()
            elseif pressed("ENTER","A") then tell("gps") menu=false
            elseif pressed("F8","X") then tell("mark") menu=false end
        end
    end
end
local function coordinate(n)
    return type(n)=="number" and math.abs(n)<=100000
end
vise.events.on("vm_beta:frame",function(data)
    if type(data)~="table" or type(data.seq)~="string" or #data.seq~=16 or not data.seq:match("^%x+$")
       or type(data.blips)~="boolean" or type(data.controls)~="boolean"
       or type(data.pins)~="table" or #data.pins>48 then return end
    for _,seq in ipairs(recent) do if seq==data.seq then return end end
    local ids={}
    for _,p in ipairs(data.pins) do
        if type(p)~="table" or type(p.id)~="string" or p.id=="" or ids[p.id]
           or type(p.name)~="string" or type(p.sprite)~="string" or type(p.color)~="number"
           or (p.art~=nil and (type(p.art)~="string" or #p.art>64 or p.art:find("[^%w_%-]")))
           or p.color%1~=0 or p.color<0 or p.color>0xFFFFFF
           or not coordinate(p.x) or not coordinate(p.y) or not coordinate(p.z) then return end
        ids[p.id]=true
    end
    table.insert(recent,data.seq)
    if #recent>32 then table.remove(recent,1) end
    -- An old feed may still exist on disk after an exit. Wait for a new sequence.
    if not current and not first then first=data.seq vise.log("VMBETA "..first.." hello 0") return end
    if data.seq==first or (current and current.seq==data.seq) then return end
    pending=data
end)
vise.on_tick(function(dt)
    if type(dt)~="number" or dt<=0 or dt>0.5 then dt=0.016 end
    elapsed=elapsed+dt
    retry=retry+dt
    if not current and not pending and retry>=3 then
        retry=0
        vise.events.emit("vm_beta:request",true)
    end
    if pending then
        local old=current and current.pins[choice]
        current=pending
        pending=nil
        elapsed=0
        choice=1
        local kept=false
        if old then
            for i,p in ipairs(current.pins) do if p.id==old.id then choice=i kept=true break end end
        end
        if menu and not kept then menu=false end
        updateBlips(current)
        if current.notice~="" and current.untilMs~=lastNotice then
            lastNotice=current.untilMs
            toast(current.notice)
        end
        report(current)
    end
    if current and elapsed>25 then
        updateBlips(nil)
        current=nil
        first=nil
        menu=false
        return
    end
    if current or retryBlips then pcall(ui.update) end
    if retryBlips then
        retryDelay=retryDelay+dt
        if retryDelay>=1 then
            updateBlips(current)
            if current then report(current) end
        end
    end
    if current then controls() end
end)
vise.on_unload(function()
    updateBlips(nil)
    -- GameUI owns deferred releases if the game is paused at unload.
    if not next(blips) and not next(styles) and ui.map then
        for key,id in pairs(custom) do
            if id then pcall(ui.map.remove_sprite,"vm2_"..key) end
        end
    end
end)
vise.events.emit("vm_beta:request",true)
