-- name: Estrela Veloz
-- description: A cada estrela que voce tem, o personagem fica 10% mais rapido (andando, pulando e nadando). Nao tem limite: quanto mais estrelas, mais rapido.

local POR_ESTRELA = 0.10

local function mult(m)
    return 1 + POR_ESTRELA * m.numStars
end

-- o jogo move o Mario pela velocidade (vel) no passo de fisica; aumentamos so ali
-- e devolvemos depois, assim o resto do jogo (pulo longo, BLJ, animacoes) nao muda.
local saved = nil

hook_event(HOOK_BEFORE_PHYS_STEP, function(m, stepType)
    if m.playerIndex ~= 0 or saved then return end
    if (m.action & ACT_GROUP_MASK) == ACT_GROUP_CUTSCENE then return end
    local k = mult(m)
    if k == 1 then return end
    saved = { x = m.vel.x, z = m.vel.z, sx = m.vel.x * k, sz = m.vel.z * k }
    m.vel.x, m.vel.z = saved.sx, saved.sz
end)

local lastStars = -1

hook_event(HOOK_MARIO_UPDATE, function(m)
    if m.playerIndex ~= 0 then return end
    if saved then
        -- se o jogo trocou a velocidade no meio (bateu na parede), fica a do jogo
        if m.vel.x == saved.sx and m.vel.z == saved.sz then
            m.vel.x, m.vel.z = saved.x, saved.z
        end
        saved = nil
    end
    if m.numStars ~= lastStars then
        if lastStars >= 0 then
            djui_chat_message_create(string.format("\\#ffff40\\Estrela Veloz: velocidade x%.2f", mult(m)))
        end
        lastStars = m.numStars
    end
end)
