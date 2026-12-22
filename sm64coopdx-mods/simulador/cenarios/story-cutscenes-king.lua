-- Roteiro do Story Cutscenes, cena 5: Rei Bob-omb (chegada, derrota, saida pela estrela).
-- O chefe, a estrela e a danca da estrela sao copias enxutas do codigo da v1.5.1
-- (king_bobomb.inc.c, spawn_star.inc.c, general_star_dance_handler): so a ordem
-- dos estados, os tempos e quem cria o que. A luta em si nao e simulada.
-- uso: lua testar.lua ../story-cutscenes cenarios/story-cutscenes-king.lua [-v]
return function(sim0, Sim)
    local HOME = { x = 1636, y = 4242, z = -5567 }
    local MID = { x = 2468, z = -4608 }   -- o meio do topo, onde ele cai
    local R = 1700   -- raio do topo (suposto); fora dele, o chao fica muito abaixo

    local function game(opts)
        opts = opts or {}
        local s = Sim.new({ verbose = sim0.verbose, language = opts.language,
            floor = function(x, z) return ((x - MID.x) ^ 2 + (z - MID.z) ^ 2 < R * R) and HOME.y or 0 end })
        s.auto_a = opts.auto_a or 20
        s:load_mod(sim0.mod_folder)
        local b, m = s.base, s.marios[0]
        local G = { s = s, b = b, m = m, stars = 0, awards = 0, native = 0, minY = math.huge, minHealth = 0x880, booms = 0, maxCam = 0, shakes = 0 }
        local cur
        -- the 'current object' functions the module needs
        b.gLevelValues.starPositions.KingBobombStarPos.x = 2000
        b.gLevelValues.starPositions.KingBobombStarPos.y = 4500
        b.gLevelValues.starPositions.KingBobombStarPos.z = -4500
        local spawnedIds = {}
        b.spawn_default_star = function(x, y, z)
            local id = cur.oBehParams
            if spawnedIds[id] or opts.no_star then return nil end
            spawnedIds[id] = true
            local o = s.new_object(id_bhvStarSpawnCoordinates, E_MODEL_STAR)
            o.oBehParams, o.oStarSpawnExtCutsceneFlags = id, 1
            o.oPosX, o.oPosY, o.oPosZ, o.oHomeX, o.oHomeY, o.oHomeZ = cur.oPosX, cur.oPosY, cur.oPosZ, x, y, z
            s.objects[#s.objects + 1] = o
            G.stars, G.star = G.stars + 1, o
            return o
        end
        local vanilla = Sim._vanilla_behavior
        s._vanilla_behavior = function(self, o, om)
            cur = o
            if om.prevAct ~= nil and om.prevAct ~= o.oAction then o.oTimer, o.oSubAction = 0, 0 end
            if om.prevAct ~= nil and om.prevAct == o.oAction then o.oTimer = o.oTimer + 1 end
            om.prevAct = o.oAction
            if om.bhv == id_bhvKingBobomb then
                if o.oHeldState ~= HELD_FREE then return end
                local near = math.sqrt((m.pos.x - o.oPosX) ^ 2 + (m.pos.z - o.oPosZ) ^ 2) < 500 and math.abs(m.pos.y - o.oPosY) < 100
                -- cur_obj_update_dialog_with_cutscene + cutscene_dialog: com a caixa fechada,
                -- 1 quadro da camera, mais 12, e o Mario ainda leva 15 para sair da conversa
                local function talk(id, nxt)
                    if o.oSubAction == 0 then
                        if near and m.action == ACT_IDLE then
                            o.oSubAction, o.oDialogState, om.shut = 1, 2, 0
                            b.set_mario_action(m, ACT_READING_NPC_DIALOG, 2)
                            b.create_dialog_box(id)
                        end
                    elseif s.dialog == nil then
                        om.shut = om.shut + 1
                        if om.shut == 1 then G["shut" .. nxt] = s.frame_n end
                        if om.shut >= 28 then
                            o.oDialogState = 0
                            if nxt == 2 then b.set_mario_action(m, ACT_IDLE, 0) end
                            o.oAction = nxt
                        end
                    end
                end
                if o.oAction == 0 then talk(DIALOG_017, 2)
                elseif o.oAction == 2 then G.fight = (G.fight or 0) + 1
                elseif o.oAction == 7 then talk(DIALOG_116, 8)
                elseif o.oAction == 8 and o.header.gfx.node.flags & GRAPH_RENDER_INVISIBLE == 0 then
                    G.native = G.native + 1   -- the game's own explosion and star
                    o.header.gfx.node.flags = o.header.gfx.node.flags | GRAPH_RENDER_INVISIBLE
                    b.spawn_default_star(2000, 4500, -4500)
                end
            elseif om.bhv == id_bhvStarSpawnCoordinates then
                if om.age == 0 then
                    local d = math.sqrt((o.oHomeX - o.oPosX) ^ 2 + (o.oHomeZ - o.oPosZ) ^ 2)
                    om.vx, om.vz, om.vy, om.y = (o.oHomeX - o.oPosX) / 30, (o.oHomeZ - o.oPosZ) / 30, (o.oHomeY - o.oPosY) / 30, o.oPosY
                    if o.oStarSpawnExtCutsceneFlags ~= 0 and m.action ~= s.mod_env.ACT_PC_STORY then G.nativeStarCut = true end
                end
                if o.oAction == 0 then
                    if o.oTimer > 20 then o.oAction = 1 end
                elseif o.oAction == 1 then
                    o.oPosX, o.oPosZ, om.y = o.oPosX + om.vx, o.oPosZ + om.vz, om.y + om.vy
                    o.oPosY = om.y + math.sin(o.oTimer / 30 * math.pi) * 400
                    if o.oTimer == 30 then o.oAction = 2 end
                elseif o.oAction == 2 then
                    o.oPosY = o.oPosY + (o.oTimer < 20 and 20 - o.oTimer or -10)
                    if o.oPosY < o.oHomeY then o.oPosY, o.oAction = o.oHomeY, 3 end
                end
            else vanilla(self, o, om) end
        end
        -- star exit dance: award at the touch, warp asked at 80
        G.touch = function(o, action)
            G.awards = G.awards + 1
            s.stars["0:0"] = (s.stars["0:0"] or 0) | 1
            b.set_mario_action(m, action or ACT_STAR_DANCE_EXIT, 0)
            o.activeFlags = ACTIVE_FLAG_DEACTIVATED
            s:_fire(HOOK_ON_INTERACT, m, o, INTERACT_STAR_OR_KEY, true)
        end
        s.actions[ACT_READING_NPC_DIALOG] = function() end
        s.actions[ACT_STAR_DANCE_EXIT] = function(mm)
            if mm.actionTimer + 1 == 80 and not opts.no_warp then b.level_trigger_warp(mm, WARP_OP_STAR_EXIT) end
        end
        -- watched every frame, after the mod
        local L, prev = s.globals.gLakituState, nil
        table.insert(s.hooks[HOOK_UPDATE], function()
            G.minHealth = math.min(G.minHealth, m.health)
            if s.level ~= LEVEL_BOB then prev = nil return end
            G.minY = math.min(G.minY, m.pos.y)
            local p = L.pos
            if prev and s.cam_frozen then
                G.maxCam = math.max(G.maxCam, math.sqrt((p.x - prev.x) ^ 2 + (p.y - prev.y) ^ 2 + (p.z - prev.z) ^ 2))
            end
            prev = { x = p.x, y = p.y, z = p.z }
            local n = s:count_objects(E_MODEL_EXPLOSION)
            if n > (G.boomNow or 0) then G.booms = G.booms + n - (G.boomNow or 0) end
            G.boomNow = n
        end)
        G.enter = function(pos)
            spawnedIds = {}   -- the game clears it on a level load
            s:warp(LEVEL_BOB, { action = ACT_IDLE, pos = pos or { x = HOME.x, y = HOME.y, z = HOME.z + 1000 }, objects = {
                { bhv = id_bhvKingBobomb, model = E_MODEL_KING_BOBOMB, x = HOME.x, y = HOME.y, z = HOME.z,
                  ref = function(o) G.king = o; o.oHomeX, o.oHomeY, o.oHomeZ = HOME.x, HOME.y, HOME.z end } } })
            s:run(5)
        end
        s.stars["0:0"] = opts.stars or 0x02   -- a star of another mission: no arrival scene
        s:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE })
        s:warp(LEVEL_CASTLE, { action = ACT_IDLE })
        G.free = function() return not s.cam_frozen and s.hud and m.action == ACT_IDLE end
        G.walk = function(dx, dz)
            m.pos.x, m.pos.y, m.pos.z = HOME.x + dx, HOME.y, HOME.z + dz
            L.pos.x, L.pos.y, L.pos.z = m.pos.x, m.pos.y + 300, m.pos.z + 700
            L.focus.x, L.focus.y, L.focus.z = m.pos.x, m.pos.y + 100, m.pos.z
        end
        G.beat = function() G.king.oAction = 7; G.king.oHealth = 0 end
        return G
    end
    local function finish(G)
        for _, e in ipairs(G.s.errors) do sim0.errors[#sim0.errors + 1] = e end
        for k, n in pairs(G.s.unsimulated) do sim0.unsimulated[k] = (sim0.unsimulated[k] or 0) + n end
    end
    local function ok(c, msg) sim0:check(c, msg) end
    local function d2(a, x, z) return math.sqrt((a.x - x) ^ 2 + (a.z - z) ^ 2) end

    print("-- 1) chegada: so depois do texto original")
    local G = game()
    local s, m, b = G.s, G.m, G.b
    G.enter()
    ok(G.king.oAction == 0 and not s.cam_frozen, "longe do Rei Bob-omb nada comeca")
    G.walk(0, 400)
    local early, top, lands, heldFight = false, 0, 0, 0
    local wasUp, back, scared = false, 0, false
    local startAt, landAt, pushAt, landPos
    s:run(5)
    ok(s.dialog ~= nil and s.dialog.id == DIALOG_017, "o texto original dele abre")
    local n = s:run(900, function()
        if s.dialog and s.cam_frozen then early = true end
        local h = G.king.oPosY - HOME.y
        top = math.max(top, h)
        if s.cam_frozen and not startAt then startAt = s.frame_n end
        if h > 1 then wasUp = true elseif wasUp then wasUp = false; lands = lands + 1; landAt = s.frame_n; landPos = d2(MID, G.king.oPosX, G.king.oPosZ) end
        if not pushAt and d2(m.pos, HOME.x, HOME.z + 400) > 1 then pushAt = s.frame_n end
        if s.meta[m].anim == CHAR_ANIM_SOFT_BACK_KB then scared = true end
        back = math.max(back, d2(m.pos, HOME.x, HOME.z + 400))
        if s.cam_frozen then heldFight = G.fight or 0 end
        return G.shut2 and s.frame_n > G.shut2 + 5 and G.free()
    end)
    ok(not early, "a cena nao comeca com o texto na tela")
    ok(startAt and startAt - G.shut2 <= 2, "a cena comeca assim que a caixa fecha (" .. tostring(startAt and startAt - G.shut2) .. " quadros; no jogo eram 28)")
    ok(landPos and landPos < 1, "ele cai no meio do topo")
    ok(pushAt and pushAt == landAt, "o Mario e empurrado no quadro exato em que ele cai (diferenca " .. tostring(pushAt and pushAt - landAt) .. ")")
    ok(lands == 1 and top > 1000, "um pulo so, enorme (" .. math.floor(top) .. " de altura)")
    ok(scared and back > 120 and back < 201, "o Mario recua assustado (" .. math.floor(back) .. ")")
    ok(heldFight == 0, "durante a cena a luta fica parada")
    ok(n ~= nil, "camera, HUD e controle voltam (" .. tostring(n) .. " quadros)")
    ok(G.king.oHeldState == HELD_FREE and G.king.oAction == 2 and G.king.oPosY == HOME.y and d2(MID, G.king.oPosX, G.king.oPosZ) < 1 and G.king.header.gfx.scale.y == 1,
        "o Rei Bob-omb fica no meio, no tamanho dele, pronto para lutar")
    s:run(30)
    ok((G.fight or 0) > 20, "e a luta do jogo segue")
    ok(G.maxCam > 0 and G.maxCam < 250, "a camera desliza, sem corte (maior passo " .. math.floor(G.maxCam) .. ")")
    G.walk(0, 400)
    G.king.oPosX, G.king.oPosZ = HOME.x, HOME.z
    G.king.oAction = 0   -- everyone fell off: he goes home and talks again
    s:run(120)
    ok(G.king.oAction == 2 and G.free(), "se ele repete o texto na mesma visita, a cena nao repete")

    print("-- 2) derrota")
    G.maxCam = 0
    G.walk(250, 0)
    s:run(20)
    ok(G.booms == 0 and s:count_objects(E_MODEL_STAR) == 0, "pegar, tocar ou jogar nao dispara nada")
    G.beat()
    local starBefore, op, up, fadeFrames, moved, away, blastAt, amazed = false, -1, true, 0, false, nil, nil, 0
    local MF = s.base.smlua_model_util_get_id("story_star_fade_geo")
    n = s:run(1500, function()
        blastAt = blastAt or (s.cam_frozen and s.frame_n)
        if G.star and G.star.header.gfx.node.flags & GRAPH_RENDER_INVISIBLE == 0 then
            if G.boomNow == 1 then starBefore = true end
            if s.meta[G.star].model == MF then
                fadeFrames = fadeFrames + 1
                if G.star.oOpacity < op or G.star.oOpacity - op > 20 then up = false end
                op = G.star.oOpacity
                if G.star.oAction ~= 0 then moved = true end
            end
            if G.star.oAction == 3 and s.cam_frozen then amazed = amazed + 1 end
        end
        return G.shut8 and s.frame_n > G.shut8 + 5 and G.free()
    end)
    ok(blastAt and blastAt - G.shut8 <= 2, "a explosao vem assim que a caixa fecha (" .. tostring(blastAt and blastAt - G.shut8) .. " quadros)")
    ok(G.native == 0, "a explosao original nao toca")
    ok(G.booms == 1, "a explosao gigante aparece uma vez")
    ok(G.stars == 1 and not G.nativeStarCut, "uma estrela so, sem a cena de estrela do jogo por cima")
    ok(G.star.oBehParams == 0, "e a estrela da missao dele (numero 1)")
    ok(not starBefore, "ela so aparece depois da explosao")
    ok(G.minY >= HOME.y and G.minHealth == 0x880, "o Mario nao cai do topo nem perde vida")
    ok(fadeFrames >= 30 and up and op > 240 and not moved, "surge aos poucos, parada, antes de voar (" .. fadeFrames .. " quadros)")
    ok(s.meta[G.star].model == E_MODEL_STAR, "e termina como a estrela normal do jogo")
    ok(amazed >= 90, "o Mario fica encantado com ela parada (" .. amazed .. " quadros)")
    ok(s:count_objects(E_MODEL_BOBOMB_BUDDY) == 0 and s.dialog == nil, "nenhum Bob-omb rosa, nenhum texto depois")
    ok(#s.gfx_set == 2, "o modelo da estrela que surge usa as formas do jogo")
    ok(n ~= nil, "camera, HUD e controle voltam (" .. tostring(n) .. " quadros)")
    ok(G.maxCam < 250, "a camera desliza, sem corte (maior passo " .. math.floor(G.maxCam) .. ")")
    local sd = d2(m.pos, G.star.oPosX, G.star.oPosZ)
    ok(sd > 120 and sd <= 270 and G.star.oPosY - m.pos.y < 160 and G.awards == 0,
        "a estrela fica perto (" .. math.floor(sd) .. "), ao alcance andando, e nao e pega sozinha")
    s:run(200)
    ok(s:count_objects(E_MODEL_STAR) == 1, "a estrela continua la")

    print("-- 3) saida pela estrela")
    G.touch(G.star)
    local firstFade, lastOp, gradual, warpAt, spark = nil, 255, true, nil, 0
    s:run(110, function()
        if m.flags & MARIO_TELEPORTING ~= 0 then
            firstFade = firstFade or m.actionTimer
            if m.fadeWarpOpacity > lastOp or lastOp - m.fadeWarpOpacity > 20 then gradual = false end
            lastOp = m.fadeWarpOpacity
        end
        spark = math.max(spark, s:count_objects(E_MODEL_SPARKLES_ANIMATION))
        if warpAt == nil and s.trigger_warps then warpAt = m.actionTimer; G.opAtWarp = lastOp end
    end)
    ok(spark > 0, "o Mario brilha durante a danca da estrela")
    ok(firstFade and firstFade > 40 and gradual and G.opAtWarp == 0, "some aos poucos, e ja sumiu quando o jogo pede a saida")
    ok(#s.trigger_warps == 1 and s.trigger_warps[1] == WARP_OP_STAR_EXIT, "a saida e a do jogo, pedida uma vez, so por ele")
    s:warp(LEVEL_CASTLE, { action = ACT_IDLE })
    ok(m.flags & MARIO_TELEPORTING == 0, "no castelo ele esta visivel")
    ok(G.awards == 1 and s.stars["0:0"] == 0x03, "estrela dada uma vez e salva")

    print("-- 4) voltando com a estrela dele ja pega: as cenas acontecem de novo")
    G.booms, G.stars, G.star, G.shut8 = 0, 0, nil, nil
    G.enter()
    G.walk(0, 400)
    ok(s:run(60, function() return s.cam_frozen end), "cena de chegada")
    ok(s:run(400, G.free) and G.king.oAction == 2, "e a luta comeca")
    G.walk(MID.x + 250 - HOME.x, MID.z - HOME.z)   -- beside him, where he landed
    G.beat()
    ok(s:run(80, function() return s.cam_frozen end), "cena de derrota")
    ok(s:run(1500, G.free) and G.native == 0 and G.booms == 1 and G.stars == 1, "com a explosao gigante e uma estrela so")
    G.touch(G.star)
    s:run(70)
    ok(m.flags & MARIO_TELEPORTING ~= 0, "e a saida com o Mario sumindo")
    ok(s.stars["0:0"] == 0x03, "o save continua igual")
    finish(G)

    print("-- 5) interrompido em cada etapa (morte, saida pela pausa, fase recarregada)")
    local bad = {}
    for _, stage in ipairs({ 5, 35, 70, 105, 150 }) do
        local g = game()
        g.enter() ; g.walk(0, 400) ; g.s:run(26 + stage)
        if not g.s.cam_frozen then bad[#bad + 1] = "chegada " .. stage .. " fora da cena" end
        g.enter() ; g.s:run(5)
        if not g.free() then bad[#bad + 1] = "chegada " .. stage end
        g.walk(0, 400)
        if not g.s:run(400, function() return g.s.cam_frozen end) then bad[#bad + 1] = "nao recomeca " .. stage end
        finish(g)
    end
    ok(#bad == 0, "na chegada: tudo volta, e a cena recomeca na visita seguinte " .. table.concat(bad, ", "))
    bad = {}
    for _, stage in ipairs({ 5, 60, 100, 115, 150, 190, 260 }) do
        local g = game({ auto_a = 60 })
        g.enter() ; g.king.oAction = 2 ; g.walk(250, 0) ; g.beat()
        g.s:run(200, function() return g.shut8 end)
        g.s:run(stage)
        if not g.s.cam_frozen then bad[#bad + 1] = "derrota " .. stage .. " fora da cena" end
        g.enter({ x = HOME.x, y = HOME.y, z = HOME.z + 1000 }) ; g.s:run(5)
        if not g.free() or g.s:count_objects(E_MODEL_EXPLOSION) > 0 then bad[#bad + 1] = "derrota " .. stage end
        finish(g)
    end
    ok(#bad == 0, "na derrota: nada sobra, camera, HUD e controle voltam " .. table.concat(bad, ", "))

    print("-- 6) coisas que falham")
    local function defeat(g, dx, dz)
        g.enter() ; g.king.oAction = 2 ; g.walk(dx or 250, dz or 0)
        if g.king_at then g.king.oPosX, g.king.oPosZ = HOME.x + g.king_at[1], HOME.z + g.king_at[2] end
        g.beat()
        return g.s:run(1800, function() return g.shut8 and g.s.frame_n > g.shut8 + 5 and g.free() end)
    end
    local g = game({ no_star = true })
    n = defeat(g)
    local st = g.b.obj_get_first_with_behavior_id(id_bhvStar)
    ok(n and st and st.oBehParams == 0, "o jogo nao cria a estrela: o mod poe uma, da mesma missao") ; finish(g)

    g = game()
    g.enter() ; g.king.oAction = 2 ; g.walk(250, 0) ; g.beat()
    g.s:run(300, function() return g.star and g.star.oAction == 2 end)
    g.star.activeFlags = ACTIVE_FLAG_DEACTIVATED   -- another player
    ok(g.s:run(60, g.free), "a estrela pega por outro jogador no meio: a cena termina") ; finish(g)

    g = game({ no_warp = true })
    defeat(g)
    g.touch(g.star, ACT_STAR_DANCE_NO_EXIT)
    g.s:run(90)
    ok(g.m.flags & MARIO_TELEPORTING == 0, "servidor que fica na fase depois da estrela: ele nao some") ; finish(g)
    g = game({ no_warp = true })
    defeat(g)
    g.touch(g.star)
    g.s:run(330)
    ok(g.m.flags & MARIO_TELEPORTING == 0 and g.free(), "se a saida nunca vem, ele reaparece e anda") ; finish(g)

    print("-- 7) na beirada do topo, em todas as direcoes")
    local fell, minBack, hurt = 0, math.huge, false
    for a = 0, 330, 30 do
        g = game()
        local x, z = MID.x - HOME.x + math.cos(math.rad(a)) * 1600, MID.z - HOME.z + math.sin(math.rad(a)) * 1600
        g.king_at = { x - math.cos(math.rad(a)) * 200, z - math.sin(math.rad(a)) * 200 }
        n = defeat(g, x, z)
        if g.minY < HOME.y or n == nil then fell = fell + 1 end
        minBack = math.min(minBack, d2(g.m.pos, HOME.x + x, HOME.z + z))
        if g.minHealth < 0x880 then hurt = true end
        finish(g)
    end
    ok(fell == 0 and not hurt, "a explosao nunca joga o Mario do topo")
    ok(minBack > 100, "e ele sempre recua de forma visivel (menor recuo " .. math.floor(minBack) .. ")")

    print("-- 8) multijogador: outro jogador derrota o Rei Bob-omb")
    g = game()
    g.enter() ; g.king.oAction = 2 ; g.s:run(5)
    g.king.oAction = 8   -- arrives from the network, between two frames
    g.s:run(20)
    ok(g.booms == 1 and g.native == 0 and not g.s.cam_frozen and g.stars == 0, "so a explosao, sem cena, sem estrela em dobro")
    g.s:run(120)
    ok(g.stars == 1 and g.free(), "se a estrela dele nunca chega, ela aparece no lugar do jogo") ; finish(g)
    g = game({ stars = 0x01 })
    g.enter() ; g.king.oAction = 2 ; g.s:run(5)
    g.king.oAction = 8
    g.s:run(150)
    ok(g.booms == 1 and g.stars == 0 and g.free(), "com a estrela ja pega, o mod nao cria outra por conta propria") ; finish(g)
    g = game()
    g.enter() ; g.s:run(5)
    g.king.oAction = 2
    g.s:run(30)
    ok(not g.s.cam_frozen, "a chegada lida por outro jogador nao para este") ; finish(g)

    print("-- 9) chegada com o Mario em volta dele, em todas as direcoes")
    local worst, low, short, cam = nil, false, math.huge, 0
    for a = 0, 330, 30 do
        g = game()
        local x, z = math.cos(math.rad(a)) * 400, math.sin(math.rad(a)) * 400
        if (HOME.x + x - MID.x) ^ 2 + (HOME.z + z - MID.z) ^ 2 < (R - 130) ^ 2 then
            g.enter() ; g.walk(x, z)
            if not g.s:run(400, function() return g.shut2 and g.s.frame_n > g.shut2 + 5 and g.free() end) then worst = a end
            if g.minY < HOME.y then low = true end
            short = math.min(short, d2(g.m.pos, HOME.x + x, HOME.z + z))
            cam = math.max(cam, g.maxCam)
        end
        finish(g)
    end
    ok(worst == nil and not low and short > 100, "termina sempre, sem queda, com recuo visivel (menor " .. math.floor(short) .. ")")
    ok(cam < 250, "e a camera nunca corta (maior passo " .. math.floor(cam) .. ")")

    print("-- 10) mapa sem o meio do topo: ele pula no proprio lugar")
    g = game()
    g.s.floor = function(x, z) return ((x - HOME.x) ^ 2 + (z - HOME.z) ^ 2 < 900 * 900) and HOME.y or 0 end
    g.enter() ; g.walk(0, 400)
    ok(g.s:run(400, function() return g.shut2 and g.s.frame_n > g.shut2 + 5 and g.free() end)
        and d2(HOME, g.king.oPosX, g.king.oPosZ) < 1 and g.minY == HOME.y, "cai onde estava, e ninguem cai do topo") ; finish(g)
end
