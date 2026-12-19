-- name: Better Life
-- description: Melhorias de qualidade de vida:\n\n- Introducao da Peach com botao para pular (Z)\n- Sem o Lakitu na porta do castelo\n- Canhao mais rapido (entrar e voar)\n- Continua na fase depois de pegar uma estrela\n- A fase muda para a proxima missao depois da estrela da missao, sem perder as moedas\n- Estrela das portas de estrela mais rapida\n- Pinguim da corrida sem trapaca\n- Nado 50% mais rapido, com curvas faceis\n- Entrar na agua nao faz perder a velocidade\n- Voo sem subir sozinho quando esta rapido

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
-- 1) Introducao da Peach, com um botao para pular
-- 2) Sem o Lakitu na porta do castelo
------------------------------------------------------------------------

-- A intro toca como no jogo original: so num arquivo de save novo.
gServerSettings.skipIntro = 0

local SKIP_INTRO_BUTTON = Z_TRIG

-- Pular = recarregar o jardim do castelo sem a intro (o mesmo caminho do jogo
-- quando a intro ja foi vista), depois de desfazer o que a intro deixou ligado.
local function skip_intro(m)
    if m.playerIndex ~= 0 or m.action ~= ACT_INTRO_CUTSCENE then return end
    if (m.controller.buttonPressed & SKIP_INTRO_BUTTON) == 0 then return end
    reset_dialog_render_state()           -- fecha a carta da Peach
    sound_banks_enable(SEQ_PLAYER_SFX, SOUND_BANKS_DISABLED_DURING_INTRO_CUTSCENE)
    if m.area ~= nil and m.area.camera ~= nil then
        reset_camera(m.area.camera)       -- encerra a cena da camera (e o evento da intro)
    end
    gServerSettings.skipIntro = 1         -- ao recarregar, o personagem ja comeca parado
    warp_to_start_level()
end

local function render_skip_intro_hint()
    local m = gMarioStates[0]
    if m == nil or m.action ~= ACT_INTRO_CUTSCENE then return end
    djui_hud_set_resolution(RESOLUTION_DJUI)
    djui_hud_set_font(FONT_NORMAL)
    local text = "Z: pular introdução"
    local scale = 1
    local x = djui_hud_get_screen_width() - djui_hud_measure_text(text) * scale - 24
    local y = djui_hud_get_screen_height() - 32 * scale - 24
    djui_hud_set_color(0, 0, 0, 160)
    djui_hud_print_text(text, x + 2, y + 2, scale)
    djui_hud_set_color(255, 255, 255, 230)
    djui_hud_print_text(text, x, y, scale)
end

-- Apaga o Lakitu da intro (o da porta do castelo) se ele nascer.
hook_behavior(id_bhvCameraLakitu, OBJ_LIST_DEFAULT, false, function(o)
    if o.oBehParams2ndByte == CAMERA_LAKITU_BP_INTRO then
        obj_mark_for_deletion(o)
    end
end, nil)

------------------------------------------------------------------------
-- 3) Pergunta "salvar?" so nas estrelas que nao tiravam da fase
------------------------------------------------------------------------

local function allow_interact(m, o, interactType)
    if interactType == INTERACT_STAR_OR_KEY and m.playerIndex == 0 then
        -- A estrela era "sem sair da fase" no jogo original (ex.: 100 moedas)?
        -- Pergunta "salvar?" apenas nesses casos, como no original.
        -- Nas outras estrelas o coop ja salva sozinho ao pegar.
        local noExit = (o.oInteractionSubtype & INT_SUBTYPE_NO_EXIT) ~= 0
        gBehaviorValues.ShowStarDialog = noExit and 1 or 0
    end
    return true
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
-- 8) A fase muda depois da estrela da missao (ex.: a torre do Whomp)
------------------------------------------------------------------------

-- No jogo original, pegar a estrela da missao te tira da fase e no menu voce
-- escolhe a proxima missao, que muda a fase (a torre do Whomp aparece, o
-- King Bob-omb some, o navio de Jolly Roger sobe...). Aqui a fase e recarregada
-- na missao seguinte e o personagem volta para onde estava, com as mesmas
-- moedas e sem as moedas vermelhas que ja pegou.
local actChange = nil   -- { level, act }: esperando o fim da danca da estrela
local actRestore = nil  -- posicao e moedas para devolver depois de recarregar
local redsTaken = { level = -1 }  -- moedas vermelhas que voce pegou nesta visita a fase: { area, x, y, z }

local function on_interact(m, o, interactType, interactValue)
    if m.playerIndex ~= 0 then return end
    -- (o jogo sempre manda interactValue = false para moedas, mesmo pegando)
    if interactType == INTERACT_COIN and obj_has_behavior_id(o, id_bhvRedCoin) ~= 0 then
        local np = gNetworkPlayers[0]
        if redsTaken.level ~= np.currLevelNum then redsTaken = { level = np.currLevelNum } end
        table.insert(redsTaken, { area = np.currAreaIndex, x = o.oPosX, y = o.oPosY, z = o.oPosZ })
        return
    end
    if interactType ~= INTERACT_STAR_OR_KEY or not interactValue then return end
    if gServerSettings.stayInLevelAfterStar == STAR_LEAVE_LEVEL then return end
    local np = gNetworkPlayers[0]
    if np.currCourseNum < COURSE_MIN or np.currCourseNum > COURSE_RR then return end
    local act = np.currActNum
    if act < 1 or act >= 6 then return end
    -- so a estrela da missao atual leva a proxima missao
    if ((o.oBehParams >> 24) & 0x1F) ~= act - 1 then return end
    actChange = { level = np.currLevelNum, act = act + 1 }
end

-- a fase recarregada traz de volta as moedas vermelhas: tira as que voce ja pegou
local function remove_taken_red_coins(area)
    local o = obj_get_first_with_behavior_id(id_bhvRedCoin)
    while o ~= nil do
        local nextCoin = obj_get_next_with_same_behavior_id(o)
        for _, r in ipairs(redsTaken) do
            if r.area == area and dist_between_object_and_point(o, r.x, r.y, r.z) < 50 then
                obj_mark_for_deletion(o)
                break
            end
        end
        o = nextCoin
    end
end

-- a estrela das moedas vermelhas conta as que ja foram pegas quando nasce;
-- ela nasceu antes de as moedas sumirem, entao a conta e refeita aqui
local function fix_red_coin_star(m)
    if m.area == nil or m.area.numRedCoins == 0 then return end
    local taken = m.area.numRedCoins - obj_count_objects_with_behavior_id(id_bhvRedCoin)
    for _, id in ipairs({ id_bhvHiddenRedCoinStar, id_bhvBowserCourseRedCoinStar }) do
        local star = obj_get_first_with_behavior_id(id)
        if star ~= nil then star.oHiddenStarTriggerCounter = taken end
    end
end

local function update_act_change(m)
    if m.playerIndex ~= 0 then return end

    -- depois de recarregar: 1o quadro devolve a posicao e as moedas,
    -- 2o acerta a estrela vermelha e reposiciona a camera
    if actRestore ~= nil and actRestore.arrived then
        if not actRestore.moved then
            m.pos.x, m.pos.y, m.pos.z = actRestore.x, actRestore.y, actRestore.z
            m.vel.x, m.vel.y, m.vel.z = 0, 0, 0
            m.forwardVel = 0
            m.faceAngle.y = actRestore.yaw
            set_mario_action(m, ACT_FREEFALL, 0)   -- cai no chao ou entra na agua sozinho
            -- o contador do HUD junto, para nao "contar" as moedas de novo (e dar vidas)
            m.numCoins = actRestore.coins
            hud_set_value(HUD_DISPLAY_COINS, actRestore.coins)
            remove_taken_red_coins(actRestore.area)
            actRestore.moved = true
        else
            fix_red_coin_star(m)
            if m.area ~= nil and m.area.camera ~= nil then reset_camera(m.area.camera) end
            actRestore = nil
        end
        return
    end

    if actChange == nil then return end
    local np = gNetworkPlayers[0]
    if np.currLevelNum ~= actChange.level then actChange = nil return end  -- saiu da fase
    if is_game_paused() then return end
    if (m.action & ACT_GROUP_MASK) == ACT_GROUP_CUTSCENE or m.action == ACT_FALL_AFTER_STAR_GRAB then return end

    -- so recarrega numa area com entrada propria (ex.: dentro do navio nao tem);
    -- senao espera o jogador voltar para a area principal
    actRestore = { level = np.currLevelNum, area = np.currAreaIndex,
                   x = m.pos.x, y = m.pos.y, z = m.pos.z, yaw = m.faceAngle.y, coins = m.numCoins }
    if warp_to_level(actChange.level, np.currAreaIndex, actChange.act) then
        actChange = nil
    else
        actRestore = nil
    end
end

local function on_warp()
    local np = gNetworkPlayers[0]
    if np.currLevelNum ~= redsTaken.level then redsTaken = { level = -1 } end   -- saiu da fase
    if actRestore == nil then return end
    if np.currLevelNum == actRestore.level and np.currAreaIndex == actRestore.area then
        actRestore.arrived = true
    else
        actRestore = nil
    end
end

------------------------------------------------------------------------
-- 9) Pinguim da corrida (Cool, Cool Mountain) sem trapaca
------------------------------------------------------------------------

-- No jogo, quando voce passa na frente dele, o pinguim acelera ate mais que o
-- dobro (de 70 para 150) para te alcancar, e de longe parece que ele teleporta.
-- Aqui ele fica sempre no ritmo normal do caminho (o mesmo de quando voce
-- esta atras dele). O loop do jogo roda antes deste, entao a trava vale ja
-- para o proximo quadro.
hook_behavior(id_bhvRacingPenguin, OBJ_LIST_GENACTOR, false, nil, function(o)
    if o.oAction ~= RACING_PENGUIN_ACT_RACE then return end
    local normalSpeed = ((o.oPathedPrevWaypointFlags & 0xFF) >= 35) and 60 or 70
    if o.oForwardVel > normalSpeed then o.oForwardVel = normalSpeed end
end)

------------------------------------------------------------------------
-- 8) Nado 50% mais rapido e com curvas faceis
-- 9) Entrar na agua sem perder a velocidade (correndo, caindo, voando...)
-- 10) Voo sem subir sozinho quando esta rapido
------------------------------------------------------------------------

local SWIM_SPEED = 1.5   -- o nado anda 1.5x mais por quadro
local SWIM_TURN = 6      -- giro extra imediato por ponto do analogico (o do jogo demora ~40 quadros para chegar no maximo)

local SWIMS = {
    [ACT_BREASTSTROKE] = true, [ACT_SWIMMING_END] = true, [ACT_FLUTTER_KICK] = true,
    [ACT_HOLD_BREASTSTROKE] = true, [ACT_HOLD_SWIMMING_END] = true, [ACT_HOLD_FLUTTER_KICK] = true,
}

local carry = 0          -- velocidade que veio de fora da agua; cai devagar enquanto nada
local flyPitch = nil     -- inclinacao do voo no comeco do quadro

local function on_set_action(m)
    if m.playerIndex ~= 0 then return end
    if m.action == ACT_WATER_PLUNGE then
        -- o jogo divide a velocidade por 4 e a queda por 2 ao cair na agua: desfaz
        m.forwardVel = m.forwardVel * 4
        m.vel.y = m.vel.y * 2
        carry = m.forwardVel
    elseif (m.action & ACT_GROUP_MASK) ~= ACT_GROUP_SUBMERGED then
        carry = 0
    end
end

local function before_mario_update(m)
    if m.playerIndex ~= 0 then return end
    flyPitch = (m.action == ACT_FLYING) and m.faceAngle.x or nil
end

local function swim_vel(m, speed, keepY)
    local p, y = m.faceAngle.x, m.faceAngle.y
    if not keepY then m.vel.y = m.vel.y - m.forwardVel * sins(p) + speed * sins(p) end
    m.vel.x = speed * coss(p) * sins(y)
    m.vel.z = speed * coss(p) * coss(y)
end

local function before_phys_step(m, stepType)
    if m.playerIndex ~= 0 then return end

    if stepType == STEP_TYPE_AIR then
        -- update_flying soma (velocidade - 32) * 6 na inclinacao: acima de 32 o nariz
        -- sobe sozinho. Refaz a inclinacao sem esse termo (abaixo de 32 fica como no jogo).
        if m.action ~= ACT_FLYING or flyPitch == nil or m.forwardVel <= 32 then return end
        local p = flyPitch + m.angleVel.x
        if p > 0x2AAA then p = 0x2AAA elseif p < -0x2AAA then p = -0x2AAA end
        m.faceAngle.x = p
        local fv, y = m.forwardVel, m.faceAngle.y
        m.vel.x = fv * coss(p) * sins(y)
        m.vel.y = fv * sins(p)
        m.vel.z = fv * coss(p) * coss(y)
        m.slideVelX, m.slideVelZ = m.vel.x, m.vel.z
        return
    end

    if stepType ~= STEP_TYPE_WATER or (m.flags & MARIO_METAL_CAP) ~= 0 then return end
    if m.action == ACT_WATER_PLUNGE then
        if carry > m.forwardVel then swim_vel(m, carry, true) end
    elseif SWIMS[m.action] then
        m.faceAngle.y = s16(m.faceAngle.y - m.controller.stickX * SWIM_TURN)
        swim_vel(m, math.max(m.forwardVel * SWIM_SPEED, carry), false)
        carry = math.max(0, carry - 0.2)
    else
        carry = math.max(0, carry - 1)
    end
end

------------------------------------------------------------------------
-- Hooks
------------------------------------------------------------------------

local function mario_update(m)
    skip_intro(m)
    speed_up_cannon_flight(m)
    speed_up_star_door(m)
    update_act_change(m)
end

hook_event(HOOK_ALLOW_INTERACT, allow_interact)
hook_event(HOOK_ON_INTERACT, on_interact)
hook_event(HOOK_ON_WARP, on_warp)
hook_event(HOOK_MARIO_UPDATE, mario_update)
hook_event(HOOK_UPDATE, speed_up_camera_cutscenes)
hook_event(HOOK_ON_HUD_RENDER, render_skip_intro_hint)
hook_event(HOOK_ON_SET_MARIO_ACTION, on_set_action)
hook_event(HOOK_BEFORE_MARIO_UPDATE, before_mario_update)
hook_event(HOOK_BEFORE_PHYS_STEP, before_phys_step)
