------------------------------------------------------------------------
-- Cutscene 5: King Bob-omb (Big Bob-omb on the Summit), only while the save
-- does not have that mission's star.
--   intro:   his own talk closes -> one huge jump to the middle of the summit; the
--            landing throws Mario back, scared
--   defeat:  one giant explosion instead of the game's, Mario blown back, the
--            star fades in and comes to him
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
    BLAST = 60, STAR_APPROACH = 61, MARIO_AMAZED = 62,
}
local K = { states = KB }

------------------------------------------------------------------------
-- Adjust here (30 frames = 1 second)
------------------------------------------------------------------------
local JUMP_HEIGHT, JUMP_TIME = 1100, 52
local SUMMIT_X, SUMMIT_Z = 2468, -4608       -- its middle: the game's own camera zone there (sCamBOB)
local SCARE_DIST, BLAST_DIST = 200, 380      -- how far Mario is pushed, floor permitting
local LAND_TIME = 18                         -- the landing stays on screen, then the camera goes to Mario
local BLAST_AIR, BLAST_TIME = 16, 98         -- in the air, and until he is back on his feet
local BOOM_TIME, BOOM_SCALE = 27, 13         -- a normal Bob-omb's explosion: 9 frames, scale 2
local STAR_DIST, STAR_HEIGHT = 260, 140      -- where the star waits, from Mario
local STAR_FADE = 30                         -- the star fades in, where he exploded
local FADE_FROM, FADE_TO = 46, 76            -- of the star dance; the game warps at 80

-- King Bob-omb's animations (king_bobomb_seg5_anims_0500FE30, king_bobomb.inc.c)
local ANIM_IDLE, ANIM_LAND, ANIM_JUMP = 5, 7, 8
-- a held state the game does not use: his behavior then runs none of its code
-- (bhv_king_bobomb_loop's switch), so he does nothing but what the scene does
local HELD_BY_SCENE = 4

local introDone, before, boss, home, dust          -- this visit's fight
local holdStar, starHidden, starWait, beaten       -- its star
local boom, starFade = nil, nil                    -- things on screen, local only
local boxShut                                      -- frames since his text box closed
local exiting                                      -- nil, "touched", "fading"
local land, to, starSpot, side                         -- the running scene's places

-- the game's star cannot be transparent: a model of ours draws its shapes while it
-- fades in. Without it (a changed game) the star just shows
local MODEL_FADE = smlua_model_util_get_id("story_star_fade_geo")
local canFade = MODEL_FADE ~= E_MODEL_ERROR_MODEL
for ours, games in pairs({ body = "star_seg3_dl_0302B7B0", eyes = "star_seg3_dl_0302B9C0" }) do
    local ref, shape = gfx_get_from_name("story_star_fade_" .. ours .. "_shape_dl"), gfx_get_from_name(games)
    if ref ~= nil and shape ~= nil then gfx_set_command(ref, "gsSPDisplayList(%g)", shape) else canFade = false end
end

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
    o.oMoveAngleYaw = approach_s16_symmetric(o.oMoveAngleYaw, yaw_to(o.oPosX, o.oPosZ, m.pos.x, m.pos.z), 0x400)
    local x, y, z, squash = home.x, home.y, home.z, 1
    if s == KB.BOSS_PREPARE then
        squash = 1 - 0.22 * ease(t / 20)
    elseif s == KB.BOSS_JUMP then
        local f = math.min(1, t / JUMP_TIME)
        x, z = lerp(home.x, land.x, f), lerp(home.z, land.z, f)
        y = lerp(home.y, land.y, f) + 4 * JUMP_HEIGHT * f * (1 - f)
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
    o.oPosX, o.oPosY, o.oPosZ = x, y, z
    obj_scale_xyz(o, 2 - squash, squash, 2 - squash)
end

-- the middle of the summit; where he stands if that is not level ground (another map)
local function landing_spot(p)
    local y = find_floor_height(SUMMIT_X, p.y + 100, SUMMIT_Z)
    local q = v(SUMMIT_X, y, SUMMIT_Z)
    return math.abs(y - p.y) < 60 and dist(p, q) < 2000 and q or p
end

-- after the box closes the game still spends about 27 frames ending its dialog
-- camera and Mario's talk; end the talk here, as king_bobomb_act_0 and _7 do.
-- One frame of that camera must run first: it brings the music back up
local function skip_talk_end(o)
    local a = o.oAction
    if st.state ~= 0 or o.oDialogState ~= 2 or gMarioStates[0].action ~= ACT_READING_NPC_DIALOG
        or not (a == 7 or a == 0 and not introDone) or not wanted(o) then
        boxShut = nil
        return
    end
    if get_dialog_id() ~= DIALOG_NONE then boxShut = 0 return end
    if boxShut == nil then return end   -- not open yet
    boxShut = boxShut + 1
    if boxShut < 2 then return end
    boxShut = nil
    o.oDialogState, o.oDialogResponse = 0, 0
    if a == 0 then
        o.oAction = 2
        o.oFlags = o.oFlags | OBJ_FLAG_HOLDABLE
    else
        o.oAction = 8
        network_send_object(o, true)
    end
end

local function boss_loop(o)
    if not in_bob() then return end
    if in_intro() then
        if o == boss then stage(o) end
        return
    end
    -- left on hold by a player who quit in the middle of their intro
    if o.oHeldState == HELD_BY_SCENE then o.oHeldState = HELD_FREE end

    skip_talk_end(o)

    -- his behavior just went from the talk (0) to the fight (2): the box this
    -- player was reading has closed. A change that came from the network was
    -- already there before the behavior ran
    if before == 0 and o.oAction == 2 and not introDone and st.state == 0 and wanted(o) then
        introDone, boss, home = true, o, v(o.oPosX, o.oPosY, o.oPosZ)
        land = landing_spot(home)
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

-- the star waits unseen until the explosion is over, then fades in; then the game's
-- own code lifts it from where he fell and brings it to its spot, spinning and sparkling
hook_behavior(id_bhvStarSpawnCoordinates, OBJ_LIST_LEVEL, false, nil, function(o)
    if star_id(o) ~= 0 or o.oBehParams2ndByte ~= 0 then return end
    if holdStar and o.oAction == 0 then
        o.oTimer = 0
        show(o, false)
        starHidden = true
        return
    end
    if starHidden then
        starHidden = false
        show(o, true)
        if canFade then
            starFade = 0
            obj_set_model_extended(o, MODEL_FADE)
        end
    end
    if starFade == nil then return end
    o.oOpacity = math.floor(254 * starFade / STAR_FADE)
    if o.oAction == 0 then o.oTimer = 0 end   -- it leaves once it is solid
    starFade = starFade + 1
    if starFade > STAR_FADE then
        starFade = nil
        obj_set_model_extended(o, E_MODEL_STAR)
    end
end)

------------------------------------------------------------------------
-- The scene's states (called by main.lua's set_state and tick)
------------------------------------------------------------------------
function K.owns(s) return s >= KB.CAMERA_TO_BOSS and s <= KB.MARIO_AMAZED end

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
        local fx, fz = forward(yaw_to(land.x, land.z, p.x, p.z), 1)
        local c = gLakituState.pos
        local sign = (c.x - p.x) * fz - (c.z - p.z) * fx >= 0 and 1 or -1   -- the side the camera is on
        side = { x = fz * sign, z = -fx * sign }
    elseif s == KB.BOSS_LANDS then
        home = land   -- from now on this is his place, also if the scene is cut
        dust = true
        sfx_at(SOUND_OBJ_KING_BOBOMB, m.marioObj)
        sfx_at(SOUND_OBJ_THWOMP, m.marioObj)
        S.cam_shake(45, 24)
        to = pushed(p, home, SCARE_DIST)
        play_character_sound(m, CHAR_SOUND_WHOA)
    elseif s == KB.BLAST then
        play_character_sound(m, CHAR_SOUND_WAAAOOOW)
        S.cam_shake(55, 20)
    elseif s == KB.STAR_APPROACH then
        holdStar = false
    elseif s == KB.MARIO_AMAZED then
        play_character_sound(m, CHAR_SOUND_WHOA)
    end
end

local function mario_looks(m, q, up)
    m.faceAngle.y = approach_s16_symmetric(m.faceAngle.y, yaw_to(m.pos.x, m.pos.z, q.x, q.z), 0x600)
    m.marioBodyState.allowPartRotation = up and 1 or 0
    m.marioBodyState.headAngle.x = up or 0   -- negative: up
    if up then m.marioBodyState.eyeState = MARIO_EYES_LOOK_UP end
end

-- a shot from the side of the jump, far enough for him (in the air too) and Mario.
-- The side is chosen once: he may fly over Mario, and the camera must not swing round
local function both_in_frame(a, b, k)
    local d = math.max(900, 1.1 * math.sqrt(dist(a, b) ^ 2 + (a.y - b.y) ^ 2))
    local mx, my, mz = (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2
    S.cam_goal(v(mx + side.x * d, my + 330, mz + side.z * d), v(mx, my + 60, mz), k)
end

-- one frame; returns Mario's animation
function K.tick(m, s, t)
    local p = m.pos
    local anim = CHAR_ANIM_FIRST_PERSON

    if in_intro() then
        if not alive(boss) then set_state(S.RESTORE) return end
        local at = v(boss.oPosX, boss.oPosY, boss.oPosZ)
        mario_looks(m, at)
        local fx, fz = forward(yaw_to(home.x, home.z, p.x, p.z), 1)
        if s == KB.CAMERA_TO_BOSS then
            -- from Mario's side of him, off to one side: Mario stays in the corner of the frame
            S.cam_goal(v(home.x + fx * 950 + fz * 420, home.y + 230, home.z + fz * 950 - fx * 420), v(home.x, home.y + 170, home.z), 0.09)
            if t >= 20 then set_state(KB.BOSS_PREPARE) end
        elseif s == KB.BOSS_PREPARE then
            if t >= 24 then set_state(KB.BOSS_JUMP) end
        elseif s == KB.BOSS_JUMP then
            both_in_frame(at, p, 0.08)
            if t >= JUMP_TIME - 1 then   -- his last frame in the air
                set_state(KB.BOSS_LANDS)
                s, t = KB.BOSS_LANDS, 0
            end
        end
        if s == KB.BOSS_LANDS or s == KB.MARIO_SCARED then
            -- thrown back by the landing itself, on its very frame
            local since = s == KB.BOSS_LANDS and t or t + LAND_TIME
            local f = 1 - (1 - math.min(1, (since + 1) / 18)) ^ 2
            p.x, p.z = lerp(st.from.x, to.x, f), lerp(st.from.z, to.z, f)
            p.y = floor_under(p)
            anim = since < 24 and CHAR_ANIM_SOFT_BACK_KB or since < 72 and CHAR_ANIM_SHIVERING or CHAR_ANIM_FIRST_PERSON
            if s == KB.BOSS_LANDS then
                both_in_frame(home, p, 0.12)
                if t >= LAND_TIME then set_state(KB.MARIO_SCARED) end
            else
                S.cam_goal(v(to.x - fx * 330 + fz * 260, to.y + 150, to.z - fz * 330 - fx * 260), v(p.x, p.y + 100, p.z), 0.1)
                if since >= 82 then set_state(S.RESTORE) return end
            end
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
        if t >= 100 then set_state(S.RESTORE) return end
    end
    return anim
end

------------------------------------------------------------------------
-- The end of a scene, and of a visit to the level
------------------------------------------------------------------------
-- gone: the level was unloaded, every object is already freed
function K.cleanup(gone)
    if not gone and introDone and alive(boss) and boss.oHeldState == HELD_BY_SCENE then
        boss.oHeldState = HELD_FREE   -- his fight starts here
        boss.oPosX, boss.oPosY, boss.oPosZ = home.x, home.y, home.z
        obj_scale(boss, 1)
    end
    boss, holdStar = nil, false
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
    exit_end(gMarioStates[0])
    introDone, before, boss, home, dust = false, nil, nil, nil, false
    holdStar, starHidden, starWait, beaten, boom = false, false, nil, false, nil
    starFade, boxShut = nil, nil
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
    exit_update(m)
end

return K
end
