'use strict';
// Execute the unmodified VISE bridge and Rust feed sender with local mocks.
// No game process, installed scripts or profile files are opened by the test.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const bridge=read('game-icons.inc')+'\n'+read('../../mod/vicemeridian_beta.luau');
const sender=read('beta.rs').match(/const SENDER:\s*&str\s*=\s*r#"([\s\S]*?)"#;/)?.[1];
if(!sender)throw Error('Missing VISE feed');
const test=String.raw`
local actions, notices, slots, ticks, unload, pressed = {}, {}, {}, {}, nil, {}
local handles, created, removed, fallback, requests = {}, 0, 0, 0, 0
local bad_handle, missing_hud, remove_failure, native_ready = false, false, false, true
local expired
local queued={}
local style_ids, active_styles, modifiers, next_style = {}, {}, {}, 0xA1010000
local style_failure, modifier_failure, invalid_call, reject_custom = false, false, nil, false
local style_attempts, modifier_attempts = 0, 0
local SAFEHOUSE=0xFA79D23F
local sprites={blip_cash=0xAB123456, blip_car=0xBC234567, blip_waypoint=0xCD345678, blip_discoverables=0xC9086853,
    blip_style_safehouse=SAFEHOUSE}
local function hash(name)
    if type(name)~="string" then invalid_call="expected sprite name" return 0 end
    return sprites[string.lower(name)]
end
local function add_style(name,options)
    style_attempts=style_attempts+1
    if type(name)~="string" or name=="" or options.parent~=SAFEHOUSE or
       type(options.sprite)~="number" or options.frame_color~=0x151823 or
       type(options.sprite_color)~="number" or options.sprite_color<0 or options.sprite_color>0xFFFFFF then
        invalid_call="invalid style options" return nil
    end
    if style_failure=="throw" then error("missing provider") end
    if style_failure then return nil,"unsupported" end
    if not style_ids[name] then next_style=next_style+1 style_ids[name]=next_style end
    local id=style_ids[name]
    active_styles[id]=options
    return id
end
local function remove_style(name)
    local id=style_ids[name]
    if not id or not active_styles[id] then invalid_call="unknown style" return false end
    for _,blip in pairs(handles) do
        if blip.style==id then invalid_call="style freed before its last blip" return false end
    end
    active_styles[id]=nil
    return true
end
local function apply_modifier(name,sig,id,modifier)
    if name=="MAP::GET_BLIP_COORDS" then
        assert(sig=="i32->v3")
        if not handles[id] then return 0,0,0 end
        local xyz=handles[id].coords
        return xyz[1],xyz[2],xyz[3]
    end
    if name=="MAP::DOES_BLIP_EXIST" then
        assert(sig=="i32->b")
        return handles[id]~=nil
    end
    modifier_attempts=modifier_attempts+1
    if name~="MAP::BLIP_ADD_MODIFIER" or sig~="i32,u32->b" or not handles[id]
       or handles[id].style~=SAFEHOUSE or type(modifier)~="number" then
        invalid_call="invalid blip modifier" return false
    end
    if modifier_failure=="throw" then error("native unavailable") end
    if modifier_failure then return false end
    modifiers[id]=modifier
    return true
end
local function button(key) return pressed[key] == true end
local function add_blip(opts)
    if opts.text == "no text" then fallback=fallback+1 return nil,"text unavailable" end
    if reject_custom and opts.style~=SAFEHOUSE then return nil,"style unavailable" end
    if opts.color~=nil or opts.scale~=0.78 or #opts.coords~=3 or
        (opts.style==SAFEHOUSE and type(opts.sprite)~="number") or
        (opts.style~=SAFEHOUSE and (not active_styles[opts.style] or opts.sprite~=nil)) then
        invalid_call="invalid blip options" return nil
    end
    created=created+1
    handles[created]=opts
    return created
end
local function remove_blip(id)
    if not native_ready then return false end
    if remove_failure=="throw" then error("busy") end
    if remove_failure=="queued" then queued[id]=true return true end
    if remove_failure then return false end
    if id==expired then expired=nil return false end
    if not handles[id] then bad_handle=true return false end
    handles[id]=nil
    modifiers[id]=nil
    removed=removed+1
    return true
end
local ui = {
    capabilities={map_styles="native"},
    map={style=add_style,remove_style=remove_style},
    update=function()
        if not remove_failure then
            for id in pairs(queued) do remove_blip(id) queued[id]=nil end
        end
    end,
    hud={show=function(kind,title,body,opts)
        if missing_hud and kind~="hint" then return false,"native HUD message types not installed" end
        notices[#notices+1]={kind,title,body,opts}
        return #notices
    end},
    blip=add_blip,remove_blip=remove_blip
}
local vise={
    input={just_pressed=button,pad_just_pressed=button,is_down=button,pad_is_down=button},
    joaat=hash,
    native={available=function() return native_ready end,call=apply_modifier},
    events={
        on=function(name,cb) slots[name]=cb end,
        emit=function(name,value)
            if name=="vm_beta:request" then requests=requests+1 end
            if slots[name] then slots[name](value) end
        end
    },
    on_tick=function(cb) ticks[#ticks+1]=cb end,
    on_unload=function(cb) unload=cb end,
    log=function(msg) actions[#actions+1]=msg end
}
local function require(name) assert(name=="game_ui") return ui end
local function attach()
`+bridge+String.raw`
end
local function clear_sender()
    ticks[2]=nil
    slots["vm_beta:request"]=nil
end
local function install(data)
    clear_sender()
`+sender+String.raw`
end
local function tick(dt,buttons)
    pressed=buttons or {}
    if ticks[2] then ticks[2](dt) end
    ticks[1](dt)
    pressed={}
end
local function press(a,b)
    local keys={[a]=true}
    if b then keys[b]=true end
    tick(.016,keys)
end
local function point(id,x,label,color,sprite)
    return {id=id,name=label or id,x=x,y=40,z=12,color=color or 0xFFD464,sprite=sprite or "blip_cash"}
end
local function packet(seq,pins,notice,time,palette)
    return {seq=string.format("%016x",seq),controls=true,blips=true,palette=palette==true,notice=notice or "",untilMs=time or 0,pins=pins}
end
local function expect(seq,msg)
    local want="VMBETA "..string.format("%016x",seq).." "..msg
    assert(actions[#actions]==want,"expected "..want..", got "..tostring(actions[#actions]))
end
local function frame(data)
    install(data)
    tick(.016)
    assert(not invalid_call,invalid_call or "")
end
local function check_pin(pin,modifier)
    for id,opts in pairs(handles) do
        if opts.coords[1]==pin.x then
            if modifier then
                assert(opts.style==SAFEHOUSE and opts.sprite==hash(pin.sprite~="" and pin.sprite or "blip_discoverables"),"wrong fallback sprite or style")
                assert(modifiers[id]==modifier,"incorrect palette modifier for "..pin.id)
            else
                local style=active_styles[opts.style]
                assert(style and style.sprite_color==pin.color,"wrong RGB for "..pin.id)
                assert(style.sprite==hash(pin.sprite) and modifiers[id]==nil,"wrong sprite or duplicate colouring")
            end
            return
        end
    end
    error("missing blip "..pin.id)
end
attach()
assert(requests==1 and #ticks==1)
for i=1,7 do tick(.5) end
assert(requests>1,"no retry for the first feed")
local big={}
for i=1,49 do big[i]=point(i,i) end
frame(packet(1,big))
frame({seq=25,pins={}})
assert(#actions==0 and created==0,"malformed frame accepted")
local a,b=point("A",100,"Карточка"),point("B",200,"no text",0xAA81DE,"blip_car")
frame(packet(2,{a,b},"stale",1))
expect(2,"hello 0")
frame(packet(2,{a,b},"stale",1))
assert(created==0 and #notices==0 and #actions==1,"old feed should not draw anything")
frame(packet(3,{a,b},"Карточка найдена",2))
expect(3,"ready 2 2 0 0 2")
check_pin(a)
check_pin(b)
assert(created==2 and fallback==1 and #notices==1 and notices[1][3]=="Карточка найдена")
frame(packet(3,{}))
assert(#actions==2 and removed==0,"duplicate sequence")
frame(packet(4,{b,a},"Карточка найдена",2))
expect(4,"ready 2 2 0 0 2")
assert(#notices==1 and removed==0 and created==2,"unchanged blips or repeated notification")
press("ALT","N")
if(notices[#notices][3]:sub(1,1)=="2") then press("RIGHT") end
press("LEFT")
press("RIGHT")
press("UP")
expect(4,"prev 1")
press("DOWN")
expect(4,"next 1")
press("ENTER")
expect(4,"gps 1")
local count=#actions
press("F8")
assert(#actions==count,"menu stayed open after GPS")
press("LB","Y")
press("DPAD_LEFT")
press("DPAD_UP")
expect(4,"prev 2")
press("DPAD_DOWN")
expect(4,"next 2")
frame(packet(5,{a,b}))
press("X")
expect(5,"mark 1")
press("LB","Y")
press("DPAD_RIGHT")
press("A")
expect(5,"gps 2")
press("ALT","N")
press("F8")
expect(5,"mark 2")
local moved=point("B",201,"B",b.color,b.sprite)
frame(packet(6,{moved,a}))
expect(6,"ready 2 2 0 0 2")
assert(created==3 and removed==1,"moved pin must be replaced once")
local disabled=packet(7,{a})
disabled.controls=false
disabled.blips=false
frame(disabled)
expect(7,"ready 0 0 0 0 0")
assert(not next(active_styles),"styles kept after hiding blips")
count=#actions
press("LB","Y")
press("X")
press("ALT","N")
press("ENTER")
assert(#actions==count and removed==3 and next(handles)==nil)
missing_hud=true
frame(packet(8,{a},"fallback",3))
assert(notices[#notices][1]=="hint" and notices[#notices][3]=="fallback","missing native HUD fallback")
missing_hud=false
clear_sender()
for i=1,51 do tick(.5) end
assert(removed==4 and next(handles)==nil and not next(active_styles),"stale pins or styles")
frame(packet(9,{a}))
expect(9,"hello 0")
frame(packet(10,{a}))
expect(10,"ready 1 1 0 0 1")
check_pin(a)
-- Same ID and location, different RGB. Then change just the sprite.
local purple=point("A",100,a.name,b.color)
frame(packet(11,{purple}))
check_pin(purple)
frame(packet(12,{a,b,point("D",300,"Same RGB",a.color,"blip_car")}))
expect(12,"ready 3 3 0 0 2")
check_pin(a)
check_pin(b)
check_pin(point("D",300,"Same RGB",a.color,"blip_car"))
local changed=point("A",100,a.name,a.color,"blip_car")
frame(packet(13,{changed,b}))
check_pin(changed)
local n=style_attempts
frame(packet(14,{changed,b},nil,nil,true))
expect(14,"ready 2 0 2 0 2")
assert(not next(active_styles) and n==style_attempts,"palette must release and bypass styles")
check_pin(changed,0x020EAFA0)
check_pin(b,0x3B249995)
local before=modifier_attempts
frame(packet(15,{b,changed},nil,nil,true))
assert(modifier_attempts==before,"unchanged blips recoloured")
frame(packet(16,{changed,b}))
expect(16,"ready 2 2 0 0 2")
check_pin(changed)
check_pin(b)
assert(not next(modifiers),"palette retained after RGB switch")
frame(packet(17,{},nil,nil,true))
style_failure=true
frame(packet(18,{a}))
expect(18,"ready 1 0 1 0 1")
check_pin(a,0x020EAFA0)
style_failure="throw"
frame(packet(19,{b}))
expect(19,"ready 1 0 1 0 1")
check_pin(b,0x3B249995)
style_failure=false
modifier_failure=true
frame(packet(20,{a},nil,nil,true))
expect(20,"ready 1 0 0 1 0")
modifier_failure="throw"
frame(packet(21,{b},nil,nil,true))
expect(21,"ready 1 0 0 1 0")
modifier_failure=false
frame(packet(22,{a,b}))
expect(22,"ready 2 2 0 0 2")
-- A failed custom marker after successful style registration must also
-- fall back to a stock marker and receive the modifier after creation.
reject_custom=true
frame(packet(23,{point("F",400,"Fallback")}))
expect(23,"ready 1 0 1 0 1")
reject_custom=false
local tones={
    {0xFFD464,0x020EAFA0},{0xAA81DE,0x3B249995},{0x49AC59,0x0493C56C},
    {0xD8303A,0x4A03AC42},{0x5DD5F0,0xBAA4FFB4},{0xFAB708,0x1AD05544},
    {0xAB5215,0x5496DDC0},{0xFF74A6,0x550E9B04},{0xFFFFFF,0x3E772F40},
    {0x888888,0x4BDC0561},{0x54EDB1,0x0493C56C},{0xFFD465,0x020EAFA0}
}
local pins={}
for i,tone in ipairs(tones) do pins[i]=point("T"..i,500+i,"Tone",tone[1]) end
frame(packet(24,pins,nil,nil,true))
expect(24,"ready 12 0 12 0 10")
for i,pin in ipairs(pins) do check_pin(pin,tones[i][2]) end
local map=ui.map
ui.map=nil
local default_pin=point("G",800,"Unknown sprite",a.color,"")
frame(packet(25,{default_pin}))
expect(25,"ready 1 0 1 0 1")
check_pin(default_pin,0x020EAFA0)
ui.map=map
-- Rebind unused slots. Old looks must not consume the active budget.
local many={}
for i=1,48 do many[i]=point("N"..i,1000+i,"Crowded",0x111100+i) end
frame(packet(26,many))
local names,live,stock=0,0,0
for _ in pairs(style_ids) do names=names+1 end
for _ in pairs(handles) do live=live+1 end
for _ in pairs(modifiers) do stock=stock+1 end
assert(names==48 and live==48 and stock==0,"custom style slots not reused")
frame(packet(27,{a,b}))
expect(27,"ready 2 2 0 0 2")
-- Several missions may share a map icon, while every target keeps its menu index.
local twin=point("Twin",a.x,"Different mission")
local upstairs=point("Up",a.x,"Another floor")
local car=point("Car",a.x,"Another sprite",a.color,"blip_car")
local violet=point("Violet",a.x,"Another colour",b.color)
upstairs.z=a.z+5
local start=created
frame(packet(28,{a,twin,upstairs,car,violet}))
expect(28,"ready 4 4 0 0 2")
assert(created==start+3,"overlapping missions spawned duplicate blips")
press("ALT","N")
press("RIGHT")
press("ENTER")
expect(28,"gps 2")
start=created
frame(packet(29,{twin,a,upstairs,violet,car}))
assert(created==start,"reordering coincident pins replaced a stable blip")
press("ALT","N")
press("F8")
expect(29,"mark 1")
-- An old sender may repeat a previous frame after the new feed was loaded.
count=#actions
frame(packet(28,{b}))
frame(packet(30,{a,point("A",600)}))
frame(packet(31,{{}}))
assert(#actions==count and created==start,"replay or malformed point changed the map")
frame(packet(32,{a}))
expect(32,"ready 1 1 0 0 1")
local function liveCount()
    local n=0
    for _ in pairs(handles) do n=n+1 end
    return n
end
assert(liveCount()==1)
-- If a game reload removed the icon, the next fresh frame must restore it once.
local lost=next(handles)
expired=lost
handles[lost]=nil
removed=removed+1
start=created
frame(packet(33,{a}))
assert(not expired and created==start+1 and liveCount()==1,"lost blip not restored")
frame(packet(34,{a}))
assert(created==start+1,"restored blip duplicated")
for i,failure in ipairs({"throw","queued",true}) do
    remove_failure=failure
    start=created
    frame(packet(34+i,{point("A",100+i)}))
    assert(created==start and liveCount()==1,"replacement spawned before previous blip was removed")
    remove_failure=false
    for _=1,3 do tick(.5) end
    assert(created==start+1 and liveCount()==1,"failed removal not retried")
    assert(not bad_handle,"deferred removal was performed twice")
end
frame(packet(38,{}))
assert(liveCount()==0 and not next(active_styles),"empty enabled feed retained blips or styles")
frame(packet(39,{a}))
native_ready=false
clear_sender()
for i=1,51 do tick(.5) end
assert(liveCount()==1 and next(active_styles),"style freed while game temporarily unavailable")
native_ready=true
for i=1,3 do tick(.5) end
assert(liveCount()==0 and not next(active_styles),"stale blips did not clear after a pause")
frame(packet(40,{a}))
expect(40,"hello 0")
frame(packet(41,{a}))
expect(41,"ready 1 1 0 0 1")
unload()
assert(liveCount()==0 and not next(active_styles))
ticks,slots={},{}
attach()
frame(packet(41,{a}))
expect(41,"hello 0")
assert(liveCount()==0,"reloaded bridge rendered the old feed")
frame(packet(42,{a}))
expect(42,"ready 1 1 0 0 1")
frame(packet(43,{a,point("Tone",a.x,"Another tint",0xFFD465)},nil,nil,true))
expect(43,"ready 1 0 1 0 1")
remove_failure=true
frame(packet(430,{b}))
assert(liveCount()==1,"a retiring icon exceeded the selected limit")
remove_failure=false
for i=1,3 do tick(.5) end
check_pin(b)
local previous={}
for i=1,48 do previous[i]=point("old"..i,700+i) end
frame(packet(44,previous))
remove_failure=true
frame(packet(45,many))
assert(liveCount()==48,"retiring icons exceeded the budget")
remove_failure=false
for i=1,3 do tick(.5) end
assert(liveCount()==48)
for _,opts in pairs(handles) do assert(opts.coords[1]>1000,"retired blip survived") end
local art,loads,drops={},0,0
ui.map.sprite=function(name,opts)
    loads=loads+1
    if name=="vm2_book-ffd464" then return nil,"out_of_memory" end
    if art[name] or opts.frame~="none" or opts.width~=96 or opts.height~=96
       or #opts.rgba~=96*96*4 or not opts.rgba:find("[^%z]") then
        invalid_call="invalid or duplicated custom art" return nil
    end
    art[name]=0x4D535052+loads
    return art[name]
end
ui.map.remove_sprite=function(name)
    if not art[name] or next(active_styles) or next(handles) then invalid_call="unreleased style" end
    art[name]=nil
    drops=drops+1
    return true
end
local eye=point("Eye",20,"Scan",0x70DAF1,"blip_discoverables")
eye.art="scan-70daf1"
local same=point("Twin",20,"Scan",0x70DAF1,"blip_cash")
same.art=eye.art
local rock=point("Stone",20,"Stone",0x70DAF1,"blip_discoverables")
rock.art="meteor-70daf1"
frame(packet(46,{eye,same,rock}))
assert(liveCount()==2 and loads==2,"custom icons deduplicated by fallback")
local seen={}
for _,opts in pairs(handles) do
    local style=active_styles[opts.style]
    assert(style.sprite_color==0xFFFFFF)
    seen[style.sprite]=true
end
assert(seen[art["vm2_scan-70daf1"]] and seen[art["vm2_meteor-70daf1"]])
start=created
frame(packet(47,{same,rock,eye}))
assert(created==start and loads==2,"repeated frame recreated custom artwork")
local missing=point("Missing",25,"Book")
missing.art="book-ffd464"
frame(packet(48,{missing}))
check_pin(missing)
frame(packet(49,{eye,missing}))
assert(loads==3 and liveCount()==2,"failed sprite registration retried")
frame(packet(50,{eye},nil,nil,true))
check_pin(eye,0xBAA4FFB4)
frame(packet(51,{eye}))
assert(loads==3 and liveCount()==1)
local invalid=point("Invalid",60)
invalid.art="../scan"
frame(packet(52,{invalid}))
assert(liveCount()==1 and loads==3 and handles[next(handles)].coords[1]==20)
unload()
assert(drops==2 and not next(art),"custom sprites leaked across reload")
assert(not invalid_call,invalid_call or "")
assert(not bad_handle and created==removed and next(handles)==nil and not next(active_styles),"leak or invalid handle")
`;
// A normal standalone Lua interpreter is sufficient for this Luau subset.
// On Windows OBS also ships a Lua 5.1-compatible library with a public C API.
function run(){
 const options={encoding:'utf8',input:test,windowsHide:true,timeout:60000};
 const exe=process.env.VM_LUA||'lua';
 const cli=spawnSync(exe,['-'],options);
 if(cli.error?.code!=='ENOENT'||process.env.VM_LUA)return [exe,cli];
 if(process.platform!=='win32'||!fs.existsSync('C:/Program Files/obs-studio/bin/64bit/lua51.dll'))
   throw Error('Set VM_LUA to the Lua executable to run VISE mocks.');
 const cmd=String.raw`
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
public static class LuaCheck {
    const string DLL="C:/Program Files/obs-studio/bin/64bit/lua51.dll";
    [DllImport(DLL)] static extern IntPtr luaL_newstate();
    [DllImport(DLL)] static extern void luaL_openlibs(IntPtr L);
    [DllImport(DLL)] static extern int luaL_loadstring(IntPtr L, byte[] text);
    [DllImport(DLL)] static extern int lua_pcall(IntPtr L,int args,int results,int handler);
    [DllImport(DLL)] static extern IntPtr lua_tolstring(IntPtr L,int n,IntPtr len);
    [DllImport(DLL)] static extern void lua_close(IntPtr L);
    public static void Run() {
        var L=luaL_newstate();
        if(L==IntPtr.Zero)throw new Exception("Lua state");
        try {
            luaL_openlibs(L);
            var bytes=new MemoryStream();
            Console.OpenStandardInput().CopyTo(bytes);
            bytes.WriteByte(0);
            if(luaL_loadstring(L,bytes.ToArray())!=0||lua_pcall(L,0,0,0)!=0)
                throw new Exception(Marshal.PtrToStringAnsi(lua_tolstring(L,-1,IntPtr.Zero)));
        } finally {lua_close(L);}
    }
}
'@
[LuaCheck]::Run()
`;
 return ['Lua 5.1 (OBS)',spawnSync('pwsh.exe',['-NoProfile','-NonInteractive','-Command',cmd],options)];
}
const [runtime,result]=run();
if(result.error)throw result.error;
if(result.status!==0)throw Error(result.stderr||result.stdout||'Lua exit '+result.status);
console.log('Passed VISE mocks using '+runtime+': handshake, RGB styles, palette, fallback, notices, keyboard, gamepad, timeout, unload.');
// Check the desktop endpoint as well. Use its actual event parser and snapshot.
async function desktop(){
 let now=100000,frame,finds=0;
 const gps=[],cycles=[];
 const stops=['A','B','C','D'].map((id,i)=>({id,x:30+i*10,y:0,z:10,c:'shop'}));
 stops[2].fill='#fFd464';
 stops[2].sprite='blip_cash';
 stops[2].ic='package-ffd464.svg';
 const c=vm.createContext({
   disk:{betaGameV1:{enabled:true,count:2}},Date:{now:()=>now},crypto:require('node:crypto').webcrypto,
   document:{getElementById:()=>null},vmSwitching:false,vmDlg:{open:false},selectedPoi:null,
   foundSet:new Set(),poiItems:stops,progressItems:()=>stops,selectedCardKeys:()=>new Set(),cardPoints:[],isCardReport:()=>false,vmPoints:new Map(stops.map(p=>[p.id,p])),
   freshStart:()=>({x:0,y:0,gps:true}),isTracked:()=>true,filterAllows:()=>true,placeTitle:p=>p.id,
   pinFillForItem:(p,color)=>p.fill||color,catById:new Map([['shop',{color:'#aa81de'}]]),vmBetaSprite:p=>p.sprite||'blip_car',
   pinIcon:(p,cat)=>p.ic||cat?.icon,vmBetaArtwork:file=>file?.endsWith('.svg')?file.slice(0,-4):'',
   vmAlbumVehicles:()=>({owned:new Set()}),pinVersion:0,trip:{legs:[{stop:stops[2]}]},
   async invoke(cmd,arg){assert.equal(cmd,'beta_feed');frame=arg.frame},
   vmBetaCyclePreset(delta){cycles.push(delta);return 'Набор'},
   setGameWaypoint(...args){gps.push(args)},saveFound(){finds++},updateProgressUI(){},markRenderDirty(){}
 });
 vm.runInContext(read('beta.js'),c);
 await c.vmBetaPulse(true);assert.match(frame.seq,/^[0-9a-f]{16}$/);
 assert.deepEqual(Array.from(frame.pins,p=>p.id),['C','A'],'route pins before nearest pins');
 assert.equal(frame.blips,false,'game pins require explicit opt-in');
 assert.equal(frame.palette,false);
 assert.deepEqual(Array.from(frame.pins,p=>[p.color,p.sprite]),[[0xFFD464,'blip_cash'],[0xAA81DE,'blip_car']]);
 assert.deepEqual(Array.from(frame.pins,p=>p.art),['package-ffd464','']);
 assert.equal(c.vmBetaColor({c:'shop',fill:'#000000'}),0);
 assert.equal(c.vmBetaColor({c:'no-category',fill:'wrong'}),0xF9F9F9);
 const old=frame.seq;
 c.vmBetaEvent(old+' hello 0');
 now+=1500;await c.vmBetaPulse();assert.notEqual(old,frame.seq);
 const msg=body=>c.vmBetaEvent(frame.seq+' '+body);
 msg('ready 2');assert.equal(vm.runInContext('vmBetaCount',c),2);
 c.vmBetaEvent(old+' ready 8 8 0 0 1');
 assert.equal(vm.runInContext('vmBetaCount',c),2,'late acknowledgement must not replace a newer count');
 assert.equal(vm.runInContext('vmBetaPaint',c),null,'legacy script reported only a count');
 msg('ready 2 2 0 0 2');
 assert.deepEqual(Array.from(vm.runInContext('vmBetaPaint',c)),[2,0,0,2]);
 const seq=frame.seq;
 vm.runInContext('vmBetaSettings.palette=true',c);
 now+=1500;await c.vmBetaPulse();
 assert.notEqual(frame.seq,seq,'palette-only change must update the game');
 assert.equal(frame.palette,true);
 msg('ready 2 0 1 1 1');
 assert.deepEqual(Array.from(vm.runInContext('vmBetaPaint',c)),[0,1,1,1]);
 msg('gps 2');assert.deepEqual(gps,[[30,0,10,'A']]);
 msg('prev 1');msg('next 1');assert.deepEqual(cycles,[-1,1]);
 c.vmBetaEvent(old+' mark 1');msg('mark 0');msg('mark 3');
 c.vmDlg.open=true;msg('mark 1');c.vmDlg.open=false;
 c.vmSwitching=true;msg('mark 1');c.vmSwitching=false;
 assert.equal(finds,0,'outdated, invalid or blocked command');
 msg('mark 1');msg('mark 1');assert.equal(finds,1);
 assert.deepEqual([...c.foundSet],['C']);
 now+=22000;msg('mark 2');assert.equal(finds,1,'expired frame');
 c.foundSet.clear();
 const near={...stops[0],cardKey:'edition'},far={...stops[1],cardKey:'edition'};
 c.poiItems=[far,near,stops[3]];c.trip=null;
 const pins=()=>Array.from(c.vmBetaSnapshot().pins,p=>p.id);
 assert.deepEqual(pins(),['A','D'],'an alternate location must not displace the next distinct stop');
 c.trip={legs:[{stop:far},{stop:near},{stop:far}]};
 assert.deepEqual(pins(),['B','D'],'the route location wins over other locations');
 c.focusPin=near;vm.runInContext('vmBetaSettings.blips=true;vmPausePin=focusPin',c);
 assert.deepEqual(pins(),['A','D'],'explicit selection takes priority over the route');
 vm.runInContext('vmBetaSettings.routeOnly=true',c);
 assert.deepEqual(pins(),['B']);
 const ref={...near,c:'jump_reference',id:'sj_reference'};
 c.focusPin=ref;c.poiItems=[ref,stops[3]];c.trip={legs:[{stop:ref}]};
 vm.runInContext('vmBetaSettings.routeOnly=false;vmPausePin=focusPin',c);
 assert.deepEqual(pins(),['D'],'reference markers never reach VISE via route, focus or proximity');
 let writes=0;
 c.setTimeout=fn=>fn();
 c.invoke=async(_,arg)=>{if(++writes===1)throw Error('locked (os error 32)');frame=arg.frame};
 vm.runInContext('vmBetaSettings.controls=false;vmBetaSettings.blips=false;vmBetaSettings.alerts=false',c);
 await c.vmBetaPulse(true);
 assert.equal(writes,2,'recover from a single sharing violation');
 assert.equal(frame.pins.length,0,'turning off sends an empty frame');
 for(let i=0;i<277;i++){now+=650;await c.vmBetaPulse()}
 assert.equal(writes,2,'no background rewrites with all features off');
 vm.runInContext('vmBetaSettings.alerts=true',c);
 c.vmBetaNotify({title:'test'});
 await c.vmBetaPulse();
 assert.equal(frame.pins.length,0);assert.equal(frame.notice,'test');
 writes=0;
 c.invoke=async()=>{writes++;throw Error('locked (os error 33)')};
 await assert.rejects(c.vmBetaWrite(null),/os error 33/);assert.equal(writes,3,'bounded attempts');
 writes=0;
 c.invoke=async()=>{writes++;throw Error('file conflict')};
 await assert.rejects(c.vmBetaWrite(frame),/file conflict/);assert.equal(writes,1,'preserve edited files');
 console.log('Passed desktop VISE event and frame checks.');
}
desktop().catch(e=>{console.error(e);process.exitCode=1});
