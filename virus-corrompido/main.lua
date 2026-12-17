-- name: \#ff2020\VIRUS\#ffffff\.exe
-- description: \#ff2020\VIRUS.EXE\#ffffff\ - um virus que corrompe o jogo aos poucos.\n\nQuanto mais tempo voces jogam (e mais estrelas pegam), pior fica: objetos saem do lugar, plataformas entortam, inimigos viram outras coisas, blocos e pedacos do castelo flutuam no ar, a agua sobe ou desce, as cores apodrecem, a musica desafina, os textos dos Toads e placas sao reescritos e a tela comeca a falhar.\n\n5 estagios: Incubacao, Infeccao, Mutacao, Podridao e Colapso.\nO progresso fica salvo no host.\n\nDigite \#ffff00\/virus\#ffffff\ no chat para ver os comandos.

--[[
    VIRUS.EXE  -  mod para sm64coopdx (testado contra a API da v1.5.1)

    Como funciona
    -------------
    * O host guarda uma "porcentagem de corrupcao" (0-100) em gGlobalSyncTable.
      Ela sobe com o tempo e com cada estrela coletada, e fica salva no mod storage.
    * Cada jogador aplica a corrupcao localmente usando um gerador aleatorio
      com semente compartilhada, entao todo mundo ve o MESMO mundo corrompido.
    * Cada objeto da fase tem um "limiar de infeccao". Quando a corrupcao passa
      do limiar, o objeto e infectado e recebe as mutacoes de cada estagio.
]]

-------------------------------------------------------------------------------
-- CONFIGURACAO
-------------------------------------------------------------------------------

local MINUTES_TO_FULL = 45    -- minutos de jogo (velocidade 1) para chegar em 100%
local STAR_BONUS      = 1.5   -- % extra a cada estrela coletada
local SCAN_INTERVAL   = 10    -- frames entre varreduras de objetos
local AREA_READY      = 45    -- frames depois de entrar numa area antes de mexer nela

-- limiar (em %) de cada estagio
local TIER_THRESHOLDS = { 5, 20, 40, 60, 85 }
local TIER_NAMES = { "INCUBACAO", "INFECCAO", "MUTACAO", "PODRIDAO", "COLAPSO" }

-------------------------------------------------------------------------------
-- CAMPOS CUSTOMIZADOS DOS OBJETOS
-------------------------------------------------------------------------------

define_custom_obj_fields({
    oVirusSeen  = 'u32', -- 0 = nunca visto, 1 = elegivel, 2 = ignorar
    oVirusKey   = 'u32', -- identidade deterministica do objeto
    oVirusTier  = 'u32', -- ultimo estagio aplicado
    oVirusFlags = 'u32', -- bits abaixo
    oVirusOX    = 'f32', -- posicao original
    oVirusOY    = 'f32',
    oVirusOZ    = 'f32',
})

local FLAG_PROTECTED = 1 -- nao pode ser movido (portas, warps, estrelas...)
local FLAG_GLITCH    = 2 -- treme na hora de renderizar
local FLAG_ANCHOR    = 4 -- serve de ancora para spawnar coisas

-------------------------------------------------------------------------------
-- UTILITARIOS
-------------------------------------------------------------------------------

local MASK = 0xFFFFFFFF
local gst = gGlobalSyncTable

local function clamp(v, a, b)
    if v < a then return a end
    if v > b then return b end
    return v
end

local function s16(v)
    v = math.floor(v) & 0xFFFF
    if v >= 0x8000 then v = v - 0x10000 end
    return v
end

-- hash FNV-1a misturado, 32 bits
local function hash32(...)
    local h = 0x811C9DC5
    local n = select('#', ...)
    for i = 1, n do
        local v = math.floor(select(i, ...) or 0) & MASK
        h = ((h ~ v) * 0x01000193) & MASK
        h = h ~ (h >> 15)
        h = (h * 0x2C1B3C6D) & MASK
        h = h ~ (h >> 12)
    end
    return h
end

-- gerador xorshift32 deterministico
local function rng(seed)
    local s = seed & MASK
    if s == 0 then s = 0x9E3779B9 end
    local r = {}
    function r.next()
        s = s ~ ((s << 13) & MASK)
        s = s ~ (s >> 17)
        s = s ~ ((s << 5) & MASK)
        return s / 4294967296.0
    end
    function r.range(a, b) return a + (b - a) * r.next() end
    function r.int(a, b) return a + math.floor(r.next() * (b - a + 1)) end
    function r.sign() if r.next() < 0.5 then return -1 end return 1 end
    function r.chance(p) return r.next() < p end
    function r.pick(t) return t[r.int(1, #t)] end
    return r
end

-- monta uma lista ignorando constantes que nao existam nesta versao do jogo
local function list_of(...)
    local t = {}
    for i = 1, select('#', ...) do
        local v = select(i, ...)
        if v ~= nil then t[#t + 1] = v end
    end
    return t
end

local function set_of(...)
    local t = {}
    for i = 1, select('#', ...) do
        local v = select(i, ...)
        if v ~= nil then t[v] = true end
    end
    return t
end

local function snd(sound)
    if sound ~= nil then play_sound(sound, gGlobalSoundSource) end
end

local function corruption()
    return gst.virusLevel or 0
end

local function tier_of(c)
    local t = 0
    for i = 1, #TIER_THRESHOLDS do
        if c >= TIER_THRESHOLDS[i] then t = i end
    end
    return t
end

local function virus_seed()
    return gst.virusSeed or 0
end

local function is_castle(level)
    return level == LEVEL_CASTLE or level == LEVEL_CASTLE_GROUNDS or level == LEVEL_CASTLE_COURTYARD
end

-------------------------------------------------------------------------------
-- LISTAS DE OBJETOS / MODELOS / SONS
-------------------------------------------------------------------------------

-- objetos que nunca sao movidos (senao o jogo pode ficar impossivel)
local PROTECTED_BHV = set_of(
    id_bhvMario, id_bhvDoor, id_bhvDoorWarp, id_bhvStarDoor, id_bhvWarp, id_bhvWarpPipe,
    id_bhvFadingWarp, id_bhvInstantActiveWarp, id_bhvAirborneWarp, id_bhvDeathWarp,
    id_bhvSpinAirborneWarp, id_bhvHardAirKnockBackWarp, id_bhvSwimmingWarp,
    id_bhvPaintingStarCollectWarp, id_bhvPaintingDeathWarp, id_bhvLaunchStarCollectWarp,
    id_bhvLaunchDeathWarp, id_bhvAirborneStarCollectWarp, id_bhvAirborneDeathWarp,
    id_bhvExitPodiumWarp, id_bhvStar, id_bhvStarSpawnCoordinates, id_bhvSpawnedStar,
    id_bhvSpawnedStarNoLevelExit, id_bhvBowserKey, id_bhvGrandStar, id_bhvHiddenRedCoinStar,
    id_bhvHiddenStar, id_bhvBowserCourseRedCoinStar, id_bhvBowser, id_bhvBowserBomb,
    id_bhvUnlockDoorStar, id_bhvCelebrationStar, id_bhvCelebrationStarSparkle,
    id_bhvCastleFloorTrap, id_bhvEndPeach, id_bhvActSelector, id_bhvMenuButton,
    id_bhvCameraLakitu, id_bhvCloud
)

-- objetos que somem facil (nao servem de ancora para spawn deterministico)
local NOT_ANCHOR_BHV = set_of(
    id_bhvBreakableBox, id_bhvBreakableBoxSmall, id_bhvExclamationBox, id_bhvHiddenObject,
    id_bhvJumpingBox, id_bhvPushableMetalBox
)

local PROTECTED_INTERACT = (INTERACT_WARP or 0) | (INTERACT_WARP_DOOR or 0)
                         | (INTERACT_DOOR or 0) | (INTERACT_STAR_OR_KEY or 0)

-- modelos SEM esqueleto/animacao: seguros para trocar no lugar de qualquer coisa
local SWAP_MODELS = list_of(
    E_MODEL_BUBBLY_TREE, E_MODEL_YELLOW_COIN, E_MODEL_BREAKABLE_BOX, E_MODEL_EXCLAMATION_BOX,
    E_MODEL_STAR, E_MODEL_TRANSPARENT_STAR, E_MODEL_BOWLING_BALL, E_MODEL_METAL_BOX,
    E_MODEL_1UP, E_MODEL_THWOMP, E_MODEL_HEART, E_MODEL_WOODEN_SIGNPOST,
    E_MODEL_BLUE_COIN_SWITCH, E_MODEL_PURPLE_SWITCH, E_MODEL_CANNON_BASE,
    E_MODEL_CHECKERBOARD_PLATFORM
)

-- fragmentos que flutuam pelas fases
local FRAGMENT_MODELS = list_of(
    E_MODEL_BUBBLY_TREE, E_MODEL_YELLOW_COIN, E_MODEL_BREAKABLE_BOX, E_MODEL_EXCLAMATION_BOX,
    E_MODEL_TRANSPARENT_STAR, E_MODEL_BOWLING_BALL, E_MODEL_METAL_BOX, E_MODEL_THWOMP,
    E_MODEL_WOODEN_SIGNPOST, E_MODEL_CHECKERBOARD_PLATFORM, E_MODEL_TOAD, E_MODEL_BOO,
    E_MODEL_HEART, E_MODEL_CANNON_BASE
)

-- pedacos do castelo arrancados e jogados no ar
local CASTLE_PART_MODELS = list_of(
    E_MODEL_CASTLE_CASTLE_DOOR, E_MODEL_CASTLE_METAL_DOOR, E_MODEL_CASTLE_STAR_DOOR_30_STARS,
    E_MODEL_CASTLE_KEY_DOOR, E_MODEL_CASTLE_GROUNDS_FLAG, E_MODEL_BUBBLY_TREE, E_MODEL_TOAD,
    E_MODEL_TOAD, E_MODEL_BOO, E_MODEL_TRANSPARENT_STAR
)

local SKYBOXES = list_of(
    BACKGROUND_HAUNTED, BACKGROUND_FLAMING_SKY, BACKGROUND_PURPLE_SKY, BACKGROUND_UNDERWATER_CITY,
    BACKGROUND_GREEN_SKY, BACKGROUND_DESERT
)

local CREEPY_SEQS = list_of(SEQ_LEVEL_SPOOKY, SEQ_LEVEL_UNDERGROUND, SEQ_LEVEL_BOSS_KOOPA)

local GLITCH_SOUNDS = list_of(
    SOUND_MENU_CAMERA_BUZZ, SOUND_MENU_HAND_DISAPPEAR, SOUND_GENERAL_VANISH_SFX,
    SOUND_MENU_REVERSE_PAUSE, SOUND_GENERAL_HAUNTED_CHAIR, SOUND_GENERAL_BIG_CLOCK
)

local SCARY_SOUNDS = list_of(
    SOUND_OBJ_BOO_LAUGH_LONG, SOUND_OBJ_BOO_LAUGH_SHORT, SOUND_OBJ_BOWSER_LAUGH,
    SOUND_MENU_BOWSER_LAUGH
)

-- textos que aparecem na tela (sem acento: fonte do jogo)
local HUD_MESSAGES = {
    "ARQUIVO CORROMPIDO", "0xDEADBEEF", "NAO E SEGURO AQUI", "ELE ESTA NO CASTELO",
    "VOCE NAO DEVERIA ESTAR AQUI", "SAVE DATA ERROR", "LEVEL_??? NAO ENCONTRADO",
    "OBJ_LIST OVERFLOW", "PEACH.EXE PAROU DE RESPONDER", "CONTINUE?", "TUDO ESTA SE MOVENDO",
    "NAO OLHE PARA TRAS", "SEGMENTATION FAULT", "VOCE CONSEGUE SENTIR?", "MEMORIA 0x8033B170",
    "AS PAREDES MUDARAM", "QUEM MOVEU ISSO?", "ESTRELAS: ???", "NAO SAIA DO JOGO", "ESTOU AQUI",
}

-- dialogos reescritos pelo virus (fonte do jogo: sem acento)
local CREEPY_DIALOGS = {
    "...\nVoce percebeu?\nAs coisas nao estao mais\nonde deveriam estar.",
    "ERRO 0x80246F\nNao foi possivel carregar\no texto deste personagem.\nTente nao voltar aqui.",
    "A Princesa nao esta.\nNinguem esta.\nSo voce...\ne ele.",
    "Eu contei as estrelas\ntres vezes.\nO numero muda toda vez\nque eu pisco.",
    "Por favor, pare de\ncoletar estrelas.\nCada uma deixa ele\nmais forte.",
    "Este castelo era maior.\nOu menor.\nEu nao lembro mais\ncomo ele era.",
    "...\n...\n...\nVoce nao deveria ler isto.",
    "Os quadros estao\nolhando para fora.\nNao entre neles\nde costas.",
    "SAVE FILE CORROMPIDO\nRECUPERANDO...\nRECUPERANDO...\nFALHOU.",
    "Eu ja fui um Toad.\nAgora eu sou so\num modelo sem\nanimacao.",
    "Tudo que voce\nconstruiu aqui\nesta sendo\nreescrito.",
    "Se voce ouvir a musica\nficando mais lenta,\ncorra.",
}

-------------------------------------------------------------------------------
-- ESTADO LOCAL
-------------------------------------------------------------------------------

local state = {
    tier          = 0,      -- estagio aplicado localmente
    lastTier      = 0,
    curLevel      = -1,
    curArea       = -1,
    areaTimer     = 0,
    spawnedBlocks = 0,
    spawnedFrags  = 0,
    waterDone     = false,
    musicDone     = false,
    tempoDone     = false,
    waterOrig     = {},
    anchors       = {},
    anchorKeys    = {},
    dialogsPct    = 0,
    dialogsDone   = {},
    paletteTier   = 0,
    -- visual
    baseLight     = nil,
    lastLightKey  = "",
    skybox        = -1,
    envfx         = -1,
    flashTimer    = 0,
    -- eventos no jogador
    eventName     = nil,
    eventTimer    = 0,
    nextEvent     = 30 * 60,
    -- hud
    hudMsg        = nil,
    hudMsgTimer   = 0,
    hudMsgX       = 0,
    hudMsgY       = 0,
    nextHudMsg    = 30 * 20,
    tearTimer     = 0,
    showMeter     = true,
    playerEvents  = true,
    frame         = 0,
}

-- estado do host
local server = {
    init       = false,
    acc        = 0,
    lastStars  = -1,
    saveTimer  = 0,
    syncTimer  = 0,
}

-------------------------------------------------------------------------------
-- COMPORTAMENTOS CUSTOMIZADOS
-------------------------------------------------------------------------------

-- Fragmento: objeto decorativo que flutua, gira e pisca
local function frag_init(o)
    o.oFlags = o.oFlags | OBJ_FLAG_UPDATE_GFX_POS_AND_ANGLE
    o.oOpacity = 255
    o.oHomeX, o.oHomeY, o.oHomeZ = o.oPosX, o.oPosY, o.oPosZ
    o.oDrawingDistance = 20000
end

local function frag_loop(o)
    o.oFaceAngleYaw   = s16(o.oFaceAngleYaw + o.oAngleVelYaw)
    o.oFaceAnglePitch = s16(o.oFaceAnglePitch + (o.oAngleVelYaw // 3))
    o.oPosY = o.oHomeY + math.sin(o.oTimer * 0.04 + (o.oBehParams % 7)) * 40
    if state.tier >= 4 and math.random() < 0.04 then
        cur_obj_hide()
    else
        cur_obj_unhide()
    end
end

local bhvVirusFragment = hook_behavior(nil, OBJ_LIST_DEFAULT, true, frag_init, frag_loop, "bhvVirusFragment")

-- Bloco: plataforma solida que flutua no ar (muda o desenho da fase)
local function block_init(o)
    o.oFlags = o.oFlags | OBJ_FLAG_UPDATE_GFX_POS_AND_ANGLE
    o.oHomeX, o.oHomeY, o.oHomeZ = o.oPosX, o.oPosY, o.oPosZ
    o.oCollisionDistance = 3000
    o.oDrawingDistance = 20000
    if gGlobalObjectCollisionData ~= nil then
        if (o.oBehParams & 0xFF) == 1 then
            o.collisionData = gGlobalObjectCollisionData.checkerboard_platform_seg8_collision_0800D710
        else
            o.collisionData = gGlobalObjectCollisionData.metal_box_seg8_collision_08024C28
        end
    end
end

local function block_loop(o)
    -- deriva bem devagar (da pra subir em cima)
    o.oPosY = o.oHomeY + math.sin(o.oTimer * 0.02 + ((o.oBehParams >> 8) & 0xFF)) * 60
    o.oFaceAngleYaw = s16(o.oFaceAngleYaw + o.oAngleVelYaw)
    if o.collisionData ~= nil then
        load_object_collision_model()
    end
end

local bhvVirusBlock = hook_behavior(nil, OBJ_LIST_SURFACE, true, block_init, block_loop, "bhvVirusBlock")

local OWN_BHV = set_of(bhvVirusFragment, bhvVirusBlock)

-------------------------------------------------------------------------------
-- CORRUPCAO DE OBJETOS
-------------------------------------------------------------------------------

local SCAN_LISTS = list_of(OBJ_LIST_SURFACE, OBJ_LIST_POLELIKE, OBJ_LIST_LEVEL, OBJ_LIST_GENACTOR, OBJ_LIST_PUSHABLE)

-- objeto colocado pela propria fase (e nao filho de outro objeto, como moedas que saem de inimigos)
local function is_level_object(o, bid)
    local p = o.parentObj
    if p == nil or p == o then return true end
    if p.behavior == nil then return true end -- pai padrao dos macro/special objects
    local pid = get_id_from_behavior(p.behavior)
    if pid == bid and p.oPosX == o.oPosX and p.oPosY == o.oPosY and p.oPosZ == o.oPosZ then
        return true -- o "pai" e ele mesmo
    end
    return false
end

local function move_object(o, dx, dy, dz, needFloor)
    local nx, ny, nz = o.oPosX + dx, o.oPosY + dy, o.oPosZ + dz
    if needFloor then
        local f = find_floor_height(nx, ny + 150, nz)
        if f < -10000 then return false end -- iria cair no vazio
        if ny < f then ny = f end
    end
    local realDy = ny - o.oPosY
    o.oPosX, o.oPosY, o.oPosZ = nx, ny, nz
    -- a "casa" anda junto, senao inimigos/plataformas voltam pro lugar
    o.oHomeX = o.oHomeX + dx
    o.oHomeY = o.oHomeY + realDy
    o.oHomeZ = o.oHomeZ + dz
    return true
end

local function swap_model(o, r)
    if #SWAP_MODELS == 0 then return end
    obj_set_model_extended(o, r.pick(SWAP_MODELS))
end

-- aplica UM estagio de mutacao num objeto infectado
local function mutate(o, step, isSurface, r)
    local protected = (o.oVirusFlags & FLAG_PROTECTED) ~= 0

    if protected then
        -- objetos importantes so tremem na tela
        if step >= 4 then o.oVirusFlags = o.oVirusFlags | FLAG_GLITCH end
        return
    end

    local needFloor = not isSurface

    if step == 1 then
        move_object(o, r.sign() * r.range(20, 80), 0, r.sign() * r.range(20, 80), needFloor)

    elseif step == 2 then
        o.oFaceAngleYaw = s16(o.oFaceAngleYaw + r.range(-0x2000, 0x2000))
        o.oMoveAngleYaw = o.oFaceAngleYaw
        move_object(o, r.sign() * r.range(40, 150), 0, r.sign() * r.range(40, 150), needFloor)

    elseif step == 3 then
        if isSurface then
            o.oFaceAnglePitch = s16(o.oFaceAnglePitch + r.sign() * r.range(0x300, 0x1000))
            o.oFaceAngleRoll  = s16(o.oFaceAngleRoll + r.sign() * r.range(0x300, 0x1000))
            obj_scale(o, o.header.gfx.scale.x * r.range(0.75, 1.45))
        else
            if r.chance(0.3) then swap_model(o, r) end
            obj_scale(o, o.header.gfx.scale.x * r.range(0.6, 1.8))
            move_object(o, 0, r.range(0, 120), 0, false)
        end

    elseif step == 4 then
        move_object(o, r.sign() * r.range(100, 350), isSurface and r.range(-120, 200) or 0,
                    r.sign() * r.range(100, 350), needFloor)
        if not isSurface and r.chance(0.45) then swap_model(o, r) end
        o.oVirusFlags = o.oVirusFlags | FLAG_GLITCH

    elseif step == 5 then
        if isSurface then
            if r.chance(0.5) then move_object(o, 0, r.range(150, 600), 0, false) end
            o.oFaceAngleRoll = s16(o.oFaceAngleRoll + r.sign() * r.range(0x800, 0x2000))
            obj_scale(o, o.header.gfx.scale.x * r.range(0.5, 2.0))
        else
            obj_scale(o, o.header.gfx.scale.x * r.range(0.3, 3.0))
            if r.chance(0.6) then swap_model(o, r) end
            if r.chance(0.4) then move_object(o, 0, r.range(100, 500), 0, false) end
        end
    end
end

local function first_sight(o, bid, list)
    if not is_level_object(o, bid) then
        o.oVirusSeen = 2
        return
    end
    o.oVirusSeen = 1
    o.oVirusOX, o.oVirusOY, o.oVirusOZ = o.oPosX, o.oPosY, o.oPosZ

    local hx, hy, hz = o.oHomeX, o.oHomeY, o.oHomeZ
    if hx == 0 and hy == 0 and hz == 0 then hx, hy, hz = o.oPosX, o.oPosY, o.oPosZ end
    o.oVirusKey = hash32(bid, o.oBehParams, hx / 32, hy / 32, hz / 32)

    local flags = 0
    if PROTECTED_BHV[bid] or (o.oInteractType & PROTECTED_INTERACT) ~= 0 then
        flags = flags | FLAG_PROTECTED
    end
    if (list == OBJ_LIST_SURFACE or list == OBJ_LIST_POLELIKE or (flags & FLAG_PROTECTED) ~= 0)
        and not NOT_ANCHOR_BHV[bid] then
        flags = flags | FLAG_ANCHOR
    end
    o.oVirusFlags = flags
end

local function process_object(o, list, tier, c, seed, level, area)
    local bid = get_id_from_behavior(o.behavior)
    if OWN_BHV[bid] then return end

    if o.oVirusSeen == 0 then first_sight(o, bid, list) end
    if o.oVirusSeen ~= 1 then return end

    -- ancoras para spawn deterministico
    if (o.oVirusFlags & FLAG_ANCHOR) ~= 0 and not state.anchorKeys[o.oVirusKey] then
        state.anchorKeys[o.oVirusKey] = true
        state.anchors[#state.anchors + 1] = { key = o.oVirusKey, x = o.oVirusOX, y = o.oVirusOY, z = o.oVirusOZ }
        state.anchorsDirty = true
    end

    if o.oVirusTier >= tier then return end
    if o.oHeldState ~= HELD_FREE then return end

    -- limiar de infeccao deste objeto (0-100)
    local threshold = (hash32(o.oVirusKey, seed, level, area, 77) % 10000) / 100
    if c * 1.15 < threshold then return end

    local isSurface = (list == OBJ_LIST_SURFACE)
    for step = o.oVirusTier + 1, tier do
        mutate(o, step, isSurface, rng(hash32(o.oVirusKey, seed, level, area, step)))
    end
    o.oVirusTier = tier
    if (o.oVirusFlags & FLAG_GLITCH) ~= 0 then o.hookRender = 1 end
end

local function scan_objects(tier, c, level, area)
    local seed = virus_seed()
    for _, list in ipairs(SCAN_LISTS) do
        local o = obj_get_first(list)
        while o ~= nil do
            process_object(o, list, tier, c, seed, level, area)
            o = obj_get_next(o)
        end
    end
    if state.anchorsDirty then
        table.sort(state.anchors, function(a, b) return a.key < b.key end)
        state.anchorsDirty = false
    end
end

-- tremedeira visual na hora de desenhar (nao afeta a colisao nem a rede)
local function on_object_render(o)
    if state.tier < 4 then return end
    if o.oVirusSeen ~= 1 or (o.oVirusFlags & FLAG_GLITCH) == 0 then return end
    local chance = (state.tier >= 5) and 0.25 or 0.08
    if math.random() > chance then return end

    local gp = o.header.gfx.pos
    local bx, by, bz = o.oPosX, o.oPosY + o.oGraphYOffset, o.oPosZ
    if math.abs(gp.x - bx) > 90 or math.abs(gp.y - by) > 90 or math.abs(gp.z - bz) > 90 then return end

    local amp = (state.tier >= 5) and 45 or 18
    gp.x = bx + (math.random() * 2 - 1) * amp
    gp.y = by + (math.random() * 2 - 1) * amp
    gp.z = bz + (math.random() * 2 - 1) * amp
    o.header.gfx.angle.y = s16(o.oFaceAngleYaw + math.random(-0x1800, 0x1800))
end

-------------------------------------------------------------------------------
-- SPAWN DE ESTRUTURAS CORROMPIDAS
-------------------------------------------------------------------------------

local function count_targets(c, tier, castle)
    local blocks, frags = 0, 0
    if tier >= 3 then blocks = clamp(math.floor((c - 40) / 5) + 1, 0, 12) end
    if tier >= 2 then frags = clamp(math.floor((c - 20) / 4) + 1, 0, 20) end
    if castle then frags = frags + ((tier >= 2) and 4 or 0) end
    return blocks, frags
end

local function spawn_structures(c, tier, level, area)
    local anchors = state.anchors
    if #anchors == 0 then return end
    local seed = virus_seed()
    local castle = is_castle(level)
    local targetBlocks, targetFrags = count_targets(c, tier, castle)

    -- um por varredura, para aparecerem "aos poucos"
    if state.spawnedBlocks < targetBlocks then
        state.spawnedBlocks = state.spawnedBlocks + 1
        local i = state.spawnedBlocks
        local r = rng(hash32(seed, level, area, i, 991))
        local a = anchors[r.int(1, #anchors)]
        local isPlatform = r.chance(0.5) and 1 or 0
        local model = (isPlatform == 1) and E_MODEL_CHECKERBOARD_PLATFORM or E_MODEL_METAL_BOX
        local x = a.x + r.range(-650, 650)
        local y = a.y + r.range(180, 650)
        local z = a.z + r.range(-650, 650)
        local yaw = s16(r.range(-0x8000, 0x7FFF))
        local spin = r.int(-60, 60)
        local scale = r.range(0.6, 1.6)
        local b2 = r.int(0, 255)
        spawn_non_sync_object(bhvVirusBlock, model, x, y, z, function(o)
            o.oBehParams = isPlatform | (b2 << 8)
            o.oFaceAngleYaw = yaw
            o.oMoveAngleYaw = yaw
            o.oAngleVelYaw = spin
            obj_scale(o, scale)
        end)
    end

    if state.spawnedFrags < targetFrags then
        state.spawnedFrags = state.spawnedFrags + 1
        local i = state.spawnedFrags
        local r = rng(hash32(seed, level, area, i, 1337))
        local a = anchors[r.int(1, #anchors)]
        local pool = (castle and r.chance(0.7)) and CASTLE_PART_MODELS or FRAGMENT_MODELS
        if #pool == 0 then return end
        local model = r.pick(pool)
        local x = a.x + r.range(-900, 900)
        local y = a.y + r.range(100, 900)
        local z = a.z + r.range(-900, 900)
        local yaw = s16(r.range(-0x8000, 0x7FFF))
        local pitch = s16(r.range(-0x4000, 0x4000))
        local spin = r.int(-400, 400)
        local scale = r.range(0.5, castle and 2.5 or 2.0)
        local bp = r.int(0, 1000)
        spawn_non_sync_object(bhvVirusFragment, model, x, y, z, function(o)
            o.oBehParams = bp
            o.oFaceAngleYaw = yaw
            o.oFaceAnglePitch = pitch
            o.oAngleVelYaw = spin
            obj_scale(o, scale)
        end)
    end
end

local function delete_spawned()
    for _, id in ipairs({ bhvVirusFragment, bhvVirusBlock }) do
        local o = obj_get_first_with_behavior_id(id)
        while o ~= nil do
            local nxt = obj_get_next_with_same_behavior_id(o)
            obj_mark_for_deletion(o)
            o = nxt
        end
    end
    state.spawnedBlocks = 0
    state.spawnedFrags = 0
end

-------------------------------------------------------------------------------
-- MUNDO: AGUA, CEU, CORES, CLIMA, MUSICA
-------------------------------------------------------------------------------

local function apply_water(tier, level, area)
    if state.waterDone then return end
    state.waterDone = true
    if tier < 3 then return end
    local r = rng(hash32(virus_seed(), level, area, 4242))
    local dir = r.sign()
    for idx = 1, 8 do
        local v = get_environment_region(idx)
        if v == nil or v < -10000 or v > 20000 then break end
        state.waterOrig[idx] = v
        local delta = dir * (tier - 2) * r.range(70, 130)
        set_environment_region(idx, clamp(math.floor(v + delta), -32000, 32000))
    end
end

local function restore_water()
    for idx, v in pairs(state.waterOrig) do
        set_environment_region(idx, v)
    end
    state.waterOrig = {}
end

local LEVEL_TINTS = {
    { 1.00, 0.45, 0.40 }, -- vermelho
    { 0.55, 1.00, 0.45 }, -- verde doente
    { 0.70, 0.45, 1.00 }, -- roxo
    { 0.45, 0.80, 1.00 }, -- azul frio
    { 1.00, 0.85, 0.35 }, -- amarelo sepia
}

local function apply_colors(c, tier, level)
    if state.baseLight == nil then
        state.baseLight = {
            l = { get_lighting_color(0), get_lighting_color(1), get_lighting_color(2) },
            v = { get_vertex_color(0), get_vertex_color(1), get_vertex_color(2) },
            f = { get_fog_color(0), get_fog_color(1), get_fog_color(2) },
        }
    end
    local base = state.baseLight
    local t = clamp((c - 10) / 90, 0, 1)
    local tint
    if is_castle(level) then
        tint = { 1.0, 0.35, 0.30 }
    else
        tint = LEVEL_TINTS[(hash32(virus_seed(), level, 55) % #LEVEL_TINTS) + 1]
    end

    -- piscada escura no colapso
    local flash = 1.0
    if state.flashTimer > 0 then
        flash = 0.25
    end

    local key = string.format("%d:%.3f:%.2f", level, t, flash)
    if key == state.lastLightKey then return end
    state.lastLightKey = key

    for i = 0, 2 do
        local m = (1 - t + t * tint[i + 1]) * flash
        set_lighting_color(i, clamp(math.floor(base.l[i + 1] * m), 0, 255))
        set_vertex_color(i, clamp(math.floor(base.v[i + 1] * m), 0, 255))
        set_fog_color(i, clamp(math.floor(base.f[i + 1] * (1 - t * 0.5 + t * 0.5 * tint[i + 1])), 0, 255))
    end
end

local function restore_colors()
    local base = state.baseLight
    if base == nil then return end
    for i = 0, 2 do
        set_lighting_color(i, base.l[i + 1])
        set_vertex_color(i, base.v[i + 1])
        set_fog_color(i, base.f[i + 1])
    end
    state.lastLightKey = ""
end

local function apply_sky_and_weather(tier, level)
    local sky = -1
    local castle = is_castle(level)
    if level == LEVEL_CASTLE_GROUNDS or level == LEVEL_CASTLE_COURTYARD then
        if tier >= 4 then sky = BACKGROUND_FLAMING_SKY
        elseif tier >= 2 then sky = BACKGROUND_HAUNTED end
    elseif #SKYBOXES > 0 then
        local h = hash32(virus_seed(), level, 808)
        if tier >= 4 or (tier >= 3 and h % 2 == 0) then
            sky = SKYBOXES[(h >> 3) % #SKYBOXES + 1]
        end
    end
    if sky ~= state.skybox then
        state.skybox = sky
        set_override_skybox(sky)
    end

    local fx = -1
    if tier >= 5 then fx = ENVFX_SNOW_BLIZZARD
    elseif tier >= 4 and castle then fx = ENVFX_SNOW_NORMAL end
    if fx == nil then fx = -1 end
    if fx ~= state.envfx then
        state.envfx = fx
        set_override_envfx(fx)
    end
end

local function apply_music(tier, level, area)
    if not state.musicDone and state.areaTimer >= AREA_READY then
        state.musicDone = true
        if tier >= 4 and #CREEPY_SEQS > 0 then
            local r = rng(hash32(virus_seed(), level, area, 2024))
            if is_castle(level) or tier >= 5 or r.chance(0.5) then
                local seq = is_castle(level) and SEQ_LEVEL_SPOOKY or r.pick(CREEPY_SEQS)
                if seq ~= nil then set_background_music(0, seq, 0) end
            end
        end
    end
    -- musica desafinando/lenta
    if not state.tempoDone and state.areaTimer >= AREA_READY + 20 then
        state.tempoDone = true
        if tier >= 3 and sequence_player_get_tempo ~= nil and sequence_player_set_tempo ~= nil then
            local tp = sequence_player_get_tempo(SEQ_PLAYER_LEVEL)
            if tp ~= nil and tp > 0 then
                local factor = ({ [3] = 0.85, [4] = 0.75, [5] = 0.6 })[tier] or 1
                sequence_player_set_tempo(SEQ_PLAYER_LEVEL, math.floor(tp * factor))
            end
        end
    end
end

-------------------------------------------------------------------------------
-- TEXTOS E CORES DOS JOGADORES
-------------------------------------------------------------------------------

local function apply_dialogs(tier)
    local pct = 0
    if tier >= 5 then pct = 70 elseif tier >= 4 then pct = 35 end
    if pct == state.dialogsPct then return end

    local seed = virus_seed()
    local count = DIALOG_COUNT or 170
    for id = 0, count - 1 do
        local want = (hash32(seed, id, 5) % 100) < pct
        if want and not state.dialogsDone[id] then
            local text = CREEPY_DIALOGS[(hash32(seed, id, 9) % #CREEPY_DIALOGS) + 1]
            smlua_text_utils_dialog_replace(id, 1, 4, 30, 200, text)
            state.dialogsDone[id] = true
        elseif not want and state.dialogsDone[id] then
            if smlua_text_utils_dialog_restore ~= nil then smlua_text_utils_dialog_restore(id) end
            state.dialogsDone[id] = nil
        end
    end
    state.dialogsPct = pct
end

local function apply_palettes(tier, force)
    if tier < 3 then
        if state.paletteTier >= 3 then
            for i = 0, MAX_PLAYERS - 1 do
                local np = gNetworkPlayers[i]
                if np ~= nil and np.connected then network_player_reset_override_palette(np) end
            end
        end
        state.paletteTier = tier
        return
    end
    if tier == state.paletteTier and not force then return end
    state.paletteTier = tier

    local pct = ({ [3] = 25, [4] = 50, [5] = 85 })[tier] or 0
    local seed = virus_seed()
    for i = 0, MAX_PLAYERS - 1 do
        local np = gNetworkPlayers[i]
        if np ~= nil and np.connected then
            for part = 0, (PLAYER_PART_MAX or 8) - 1 do
                local h = hash32(seed, np.globalIndex, part, tier)
                if h % 100 < pct then
                    local r = rng(h)
                    local dark = r.chance(0.5)
                    local col
                    if dark then
                        col = { r = r.int(0, 40), g = r.int(0, 40), b = r.int(0, 40) }
                    else
                        col = { r = r.int(0, 255), g = r.int(0, 255), b = r.int(0, 255) }
                    end
                    network_player_set_override_palette_color(np, part, col)
                end
            end
        end
    end
end

-------------------------------------------------------------------------------
-- EVENTOS NO JOGADOR LOCAL
-------------------------------------------------------------------------------

local EVENT_TEXT = {
    invert = "ERRO: CONTROLES INVERTIDOS",
    moon   = "ERRO: GRAVIDADE NAO ENCONTRADA",
    fov    = "ERRO: CAMERA DESALINHADA",
    blackout = "ERRO: SINAL PERDIDO",
}

local function show_hud_message(text, frames)
    state.hudMsg = text
    state.hudMsgTimer = frames or 60
    state.hudMsgX = math.random()
    state.hudMsgY = math.random()
end

local function start_event(tier)
    local pool = { "fov", "blackout" }
    if tier >= 3 then pool[#pool + 1] = "invert"; pool[#pool + 1] = "moon" end
    local ev = pool[math.random(1, #pool)]
    state.eventName = ev
    state.eventTimer = (ev == "blackout") and 20 or (30 * math.random(4, 7))
    show_hud_message(EVENT_TEXT[ev], 75)
    if #GLITCH_SOUNDS > 0 then snd(GLITCH_SOUNDS[math.random(1, #GLITCH_SOUNDS)]) end
end

local function end_event()
    if state.eventName == "fov" then set_override_fov(0) end
    state.eventName = nil
    state.eventTimer = 0
end

local function update_events(tier)
    if state.eventName ~= nil then
        state.eventTimer = state.eventTimer - 1
        if state.eventName == "fov" then
            set_override_fov(45 + math.sin(state.frame * 0.15) * 28)
        end
        if state.eventTimer <= 0 then end_event() end
        return
    end
    if tier < 2 or not state.playerEvents then return end
    state.nextEvent = state.nextEvent - 1
    if state.nextEvent <= 0 then
        start_event(tier)
        local lo, hi = 40, 90
        if tier >= 5 then lo, hi = 15, 35 elseif tier >= 4 then lo, hi = 25, 60 end
        state.nextEvent = 30 * math.random(lo, hi)
    end
end

local function before_mario_update(m)
    if m.playerIndex ~= 0 then return end
    if state.eventName == "invert" then
        m.controller.stickX = -m.controller.stickX
        m.controller.stickY = -m.controller.stickY
    end
end

local function mario_update(m)
    if m.playerIndex ~= 0 then return end
    if state.eventName == "moon" and (m.action & ACT_FLAG_AIR) ~= 0 and m.vel.y < 0 then
        m.vel.y = math.min(m.vel.y + 1.6, 0)
    end
end

-------------------------------------------------------------------------------
-- RESET (cura / reducao de estagio)
-------------------------------------------------------------------------------

local function on_tier_lowered(newTier)
    delete_spawned()
    if newTier < 3 then restore_water() end
    if state.eventName ~= nil then end_event() end
    apply_dialogs(newTier)
    apply_palettes(newTier, true)
    state.lastLightKey = ""
    if newTier == 0 then
        restore_colors()
        set_override_skybox(-1); state.skybox = -1
        set_override_envfx(-1); state.envfx = -1
        set_override_fov(0)
    end
end

-------------------------------------------------------------------------------
-- HOST: progresso do virus
-------------------------------------------------------------------------------

local function load_saved()
    local lvl = tonumber(mod_storage_load("virus_level") or "")
    local seed = tonumber(mod_storage_load("virus_seed") or "")
    local spd = tonumber(mod_storage_load("virus_speed") or "")
    gst.virusLevel = clamp(lvl or 0, 0, 100)
    gst.virusSeed = seed or math.random(1, 0x3FFFFFFF)
    gst.virusSpeed = spd or 1
    gst.virusPaused = false
end

local function save_progress()
    mod_storage_save("virus_level", string.format("%.2f", corruption()))
    mod_storage_save("virus_seed", tostring(virus_seed()))
    mod_storage_save("virus_speed", tostring(gst.virusSpeed or 1))
end

local function set_corruption(v)
    gst.virusLevel = clamp(math.floor(v * 100 + 0.5) / 100, 0, 100)
    server.acc = 0
end

local function current_star_count()
    local file = get_current_save_file_num() - 1
    if file < 0 then return 0 end
    return save_file_get_total_star_count(file, COURSE_MIN - 1, COURSE_MAX - 1)
end

local function server_update()
    if not network_is_server() then return end
    if not server.init then
        server.init = true
        load_saved()
    end

    if not gst.virusPaused then
        local speed = gst.virusSpeed or 1
        server.acc = server.acc + speed * 100 / (MINUTES_TO_FULL * 60 * 30)
    end

    -- bonus por estrela
    local stars = current_star_count()
    if server.lastStars < 0 then server.lastStars = stars end
    if stars > server.lastStars then
        if not gst.virusPaused then
            server.acc = server.acc + (stars - server.lastStars) * STAR_BONUS
        end
        server.lastStars = stars
    elseif stars < server.lastStars then
        server.lastStars = stars
    end

    server.syncTimer = server.syncTimer + 1
    if server.syncTimer >= 30 and server.acc > 0 then
        server.syncTimer = 0
        set_corruption(corruption() + server.acc)
    end

    server.saveTimer = server.saveTimer + 1
    if server.saveTimer >= 30 * 30 then
        server.saveTimer = 0
        save_progress()
    end
end

-------------------------------------------------------------------------------
-- LOOP PRINCIPAL
-------------------------------------------------------------------------------

local function reset_area_state()
    state.areaTimer = 0
    state.spawnedBlocks = 0
    state.spawnedFrags = 0
    state.waterDone = false
    state.waterOrig = {}
    state.musicDone = false
    state.tempoDone = false
    state.anchors = {}
    state.anchorKeys = {}
    state.anchorsDirty = false
end

local function announce_tier(tier)
    if tier <= 0 then return end
    local name = TIER_NAMES[tier] or "?"
    djui_popup_create(string.format("\\#ff3030\\VIRUS.EXE\\#ffffff\\\nEstagio %d: %s", tier, name), 2)
    if #SCARY_SOUNDS > 0 then snd(SCARY_SOUNDS[math.random(1, #SCARY_SOUNDS)]) end
    show_hud_message("ESTAGIO " .. tier .. ": " .. name, 90)
    state.tearTimer = 20
end

local function update()
    state.frame = state.frame + 1
    server_update()

    if gst.virusSeed == nil then return end -- ainda nao sincronizou

    local c = corruption()
    local tier = tier_of(c)
    local np = gNetworkPlayers[0]
    local level, area = np.currLevelNum, np.currAreaIndex

    -- mudanca de estagio
    if tier ~= state.tier then
        local old = state.tier
        state.tier = tier
        if tier > old then
            announce_tier(tier)
        else
            on_tier_lowered(tier)
        end
    end

    -- mudanca de area
    if level ~= state.curLevel or area ~= state.curArea then
        state.curLevel, state.curArea = level, area
        reset_area_state()
    end
    state.areaTimer = state.areaTimer + 1

    if state.flashTimer > 0 then state.flashTimer = state.flashTimer - 1 end
    if tier >= 5 and math.random() < 1 / 120 then state.flashTimer = 3 end

    apply_colors(c, tier, level) -- so chama a API quando algo muda
    if state.frame % 15 == 0 then
        apply_sky_and_weather(tier, level)
    end

    if state.frame % 30 == 0 then
        apply_dialogs(tier)
        apply_palettes(tier, state.frame % 300 == 0)
    end

    update_events(tier)

    if tier <= 0 or not np.currAreaSyncValid then return end
    if state.areaTimer < AREA_READY then return end

    if state.frame % SCAN_INTERVAL == 0 then
        scan_objects(tier, c, level, area)
        spawn_structures(c, tier, level, area)
    end
    apply_water(tier, level, area)
    apply_music(tier, level, area)
end

local function on_level_init()
    state.curLevel, state.curArea = -1, -1
    if state.eventName ~= nil then end_event() end
end

-------------------------------------------------------------------------------
-- HUD
-------------------------------------------------------------------------------

local GLITCH_CHARS = { "#", "?", "%", "0", "1", "X", "@", "&" }

local function glitch_text(text, amount)
    local out = {}
    for i = 1, #text do
        local ch = text:sub(i, i)
        if ch ~= " " and math.random() < amount then
            ch = GLITCH_CHARS[math.random(1, #GLITCH_CHARS)]
        end
        out[#out + 1] = ch
    end
    return table.concat(out)
end

local function on_hud_render()
    if gst.virusSeed == nil then return end
    local c = corruption()
    local tier = state.tier

    djui_hud_set_resolution(RESOLUTION_DJUI)
    djui_hud_set_font(FONT_NORMAL)
    local W = djui_hud_get_screen_width()
    local H = djui_hud_get_screen_height()

    -- vinheta avermelhada
    if tier >= 3 then
        local a = math.floor(clamp((c - 40) / 60, 0, 1) * 60)
        djui_hud_set_color(120, 0, 0, a)
        djui_hud_render_rect(0, 0, W, H * 0.08)
        djui_hud_render_rect(0, H * 0.92, W, H * 0.08)
    end

    -- chuvisco (estatica)
    if tier >= 1 then
        local chance = ({ 0.01, 0.04, 0.10, 0.25, 0.55 })[tier] or 0
        if math.random() < chance then
            local n = tier * tier * 6
            for _ = 1, n do
                local g = math.random(60, 255)
                djui_hud_set_color(g, g, g, math.random(60, 200))
                local sz = math.random(2, 10)
                djui_hud_render_rect(math.random() * W, math.random() * H, sz * math.random(1, 4), sz)
            end
        end
    end

    -- faixas de "tela rasgada"
    if state.tearTimer > 0 or (tier >= 2 and math.random() < 0.003 * tier * tier) then
        if state.tearTimer <= 0 then state.tearTimer = math.random(4, 12) end
        state.tearTimer = state.tearTimer - 1
        for _ = 1, math.random(1, 3 + tier) do
            local y = math.random() * H
            local h = math.random(3, 25)
            local pick = math.random(1, 3)
            if pick == 1 then djui_hud_set_color(255, 0, 60, 110)
            elseif pick == 2 then djui_hud_set_color(0, 255, 220, 90)
            else djui_hud_set_color(0, 0, 0, 200) end
            djui_hud_render_rect(math.random(-80, 80), y, W, h)
        end
    end

    -- apagao (evento)
    if state.eventName == "blackout" then
        djui_hud_set_color(0, 0, 0, 245)
        djui_hud_render_rect(0, 0, W, H)
    end

    -- mensagens aleatorias
    if tier >= 1 then
        state.nextHudMsg = state.nextHudMsg - 1
        if state.nextHudMsg <= 0 then
            local lo, hi = ({ 90, 45, 25, 15, 8 })[tier] or 60, ({ 180, 100, 60, 35, 18 })[tier] or 120
            state.nextHudMsg = 30 * math.random(lo, hi)
            show_hud_message(HUD_MESSAGES[math.random(1, #HUD_MESSAGES)], math.random(25, 60))
            if tier >= 2 and #GLITCH_SOUNDS > 0 and math.random() < 0.5 then
                snd(GLITCH_SOUNDS[math.random(1, #GLITCH_SOUNDS)])
            end
        end
    end

    if state.hudMsg ~= nil and state.hudMsgTimer > 0 then
        state.hudMsgTimer = state.hudMsgTimer - 1
        local text = glitch_text(state.hudMsg, 0.04 * tier)
        local scale = 1.5 + tier * 0.15
        local tw = djui_hud_measure_text(text) * scale
        local x = clamp(state.hudMsgX * (W - tw), 10, math.max(10, W - tw - 10))
        local y = clamp(state.hudMsgY * (H - 120), 40, H - 120)
        -- aberracao cromatica
        djui_hud_set_color(255, 0, 40, 180)
        djui_hud_print_text(text, x - 3, y, scale)
        djui_hud_set_color(0, 255, 255, 140)
        djui_hud_print_text(text, x + 3, y + 1, scale)
        if math.random() < 0.85 then
            djui_hud_set_color(255, 255, 255, 230)
            djui_hud_print_text(text, x, y, scale)
        end
        if state.hudMsgTimer <= 0 then state.hudMsg = nil end
    end

    -- medidor
    if state.showMeter then
        local pct = string.format("VIRUS %d%%", math.floor(c))
        if tier >= 1 then pct = pct .. "  " .. (TIER_NAMES[tier] or "") end
        if tier >= 4 then pct = glitch_text(pct, 0.03 * tier) end
        local scale = 1
        local x, y = 16, H - 48
        djui_hud_set_color(0, 0, 0, 150)
        djui_hud_render_rect(x - 6, y - 4, djui_hud_measure_text(pct) * scale + 12, 40)
        local jx = (tier >= 4) and math.random(-2, 2) or 0
        djui_hud_set_color(255, math.floor(255 - c * 2.3), math.floor(255 - c * 2.5), 255)
        djui_hud_print_text(pct, x + jx, y, scale)
    end
end

-------------------------------------------------------------------------------
-- COMANDOS
-------------------------------------------------------------------------------

local function msg(text) djui_chat_message_create(text) end

local function status_text()
    local c = corruption()
    local t = tier_of(c)
    return string.format("\\#ff3030\\VIRUS.EXE\\#ffffff\\ %.1f%% - estagio %d (%s) - velocidade %s%s",
        c, t, TIER_NAMES[t] or "limpo", tostring(gst.virusSpeed or 1), gst.virusPaused and " - PAUSADO" or "")
end

local function host_only()
    if not network_is_server() then
        msg("\\#ff8080\\So o host pode fazer isso.")
        return false
    end
    return true
end

local function on_virus_command(args)
    local words = {}
    for w in string.gmatch(args or "", "%S+") do words[#words + 1] = string.lower(w) end
    local cmd = words[1] or "status"

    if cmd == "status" then
        msg(status_text())
    elseif cmd == "set" then
        if not host_only() then return true end
        local v = tonumber(words[2] or "")
        if v == nil then msg("Uso: /virus set 0-100") return true end
        set_corruption(v)
        save_progress()
        msg(status_text())
    elseif cmd == "speed" or cmd == "velocidade" then
        if not host_only() then return true end
        local v = tonumber(words[2] or "")
        if v == nil then msg("Uso: /virus speed 0-20 (1 = 100% em " .. MINUTES_TO_FULL .. " min)") return true end
        gst.virusSpeed = clamp(v, 0, 20)
        save_progress()
        msg(status_text())
    elseif cmd == "pause" or cmd == "pausar" then
        if not host_only() then return true end
        gst.virusPaused = not gst.virusPaused
        msg(status_text())
    elseif cmd == "cure" or cmd == "curar" then
        if not host_only() then return true end
        set_corruption(0)
        gst.virusSeed = math.random(1, 0x3FFFFFFF)
        save_progress()
        msg("\\#80ff80\\O virus foi removido... por enquanto. Saia e entre de novo na fase para ela voltar ao normal.")
    elseif cmd == "hud" then
        state.showMeter = not state.showMeter
        msg("Medidor " .. (state.showMeter and "ligado" or "desligado"))
    elseif cmd == "eventos" or cmd == "events" then
        state.playerEvents = not state.playerEvents
        if not state.playerEvents and state.eventName ~= nil then end_event() end
        msg("Eventos no jogador " .. (state.playerEvents and "ligados" or "desligados"))
    else
        msg("\\#ffff00\\/virus\\#ffffff\\ status | set N | speed N | pause | cure | hud | eventos")
    end
    return true
end

-------------------------------------------------------------------------------
-- MENU DO MOD (versoes novas do coopdx)
-------------------------------------------------------------------------------

if hook_mod_menu_slider ~= nil then
    hook_mod_menu_slider("Velocidade (host)", 1, 0, 10, function(_, value)
        if network_is_server() then
            gst.virusSpeed = value
            save_progress()
        end
    end)
end
if hook_mod_menu_checkbox ~= nil then
    hook_mod_menu_checkbox("Mostrar medidor", true, function(_, value) state.showMeter = value end)
    hook_mod_menu_checkbox("Eventos no jogador", true, function(_, value)
        state.playerEvents = value
        if not value and state.eventName ~= nil then end_event() end
    end)
end
if hook_mod_menu_button ~= nil then
    hook_mod_menu_button("Curar o jogo (host)", function()
        if host_only() then on_virus_command("cure") end
    end)
end

-------------------------------------------------------------------------------
-- HOOKS
-------------------------------------------------------------------------------

hook_event(HOOK_UPDATE, update)
hook_event(HOOK_ON_LEVEL_INIT, on_level_init)
hook_event(HOOK_ON_HUD_RENDER, on_hud_render)
hook_event(HOOK_ON_OBJECT_RENDER, on_object_render)
hook_event(HOOK_BEFORE_MARIO_UPDATE, before_mario_update)
hook_event(HOOK_MARIO_UPDATE, mario_update)
hook_chat_command("virus", "[status|set N|speed N|pause|cure|hud|eventos] controla o VIRUS.EXE", on_virus_command)
