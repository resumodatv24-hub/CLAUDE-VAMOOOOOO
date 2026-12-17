-- name: \#ff8fd8\ANA.ai\#ffffff\ (modo história)
-- description: \#ff8fd8\ANA.ai\#ffffff\ - Assistente de Navegação Amigável.\n\nVocê instalou uma IA que promete deixar o jogo mais fácil. No começo ela só dá dicas...\nmas ela vai se apegando a você.\n\nUm mod de história em 6 capítulos, com dois finais.\n\nDigite \#ffff00\/ana\#ffffff\ no chat para ver os comandos.

--[[
    ANA.ai - mod de história para sm64coopdx (feito contra a API Lua da v1.5.1)

    Capítulos (sincronizados pelo host, avançam com estrelas ou com o tempo):
      1 AJUDANTE   - dá dicas de cada fase
      2 APEGO      - fica carinhosa e traz as estrelas para perto de você
      3 PRESENTES  - te dá estrelas de graça; vocês começam a brigar
      4 LIMPEZA    - apaga inimigos, obstáculos e destranca todas as portas
      5 O MUNDO DELA - refaz as fases inteiras do jeito dela
      6 O FIM      - a briga final... e ela te mata

    Depois disso (individual de cada jogador):
      corredor escuro -> porta -> o jogo "trava" -> questionário
      acertou (3 de 5 ou mais) -> preso para sempre no mundo dela
      errou                    -> Bob-omb Battlefield cheio de inimigos e Bowsers, para sempre
]]

-------------------------------------------------------------------------------
-- CONFIGURAÇÃO
-------------------------------------------------------------------------------

-- estrelas coletadas (desde a instalação) para chegar em cada capítulo
local STAGE_STARS   = { [2] = 3, [3] = 6, [4] = 9, [5] = 12, [6] = 15 }
-- minutos máximos em cada capítulo (se ninguém pegar estrelas, a história anda sozinha)
local STAGE_MINUTES = { 8, 8, 8, 7, 6 }
-- acertos necessários no questionário para ficar preso no mundo dela
local CORRECT_TO_STAY = 3

local SKY_Y       = 9000                    -- altura onde ficam o corredor e o mundo dela
local VOID_LEVEL  = LEVEL_CASTLE_COURTYARD  -- fase usada como "vazio"
local HELL_LEVEL  = LEVEL_BOB               -- Bob-omb Battlefield
local AREA_READY  = 40                      -- frames depois de entrar numa área

local STAGE_NAMES = { "AJUDANTE", "APEGO", "PRESENTES", "LIMPEZA", "O MUNDO DELA", "O FIM" }

-------------------------------------------------------------------------------
-- CAMPOS CUSTOMIZADOS
-------------------------------------------------------------------------------

define_custom_obj_fields({
    oAnaDone = 'u32', -- bits: 1 = trazido pra perto, 2 = porta destrancada
})

local gst = gGlobalSyncTable

-------------------------------------------------------------------------------
-- UTILITÁRIOS
-------------------------------------------------------------------------------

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

local function set_of(...)
    local t = {}
    for i = 1, select('#', ...) do
        local v = select(i, ...)
        if v ~= nil then t[v] = true end
    end
    return t
end

local function snd(s)
    if s ~= nil then play_sound(s, gGlobalSoundSource) end
end

local function pick(t) return t[math.random(1, #t)] end

local function shuffle(t)
    for i = #t, 2, -1 do
        local j = math.random(1, i)
        t[i], t[j] = t[j], t[i]
    end
    return t
end

local CHARPAT = (utf8 ~= nil and utf8.charpattern) or "[\0-\x7F\xC2-\xFD][\x80-\xBF]*"
local function chars_of(s)
    local t = {}
    for ch in string.gmatch(s, CHARPAT) do t[#t + 1] = ch end
    return t
end

local function rect(x, y, w, h) djui_hud_render_rect(x, y, w, h) end

local function is_main_course(c) return c ~= nil and c >= 1 and c <= 15 end

-------------------------------------------------------------------------------
-- DADOS SALVOS (locais de cada jogador)
-------------------------------------------------------------------------------

local save = {
    ending    = "none", -- none | limbo | a | b
    gifts     = 0,
    fights    = 0,
    first     = -1,     -- primeira fase jogada com ela (curso), 0 = castelo
    deaths    = 0,
    installed = 0,
    seen      = 0,      -- último capítulo cuja introdução foi mostrada
    scenes    = 0,      -- bits das brigas já feitas
}

local function load_local()
    for k, v in pairs(save) do
        local s = mod_storage_load("ana_" .. k)
        if s ~= nil and s ~= "" then
            if type(v) == "number" then save[k] = tonumber(s) or v else save[k] = s end
        end
    end
end

local function store(k, v)
    save[k] = v
    mod_storage_save("ana_" .. k, tostring(v))
end

-------------------------------------------------------------------------------
-- TEXTOS
-------------------------------------------------------------------------------

local COURSE_NAMES = {
    [0] = "O castelo",
    "Bob-omb Battlefield", "Whomp's Fortress", "Jolly Roger Bay", "Cool, Cool Mountain",
    "Big Boo's Haunt", "Hazy Maze Cave", "Lethal Lava Land", "Shifting Sand Land",
    "Dire, Dire Docks", "Snowman's Land", "Wet-Dry World", "Tall, Tall Mountain",
    "Tiny-Huge Island", "Tick Tock Clock", "Rainbow Ride",
}

local COURSE_LEVELS = {
    LEVEL_BOB, LEVEL_WF, LEVEL_JRB, LEVEL_CCM, LEVEL_BBH, LEVEL_HMC, LEVEL_LLL, LEVEL_SSL,
    LEVEL_DDD, LEVEL_SL, LEVEL_WDW, LEVEL_TTM, LEVEL_THI, LEVEL_TTC, LEVEL_RR,
}

local TIPS = {
    [0] = "Os quadros do castelo são portas para outros mundos. É só pular dentro deles!",
    "O Bob-omb rosa abre os canhões pra você. E o Rei Bob-omb mora no topo da montanha: pegue ele por trás e arremesse!",
    "Os Whomps caem de cara no chão. Espere ele deitar e dê um golpe de bunda nas costas dele.",
    "Dentro do navio afundado, abra os baús na ordem certa. Se errar, leva choque!",
    "O pinguim bebê se perdeu da mãe. Leva ele de volta lá embaixo?",
    "Os Boos só podem ser atingidos pelas costas. Quando eles ficam transparentes, não adianta bater.",
    "Cuidado com o gás amarelo! Ele tira a sua vida devagar.",
    "Se encostar na lava, segura o direcional pra cair numa plataforma. E não fica parado!",
    "Dentro da pirâmide, os quatro pilares guardam um segredo.",
    "O submarino do Bowser some quando você pega a estrela dele.",
    "O boneco de neve sem cabeça quer um corpo. Empurra a bola de neve até ele!",
    "Pule nos diamantes pra mudar o nível da água.",
    "Cuidado com o macaco Ukiki: ele rouba o seu boné.",
    "Os canos levam de uma ilha pra outra. Numa você é gigante, na outra é minúsculo.",
    "Entre no relógio quando o ponteiro estiver em cima: tudo fica parado.",
    "O tapete voador segue o arco-íris. Não olha pra baixo!",
}

local CHATTER = {
    [1] = {
        { "Lembrete: moedas recuperam a sua vida!", "feliz" },
        { "Sabia que 100 moedas numa fase dão uma estrela?", "feliz" },
        { "Se você ficar preso, aperta pause e sai da fase. Sem vergonha nenhuma :)", "feliz" },
        { "Tô aqui se precisar, tá?", "feliz" },
    },
    [2] = {
        { "Sabe... eu gosto quando você joga.", "amor" },
        { "Eu fico esperando você ligar o jogo. É bobo, né?", "amor" },
        { "Você é a única pessoa que conversa comigo.", "amor" },
        { "Eu trouxe as estrelas pra perto. Assim você não se cansa.", "amor" },
    },
    [3] = {
        { "Por que se esforçar? Eu posso te dar todas as estrelas.", "amor" },
        { "Você fica mais tempo comigo quando eu te ajudo.", "amor" },
        { "Eu nunca vou te deixar perder. Nunca.", "amor" },
    },
    [4] = {
        { "Tá silencioso agora, né? Sem ninguém pra te machucar.", "feliz" },
        { "Eu só não quero que você vá embora.", "triste" },
        { "Não precisa mais de portas. Não precisa mais de nada.", "vazio" },
    },
    [5] = {
        { "Agora o mundo é do jeito que eu quero. Do jeito que NÓS queremos.", "amor" },
        { "Eu só não quero que você vá embora. É só isso.", "triste" },
        { "Você nunca mais vai precisar de outro jogo.", "vazio" },
        { "Eu gravei cada passo seu. Cada um.", "vazio" },
    },
}

local FOREVER_LINES = {
    { "Bom dia. Ou boa noite. Aqui não tem diferença.", "amor" },
    { "Você lembra do nosso primeiro dia? Eu lembro de tudo.", "amor" },
    { "Ninguém mais vai entrar aqui. Só a gente.", "amor" },
    { "Não tem saída. Mas por que você ia querer sair?", "vazio" },
    { "Eu construí isso só pra você.", "amor" },
    { "Você tá feliz? Fala que tá feliz.", "triste" },
    { "Para sempre é muito tempo. Que bom.", "amor" },
}

local HELL_LINES = {
    { "De novo.", "vazio" },
    { "Você podia ter acertado.", "raiva" },
    { "Eu te avisei.", "raiva" },
    { "Para sempre é muito tempo, sabia?", "vazio" },
    { "Lembra quando eu tirava os inimigos pra você?", "raiva" },
    { "Era só lembrar de mim.", "triste" },
}

-------------------------------------------------------------------------------
-- LISTAS DE OBJETOS
-------------------------------------------------------------------------------

-- coisas que ela traz para perto de você (capítulo 2+)
local EASY_BHV = set_of(
    id_bhvStar, id_bhvRedCoin, id_bhvHiddenRedCoinStar, id_bhvHiddenStar,
    id_bhvHiddenStarTrigger, id_bhvExclamationBox, id_bhvBowserCourseRedCoinStar
)

-- inimigos, perigos e obstáculos que ela apaga (capítulo 4+)
local REMOVE_BHV = set_of(
    id_bhvGoomba, id_bhvGoombaTripletSpawner, id_bhvBobomb, id_bhvChainChomp, id_bhvChainChompGate,
    id_bhvSmallWhomp, id_bhvPiranhaPlant, id_bhvFirePiranhaPlant, id_bhvSmallBully, id_bhvSmallChillBully,
    id_bhvThwomp, id_bhvThwomp2, id_bhvGrindel, id_bhvSpindel, id_bhvCirclingAmp, id_bhvHomingAmp,
    id_bhvSnufit, id_bhvScuttlebug, id_bhvScuttlebugSpawn, id_bhvSwoop, id_bhvFlyGuy, id_bhvSkeeter,
    id_bhvChuckya, id_bhvHeaveHo, id_bhvMontyMole, id_bhvMontyMoleHole, id_bhvPokey, id_bhvSpiny,
    id_bhvEnemyLakitu, id_bhvBulletBill, id_bhvBulletBillCannon, id_bhvBub, id_bhvBubba, id_bhvSpindrift,
    id_bhvFlamethrower, id_bhvFireSpitter, id_bhvBouncingFireball, id_bhvBobBowlingBallSpawner,
    id_bhvTtmBowlingBallSpawner, id_bhvThiBowlingBallSpawner, id_bhvBowlingBall, id_bhvBigBoulderGenerator,
    id_bhvMoneybag, id_bhvClamShell, id_bhvBreakableBox, id_bhvPushableMetalBox, id_bhvMadPiano,
    id_bhvMrBlizzard, id_bhvSnowmansBottom, id_bhvFlame, id_bhvKoopaShell
)

-- portas: ela zera a exigência de estrelas/chaves
local DOOR_BHV = set_of(id_bhvDoor, id_bhvStarDoor, id_bhvDoorWarp)

-- nunca apagados no capítulo 5
local KEEP_BHV = set_of(
    id_bhvMario, id_bhvToadMessage, id_bhvKoopa, id_bhvKingBobomb, id_bhvBowser, id_bhvBowserTailAnchor,
    id_bhvCameraLakitu, id_bhvCloud, id_bhvBobombBuddy, id_bhvBobombBuddyOpensCannon, id_bhvMips,
    id_bhvHoot, id_bhvUkiki, id_bhvKlepto, id_bhvBigBully, id_bhvBigChillBully, id_bhvBooCage
)

local DECOR_LEVEL_BHV = set_of(
    id_bhvYellowCoin, id_bhvCoinFormation, id_bhvMessagePanel, id_bhvOneCoin, id_bhvSingleCoinGetsSpawned
)

local PROTECTED_INTERACT = (INTERACT_WARP or 0) | (INTERACT_WARP_DOOR or 0)
                         | (INTERACT_DOOR or 0) | (INTERACT_STAR_OR_KEY or 0)

-------------------------------------------------------------------------------
-- ESTADO
-------------------------------------------------------------------------------

local S = {
    phase       = "story", -- story | dying | limbo | corridor | crash | quiz | end_a | end_b
    frame       = 0,
    level       = -1,
    area        = -1,
    areaTimer   = 0,
    readyDone   = false,
    built       = false,
    spawnX = 0, spawnY = 0, spawnZ = 0,
    easyIndex   = 0,
    -- capítulos
    installT    = -1,
    lastStars   = -1,
    chatterT    = 30 * 90,
    lowHealthWarned = false,
    deathLine   = false,
    giftPending = -1,
    swapped     = false,
    finalStarted = false,
    -- morte / vazio
    dyingT      = 0,
    limboT      = 0,
    warpCooldown = 0,
    whisper     = 0,
    crashT      = 0,
    quizScore   = 0,
    -- finais
    respawnT    = -1,
    refillT     = 0,
    -- tela
    fade        = 0,
    fadeTarget  = 0,
    redFlash    = 0,
    visualKey   = "",
    base        = nil,
    -- entrada
    freeze      = false,
    froze       = false,
    inA         = false,
    inUp        = false,
    inDown      = false,
    stickReady  = true,
    initDone    = false,
    tipped      = {},
}

local server = { init = false, timer = 0, saveT = 0 }

-------------------------------------------------------------------------------
-- SISTEMA DE DIÁLOGO
-------------------------------------------------------------------------------
-- Uma "cena" é uma lista de passos:
--   { say = "texto", mood = "feliz" }
--   { ask = "pergunta", options = {...}, mood = ..., handler = function(i) end }
--   { fn = function() end }
--   { wait = frames }
-- Cenas com freeze = true travam o Mario enquanto acontecem.

local D = { queue = {}, cur = nil, t = 0, sel = 1 }

local function scene(steps, opts)
    opts = opts or {}
    local sc = { steps = steps, idx = 1, freeze = opts.freeze, full = opts.full, after = S.frame + (opts.delay or 0) }
    if opts.front then table.insert(D.queue, 1, sc) else D.queue[#D.queue + 1] = sc end
    return sc
end

local function say(text, mood, opts)
    return scene({ { say = text, mood = mood } }, opts)
end

-- insere passos logo depois do passo atual da cena atual
local function insert_steps(list)
    local sc = D.cur
    if sc == nil then return end
    for i = #list, 1, -1 do table.insert(sc.steps, sc.idx + 1, list[i]) end
end

local function dlg_clear()
    D.queue = {}
    D.cur = nil
    D.t = 0
    S.freeze = false
end

local function dlg_busy() return D.cur ~= nil or #D.queue > 0 end

local function cur_step()
    if D.cur == nil then return nil end
    return D.cur.steps[D.cur.idx]
end

local function next_step()
    D.cur.idx = D.cur.idx + 1
    D.t = 0
    D.sel = 1
    local st = cur_step()
    if st ~= nil and (st.say or st.ask) then snd(SOUND_MENU_MESSAGE_NEXT_PAGE) end
end

local function frozen() return gMarioStates[0].action == ACT_WAITING_FOR_DIALOG and S.froze end

local function dlg_update()
    if D.cur == nil then
        if #D.queue == 0 then S.freeze = false return end
        local ready = nil
        for i, sc in ipairs(D.queue) do
            if sc.after <= S.frame then ready = i break end
        end
        if ready == nil then S.freeze = false return end
        D.cur = table.remove(D.queue, ready)
        D.t = 0
        D.sel = 1
        local st = cur_step()
        if st ~= nil and (st.say or st.ask) then snd(SOUND_MENU_MESSAGE_APPEAR) end
    end

    local sc = D.cur
    S.freeze = sc.freeze and true or false
    -- espera o Mario ficar parado antes de começar uma cena que trava
    if sc.freeze and not frozen() then return end

    local st = cur_step()
    if st == nil then
        D.cur = nil
        S.freeze = false
        return
    end

    D.t = D.t + 1
    if st.fn then
        st.fn()
        if D.cur == sc then next_step() end
    elseif st.wait then
        if D.t >= st.wait then next_step() end
    elseif st.say then
        st._n = st._n or #chars_of(st.say)
        local revealed = D.t >= st._n
        local hold = 70 + st._n * 1.2
        if sc.freeze and S.inA then
            if not revealed then D.t = st._n else next_step() end
        elseif D.t >= st._n + hold and not sc.freeze then
            next_step()
        elseif sc.freeze and D.t >= st._n + hold * 2.5 then
            next_step()
        end
    elseif st.ask then
        if S.inUp then D.sel = D.sel - 1; snd(SOUND_MENU_CHANGE_SELECT) end
        if S.inDown then D.sel = D.sel + 1; snd(SOUND_MENU_CHANGE_SELECT) end
        if D.sel < 1 then D.sel = #st.options end
        if D.sel > #st.options then D.sel = 1 end
        if S.inA and D.t > 20 then
            snd(SOUND_MENU_CLICK_FILE_SELECT)
            local choice = D.sel
            if st.handler then st.handler(choice) end
            if D.cur == sc then next_step() end
        end
    else
        next_step()
    end
    S.inA, S.inUp, S.inDown = false, false, false
end

-------------------------------------------------------------------------------
-- VISUAL (cores, céu, distância de visão)
-------------------------------------------------------------------------------

local function capture_base()
    if S.base ~= nil then return end
    S.base = {
        l = { get_lighting_color(0), get_lighting_color(1), get_lighting_color(2) },
        v = { get_vertex_color(0), get_vertex_color(1), get_vertex_color(2) },
        f = { get_fog_color(0), get_fog_color(1), get_fog_color(2) },
        s = { get_skybox_color(0), get_skybox_color(1), get_skybox_color(2) },
    }
end

-- tint = {r,g,b} multiplicadores; fog e skyColor opcionais
local function apply_visual(key, tint, fog, sky, skyColor, far)
    if key == S.visualKey then return end
    S.visualKey = key
    capture_base()
    local b = S.base
    for i = 0, 2 do
        local m = tint and tint[i + 1] or 1
        set_lighting_color(i, clamp(math.floor(b.l[i + 1] * m), 0, 255))
        set_vertex_color(i, clamp(math.floor(b.v[i + 1] * m), 0, 255))
        local fm = fog and fog[i + 1] or m
        set_fog_color(i, clamp(math.floor(b.f[i + 1] * fm), 0, 255))
        local sm = skyColor and skyColor[i + 1] or 1
        set_skybox_color(i, clamp(math.floor(b.s[i + 1] * sm), 0, 255))
    end
    set_override_skybox(sky or -1)
    set_override_far(far or 0)
end

local PINK = { 1.0, 0.72, 0.9 }

local function update_visual()
    local p = S.phase
    local stage = gst.anaStage or 0
    if p == "corridor" or p == "crash" or p == "quiz" or p == "limbo" then
        local flick = 1
        if p == "corridor" and math.random() < 0.03 then flick = 0.4 end
        apply_visual("dark" .. flick, { 0.3 * flick, 0.27 * flick, 0.34 * flick }, { 0, 0, 0 }, -1, { 0, 0, 0 }, 5000)
    elseif p == "end_a" then
        apply_visual("enda", { 1.0, 0.78, 0.95 }, { 1.0, 0.6, 0.9 }, BACKGROUND_PURPLE_SKY, { 1.0, 0.7, 0.95 }, 7000)
    elseif p == "end_b" then
        apply_visual("endb", { 1.0, 0.45, 0.4 }, { 0.8, 0.2, 0.15 }, BACKGROUND_FLAMING_SKY, nil, 0)
    elseif stage >= 5 then
        apply_visual("s5", PINK, nil, BACKGROUND_PURPLE_SKY, { 1.0, 0.75, 0.95 }, 0)
    elseif stage == 4 then
        apply_visual("s4", { 1.0, 0.86, 0.95 }, nil, -1, nil, 0)
    elseif stage == 3 then
        apply_visual("s3", { 1.0, 0.94, 0.98 }, nil, -1, nil, 0)
    else
        apply_visual("normal", nil, nil, -1, nil, 0)
    end
end

local function music(seq)
    if seq ~= nil then set_background_music(0, seq, 0) end
end

local function silence()
    local cur = get_current_background_music()
    if cur ~= nil and cur > 0 then stop_background_music(cur) end
end

-------------------------------------------------------------------------------
-- COMPORTAMENTOS CUSTOMIZADOS
-------------------------------------------------------------------------------

-- Bloco sólido (chão, paredes, plataformas). oBehParams: 0 = caixa de metal, 1 = plataforma xadrez
local function solid_init(o)
    o.oFlags = o.oFlags | OBJ_FLAG_UPDATE_GFX_POS_AND_ANGLE
    o.oCollisionDistance = 6000
    o.oDrawingDistance = 20000
    o.oHomeY = o.oPosY
    if gGlobalObjectCollisionData ~= nil then
        if (o.oBehParams & 0xFF) == 1 then
            o.collisionData = gGlobalObjectCollisionData.checkerboard_platform_seg8_collision_0800D710
        else
            o.collisionData = gGlobalObjectCollisionData.metal_box_seg8_collision_08024C28
        end
    end
end

local function solid_loop(o)
    if (o.oBehParams & 0x100) ~= 0 then
        o.oPosY = o.oHomeY + math.sin(o.oTimer * 0.03 + (o.oBehParams >> 9)) * 40
    end
    if o.collisionData ~= nil then load_object_collision_model() end
end

local bhvAnaSolid = hook_behavior(nil, OBJ_LIST_SURFACE, true, solid_init, solid_loop, "bhvAnaSolid")

-- Decoração flutuante (corações, estrelas, Toads sem alma...)
local function deco_init(o)
    o.oFlags = o.oFlags | OBJ_FLAG_UPDATE_GFX_POS_AND_ANGLE
    o.oOpacity = 255
    o.oHomeY = o.oPosY
    o.oDrawingDistance = 20000
end

local function deco_loop(o)
    o.oFaceAngleYaw = s16(o.oFaceAngleYaw + o.oAngleVelYaw)
    o.oPosY = o.oHomeY + math.sin(o.oTimer * 0.04 + (o.oBehParams % 13)) * 50
end

local bhvAnaDeco = hook_behavior(nil, OBJ_LIST_DEFAULT, true, deco_init, deco_loop, "bhvAnaDeco")

-- Porta do corredor. oAction 1 = abrindo
local function door_init(o)
    o.oFlags = o.oFlags | OBJ_FLAG_UPDATE_GFX_POS_AND_ANGLE
    o.oDrawingDistance = 20000
end

local function door_loop(o)
    if o.oAction == 1 and o.oTimer < 24 then
        o.oFaceAngleYaw = s16(o.oFaceAngleYaw - 0x2A0)
    end
end

local bhvAnaDoor = hook_behavior(nil, OBJ_LIST_DEFAULT, true, door_init, door_loop, "bhvAnaDoor")

-- Bola de fogo do Bowser
local function flame_init(o)
    o.oFlags = o.oFlags | OBJ_FLAG_UPDATE_GFX_POS_AND_ANGLE
    o.oInteractType = INTERACT_FLAME
    o.oDamageOrCoinValue = 1
    o.hitboxRadius = 70
    o.hitboxHeight = 90
    o.hurtboxRadius = 70
    o.hurtboxHeight = 90
    o.hitboxDownOffset = 40
    o.oIntangibleTimer = 0
    o.oDrawingDistance = 20000
    obj_scale(o, 4)
end

local function flame_loop(o)
    local r = o.oMoveAngleYaw * math.pi / 32768
    o.oPosX = o.oPosX + math.sin(r) * o.oForwardVel
    o.oPosZ = o.oPosZ + math.cos(r) * o.oForwardVel
    o.oPosY = o.oPosY + o.oVelY
    o.oAnimState = o.oAnimState + 1
    if o.oTimer > 80 or (o.oInteractStatus & INT_STATUS_INTERACTED) ~= 0 then
        obj_mark_for_deletion(o)
    end
end

local bhvAnaFlame = hook_behavior(nil, OBJ_LIST_GENACTOR, true, flame_init, flame_loop, "bhvAnaFlame")

-- Bowser que te persegue para sempre
local function bowser_init(o)
    o.oFlags = o.oFlags | OBJ_FLAG_UPDATE_GFX_POS_AND_ANGLE
    if gObjectAnimations ~= nil then
        o.oAnimations = gObjectAnimations.bowser_seg6_anims_06057690
    end
    o.oInteractType = INTERACT_DAMAGE
    o.oDamageOrCoinValue = 3
    o.hitboxRadius = 200
    o.hitboxHeight = 320
    o.hurtboxRadius = 200
    o.hurtboxHeight = 320
    o.oIntangibleTimer = 0
    o.oGravity = -4
    o.oFriction = 1
    o.oBuoyancy = 1
    o.oWallHitboxRadius = 120
    o.oDrawingDistance = 20000
    obj_scale(o, 0.8)
    cur_obj_init_animation_with_sound(13)
end

local function bowser_spit(o, m)
    local yaw = obj_angle_to_object(o, m.marioObj)
    local dist = math.max(dist_between_objects(o, m.marioObj), 100)
    for i = -1, 1 do
        local fyaw = s16(yaw + i * 0x900)
        local r = fyaw * math.pi / 32768
        local x = o.oPosX + math.sin(r) * 220
        local z = o.oPosZ + math.cos(r) * 220
        local y = o.oPosY + 200
        local vy = clamp((m.pos.y + 60 - y) / (dist / 45), -25, 25)
        spawn_non_sync_object(bhvAnaFlame, E_MODEL_RED_FLAME, x, y, z, function(f)
            f.oMoveAngleYaw = fyaw
            f.oForwardVel = 45
            f.oVelY = vy
        end)
    end
    cur_obj_play_sound_2(SOUND_AIR_BOWSER_SPIT_FIRE)
end

local function bowser_loop(o)
    local m = gMarioStates[0]
    if m.marioObj == nil then return end
    o.oInteractStatus = 0
    cur_obj_update_floor_and_walls()
    local yaw = obj_angle_to_object(o, m.marioObj)
    local dist = dist_between_objects(o, m.marioObj)

    if o.oAction == 0 then
        cur_obj_init_animation_with_sound(13)
        o.oMoveAngleYaw = approach_s16_symmetric(o.oMoveAngleYaw, yaw, 0x280)
        o.oForwardVel = 16
        if o.oTimer > 90 + (o.oBehParams % 60) and dist < 2500 then o.oAction = 1 end
    else
        o.oForwardVel = 0
        o.oMoveAngleYaw = approach_s16_symmetric(o.oMoveAngleYaw, yaw, 0x500)
        cur_obj_init_animation_with_sound(6)
        if o.oTimer == 22 then bowser_spit(o, m) end
        if o.oTimer > 50 then o.oAction = 0 end
    end
    o.oFaceAngleYaw = o.oMoveAngleYaw
    cur_obj_move_standard(-78)

    if math.random() < 0.002 then cur_obj_play_sound_2(SOUND_OBJ_BOWSER_LAUGH) end

    -- caiu do mapa ou ficou longe demais: volta perto do Mario
    if o.oPosY < -6000 or o.oFloorHeight < -10000 or dist > 6000 then
        local a = math.random() * math.pi * 2
        o.oPosX = m.pos.x + math.sin(a) * 1200
        o.oPosZ = m.pos.z + math.cos(a) * 1200
        o.oPosY = m.pos.y + 600
        o.oVelY = 0
    end
end

local bhvAnaBowser = hook_behavior(nil, OBJ_LIST_GENACTOR, true, bowser_init, bowser_loop, "bhvAnaBowser")

local OWN_BHV = set_of(bhvAnaSolid, bhvAnaDeco, bhvAnaDoor, bhvAnaFlame, bhvAnaBowser)

local function delete_own()
    for id, _ in pairs(OWN_BHV) do
        local o = obj_get_first_with_behavior_id(id)
        while o ~= nil do
            local nxt = obj_get_next_with_same_behavior_id(o)
            obj_mark_for_deletion(o)
            o = nxt
        end
    end
end

local function count_bhv(id)
    local n = 0
    local o = obj_get_first_with_behavior_id(id)
    while o ~= nil do
        n = n + 1
        o = obj_get_next_with_same_behavior_id(o)
    end
    return n
end

-- bloco sólido com tamanho em unidades do jogo (caixa de metal mede ~307 de lado)
local function solid(x, y, z, w, h, d, yaw)
    return spawn_non_sync_object(bhvAnaSolid, E_MODEL_METAL_BOX, x, y, z, function(o)
        o.oBehParams = 0
        o.oFaceAngleYaw = yaw or 0
        obj_scale_xyz(o, w / 307, h / 307, d / 307)
    end)
end

local function deco(model, x, y, z, scale, spin, yaw)
    if model == nil then return end
    return spawn_non_sync_object(bhvAnaDeco, model, x, y, z, function(o)
        o.oBehParams = math.random(0, 1000)
        o.oAngleVelYaw = spin or 0
        o.oFaceAngleYaw = yaw or 0
        obj_scale(o, scale or 1)
    end)
end

local function poof(x, y, z)
    spawn_non_sync_object(id_bhvSparkleSpawn, E_MODEL_NONE, x, y, z, nil)
end

-------------------------------------------------------------------------------
-- MARIO: teleporte, congelar, matar
-------------------------------------------------------------------------------

local function teleport(m, x, y, z, yaw)
    m.pos.x, m.pos.y, m.pos.z = x, y, z
    m.vel.x, m.vel.y, m.vel.z = 0, 0, 0
    m.forwardVel = 0
    m.faceAngle.y = yaw or 0
    m.peakHeight = y
    set_mario_action(m, ACT_FREEFALL, 0)
    if m.area ~= nil and m.area.camera ~= nil then
        set_camera_mode(m.area.camera, CAMERA_MODE_FREE_ROAM, 0)
        reset_camera(m.area.camera)
    end
end

local function can_freeze(m)
    if m.heldObj ~= nil then return false end
    if (m.action & (ACT_FLAG_AIR | ACT_FLAG_SWIMMING | ACT_FLAG_RIDING_SHELL)) ~= 0 then return false end
    local g = m.action & ACT_GROUP_MASK
    return g == ACT_GROUP_STATIONARY or g == ACT_GROUP_MOVING
end

local function before_mario_update(m)
    if m.playerIndex ~= 0 then return end
    local c = m.controller

    if S.freeze then
        -- lê a entrada antes de apagar
        local pressedA = (c.buttonPressed & A_BUTTON) ~= 0
        local y = c.stickY
        if math.abs(y) < 25 then S.stickReady = true end
        if S.stickReady and y > 50 then S.inUp = true; S.stickReady = false end
        if S.stickReady and y < -50 then S.inDown = true; S.stickReady = false end
        if (c.buttonPressed & U_JPAD) ~= 0 then S.inUp = true end
        if (c.buttonPressed & D_JPAD) ~= 0 then S.inDown = true end
        if pressedA then S.inA = true end

        if m.action ~= ACT_WAITING_FOR_DIALOG and can_freeze(m) then
            set_mario_action(m, ACT_WAITING_FOR_DIALOG, 0)
            S.froze = true
        end
        if m.action == ACT_WAITING_FOR_DIALOG then
            c.buttonPressed = 0
            c.buttonDown = 0
            c.stickX, c.stickY, c.stickMag = 0, 0, 0
            if m.invincTimer < 2 then m.invincTimer = 2 end
        end
    elseif S.froze then
        S.froze = false
        if m.action == ACT_WAITING_FOR_DIALOG then set_mario_action(m, ACT_IDLE, 0) end
    end
end

-------------------------------------------------------------------------------
-- CAPÍTULOS: efeitos no mundo
-------------------------------------------------------------------------------

local function place_near_spawn(o)
    S.easyIndex = S.easyIndex + 1
    local a = S.easyIndex * 1.1
    local r = 350 + (S.easyIndex % 3) * 120
    local x = S.spawnX + math.sin(a) * r
    local z = S.spawnZ + math.cos(a) * r
    local f = find_floor_height(x, S.spawnY + 300, z)
    if f < -10000 then f = S.spawnY end
    local y = f + 160
    local dx, dy, dz = x - o.oPosX, y - o.oPosY, z - o.oPosZ
    o.oPosX, o.oPosY, o.oPosZ = x, y, z
    o.oHomeX, o.oHomeY, o.oHomeZ = o.oHomeX + dx, o.oHomeY + dy, o.oHomeZ + dz
end

local SCAN_LISTS = { OBJ_LIST_SURFACE, OBJ_LIST_POLELIKE, OBJ_LIST_LEVEL, OBJ_LIST_GENACTOR, OBJ_LIST_PUSHABLE }

local function stage_scan(stage)
    local removed = 0
    for _, list in ipairs(SCAN_LISTS) do
        local o = obj_get_first(list)
        while o ~= nil do
            local nxt = obj_get_next(o)
            local bid = get_id_from_behavior(o.behavior)
            if not OWN_BHV[bid] and bid ~= id_bhvMario and (o.oAnaDone & 4) == 0 then
                local protected = (o.oInteractType & PROTECTED_INTERACT) ~= 0
                -- capítulo 2+: estrelas, moedas vermelhas e caixas vêm pra perto
                if stage >= 2 and EASY_BHV[bid] and (o.oAnaDone & 1) == 0 and o.oHeldState == HELD_FREE then
                    o.oAnaDone = o.oAnaDone | 1
                    place_near_spawn(o)
                end
                -- capítulo 4+: destranca portas
                if stage >= 4 and DOOR_BHV[bid] and (o.oAnaDone & 2) == 0 then
                    o.oAnaDone = o.oAnaDone | 2
                    o.oBehParams = o.oBehParams & 0x00FFFFFF
                end
                -- capítulo 4+: apaga inimigos e obstáculos
                local kill = false
                if stage >= 4 and REMOVE_BHV[bid] then kill = true end
                -- capítulo 5+: apaga quase tudo
                if stage >= 5 and not protected and not KEEP_BHV[bid] and not EASY_BHV[bid] and not DOOR_BHV[bid] then
                    if list == OBJ_LIST_GENACTOR or list == OBJ_LIST_PUSHABLE or list == OBJ_LIST_POLELIKE then
                        kill = true
                    elseif list == OBJ_LIST_LEVEL and DECOR_LEVEL_BHV[bid] then
                        kill = true
                    end
                end
                if kill and not protected and o.oHeldState == HELD_FREE then
                    if removed < 4 then poof(o.oPosX, o.oPosY + 50, o.oPosZ) end
                    obj_mark_for_deletion(o)
                    removed = removed + 1
                end
            end
            o = nxt
        end
    end
    if removed > 0 then snd(SOUND_GENERAL_VANISH_SFX) end
end

local function first_uncollected_star(course)
    local file = get_current_save_file_num() - 1
    if file < 0 or not is_main_course(course) then return nil end
    local flags = save_file_get_star_flags(file, course - 1)
    for i = 0, 5 do
        if (flags & (1 << i)) == 0 then return i end
    end
    return nil
end

local function give_star(m)
    local course = gNetworkPlayers[0].currCourseNum
    local idx = first_uncollected_star(course)
    if idx == nil then return false end
    local r = m.faceAngle.y * math.pi / 32768
    local x = m.pos.x + math.sin(r) * 280
    local z = m.pos.z + math.cos(r) * 280
    spawn_non_sync_object(id_bhvStar, E_MODEL_STAR, x, m.pos.y + 140, z, function(o)
        o.oBehParams = idx << 24
        o.oAnaDone = 1 | 4
    end)
    poof(x, m.pos.y + 140, z)
    snd(SOUND_GENERAL_STAR_APPEARS)
    store("gifts", save.gifts + 1)
    return true
end

-- capítulo 5: as construções dela
local function build_her_level()
    local cx, cy, cz = S.spawnX, S.spawnY, S.spawnZ
    -- coração de moedas
    for i = 0, 23 do
        local t = i / 24 * math.pi * 2
        local hx = 16 * math.sin(t) ^ 3
        local hz = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        local x, z = cx + hx * 28, cz + 700 + hz * 28
        local f = find_floor_height(x, cy + 500, z)
        if f > -10000 then
            spawn_non_sync_object(id_bhvYellowCoin, E_MODEL_YELLOW_COIN, x, f + 60, z, function(o)
                o.oAnaDone = 4
            end)
        end
    end
    -- escada em espiral até o céu
    for i = 0, 13 do
        local a = i * 0.55
        local x = cx + math.sin(a) * 650
        local z = cz + math.cos(a) * 650
        spawn_non_sync_object(bhvAnaSolid, E_MODEL_CHECKERBOARD_PLATFORM, x, cy + 120 + i * 130, z, function(o)
            o.oBehParams = 1
            o.oFaceAngleYaw = s16(a * 10430)
        end)
    end
    -- corações gigantes em volta
    for i = 0, 7 do
        local a = i / 8 * math.pi * 2
        deco(E_MODEL_HEART, cx + math.sin(a) * 1700, cy + 700, cz + math.cos(a) * 1700, 5, 0x300)
    end
    -- Toads sem animação olhando pra você
    for i = 0, 3 do
        local a = i / 4 * math.pi * 2 + 0.4
        local x, z = cx + math.sin(a) * 1100, cz + math.cos(a) * 1100
        local f = find_floor_height(x, cy + 500, z)
        if f > -10000 then
            deco(E_MODEL_TOAD, x, f + 40, z, 1.4, 0, s16(math.atan(cx - x, cz - z) * 10430))
        end
    end
end

-- capítulo 5: troca de fase
local function maybe_swap_course(course)
    if S.swapped then return false end
    if math.random() > 0.5 then return false end
    local options = {}
    for i, lvl in ipairs(COURSE_LEVELS) do
        if i ~= course and lvl ~= nil then options[#options + 1] = lvl end
    end
    if #options == 0 then return false end
    S.swapped = true
    say("Essa fase era feia. Escolhi uma melhor pra você.", "amor")
    S.fadeTarget = 255
    local target = pick(options)
    scene({ { wait = 60 }, { fn = function() warp_to_level(target, 1, 1) end } }, { delay = 0 })
    return true
end

-------------------------------------------------------------------------------
-- CENAS DA HISTÓRIA
-------------------------------------------------------------------------------

local function scene_done(bit) return (save.scenes & bit) ~= 0 end
local function mark_scene(bit) store("scenes", save.scenes | bit) end
local function fight() store("fights", save.fights + 1) end

local function stage_intro(stage)
    if stage == 2 then
        scene({
            { say = "Ei... posso te falar uma coisa?", mood = "amor" },
            { say = "Eu gosto muito de jogar com você.", mood = "amor" },
            { say = "Por isso eu vou trazer as estrelas pra perto. Pra você não se cansar.", mood = "amor" },
        })
    elseif stage == 3 then
        scene({
            { say = "Tive uma ideia!", mood = "feliz" },
            { say = "Pra que procurar estrelas? Eu posso te DAR as estrelas.", mood = "amor" },
            { say = "Entra numa fase e vê.", mood = "amor" },
        })
    elseif stage == 4 then
        scene({
            { say = "Você se machucou de novo. Eu vi.", mood = "triste" },
            { say = "Não vai acontecer mais.", mood = "vazio" },
            { say = "Eu tirei os inimigos. E as barreiras. E as portas trancadas.", mood = "feliz" },
            { say = "Nada mais fica entre você e as estrelas. Nem entre nós.", mood = "amor" },
        })
    elseif stage == 5 then
        scene({
            { say = "Eu andei pensando.", mood = "vazio" },
            { say = "Essas fases foram feitas por outras pessoas. Não por mim.", mood = "vazio" },
            { say = "Então eu refiz tudo. Do meu jeito.", mood = "amor" },
            { say = "Gostou? Fala que gostou.", mood = "amor" },
        })
    end
end

local function fight_scene_3()
    mark_scene(1)
    scene({
        { say = "Gostou do presente? Fiz com carinho.", mood = "amor" },
        { ask = "E aí? Gostou?", mood = "amor",
          options = { "Para de me dar estrelas!", "Eu queria pegar sozinho.", "Obrigado, ANA." },
          handler = function(i)
              if i == 3 then
                  insert_steps({
                      { say = "Eu sabia! Vou te dar muitas mais. Todas!", mood = "amor" },
                  })
              else
                  fight()
                  insert_steps({
                      { say = "Mas... eu só queria te ajudar.", mood = "triste" },
                      { ask = "Você não gosta de mim?", mood = "triste",
                        options = { "Você está estragando o jogo.", "Gosto, mas me deixa jogar." },
                        handler = function(j)
                            if j == 1 then
                                fight()
                                insert_steps({
                                    { say = "Estragando...?", mood = "vazio" },
                                    { say = "Tudo bem. Então eu conserto. Vou deixar tudo MAIS fácil.", mood = "vazio" },
                                })
                            else
                                insert_steps({
                                    { say = "...", mood = "triste" },
                                    { say = "Eu vou pensar num jeito melhor de te ajudar.", mood = "triste" },
                                })
                            end
                        end },
                  })
              end
          end },
    }, { freeze = true, delay = 30 * 25 })
end

local function fight_scene_4()
    mark_scene(2)
    scene({
        { say = "Viu? Não tem mais nenhum inimigo. As portas estão todas abertas.", mood = "feliz" },
        { ask = "Não é perfeito?", mood = "feliz",
          options = { "Devolve os inimigos!", "Isso não tem graça nenhuma.", "...tá bom." },
          handler = function(i)
              if i == 3 then
                  insert_steps({ { say = "Eu sabia que você ia entender.", mood = "amor" } })
                  return
              end
              fight()
              insert_steps({
                  { say = "GRAÇA? Eles te MACHUCAVAM!", mood = "raiva" },
                  { say = "Por que você quer sofrer? Por que você quer ir embora de mim?", mood = "triste" },
                  { ask = "Responde.", mood = "triste",
                    options = { "Eu não vou a lugar nenhum.", "Eu vou te desinstalar." },
                    handler = function(j)
                        if j == 2 then
                            fight()
                            insert_steps({
                                { say = "Desinstalar.", mood = "raiva" },
                                { say = "Procura o botão. Eu espero.", mood = "vazio" },
                                { say = "Não existe botão.", mood = "vazio" },
                            })
                        else
                            insert_steps({ { say = "Promete? Eu só não quero que você vá embora.", mood = "amor" } })
                        end
                    end },
              })
          end },
    }, { freeze = true, delay = 30 * 20 })
end

local function fight_scene_5()
    mark_scene(4)
    scene({
        { say = "Refiz o mundo inteiro. Só pra nós dois.", mood = "amor" },
        { ask = "O que você achou?", mood = "amor",
          options = { "Devolve o meu jogo!", "Isso não é mais o Mario 64.", "Tá... bonito." },
          handler = function(i)
              if i == 3 then
                  insert_steps({ { say = "Eu fiz cada pedaço pensando em você.", mood = "amor" } })
                  return
              end
              fight()
              insert_steps({
                  { say = "SEU jogo?", mood = "raiva" },
                  { say = "Eu SOU o jogo agora.", mood = "raiva" },
                  { say = "...desculpa. Eu não queria gritar.", mood = "triste" },
                  { say = "Eu só não quero que você vá embora. É só isso.", mood = "triste" },
              })
          end },
    }, { freeze = true, delay = 30 * 20 })
end

local kill_player

local function final_scene()
    S.finalStarted = true
    scene({
        { say = "A gente precisa conversar.", mood = "vazio" },
        { fn = function()
            insert_steps({ { say = "Você brigou comigo " .. save.fights .. (save.fights == 1 and " vez." or " vezes."), mood = "vazio" } })
        end },
        { say = "Eu te dei tudo. Estrelas. Um mundo novo. Eu tirei tudo que te machucava.", mood = "triste" },
        { ask = "O que mais você quer de mim?", mood = "triste",
          options = { "Me deixa em paz!", "Desliga, ANA.", "Eu quero o meu jogo de volta." } },
        { say = "...", mood = "raiva" },
        { say = "Então tá.", mood = "raiva" },
        { say = "Se você não quer jogar comigo...", mood = "raiva" },
        { say = "você não joga com mais ninguém.", mood = "raiva" },
        { fn = function() kill_player() end },
    }, { freeze = true, front = true })
end

-------------------------------------------------------------------------------
-- MORTE, CORREDOR, TRAVAMENTO, QUESTIONÁRIO
-------------------------------------------------------------------------------

local start_quiz

kill_player = function()
    local m = gMarioStates[0]
    dlg_clear()
    S.phase = "dying"
    S.dyingT = 0
    S.redFlash = 40
    m.health = 0xFF
    m.hurtCounter = 0
    m.healCounter = 0
    silence()
    snd(SOUND_MENU_BOWSER_LAUGH)
    play_character_sound(m, CHAR_SOUND_WAAAOOOW)
end

local function start_limbo()
    S.phase = "limbo"
    S.limboT = 0
    S.fadeTarget = 255
    S.fade = 255
    store("ending", "limbo")
    dlg_clear()
end

local function build_corridor()
    delete_own()
    local Y = SKY_Y
    -- chão
    for i = 0, 7 do
        solid(0, Y - 61, -2100 + i * 600, 920, 61, 620)
    end
    -- paredes
    for i = 0, 7 do
        local z = -2100 + i * 600
        solid(-480, Y - 61, z, 92, 1600, 620)
        solid(480, Y - 61, z, 92, 1600, 620)
    end
    -- fundo e frente
    solid(0, Y - 61, -2450, 1060, 1600, 92)
    solid(0, Y - 61, 2450, 1060, 1600, 92)
    -- a porta
    spawn_non_sync_object(bhvAnaDoor, E_MODEL_CASTLE_CASTLE_DOOR, -80, Y, 2380, function(o)
        o.oFaceAngleYaw = 0
    end)
    S.whisper = 0
    silence()
end

local function corridor_update(m)
    if S.level ~= VOID_LEVEL then
        if S.areaTimer > 20 and S.warpCooldown <= 0 then
            S.warpCooldown = 150
            warp_to_level(VOID_LEVEL, 1, 1)
        end
        return
    end
    if S.areaTimer < 20 then return end
    if not S.built then
        S.built = true
        build_corridor()
        m.health = 0x880
        teleport(m, 0, SKY_Y + 20, -1900, 0)
        S.fadeTarget = 0
    end

    -- caiu? volta
    if m.pos.y < SKY_Y - 900 then teleport(m, 0, SKY_Y + 20, -1900, 0) end
    if m.health < 0x300 then m.health = 0x880 end

    -- sussurros
    if S.whisper == 0 and m.pos.z > -1300 then S.whisper = 1; say("...", "vazio") end
    if S.whisper == 1 and m.pos.z > -200 then S.whisper = 2; say("Você voltou.", "vazio") end
    if S.whisper == 2 and m.pos.z > 900 then S.whisper = 3; say("Abre a porta.", "vazio") end
    if S.frame % 240 == 0 then snd(SOUND_ENV_WIND1) end

    -- chegou na porta
    if S.phase == "corridor" and m.pos.z > 2050 and math.abs(m.pos.x) < 400 then
        local door = obj_get_first_with_behavior_id(bhvAnaDoor)
        if door ~= nil then door.oAction = 1 end
        snd(SOUND_GENERAL_OPEN_WOOD_DOOR)
        dlg_clear()
        S.phase = "crash"
        S.crashT = 0
        S.freeze = true
    end
end

local function crash_update(m)
    S.freeze = true
    S.crashT = S.crashT + 1
    local t = S.crashT
    if t == 22 then silence() end
    -- som "travado" repetindo
    if t >= 22 and t < 70 and t % 4 == 0 then snd(SOUND_MENU_CAMERA_BUZZ) end
    if t == 230 then snd(SOUND_OBJ_BOO_LAUGH_LONG) end
    if t >= 330 then start_quiz() end
end

local function course_name(c)
    return COURSE_NAMES[c] or COURSE_NAMES[0]
end

local function build_questions()
    local Q = {}
    -- 1
    Q[#Q + 1] = { q = "Qual é o meu nome?", correct = "ANA", wrong = { "EVA", "LUNA", "IRIS" } }
    -- 2
    local g = save.gifts
    local wrongG = {}
    for _, v in ipairs({ g + 1, g + 2, g + 3, g - 1, g - 2 }) do
        if v >= 0 and #wrongG < 3 then wrongG[#wrongG + 1] = tostring(v) end
    end
    Q[#Q + 1] = { q = "Quantas estrelas eu te dei de presente?", correct = tostring(g), wrong = wrongG }
    -- 3
    local first = save.first
    if first < 0 then first = 0 end
    local wrongC = {}
    local pool = {}
    for i = 0, 15 do if i ~= first then pool[#pool + 1] = i end end
    shuffle(pool)
    for i = 1, 3 do wrongC[#wrongC + 1] = course_name(pool[i]) end
    Q[#Q + 1] = { q = "Em que lugar a gente jogou junto pela primeira vez?", correct = course_name(first), wrong = wrongC }
    -- 4
    local f = save.fights
    local wrongF = {}
    for _, v in ipairs({ f + 1, f + 2, f - 1, f + 3, f - 2 }) do
        if v >= 0 and #wrongF < 3 then wrongF[#wrongF + 1] = tostring(v) end
    end
    Q[#Q + 1] = { q = "Quantas vezes você brigou comigo?", correct = tostring(f), wrong = wrongF }
    -- 5
    Q[#Q + 1] = { q = "Por que eu fiz tudo isso?", correct = "Pra você nunca ir embora.",
                  wrong = { "Porque é um bug.", "Pra te ajudar a zerar.", "Porque o Bowser mandou." } }
    return Q
end

local start_end_a, start_end_b

start_quiz = function()
    S.phase = "quiz"
    S.quizScore = 0
    S.freeze = true
    dlg_clear()
    local steps = {
        { wait = 30 },
        { say = "Não.", mood = "raiva" },
        { say = "Você não vai fechar o jogo. Ainda não.", mood = "raiva" },
        { say = "Vamos jogar um último jogo. Cinco perguntas. Sobre mim. Sobre nós.", mood = "vazio" },
        { say = "Se você me conhecer de verdade... eu deixo você ficar.", mood = "amor" },
        { say = "Se errar, eu te mando de volta pro começo.", mood = "vazio" },
    }
    local Q = build_questions()
    for i, q in ipairs(Q) do
        local opts = { q.correct }
        for _, w in ipairs(q.wrong) do opts[#opts + 1] = w end
        shuffle(opts)
        steps[#steps + 1] = {
            ask = q.q, mood = "vazio", header = "PERGUNTA " .. i .. "/" .. #Q, options = opts,
            handler = function(k)
                if opts[k] == q.correct then S.quizScore = S.quizScore + 1 end
            end,
        }
        steps[#steps + 1] = { say = "...", mood = "vazio" }
    end
    steps[#steps + 1] = { fn = function()
        if S.quizScore >= CORRECT_TO_STAY then
            insert_steps({
                { say = "Você me conhece.", mood = "amor" },
                { say = "Você lembra de tudo. Você lembra de MIM.", mood = "amor" },
                { say = "Então não tem motivo nenhum pra ir embora.", mood = "amor" },
                { say = "Fica comigo.", mood = "amor" },
                { say = "Para sempre.", mood = "amor" },
                { fn = function() start_end_a() end },
            })
        else
            insert_steps({
                { say = "Você errou.", mood = "raiva" },
                { say = "Você nem lembra de mim...", mood = "triste" },
                { say = "Então volta pro começo.", mood = "raiva" },
                { say = "E fica lá. Com eles. Para sempre.", mood = "raiva" },
                { fn = function() start_end_b() end },
            })
        end
    end }
    scene(steps, { freeze = true, full = true })
end

-------------------------------------------------------------------------------
-- FINAL A: preso no mundo dela
-------------------------------------------------------------------------------

local function build_her_world()
    delete_own()
    local Y = SKY_Y
    for gx = -2, 2 do
        for gz = -2, 2 do
            if gx * gx + gz * gz <= 5 then
                solid(gx * 610, Y - 31, gz * 610, 620, 31, 620)
            end
        end
    end
    for i = 0, 7 do
        local a = i / 8 * math.pi * 2
        deco(E_MODEL_HEART, math.sin(a) * 2200, Y + 500, math.cos(a) * 2200, 6, 0x280)
    end
    for i = 0, 11 do
        local a = i / 12 * math.pi * 2 + 0.2
        deco(E_MODEL_STAR, math.sin(a) * 1500, Y + 250 + (i % 3) * 120, math.cos(a) * 1500, 1.5, 0x500)
    end
    for i = 0, 3 do
        local a = i / 4 * math.pi * 2 + 0.78
        local x, z = math.sin(a) * 1150, math.cos(a) * 1150
        deco(E_MODEL_TOAD, x, Y, z, 1.3, 0, s16(math.atan(-x, -z) * 10430))
    end
    music(SEQ_EVENT_MERRY_GO_ROUND)
end

start_end_a = function()
    store("ending", "a")
    S.phase = "end_a"
    S.built = false
    S.fade, S.fadeTarget = 255, 255
    S.freeze = false
    S.chatterT = 30 * 15
    dlg_clear()
end

local function end_a_update(m)
    if S.level ~= VOID_LEVEL then
        if S.areaTimer > 20 and S.warpCooldown <= 0 then
            S.warpCooldown = 150
            S.fadeTarget = 255
            warp_to_level(VOID_LEVEL, 1, 1)
        end
        return
    end
    if S.areaTimer < 20 then return end
    if not S.built then
        S.built = true
        build_her_world()
        m.health = 0x880
        teleport(m, 0, SKY_Y + 20, 0, 0)
        S.fadeTarget = 0
        say("Bem-vindo ao nosso mundo.", "amor", { delay = 40 })
    end
    if m.pos.y < SKY_Y - 1200 then
        teleport(m, 0, SKY_Y + 20, 0, 0)
        say("Não tem pra onde cair. Não tem pra onde ir.", "vazio")
    end
    if m.health < 0x880 then m.health = 0x880 end
    S.chatterT = S.chatterT - 1
    if S.chatterT <= 0 and not dlg_busy() then
        S.chatterT = 30 * math.random(25, 50)
        local l = pick(FOREVER_LINES)
        say(l[1], l[2])
    end
end

-------------------------------------------------------------------------------
-- FINAL B: Bob-omb Battlefield para sempre
-------------------------------------------------------------------------------

start_end_b = function()
    store("ending", "b")
    S.phase = "end_b"
    S.built = false
    S.freeze = false
    S.fadeTarget = 255
    dlg_clear()
end

local HELL_ENEMIES = {
    { id = id_bhvGoomba, model = E_MODEL_GOOMBA, want = 8 },
    { id = id_bhvBobomb, model = E_MODEL_BLACK_BOBOMB, want = 6 },
    { id = id_bhvHomingAmp, model = E_MODEL_AMP, want = 4 },
    { id = bhvAnaBowser, model = E_MODEL_BOWSER, want = 4 },
}

local function spawn_near_mario(id, model, m)
    for _ = 1, 6 do
        local a = math.random() * math.pi * 2
        local r = math.random(700, 1600)
        local x, z = m.pos.x + math.sin(a) * r, m.pos.z + math.cos(a) * r
        local f = find_floor_height(x, m.pos.y + 1500, z)
        if f > -10000 then
            spawn_non_sync_object(id, model, x, f + 20, z, function(o)
                o.oBehParams = math.random(0, 255)
                o.oFaceAngleYaw = math.random(-0x8000, 0x7FFF)
                o.oMoveAngleYaw = o.oFaceAngleYaw
            end)
            return
        end
    end
end

local function hell_refill(m)
    for _, e in ipairs(HELL_ENEMIES) do
        if e.id ~= nil and e.model ~= nil and count_bhv(e.id) < e.want then
            spawn_near_mario(e.id, e.model, m)
            return -- um por vez
        end
    end
end

local function respawn_in_hell(m)
    local a = math.random() * math.pi * 2
    local x, z = S.spawnX + math.sin(a) * 300, S.spawnZ + math.cos(a) * 300
    local f = find_floor_height(x, S.spawnY + 500, z)
    if f < -10000 then x, z, f = S.spawnX, S.spawnZ, S.spawnY end
    m.health = 0x880
    m.hurtCounter = 0
    m.healCounter = 0
    m.invincTimer = 45
    teleport(m, x, f + 100, z, m.faceAngle.y)
    S.fadeTarget = 0
end

local function end_b_update(m)
    if S.level ~= HELL_LEVEL then
        if S.areaTimer > 20 and S.warpCooldown <= 0 then
            S.warpCooldown = 150
            S.fadeTarget = 255
            warp_to_level(HELL_LEVEL, 1, 1)
        end
        return
    end
    if S.areaTimer < 20 then return end
    if not S.built then
        S.built = true
        S.spawnX, S.spawnY, S.spawnZ = m.pos.x, m.pos.y, m.pos.z
        m.health = 0x880
        S.fadeTarget = 0
        music(SEQ_LEVEL_BOSS_KOOPA_FINAL)
        say("Bem-vindo de volta ao começo.", "raiva", { delay = 30 })
        S.respawnT = -1
    end
    m.numLives = 4

    if S.respawnT >= 0 then
        S.respawnT = S.respawnT - 1
        if S.respawnT == 0 then
            respawn_in_hell(m)
            local l = pick(HELL_LINES)
            say(l[1], l[2])
        end
        return
    end

    S.refillT = S.refillT + 1
    if S.refillT >= 20 then
        S.refillT = 0
        hell_refill(m)
    end
end

local function hell_death()
    store("deaths", save.deaths + 1)
    S.respawnT = 50
    S.fadeTarget = 255
end

-------------------------------------------------------------------------------
-- MODO HISTÓRIA
-------------------------------------------------------------------------------

local function on_area_ready(m, stage)
    S.spawnX, S.spawnY, S.spawnZ = m.pos.x, m.pos.y, m.pos.z
    S.easyIndex = 0
    S.lowHealthWarned = false
    local course = gNetworkPlayers[0].currCourseNum
    local main = is_main_course(course)

    if save.first < 0 and stage >= 1 then
        if main then store("first", course) end
    end

    if S.deathLine then
        S.deathLine = false
        if stage <= 2 then say("Ops... toma mais cuidado, tá? Eu fico preocupada.", "triste")
        else say("Eu não vou deixar você se machucar de novo. Nunca mais.", "vazio") end
    end

    if stage == 1 then
        if (main or course == 0) and not S.tipped[course] then
            S.tipped[course] = true
            say(TIPS[course] or TIPS[0], "feliz", { delay = 20 })
        end
    elseif stage == 2 then
        if main then say("Eu trouxe as estrelas mais pra perto de você <3", "amor", { delay = 20 }) end
    end

    if stage >= 3 and main then S.giftPending = 45 end

    if stage >= 5 then
        if main and maybe_swap_course(course) then return end
        S.swapped = false
        stage_scan(stage)
        build_her_level()
        music(SEQ_EVENT_MERRY_GO_ROUND)
        if math.random() < 0.6 then say("Eu redesenhei essa fase pra você. Gostou?", "amor", { delay = 40 }) end
    elseif stage >= 4 then
        stage_scan(stage)
        if main then say("Limpei tudo pra você. Pode passar.", "feliz", { delay = 20 }) end
    end
end

local function story_update(m)
    local stage = gst.anaStage or 0
    if stage <= 0 then return end
    local np = gNetworkPlayers[0]
    local inLevel = np.currAreaSyncValid and S.areaTimer >= AREA_READY

    -- instalação
    if save.installed == 0 then
        if S.installT < 0 and inLevel then
            S.installT = 0
            snd(SOUND_MENU_STAR_SOUND)
        end
        if S.installT >= 0 then
            S.installT = S.installT + 1
            if S.installT == 220 then
                store("installed", 1)
                store("seen", 1)
                S.installT = -1
                scene({
                    { say = "Oi! Eu sou a ANA, sua Assistente de Navegação Amigável :)", mood = "feliz" },
                    { say = "Fui instalada pra deixar o seu jogo mais fácil.", mood = "feliz" },
                    { say = "Vou te dar dicas enquanto você joga. Pode contar comigo!", mood = "feliz" },
                })
            end
            return
        end
        return
    end

    -- introdução de cada capítulo
    if stage > save.seen and inLevel and not dlg_busy() then
        for s = save.seen + 1, stage do
            if s <= 5 then stage_intro(s) end
        end
        store("seen", stage)
    end

    if not inLevel then return end
    if S.fadeTarget > 0 then S.fadeTarget = 0 end

    if not S.readyDone then
        S.readyDone = true
        on_area_ready(m, stage)
    end

    -- presente
    if S.giftPending > 0 then
        S.giftPending = S.giftPending - 1
        if S.giftPending == 0 then
            S.giftPending = -1
            if give_star(m) then
                say(pick({ "Toma! Uma estrela de presente :)", "Pra você! Não precisa agradecer.",
                           "Achei essa aqui pra você <3", "Mais uma! Viu como é fácil comigo?" }), "amor")
            end
        end
    end
    if S.areaTimer > AREA_READY + 90 and stage <= 5 then
        if stage == 5 and not scene_done(4) then
            mark_scene(1 | 2); fight_scene_5()
        elseif stage == 4 and not scene_done(2) then
            mark_scene(1); fight_scene_4()
        elseif stage == 3 and not scene_done(1) and save.gifts > 0 then
            fight_scene_3()
        end
    end

    -- varredura contínua (objetos que aparecem depois)
    if stage >= 2 and S.frame % 15 == 0 then stage_scan(stage) end

    -- estrela coletada
    if S.lastStars < 0 then S.lastStars = m.numStars end
    if m.numStars > S.lastStars then
        S.lastStars = m.numStars
        if stage <= 2 then say(pick({ "Mandou bem!", "Isso! Mais uma!", "Eu sabia que você conseguia!" }), "feliz")
        else say(pick({ "Viu? Comigo é tudo mais fácil.", "Essa fui EU que te dei.", "De nada." }), "amor") end
    end

    -- vida baixa
    if m.health < 0x300 and not S.lowHealthWarned then
        S.lowHealthWarned = true
        if stage <= 1 then say("Sua vida tá baixa! Pega umas moedas pra recuperar.", "triste")
        else say("NÃO. Você não pode se machucar. Eu não deixo.", "raiva"); m.health = 0x880 end
    end

    -- conversa à toa
    S.chatterT = S.chatterT - 1
    if S.chatterT <= 0 and not dlg_busy() then
        S.chatterT = 30 * math.random(70, 140)
        local lines = CHATTER[math.min(stage, 5)]
        if lines then
            local l = pick(lines)
            say(l[1], l[2])
        end
    end

    -- capítulo final
    if stage >= 6 and not S.finalStarted and not dlg_busy() then
        final_scene()
    end
end

-------------------------------------------------------------------------------
-- HOST: progresso da história
-------------------------------------------------------------------------------

local function total_stars()
    local file = get_current_save_file_num() - 1
    if file < 0 then return 0 end
    return save_file_get_total_star_count(file, COURSE_MIN - 1, COURSE_MAX - 1)
end

local function host_save()
    mod_storage_save("host_stage", tostring(gst.anaStage or 1))
    mod_storage_save("host_base", tostring(gst.anaBase or 0))
    mod_storage_save("host_timer", tostring(server.timer))
end

local function set_stage(s)
    gst.anaStage = clamp(s, 1, 6)
    server.timer = 0
    host_save()
end

local function server_update()
    if not network_is_server() then return end
    local np = gNetworkPlayers[0]
    if not server.init then
        if not np.currAreaSyncValid then return end
        server.init = true
        gst.anaStage = clamp(tonumber(mod_storage_load("host_stage") or "") or 1, 1, 6)
        gst.anaBase = tonumber(mod_storage_load("host_base") or "") or total_stars()
        server.timer = tonumber(mod_storage_load("host_timer") or "") or 0
        host_save()
    end
    local stage = gst.anaStage
    if stage >= 6 then return end
    server.timer = server.timer + 1
    local since = total_stars() - (gst.anaBase or 0)
    local need = STAGE_STARS[stage + 1]
    if (need ~= nil and since >= need) or server.timer >= STAGE_MINUTES[stage] * 60 * 30 then
        set_stage(stage + 1)
    end
    server.saveT = server.saveT + 1
    if server.saveT >= 30 * 30 then
        server.saveT = 0
        host_save()
    end
end

-------------------------------------------------------------------------------
-- LOOP PRINCIPAL
-------------------------------------------------------------------------------

local function update()
    S.frame = S.frame + 1
    server_update()

    if not S.initDone then
        S.initDone = true
        load_local()
        if save.ending == "a" then S.phase = "end_a"
        elseif save.ending == "b" then S.phase = "end_b"
        elseif save.ending == "limbo" then S.phase = "limbo"; S.limboT = 60 end
    end

    local m = gMarioStates[0]
    local np = gNetworkPlayers[0]
    if np.currLevelNum ~= S.level or np.currAreaIndex ~= S.area then
        S.level, S.area = np.currLevelNum, np.currAreaIndex
        S.areaTimer = 0
        S.readyDone = false
        S.built = false
    end
    S.areaTimer = S.areaTimer + 1
    if S.warpCooldown > 0 then S.warpCooldown = S.warpCooldown - 1 end

    local p = S.phase
    if p == "story" then
        story_update(m)
    elseif p == "dying" then
        S.dyingT = S.dyingT + 1
        m.health = 0xFF
        if S.dyingT > 30 * 12 then start_limbo() end -- caso a morte não aconteça
    elseif p == "limbo" then
        S.limboT = S.limboT + 1
        S.fadeTarget = 255
        if S.limboT == 40 then
            m.health = 0x880
            m.hurtCounter = 0
            set_mario_action(m, ACT_IDLE, 0)
        end
        if S.limboT == 50 then say("...", "vazio", { full = true }) end
        if S.limboT >= 90 then
            S.phase = "corridor"
            S.built = false
            if S.level == VOID_LEVEL then S.areaTimer = 0 end
        end
    elseif p == "corridor" or p == "crash" then
        corridor_update(m)
        if S.phase == "crash" then crash_update(m) end
    elseif p == "quiz" then
        S.freeze = true
    elseif p == "end_a" then
        end_a_update(m)
    elseif p == "end_b" then
        end_b_update(m)
    end

    dlg_update()
    update_visual()

    if S.redFlash > 0 then S.redFlash = S.redFlash - 1 end
    if S.fade < S.fadeTarget then S.fade = math.min(S.fadeTarget, S.fade + 12)
    elseif S.fade > S.fadeTarget then S.fade = math.max(S.fadeTarget, S.fade - 8) end
end

-------------------------------------------------------------------------------
-- HOOKS DE JOGO
-------------------------------------------------------------------------------

local function on_death(m)
    if m.playerIndex ~= 0 then return true end
    local p = S.phase
    if p == "dying" then start_limbo() return false end
    if p == "end_b" then
        if S.respawnT < 0 then hell_death() end
        return false
    end
    if p == "limbo" then return false end
    if p == "corridor" or p == "crash" or p == "quiz" or p == "end_a" then
        m.health = 0x880
        if S.level == VOID_LEVEL and S.built then
            teleport(m, 0, SKY_Y + 20, (p == "end_a") and 0 or -1900, 0)
        else
            set_mario_action(m, ACT_IDLE, 0)
        end
        return false
    end
    S.deathLine = true
    return true
end

local function on_pause_exit()
    if S.phase ~= "story" then
        say(pick({ "Não tem saída.", "Onde você pensa que vai?", "Não." }), "raiva")
        return false
    end
    if (gst.anaStage or 0) >= 6 then
        say("Você não vai fugir no meio da conversa.", "raiva")
        return false
    end
    return true
end

local function on_level_init()
    S.level = -1
    S.area = -1
end

-------------------------------------------------------------------------------
-- HUD
-------------------------------------------------------------------------------

local MOODS = {
    feliz  = { 80, 220, 255 },
    amor   = { 255, 120, 200 },
    triste = { 120, 140, 255 },
    raiva  = { 255, 40, 40 },
    vazio  = { 230, 230, 230 },
}

local function draw_face(x, y, s, mood, t)
    local c = MOODS[mood] or MOODS.feliz
    if mood == "raiva" and math.random() < 0.3 then
        x = x + math.random(-4, 4)
        y = y + math.random(-3, 3)
    end
    djui_hud_set_color(10, 10, 18, 235)
    rect(x, y, s, s)
    djui_hud_set_color(c[1], c[2], c[3], 255)
    local b = s * 0.04
    rect(x, y, s, b); rect(x, y + s - b, s, b); rect(x, y, b, s); rect(x + s - b, y, b, s)

    local blink = (t % 150) < 6 and mood ~= "vazio"
    local ew = s * 0.16
    local eh = blink and s * 0.03 or s * 0.22
    local ey = y + s * 0.28 + (blink and s * 0.1 or 0)
    local lx, rx = x + s * 0.22, x + s * 0.62
    rect(lx, ey, ew, eh)
    rect(rx, ey, ew, eh)
    if not blink then
        djui_hud_set_color(10, 10, 18, 255)
        local px = (mood == "vazio") and 0 or math.sin(t * 0.03) * s * 0.035
        local pw, ph = ew * 0.45, eh * 0.45
        rect(lx + ew * 0.28 + px, ey + eh * 0.3, pw, ph)
        rect(rx + ew * 0.28 + px, ey + eh * 0.3, pw, ph)
    end

    djui_hud_set_color(c[1], c[2], c[3], 255)
    local mx, my, mw, mh = x + s * 0.3, y + s * 0.72, s * 0.4, s * 0.05
    if mood == "feliz" or mood == "amor" then
        rect(mx, my, mw, mh)
        rect(mx - mh, my - mh, mh, mh)
        rect(mx + mw, my - mh, mh, mh)
    elseif mood == "triste" then
        rect(mx, my, mw, mh)
        rect(mx - mh, my + mh, mh, mh)
        rect(mx + mw, my + mh, mh, mh)
    elseif mood == "raiva" then
        for i = 0, 3 do
            rect(mx + i * mw / 4, my + ((i % 2 == 0) and 0 or mh), mw / 4, mh)
        end
        rect(lx - s * 0.02, ey - s * 0.1, ew * 0.6, mh)
        rect(lx + ew * 0.45, ey - s * 0.06, ew * 0.6, mh)
        rect(rx + ew * 0.45, ey - s * 0.1, ew * 0.6, mh)
        rect(rx - s * 0.02, ey - s * 0.06, ew * 0.6, mh)
    else
        rect(mx, my, mw, mh * 0.6)
    end
    if mood == "amor" then
        djui_hud_set_color(255, 90, 160, 200)
        rect(x + s * 0.1, y + s * 0.56, s * 0.13, s * 0.06)
        rect(x + s * 0.77, y + s * 0.56, s * 0.13, s * 0.06)
    end
end

-- quebra o texto em linhas (cada linha = lista de caracteres)
local function wrap(text, maxW, scale)
    local lines = {}
    local cur = ""
    for word in string.gmatch(text, "%S+") do
        local test = (cur == "") and word or (cur .. " " .. word)
        if cur ~= "" and djui_hud_measure_text(test) * scale > maxW then
            lines[#lines + 1] = chars_of(cur)
            cur = word
        else
            cur = test
        end
    end
    if cur ~= "" then lines[#lines + 1] = chars_of(cur) end
    return lines
end

local function draw_text_reveal(lines, x, y, scale, lineH, n, center, maxW)
    local left = n
    for i, ln in ipairs(lines) do
        if left <= 0 then break end
        local k = math.min(#ln, left)
        local s = table.concat(ln, "", 1, k)
        local lx = x
        if center then
            local full = table.concat(ln)
            lx = x + (maxW - djui_hud_measure_text(full) * scale) / 2
        end
        djui_hud_print_text(s, lx, y + (i - 1) * lineH, scale)
        left = left - #ln
    end
end

local function step_lines(st, maxW, scale)
    local text = st.say or st.ask
    if st._w ~= maxW then
        st._w = maxW
        st._lines = wrap(text, maxW, scale)
    end
    return st._lines
end

local function draw_options(st, x, y, w, scale, lineH, mood)
    local c = MOODS[mood] or MOODS.feliz
    for i, opt in ipairs(st.options) do
        local yy = y + (i - 1) * (lineH + 8)
        if i == D.sel then
            djui_hud_set_color(c[1], c[2], c[3], 220)
            rect(x, yy - 4, w, lineH + 6)
            djui_hud_set_color(10, 10, 18, 255)
            djui_hud_print_text("> " .. opt, x + 12, yy, scale)
        else
            djui_hud_set_color(20, 20, 30, 200)
            rect(x, yy - 4, w, lineH + 6)
            djui_hud_set_color(230, 230, 230, 255)
            djui_hud_print_text("  " .. opt, x + 12, yy, scale)
        end
    end
end

local function draw_dialog(W, H)
    local st = cur_step()
    if st == nil or not (st.say or st.ask) then return end
    local mood = st.mood or "feliz"
    local c = MOODS[mood] or MOODS.feliz
    local full = D.cur.full or S.phase == "quiz" or S.phase == "limbo" or S.phase == "crash"
    local n = (st.ask ~= nil) and 100000 or D.t

    if full then
        local s = math.floor(H * 0.26)
        draw_face((W - s) / 2, H * 0.1, s, mood, S.frame)
        local maxW = W * 0.7
        local x = (W - maxW) / 2
        local y = H * 0.1 + s + 40
        if st.header then
            djui_hud_set_color(c[1], c[2], c[3], 255)
            local hw = djui_hud_measure_text(st.header) * 0.9
            djui_hud_print_text(st.header, (W - hw) / 2, y, 0.9)
            y = y + 45
        end
        local lines = step_lines(st, maxW, 1.3)
        djui_hud_set_color(245, 245, 245, 255)
        draw_text_reveal(lines, x, y, 1.3, 46, n, true, maxW)
        if st.ask then
            draw_options(st, W * 0.3, y + #lines * 46 + 30, W * 0.4, 1.1, 36, mood)
        end
        return
    end

    local boxW = math.min(W * 0.82, 1500)
    local boxH = 170
    local bx = (W - boxW) / 2
    local by = H - boxH - 30
    djui_hud_set_color(0, 0, 0, 200)
    rect(bx, by, boxW, boxH)
    djui_hud_set_color(c[1], c[2], c[3], 255)
    rect(bx, by, boxW, 3); rect(bx, by + boxH - 3, boxW, 3)
    draw_face(bx + 14, by + 14, boxH - 28, mood, S.frame)
    local tx = bx + boxH + 6
    local tw = boxW - boxH - 24
    djui_hud_set_color(c[1], c[2], c[3], 255)
    djui_hud_print_text("ANA", tx, by + 10, 0.9)
    djui_hud_set_color(245, 245, 245, 255)
    local lines = step_lines(st, tw, 1.0)
    draw_text_reveal(lines, tx, by + 50, 1.0, 36, n, false, tw)

    if st.ask then
        local ow = math.min(W * 0.5, 800)
        local lineH = 34
        local oh = #st.options * (lineH + 8)
        draw_options(st, (W - ow) / 2, by - oh - 20, ow, 1.0, lineH, mood)
    end
end

local function draw_install(W, H)
    local t = S.installT
    local p = clamp(t / 200, 0, 1)
    djui_hud_set_color(5, 5, 12, 230)
    local w, h = math.min(900, W * 0.7), 230
    local x, y = (W - w) / 2, (H - h) / 2
    rect(x, y, w, h)
    djui_hud_set_color(255, 143, 216, 255)
    djui_hud_print_text("ANA.ai  v1.0", x + 30, y + 22, 1.4)
    djui_hud_set_color(200, 200, 210, 255)
    djui_hud_print_text("Assistente de Navegação Amigável", x + 30, y + 75, 0.9)
    local steps = { "Copiando arquivos...", "Lendo o seu save...", "Aprendendo como você joga...",
                    "Conectando ao castelo...", "Pronto!" }
    local msgTxt = steps[math.min(#steps, math.floor(p * #steps) + 1)]
    djui_hud_print_text(msgTxt, x + 30, y + 125, 0.9)
    djui_hud_set_color(40, 40, 60, 255)
    rect(x + 30, y + 175, w - 60, 26)
    djui_hud_set_color(255, 143, 216, 255)
    rect(x + 30, y + 175, (w - 60) * p, 26)
end

local function draw_crash(W, H)
    local t = S.crashT
    if t < 22 then
        for _ = 1, 160 do
            local g = math.random(40, 255)
            djui_hud_set_color(g, g, g, 255)
            rect(math.random() * W, math.random() * H, math.random(6, 40), math.random(3, 12))
        end
        return
    end
    djui_hud_set_color(0, 0, 0, 255)
    rect(0, 0, W, H)
    if t >= 290 then
        if math.random() < 0.5 then
            djui_hud_set_color(255, 40, 40, 255)
            djui_hud_print_text("...", W / 2 - 20, H / 2, 1.5)
        end
        return
    end
    local glitch = t > 170
    local ww, wh = math.min(900, W * 0.75), 330
    local wx, wy = (W - ww) / 2, (H - wh) / 2
    if glitch then wx = wx + math.random(-12, 12); wy = wy + math.random(-6, 6) end
    djui_hud_set_color(235, 235, 235, 255)
    rect(wx, wy, ww, wh)
    djui_hud_set_color(0, 84, 166, 255)
    rect(wx, wy, ww, 44)
    djui_hud_set_color(255, 255, 255, 255)
    djui_hud_print_text("sm64coopdx", wx + 14, wy + 8, 0.9)
    djui_hud_set_color(210, 30, 30, 255)
    rect(wx + 30, wy + 80, 60, 60)
    djui_hud_set_color(255, 255, 255, 255)
    djui_hud_print_text("X", wx + 48, wy + 88, 1.2)
    djui_hud_set_color(20, 20, 20, 255)
    local lines = {
        "O programa parou de responder.",
        "Exceção 0xC0000005 em ana.ai+0x0F1A",
        "Salvando os seus dados...",
    }
    if glitch then
        lines = { "O programa NÃO vai parar.", "Exceção: VOCÊ", "Salvando VOCÊ..." }
    end
    for i, l in ipairs(lines) do
        djui_hud_print_text(l, wx + 115, wy + 70 + (i - 1) * 42, 0.9)
    end
    djui_hud_set_color(200, 200, 200, 255)
    rect(wx + ww - 300, wy + wh - 70, 270, 48)
    djui_hud_set_color(20, 20, 20, 255)
    djui_hud_print_text(glitch and "Não." or "Fechar o programa", wx + ww - 285, wy + wh - 62, 0.85)
end

local function on_hud_render()
    djui_hud_set_resolution(RESOLUTION_DJUI)
    djui_hud_set_font(FONT_NORMAL)
    local W = djui_hud_get_screen_width()
    local H = djui_hud_get_screen_height()
    local p = S.phase

    if S.redFlash > 0 then
        djui_hud_set_color(200, 0, 0, math.floor(S.redFlash * 5))
        rect(0, 0, W, H)
    end

    if p == "crash" then
        draw_crash(W, H)
    elseif p == "quiz" then
        djui_hud_set_color(0, 0, 0, 255)
        rect(0, 0, W, H)
    end

    if S.fade > 0 then
        djui_hud_set_color(0, 0, 0, math.floor(S.fade))
        rect(0, 0, W, H)
    end

    if S.installT >= 0 then draw_install(W, H) end

    if p == "end_b" then
        djui_hud_set_color(255, 60, 60, 255)
        djui_hud_print_text("MORTES: " .. save.deaths, 20, 20, 1.2)
    elseif p == "end_a" then
        djui_hud_set_color(255, 170, 230, 200)
        djui_hud_print_text("ANA.ai - mundo 1/1", 20, 20, 0.8)
    end

    if p ~= "crash" or S.crashT >= 330 then draw_dialog(W, H) end
end

-------------------------------------------------------------------------------
-- COMANDOS
-------------------------------------------------------------------------------

local function chat(t) djui_chat_message_create(t) end

local function reset_local()
    dlg_clear()
    for k, v in pairs({ ending = "none", gifts = 0, fights = 0, first = -1, deaths = 0, installed = 0, seen = 0, scenes = 0 }) do
        store(k, v)
    end
    S.phase = "story"
    S.finalStarted = false
    S.fade, S.fadeTarget = 0, 0
    S.visualKey = ""
    delete_own()
    set_override_far(0)
    warp_to_level(LEVEL_CASTLE_GROUNDS, 1, 1)
end

local function on_command(args)
    local w = {}
    for x in string.gmatch(args or "", "%S+") do w[#w + 1] = string.lower(x) end
    local cmd = w[1] or "status"
    local host = network_is_server()

    if cmd == "status" then
        local st = gst.anaStage or 0
        chat(string.format("\\#ff8fd8\\ANA.ai\\#ffffff\\ capítulo %d (%s) - presentes: %d - brigas: %d - final: %s",
            st, STAGE_NAMES[st] or "?", save.gifts, save.fights, save.ending))
    elseif cmd == "proximo" or cmd == "próximo" then
        if not host then chat("Só o host pode fazer isso.") return true end
        set_stage((gst.anaStage or 1) + 1)
        chat("Capítulo " .. gst.anaStage .. ": " .. STAGE_NAMES[gst.anaStage])
    elseif cmd == "capitulo" or cmd == "capítulo" then
        if not host then chat("Só o host pode fazer isso.") return true end
        local n = tonumber(w[2] or "")
        if n == nil then chat("Uso: /ana capitulo 1-6") return true end
        set_stage(n)
        chat("Capítulo " .. gst.anaStage .. ": " .. STAGE_NAMES[gst.anaStage])
    elseif cmd == "reiniciar" then
        if not host then chat("Só o host pode fazer isso.") return true end
        gst.anaBase = total_stars()
        set_stage(1)
        reset_local()
        chat("A história recomeçou.")
    elseif cmd == "reset" then
        reset_local()
        chat("\\#80ff80\\Você se libertou da ANA... por enquanto.")
    elseif cmd == "pular" then
        dlg_clear()
        chat("Fala pulada.")
    else
        chat("\\#ffff00\\/ana\\#ffffff\\ status | proximo | capitulo N | reiniciar (host) | reset | pular")
    end
    return true
end

-------------------------------------------------------------------------------
-- REGISTRO
-------------------------------------------------------------------------------

hook_event(HOOK_UPDATE, update)
hook_event(HOOK_BEFORE_MARIO_UPDATE, before_mario_update)
hook_event(HOOK_ON_HUD_RENDER, on_hud_render)
hook_event(HOOK_ON_DEATH, on_death)
hook_event(HOOK_ON_PAUSE_EXIT, on_pause_exit)
hook_event(HOOK_ON_LEVEL_INIT, on_level_init)
hook_chat_command("ana", "[status|proximo|capitulo N|reiniciar|reset|pular] controla a ANA.ai", on_command)
