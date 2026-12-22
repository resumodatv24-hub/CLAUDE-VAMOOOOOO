-- name: AI Hunter (Solo)
-- description: Um cacador controlado pela "IA" persegue voce, sem precisar de outra pessoa no servidor!\n\nO cacador usa um slot de jogador vazio e a fisica normal do personagem.\nComandos: /hunter on | /hunter off\n\nBaseado no mod AI hunter de \\#0000ff\\Blocky\\#ffffff\\.

------------------------------------------------------------------------
-- Configuracao
------------------------------------------------------------------------

-- Slot de jogador usado pelo cacador (o ultimo, que quase nunca e usado)
local BOT = MAX_PLAYERS - 1
-- Quadros que o cacador demora para "chegar" depois que voce troca de fase/area
local ARRIVAL_DELAY = 90
-- Quadros sem poder atacar depois que ele chega (tempo para voce fugir)
local ARRIVAL_GRACE = 60

------------------------------------------------------------------------
-- Tabelas do mod original
------------------------------------------------------------------------

local skip_actions = {
    [ACT_WATER_PUNCH] = true,
    [ACT_JUMP_KICK] = true,
    [ACT_GROUND_POUND] = true,
    [ACT_BACKWARD_AIR_KB] = true,
    [ACT_FORWARD_AIR_KB] = true,
    [ACT_BACKWARD_GROUND_KB] = true,
    [ACT_SWIMMING_END - 1] = true,
    [ACT_DISAPPEARED] = true,
    [ACT_END_PEACH_CUTSCENE] = true,
    [ACT_WALL_KICK_AIR] = true,
    [ACT_JUMP] = true,
    [ACT_DOUBLE_JUMP] = true,
    [ACT_TRIPLE_JUMP] = true,
    [ACT_JUMP_LAND] = true,
    [ACT_DOUBLE_JUMP_LAND] = true,
    [ACT_TRIPLE_JUMP_LAND] = true,
    [ACT_PULLING_DOOR] = true,
    [ACT_PUSHING_DOOR] = true,
    [ACT_LAVA_BOOST] = true,
    [ACT_BUTT_SLIDE] = true,
    [ACT_FORWARD_GROUND_KB] = true
}

local unhittable_actions = {
    [ACT_HOLDING_BOWSER] = true,
    [ACT_RELEASING_BOWSER] = true,
    [ACT_PICKING_UP_BOWSER] = true,
    [ACT_READING_NPC_DIALOG] = true,
    [ACT_WAITING_FOR_DIALOG] = true,
    [ACT_PULLING_DOOR] = true,
    [ACT_PUSHING_DOOR] = true,
    [ACT_READING_AUTOMATIC_DIALOG] = true,
    [ACT_FIRST_PERSON] = true
}

-- Golpes do cacador e o dano de cada um (mesmos valores do PvP classico do coop)
local bot_attack_damage = {
    [ACT_GROUND_POUND] = 3,
    [ACT_GROUND_POUND_LAND] = 3,
    [ACT_JUMP_KICK] = 2,
    [ACT_WATER_PUNCH] = 2,
    [ACT_DIVE] = 1,
    [ACT_DIVE_SLIDE] = 1,
}

-- Golpes do jogador que empurram o cacador para longe
local player_attacks = {
    [ACT_PUNCHING] = true,
    [ACT_MOVE_PUNCHING] = true,
    [ACT_JUMP_KICK] = true,
    [ACT_DIVE] = true,
    [ACT_DIVE_SLIDE] = true,
    [ACT_SLIDE_KICK] = true,
    [ACT_SLIDE_KICK_SLIDE] = true,
    [ACT_GROUND_POUND] = true,
    [ACT_GROUND_POUND_LAND] = true,
    [ACT_WATER_PUNCH] = true,
}

------------------------------------------------------------------------
-- Estado do cacador
------------------------------------------------------------------------

local enabled = true
local arrivalTimer = ARRIVAL_DELAY
local lastLevel, lastArea, lastAct = -1, -1, -1
local painted = false

local function s16(x)
    x = math.floor(x) & 0xFFFF
    if x >= 0x8000 then x = x - 0x10000 end
    return x
end

local function truthy(v)
    return v == true or (type(v) == "number" and v ~= 0)
end

local function horizontal_dist(a, b)
    local dx, dz = a.pos.x - b.pos.x, a.pos.z - b.pos.z
    return math.sqrt(dx * dx + dz * dz)
end

-- Visual de cacador: preto e vermelho
local function paint_bot()
    local np = gNetworkPlayers[BOT]
    network_player_set_override_palette_color(np, CAP,    { r = 25,  g = 25,  b = 25 })
    network_player_set_override_palette_color(np, SHIRT,  { r = 25,  g = 25,  b = 25 })
    network_player_set_override_palette_color(np, PANTS,  { r = 170, g = 0,   b = 0 })
    network_player_set_override_palette_color(np, GLOVES, { r = 255, g = 255, b = 255 })
    network_player_set_override_palette_color(np, SHOES,  { r = 60,  g = 20,  b = 10 })
    network_player_set_override_palette_color(np, HAIR,   { r = 60,  g = 25,  b = 10 })
    network_player_set_override_palette_color(np, SKIN,   { r = 254, g = 193, b = 121 })
    network_player_set_override_palette_color(np, EMBLEM, { r = 170, g = 0,   b = 0 })
    painted = true
end

local function respawn(m, o, timer)
    m.pos.x, m.pos.y, m.pos.z = o.oPosX, o.oPosY + 300, o.oPosZ
    m.invincTimer = timer
end

------------------------------------------------------------------------
-- "Motor" do cacador: o slot dele esta vazio, entao o jogo nao o atualiza.
-- Aqui fazemos o mesmo que o jogo faria para um jogador de verdade.
------------------------------------------------------------------------

local function bot_begin_frame(m)
    local body = m.marioBodyState
    body.capState = MARIO_HAS_DEFAULT_CAP_OFF
    body.eyeState = MARIO_EYES_BLINK
    body.handState = MARIO_HAND_FISTS
    body.modelState = 0
    body.wingFlutter = 0

    m.flags = (m.flags & 0xFFFFFF) | MARIO_NORMAL_CAP | MARIO_CAP_ON_HEAD

    -- ninguem segura o controle do cacador (igual ao mod original)
    m.input = INPUT_ZERO_MOVEMENT
    m.intendedMag = 0
    m.intendedYaw = m.faceAngle.y

    -- paredes, chao, teto e agua
    resolve_and_return_wall_collisions(m.pos, 60, 50)
    resolve_and_return_wall_collisions(m.pos, 30, 24)

    local floor = collision_find_floor(m.pos.x, m.pos.y, m.pos.z)
    if floor == nil then return false end
    m.floor = floor
    m.floorHeight = find_floor_height(m.pos.x, m.pos.y, m.pos.z)
    local ceilHeight, ceil = vec3f_find_ceil(m.pos, m.floorHeight)
    m.ceilHeight = ceilHeight
    m.ceil = ceil
    m.waterLevel = math.floor(find_water_level(m.pos.x, m.pos.z))

    if m.pos.y > m.waterLevel - 40 and truthy(mario_floor_is_slippery(m)) then
        m.input = m.input | INPUT_ABOVE_SLIDE
    end
    if m.pos.y > m.floorHeight + 100 then
        m.input = m.input | INPUT_OFF_FLOOR
    end
    if m.pos.y < m.waterLevel - 10 then
        m.input = m.input | INPUT_IN_WATER
    end

    if m.wallKickTimer > 0 then m.wallKickTimer = m.wallKickTimer - 1 end
    if m.doubleJumpTimer > 0 then m.doubleJumpTimer = m.doubleJumpTimer - 1 end
    if m.invincTimer > 0 then m.invincTimer = m.invincTimer - 1 end
    return true
end

local function run_bot_action(m)
    for _ = 1, 8 do
        local group = m.action & ACT_GROUP_MASK
        local continueLoop
        if group == ACT_GROUP_STATIONARY then
            continueLoop = mario_execute_stationary_action(m)
        elseif group == ACT_GROUP_MOVING then
            continueLoop = mario_execute_moving_action(m)
        elseif group == ACT_GROUP_AIRBORNE then
            continueLoop = mario_execute_airborne_action(m)
        elseif group == ACT_GROUP_SUBMERGED then
            continueLoop = mario_execute_submerged_action(m)
        elseif group == ACT_GROUP_CUTSCENE then
            continueLoop = mario_execute_cutscene_action(m)
        elseif group == ACT_GROUP_AUTOMATIC then
            continueLoop = mario_execute_automatic_action(m)
        elseif group == ACT_GROUP_OBJECT then
            continueLoop = mario_execute_object_action(m)
        end
        if not truthy(continueLoop) then return end
    end
end

local function bot_end_frame(m)
    local body = m.marioBodyState
    body.action = m.action
    if (m.flags & MARIO_CAP_ON_HEAD) ~= 0 then
        body.capState = (m.flags & MARIO_WING_CAP) ~= 0 and MARIO_HAS_WING_CAP_ON or MARIO_HAS_DEFAULT_CAP_ON
    end
    m.marioObj.hitboxHeight = (m.action & ACT_FLAG_SHORT_HITBOX) ~= 0 and 100 or 160
    -- piscando enquanto invencivel
    if m.invincTimer >= 3 and (get_global_timer() & 1) ~= 0 then
        m.marioObj.header.gfx.node.flags = m.marioObj.header.gfx.node.flags | GRAPH_RENDER_INVISIBLE
    end
end

------------------------------------------------------------------------
-- A "IA" do mod original, agora controlando o slot do cacador
-- (m = cacador, t = voce)
------------------------------------------------------------------------

local function hunter_ai(m, t)
    local action = m.action
    local o = t.marioObj

    m.health = 0x880

    if m.floor.type == SURFACE_BURNING and m.pos.y == m.floorHeight then
        set_mario_action(m, ACT_LAVA_BOOST, 0)
    end

    if skip_actions[action] and m.wall == nil then
        return
    end

    local x = m.pos.x - o.oPosX
    local z = m.pos.z - o.oPosZ
    x = math.sqrt(x * x + z * z)
    local y1 = -o.oPosY
    local y2 = -m.pos.y
    local angle = -atan2s(x, y2 - y1)
    m.faceAngle.x = s16(angle * -1)
    m.faceAngle.y = obj_angle_to_object(m.marioObj, o)

    if action == ACT_HOLDING_POLE then
        force_idle_state(m)
        respawn(m, o, 30)
    end

    -- (o original mudava o tipo do chao das pinturas e de rampas; aqui isso
    -- quebraria as pinturas para voce, entao essas linhas foram removidas)

    local dist = dist_between_objects(m.marioObj, o)

    if m.wall ~= nil then
        if dist > 600 then
            set_mario_action(m, ACT_WALL_KICK_AIR, 0)
            m.forwardVel = 55
            m.vel.y = 40
        elseif dist > 350 and m.pos.y <= m.floorHeight then
            set_mario_action(m, ACT_JUMP, 0)
            m.forwardVel = 55
            m.vel.y = 45
        elseif action == ACT_BUTT_SLIDE then
            set_mario_action(m, ACT_JUMP, 0)
            apply_slope_accel(m)
            m.vel.y = 45
        end
    elseif action == ACT_JUMP_LAND then
        if m.forwardVel <= 45 then
            set_mario_action(m, ACT_DOUBLE_JUMP, 0)
            m.forwardVel = 45
            m.vel.y = 55
        end
    elseif action == ACT_DOUBLE_JUMP_LAND then
        if m.forwardVel <= 45 then
            set_mario_action(m, ACT_TRIPLE_JUMP, 0)
            m.forwardVel = 45
        end
    elseif action == ACT_TRIPLE_JUMP_LAND then
        if m.forwardVel <= 45 then
            set_mario_action(m, ACT_DIVE, 0)
            m.forwardVel = 45
        end
    elseif action == ACT_DIVE then
        m.forwardVel = 50
    elseif action == ACT_FORWARD_ROLLOUT then
        m.forwardVel = 45
    elseif m.forwardVel <= 10 and (m.flags & MARIO_WING_CAP) ~= 0 then
        m.forwardVel = 20
    elseif action == ACT_BUTT_SLIDE then
        apply_slope_accel(m)
        run_bot_action(m)
        run_bot_action(m)
    elseif action == ACT_LAVA_BOOST then
        m.forwardVel = 30
    elseif m.pos.y == m.floorHeight then
        if m.forwardVel <= 20 then
            set_mario_action(m, ACT_LONG_JUMP, 0)
            m.forwardVel = 50
            m.vel.y = 25
        elseif t.pos.y == t.floorHeight and m.floorHeight - t.floorHeight <= -400 and m.pos.y == m.floorHeight and m.forwardVel <= 20 then
            set_mario_action(m, ACT_JUMP, 0)
            m.forwardVel = 55
            m.vel.y = 45
        elseif action == ACT_LONG_JUMP_LAND then
            set_mario_action(m, ACT_HOLD_JUMP, 0)
            m.vel.y = 50
            m.forwardVel = 52
            set_mario_action(m, ACT_DIVE, 0)
        elseif action == ACT_DIVE_SLIDE then
            set_mario_action(m, ACT_FORWARD_ROLLOUT, 0)
        elseif m.forwardVel <= 50 and m.forwardVel >= 45 then
            set_mario_action(m, ACT_JUMP_KICK, 0)
            m.forwardVel = 50
            m.vel.y = 25
        elseif action == ACT_JUMP_LAND then
            set_mario_action(m, ACT_DIVE, 0)
        end
    end

    if t.action == ACT_PUSHING_DOOR or t.action == ACT_PULLING_DOOR then
        respawn(m, o, 120)
    end

    if t.pos.y == t.floorHeight and m.floorHeight - t.floorHeight <= -400 and m.pos.y == m.floorHeight then
        set_mario_action(m, ACT_JUMP, 0)
        m.forwardVel = 55
        m.vel.y = 45
    end

    dist = dist_between_objects(m.marioObj, o)
    if action == ACT_WATER_IDLE or action == ACT_SWIMMING_END then
        set_mario_action(m, ACT_SWIMMING_END - 1, 0)
        m.forwardVel = 15
    elseif dist >= 3000 or action == ACT_HOLDING_POLE then
        respawn(m, o, 120)
    end

    if dist <= 350 and (m.flags & MARIO_WING_CAP) == 0 and not unhittable_actions[t.action] then
        if (action & ACT_GROUP_MASK) == ACT_GROUP_SUBMERGED then
            set_mario_action(m, ACT_WATER_PUNCH, 0)
        elseif dist <= 250 and m.pos.y == m.floorHeight then
            set_mario_action(m, ACT_JUMP_KICK, 0)
        elseif dist <= 200 then
            set_mario_action(m, ACT_GROUND_POUND, 0)
        end
    end
end

------------------------------------------------------------------------
-- Golpes: como o cacador nao e um jogador conectado, o PvP do coop nao
-- ve ele. Entao os acertos sao checados aqui.
------------------------------------------------------------------------

local function bot_hits_player(m, t)
    local damage = bot_attack_damage[m.action]
    if damage == nil or m.invincTimer > 0 then return end
    if t.invincTimer > 0 or unhittable_actions[t.action] or t.action == ACT_BUBBLED then return end
    if (t.action & ACT_FLAG_INTANGIBLE) ~= 0 then return end

    local dy = m.pos.y - t.pos.y
    if horizontal_dist(m, t) > 120 or dy < -120 or dy > 200 then return end

    m.marioObj.oDamageOrCoinValue = damage
    take_damage_and_knock_back(t, m.marioObj)
end

local function player_hits_bot(m, t)
    if not player_attacks[t.action] or m.invincTimer > 0 then return end
    local dy = m.pos.y - t.pos.y
    if horizontal_dist(m, t) > 160 or dy < -160 or dy > 160 then return end

    m.faceAngle.y = s16(obj_angle_to_object(t.marioObj, m.marioObj) + 0x8000)
    if (m.action & ACT_GROUP_MASK) == ACT_GROUP_SUBMERGED then
        set_mario_action(m, ACT_BACKWARD_WATER_KB, 0)
    else
        set_mario_action(m, ACT_BACKWARD_AIR_KB, 0)
        m.vel.y = 30
    end
    m.forwardVel = -40
    m.invincTimer = 30
    play_character_sound(m, CHAR_SOUND_ATTACKED)
end

------------------------------------------------------------------------
-- Atualizacao
------------------------------------------------------------------------

local function bot_slot_free()
    local np = gNetworkPlayers[BOT]
    return np ~= nil and not np.connected
end

local function update_bot(m)
    local t = gMarioStates[0]
    if not enabled or not bot_slot_free() then return end
    if m.marioObj == nil or t.marioObj == nil or m.area == nil then return end
    if t.action == ACT_BUBBLED then return end

    -- trocou de fase/area/ato? o cacador "chega" um pouco depois
    local np = gNetworkPlayers[0]
    if np.currLevelNum ~= lastLevel or np.currAreaIndex ~= lastArea or np.currActNum ~= lastAct then
        lastLevel, lastArea, lastAct = np.currLevelNum, np.currAreaIndex, np.currActNum
        arrivalTimer = ARRIVAL_DELAY
    end
    if arrivalTimer > 0 then
        arrivalTimer = arrivalTimer - 1
        if arrivalTimer > 0 then return end
        -- aparece no mesmo ponto em que voce entrou
        local spawn = m.spawnInfo
        if spawn ~= nil then
            m.pos.x, m.pos.y, m.pos.z = spawn.startPos.x, spawn.startPos.y, spawn.startPos.z
        end
        m.vel.x, m.vel.y, m.vel.z = 0, 0, 0
        m.forwardVel = 0
        set_mario_action(m, ACT_FREEFALL, 0)
        m.invincTimer = ARRIVAL_GRACE
    end

    if not painted then paint_bot() end

    -- mostra o cacador (o jogo esconde slots vazios a cada quadro)
    local gfx = m.marioObj.header.gfx
    gfx.node.flags = (gfx.node.flags | GRAPH_RENDER_ACTIVE) & ~GRAPH_RENDER_INVISIBLE

    if is_game_paused() then return end

    if not bot_begin_frame(m) then
        -- caiu para fora do mapa
        respawn(m, t.marioObj, 120)
        set_mario_action(m, ACT_FREEFALL, 0)
        return
    end

    run_bot_action(m)
    hunter_ai(m, t)
    bot_hits_player(m, t)
    player_hits_bot(m, t)
    bot_end_frame(m)
end

local function mario_update(m)
    if m.playerIndex == BOT then update_bot(m) end
end

hook_event(HOOK_MARIO_UPDATE, mario_update)

hook_chat_command("hunter", "[on|off] - liga ou desliga o cacador", function(msg)
    msg = (msg or ""):lower()
    if msg == "on" then
        enabled = true
        arrivalTimer = ARRIVAL_DELAY
        djui_chat_message_create("Cacador ligado!")
    elseif msg == "off" then
        enabled = false
        djui_chat_message_create("Cacador desligado.")
    else
        return false
    end
    return true
end)
