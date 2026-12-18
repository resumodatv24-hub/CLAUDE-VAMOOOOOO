-- name: Better Life
-- description: Melhorias de qualidade de vida:\n\n- Sem a introducao da Peach\n- Sem o Lakitu na porta do castelo\n- Sem caixas de texto (menos as que tem opcoes)\n- Canhao mais rapido (entrar e voar)\n- Continua na fase depois de pegar uma estrela\n- Estrela das portas de estrela mais rapida

------------------------------------------------------------------------
-- Configuracao
------------------------------------------------------------------------

-- Quantas vezes mais rapido a animacao do canhao (subir, girar, mirar)
local CANNON_ANIM_SPEED = 3
-- Quantos "ticks" de fisica por quadro enquanto o personagem voa do canhao.
-- A trajetoria e exatamente a mesma do jogo original, so que percorrida mais rapido.
local CANNON_FLIGHT_SPEED = 2
-- Quantas vezes mais rapida a animacao da estrela ao abrir uma porta de estrela
local STAR_DOOR_SPEED = 2
-- Quantas vezes mais rapida a camera que gira quando um NPC "fala" (o texto ja nao aparece)
local DIALOG_CAMERA_SPEED = 3

------------------------------------------------------------------------
-- Utilitarios
------------------------------------------------------------------------

local function s16(x)
    x = math.floor(x) & 0xFFFF
    if x >= 0x8000 then x = x - 0x10000 end
    return x
end

local function trunc(x)
    if x >= 0 then return math.floor(x) end
    return math.ceil(x)
end

------------------------------------------------------------------------
-- 1 e 2) Sem introducao da Peach e sem o Lakitu na porta do castelo
------------------------------------------------------------------------

-- "skipIntro" faz o jogo comecar direto no jardim do castelo e tambem
-- desliga o Lakitu da porta (ele so aparece quando a intro nao foi pulada).
gServerSettings.skipIntro = 1

-- Garantia extra: se a intro tentar comecar mesmo assim, troca por "parado".
-- (actionArg 0 = intro do jogo; o menu principal usa outro valor e fica intacto)
local function before_set_mario_action(m, incomingAction, actionArg)
    if incomingAction == ACT_INTRO_CUTSCENE and actionArg == 0 then
        return ACT_IDLE
    end
end

-- Garantia extra: apaga o Lakitu da intro (o da porta do castelo) se ele nascer.
hook_behavior(id_bhvCameraLakitu, OBJ_LIST_DEFAULT, false, function(o)
    if o.oBehParams2ndByte == CAMERA_LAKITU_BP_INTRO then
        obj_mark_for_deletion(o)
    end
end, nil)

------------------------------------------------------------------------
-- 3) Sem caixas de texto, menos as que tem opcoes
------------------------------------------------------------------------

local function dialog_has_choices(dialogId)
    local d = gBehaviorValues.dialogs
    return dialogId == d.KoopaQuickBobStartDialog     -- Koopa the Quick (corrida)
        or dialogId == d.KoopaQuickThiStartDialog     -- Koopa the Quick (revanche)
        or dialogId == d.RacingPenguinStartDialog     -- Pinguim da corrida
        or dialogId == d.RacingPenguinBigStartDialog  -- Pinguim da corrida (revanche)
        or dialogId == d.CapswitchBaseDialog          -- Interruptores de bone (salvar?)
        or dialogId == d.CapswitchBaseDialog + 1
        or dialogId == d.CapswitchBaseDialog + 2
        or dialogId == d.CapswitchWingDialog
        or dialogId == d.CapswitchMetalDialog
        or dialogId == d.CapswitchVanishDialog
        or dialogId == d.UkikiHeldDialog              -- Macaco da gaiola (soltar?)
        or dialogId == d.HundredCoinsDialog           -- Estrela de 100 moedas (salvar?)
        or dialogId == d.CollectedStarDialog          -- Estrela "sem sair" (salvar?)
end

local function on_dialog(dialogId)
    return dialog_has_choices(dialogId)
end

-- Placas: sem texto nao ha o que ler, entao o personagem nem para na frente delas.
-- Estrelas: guarda se a estrela era "sem sair" no jogo original.
local function allow_interact(m, o, interactType)
    if interactType == INTERACT_TEXT and (o.oInteractionSubtype & INT_SUBTYPE_SIGN) ~= 0 then
        return false
    end
    if interactType == INTERACT_STAR_OR_KEY and m.playerIndex == 0 then
        -- A estrela era "sem sair da fase" no jogo original (ex.: 100 moedas)?
        -- Pergunta "salvar?" apenas nesses casos, como no original.
        -- Nas outras estrelas o coop ja salva sozinho ao pegar.
        local noExit = (o.oInteractionSubtype & INT_SUBTYPE_NO_EXIT) ~= 0
        gBehaviorValues.ShowStarDialog = noExit and 1 or 0
    end
    return true
end

-- Acoes que so existem para mostrar um texto (porta de estrela aberta,
-- "voce tem X estrelas", etc.) sao puladas na hora.
local function skip_automatic_dialog(m)
    if m.playerIndex ~= 0 or m.action ~= ACT_READING_AUTOMATIC_DIALOG then return end

    local arg = m.actionArg
    local dialogId = (arg >> 16) & 0xFFFF
    if dialogId == 0 then dialogId = arg & 0xFFFF end
    if dialog_has_choices(dialogId) then return end

    disable_time_stop()
    if m.prevAction == ACT_STAR_DANCE_WATER then
        set_mario_action(m, ACT_WATER_IDLE, 0)
    elseif m.prevAction == ACT_UNLOCKING_STAR_DOOR then
        -- igual ao jogo: depois de abrir a porta o personagem anda para ela
        set_mario_action(m, ACT_WALKING, 0)
    else
        set_mario_action(m, ACT_IDLE, 0)
    end
end

------------------------------------------------------------------------
-- 4) Animacao do canhao mais rapida
------------------------------------------------------------------------

-- Copia fiel das acoes 4, 6 e 5 do canhao (subir, girar, inclinar) em Lua,
-- para rodar alguns passos extras por quadro.
local function cannon_wiggle(t)
    return ((t // 2) % 2) - 0.5
end

-- Devolve true se o indice do jogador no canhao e valido.
local function cannon_set_player_yaw(o, includeIndexZero)
    local idx = o.oCannonPlayerIndex
    local minIdx = includeIndexZero and 0 or 1
    if idx < minIdx or idx >= MAX_PLAYERS then return false end
    local cm = gMarioStates[idx]
    if cm.marioObj ~= nil then
        cm.marioObj.oMarioCannonObjectYaw = o.oMoveAngleYaw
        cm.marioObj.oMarioCannonInputYaw = 0
    end
    return true
end

local function cannon_act_step(o)
    local a, t = o.oAction, o.oTimer
    if a == 4 then
        if t == 0 then cur_obj_play_sound_2(SOUND_OBJ_CANNON1) end
        local w = cannon_wiggle(t)
        o.oPosY = o.oPosY + 5.0
        o.oPosX = o.oPosX + w * 2
        o.oPosZ = o.oPosZ + w * 2
        if t > 67 then
            o.oPosX = o.oPosX + w * 4
            o.oPosZ = o.oPosZ + w * 4
            o.oAction = 6
        end
        cannon_set_player_yaw(o, false)
    elseif a == 6 then
        if t == 0 then cur_obj_play_sound_2(SOUND_OBJ_CANNON2) end
        if t < 4 then
            local w = cannon_wiggle(t)
            o.oPosX = o.oPosX + w * 4
            o.oPosZ = o.oPosZ + w * 4
        elseif t < 6 then
            -- espera
        elseif t < 22 then
            o.oMoveAngleYaw = trunc(sins(s16(o.oCannonUnkF4)) * 0x4000) + s16(o.oBehParams2ndByte << 8)
            o.oCannonUnkF4 = o.oCannonUnkF4 + 0x400
        elseif t < 26 then
            -- espera
        elseif cannon_set_player_yaw(o, true) then
            gMarioStates[o.oCannonPlayerIndex].faceAngle.x = 8192
            o.oCannonUnkF4 = 0
            o.oAction = 5
        end
    elseif a == 5 then
        if t == 0 then cur_obj_play_sound_2(SOUND_OBJ_CANNON3) end
        if t < 4 then
            -- espera
        elseif t < 20 then
            o.oCannonUnkF4 = o.oCannonUnkF4 + 0x400
            o.oMoveAnglePitch = trunc(sins(s16(o.oCannonUnkF4)) * 0x2000)
        elseif t < 25 then
            -- espera
        else
            o.oAction = 1
        end
    end
end

local function is_cannon_animating(o)
    return o.oAction == 4 or o.oAction == 5 or o.oAction == 6
end

hook_behavior(id_bhvCannon, OBJ_LIST_LEVEL, false, nil, function(o)
    for _ = 2, CANNON_ANIM_SPEED do
        if not is_cannon_animating(o) then break end
        -- imita o fim de quadro do motor (timer sobe, zera ao trocar de acao)
        if o.oTimer < 0x3FFFFFFF then o.oTimer = o.oTimer + 1 end
        if o.oAction ~= o.oPrevAction then
            o.oTimer = 0
            o.oSubAction = 0
            o.oPrevAction = o.oAction
        end
        cannon_act_step(o)
    end
end)

-- A camera que gira em volta do canhao tambem fica mais rapida.
local function speed_up_camera_cutscenes()
    if is_game_paused() then return end
    local m = gMarioStates[0]
    if m == nil or m.area == nil or m.area.camera == nil then return end
    local c = m.area.camera

    local extra = 0
    if c.cutscene == CUTSCENE_ENTER_CANNON then
        extra = CANNON_ANIM_SPEED - 1
    elseif c.cutscene == CUTSCENE_DIALOG then
        extra = DIALOG_CAMERA_SPEED - 1
    end

    local cutscene = c.cutscene
    for _ = 1, extra do
        if c.cutscene ~= cutscene then break end
        play_cutscene(c)
    end
end

------------------------------------------------------------------------
-- 5) Voo do canhao mais rapido, com o mesmo destino
------------------------------------------------------------------------

local MARIO_RADIUS = 37
local OBJ_LISTS_NEAR_FLIGHT = {
    OBJ_LIST_LEVEL, OBJ_LIST_GENACTOR, OBJ_LIST_PUSHABLE,
    OBJ_LIST_DESTRUCTIVE, OBJ_LIST_SURFACE, OBJ_LIST_POLELIKE,
}

-- So acelera em "ar livre": se houver parede/chao/teto ou algum objeto
-- tocavel perto do caminho, o quadro roda em velocidade normal. Assim
-- colisoes, moedas e paredes quebraveis funcionam como no jogo original.
local function flight_path_is_clear(m, ticks)
    local dx = m.vel.x * ticks
    local dy = m.vel.y * ticks
    local dz = m.vel.z * ticks
    local len = math.sqrt(dx * dx + dy * dy + dz * dz)
    if len < 1 then return false end

    -- raio um pouco maior que o caminho, a partir dos pes, meio e cabeca
    local scale = (len + 150) / len
    local rx, ry, rz = dx * scale, dy * scale, dz * scale
    for _, h in ipairs({ 10, 80, 150 }) do
        local info = collision_find_surface_on_ray(m.pos.x, m.pos.y + h, m.pos.z, rx, ry, rz)
        if info ~= nil and info.surface ~= nil then return false end
    end

    -- algum objeto tocavel perto do caminho?
    local mx, my, mz = m.pos.x + dx * 0.5, m.pos.y + dy * 0.5, m.pos.z + dz * 0.5
    for _, list in ipairs(OBJ_LISTS_NEAR_FLIGHT) do
        local o = obj_get_first(list)
        while o ~= nil do
            -- (paredes e plataformas de objetos ja sao vistas pelo raio acima)
            if o.oIntangibleTimer == 0 and o.hitboxRadius > 0 then
                local ox, oy, oz = o.oPosX - mx, o.oPosY - my, o.oPosZ - mz
                local reach = len * 0.5 + o.hitboxRadius + MARIO_RADIUS + 200
                if ox * ox + oz * oz < reach * reach and math.abs(oy) < reach + o.hitboxHeight then
                    return false
                end
            end
            o = obj_get_next(o)
        end
    end
    return true
end

local function speed_up_cannon_flight(m)
    if m.playerIndex ~= 0 or m.action ~= ACT_SHOT_FROM_CANNON then return end
    for _ = 2, CANNON_FLIGHT_SPEED do
        -- checa o caminho dos proximos 2 ticks (o extra + o proximo quadro)
        if not flight_path_is_clear(m, 2) then break end
        -- roda mais um tick da fisica original do voo
        mario_execute_airborne_action(m)
        if m.action ~= ACT_SHOT_FROM_CANNON then break end
    end
end

------------------------------------------------------------------------
-- 6) Continua na fase depois de pegar uma estrela
------------------------------------------------------------------------

-- Usa a opcao do proprio coop. Se o host escolheu "Non-Stop", respeita.
if gServerSettings.stayInLevelAfterStar == STAR_LEAVE_LEVEL then
    gServerSettings.stayInLevelAfterStar = STAR_STAY_IN_LEVEL
end

------------------------------------------------------------------------
-- 7) Estrela da porta de estrela mais rapida
------------------------------------------------------------------------

local UNLOCK_STAR_RISING = 0
local UNLOCK_STAR_WAITING = 1
local UNLOCK_STAR_PARTICLES = 2

local function door_star_particle(o, angleOffset)
    local t = o.oUnlockDoorStarTimer
    local ang = s16(t * 0x2800 + angleOffset)
    spawn_non_sync_object(id_bhvSparkleSpawn, E_MODEL_NONE,
        o.oPosX + 100 * sins(ang),
        o.oPosY - t * 10,
        o.oPosZ + 100 * coss(ang), nil)
end

-- Copia fiel de um quadro da estrela que gira e entra na porta.
local function door_star_step(o)
    local state = o.oUnlockDoorStarState
    if state > UNLOCK_STAR_PARTICLES then return end
    local prevYaw = s16(o.oMoveAngleYaw)

    if o.oUnlockDoorStarYawVel < 0x2400 then
        o.oUnlockDoorStarYawVel = o.oUnlockDoorStarYawVel + 0x60
    end

    if state == UNLOCK_STAR_RISING then
        o.oPosY = o.oPosY + 3.4
        o.oMoveAngleYaw = o.oMoveAngleYaw + o.oUnlockDoorStarYawVel
        obj_scale(o, o.oUnlockDoorStarTimer / 50.0 + 0.5)
        o.oUnlockDoorStarTimer = o.oUnlockDoorStarTimer + 1
        if o.oUnlockDoorStarTimer == 30 then
            o.oUnlockDoorStarTimer = 0
            o.oUnlockDoorStarState = UNLOCK_STAR_WAITING
        end
    elseif state == UNLOCK_STAR_WAITING then
        o.oMoveAngleYaw = o.oMoveAngleYaw + o.oUnlockDoorStarYawVel
        o.oUnlockDoorStarTimer = o.oUnlockDoorStarTimer + 1
        if o.oUnlockDoorStarTimer == 30 then
            play_sound(SOUND_MENU_STAR_SOUND, o.header.gfx.cameraToObject)
            o.header.gfx.node.flags = o.header.gfx.node.flags | GRAPH_RENDER_INVISIBLE
            o.oUnlockDoorStarTimer = 0
            o.oUnlockDoorStarState = UNLOCK_STAR_PARTICLES
        end
    elseif state == UNLOCK_STAR_PARTICLES then
        door_star_particle(o, 0)
        door_star_particle(o, 0x8000)
        local old = o.oUnlockDoorStarTimer
        o.oUnlockDoorStarTimer = old + 1
        if old == 20 then
            o.oUnlockDoorStarTimer = 0
            o.oUnlockDoorStarState = UNLOCK_STAR_PARTICLES + 1
        end
    end

    if prevYaw > s16(o.oMoveAngleYaw) then
        play_sound(SOUND_GENERAL_SHORT_STAR, o.header.gfx.cameraToObject)
    end
end

hook_behavior(id_bhvUnlockDoorStar, OBJ_LIST_LEVEL, false, nil, function(o)
    for _ = 2, STAR_DOOR_SPEED do
        door_star_step(o)
    end
end)

-- O personagem tambem invoca e devolve a estrela mais rapido.
local STAR_DOOR_WAIT = 70
local function speed_up_star_door(m)
    if m.action ~= ACT_UNLOCKING_STAR_DOOR then return end
    local accel = STAR_DOOR_SPEED * 0x10000
    if m.actionState <= 1 then
        set_character_anim_with_accel(m, CHAR_ANIM_SUMMON_STAR, accel)
    elseif m.actionState == 2 then
        if m.actionTimer < STAR_DOOR_WAIT then
            m.actionTimer = math.min(STAR_DOOR_WAIT, m.actionTimer + STAR_DOOR_SPEED - 1)
        end
    elseif m.actionState == 3 then
        set_character_anim_with_accel(m, CHAR_ANIM_RETURN_STAR_APPROACH_DOOR, accel)
    end
end

------------------------------------------------------------------------
-- Hooks
------------------------------------------------------------------------

local function mario_update(m)
    skip_automatic_dialog(m)
    speed_up_cannon_flight(m)
    speed_up_star_door(m)
end

hook_event(HOOK_ON_DIALOG, on_dialog)
hook_event(HOOK_ALLOW_INTERACT, allow_interact)
hook_event(HOOK_BEFORE_SET_MARIO_ACTION, before_set_mario_action)
hook_event(HOOK_MARIO_UPDATE, mario_update)
hook_event(HOOK_UPDATE, speed_up_camera_cutscenes)
