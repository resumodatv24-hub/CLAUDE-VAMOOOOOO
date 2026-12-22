-- Roteiro do Story Cutscenes, cena 6: corrida com o Koopa the Quick.
-- O Koopa e uma copia enxuta do codigo da v1.5.1 (koopa_the_quick_act_*, obj_begin_race,
-- cutscene_dialog): a conversa com resposta, a espera de 50 quadros e o tiro de largada.
-- A corrida em si nao e simulada: so se conta quando e quantas vezes ela comeca.
-- uso: lua testar.lua ../story-cutscenes cenarios/story-cutscenes-koopa.lua [-v]
return function(sim0, Sim)
    local START, WP0, WP1 = { x = -4004, z = 5221 }, { x = -2220, y = 204, z = 5520 }, { x = -2020, z = 5820 }
    local function d2(a, b) return math.sqrt((a.x - b.x) ^ 2 + (a.z - b.z) ^ 2) end

    local function game(opts)
        opts = opts or {}
        local s = Sim.new({ verbose = sim0.verbose, floor = opts.floor or function() return 0 end })
        s.auto_a = nil
        s:load_mod(sim0.mod_folder)
        local b, m = s.base, s.marios[0]
        local G = { s = s, b = b, m = m, guns = 0, texts = {}, clicks = 0, health = 0x880, maxCam = 0 }
        local response = 0
        b.get_dialog_response = function() return response end
        b.djui_hud_get_screen_width = function() return 320 end
        b.djui_hud_get_screen_height = function() return 240 end
        b.djui_hud_measure_text = function(t) return #t * 12, 22 end
        b.djui_hud_print_text = function(t, x, _, sc) G.now = t; G.off = math.abs(x + #t * 12 * sc / 2 - 160) end
        local play = b.play_sound
        b.play_sound = function(bits, at) if bits == SOUND_MENU_CHANGE_SELECT then G.clicks = G.clicks + 1 end return play(bits, at) end
        local vanilla = Sim._vanilla_behavior
        s._vanilla_behavior = function(self, o, om)
            if om.bhv ~= id_bhvKoopa then return vanilla(self, o, om) end
            if om.age > 0 then o.oTimer = o.oTimer + 1 end
            if o.oAction ~= o.oPrevAction then o.oTimer, o.oSubAction, o.oPrevAction = 0, 0, o.oAction end
            local near = d2(m.pos, { x = o.oPosX, z = o.oPosZ }) < 400
            if o.oKoopaMovementType < 2 then return end
            if o.oAction == 0 then
                if o.oKoopaTheQuickInitTextboxCooldown > 0 then o.oKoopaTheQuickInitTextboxCooldown = o.oKoopaTheQuickInitTextboxCooldown - 1
                elseif near and m.action == ACT_IDLE then o.oAction = 2 end
            elseif o.oAction == 2 then
                if om.box == nil then
                    b.set_mario_action(m, ACT_READING_NPC_DIALOG, 2)
                    m.usedObj, om.box = o, 0
                elseif om.box < 20 then
                    om.box = om.box + 1
                    if om.box == 20 then b.create_dialog_box(5) end
                elseif s.dialog then   -- read for 20 frames, then 7 frames closing
                    om.box = om.box + 1
                    response = om.box > 40 and (opts.no and 2 or 1) or 0
                    if om.box > 47 then s.dialog, response, om.shut, G.shut = nil, 0, 0, s.frame_n end
                else
                    om.shut = om.shut + 1
                    if om.shut >= 13 then
                        om.box = nil
                        if opts.no then
                            o.oAction, o.oKoopaTheQuickInitTextboxCooldown = 0, 60
                            b.set_mario_action(m, ACT_IDLE, 0)
                        elseif not opts.deaf then
                            o.oAction = 3
                            o.oPathedStartWaypoint = G.wp
                            G.yes = s.frame_n
                        else b.set_mario_action(m, ACT_PC_STORY or m.action, 0) om.box, om.shut = 99, -1e9 end
                    end
                end
            elseif o.oAction == 3 then
                if o.oTimer == 50 then
                    G.guns, G.gunAt = G.guns + 1, s.frame_n
                    o.parentObj.oKoopaRaceEndpointRaceBegun = 1
                elseif o.oTimer > 50 then
                    G.ran = (G.ran or 0) + 1
                    o.oPosX = o.oPosX + 10
                end
            end
        end
        s.actions[ACT_READING_NPC_DIALOG] = function() end
        local L, prev = s.globals.gLakituState, nil
        table.insert(s.hooks[HOOK_UPDATE], function()
            G.now = nil
            s:_fire(HOOK_ON_HUD_RENDER)
            local last = G.texts[#G.texts]
            if G.now ~= (last and last.t) then G.texts[#G.texts + 1] = { t = G.now, at = s.frame_n } end
            G.maxOff = math.max(G.maxOff or 0, G.now and G.off or 0)
            G.health = math.min(G.health, m.health)
            if prev and s.cam_frozen then G.maxCam = math.max(G.maxCam, math.sqrt((L.pos.x - prev.x) ^ 2 + (L.pos.y - prev.y) ^ 2 + (L.pos.z - prev.z) ^ 2)) end
            prev = { x = L.pos.x, y = L.pos.y, z = L.pos.z }
        end)
        G.enter = function(dx, dz, at, kind)
            at = at or START
            s:warp(LEVEL_BOB, { action = ACT_IDLE, pos = { x = at.x + dx * 3, y = 0, z = at.z + dz * 3 }, objects = {
                { bhv = id_bhvKoopaRaceEndpoint, model = E_MODEL_NONE, x = 3304, y = 4242, z = -4603, ref = function(o) G.flag = o end },
                { bhv = id_bhvKoopa, model = E_MODEL_KOOPA_WITH_SHELL, x = at.x, y = 0, z = at.z,
                  ref = function(o) G.k = o; o.oKoopaMovementType = kind or 2; o.oMoveAngleYaw = 0x4000 end } } })
            G.k.parentObj = G.flag
            s:run(5)
            m.pos.x, m.pos.y, m.pos.z = at.x + dx, 0, at.z + dz
            L.pos.x, L.pos.y, L.pos.z = m.pos.x - 300, 250, m.pos.z + 300
            L.focus.x, L.focus.y, L.focus.z = m.pos.x, 100, m.pos.z
        end
        s.stars["0:0"] = 0x01
        G.wp = s.new_object and { pos = WP0 }
        s:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE })
        s:warp(LEVEL_CASTLE, { action = ACT_IDLE })
        G.free = function() return not s.cam_frozen and s.hud and m.action == ACT_IDLE end
        G.sees = function(t) for _, x in ipairs(G.texts) do if x.t == t then return x.at end end end
        G.gun = function() return G.guns > 0 end
        return G
    end
    local function finish(G)
        for _, e in ipairs(G.s.errors) do sim0.errors[#sim0.errors + 1] = e end
        for k, n in pairs(G.s.unsimulated) do sim0.unsimulated[k] = (sim0.unsimulated[k] or 0) + n end
    end
    local function ok(c, msg) sim0:check(c, msg) end
    local function yaw_off(a, b) return math.abs((a - b + 0x8000) % 0x10000 - 0x8000) end

    print("-- 1) da conversa ao GO!")
    local G = game()
    local s, m, k = G.s, G.m, nil
    G.enter(300, 100) ; k = G.k
    local early, heldAt, moved, kmoved, lineAt = false, nil, 0, 0, nil
    local at3
    s:run(400, function()
        if s.dialog and (G.now or m.action == s.mod_env.ACT_PC_STORY) then early = true end
        if not lineAt and m.action == s.mod_env.ACT_PC_STORY then lineAt = s.frame_n end
        if G.now == "3" and not at3 then
            at3 = { x = m.pos.x, z = m.pos.z, kx = k.oPosX, kz = k.oPosZ, yaw = m.faceAngle.y, kyaw = k.oMoveAngleYaw }
        end
        if at3 and not G.gun() then
            moved = math.max(moved, d2(m.pos, at3)) ; kmoved = math.max(kmoved, d2({ x = k.oPosX, z = k.oPosZ }, START))
            if m.action ~= s.mod_env.ACT_PC_STORY then heldAt = s.frame_n end
        end
        return G.gun()
    end)
    ok(not early, "nada comeca com o texto na tela")
    ok(lineAt and lineAt - G.shut <= 2, "eles vao para a largada assim que a caixa fecha (" .. tostring(lineAt and lineAt - G.shut) .. " quadros)")
    local yaw = G.b.atan2s(WP1.z - START.z, WP1.x - START.x)
    local fx, fz = G.b.sins(yaw), G.b.coss(yaw)
    ok(at3 and math.abs((at3.x - at3.kx) * fx + (at3.z - at3.kz) * fz) < 2, "na mesma linha de largada, um ao lado do outro")
    ok(at3 and math.abs(d2(at3, { x = at3.kx, z = at3.kz }) - 220) < 2, "com espaco entre os dois")
    ok(at3 and yaw_off(at3.yaw, yaw) < 0x100 and yaw_off(at3.kyaw, yaw) < 0x100, "os dois virados para o caminho da corrida")
    ok(moved < 1 and kmoved < 1 and heldAt == nil, "parados durante o 3, 2, 1, sem controle")
    ok(G.sees("3") and G.sees("2") - G.sees("3") == 30 and G.sees("1") - G.sees("2") == 30, "3, 2, 1, com 1 segundo cada")
    ok(G.sees("GO!") == G.gunAt and G.sees("GO!") - G.sees("1") <= 31, "o GO! sai no mesmo quadro do tiro do jogo (" .. tostring(G.gunAt - G.sees("1")) .. ")")
    ok(G.free(), "nesse quadro o Mario ja esta livre, com a camera do jogo")
    ok(G.clicks == 3, "um som por numero")
    ok(G.maxOff < 1, "a contagem fica no centro")
    ok(G.maxCam < 200, "a camera desliza, sem corte (maior passo " .. math.floor(G.maxCam) .. ")")
    s:run(120)
    ok(G.guns == 1 and G.ran == 120 and G.free(), "o tiro e um so, e o Koopa corre com a IA do jogo dali em diante")
    ok(G.now == nil and #G.texts == 5, "o GO! some e nada volta a aparecer")
    ok(G.health == 0x880, "o Mario nao perde vida")
    m.pos.x, m.pos.z = k.oPosX + 100, k.oPosZ
    k.oAction = 6
    s:run(200)
    ok(G.guns == 1 and G.clicks == 3 and G.free(), "falar com ele depois da corrida nao repete a contagem")
    finish(G)

    print("-- 2) de todos os lados dele")
    local bad = {}
    for a = 0, 345, 15 do
        for _, r in ipairs({ 150, 390 }) do
            local g = game()
            g.enter(math.cos(math.rad(a)) * r, math.sin(math.rad(a)) * r)
            local close = math.huge
            g.s:run(400, function() if g.shut then close = math.min(close, d2(g.m.pos, START)) end return g.gun() end)
            if g.guns ~= 1 or not g.free() or math.abs(d2(g.m.pos, START) - 220) > 2 or close < 100 then bad[#bad + 1] = a .. "/" .. r .. "/" .. math.floor(close) end
            finish(g)
        end
    end
    ok(#bad == 0, "o Mario chega ao lado sem atravessar o Koopa " .. table.concat(bad, ", "))

    print("-- 3) chao ruim ao lado")
    local right = function(x, z) return (x - START.x) * fz - (z - START.z) * fx end
    local g = game({ floor = function(x, z) return right(x, z) > 150 and -3000 or 0 end })
    g.enter(fz * 140, -fx * 140)
    g.s:run(400, g.gun)
    ok(g.guns == 1 and right(g.m.pos.x, g.m.pos.z) < -200 and g.m.pos.y == 0, "buraco de um lado: vai para o outro") ; finish(g)
    g = game({ floor = function(x, z) return math.abs(right(x, z)) > 150 and -3000 or 0 end })
    g.enter(fz * 140, -fx * 140)
    g.s:run(400, g.gun)
    ok(g.guns == 1 and g.m.pos.y == 0 and g.free(), "buraco dos dois lados: fica onde esta, e a corrida comeca") ; finish(g)

    print("-- 4) recusar, sair e interromper")
    g = game({ no = true })
    g.enter(300, 0)
    g.s:run(80)
    ok(g.guns == 0 and #g.texts == 0 and g.free() and g.k.oAction == 0, "dizer nao: nada comeca, tudo como no jogo") ; finish(g)
    g = game({ deaf = true })
    g.enter(300, 0)
    g.s:run(200)
    ok(g.free() and g.guns == 0 and #g.texts == 0, "se o jogo nao aceitar o sim, o Mario e solto") ; finish(g)
    bad = {}
    for _, n in ipairs({ 5, 30, 60, 90, 120 }) do
        g = game()
        g.enter(300, 0)
        g.s:run(100, function() return g.shut end) ; g.s:run(n)
        if g.free() then bad[#bad + 1] = n .. " fora da cena" end
        g.enter(300, 0)   -- death, or leaving by the pause menu: the level loads again
        if g.now or not (g.free() or g.m.action == ACT_READING_NPC_DIALOG) then bad[#bad + 1] = n .. " sobra" end
        if not g.s:run(400, g.gun) or g.guns ~= 1 or not g.free() then bad[#bad + 1] = n .. " nao recomeca" end
        finish(g)
    end
    ok(#bad == 0, "sair em qualquer etapa: nada sobra, sem tiro, e na volta funciona " .. table.concat(bad, ", "))
    g = game()
    g.enter(300, 0)
    g.s:run(100, function() return g.shut end) ; g.s:run(60)
    local was = g.now
    g.k.activeFlags = ACTIVE_FLAG_DEACTIVATED
    g.s:run(3)
    ok(was == "3" and g.free() and g.now == nil, "se o Koopa sumir, o Mario e solto e a contagem some") ; finish(g)

    print("-- 5) outros Koopas e outro lugar de largada")
    g = game()
    g.enter(300, 0, nil, 1)
    g.k.oAction = 3
    g.s:run(80)
    ok(#g.texts == 0 and g.free(), "um Koopa comum nunca conta") ; finish(g)
    g = game()
    g.enter(300, 0, { x = 0, z = 0 })
    g.s:run(400, g.gun)
    ok(g.guns == 1 and g.free() and yaw_off(g.k.oMoveAngleYaw, g.b.atan2s(WP0.z, WP0.x)) < 0x100, "em mapa modificado, usa a rota que o jogo da") ; finish(g)

    print("-- 6) multijogador")
    g = game()
    g.enter(1500, 0)
    g.k.oAction = 3   -- accepted by another player, from the network
    local t0, held = g.s.frame_n, false
    g.s:run(400, function() if not g.free() then held = true end return g.gun() end)
    ok(g.guns == 1 and g.sees("3") and g.sees("GO!") and not held, "quem nao conversou ve a contagem e continua livre")
    ok(g.gunAt - t0 == G.gunAt - G.yes, "e a largada dele leva o mesmo tempo (" .. g.gunAt - t0 .. " quadros)") ; finish(g)
    g = game()
    g.enter(1500, 0)
    g.flag.oKoopaRaceEndpointRaceBegun, g.k.oAction = 1, 3
    g.s:run(80)
    ok(#g.texts == 0, "quem entra com a corrida em andamento nao ve contagem") ; finish(g)
end
