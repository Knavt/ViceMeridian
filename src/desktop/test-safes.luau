-- Inject mod/vicemeridian_safes.luau at the comment and run with Luau.
local tick, unload, shown, draws, queries = nil, nil, nil, 0, 0
local player, available, xyz = "P", true, {0,0,0}
local prop, status, calls = nil, "closed", {}
local reward, owner, paid, slot = 0, 0, false, 0
local busy, overlay = false, false
local function measure(str,size,face,tracking)
    return utf8.len(str)*(size*.8+tracking)
end
local UI = {
    busy=function() return busy end,
    hud=function(fn)
        assert(not shown, "two panels")
        local opts={draw=fn, lines={}}
        shown=opts
        return {remove=function() assert(shown==opts) shown=nil end}
    end,
    draw={
        width=function() return 1920 end,
        cap_size=function(cap) return cap end,
        measure=measure,
        rect=function(x,y,w,h)
            assert(w>0 and h>0 and x>=650 and x+w<=1270 and y>=120 and y+h<=268)
            if not shown.right then
                assert(x+w/2>=959 and x+w/2<=961)
                shown.left,shown.right=x-3+48,x+w+3
            end
        end,
    },
    text=function(str,x,y,o)
        local half=measure(str,o.size,o.face,o.tracking)/2
        assert(o.align=="center" and o.capline)
        assert(x-half>=shown.left+15 and x+half<=shown.right-15)
        assert(y>=shown.bottom and y+o.size<260)
        shown.bottom=y+o.size+6
        table.insert(shown.lines,str)
    end,
    tick=function(dt)
        draws+=1
        overlay=false
        if not shown then return end
        shown.lines,shown.bottom,shown.right={},0,nil
        shown.draw(dt)
        overlay=#shown.lines>0
    end
}
local function require(s) assert(s=="ui_kit") return UI end
local vise = {
    on_tick = function(f) tick=f end, on_unload = function(f) unload=f end,
    log=function(msg) assert(msg=="ViceMeridian safes: ready 74 (reward check)") end,
    native = {
        available=function() return available end,
        handle_valid=function(h) return h=="P" or h=="Q" or h=="S" end,
        call=function(fn,sig,h,...)
            calls[fn]=(calls[fn] or 0)+1
            if fn=="STATS::STAT_ID_GET_INT" or fn=="STATS::STAT_ID_GET_BOOL" then
                assert(sig=="buf,buf->b")
                local out=...
                local base=buffer.readu32(h,0)
                assert((fn=="STATS::STAT_ID_GET_INT" and base==0x6112A557) or (fn=="STATS::STAT_ID_GET_BOOL" and base==0x0E3A164E))
                if buffer.readu32(h,8)~=owner or buffer.readu32(h,4)~=slot then return false end
                buffer.writeu32(out,0,if base==0x6112A557 then reward else (if paid then 1 else 0))
                return true
            elseif fn=="PLAYER::PLAYER_PED_ID" then return player
            elseif fn=="ENTITY::GET_ENTITY_COORDS" then
                if h=="S" then return prop[1],prop[2],prop[3]+(if status=="floor" then 5 else 0) end
                return xyz[1],xyz[2],xyz[3]
            elseif fn=="OBJECT::GET_CLOSEST_OBJECT_OF_TYPE" then
                queries+=1
                local y,z,r,hash=...
                if status=="unloaded" or not prop then return "" end
                assert(h==prop[1] and y==prop[2] and z==prop[3] and hash==prop[4] and r<=1)
                return "S"
            elseif fn=="ENTITY::DOES_ENTITY_EXIST" then return true
            elseif fn=="ENTITY::GET_ENTITY_MODEL" then return if status=="other" then "0x0" else prop[4]
            elseif fn=="ENTITY::_IS_ENTITY_FULLY_LOOTED" then return status=="looted"
            elseif fn=="OBJECT::_DOES_ENTITY_HAVE_OBJECT_JOINTS" then return status~="no_joint"
            elseif fn=="OBJECT::_HAS_ENTITY_OBJECT_JOINT" then return (...)==1
            elseif fn=="OBJECT::_GET_CURRENT_OBJECT_JOINT_OPEN_RATIO" then
                assert((...)==1)
                if status=="unsupported" then error("native unavailable") end
                return if status=="opened" then .6 else 0
            end
            error(fn)
        end
    }
}

-- SAFE_SCRIPT

assert(#safes==74)
local function visit(p,dx,dz)
    prop=p
    xyz={p[1]+(dx or 0),p[2],p[3]+(dz or 0)}
    tick(.25)
end
local function leave() xyz={40000,40000,10} tick(.25) assert(not shown) end
local count, job, long, fixed, zeros = 0,0,0,0,0
for _,p in ipairs(safes) do
    assert(#p[4]==18 and p[4]:match("^0x%x+$"))
    assert(p[6]~="" or p[7]~="" or p[8]~="")
    leave()
    local before=queries
    visit(p,0,3.1)
    assert(not shown and queries==before)
    visit(p,2.49)
    assert(shown and overlay)
    local card=shown
    tick(.11)
    assert(card==shown)
    visit(p,2.75)
    assert(shown==card)
    visit(p,2.9)
    assert(not shown and not overlay)
    local drawCount=draws
    tick(.2)
    assert(draws==drawCount)
    visit(p,0)
    local text=table.concat(shown.lines," ")
    for i=6,8 do
        for digits in string.gmatch(p[i],"%d+") do
            assert(string.find(text,digits,1,true),digits)
            if string.sub(digits,1,1)=="0" then zeros+=1 end
        end
    end
    if p[5]=="fixed" then
        fixed+=1
        assert(shown.lines[1]==p[6])
        if p[7]=="" and p[8]=="" then assert(#shown.lines==1) end
    end
    if p[7]~="" then job+=1 assert(string.find(text,"Ясмани",1,true)) end
    if #p[6]>=39 then long+=1 assert(#shown.lines>=2) end
    status="opened" tick(.11) assert(not shown and not overlay)
    status="closed" tick(.11) assert(not shown)
    leave()
    status="looted" visit(p) assert(not shown and not overlay)
    leave()
    status="closed"
    count+=1
end
assert(fixed==37 and job==10 and long>=2 and zeros>0)
local linked=0
for _,p in ipairs(safes) do
    if p[9] then
        linked+=1
        assert(p[10] and p[10]>0)
        if p[6]=="9256" then assert(p[9]==0x5fe3c3ea and p[10]==0x709d847a) end
        if p[6]=="1965" then assert(p[9]==0x2163727e and p[10]==0x128d726e) end
        for _,which in ipairs({0x1A4B1E08,0x28C1BAF5,0x76FB5767,0x8544F3FA}) do
            leave()
            owner,slot,paid,reward=p[9],which,true,0x9654ebf3
            status="unloaded" visit(p) assert(shown)
            reward,paid=p[10],false
            tick(.6) assert(shown)
            paid=true tick(.6) assert(not shown and not overlay)
            leave() visit(p) assert(not shown)
        end
    end
end
assert(linked==14)
owner,slot,reward,paid=0,0,0,false
leave()
visit(safes[1]) assert(shown)
tick(11) assert(shown)
tick(1.2) assert(not shown and not overlay)
leave() status="closed"
local s=safes[1]
visit(s)
busy=true tick(.11) assert(#shown.lines==0)
busy=false tick(.11) assert(#shown.lines>0)
local old=draws
for i=1,60 do tick(1/60) end
assert(draws==old+60 and shown)
for _,reason in ipairs({"other","unloaded","floor"}) do
    status=reason tick(.2) assert(not shown)
    status="closed" tick(.2) assert(shown)
end
status="unsupported" tick(.2) assert(shown)
status="looted" tick(.2) assert(not shown)
status="closed" player="Q" tick(.2) assert(shown)
available=false tick(.25) assert(not shown)
available=true player="" tick(.25) assert(not shown)
player="P" tick(.25) assert(shown)
xyz={0/0,0,0} tick(.25) assert(not shown)
visit(s)
unload("reload")
assert(not shown)
for k in pairs(calls) do assert(not string.find(k,"SET_")) end
return "PASS "..count.." safes, range, altitude, player, object, opening, collection, unload, variants, leading zeros"
