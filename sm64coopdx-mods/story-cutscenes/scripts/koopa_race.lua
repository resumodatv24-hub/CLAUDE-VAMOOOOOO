------------------------------------------------------------------------
-- Cutscene 6: Footrace with Koopa the Quick (Bob-omb Battlefield).
-- His own talk closes with "yes" -> Mario walks to the starting line beside him,
-- both face the route -> 3, 2, 1, GO! -> the game's own race.
--
-- The race is the game's from end to end. After the "yes" its obj_begin_race waits
-- 50 frames (oTimer) and then fires the gun, music, timer and race flag, once; here
-- that wait is held at 0 while the count runs and let go just before its end.
-- main.lua owns the running scene (st, camera, Mario's hold, abort, restore); see S.
------------------------------------------------------------------------
return function(S)

local v, lerp, ease, yaw_to, forward, alive = S.v, S.lerp, S.ease, S.yaw_to, S.forward, S.alive
local st, set_state = S.st, S.set_state

local KQ = { LINE_UP = 70, COUNTDOWN_3 = 71, COUNTDOWN_2 = 72, COUNTDOWN_1 = 73 }
local K = {}

------------------------------------------------------------------------
-- Adjust here (30 frames = 1 second)
------------------------------------------------------------------------
local WALK_TIME = 40                 -- Mario's walk to the line
local LINE_TIME, COUNT_TIME = 32, 30 -- from the game's "yes" to the 3, and each number
local GO_TIME = 30                   -- GO! stays this long, already racing
local GAP = 220                      -- between the two; racing, he pushes Mario off at 180

-- where the game puts him, and the first point he runs to (bob_seg7_trajectory_koopa)
local GAME_START, GAME_ROUTE = { x = -4004, z = 5221 }, { x = -2020, z = 5820 }

local answer                         -- of the text box: 1 yes, 2 no
local count, goLeft                  -- frames since the "yes" (every player), and of GO! left
local racer                          -- who is being counted for
local koopa, raceYaw, mid, spot      -- the running scene's

local function in_bob() return gNetworkPlayers[0].currLevelNum == LEVEL_BOB end
local function dist(a, b) return math.sqrt((a.x - b.x) ^ 2 + (a.z - b.z) ^ 2) end

-- 3, 2, 1 (until the gun); 0 when there is no count
local function number()
    if count == nil or count < LINE_TIME then return 0 end
    return math.max(1, 3 - (count - LINE_TIME) // COUNT_TIME)
end

------------------------------------------------------------------------
-- The starting line: where he stands, Mario beside him
------------------------------------------------------------------------
-- level ground from the line to q and a step past it, and no wall between
local function safe(from, q)
    local dx, dz = q.x - from.x, q.z - from.z
    for _, f in ipairs({ 0.5, 1, 1.5 }) do
        if math.abs(find_floor_height(from.x + dx * f, from.y + 100, from.z + dz * f) - from.y) > 60 then return false end
    end
    local hit = collision_find_surface_on_ray(from.x, from.y + 60, from.z, dx * 1.3, 0, dz * 1.3)
    return hit == nil or hit.surface == nil
end

local function start(o, aim)
    local p, at = gMarioStates[0].pos, v(o.oPosX, o.oPosY, o.oPosZ)
    koopa, raceYaw = o, yaw_to(at.x, at.z, aim.x, aim.z)
    local fx, fz = forward(raceYaw, 1)
    -- the side Mario is on, so that he does not walk through him
    local sign = (p.x - at.x) * fz - (p.z - at.z) * fx >= 0 and 1 or -1
    spot = v(p.x, p.y, p.z)   -- no room on either side: he stays where he is
    for _, k in ipairs({ sign, -sign }) do
        local q = v(at.x + fz * GAP * k, at.y, at.z - fx * GAP * k)
        if safe(at, q) then
            q.y = find_floor_height(q.x, at.y + 100, q.z)
            spot = q
            break
        end
    end
    mid = v((at.x + spot.x) / 2, (at.y + spot.y) / 2, (at.z + spot.z) / 2)
    set_state(KQ.LINE_UP)
end

------------------------------------------------------------------------
-- Koopa the Quick, right after his own behavior
------------------------------------------------------------------------
local function koopa_loop(o)
    if o.oKoopaMovementType ~= KOOPA_BP_KOOPA_THE_QUICK_BOB or not in_bob() then return end
    local m = gMarioStates[0]
    local mine = m.action == ACT_READING_NPC_DIALOG and m.usedObj == o   -- this player is talking to him

    if o.oAction == KOOPA_THE_QUICK_ACT_SHOW_INIT_TEXT then
        if not mine then
            if st.state ~= KQ.LINE_UP then answer = nil end
        elseif get_dialog_id() ~= DIALOG_NONE then
            local r = get_dialog_response()   -- set only while the box shrinks away
            if r ~= 0 then answer = r end
        elseif answer == 1 and st.state == 0 and dist(v(o.oPosX, 0, o.oPosZ), GAME_START) < 300 then
            -- closed with a yes; the game takes 13 more frames to act on it, so line
            -- up meanwhile. The camera stays the game's: its talk scene must end
            start(o, GAME_ROUTE)
        end
    end

    local ended = o.parentObj ~= nil and o.parentObj.oKoopaRaceEndpointRaceBegun ~= 0
    if o.oAction ~= KOOPA_THE_QUICK_ACT_RACE or ended then
        if ended and count ~= nil then count, goLeft = nil, GO_TIME end   -- the gun just fired
    elseif count == nil then
        -- just accepted, here or by another player. (Past 50 without a race: not ours)
        if o.oPrevAction == KOOPA_THE_QUICK_ACT_RACE and o.oTimer > 50 then return end
        count, racer = 0, o
        if mine and st.state == 0 and o.oPathedStartWaypoint ~= nil then start(o, o.oPathedStartWaypoint.pos) end
    else
        local was = number()
        count = count + 1
        local n = number()
        if n ~= was and n > 0 then play_sound(SOUND_MENU_CHANGE_SELECT, gGlobalSoundSource) end
        if count < LINE_TIME + 3 * COUNT_TIME then
            o.oTimer = 0
        elseif o.oTimer < 49 then
            o.oTimer = 49   -- the game adds 1: its gun is next
        end
    end

    if o == koopa and st.state >= KQ.LINE_UP and st.state <= KQ.COUNTDOWN_1 then
        o.oForwardVel = 0
        o.oMoveAngleYaw = approach_s16_symmetric(o.oMoveAngleYaw, raceYaw, 0x600)
    end
end
hook_behavior(id_bhvKoopa, OBJ_LIST_PUSHABLE, false, nil, koopa_loop)

------------------------------------------------------------------------
-- The scene's states, for the player who talked to him
------------------------------------------------------------------------
function K.owns(s) return s >= KQ.LINE_UP and s <= KQ.COUNTDOWN_1 end

function K.enter(s, m)
    S.hold_mario(m)
    if s == KQ.LINE_UP then st.from, st.film = v(m.pos.x, m.pos.y, m.pos.z), false end
end

function K.tick(m, s, t)
    local p = m.pos
    local over = count ~= nil and count >= LINE_TIME + 3 * COUNT_TIME
    -- the race is on; or he is gone, or the game never took the yes: let Mario go
    if over or goLeft ~= nil or not alive(koopa) or count == nil and t > 60 then set_state(S.RESTORE) return end
    local n = number()
    if n > 0 and s ~= KQ.COUNTDOWN_3 + 3 - n then set_state(KQ.COUNTDOWN_3 + 3 - n) end

    local fx, fz = forward(raceYaw, 1)
    if count ~= nil then
        if not st.film then
            st.film = true
            S.cam_begin()
        end
        -- behind the two, the route ahead: also where the game's camera takes over at GO
        S.cam_goal(v(mid.x - fx * 620, mid.y + 260, mid.z - fz * 620), v(mid.x + fx * 120, mid.y + 110, mid.z + fz * 120), 0.09)
    end

    local far = dist(st.from, spot)
    local f = s == KQ.LINE_UP and ease(t / WALK_TIME) or 1
    p.x, p.z = lerp(st.from.x, spot.x, f), lerp(st.from.z, spot.z, f)
    p.y = find_floor_height(p.x, st.from.y + 100, p.z)
    local walking = f < 0.97 and far > 20
    local yaw = walking and yaw_to(st.from.x, st.from.z, spot.x, spot.z) or raceYaw
    m.faceAngle.y = approach_s16_symmetric(m.faceAngle.y, yaw, 0xC00)
    return walking and CHAR_ANIM_WALKING or CHAR_ANIM_FIRST_PERSON
end

function K.level_init()
    answer, count, goLeft, koopa, racer = nil, nil, nil, nil, nil
end

------------------------------------------------------------------------
-- 3, 2, 1, GO!
------------------------------------------------------------------------
function K.update()
    if count ~= nil and not alive(racer) then count = nil end
    if goLeft ~= nil then
        goLeft = goLeft - 1
        if goLeft <= 0 then goLeft = nil end
    end
end

hook_event(HOOK_ON_HUD_RENDER, function()
    local n = number()
    if n == 0 and goLeft == nil or not in_bob() then return end
    local text = n > 0 and tostring(n) or "GO!"
    local age = n > 0 and (count - LINE_TIME) % COUNT_TIME or GO_TIME - goLeft
    local scale = 4 + 2 * math.max(0, 1 - age / 5)   -- pops in big, settles
    djui_hud_set_resolution(RESOLUTION_N64)
    djui_hud_set_font(FONT_CUSTOM_HUD)               -- the game's coloured letters, with a "!"
    djui_hud_set_color(255, 255, 255, 255)
    local w, h = djui_hud_measure_text(text)
    -- centred, in the upper half: the two stand in the lower one
    djui_hud_print_text(text, (djui_hud_get_screen_width() - w * scale) / 2, djui_hud_get_screen_height() * 0.3 - h * scale / 2, scale, scale)
end)

return K
end
