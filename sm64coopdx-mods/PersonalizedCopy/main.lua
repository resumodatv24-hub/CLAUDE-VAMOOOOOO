-- name: Every Copy Is Personalized
-- description: \#ff4040\Every Copy of Mario 64 Is Personalized\n\n\#dcdcdc\The castle has only one room now. Its only door leads to a meadow that is not Bob-omb Battlefield.\nThere is exactly one star.\n\nDon't take it.

------------------------------------------------------------------------
-- Names used by the levels/*.c scripts. DynOS resolves them at load time
-- from this mod's variables, so they are re-declared here.
------------------------------------------------------------------------
E_MODEL_CASTLE_DOOR_0_STARS = E_MODEL_CASTLE_DOOR_0_STARS
E_MODEL_BLACK_BOBOMB        = E_MODEL_BLACK_BOBOMB
E_MODEL_BUBBLY_TREE         = E_MODEL_BUBBLY_TREE
E_MODEL_GOOMBA              = E_MODEL_GOOMBA
E_MODEL_YELLOW_COIN         = E_MODEL_YELLOW_COIN
id_bhvDoorWarp              = id_bhvDoorWarp
id_bhvStaticObject          = id_bhvStaticObject
id_bhvTree                  = id_bhvTree
id_bhvBobomb                = id_bhvBobomb
id_bhvGoomba                = id_bhvGoomba
id_bhvYellowCoin            = id_bhvYellowCoin

-- COURSE_NONE: no act select, no 100-coin star, no red-coin star
LEVEL_PC_MEADOW = level_register("level_pc_meadow_entry", COURSE_NONE, "BOB-OMB MEADOW", "meadow", 28000, 0x28, 0x28, 0x28)

------------------------------------------------------------------------
-- Level layout (must match tools/levelgen.py)
------------------------------------------------------------------------
local STAR     = { x = 1550, y = 1360, z = -1550 }
local FIRE     = { x = 1960, y = 1200, z = -1960 }
local SUMMIT_Y = 1200
local ENTITY_START = { x = 1300, z = -1300 }   -- summit edge, opposite the fire pit
local STAR_MARK = 6 << 24                       -- star index 6: never a real castle star

------------------------------------------------------------------------
-- Cinematic state machine
------------------------------------------------------------------------
local S = {
    IDLE = 0, STAR_COLLECTED = 1, WORLD_FROZEN = 2, ENTITY_APPEARS = 3, ENTITY_APPROACHES = 4,
    ENTITY_GRABS_PLAYER = 5, ENTITY_CARRIES_PLAYER = 6, ENTITY_THROWS_PLAYER = 7,
    FIRE_IMPACT = 8, CINEMATIC_END = 9,
}

ACT_PC_HELD = allocate_mario_action(ACT_GROUP_CUTSCENE | ACT_FLAG_STATIONARY | ACT_FLAG_INTANGIBLE | ACT_FLAG_INVULNERABLE)

local cine = { state = S.IDLE, t = 0, slot = nil, flames = {}, fade = 0 }
local ent  = { x = 0, y = 0, z = 0, yaw = 0, anim = MARIO_ANIM_A_POSE, accel = 0x10000, alpha = 255 }
local throwFrom, camPos, camFoc = nil, nil, nil

-- remote viewers: entities of other players' cinematics, keyed by global index
local remote = {}

local function lerp(a, b, f) return a + (b - a) * f end
local function dist2d(ax, az, bx, bz) return math.sqrt((ax - bx) ^ 2 + (az - bz) ^ 2) end
local function yaw_to(ax, az, bx, bz) return atan2s(bz - az, bx - ax) end

local function in_meadow()
    return gNetworkPlayers[0].currLevelNum == LEVEL_PC_MEADOW
end

local function sfx(bits, m)
    play_sound(bits, (m or gMarioStates[0]).marioObj.header.gfx.cameraToObject)
end

------------------------------------------------------------------------
-- The entity: an unused player slot drawn as a tall black figure.
-- Unconnected slots still have a Mario object; the game hides it every
-- frame and HOOK_MARIO_UPDATE runs after that, so we can show and pose it.
------------------------------------------------------------------------
local function slot_in_use(i)
    if cine.slot == i then return true end
    for _, r in pairs(remote) do if r.slot == i then return true end end
    return false
end

local function find_free_slot()
    for i = MAX_PLAYERS - 1, 1, -1 do
        local np = gNetworkPlayers[i]
        if np ~= nil and not np.connected and not slot_in_use(i) and gMarioStates[i].marioObj ~= nil then
            return i
        end
    end
    return nil   -- 16/16 players: no free slot, the entity cannot be drawn
end

local function paint_entity(i)
    local np = gNetworkPlayers[i]
    for _, part in ipairs({ CAP, SHIRT, PANTS, GLOVES, SHOES, HAIR, SKIN, EMBLEM }) do
        network_player_set_override_palette_color(np, part, { r = 6, g = 6, b = 8 })
    end
end

local function release_entity(i)
    if i == nil then return end
    local m = gMarioStates[i]
    if m.marioObj ~= nil then
        local gfx = m.marioObj.header.gfx
        m.marioObj.activeFlags = m.marioObj.activeFlags & ~ACTIVE_FLAG_INITIATED_TIME_STOP
        vec3f_set(gfx.scale, 1, 1, 1)
        gfx.node.flags = gfx.node.flags | GRAPH_RENDER_INVISIBLE
        m.marioBodyState.modelState = 0
    end
    network_player_reset_override_palette(gNetworkPlayers[i])
end

-- poses slot i as the entity described by e (called from HOOK_MARIO_UPDATE)
local function pose_entity(i, e)
    local m = gMarioStates[i]
    if m.marioObj == nil or gNetworkPlayers[i].connected then return end
    local o = m.marioObj
    local gfx = o.header.gfx
    o.activeFlags = o.activeFlags | ACTIVE_FLAG_INITIATED_TIME_STOP   -- keep animating during time stop
    gfx.node.flags = (gfx.node.flags | GRAPH_RENDER_ACTIVE) & ~GRAPH_RENDER_INVISIBLE
    m.pos.x, m.pos.y, m.pos.z = e.x, e.y, e.z
    vec3f_copy(gfx.pos, m.pos)
    vec3s_set(gfx.angle, 0, e.yaw, 0)
    m.faceAngle.y = e.yaw
    vec3f_set(gfx.scale, 1.15, 1.55, 1.15)
    set_mario_anim_with_accel(m, e.anim, e.accel)
    local b = m.marioBodyState
    b.capState = MARIO_HAS_DEFAULT_CAP_OFF
    b.eyeState = MARIO_EYES_OPEN
    b.handState = MARIO_HAND_OPEN
    b.modelState = (e.alpha < 255) and (0x100 | math.floor(e.alpha)) or 0
end

------------------------------------------------------------------------
-- Fire and star
------------------------------------------------------------------------
local function spawn_flames(list, r1, r2, flag)
    for k = 0, 7 do
        local a = k * 0x2000
        local r = (k % 2 == 0) and r1 or r2
        local f = spawn_non_sync_object(id_bhvFlame, E_MODEL_RED_FLAME,
            FIRE.x + sins(a) * r, FIRE.y + 10, FIRE.z + coss(a) * r, function(o)
                if flag then o.activeFlags = o.activeFlags | ACTIVE_FLAG_INITIATED_TIME_STOP end
            end)
        if f ~= nil then table.insert(list, f) end
    end
end

local function delete_all(list)
    for _, f in ipairs(list) do
        if f.activeFlags ~= ACTIVE_FLAG_DEACTIVATED then obj_mark_for_deletion(f) end
    end
end

local function scale_flames(s)
    for _, f in ipairs(cine.flames) do
        if f.activeFlags ~= ACTIVE_FLAG_DEACTIVATED then obj_scale(f, s) end
    end
end

local function our_star()
    local o = obj_get_first_with_behavior_id(id_bhvStar)
    while o ~= nil do
        if o.oBehParams == STAR_MARK then return o end
        o = obj_get_next_with_same_behavior_id(o)
    end
    return nil
end

local function spawn_star()
    if our_star() ~= nil then return end   -- never two stars
    spawn_non_sync_object(id_bhvStar, E_MODEL_STAR, STAR.x, STAR.y, STAR.z, function(o)
        o.oBehParams = STAR_MARK
    end)
end

------------------------------------------------------------------------
-- Camera: held during the freeze, then scripted (camera_freeze stops the
-- game camera; the renderer reads gLakituState.pos/focus every frame)
------------------------------------------------------------------------
local function set_shot(ax, ay, az, bx, by, bz, side, up)
    local mx, my, mz = (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2
    local dx, dz = bx - ax, bz - az
    local len = math.max(1, math.sqrt(dx * dx + dz * dz))
    camPos = { x = mx - dz / len * side, y = my + up, z = mz + dx / len * side }
    camFoc = { x = mx, y = my + 80, z = mz }
end

local function apply_camera()
    if camPos == nil then return end
    local l = gLakituState
    l.pos.x, l.pos.y, l.pos.z = camPos.x, camPos.y, camPos.z
    l.focus.x, l.focus.y, l.focus.z = camFoc.x, camFoc.y, camFoc.z
end

------------------------------------------------------------------------
-- Start / stop
------------------------------------------------------------------------
local function send_entity(final)
    network_send(final, {
        pc = 1, g = gNetworkPlayers[0].globalIndex, s = cine.state,
        x = ent.x, y = ent.y, z = ent.z, yaw = ent.yaw, anim = ent.anim, a = ent.alpha,
        fire = #cine.flames > 0, done = final,
    })
end

-- undo everything the cinematic changed; safe to call at any time
local function reset_cinematic(unlockMario)
    if cine.state == S.IDLE then return end
    local wasSent = cine.state >= S.ENTITY_APPEARS
    delete_all(cine.flames)
    cine.flames = {}
    release_entity(cine.slot)
    cine.slot = nil
    disable_time_stop()
    camera_unfreeze()
    hud_show()
    camPos, camFoc, throwFrom = nil, nil, nil
    cine.state, cine.t = S.IDLE, 0
    local m = gMarioStates[0]
    if unlockMario and m.action == ACT_PC_HELD then
        set_mario_action(m, ACT_FREEFALL, 0)
    end
    if wasSent then send_entity(true) end
end

local function set_state(s)
    cine.state, cine.t = s, 0
    local m = gMarioStates[0]

    if s == S.STAR_COLLECTED then
        hud_hide()
        sfx(SOUND_MENU_STAR_SOUND)
        local star = our_star()
        if star ~= nil then obj_mark_for_deletion(star) end
        m.vel.x, m.vel.y, m.vel.z, m.forwardVel = 0, 0, 0, 0
        set_mario_action(m, ACT_PC_HELD, 0)

    elseif s == S.WORLD_FROZEN then
        stop_background_music(get_current_background_music())
        stop_sounds_in_continuous_banks()
        enable_time_stop()
        camera_freeze()   -- hold the camera exactly where it is

    elseif s == S.ENTITY_APPEARS then
        cine.slot = find_free_slot()
        if cine.slot ~= nil then paint_entity(cine.slot) end
        ent.x, ent.z = ENTITY_START.x, ENTITY_START.z
        ent.y = find_floor_height(ent.x, SUMMIT_Y + 300, ent.z)
        ent.yaw = yaw_to(ent.x, ent.z, m.pos.x, m.pos.z)
        ent.anim, ent.accel, ent.alpha = MARIO_ANIM_A_POSE, 0x10000, 0
        set_shot(m.pos.x, m.pos.y, m.pos.z, ent.x, ent.y, ent.z, 900, 260)
        sfx(SOUND_GENERAL_BIG_POUND)

    elseif s == S.ENTITY_APPROACHES then
        ent.anim, ent.accel = MARIO_ANIM_WALKING, 0x6000

    elseif s == S.ENTITY_GRABS_PLAYER then
        ent.anim, ent.accel = MARIO_ANIM_GRAB_HEAVY_OBJECT, 0x10000
        play_character_sound(m, CHAR_SOUND_WHOA)

    elseif s == S.ENTITY_CARRIES_PLAYER then
        ent.anim, ent.accel = MARIO_ANIM_WALK_WITH_HEAVY_OBJ, 0x8000
        if #cine.flames == 0 then spawn_flames(cine.flames, 60, 25, true) end
        sfx(SOUND_AIR_BOWSER_SPIT_FIRE)
        set_shot(ent.x, ent.y, ent.z, FIRE.x, FIRE.y, FIRE.z, -1000, 450)

    elseif s == S.ENTITY_THROWS_PLAYER then
        ent.anim, ent.accel = MARIO_ANIM_HEAVY_THROW, 0x10000

    elseif s == S.FIRE_IMPACT then
        play_character_sound(m, CHAR_SOUND_ON_FIRE)
        sfx(SOUND_GENERAL_FLAME_OUT)
        scale_flames(9)

    elseif s == S.CINEMATIC_END then
        cine.fade = 255
        delete_all(cine.flames)
        cine.flames = {}
        release_entity(cine.slot)
        cine.slot = nil
        send_entity(true)
        disable_time_stop()
        camera_unfreeze()
        m.health = 0xFF
        level_trigger_warp(m, WARP_OP_DEATH)   -- a real death: lives, respawn or game over
    end
end

------------------------------------------------------------------------
-- One frame of the cinematic. Runs inside Mario's action, so it stops
-- while the game is paused and never blocks the game loop.
------------------------------------------------------------------------
local function tick(m)
    local s, t = cine.state, cine.t
    local mx, my, mz = m.pos.x, m.pos.y, m.pos.z
    local anim = MARIO_ANIM_FIRST_PERSON

    if s == S.STAR_COLLECTED then
        -- land on the summit, short star pose
        local floorY = find_floor_height(mx, my + 100, mz)
        m.vel.y = m.vel.y - 4
        my = math.max(floorY, my + m.vel.y)
        anim = MARIO_ANIM_STAR_DANCE
        if t >= 40 then set_state(S.WORLD_FROZEN) end

    elseif s == S.WORLD_FROZEN then
        anim = (t < 30) and MARIO_ANIM_IDLE_HEAD_LEFT or MARIO_ANIM_IDLE_HEAD_RIGHT
        if t >= 60 then set_state(S.ENTITY_APPEARS) end

    elseif s == S.ENTITY_APPEARS then
        ent.alpha = math.min(255, t * 5)
        m.faceAngle.y = yaw_to(mx, mz, ent.x, ent.z)
        anim = MARIO_ANIM_SHIVERING
        if t >= 60 then set_state(S.ENTITY_APPROACHES) end

    elseif s == S.ENTITY_APPROACHES then
        local d = dist2d(ent.x, ent.z, mx, mz)
        ent.yaw = yaw_to(ent.x, ent.z, mx, mz)
        local step = math.min(6, math.max(0, d - 100))
        ent.x = ent.x + sins(ent.yaw) * step
        ent.z = ent.z + coss(ent.yaw) * step
        ent.y = find_floor_height(ent.x, ent.y + 200, ent.z)
        if t % 18 == 0 then sfx(SOUND_GENERAL_SHORT_POUND1) end
        m.faceAngle.y = yaw_to(mx, mz, ent.x, ent.z)
        anim = MARIO_ANIM_SHIVERING
        if d <= 105 or t >= 150 then set_state(S.ENTITY_GRABS_PLAYER) end

    elseif s == S.ENTITY_GRABS_PLAYER then
        local f = math.min(1, t / 20)
        local hx = ent.x + sins(ent.yaw) * 60
        local hz = ent.z + coss(ent.yaw) * 60
        mx, mz = lerp(mx, hx, f), lerp(mz, hz, f)
        my = lerp(my, ent.y + 200, f)
        m.faceAngle.y = ent.yaw + 0x8000
        anim = MARIO_ANIM_BEING_GRABBED
        if t >= 30 then set_state(S.ENTITY_CARRIES_PLAYER) end

    elseif s == S.ENTITY_CARRIES_PLAYER then
        ent.yaw = yaw_to(ent.x, ent.z, FIRE.x, FIRE.z)
        local d = dist2d(ent.x, ent.z, FIRE.x, FIRE.z)
        local step = math.min(7, math.max(0, d - 300))
        ent.x = ent.x + sins(ent.yaw) * step
        ent.z = ent.z + coss(ent.yaw) * step
        ent.y = find_floor_height(ent.x, ent.y + 200, ent.z)
        if t % 15 == 0 then sfx(SOUND_GENERAL_SHORT_POUND1) end
        mx, my, mz = ent.x + sins(ent.yaw) * 30, ent.y + 230, ent.z + coss(ent.yaw) * 30
        m.faceAngle.y = ent.yaw
        anim = MARIO_ANIM_BEING_GRABBED
        scale_flames(4 + 0.5 * math.sin(t * 0.3))
        if step <= 0 or t >= 240 then set_state(S.ENTITY_THROWS_PLAYER) end

    elseif s == S.ENTITY_THROWS_PLAYER then
        scale_flames(4 + 0.5 * math.sin(t * 0.3))
        if t < 10 then
            mx, my, mz = ent.x + sins(ent.yaw) * 30, ent.y + 230, ent.z + coss(ent.yaw) * 30
            anim = MARIO_ANIM_BEING_GRABBED
        else
            if throwFrom == nil then
                throwFrom = { x = mx, y = my, z = mz }
                sfx(SOUND_ACTION_THROW)
                play_character_sound(m, CHAR_SOUND_WAAAOOOW)
            end
            local f = math.min(1, (t - 10) / 28)
            mx = lerp(throwFrom.x, FIRE.x, f)
            mz = lerp(throwFrom.z, FIRE.z, f)
            my = lerp(throwFrom.y, FIRE.y + 20, f) + 260 * 4 * f * (1 - f)
            anim = MARIO_ANIM_AIRBORNE_ON_STOMACH
            if f >= 1 then set_state(S.FIRE_IMPACT) end
        end
        m.faceAngle.y = ent.yaw

    elseif s == S.FIRE_IMPACT then
        mx, my, mz = FIRE.x, FIRE.y + 20, FIRE.z
        anim = MARIO_ANIM_FIRE_LAVA_BURN
        scale_flames(9 + math.sin(t * 0.4))
        cine.fade = math.min(255, t * 6)
        if t >= 50 then set_state(S.CINEMATIC_END) end

    elseif s == S.CINEMATIC_END then
        mx, my, mz = FIRE.x, FIRE.y + 20, FIRE.z
        anim = MARIO_ANIM_FIRE_LAVA_BURN
        -- the death warp normally takes 48 frames; never leave the player stuck
        if t >= 150 then
            reset_cinematic(true)
            cine.fade = 0
            return
        end
    end

    if cine.state ~= S.IDLE then
        cine.t = cine.t + 1
        m.pos.x, m.pos.y, m.pos.z = mx, my, mz
        m.vel.x, m.vel.z, m.forwardVel = 0, 0, 0
        vec3f_copy(m.marioObj.header.gfx.pos, m.pos)
        vec3s_set(m.marioObj.header.gfx.angle, 0, m.faceAngle.y, 0)
        set_mario_animation(m, anim)
        if cine.state >= S.ENTITY_APPEARS and cine.state < S.CINEMATIC_END then
            apply_camera()
            if cine.t % 3 == 0 then send_entity(false) end
        end
    end
end

local function act_pc_held(m)
    if m.playerIndex ~= 0 then
        set_mario_animation(m, MARIO_ANIM_BEING_GRABBED)   -- remote copy: position comes from the network
        return false
    end
    if cine.state == S.IDLE then
        return set_mario_action(m, ACT_FREEFALL, 0)
    end
    tick(m)
    return false
end

hook_mario_action(ACT_PC_HELD, { every_frame = act_pc_held })

------------------------------------------------------------------------
-- Hooks
------------------------------------------------------------------------

-- the only star: touching it starts the cinematic instead of the normal star dance
hook_event(HOOK_ALLOW_INTERACT, function(m, o, interactType)
    if interactType == INTERACT_STAR_OR_KEY and in_meadow() then
        if m.playerIndex == 0 and cine.state == S.IDLE and o.oBehParams == STAR_MARK then
            set_state(S.STAR_COLLECTED)
        end
        return false
    end
    if m.playerIndex == 0 and cine.state ~= S.IDLE then return false end
end)

-- the castle door (warp node 0x0A -> LEVEL_BOB) leads to the custom level;
-- any warp into a castle area that no longer exists lands in the room
hook_event(HOOK_BEFORE_WARP, function(destLevel, destArea, destWarpNode, arg)
    if destLevel == LEVEL_BOB and gNetworkPlayers[0].currLevelNum == LEVEL_CASTLE then
        -- a level_register() level is only reachable through DynOS (warp_to_level);
        -- an ordinary warp to its number finds no script and drops to the castle grounds.
        -- The DynOS warp replaces the pending BOB warp before it runs (dynos_warps.cpp, phase 1).
        warp_to_level(LEVEL_PC_MEADOW, 1, 0)   -- arrives at warp node 0x0A
        return
    end
    if destLevel == LEVEL_CASTLE and destArea ~= 1 then
        return { destLevel = LEVEL_CASTLE, destArea = 1, destWarpNode = 0x00 }
    end
end)

-- leaving, restarting or reloading anything ends an unfinished cinematic cleanly
hook_event(HOOK_ON_WARP, function()
    reset_cinematic(false)
    cine.fade = 0
end)

hook_event(HOOK_ON_SYNC_VALID, function()
    reset_cinematic(true)
    cine.fade = 0
    if in_meadow() then spawn_star() end
end)

hook_event(HOOK_UPDATE, function()
    if cine.state ~= S.IDLE then
        local m = gMarioStates[0]
        if not in_meadow() then
            reset_cinematic(true)
            cine.fade = 0
        elseif m.action ~= ACT_PC_HELD then
            set_mario_action(m, ACT_PC_HELD, 0)   -- nothing may take the player out of the cinematic
        end
        if cine.slot ~= nil and gNetworkPlayers[cine.slot].connected then
            cine.slot = find_free_slot()           -- someone joined into our slot: move the entity
            if cine.slot ~= nil then paint_entity(cine.slot) end
        end
    end
    for g, r in pairs(remote) do
        r.ttl = r.ttl - 1
        if r.ttl <= 0 then
            release_entity(r.slot)
            delete_all(r.flames)
            remote[g] = nil
        end
    end
end)

hook_event(HOOK_MARIO_UPDATE, function(m)
    local i = m.playerIndex
    if i == 0 then return end
    if cine.slot == i and cine.state >= S.ENTITY_APPEARS and cine.state < S.CINEMATIC_END then
        pose_entity(i, ent)
        return
    end
    for _, r in pairs(remote) do
        if r.slot == i then
            pose_entity(i, r.e)
            return
        end
    end
end)

-- other players see the entity of whoever collected their own copy of the star
hook_event(HOOK_ON_PACKET_RECEIVE, function(data)
    if data.pc ~= 1 or data.g == nil then return end
    local g = data.g
    local li = network_local_index_from_global(g)
    local np = (li ~= nil and li > 0) and gNetworkPlayers[li] or nil
    local sameArea = np ~= nil and np.currLevelNum == gNetworkPlayers[0].currLevelNum
        and np.currAreaIndex == gNetworkPlayers[0].currAreaIndex
    local r = remote[g]
    if data.done or not sameArea then
        if r ~= nil then r.ttl = 0 end
        return
    end
    if r == nil then
        local slot = find_free_slot()
        if slot == nil then return end
        paint_entity(slot)
        r = { slot = slot, e = {}, flames = {}, ttl = 30 }
        remote[g] = r
    end
    r.ttl = 30
    r.e.x, r.e.y, r.e.z, r.e.yaw = data.x, data.y, data.z, data.yaw
    r.e.anim, r.e.accel, r.e.alpha = data.anim, 0x10000, data.a
    if data.fire and #r.flames == 0 then spawn_flames(r.flames, 50, 50, false) end
end)

hook_event(HOOK_ON_PLAYER_DISCONNECTED, function(m)
    local g = gNetworkPlayers[m.playerIndex].globalIndex
    if remote[g] ~= nil then remote[g].ttl = 0 end
end)

-- letterbox during the cinematic and the final fade
hook_event(HOOK_ON_HUD_RENDER, function()
    if cine.state == S.IDLE and cine.fade == 0 then return end
    djui_hud_set_resolution(RESOLUTION_DJUI)
    local w, h = djui_hud_get_screen_width(), djui_hud_get_screen_height()
    djui_hud_set_color(0, 0, 0, 255)
    if cine.state >= S.WORLD_FROZEN then
        local bar = h * 0.11
        djui_hud_render_rect(0, 0, w, bar)
        djui_hud_render_rect(0, h - bar, w, bar)
    end
    if cine.fade > 0 then
        djui_hud_set_color(40, 0, 0, cine.fade)
        djui_hud_render_rect(0, 0, w, h)
    end
end)
