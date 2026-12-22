------------------------------------------------------------------------
-- Cutscene 5: King Bob-omb (Big Bob-omb on the Summit), only while the save
-- does not have that mission's star.
--   intro:   his own talk closes -> one huge jump, heavy landing, Mario scared back
--   defeat:  one giant explosion instead of the game's, Mario blown back, the
--            star comes to him, the pink Bob-ombs hop in and thank him
--   exit:    during the game's star dance Mario sparkles and fades; award, save
--            and warp to the castle stay the game's own
-- main.lua owns the running scene (st, camera, Mario's hold, abort, restore) and
-- hands them over in S; this file only adds the states below to it.
------------------------------------------------------------------------
return function(S)

local v, lerp, ease, yaw_to, forward, place, alive = S.v, S.lerp, S.ease, S.yaw_to, S.forward, S.place, S.alive
local st, set_state, sfx_at, sparkle = S.st, S.set_state, S.sfx_at, S.sparkle

local KB = {
    CAMERA_TO_BOSS = 50, BOSS_PREPARE = 51, BOSS_JUMP = 52, BOSS_LANDS = 53, MARIO_SCARED = 54,
    BLAST = 60, STAR_APPROACH = 61, MARIO_AMAZED = 62, BUDDIES_ENTER = 63, BUDDY_APPROACHES = 64, THANKS = 65,
}
local K = { states = KB }

------------------------------------------------------------------------
-- Adjust here (30 frames = 1 second)
------------------------------------------------------------------------
local JUMP_HEIGHT, JUMP_TIME = 1100, 52
local SCARE_DIST, BLAST_DIST = 200, 380      -- how far Mario is pushed, floor permitting
local BLAST_AIR, BLAST_TIME = 16, 98         -- in the air, and until he is back on his feet
local BOOM_TIME, BOOM_SCALE = 27, 13         -- a normal Bob-omb's explosion: 9 frames, scale 2
local STAR_DIST, STAR_HEIGHT = 260, 140      -- where the star waits, from Mario
local HOP_AIR, HOP_TIME, HOP_HEIGHT, HOP_LEN = 9, 11, 70, 90
local PARTY_TIME = 150                       -- the Bob-ombs stay this long after the scene
local FADE_FROM, FADE_TO = 46, 76            -- of the star dance; the game warps at 80

-- the Bob-ombs' places: along Mario -> star, and to his side. The 1st one speaks
local BUDDY_SPOTS = { { 60, 270 }, { 90, -280 }, { 340, 320 }, { 340, -320 }, { 500, 60 } }

-- new text, not the game's. Up to 3 lines per box, about 24 letters per line
local THANKS_TEXT = {
    English    = "Thank you for defeating\nKing Bob-omb!\nYou are our hero!\nThe battlefield is safe\nagain!",
    Portuguese = "Obrigado por derrotar o\nRei Bob-omb!\nVoce e nosso heroi!\nO campo de batalha esta\nseguro de novo!",
}
local THANKS_DIALOG = smlua_text_utils_allocate_dialog()
smlua_text_utils_dialog_replace(THANKS_DIALOG, 1, 3, 95, 200,
    THANKS_TEXT[smlua_text_utils_get_language()] or THANKS_TEXT.English)

-- King Bob-omb's animations (king_bobomb_seg5_anims_0500FE30, king_bobomb.inc.c)
local ANIM_IDLE, ANIM_LAND, ANIM_JUMP = 5, 7, 8
-- a held state the game does not use: his behavior then runs none of its code
-- (bhv_king_bobomb_loop's switch), so he does nothing but what the scene does
local HELD_BY_SCENE = 4

local introDone, before, boss, home, dust          -- this visit's fight
local holdStar, starHidden, starWait, beaten       -- its star
local boom, party, partyLeft = nil, {}, nil        -- things on screen, local only
local exiting                                      -- nil, "touched", "fading"
local to, starSpot, hopFrom, leader                -- the running scene's places

local function in_bob() return gNetworkPlayers[0].currLevelNum == LEVEL_BOB end
local function star_id(o) return (o.oBehParams >> 24) & 0xFF end
local function wanted(o)   -- the mission is not done yet in this save
    return save_file_get_star_flags(get_current_save_file_num() - 1, COURSE_BOB - 1) & (1 << star_id(o)) == 0
end
local function drawn(o) return o.header.gfx.node.flags & GRAPH_RENDER_INVISIBLE == 0 end
local function show(o, on)
    local n = o.header.gfx.node
    n.flags = on and (n.flags & ~GRAPH_RENDER_INVISIBLE) or (n.flags | GRAPH_RENDER_INVISIBLE)
end
local function in_intro() return st.state >= KB.CAMERA_TO_BOSS and st.state <= KB.MARIO_SCARED end
local function dist(a, b) return math.sqrt((a.x - b.x) ^ 2 + (a.z - b.z) ^ 2) end

-- the mission's star, looked up every time: another player may have taken it
local function find_star()
    for _, id in ipairs({ id_bhvStarSpawnCoordinates, id_bhvStar }) do
        local o = obj_get_first_with_behavior_id(id)
        while o ~= nil do
            if star_id(o) == 0 and (id == id_bhvStar or o.oBehParams2ndByte == 0) then return o end
            o = obj_get_next_with_same_behavior_id(o)
        end
    end
    return nil
end

------------------------------------------------------------------------
-- Safe ground
------------------------------------------------------------------------
-- as far as d from p toward yaw, over level floor, off walls and 120 short of any edge
local function slide(p, yaw, d)
    local fx, fz = forward(yaw, 1)
    local hit = collision_find_surface_on_ray(p.x, p.y + 60, p.z, fx * (d + 60), 0, fz * (d + 60))
    if hit ~= nil and hit.surface ~= nil then d = math.min(d, dist(hit.hitPos, p) - 60) end
    local q = v(p.x, p.y, p.z)
    for i = 20, d, 20 do
        local x, z = p.x + fx * i, p.z + fz * i
        local y = find_floor_height(x, q.y + 100, z)
        local edge = find_floor_height(p.x + fx * (i + 120), q.y + 100, p.z + fz * (i + 120))
        if math.abs(y - q.y) > 40 or math.abs(edge - y) > 60 then break end
        q = v(x, y, z)
    end
    return q
end

-- away from `from`; at the edge of the summit, the freest side instead
local function pushed(p, from, d)
    local away = yaw_to(from.x, from.z, p.x, p.z)
    local best, bestD = nil, -1
    for _, turn in ipairs({ 0, 0x2000, -0x2000, 0x4000, -0x4000 }) do
        local q = slide(p, away + turn, d)
        local l = dist(p, q)
        if l > d * 0.6 then return q end
        if l > bestD then best, bestD = q, l end
    end
    return best
end

local function floor_under(p)
    local y = find_floor_height(p.x, p.y + 100, p.z)
    return y > -10000 and y or p.y
end

------------------------------------------------------------------------
-- The pink Bob-ombs: visual only, on this player's screen only
------------------------------------------------------------------------
local function spawn_buddy(p, yaw)
    return spawn_non_sync_object(S.bhvActor, E_MODEL_BOBOMB_BUDDY, p.x, p.y, p.z, function(o)
        o.oAnimations = gObjectAnimations.bobomb_seg8_anims_0802396C
        obj_init_animation(o, 0)
        obj_scale(o, 0.1)
        place(o, p, yaw)
    end)
end

local function hop_to(b, goal, delay)
    b.from, b.goal, b.t = v(b.at.x, b.at.y, b.at.z), goal, -delay
    b.hops = math.max(1, math.ceil(dist(b.at, goal) / HOP_LEN))
end

local function buddy_update(b, look)
    b.t = b.t + 1
    if b.t < 0 then return end
    if b.o == nil and not b.failed then
        b.o = spawn_buddy(b.at, b.yaw)
        b.failed = b.o == nil
        b.age = 0
    end
    if not alive(b.o) then b.failed = true return end
    b.age = b.age + 1
    local step = b.t % HOP_TIME
    local f = math.min(1, step / HOP_AIR)
    local up = 0
    if b.goal ~= nil then                       -- on the way
        local k = math.min(1, (math.floor(b.t / HOP_TIME) + f) / b.hops)
        b.at.x, b.at.z = lerp(b.from.x, b.goal.x, k), lerp(b.from.z, b.goal.z, k)
        b.at.y = floor_under(b.at)
        look = b.goal
        up = HOP_HEIGHT
        if step == 0 then sfx_at(SOUND_GENERAL_BOING1, b.o) end
        if k >= 1 then b.goal, b.t = nil, b.rest end
    elseif not b.still then                     -- there: small happy hops, each in its own time
        local s = b.t % (HOP_TIME + 6)
        f = math.min(1, s / HOP_AIR)
        up = HOP_HEIGHT * 0.6
    end
    if dist(b.at, look) > 5 then
        b.yaw = approach_s16_symmetric(b.yaw, yaw_to(b.at.x, b.at.z, look.x, look.z), 0xC00)
    end
    place(b.o, v(b.at.x, b.at.y + 4 * up * f * (1 - f), b.at.z), b.yaw)
    obj_scale(b.o, math.min(1, b.age / 8) * (b.shrink or 1))
end

local function party_on_the_way()
    for _, b in ipairs(party) do if b.goal ~= nil and not b.failed then return true end end
    return false
end

local function party_remove(gone)
    for _, b in ipairs(party) do
        if not gone and alive(b.o) then obj_mark_for_deletion(b.o) end
    end
    party, partyLeft, leader = {}, nil, nil
end

------------------------------------------------------------------------
-- The blast, instead of the game's own effect
------------------------------------------------------------------------
-- he is hidden before king_bobomb_act_8 runs: it then skips its whole effect
-- (sound, break particles, star) and only stops the boss music
local function blast(o)
    show(o, false)
    beaten = true
    local p = v(o.oPosX, o.oPosY + 200, o.oPosZ)
    boom = { t = 0, o = spawn_non_sync_object(S.bhvActor, E_MODEL_EXPLOSION, p.x, p.y, p.z, function(e)
        obj_set_billboard(e)
        obj_scale(e, 3)
    end) }
    local m = gMarioStates[0]
    sfx_at(SOUND_GENERAL2_BOBOMB_EXPLOSION, m.marioObj)
    sfx_at(SOUND_GENERAL_BIG_POUND, m.marioObj)
end

local function boom_update()
    if boom == nil then return end
    boom.t = boom.t + 1
    if not alive(boom.o) then boom = nil return end
    local f = boom.t / BOOM_TIME
    if f >= 1 then
        obj_mark_for_deletion(boom.o)
        boom = nil
        return
    end
    boom.o.oAnimState = math.floor(f * 9)
    obj_scale(boom.o, lerp(3, BOOM_SCALE, 1 - (1 - f) ^ 2))
end

-- called from the boss's own hook: spawn_default_star takes the star number and
-- the start from the object being updated, spawns it once and tells the others
local function spawn_star(o, at)
    local y = o.oPosY
    o.oPosY = y + 200   -- as the game does
    local s = spawn_default_star(at.x, at.y, at.z)
    o.oPosY = y
    if s ~= nil then
        s.oStarSpawnExtCutsceneFlags = 0   -- no star cutscene of the game over ours
        if holdStar then
            show(s, false)
            starHidden = true
        end
    elseif find_star() == nil then         -- no room for it: never leave the mission without a star
        spawn_non_sync_object(id_bhvStar, E_MODEL_STAR, at.x, at.y, at.z, function(n) n.oBehParams = o.oBehParams end)
    end
end

------------------------------------------------------------------------
-- The boss, right after his own behavior each frame
------------------------------------------------------------------------
local function stage(o)   -- the intro moves him
    if o.oHeldState ~= HELD_FREE and o.oHeldState ~= HELD_BY_SCENE then   -- another player grabbed him
        set_state(S.RESTORE)
        return
    end
    o.oHeldState = HELD_BY_SCENE
    cur_obj_become_intangible()
    o.oForwardVel, o.oVelY = 0, 0
    local m, s, t = gMarioStates[0], st.state, st.t
    o.oMoveAngleYaw = approach_s16_symmetric(o.oMoveAngleYaw, yaw_to(home.x, home.z, m.pos.x, m.pos.z), 0x400)
    local y, squash = home.y, 1
    if s == KB.BOSS_PREPARE then
        squash = 1 - 0.22 * ease(t / 20)
    elseif s == KB.BOSS_JUMP then
        local f = math.min(1, t / JUMP_TIME)
        y = home.y + 4 * JUMP_HEIGHT * f * (1 - f)
        cur_obj_init_animation_and_extend_if_at_end(ANIM_JUMP)
    elseif s == KB.BOSS_LANDS then
        squash = 1 - 0.25 * math.max(0, 1 - t / 8)
        cur_obj_init_animation_with_sound(ANIM_LAND)
        if dust then
            dust = false
            spawn_mist_particles_variable(0, 0, 200)
        end
    end
    if s ~= KB.BOSS_JUMP and s ~= KB.BOSS_LANDS then cur_obj_init_animation_with_sound(ANIM_IDLE) end
    o.oPosX, o.oPosY, o.oPosZ = home.x, y, home.z
    obj_scale_xyz(o, 2 - squash, squash, 2 - squash)
end

local function boss_loop(o)
    if not in_bob() then return end
    if in_intro() then
        if o == boss then stage(o) end
        return
    end
    -- left on hold by a player who quit in the middle of their intro
    if o.oHeldState == HELD_BY_SCENE then o.oHeldState = HELD_FREE end

    -- his behavior just went from the talk (0) to the fight (2): the box this
    -- player was reading has closed. A change that came from the network was
    -- already there before the behavior ran
    if before == 0 and o.oAction == 2 and not introDone and st.state == 0 and wanted(o) then
        introDone, boss, home = true, o, v(o.oPosX, o.oPosY, o.oPosZ)
        set_state(KB.CAMERA_TO_BOSS)
        stage(o)
        return
    end

    -- and from the defeat talk (7) to the end (8), which first runs next frame
    if o.oAction == 8 and drawn(o) and wanted(o) then
        blast(o)
        spawn_mist_particles_variable(0, 0, 200)
        if st.state ~= 0 then spawn_star(o, gLevelValues.starPositions.KingBobombStarPos) return end
        local p, from = gMarioStates[0].pos, v(o.oPosX, o.oPosY, o.oPosZ)
        home = from
        local at = v(p.x, floor_under(p), p.z)
        to = pushed(at, from, BLAST_DIST)
        local q = slide(to, yaw_to(to.x, to.z, from.x, from.z), STAR_DIST)
        starSpot = v(q.x, q.y + STAR_HEIGHT, q.z)
        if dist(q, to) < 160 then   -- no room beside Mario: the game's own spot
            local g = gLevelValues.starPositions.KingBobombStarPos
            starSpot = v(g.x, g.y, g.z)
        end
        holdStar = true             -- it exists from now on, whatever happens to the scene
        spawn_star(o, starSpot)
        set_state(KB.BLAST)
    elseif starWait == 0 then       -- the player who beat him left before their star reached us
        starWait = nil
        if find_star() == nil and wanted(o) then spawn_star(o, gLevelValues.starPositions.KingBobombStarPos) end
    end
end
hook_behavior(id_bhvKingBobomb, OBJ_LIST_GENACTOR, false, nil, boss_loop)

-- the star waits unseen until the explosion is over; then the game's own code
-- lifts it from where he fell and brings it to its spot, spinning and sparkling
hook_behavior(id_bhvStarSpawnCoordinates, OBJ_LIST_LEVEL, false, nil, function(o)
    if holdStar and star_id(o) == 0 and o.oBehParams2ndByte == 0 and o.oAction == 0 then
        o.oTimer = 0
        show(o, false)
        starHidden = true
    elseif starHidden and star_id(o) == 0 and o.oBehParams2ndByte == 0 then
        show(o, true)
        starHidden = false
    end
end)

------------------------------------------------------------------------
-- The scene's states (called by main.lua's set_state and tick)
------------------------------------------------------------------------
function K.owns(s) return s >= KB.CAMERA_TO_BOSS and s <= KB.THANKS end

function K.enter(s, m)
    local p = m.pos
    S.hold_mario(m)
    if s == KB.CAMERA_TO_BOSS or s == KB.BLAST then
        disable_time_stop()
        hud_hide()
        S.cam_begin()
        p.y = floor_under(p)
        st.from = v(p.x, p.y, p.z)
    end

    if s == KB.BOSS_JUMP then
        sfx_at(SOUND_OBJ_KING_BOBOMB_JUMP, m.marioObj)
    elseif s == KB.BOSS_LANDS then
        dust = true
        sfx_at(SOUND_OBJ_KING_BOBOMB, m.marioObj)
        sfx_at(SOUND_OBJ_THWOMP, m.marioObj)
        S.cam_shake(45, 24)
    elseif s == KB.MARIO_SCARED then
        to = pushed(p, home, SCARE_DIST)
        play_character_sound(m, CHAR_SOUND_WHOA)
    elseif s == KB.BLAST then
        play_character_sound(m, CHAR_SOUND_WAAAOOOW)
        S.cam_shake(55, 20)
    elseif s == KB.STAR_APPROACH then
        holdStar = false
    elseif s == KB.MARIO_AMAZED then
        play_character_sound(m, CHAR_SOUND_WHOA)
    elseif s == KB.BUDDIES_ENTER then
        local yaw = yaw_to(p.x, p.z, starSpot.x, starSpot.z)
        local fx, fz = forward(yaw, 1)
        for i, c in ipairs(BUDDY_SPOTS) do
            local x, z = p.x + fx * c[1] + fz * c[2], p.z + fz * c[1] - fx * c[2]
            local out = yaw_to(p.x, p.z, x, z)
            local spot = slide(p, out, dist(p, v(x, 0, z)))
            if dist(spot, p) > 130 and dist(spot, starSpot) > 110 then
                local b = { at = slide(spot, out, 500), yaw = out + 0x8000, rest = i * 5 }
                hop_to(b, spot, #party * 14)
                party[#party + 1] = b
            end
        end
    elseif s == KB.BUDDY_APPROACHES then
        hop_to(leader, slide(p, yaw_to(p.x, p.z, leader.at.x, leader.at.z), 160), 0)
    elseif s == KB.THANKS then
        leader.still = true
        create_dialog_box(THANKS_DIALOG)
    end
end

local function mario_looks(m, q, up)
    m.faceAngle.y = approach_s16_symmetric(m.faceAngle.y, yaw_to(m.pos.x, m.pos.z, q.x, q.z), 0x600)
    m.marioBodyState.allowPartRotation = up and 1 or 0
    m.marioBodyState.headAngle.x = up or 0   -- negative: up
    if up then m.marioBodyState.eyeState = MARIO_EYES_LOOK_UP end
end

-- one frame; returns Mario's animation
function K.tick(m, s, t)
    local p = m.pos
    local anim = CHAR_ANIM_FIRST_PERSON

    if in_intro() then
        if not alive(boss) then set_state(S.RESTORE) return end
        mario_looks(m, home)
        local fx, fz = forward(yaw_to(home.x, home.z, p.x, p.z), 1)
        -- from Mario's side of him, off to one side: Mario stays in the corner of the frame
        local shot = v(home.x + fx * 950 + fz * 420, home.y + 230, home.z + fz * 950 - fx * 420)
        if s == KB.CAMERA_TO_BOSS then
            S.cam_goal(shot, v(home.x, home.y + 170, home.z), 0.09)
            if t >= 40 then set_state(KB.BOSS_PREPARE) end
        elseif s == KB.BOSS_PREPARE then
            if t >= 24 then set_state(KB.BOSS_JUMP) end
        elseif s == KB.BOSS_JUMP then
            local h = boss.oPosY - home.y
            S.cam_goal(v(shot.x, shot.y + h * 0.35, shot.z), v(home.x, home.y + 170 + h, home.z), 0.22)
            if t >= JUMP_TIME then set_state(KB.BOSS_LANDS) end
        elseif s == KB.BOSS_LANDS then
            S.cam_goal(shot, v(home.x, home.y + 150, home.z), 0.3)
            if t >= 18 then set_state(KB.MARIO_SCARED) end
        elseif s == KB.MARIO_SCARED then
            local f = ease((t - 8) / 20)
            p.x, p.z = lerp(st.from.x, to.x, f), lerp(st.from.z, to.z, f)
            p.y = floor_under(p)
            S.cam_goal(v(to.x - fx * 330 + fz * 260, to.y + 150, to.z - fz * 330 - fx * 260), v(p.x, p.y + 100, p.z), 0.14)
            anim = t < 32 and CHAR_ANIM_SOFT_BACK_KB or t < 72 and CHAR_ANIM_SHIVERING or CHAR_ANIM_FIRST_PERSON
            if t >= 82 then set_state(S.RESTORE) return end
        end
        return anim
    end

    if s == KB.BLAST then
        m.faceAngle.y = approach_s16_symmetric(m.faceAngle.y, yaw_to(p.x, p.z, home.x, home.z), 0x2000)
        S.cam_two_shot(home, to, 900, 330, 0.1)
        local f = math.min(1, t / BLAST_AIR)
        p.x, p.z = lerp(st.from.x, to.x, f), lerp(st.from.z, to.z, f)
        p.y = floor_under(v(p.x, st.from.y, p.z)) + 4 * 110 * f * (1 - f)
        if t == BLAST_AIR then sfx_at(SOUND_ACTION_TERRAIN_BODY_HIT_GROUND + m.terrainSoundAddend, m.marioObj) end
        if t >= BLAST_TIME then set_state(KB.STAR_APPROACH) end
        return t < BLAST_AIR and CHAR_ANIM_BACKWARD_AIR_KB or CHAR_ANIM_FALL_OVER_BACKWARDS
    end

    -- from here on the star is on screen
    local star = find_star()
    local sp = star ~= nil and v(star.oPosX, star.oPosY, star.oPosZ) or starSpot
    local yaw = yaw_to(p.x, p.z, starSpot.x, starSpot.z)
    local fx, fz = forward(yaw, 1)

    if s == KB.STAR_APPROACH then
        mario_looks(m, sp, -math.floor(0x1800 * ease(t / 15)))
        -- behind Mario's shoulder, following it down to him
        S.cam_goal(v(p.x - fx * 480 + fz * 330, p.y + 230, p.z - fz * 480 - fx * 330),
            v(lerp(p.x, sp.x, 0.6), lerp(p.y + 100, sp.y, 0.6), lerp(p.z, sp.z, 0.6)), 0.08)
        if star == nil and t > 2 then set_state(S.RESTORE) return end   -- another player took it
        if t >= 200 or star.oAction == 3 or star.oInteractStatus ~= 0 then set_state(KB.MARIO_AMAZED) end

    elseif s == KB.MARIO_AMAZED then
        mario_looks(m, sp, -0x1000 - math.floor(0x300 * math.sin(t * 0.12)))
        S.cam_goal(v(p.x + fx * 330 + fz * 210, p.y + 110, p.z + fz * 330 - fx * 210), v(p.x + fx * 60, p.y + 110, p.z + fz * 60), 0.09)
        if t % 6 == 0 then sparkle(sp, 140, 2) end
        if t >= 80 then set_state(KB.BUDDIES_ENTER) end

    elseif s == KB.BUDDIES_ENTER then
        -- wide, from behind Mario: he, the star, and them coming in all around
        S.cam_goal(v(p.x - fx * 700 + fz * 200, p.y + 400, p.z - fz * 700 - fx * 200), v(p.x + fx * 180, p.y + 60, p.z + fz * 180), 0.08)
        mario_looks(m, sp)
        if not party_on_the_way() and t >= 30 or t > 300 then
            leader = nil
            for _, b in ipairs(party) do if leader == nil and alive(b.o) then leader = b end end
            if leader == nil then set_state(S.RESTORE) return end   -- none could come
            set_state(KB.BUDDY_APPROACHES)
        end

    else   -- BUDDY_APPROACHES, THANKS
        if not alive(leader.o) then set_state(S.RESTORE) return end
        local b = leader.at
        mario_looks(m, b)
        -- from the side away from the star, so it shines behind them
        local side = ((b.x - p.x) * fz - (b.z - p.z) * fx) > 0 and -1 or 1
        S.cam_two_shot(p, b, side * 520, 170, 0.07)
        if s == KB.BUDDY_APPROACHES then
            if leader.goal == nil and t >= 20 or t > 150 then set_state(KB.THANKS) end
        elseif t > 5 and get_dialog_id() == DIALOG_NONE then
            leader.still = false
            set_state(S.RESTORE)
            return
        end
    end
    return anim
end

------------------------------------------------------------------------
-- The end of a scene, and of a visit to the level
------------------------------------------------------------------------
-- gone: the level was unloaded, every object is already freed
function K.cleanup(gone)
    if not gone and introDone and alive(boss) and boss.oHeldState == HELD_BY_SCENE then
        boss.oHeldState = HELD_FREE   -- his fight starts where the game had left it
        boss.oPosX, boss.oPosY, boss.oPosZ = home.x, home.y, home.z
        obj_scale(boss, 1)
    end
    boss, holdStar = nil, false
    if #party > 0 and partyLeft == nil then partyLeft = PARTY_TIME end
    local body = gMarioStates[0].marioBodyState
    body.allowPartRotation, body.headAngle.x = 0, 0
end

local function exit_end(m)
    if exiting == "fading" then
        m.flags = m.flags & ~MARIO_TELEPORTING
        m.fadeWarpOpacity = 0xFF
    end
    exiting = nil
end

function K.level_init()
    party_remove(true)
    exit_end(gMarioStates[0])
    introDone, before, boss, home, dust = false, nil, nil, nil, false
    holdStar, starHidden, starWait, beaten, boom = false, false, nil, false, nil
end

------------------------------------------------------------------------
-- The star exit: only a glow and a fade over the game's own star dance, which
-- has already awarded and saved the star, and which asks for the warp itself
------------------------------------------------------------------------
hook_event(HOOK_ON_INTERACT, function(m, o, kind, took)
    if m.playerIndex == 0 and took and beaten and kind == INTERACT_STAR_OR_KEY and in_bob() and star_id(o) == 0 then
        exiting = "touched"
    end
end)

local function exit_update(m)
    if exiting == nil then return end
    if m.action ~= ACT_STAR_DANCE_EXIT and m.action ~= ACT_STAR_DANCE_WATER then
        -- still falling with it; or the dance is over, or it is the kind that stays in the level
        if m.action ~= ACT_FALL_AFTER_STAR_GRAB then exit_end(m) end
        return
    end
    local t = m.actionTimer
    if t > 300 then   -- the warp never came: back on his feet, never unseen or stuck
        exit_end(m)
        set_mario_action(m, ACT_IDLE, 0)
        return
    end
    if t >= FADE_FROM - 14 and t <= FADE_TO + 4 and t % 2 == 0 then
        sparkle(v(m.pos.x, m.pos.y + 80, m.pos.z), 150, 2 + t / 40)
    end
    if t >= FADE_FROM then   -- the fade of the game's own teleports
        exiting = "fading"
        m.flags = m.flags | MARIO_TELEPORTING
        m.fadeWarpOpacity = math.floor(0xF8 * (1 - math.min(1, (t - FADE_FROM) / (FADE_TO - FADE_FROM))))
    end
end

-- every frame, before the objects run
function K.update(m)
    if not in_bob() then return end
    local o = obj_get_first_with_behavior_id(id_bhvKingBobomb)
    before = o ~= nil and o.oAction or nil
    if o ~= nil and before == 8 and drawn(o) and wanted(o) then
        blast(o)        -- beaten by another player: the explosion, no scene; their star comes by itself
        starWait = 90
    end
    if starWait ~= nil and starWait > 0 then starWait = starWait - 1 end
    boom_update()
    for _, b in ipairs(party) do
        if not b.failed then buddy_update(b, m.pos) end
    end
    if partyLeft ~= nil then
        partyLeft = partyLeft - 1
        for _, b in ipairs(party) do b.shrink = math.max(0.05, math.min(1, partyLeft / 12)) end
        if partyLeft <= 0 then party_remove(false) end
    end
    exit_update(m)
end

return K
end
