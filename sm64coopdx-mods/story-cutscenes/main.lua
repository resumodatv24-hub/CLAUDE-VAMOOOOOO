-- name: Story Cutscenes
-- description: Cutscenes da historia. As tres primeiras repetem toda vez ate voce pegar uma estrela de Bob-omb Battlefield nesse save:\n\n- Inicio do jogo: Mario sai do cano e o Lakitu desce, se apresenta e vira a camera\n- Entrada pela porta do castelo: o Bowser aparece, fala e vai embora\n- Entrada no quadro de Bob-omb Battlefield: Mario desce do ceu num brilho e o Bob-omb rosa vem falar com ele\n- Ao soltar o Chain Chomp: o Mario olha para ele e da tchau junto com a cena original\n- Rei Bob-omb: pulo gigante para o meio do topo, explosao gigante, e a estrela surge e vem ate o Mario encantado\n- Koopa the Quick: os dois na linha de largada e contagem 3, 2, 1, GO!\n\nTeste: /teste comeca o final do jogo (sem mexer no save).\n\nTexto: A ou B.

------------------------------------------------------------------------
-- The two story cutscenes:
--   1) first start: Mario comes out of the pipe, Lakitu flies down, talks,
--      then flies behind Mario and becomes the camera.
--   2) first entry through the castle's front door: Bowser's laugh, Mario
--      jumps back, Bowser appears, speaks and leaves.
--   3) first entry into Bob-omb Battlefield through its painting: the camera
--      looks up, a sparkle, Mario comes down out of it, the pink Bob-omb Buddy
--      hops twice, walks over and talks.
--   4) Chain Chomp released: Mario waves goodbye during the game's own scene.
--   5) King Bob-omb: intro, defeat and star exit, in scripts/king_bobomb.lua.
--   6) Koopa the Quick: starting line and countdown, in scripts/koopa_race.lua.
-- All are local to the player who triggers them. 1-3 play again on every entry
-- until the save slot has a Bob-omb Battlefield star (see has_star); 4 plays
-- every time the game's release scene does.
------------------------------------------------------------------------

local ST = {
    NONE = 0,
    -- cutscene 1
    WAITING_FOR_FIRST_SPAWN = 1, PIPE_EXIT = 2, LAKITU_DESCENDS = 3,
    LAKITU_DIALOGUE = 4, LAKITU_MOVES_BEHIND_MARIO = 5,
    -- cutscene 2
    DOOR_ENTRY = 11, BOWSER_VOICE = 12, MARIO_REACTION = 13, BOWSER_APPEARS = 14,
    BOWSER_DIALOGUE = 15, BOWSER_EXITS = 16,
    -- all
    RESTORE_GAMEPLAY = 20,
    -- cutscene 3
    CAMERA_LOOKS_AT_SKY = 31, SKY_SPARKLE = 32, PLAYER_DESCENDS = 33, PLAYER_LANDS = 34,
    BUDDY_NOTICES_PLAYER = 35, BUDDY_HOP_ONE = 36, BUDDY_HOP_TWO = 37,
    BUDDY_APPROACHES = 38, BUDDY_DIALOGUE = 39,
}

------------------------------------------------------------------------
-- The pink Bob-omb Buddy's line in cutscene 3 (new text, not from the game).
-- Edit it here. Up to 3 lines per box; a box holds about 24 letters per line.
------------------------------------------------------------------------
local BUDDY_TEXT = {
    English    = "Whoa! You just fell\nout of the sky in a\nflash of light!\nI've never seen anyone\narrive like that!\nWelcome, buddy!",
    Portuguese = "Uau! Voce caiu do ceu\nnum clarao de luz!\nNunca vi ninguem\nchegar desse jeito!\nBem-vindo ao campo\nde batalha!",
}
local BUDDY_DIALOG = smlua_text_utils_allocate_dialog()
smlua_text_utils_dialog_replace(BUDDY_DIALOG, 1, 3, 95, 200,
    BUDDY_TEXT[smlua_text_utils_get_language()] or BUDDY_TEXT.English)

-- Bowser animation indices (bowser_seg6_anims_06057690, as used by bowser.inc.c)
local BOWSER_ANIM_IN_AIR = 9
local BOWSER_ANIM_ROAR   = 11   -- "spit fire into sky" pose
local BOWSER_ANIM_IDLE   = 12

ACT_PC_STORY = allocate_mario_action(ACT_GROUP_CUTSCENE | ACT_FLAG_STATIONARY | ACT_FLAG_INTANGIBLE | ACT_FLAG_INVULNERABLE)

local st = { state = ST.NONE, t = 0, sub = 0 }
local pending = { bowser = false, bob = false }
local session = { started = false, lastLevel = nil, levelFrames = 0 }
local cam = nil   -- scripted camera while a scene runs
local king        -- cutscene 5, King Bob-omb: scripts/king_bobomb.lua
local race        -- cutscene 6, Koopa the Quick: scripts/koopa_race.lua

------------------------------------------------------------------------
-- A level's scene plays on every entry until this save slot has a star from
-- that level. The two opening scenes go with the first level, Bob-omb Battlefield.
------------------------------------------------------------------------
local function has_star(course)
    return save_file_get_star_flags(get_current_save_file_num() - 1, course - 1) ~= 0
end
local function has_bob_star() return has_star(COURSE_BOB) end

------------------------------------------------------------------------
-- Small helpers
------------------------------------------------------------------------
local function lerp(a, b, f) return a + (b - a) * f end
local function ease(f) f = math.max(0, math.min(1, f)); return f * f * (3 - 2 * f) end
local function yaw_to(ax, az, bx, bz) return atan2s(bz - az, bx - ax) end
local function v(x, y, z) return { x = x, y = y, z = z } end

local function sfx_at(bits, o) play_sound(bits, o.header.gfx.cameraToObject) end

local function alive(o) return o ~= nil and o.activeFlags ~= ACTIVE_FLAG_DEACTIVATED end

-- visual-only actor (Lakitu, Bowser): no collision, no interaction, keeps
-- animating while the automatic dialog stops time
local id_bhvStoryActor = hook_behavior(nil, OBJ_LIST_DEFAULT, true, function(o)
    o.oFlags = OBJ_FLAG_UPDATE_GFX_POS_AND_ANGLE
    o.activeFlags = o.activeFlags | ACTIVE_FLAG_INITIATED_TIME_STOP
end, nil)

local function place(o, p, yaw)
    o.oPosX, o.oPosY, o.oPosZ = p.x, p.y, p.z
    o.oFaceAngleYaw, o.oMoveAngleYaw = yaw, yaw
end

------------------------------------------------------------------------
-- Scripted camera: camera_freeze() stops the game camera, we write the
-- Lakitu state the renderer reads. Every move is a glide from where the
-- camera is, never a cut.
------------------------------------------------------------------------
-- keep the camera on the near side of any wall between it and what it looks at
local function cam_inside(f, p)
    local info = collision_find_surface_on_ray(f.x, f.y, f.z, p.x - f.x, p.y - f.y, p.z - f.z)
    if info == nil or info.surface == nil then return p end
    local h = info.hitPos
    return v(lerp(f.x, h.x, 0.85), lerp(f.y, h.y, 0.85), lerp(f.z, h.z, 0.85))
end

-- start from the game camera (pulled to this side of a wall, e.g. the door
-- behind Mario) and freeze it
local function cam_capture()
    local l = gLakituState
    cam.foc = v(l.focus.x, l.focus.y, l.focus.z)
    cam.pos = cam_inside(cam.foc, v(l.pos.x, l.pos.y, l.pos.z))
    -- where the game's camera was: a spot it already checked is clear of walls
    cam.home = v(l.pos.x, l.pos.y, l.pos.z)
    cam.gpos = cam.gpos or v(cam.pos.x, cam.pos.y, cam.pos.z)
    cam.gfoc = cam.gfoc or v(cam.foc.x, cam.foc.y, cam.foc.z)
    cam.waiting = false
    camera_freeze()
end

local function cam_begin()
    cam = { k = 0.08, waiting = true }
    -- on a level's 1st frame the game sets its camera up only at the end of the
    -- frame, and not at all while frozen: take it over from the 2nd frame on
    if session.levelFrames >= 2 then cam_capture() end
end

local function cam_goal(p, f, k)
    if cam == nil then return end
    cam.gpos, cam.gfoc, cam.k = cam_inside(f, p), f, k or cam.k
end

-- a shot from the side of the line a-b, looking at its middle
local function cam_two_shot(a, b, side, up, k)
    local mx, my, mz = (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2
    local dx, dz = b.x - a.x, b.z - a.z
    local len = math.max(1, math.sqrt(dx * dx + dz * dz))
    cam_goal(v(mx - dz / len * side, my + up, mz + dx / len * side), v(mx, my + 60, mz), k)
end

local function cam_update()
    if cam == nil then return end
    if cam.waiting then
        if session.levelFrames < 2 then return end
        cam_capture()
    end
    for _, axis in ipairs({ "x", "y", "z" }) do
        cam.pos[axis] = lerp(cam.pos[axis], cam.gpos[axis], cam.k)
        cam.foc[axis] = lerp(cam.foc[axis], cam.gfoc[axis], cam.k)
    end
    local l = gLakituState
    -- cur*/goal* too, so the game camera continues smoothly from here afterwards
    for _, p in ipairs({ l.pos, l.curPos, l.goalPos }) do p.x, p.y, p.z = cam.pos.x, cam.pos.y, cam.pos.z end
    for _, f in ipairs({ l.focus, l.curFocus, l.goalFocus }) do f.x, f.y, f.z = cam.foc.x, cam.foc.y, cam.foc.z end
    local q = cam.shake
    if q ~= nil then
        local d = q.size * (1 - q.t / q.time) * (q.t % 2 == 0 and 1 or -1)
        l.pos.y, l.focus.y = l.pos.y + d, l.focus.y + d
        q.t = q.t + 1
        if q.t >= q.time then cam.shake = nil end
    end
end

-- the game's set_camera_shake_* only shows through update_camera, which does
-- not run while the camera is frozen: the scene shakes its own
local function cam_shake(size, time)
    if cam ~= nil then cam.shake = { size = size, time = time, t = 0 } end
end

local function cam_end()
    if cam == nil then return end
    cam = nil
    camera_unfreeze()
end

------------------------------------------------------------------------
-- Cleanup: safe to call at any time, restores everything a scene changed
------------------------------------------------------------------------
-- gone: the level was already unloaded (warp), so the game has freed every
-- object; touching one then only logs "freed object" errors: just forget them
local function remove_actors(gone)
    if not gone and alive(st.cloud) then st.cloud.oAction = CLOUD_ACT_UNLOAD end   -- the cloud removes its own parts
    for _, k in ipairs({ "lakitu", "bowser", "pipe" }) do
        if not gone and alive(st[k]) then obj_mark_for_deletion(st[k]) end
        st[k] = nil
    end
    st.cloud = nil
    -- the real Bob-omb Buddy is not ours: it is only let go (it stays where it walked to)
    st.buddy, st.budPos = nil, nil
    king.cleanup(gone)
end

local function story_abort()
    if st.state == ST.NONE then return end
    remove_actors(true)   -- only called on a level change
    cam_end()
    hud_show()
    local m = gMarioStates[0]
    m.marioObj.header.gfx.node.flags = m.marioObj.header.gfx.node.flags | GRAPH_RENDER_ACTIVE
    m.marioBodyState.allowPartRotation = 0   -- in case it stopped mid head turn
    if m.action == ACT_PC_STORY then set_mario_action(m, ACT_IDLE, 0) end
    st.state, st.t, st.sub = ST.NONE, 0, 0
end

------------------------------------------------------------------------
-- State changes
------------------------------------------------------------------------
local function hold_mario(m)
    if m.action ~= ACT_PC_STORY then set_mario_action(m, ACT_PC_STORY, 0) end
    m.vel.x, m.vel.y, m.vel.z, m.forwardVel = 0, 0, 0, 0
end

local function forward(yaw, d) return sins(yaw) * d, coss(yaw) * d end

local function set_state(s)
    st.state, st.t, st.sub = s, 0, 0
    local m = gMarioStates[0]
    local p = m.pos

    if s == ST.PIPE_EXIT then
        hold_mario(m)
        hud_hide()
        if cam == nil then cam_begin() end
        st.floorY = find_floor_height(p.x, p.y + 100, p.z)
        st.pipe = spawn_non_sync_object(id_bhvStaticObject, E_MODEL_BITS_WARP_PIPE,
            p.x, st.floorY - 200, p.z, function(o) o.oFaceAngleYaw = 0x8000 end)
        m.pos.y = st.floorY
        m.marioObj.header.gfx.node.flags = m.marioObj.header.gfx.node.flags & ~GRAPH_RENDER_ACTIVE
        sfx_at(SOUND_MENU_EXIT_PIPE, m.marioObj)
        -- the whole Lakitu scene is filmed from the game camera's own spot, which
        -- is clear of trees and the waterfall; only where it looks changes
        cam_goal(cam.home, v(p.x, st.floorY + 150, p.z), 0.1)

    elseif s == ST.LAKITU_DESCENDS then
        hold_mario(m)
        hud_hide()
        if cam == nil then cam_begin() end
        local fx, fz = forward(st.startYaw, 1)
        -- straight down from high above the spot in front of Mario: open air,
        -- no low sweep past the trees
        st.lkHover = v(p.x + fx * 350, p.y + 200, p.z + fz * 350)
        st.lkFrom  = v(st.lkHover.x + fx * 250, st.lkHover.y + 1400, st.lkHover.z + fz * 250)
        st.lakitu = spawn_non_sync_object(id_bhvStoryActor, E_MODEL_LAKITU, st.lkFrom.x, st.lkFrom.y, st.lkFrom.z, function(o)
            o.oAnimations = gObjectAnimations.lakitu_seg6_anims_060058F8
            obj_init_animation(o, 0)
        end)
        if st.lakitu ~= nil then
            local lk = st.lakitu
            st.cloud = spawn_non_sync_object(id_bhvCloud, E_MODEL_MIST, lk.oPosX, lk.oPosY, lk.oPosZ, function(c)
                c.oBehParams2ndByte = CLOUD_BP_LAKITU_CLOUD
                c.parentObj = lk
                obj_scale(c, 2)
            end)
        end

    elseif s == ST.LAKITU_DIALOGUE then
        create_dialog_box(gBehaviorValues.dialogs.LakituIntroDialog)

    elseif s == ST.LAKITU_MOVES_BEHIND_MARIO then
        st.lkFrom = st.lakitu and v(st.lakitu.oPosX, st.lakitu.oPosY, st.lakitu.oPosZ) or v(p.x, p.y + 200, p.z)
        st.lkTo   = v(cam.home.x, cam.home.y, cam.home.z)   -- he becomes the game camera

    elseif s == ST.BOWSER_VOICE then
        hold_mario(m)

    elseif s == ST.MARIO_REACTION then
        -- the game only clears this when Mario is created: give the head back
        m.marioBodyState.allowPartRotation = 0
        m.marioBodyState.headAngle.y = 0
        play_character_sound(m, CHAR_SOUND_WHOA)

    elseif s == ST.BOWSER_APPEARS then
        local fx, fz = forward(m.faceAngle.y, 650)
        local bx, bz = p.x + fx, p.z + fz
        local by = find_floor_height(bx, p.y + 300, bz)
        if by < -10000 then by = p.y end   -- no floor there: stand at Mario's height
        st.bowser = spawn_non_sync_object(id_bhvStoryActor, E_MODEL_BOWSER, bx, by, bz, function(o)
            o.oAnimations = gObjectAnimations.bowser_seg6_anims_06057690
            o.oOpacity = 0   -- bowser_geo draws with oOpacity: fade in from 0
            obj_init_animation(o, BOWSER_ANIM_ROAR)
        end)
        if st.bowser ~= nil then
            place(st.bowser, v(bx, by, bz), yaw_to(bx, bz, p.x, p.z))
            sfx_at(SOUND_OBJ2_BOWSER_ROAR, st.bowser)
        end
        -- cut to beside Mario, looking down the hall: Bowser in the middle of the
        -- frame and the hall behind him (only a little back: the door is there)
        local ux, uz = forward(m.faceAngle.y, 1)
        st.bowserShot = v(p.x - ux * 150 + uz * 280, p.y + 220, p.z - uz * 150 - ux * 280)
        st.bowserLook = v(lerp(p.x, bx, 0.75), lerp(p.y + 130, by + 200, 0.75), lerp(p.z, bz, 0.75))

    elseif s == ST.BOWSER_DIALOGUE then
        -- the game's own "reading an automatic dialog" action shows CastleEnterDialog
        -- (Bowser's text and voice) and, at its end, unmutes the castle music when
        -- the save has never entered the castle before
        set_mario_action(m, ACT_READING_AUTOMATIC_DIALOG, gBehaviorValues.dialogs.CastleEnterDialog)
        if alive(st.bowser) then obj_init_animation(st.bowser, BOWSER_ANIM_IDLE) end

    elseif s == ST.BOWSER_EXITS then
        hold_mario(m)
        if alive(st.bowser) then
            obj_init_animation(st.bowser, BOWSER_ANIM_IN_AIR)
            sfx_at(SOUND_OBJ_BOWSER_LAUGH, st.bowser)
        end

    elseif s == ST.CAMERA_LOOKS_AT_SKY then
        hold_mario(m)
        hud_hide()
        if cam == nil then cam_begin() end
        local fy = find_floor_height(p.x, p.y + 100, p.z)
        st.startYaw, st.ownBuddy = m.faceAngle.y, nil
        st.land = v(p.x, (fy > -10000) and fy or p.y, p.z)
        st.sky = v(p.x, st.land.y + 1500, p.z)
        -- Mario waits up there, unseen, until the sparkle
        m.marioObj.header.gfx.node.flags = m.marioObj.header.gfx.node.flags & ~GRAPH_RENDER_ACTIVE
        -- low, behind the landing spot; it then tilts up until the sky fills the frame
        local fx, fz = forward(st.startYaw, 1)
        st.skyShot = v(st.land.x - fx * 700, st.land.y + 120, st.land.z - fz * 700)
        cam_goal(st.skyShot, v(st.land.x + fx * 300, st.land.y + 250, st.land.z + fz * 300), 0.06)

    elseif s == ST.SKY_SPARKLE then
        sfx_at(SOUND_GENERAL2_STAR_APPEARS, m.marioObj)

    elseif s == ST.PLAYER_DESCENDS then
        m.marioObj.header.gfx.node.flags = m.marioObj.header.gfx.node.flags | GRAPH_RENDER_ACTIVE
        play_character_sound(m, CHAR_SOUND_YAHOO)

    elseif s == ST.PLAYER_LANDS then
        p.x, p.y, p.z = st.land.x, st.land.y, st.land.z
        play_mario_landing_sound(m, SOUND_ACTION_TERRAIN_LANDING)
        play_character_sound(m, CHAR_SOUND_HAHA)

    elseif s == ST.BUDDY_NOTICES_PLAYER then
        local b = st.buddy
        st.budPos = v(b.oPosX, b.oPosY, b.oPosZ)
        st.budFloor, st.budYaw = b.oPosY, b.oFaceAngleYaw

    elseif s == ST.BUDDY_HOP_ONE or s == ST.BUDDY_HOP_TWO then
        if alive(st.buddy) then sfx_at(SOUND_GENERAL_BOING1, st.buddy) end   -- the jump

    elseif s == ST.BUDDY_DIALOGUE then
        create_dialog_box(BUDDY_DIALOG)

    elseif king.owns(s) then
        king.enter(s, m)

    elseif race.owns(s) then
        race.enter(s, m)

    elseif s == ST.RESTORE_GAMEPLAY then
        remove_actors()
        cam_end()
        hud_show()
        disable_time_stop()
        m.marioObj.header.gfx.node.flags = m.marioObj.header.gfx.node.flags | GRAPH_RENDER_ACTIVE
        set_mario_action(m, ACT_IDLE, 0)
        st.state = ST.NONE   -- COMPLETE: the flag was saved when the scene started
    end
end

------------------------------------------------------------------------
-- Scene starts (each guarded so two hooks in one frame cannot start twice)
------------------------------------------------------------------------
-- Mario is still spawning (game intro, door exit, falling in): don't cut in yet
local function spawning(m)
    return (m.action & ACT_GROUP_MASK) == ACT_GROUP_CUTSCENE and m.action ~= ACT_PC_STORY
        and m.action ~= ACT_READING_AUTOMATIC_DIALOG
        or (m.action & ACT_FLAG_AIR) ~= 0
end

local function start_lakitu_scene(m)
    if st.state ~= ST.NONE or has_bob_star() then return end
    st.nativePipe = false
    st.state, st.t, st.sub = ST.WAITING_FOR_FIRST_SPAWN, 0, 0
end

local function start_bowser_scene(m)
    if st.state ~= ST.NONE or has_bob_star() then return end
    st.state, st.t, st.sub = ST.DOOR_ENTRY, 0, 0
end

-- Bob-omb Battlefield, or a mod's own version of it (e.g. PersonalizedCopy's
-- "BOB-OMB MEADOW", which its castle door leads to instead of the painting)
local function is_bob_level(lvl)
    if lvl == LEVEL_BOB then return true end
    local info = smlua_level_util_get_info(lvl)
    return info ~= nil and info.fullName ~= nil and info.fullName:upper():find("BOB%-OMB") ~= nil
end

local function start_bob_scene(m)
    if st.state ~= ST.NONE or has_bob_star() then return end
    set_state(ST.CAMERA_LOOKS_AT_SKY)   -- takes over the game's spin-from-the-sky spawn
end

-- the pink Bob-omb Buddy of the starting area: the nearest one to the landing spot
local function find_buddy(p)
    local best, bestD = nil, 3000
    for _, id in ipairs({ id_bhvBobombBuddy, id_bhvBobombBuddyOpensCannon }) do
        local o = obj_get_nearest_object_with_behavior_id(gMarioStates[0].marioObj, id)
        if o ~= nil then
            local d = math.sqrt((o.oPosX - p.x) ^ 2 + (o.oPosZ - p.z) ^ 2)
            if d < bestD then best, bestD = o, d end
        end
    end
    return best
end

-- the game's own sparkle (the one stars and boo cages give off), made bigger
local function sparkle(c, spread, size)
    spawn_non_sync_object(id_bhvSparkle, E_MODEL_SPARKLES_ANIMATION,
        c.x + (math.random() - 0.5) * spread, c.y + (math.random() - 0.5) * spread, c.z + (math.random() - 0.5) * spread,
        function(o) obj_scale(o, size * (0.6 + math.random() * 0.8)) end)
end

local shared = {
    st = st, RESTORE = ST.RESTORE_GAMEPLAY, set_state = set_state, hold_mario = hold_mario, bhvActor = id_bhvStoryActor,
    v = v, lerp = lerp, ease = ease, yaw_to = yaw_to, forward = forward, place = place, alive = alive,
    sfx_at = sfx_at, sparkle = sparkle,
    cam_begin = cam_begin, cam_goal = cam_goal, cam_two_shot = cam_two_shot, cam_shake = cam_shake,
}
king = require("scripts/king_bobomb")(shared)
race = require("scripts/koopa_race")(shared)

local BUDDY_HOP_TIME, BUDDY_HOP_HEIGHT, BUDDY_HOP_PAUSE = 7, 55, 3

------------------------------------------------------------------------
-- One frame of the running scene (local player only)
------------------------------------------------------------------------
local function tick(m)
    local s, t = st.state, st.t
    local p = m.pos
    local anim = CHAR_ANIM_IDLE_HEAD_CENTER
    local moveMario = true

    if s == ST.WAITING_FOR_FIRST_SPAWN then
        -- the vanilla intro (new save, intro not skipped) already does the pipe
        if m.action == ACT_INTRO_CUTSCENE and m.actionArg >= 4 then st.nativePipe = true end   -- landed outside the pipe
        if spawning(m) or session.levelFrames < 2 then return end   -- its shots start from the game camera's spot
        st.startYaw = m.faceAngle.y
        set_state(st.nativePipe and ST.LAKITU_DESCENDS or ST.PIPE_EXIT)
        return

    elseif s == ST.PIPE_EXIT then
        -- same steps and timings as the game's intro: raise, jump out, land, lower
        local pipe = st.pipe
        if st.sub == 0 then                                   -- raise the pipe
            if alive(pipe) then pipe.oPosY = math.min(st.floorY, pipe.oPosY + 10) end
            moveMario = false
            if t >= 38 then
                st.sub = 1
                m.vel.y = 60
                m.marioObj.header.gfx.node.flags = m.marioObj.header.gfx.node.flags | GRAPH_RENDER_ACTIVE
                play_character_sound(m, CHAR_SOUND_YAHOO)
                sfx_at(SOUND_ACTION_HIT_3, m.marioObj)
            end
        elseif st.sub == 1 then                               -- jump out
            set_character_animation(m, CHAR_ANIM_SINGLE_JUMP)
            mario_set_forward_vel(m, 10)
            if perform_air_step(m, 0) == AIR_STEP_LANDED then
                play_mario_landing_sound(m, SOUND_ACTION_TERRAIN_LANDING)
                play_character_sound(m, CHAR_SOUND_HAHA)
                st.sub = 2
            end
            anim = nil
        elseif st.sub == 2 then                               -- land
            set_character_animation(m, CHAR_ANIM_LAND_FROM_SINGLE_JUMP)
            m.forwardVel = 0
            stop_and_set_height_to_floor(m)
            if is_anim_at_end(m) then
                st.sub = 3
                if alive(pipe) then sfx_at(SOUND_MENU_ENTER_PIPE, pipe) end
            end
            anim = nil
        else                                                  -- lower the pipe
            anim = CHAR_ANIM_FIRST_PERSON
            if alive(pipe) then
                pipe.oPosY = pipe.oPosY - 5
                if pipe.oPosY <= st.floorY - 200 then obj_mark_for_deletion(pipe); st.pipe = nil end
            else
                set_state(ST.LAKITU_DESCENDS)
                return
            end
        end
        if st.sub >= 1 then
            cam_goal(cam.gpos, v(p.x, p.y + 100, p.z), 0.1)
        end

    elseif s == ST.LAKITU_DESCENDS then
        local f = ease(t / 120)
        local lp = v(lerp(st.lkFrom.x, st.lkHover.x, f), lerp(st.lkFrom.y, st.lkHover.y, f),
                     lerp(st.lkFrom.z, st.lkHover.z, f))
        if alive(st.lakitu) then
            place(st.lakitu, lp, yaw_to(lp.x, lp.z, p.x, p.z))
            sfx_at(SOUND_AIR_LAKITU_FLY, st.lakitu)
        end
        m.faceAngle.y = approach_s16_symmetric(m.faceAngle.y, yaw_to(p.x, p.z, lp.x, lp.z), 0x400)
        anim = (f < 0.6) and CHAR_ANIM_FIRST_PERSON or CHAR_ANIM_IDLE_HEAD_CENTER
        -- over Mario's shoulder, following Lakitu down
        cam_goal(cam.home, v(lerp(p.x, lp.x, 0.6), lerp(p.y + 120, lp.y, 0.6), lerp(p.z, lp.z, 0.6)), 0.08)
        if t >= 120 then set_state(ST.LAKITU_DIALOGUE) end

    elseif s == ST.LAKITU_DIALOGUE then
        if alive(st.lakitu) then
            local lp = v(st.lkHover.x, st.lkHover.y + 15 * math.sin(t * 0.08), st.lkHover.z)
            place(st.lakitu, lp, yaw_to(lp.x, lp.z, p.x, p.z))
            sfx_at(SOUND_AIR_LAKITU_FLY, st.lakitu)
        end
        m.faceAngle.y = yaw_to(p.x, p.z, st.lkHover.x, st.lkHover.z)
        -- both in frame: a bit closer in, on the same clear line toward Mario
        local mid = v((p.x + st.lkHover.x) / 2, (p.y + 120 + st.lkHover.y) / 2, (p.z + st.lkHover.z) / 2)
        cam_goal(v(lerp(cam.home.x, p.x, 0.25), lerp(cam.home.y, p.y + 200, 0.25), lerp(cam.home.z, p.z, 0.25)), mid, 0.05)
        -- the dialog box advances with A/B; when it closes (or was blocked) go on
        if t > 5 and get_dialog_id() == DIALOG_NONE then set_state(ST.LAKITU_MOVES_BEHIND_MARIO) end

    elseif s == ST.LAKITU_MOVES_BEHIND_MARIO then
        local f = ease(t / 90)
        local lp = v(lerp(st.lkFrom.x, st.lkTo.x, f), lerp(st.lkFrom.y, st.lkTo.y, f) + math.sin(f * math.pi) * 250,
                     lerp(st.lkFrom.z, st.lkTo.z, f))
        if alive(st.lakitu) then
            place(st.lakitu, lp, yaw_to(lp.x, lp.z, p.x, p.z))
            sfx_at(SOUND_AIR_LAKITU_FLY, st.lakitu)
        end
        m.faceAngle.y = approach_s16_symmetric(m.faceAngle.y, st.startYaw, 0x300)
        -- he flies over Mario back to the camera's spot: he is the cameraman now
        cam_goal(cam.home, v(p.x, p.y + 120, p.z), lerp(0.05, 0.25, f))
        -- the camera is on him: stop drawing him and let his cloud go
        local near = (lp.x - cam.pos.x) ^ 2 + (lp.y - cam.pos.y) ^ 2 + (lp.z - cam.pos.z) ^ 2 < 250 * 250
        if (t >= 80 or near) and alive(st.lakitu) then
            st.lakitu.header.gfx.node.flags = st.lakitu.header.gfx.node.flags | GRAPH_RENDER_INVISIBLE
            -- the cloud deletes itself next frame: never touch it again
            if alive(st.cloud) then st.cloud.oAction = CLOUD_ACT_UNLOAD end
            st.cloud = nil
        end
        if t >= 95 then set_state(ST.RESTORE_GAMEPLAY) return end

    elseif s == ST.DOOR_ENTRY then
        -- the scene starts with the game's own door animation: Mario opens the
        -- door and walks in while we already film him from inside the hall
        -- (behind him is the door). It goes on as soon as the door is done; on
        -- a new save the game then starts its own Bowser text, which we take over
        -- before it shows.
        local fx, fz = forward(m.faceAngle.y, 1)
        local shot = v(p.x + fx * 650 - fz * 200, p.y + 200, p.z + fz * 650 + fx * 200)
        local look = v(p.x, p.y + 120, p.z)
        if cam == nil then
            hud_hide()
            cam_begin()
            cam_goal(shot, look, 0.1)
            sfx_at(SOUND_OBJ_BOWSER_INTRO_LAUGH, m.marioObj)   -- the moment Mario is in
        end
        if spawning(m) then
            cam_goal(shot, look, 0.1)
            st.t = st.t + 1
            cam_update()
            return
        end
        st.startYaw = m.faceAngle.y
        set_state(ST.BOWSER_VOICE)
        return

    elseif s == ST.BOWSER_VOICE then
        -- one smooth look left and right with the head only, over a still pose
        -- (switching between two idle animations made him snap)
        anim = CHAR_ANIM_FIRST_PERSON
        m.marioBodyState.allowPartRotation = 1
        m.marioBodyState.headAngle.y = math.floor(0x2400 * math.sin(t * 2 * math.pi / 45) * math.min(1, t / 8))
        if t >= 45 then set_state(ST.MARIO_REACTION) end

    elseif s == ST.MARIO_REACTION then
        local fx, fz = forward(m.faceAngle.y, 1)
        if t < 15 then   -- short recoil
            local d = 8 * (1 - t / 15)
            local nx, nz = p.x - fx * d, p.z - fz * d
            local ny = find_floor_height(nx, p.y + 100, nz)
            if ny > -10000 and math.abs(ny - p.y) < 50 then p.x, p.y, p.z = nx, ny, nz end
        end
        anim = CHAR_ANIM_SOFT_BACK_KB
        cam_goal(v(p.x + fx * 380, p.y + 160, p.z + fz * 380), v(p.x, p.y + 110, p.z), 0.12)
        if t >= 30 then set_state(ST.BOWSER_APPEARS) end

    elseif s == ST.BOWSER_APPEARS then
        local b = st.bowser
        if alive(b) then
            b.oOpacity = math.min(255, t * 7)
            cam_goal(st.bowserShot, st.bowserLook, 0.08)
        end
        anim = CHAR_ANIM_SHIVERING
        if t >= 60 then set_state(ST.BOWSER_DIALOGUE) end

    elseif s == ST.BOWSER_DIALOGUE then
        moveMario = false   -- the game's dialog action is in control of Mario
        anim = nil
        if t > 1 and m.action ~= ACT_READING_AUTOMATIC_DIALOG then set_state(ST.BOWSER_EXITS) return end

    elseif s == ST.BOWSER_EXITS then
        local b = st.bowser
        if alive(b) then
            b.oPosY = b.oPosY + math.min(30, t * 2)
            b.oOpacity = math.max(0, 255 - t * 9)
        end
        anim = CHAR_ANIM_IDLE_HEAD_CENTER
        if t >= 40 then set_state(ST.RESTORE_GAMEPLAY) return end

    elseif s >= ST.CAMERA_LOOKS_AT_SKY and s <= ST.SKY_SPARKLE then
        if s == ST.CAMERA_LOOKS_AT_SKY and t == 0 and find_buddy(st.land) == nil then
            -- a level with no pink Bob-omb of its own (a mod's custom level): the scene
            -- brings one, standing ahead of the landing spot from the very first frame
            local fx, fz = forward(st.startYaw, 1)
            local bx, bz = st.land.x + fx * 650 - fz * 250, st.land.z + fz * 650 + fx * 250
            local by = find_floor_height(bx, st.land.y + 300, bz)
            if by < -10000 or math.abs(by - st.land.y) > 300 then
                bx, by, bz = st.land.x - fz * 400, st.land.y, st.land.z + fx * 400
            end
            st.ownBuddy = spawn_non_sync_object(id_bhvStoryActor, E_MODEL_BOBOMB_BUDDY, bx, by, bz, function(o)
                o.oAnimations = gObjectAnimations.bobomb_seg8_anims_0802396C
                obj_init_animation(o, 0)
            end)
            if st.ownBuddy ~= nil then place(st.ownBuddy, v(bx, by, bz), (yaw_to(bx, bz, st.land.x, st.land.z) + 0xC000) % 0x10000 - 0x8000) end   -- looking aside
        end
        -- unseen, up where he will appear (on the 1st frame still on the ground,
        -- where the game sets its camera up, so the glide starts low)
        local at = cam.waiting and st.land or st.sky
        p.x, p.y, p.z = at.x, at.y, at.z
        cam_goal(st.skyShot, st.sky, 0.04)              -- slow tilt up to the sky
        if s == ST.CAMERA_LOOKS_AT_SKY then
            if t >= 50 then set_state(ST.SKY_SPARKLE) end
        else
            -- the glow grows first; only then does Mario come out of it
            if t % 2 == 0 then sparkle(st.sky, 60 + t * 3, 3 + t / 12) end
            if t >= 50 then set_state(ST.PLAYER_DESCENDS) end
        end
        anim = CHAR_ANIM_GENERAL_FALL

    elseif s == ST.PLAYER_DESCENDS then
        -- eased: quick out of the light, slowing down to a soft landing
        local f = 1 - (1 - math.min(1, t / 90)) ^ 2
        p.x, p.y, p.z = st.land.x, lerp(st.sky.y, st.land.y, f), st.land.z
        if t < 20 and t % 2 == 0 then sparkle(st.sky, 260, 7) end
        if t % 4 == 0 then sparkle(v(p.x, p.y + 80, p.z), 120, 2) end
        anim = CHAR_ANIM_GENERAL_FALL
        cam_goal(st.skyShot, v(p.x, p.y + 80, p.z), 0.12)   -- the camera follows him down
        if t >= 90 then set_state(ST.PLAYER_LANDS) end

    elseif s == ST.PLAYER_LANDS then
        anim = (t < 15) and CHAR_ANIM_GENERAL_LAND or CHAR_ANIM_IDLE_HEAD_CENTER
        cam_goal(st.skyShot, v(p.x, p.y + 100, p.z), 0.08)
        if t >= 30 then
            st.buddy = find_buddy(p) or st.ownBuddy
            set_state(st.buddy and ST.BUDDY_NOTICES_PLAYER or ST.RESTORE_GAMEPLAY)
            return
        end

    elseif s >= ST.BUDDY_NOTICES_PLAYER and s <= ST.BUDDY_DIALOGUE then
        local b = st.budPos
        if not alive(st.buddy) then set_state(ST.RESTORE_GAMEPLAY) return end
        st.budYaw = approach_s16_symmetric(st.budYaw, yaw_to(b.x, b.z, p.x, p.z), 0x600)
        place(st.buddy, b, st.budYaw)   -- the scene's own Bob-omb has no code of its own to move it
        m.faceAngle.y = approach_s16_symmetric(m.faceAngle.y, yaw_to(p.x, p.z, b.x, b.z), 0x400)
        cam_two_shot(v(p.x, p.y, p.z), v(b.x, b.y, b.z), 650, 220, 0.06)

        if s == ST.BUDDY_NOTICES_PLAYER then
            -- turns to the newcomer, then a short pause
            if t >= 35 then set_state(ST.BUDDY_HOP_ONE) end

        elseif s == ST.BUDDY_HOP_ONE or s == ST.BUDDY_HOP_TWO then
            local f = math.min(1, t / BUDDY_HOP_TIME)
            b.y = st.budFloor + 4 * BUDDY_HOP_HEIGHT * f * (1 - f)
            if t == BUDDY_HOP_TIME then sfx_at(SOUND_OBJ_BOBOMB_WALK, st.buddy) end  -- lands
            -- each hop lands fully, with a beat before the next step
            if t >= BUDDY_HOP_TIME + BUDDY_HOP_PAUSE then
                set_state(s == ST.BUDDY_HOP_ONE and ST.BUDDY_HOP_TWO or ST.BUDDY_APPROACHES)
            end

        elseif s == ST.BUDDY_APPROACHES then
            local dx, dz = p.x - b.x, p.z - b.z
            local d = math.sqrt(dx * dx + dz * dz)
            local stop = d <= 220 or t >= 150
            if not stop then
                -- one small step on solid, level-enough ground; anything else ends the walk
                local nx, nz = b.x + dx / d * 6, b.z + dz / d * 6
                local ny = find_floor_height(nx, b.y + 100, nz)
                if ny > -10000 and math.abs(ny - b.y) < 60 then
                    b.x, b.y, b.z, st.budFloor = nx, ny, nz, ny
                else
                    stop = true
                end
                if t % 11 == 0 then sfx_at(SOUND_OBJ_BOBOMB_WALK, st.buddy) end
            end
            -- faces the player before speaking
            if stop and math.abs((st.budYaw - yaw_to(b.x, b.z, p.x, p.z) + 0x8000) % 0x10000 - 0x8000) < 0x200 then
                set_state(ST.BUDDY_DIALOGUE)
            end

        elseif s == ST.BUDDY_DIALOGUE then
            -- the box advances with A/B, like any talk; the scene ends once it is closed
            if t > 5 and get_dialog_id() == DIALOG_NONE then set_state(ST.RESTORE_GAMEPLAY) return end
        end

    elseif king.owns(s) then
        anim = king.tick(m, s, t)
        if st.state == ST.NONE then return end

    elseif race.owns(s) then
        anim = race.tick(m, s, t)
        if st.state == ST.NONE then return end
    end

    st.t = st.t + 1
    cam_update()
    if moveMario then
        if st.state ~= ST.PIPE_EXIT or st.sub ~= 1 then m.vel.x, m.vel.z = 0, 0 end
        vec3f_copy(m.marioObj.header.gfx.pos, m.pos)
        vec3s_set(m.marioObj.header.gfx.angle, 0, m.faceAngle.y, 0)
        if anim ~= nil then set_character_animation(m, anim) end
    end
end

-- Mario's action while a scene holds him: he does nothing on his own
local function act_pc_story(m)
    if m.playerIndex == 0 and st.state == ST.NONE then
        return set_mario_action(m, ACT_IDLE, 0)   -- never stuck in it
    end
    return false
end
hook_mario_action(ACT_PC_STORY, { every_frame = act_pc_story })

------------------------------------------------------------------------
-- Hooks
------------------------------------------------------------------------

-- the game's own Lakitu (who would wait on the bridge to give the same talk)
-- is replaced by cutscene 1
hook_behavior(id_bhvCameraLakitu, OBJ_LIST_DEFAULT, false, function(o)
    if o.oBehParams2ndByte == CAMERA_LAKITU_BP_INTRO then obj_mark_for_deletion(o) end
end, nil)

-- remember where we came from: cutscene 2 needs "castle grounds -> castle"
hook_event(HOOK_ON_LEVEL_INIT, function()
    local cur = gNetworkPlayers[0].currLevelNum
    local prev = session.lastLevel
    session.lastLevel = cur
    -- a warp or reload interrupts a running scene (the native intro wait survives
    -- a reload of the castle grounds, e.g. an intro skip)
    if st.state ~= ST.NONE and not (st.state == ST.WAITING_FOR_FIRST_SPAWN and cur == LEVEL_CASTLE_GROUNDS) then
        story_abort()
    end
    king.level_init()
    race.level_init()
    session.levelFrames = 0
    st.chompWatched = nil
    pending.bowser = (cur == LEVEL_CASTLE and prev == LEVEL_CASTLE_GROUNDS and not has_bob_star())
    -- cutscene 3: into Bob-omb Battlefield from any other level (the painting, a
    -- mod's door, a warp...); a reload of the same level (new act) doesn't count
    pending.bob = (is_bob_level(cur) and prev ~= cur and not has_bob_star())
    -- the credits fly through the levels (act 99): no story scene there
    if gNetworkPlayers[0].currActNum == 99 then pending.bowser, pending.bob = false, false end
end)

-- while cutscene 3 holds the pink Bob-omb Buddy, its own code (which walks it
-- back down with gravity and turns it) is overruled; this runs right after it
local function hold_buddy(o)
    if st.budPos == nil or st.buddy == nil or o ~= st.buddy then return end
    place(o, st.budPos, st.budYaw)
    o.oVelY, o.oForwardVel = 0, 0
end
hook_behavior(id_bhvBobombBuddy, OBJ_LIST_GENACTOR, false, nil, hold_buddy)
hook_behavior(id_bhvBobombBuddyOpensCannon, OBJ_LIST_GENACTOR, false, nil, hold_buddy)

-- cutscene 4: the game's own Chain Chomp release scene (it lunges about, breaks
-- the gate, jumps away) holds Mario in an NPC-dialog action; Mario waves goodbye
-- all through it (see chomp_wave)
local function watch_chomp(o)
    local s = o.oChainChompReleaseStatus
    if s >= CHAIN_CHOMP_RELEASED_LUNGE_AROUND and s <= CHAIN_CHOMP_RELEASED_JUMP_AWAY
        and gMarioStates[0].action == ACT_READING_NPC_DIALOG then
        st.chompWatched = o   -- released by us, with the game's scene running
    end
end

-- the NPC-dialog action only sets Mario's animation while he turns to the NPC
-- (actionState < 8); after that the wave is ours, until the game lets him go
local function chomp_wave(m)
    if st.chompWatched == nil then return end
    if m.action ~= ACT_READING_NPC_DIALOG then st.chompWatched = nil return end
    if m.actionState < 8 then return end
    set_character_animation(m, CHAR_ANIM_CREDITS_WAVING)
    -- and keeps facing it while it lunges about and jumps away (the game turned
    -- him to it only once; it already drew him this frame, so redraw the turn)
    local o = st.chompWatched
    if alive(o) then
        m.faceAngle.y = approach_s16_symmetric(m.faceAngle.y, yaw_to(m.pos.x, m.pos.z, o.oPosX, o.oPosZ), 0x800)
        m.marioObj.header.gfx.angle.y = m.faceAngle.y
    end
end
hook_behavior(id_bhvChainChomp, OBJ_LIST_GENACTOR, false, nil, watch_chomp)

-- the session's first start; the other scenes start in HOOK_MARIO_UPDATE
hook_event(HOOK_ON_SYNC_VALID, function()
    local cur = gNetworkPlayers[0].currLevelNum
    if not session.started then
        session.started = true
        session.lastLevel = session.lastLevel or cur
        if cur == LEVEL_CASTLE_GROUNDS then start_lakitu_scene(gMarioStates[0]) end   -- first start of the game/mod
    end
end)

local function start_pending(m)
    local cur = gNetworkPlayers[0].currLevelNum
    if pending.bowser and cur == LEVEL_CASTLE then
        pending.bowser = false
        start_bowser_scene(m)
    elseif pending.bob and is_bob_level(cur) then
        pending.bob = false
        start_bob_scene(m)
    end
end

-- the game shows Bowser's castle text by itself on a new save; while the scene is
-- pending or running, only the scene's own copy of it may open
hook_event(HOOK_ON_DIALOG, function(dialogId)
    if dialogId == gBehaviorValues.dialogs.CastleEnterDialog and (pending.bowser or st.state >= ST.DOOR_ENTRY)
        and st.state ~= ST.BOWSER_DIALOGUE then
        return false
    end
end)

------------------------------------------------------------------------
-- The game's ending, test trigger: /teste starts it exactly the way the Grand
-- Star does (mario_actions_cutscene.c, end of act_jumbo_star_cutscene:
-- level_trigger_warp(m, WARP_OP_CREDITS_START)): castle grounds, Mario
-- coming down from the sky with the Wing Cap. Nothing is saved: the ending
-- itself writes nothing, and no star or flag is given.
------------------------------------------------------------------------
local endingRequest = false

local function in_ending(m)
    return m.action == ACT_JUMBO_STAR_CUTSCENE or m.action == ACT_END_PEACH_CUTSCENE
        or m.action == ACT_CREDITS_CUTSCENE or gNetworkPlayers[0].currActNum == 99
end

-- the ending and credits run as act 99 and fly through the levels (Bob-omb
-- Battlefield first): never stop there at the act select. Outside them nil
-- leaves the choice to the game (this hook only counts a boolean answer).
hook_event(HOOK_USE_ACT_SELECT, function(levelNum)
    if gNetworkPlayers[0].currActNum == 99 then return false end
end)

hook_chat_command("teste", "- (teste) comeca o final do jogo, sem mexer no save", function()
    local m = gMarioStates[0]
    if in_ending(m) then
        djui_chat_message_create("O final do jogo ja esta rodando.")
    elseif endingRequest then
        djui_chat_message_create("O final ja vai comecar, espere.")
    else
        endingRequest = true
        djui_chat_message_create("Teste: comecando o final do jogo...")
    end
    return true
end)

-- the warp is asked from Mario's update (where the game itself asks it), once
-- he is in a plain state: not dead, not in a scene, text box or cutscene
local function start_requested_ending(m)
    if not endingRequest then return end
    if in_ending(m) then endingRequest = false return end
    if st.state ~= ST.NONE or m.health < 0x100 or is_game_paused() or get_dialog_id() ~= DIALOG_NONE
        or (m.action & ACT_GROUP_MASK) == ACT_GROUP_CUTSCENE then return end
    endingRequest = false
    level_trigger_warp(m, WARP_OP_CREDITS_START)
end

------------------------------------------------------------------------
-- The ending, part 2: Mario flies in to the castle with the Wing Cap. The
-- game drops him straight down from the sky (end_peach_cutscene_mario_falling,
-- mario_actions_cutscene.c: actionArg 0, wings on, A held). Here only that
-- phase's air step is replaced by a glide toward the castle, along the way the
-- game faces him, ending just above the spot it would land him on. The last
-- drop, the landing with its sound, and the wings running out after the
-- landing animation (capTimer = 60) stay the game's own, and so does its camera.
------------------------------------------------------------------------
local FLY_BACK, FLY_UP, FLY_END = 4000, 2750, 250   -- start: this far behind / above the hand-off point; hand-off height
local FLY_DROP_VEL = -20
local fly = nil   -- nil: not decided yet, false: the game's own fall, table: the glide

-- frames the game's fall takes for h units: the step moves, then apply_gravity
-- (mario_step.c) glides at -37.5 with the Wing Cap and A held. The glide lasts
-- as long, so the game's camera shots (timed in frames) still meet the landing.
local function fall_frames(h, v)
    local n = 0
    while h > 0 and n < 900 do
        h, n = h + v, n + 1
        if v < 0 then
            v = v - 2
            if v < -37.5 then v = math.min(v + 4, -37.5) end
        else
            v = v - 4
        end
    end
    return n
end

local function fly_point(f, k)
    local h, v = 1 - (1 - k) ^ 2, 1 - (1 - k) ^ 3   -- the height eases out faster: a dive that levels off
    return lerp(f.sx, f.ex, h), lerp(f.sy, f.ey, v), lerp(f.sz, f.ez, h)
end

local function fly_start(m)
    local yaw, fy = m.faceAngle.y, m.floorHeight
    local f = { yaw = yaw, t = 0, pitch = 0,
        ex = m.pos.x, ey = fy + FLY_END, ez = m.pos.z,
        sx = m.pos.x - sins(yaw) * FLY_BACK, sy = fy + FLY_END + FLY_UP, sz = m.pos.z - coss(yaw) * FLY_BACK }
    f.time = fall_frames(m.pos.y - fy, m.vel.y) - fall_frames(FLY_END, FLY_DROP_VEL)
    if f.time < 60 then return false end
    for i = 0, 8 do   -- over the level all the way (no floor under Mario kills him)
        if find_floor_height(lerp(f.sx, f.ex, i / 8), f.sy, lerp(f.sz, f.ez, i / 8)) < -10000 then return false end
    end
    return f
end

hook_event(HOOK_BEFORE_PHYS_STEP, function(m, stepType)
    if m.playerIndex ~= 0 or stepType ~= STEP_TYPE_AIR then return end
    if m.action ~= ACT_END_PEACH_CUTSCENE or m.actionArg ~= 0 then return end
    if fly == nil then fly = (m.pos.y - m.floorHeight > FLY_UP) and fly_start(m) end
    if not fly or fly.done then return end
    fly.t = fly.t + 1
    if fly.t > fly.time then
        fly.done = true
        m.vel.y = FLY_DROP_VEL   -- the game's own step from here: last drop and landing
        return
    end
    local ax, ay, az = fly_point(fly, (fly.t - 1) / fly.time)
    local x, y, z = fly_point(fly, fly.t / fly.time)
    fly.pitch = math.min(-atan2s(math.sqrt((x - ax) ^ 2 + (z - az) ^ 2), y - ay), 0x1C00)   -- nose down
    m.pos.x, m.pos.y, m.pos.z = x, y, z
    m.vel.x, m.vel.y, m.vel.z = x - ax, y - ay, z - az
    m.faceAngle.y = fly.yaw
    -- the game's step ends by moving the model to Mario (mario_step.c); skipped
    -- here, so do it, or the model stays up where the game put Mario
    local g = m.marioObj.header.gfx
    g.pos.x, g.pos.y, g.pos.z = x, y, z
    set_character_animation(m, CHAR_ANIM_WING_CAP_FLY)
    return AIR_STEP_NONE
end)

local function fly_update(m)
    if m.action ~= ACT_END_PEACH_CUTSCENE or m.actionArg ~= 0 then fly = nil return end
    if not fly then return end
    local a = m.marioObj.header.gfx.angle
    a.x, a.y, a.z = fly.done and 0 or fly.pitch, m.faceAngle.y, 0
end

------------------------------------------------------------------------
-- The ending, part 3: the star leaves Mario and flies to the stained-glass
-- window. The game spawns the big star (scale 3) already in front of the
-- window when the landing animation ends (end_peach_cutscene_mario_landing),
-- spins it there while Mario raises his hand (end_peach_cutscene_summon_jumbo_star,
-- actionArg 2, 255 frames), then flashes and puts Peach in its place. Here,
-- during that raised hand, the star grows out of his hand, flies up in an arc
-- to its spot, and there spins faster and faster in more and more sparkles
-- until the game's flash. Star, flash, Peach and camera (which rises toward
-- the window meanwhile) stay the game's; bhvStaticObject moves the model with
-- oPos every frame, and has no interaction, so it can't be collected.
------------------------------------------------------------------------
local STAR_SPOT = v(0, 2528, -1800)   -- where the game spawns it
local STAR_OUT, STAR_FLY, STAR_SCALE, STAR_FLASH = 30, 150, 3, 255
local starFx = nil   -- nil: not looked for yet, false: not found, table: moving it

local function find_end_star()
    local o = obj_get_first_with_behavior_id(id_bhvStaticObject)
    while o ~= nil do
        if math.abs(o.oPosX - STAR_SPOT.x) + math.abs(o.oPosY - STAR_SPOT.y) + math.abs(o.oPosZ - STAR_SPOT.z) < 5
            and o.header.gfx.scale.x > 2.5 then return o end
        o = obj_get_next_with_same_behavior_id(o)
    end
    return nil
end

local function star_update(m)
    if m.action ~= ACT_END_PEACH_CUTSCENE or m.actionArg ~= 2 then starFx = nil return end
    if starFx == nil then   -- the frame the game spawned it, before it is ever drawn
        local o = find_end_star()
        local fx, fz = forward(m.faceAngle.y, 40)
        starFx = o ~= nil and { o = o, hand = v(m.pos.x + fx, m.pos.y + 190, m.pos.z + fz), dest = v(o.oPosX, o.oPosY, o.oPosZ) }
    end
    if not starFx or not alive(starFx.o) then return end
    local s, o, t = starFx, starFx.o, m.actionTimer
    local x, y, z, scale
    if t <= STAR_OUT then                                    -- grows out of the raised hand
        local k = t / STAR_OUT
        x, y, z, scale = s.hand.x, s.hand.y + 40 * k, s.hand.z, 0.6 * k
    elseif t <= STAR_OUT + STAR_FLY then                     -- arc up to the window
        local k = (t - STAR_OUT) / STAR_FLY
        k = k * k * (3 - 2 * k)
        local a = v(s.hand.x, s.hand.y + 40, s.hand.z)
        local c = v(lerp(a.x, s.dest.x, 0.3), s.dest.y + 400, lerp(a.z, s.dest.z, 0.3))
        local u = 1 - k
        x = u * u * a.x + 2 * u * k * c.x + k * k * s.dest.x
        y = u * u * a.y + 2 * u * k * c.y + k * k * s.dest.y
        z = u * u * a.z + 2 * u * k * c.z + k * k * s.dest.z
        scale = lerp(0.6, STAR_SCALE, k)
        if t % 3 == 0 then sparkle(v(x, y, z), 60 + 120 * k, 1 + 2 * k) end
    else                                                     -- at the window: faster, brighter
        local k = math.min(1, (t - STAR_OUT - STAR_FLY) / (STAR_FLASH - STAR_OUT - STAR_FLY))
        x, y, z, scale = s.dest.x, s.dest.y, s.dest.z, STAR_SCALE
        o.oFaceAngleYaw = o.oFaceAngleYaw + math.floor(k * 0x1400)   -- on top of the game's 0x400
        if t % 2 == 0 then
            for _ = 1, 1 + math.floor(k * 3) do sparkle(s.dest, 300, 3 + 4 * k) end
        end
    end
    o.oPosX, o.oPosY, o.oPosZ = x, y, z
    obj_scale(o, scale)
end

hook_event(HOOK_MARIO_UPDATE, function(m)
    if m.playerIndex ~= 0 then return end
    start_requested_ending(m)
    fly_update(m)
    star_update(m)
    -- the scenes start on the level's 1st frame, the moment Mario is in, not at
    -- sync-valid (that comes 10 frames later); the camera follows from the 2nd
    -- frame (see cam_begin)
    session.levelFrames = session.levelFrames + 1
    if st.state == ST.NONE then start_pending(m) end
    king.update(m)
    race.update()
    if st.state ~= ST.NONE then tick(m) end
    chomp_wave(m)
end)

-- nothing may take the player out of a scene, except the dialog the scene itself uses
hook_event(HOOK_UPDATE, function()
    local s = st.state
    if s == ST.NONE or s == ST.WAITING_FOR_FIRST_SPAWN or s == ST.BOWSER_DIALOGUE
        or s == ST.DOOR_ENTRY then return end   -- the door animation is the game's
    local m = gMarioStates[0]
    if m.action ~= ACT_PC_STORY then set_mario_action(m, ACT_PC_STORY, 0) end
end)
