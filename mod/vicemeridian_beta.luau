-- ViceMeridian Beta / local map companion. Only owns the blips it creates.
local ui = require("game_ui")
local input = vise.input
local current, pending, first = nil, nil, nil
local blips = {}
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
local styleNames, styles, styleCount = {}, {}, 0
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
local function freeStyles()
    if ui.map and ui.map.remove_style then
        for name in pairs(styles) do pcall(ui.map.remove_style,name) end
    end
    styles={}
end
local function clear()
    for id,held in pairs(blips) do
        pcall(ui.remove_blip,held.handle)
        blips[id]=nil
    end
    freeStyles()
end
local function register(rgb,sprite)
    if not ui.map or not ui.map.style then return nil end
    local name=string.format("vm2_%06x_%08x",rgb,sprite)
    if styles[name] then return styles[name] end
    if not styleNames[name] and styleCount>=48 then return nil end
    local ok,style=pcall(ui.map.style,name,{
        parent=safehouse,sprite=sprite,sprite_color=rgb,frame_color=0x151823
    })
    if not ok or type(style)~="number" or style==0 then return nil end
    if not styleNames[name] then
        styleNames[name]=true
        styleCount=styleCount+1
    end
    styles[name]=style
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
local function create(p,stock)
    local sprite=vise.joaat(p.sprite~="" and p.sprite or "blip_discoverables")
    local style=nil
    if not stock then style=register(p.color,sprite) end
    local opts={coords={p.x,p.y,p.z},scale=0.78,text=p.name,style=style}
    if style then
        local h=make(opts)
        if h then return h,1,p.color end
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
local function updateBlips(frame)
    local keep = {}
    if frame.blips then
        for _,p in ipairs(frame.pins) do
            if type(p.sprite)=="string" and type(p.color)=="number" then keep[p.id]=p end
        end
    end
    local stock=frame.palette==true
    for id,held in pairs(blips) do
        local p = keep[id]
        if not p or held.p.x ~= p.x or held.p.y ~= p.y or held.p.z ~= p.z or held.p.name ~= p.name
          or held.p.color~=p.color or held.p.sprite~=p.sprite or held.stock~=stock then
            pcall(ui.remove_blip,held.handle)
            blips[id] = nil
        end
    end
    if stock or not frame.blips then freeStyles() end
    for id,p in pairs(keep) do
        if not blips[id] then
            local handle,mode,rgb=create(p,stock)
            if handle then blips[id]={handle=handle,p=p,mode=mode,rgb=rgb,stock=stock} end
        end
    end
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
vise.events.on("vm_beta:frame",function(data)
    if type(data)~="table" or type(data.seq)~="string" or type(data.pins)~="table" or #data.pins>48 then return end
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
    if not current then return end
    if elapsed>25 then
        clear()
        current=nil
        first=nil
        menu=false
        return
    end
    pcall(ui.update)
    controls()
end)
vise.on_unload(clear)
vise.events.emit("vm_beta:request",true)
