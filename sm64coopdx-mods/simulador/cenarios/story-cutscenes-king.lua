-- Roteiro do Story Cutscenes, cena 5: Rei Bob-omb (chegada, derrota, saida pela estrela).
-- O chefe, a estrela e a danca da estrela sao copias enxutas do codigo da v1.5.1
-- (king_bobomb.inc.c, spawn_star.inc.c, general_star_dance_handler): so a ordem
-- dos estados, os tempos e quem cria o que. A luta em si nao e simulada.
-- uso: lua testar.lua ../story-cutscenes cenarios/story-cutscenes-king.lua [-v]
return function(sim0, Sim)
    local HOME = { x = 1636, y = 4242, z = -5567 }
    local R = 1100   -- raio do topo; fora dele, o chao fica muito abaixo

    local function game(opts)
        opts = opts or {}
        local s = Sim.new({ verbose = sim0.verbose, language = opts.language,
            floor = function(x, z) return ((x - HOME.x) ^ 2 + (z - HOME.z) ^ 2 < R * R) and HOME.y or 0 end })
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
                local function talk(id, nxt)
                    if o.oSubAction == 0 then
                        if near and m.action == ACT_IDLE then
                            o.oSubAction = 1
                            b.set_mario_action(m, ACT_READING_NPC_DIALOG, 2)
                            b.create_dialog_box(id)
                        end
                    elseif s.dialog == nil then
                        if nxt == 2 then b.set_mario_action(m, ACT_IDLE, 0) end
                        o.oAction = nxt
                        G["closed" .. nxt] = s.frame_n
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
    s:run(5)
    ok(s.dialog ~= nil and s.dialog.id == DIALOG_017, "o texto original dele abre")
    local n = s:run(900, function()
        if s.dialog and s.cam_frozen then early = true end
        local h = G.king.oPosY - HOME.y
        top = math.max(top, h)
        if h > 1 then wasUp = true elseif wasUp then wasUp = false; lands = lands + 1 end
        if s.meta[m].anim == CHAR_ANIM_SOFT_BACK_KB then scared = true end
        back = math.max(back, d2(m.pos, HOME.x, HOME.z + 400))
        if s.cam_frozen then heldFight = G.fight or 0 end
        return G.closed2 and s.frame_n > G.closed2 + 5 and G.free()
    end)
    ok(not early, "a cena nao comeca com o texto na tela")
    ok(lands == 1 and top > 1000, "um pulo so, enorme (" .. math.floor(top) .. " de altura)")
    ok(scared and back > 120 and back <= 200, "o Mario recua assustado (" .. math.floor(back) .. ")")
    ok(heldFight == 0, "durante a cena a luta fica parada")
    ok(n ~= nil, "camera, HUD e controle voltam (" .. tostring(n) .. " quadros)")
    ok(G.king.oHeldState == HELD_FREE and G.king.oAction == 2 and G.king.oPosY == HOME.y and G.king.header.gfx.scale.y == 1,
        "o Rei Bob-omb volta ao lugar e ao tamanho dele, pronto para lutar")
    s:run(30)
    ok((G.fight or 0) > 20, "e a luta do jogo segue")
    ok(G.maxCam > 0 and G.maxCam < 250, "a camera desliza, sem corte (maior passo " .. math.floor(G.maxCam) .. ")")
    G.walk(0, 400)
    G.king.oAction = 0   -- everyone fell off: he goes home and talks again
    s:run(120)
    ok(G.king.oAction == 2 and G.free(), "se ele repete o texto na mesma visita, a cena nao repete")

    print("-- 2) derrota")
    G.maxCam = 0
    G.walk(250, 0)
    s:run(20)
    ok(G.booms == 0 and s:count_objects(E_MODEL_STAR) == 0, "pegar, tocar ou jogar nao dispara nada")
    G.beat()
    local seen = { party = 0, thanks = false }
    local starBefore, starAtTalk, talkFace, touched = false, nil, nil, false
    n = s:run(1500, function()
        seen.party = math.max(seen.party, s:count_objects(E_MODEL_BOBOMB_BUDDY))
        if G.boomNow == 1 and G.star and G.star.header.gfx.node.flags & GRAPH_RENDER_INVISIBLE == 0 then starBefore = true end
        if s.dialog and s.dialog_texts[s.dialog.id] then
            seen.thanks = s.dialog_texts[s.dialog.id]
            starAtTalk = G.star.activeFlags ~= ACTIVE_FLAG_DEACTIVATED and G.star.oAction
            talkFace = 1e9
            for _, o in ipairs(s.objects) do
                if s.meta[o].model == E_MODEL_BOBOMB_BUDDY then
                    local off = math.abs((o.oFaceAngleYaw - b.atan2s(m.pos.z - o.oPosZ, m.pos.x - o.oPosX) + 0x8000) % 0x10000 - 0x8000)
                    local d = d2(m.pos, o.oPosX, o.oPosZ)
                    if d < 200 then talkFace = off; seen.dist = d end
                end
            end
        end
        return G.closed8 and s.frame_n > G.closed8 + 5 and G.free()
    end)
    ok(G.native == 0, "a explosao original nao toca")
    ok(G.booms == 1, "a explosao gigante aparece uma vez")
    ok(G.stars == 1 and not G.nativeStarCut, "uma estrela so, sem a cena de estrela do jogo por cima")
    ok(G.star.oBehParams == 0, "e a estrela da missao dele (numero 1)")
    ok(not starBefore, "ela so aparece depois da explosao")
    ok(G.minY >= HOME.y and G.minHealth == 0x880, "o Mario nao cai do topo nem perde vida")
    ok(seen.party == 5, "os Bob-ombs rosa chegam (" .. seen.party .. ")")
    ok(seen.thanks and seen.thanks:find("Thank you"), "um deles agradece pelo texto do jogo")
    ok(seen.dist and talkFace < 0x400, "de perto e virado para o Mario (" .. tostring(seen.dist and math.floor(seen.dist)) .. ")")
    ok(starAtTalk == 3, "nessa hora a estrela ja esta parada e solta")
    ok(n ~= nil, "camera, HUD e controle voltam (" .. tostring(n) .. " quadros)")
    ok(G.maxCam < 250, "a camera desliza, sem corte (maior passo " .. math.floor(G.maxCam) .. ")")
    local sd = d2(m.pos, G.star.oPosX, G.star.oPosZ)
    ok(sd > 120 and sd <= 270 and G.star.oPosY - m.pos.y < 160 and G.awards == 0,
        "a estrela fica perto (" .. math.floor(sd) .. "), ao alcance andando, e nao e pega sozinha")
    local still = s:count_objects(E_MODEL_BOBOMB_BUDDY)
    s:run(200)
    ok(still == 5 and s:count_objects(E_MODEL_BOBOMB_BUDDY) == 0, "os Bob-ombs festejam mais um pouco e somem")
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

    print("-- 4) voltando com a missao ja feita: tudo como no jogo")
    G.booms, G.stars = 0, 0
    G.enter()
    G.walk(0, 400)
    s:run(60)
    ok(G.king.oAction == 2 and not s.cam_frozen, "sem cena de chegada")
    G.walk(250, 0)
    G.beat()
    s:run(80)
    ok(G.native == 1 and G.booms == 0 and not s.cam_frozen, "sem cena de derrota: a explosao e a estrela do jogo")
    G.touch(G.star)
    s:run(70)
    ok(m.flags & MARIO_TELEPORTING == 0, "e a saida normal")
    finish(G)

    print("-- 5) interrompido em cada etapa (morte, saida pela pausa, fase recarregada)")
    local bad = {}
    for _, stage in ipairs({ 10, 50, 90, 130, 170 }) do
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
    for _, stage in ipairs({ 5, 60, 110, 190, 260, 330, 420 }) do
        local g = game({ auto_a = 60 })
        g.enter() ; g.king.oAction = 2 ; g.walk(250, 0) ; g.beat()
        g.s:run(200, function() return g.closed8 end)
        g.s:run(stage)
        if not g.s.cam_frozen then bad[#bad + 1] = "derrota " .. stage .. " fora da cena" end
        g.enter({ x = HOME.x, y = HOME.y, z = HOME.z + 1000 }) ; g.s:run(5)
        if not g.free() or g.s:count_objects(E_MODEL_BOBOMB_BUDDY) > 0 or g.s:count_objects(E_MODEL_EXPLOSION) > 0 then bad[#bad + 1] = "derrota " .. stage end
        finish(g)
    end
    ok(#bad == 0, "na derrota: nada sobra, camera, HUD e controle voltam " .. table.concat(bad, ", "))

    print("-- 6) coisas que falham")
    local function defeat(g, dx, dz)
        g.enter() ; g.king.oAction = 2 ; g.walk(dx or 250, dz or 0)
        if g.king_at then g.king.oPosX, g.king.oPosZ = HOME.x + g.king_at[1], HOME.z + g.king_at[2] end
        g.beat()
        return g.s:run(1800, function() return g.closed8 and g.s.frame_n > g.closed8 + 5 and g.free() end)
    end
    local g = game({ no_star = true })
    n = defeat(g)
    local st = g.b.obj_get_first_with_behavior_id(id_bhvStar)
    ok(n and st and st.oBehParams == 0, "o jogo nao cria a estrela: o mod poe uma, da mesma missao") ; finish(g)

    g = game()
    local spawn = g.b.spawn_non_sync_object
    g.b.spawn_non_sync_object = function(bhv, model, ...) if model == E_MODEL_BOBOMB_BUDDY then return nil end return spawn(bhv, model, ...) end
    ok(defeat(g) and g.star.oAction == 3, "sem espaco para os Bob-ombs: a cena termina e a estrela fica") ; finish(g)

    g = game()
    table.insert(g.s.hooks[HOOK_ON_DIALOG], function(id) if g.s.dialog_texts[id] then return false end end)
    ok(defeat(g), "o agradecimento bloqueado por outro mod: a cena termina") ; finish(g)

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
        local x, z = math.cos(math.rad(a)) * 1000, math.sin(math.rad(a)) * 1000
        g.king_at = { x * 0.8, z * 0.8 }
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
    g = game()
    g.enter() ; g.s:run(5)
    g.king.oAction = 2
    g.s:run(30)
    ok(not g.s.cam_frozen, "a chegada lida por outro jogador nao para este") ; finish(g)

    print("-- 9) portugues")
    g = game({ language = "Portuguese" })
    local pt
    table.insert(g.s.hooks[HOOK_ON_DIALOG], function(id) pt = g.s.dialog_texts[id] or pt end)
    defeat(g)
    ok(pt and pt:find("Obrigado"), "o agradecimento sai em portugues")
    local wide = 0
    for line in (pt or ""):gmatch("[^\n]+") do wide = math.max(wide, #line) end
    ok(wide <= 24, "cada linha cabe na caixa (" .. wide .. " letras)") ; finish(g)
end
