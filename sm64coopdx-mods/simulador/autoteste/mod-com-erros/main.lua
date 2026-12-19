-- name: Mod com erros (autoteste do simulador)
-- description: cada linha marcada abaixo tem um erro que o jogo so mostra no console

local o = nil
hook_event(HOOK_MARIO_UPDATE, function(m)
    if m.playerIndex ~= 0 then return end
    set_mario_action(m, ACT_IDLE)                        -- ERRO: faltou um argumento
    m.marioObj.oPosXX = 1                                -- ERRO: campo que nao existe
    m.playerIndex = 3                                    -- ERRO: campo so de leitura
    hud_set_value(HUD_DISPLAY_COINS, "10")               -- ERRO: texto onde vai numero
    if o == nil then
        o = spawn_non_sync_object(id_bhvSparkle, E_MODEL_SPARKLES_ANIMATION, 0, 0, 0, nil)
    else
        o.oPosY = 5                                      -- ERRO: objeto ja apagado pelo jogo
    end
    local x = undefined_function()                       -- ERRO: funcao que nao existe
end)
