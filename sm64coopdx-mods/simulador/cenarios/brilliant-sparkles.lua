-- Roteiro do Brilliant Sparkles: cores dos brilhos, quem brilha e o limite por quadro.
-- uso: lua testar.lua ../brilliant-sparkles cenarios/brilliant-sparkles.lua [-v]
return function(sim, Sim)
    local function model_of(name)
        for i, n in ipairs(sim.custom_models or {}) do if n == name then return E_MODEL_MAX + i - 1 end end
    end
    local RED, BLUE, YELLOW = model_of("brilliant_sparkle_red_geo"), model_of("brilliant_sparkle_blue_geo"), E_MODEL_SPARKLES_ANIMATION

    print("-- 1) os brilhos do proprio jogo ficam amarelos")
    local set = {}
    for _, s in ipairs(sim.gfx_set) do set[s.dl .. "#" .. s.i] = s.text end
    sim:check(set["sparkles_animation_seg4_dl_04035288#3"] == "gsDPSetEnvColor(255, 215, 0, 255)",
        "brilho de estrela: a cor (env) vira amarelo")
    sim:check(set["sparkles_animation_seg4_dl_04035288#15"] == nil, "o branco do fim da lista fica (nao pinta o resto do jogo)")
    sim:check(set["sparkles_seg4_dl_0402A490#1"] == "gsDPSetCombineMode(G_CC_MODULATERGBA_PRIM, G_CC_MODULATERGBA_PRIM)",
        "brilho comum: textura x cor")
    sim:check(set["sparkles_seg4_dl_0402A490#4"] == "gsDPSetPrimColor(0, 0, 255, 215, 0, 255)", "brilho comum: a cor e amarela")
    sim:check(set["sparkles_seg4_dl_0402A490#11"] == nil, "a lista volta ao normal no fim")
    sim:check(RED ~= nil and BLUE ~= nil, "os modelos vermelho e azul existem em actors/")

    print("-- 2) cada um brilha na sua cor")
    local src = {}
    local function at(name, bhv, x, z, hidden)
        return { bhv = bhv, model = 0, x = x, y = 0, z = z, ref = function(o)
            src[o] = name
            if hidden then o.header.gfx.node.flags = 0 end
        end }
    end
    sim:warp(LEVEL_BOB, { action = ACT_IDLE, pos = { x = 0, y = 0, z = 0 }, objects = {
        at("moeda amarela", id_bhvYellowCoin, 400, 0),
        at("moeda vermelha", id_bhvRedCoin, -400, 0),
        at("moeda azul", id_bhvBlueCoinJumping, 0, 400),
        at("estrela", id_bhvStar, 0, -400),
        at("moeda longe", id_bhvYellowCoin, 6000, 0),
        at("moeda azul escondida", id_bhvHiddenBlueCoin, 400, 400, true),
    } })
    local got, seen, perFrame = {}, {}, 0
    local function nearest(o)
        local best, bd
        for s, name in pairs(src) do
            local d = (s.oPosX - o.oPosX) ^ 2 + (s.oPosZ - o.oPosZ) ^ 2
            if not bd or d < bd then best, bd = name, d end
        end
        return best
    end
    sim:run(240, function(s)
        local n = 0
        for _, o in ipairs(s.objects) do
            if s.meta[o].bhv == id_bhvSparkle and not seen[o] then
                seen[o], n = true, n + 1
                local name = nearest(o)
                got[name] = got[name] or {}
                got[name][s.meta[o].model] = (got[name][s.meta[o].model] or 0) + 1
            end
        end
        perFrame = math.max(perFrame, n)
    end)
    local function only(name, model, label)
        local g = got[name] or {}
        local total, right = 0, g[model] or 0
        for _, c in pairs(g) do total = total + c end
        sim:check(right >= 5 and right == total, name .. ": brilho " .. label .. " (" .. right .. " de " .. total .. ")")
    end
    only("moeda amarela", YELLOW, "amarelo")
    only("moeda vermelha", RED, "vermelho")
    only("moeda azul", BLUE, "azul")
    only("estrela", YELLOW, "amarelo")
    sim:check(got["moeda longe"] == nil, "moeda longe do Mario nao brilha")
    sim:check(got["moeda azul escondida"] == nil, "moeda azul ainda escondida nao brilha")

    print("-- 3) fase cheia de moedas: limite por quadro")
    local many = {}
    for i = 1, 200 do many[i] = { bhv = id_bhvYellowCoin, model = 0, x = (i % 20) * 100, y = 0, z = (i // 20) * 100 } end
    many[#many + 1] = { bhv = id_bhvRedCoin, model = 0, x = -300, y = 0, z = 0 }
    sim:warp(LEVEL_BOB, { action = ACT_IDLE, pos = { x = 0, y = 0, z = 0 }, objects = many })
    local maxNew, maxLive, redSeen = 0, 0, 0
    sim:run(120, function(s)
        local new, live = 0, 0
        for _, o in ipairs(s.objects) do
            if s.meta[o].bhv == id_bhvSparkle then
                live = live + 1
                if s.meta[o].age == 0 then   -- spawned this frame (in HOOK_UPDATE, after the objects ran)
                    new = new + 1
                    if s.meta[o].model == RED then redSeen = redSeen + 1 end
                end
            end
        end
        maxNew, maxLive = math.max(maxNew, new), math.max(maxLive, live)
    end)
    sim:check(maxNew <= 8, "no maximo 8 brilhos novos por quadro (deu " .. maxNew .. ")")
    sim:check(maxLive <= 80, "no maximo ~80 brilhos ao mesmo tempo (deu " .. maxLive .. ")")
    sim:check(redSeen >= 3, "a moeda vermelha ainda brilha no meio de 200 amarelas (" .. redSeen .. ")")
end
