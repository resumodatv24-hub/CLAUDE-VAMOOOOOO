if not retroCharAPI then return end

SMB_PINK = retroCharAPI.SMB_PINK
SMB_RED = retroCharAPI.SMB_RED
SMB_WHITE = retroCharAPI.SMB_WHITE
SMB_OFFWHITE = retroCharAPI.SMB_OFFWHITE

function setup_retro_sprites()
    retroCharAPI.add_cs_character_sprites(CT_SONIC, get_texture_info("sonic_0"), get_texture_info("sonic_1"))
    retroCharAPI.add_cs_character_palette(CT_SONIC, {SKIN, CAP, GLOVES}, {SKIN, SMB_RED, GLOVES}, 2, 3)
end

hook_event(HOOK_ON_MODS_LOADED, setup_retro_sprites)