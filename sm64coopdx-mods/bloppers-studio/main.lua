-- name: Bloppers Studio
-- description: Estudio para gravar bloopers. Digite \\#ffff40\\/menu\\#dcdcdc\\ para abrir o painel.\n\nCenario: tres cubos gigantes de cor lisa (verde, azul e rosa) para chroma key.\nHUD: esconde ou mostra o HUD e a sombra.\nExpressions: 21 olhos e 2 bocas.\nAnimations: 209 animacoes, uma vez, repetindo ou parada no ultimo quadro.

local scene = require("scripts/scene")
local faces = require("scripts/faces")(require("scripts/eye_list"))
local poses = require("scripts/poses")
local menu = require("scripts/menu")(scene, faces, poses, require("scripts/anim_list"))

hook_chat_command("menu", "- Bloppers Studio: open or close the control panel (/menu stop: stop the animation)", function(msg)
    if msg == "stop" then poses.stop() else menu.set_open(not menu.is_open) end
    return true
end)

-- tambem no menu de pausa (Mods), para quem joga sem teclado
hook_mod_menu_button("Open / close control panel", function() menu.set_open(not menu.is_open) end)
