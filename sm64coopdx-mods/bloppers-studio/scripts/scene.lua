-- O estudio: a fase propria com os tres cubos, a sombra do Mario e o HUD do jogo.
local LEVEL_BLOPPERS_STUDIO = level_register("level_bloppers_studio_entry", COURSE_NONE, "BLOPPERS STUDIO", "studio", 28000, 0, 0, 0)

local scene = { shadow = false }
-- cada cubo tem o seu ponto de chegada na fase
scene.cubes = { { name = "Green cube", node = 0x0A }, { name = "Blue cube", node = 0x0B }, { name = "Pink cube", node = 0x0C } }

function scene.active()
    return gNetworkPlayers[0].currLevelNum == LEVEL_BLOPPERS_STUDIO
end

function scene.enter(i)
    return warp_to_warpnode(LEVEL_BLOPPERS_STUDIO, 1, 0, scene.cubes[i].node)
end

function scene.leave()
    return scene.active() and warp_to_start_level()
end

function scene.toggle_hud()
    if hud_is_hidden() then hud_show() else hud_hide() end
end

function scene.toggle_shadow()
    scene.shadow = not scene.shadow
end

hook_event(HOOK_MARIO_UPDATE, function(m)
    if scene.active() then m.marioObj.header.gfx.shadowInvisible = not scene.shadow end
end)

-- saiu do estudio: o HUD do jogo volta (a sombra o jogo refaz sozinho em cada fase)
local was_active = false
hook_event(HOOK_UPDATE, function()
    local active = scene.active()
    if was_active and not active then hud_show() end
    was_active = active
end)

return scene
