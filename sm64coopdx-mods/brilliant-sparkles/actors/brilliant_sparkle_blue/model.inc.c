// Blue copy of the game's star sparkle (actors/sparkle_animation): same five
// textures (taken from the game by name), coloured by the env colour.

Vtx brilliant_sparkle_blue_vtx[4] = {
    {{{ -32, -32, 0 }, 0, {   0, 992 }, { 255, 255, 255, 255 }}},
    {{{  32, -32, 0 }, 0, { 992, 992 }, { 255, 255, 255, 255 }}},
    {{{  32,  32, 0 }, 0, { 992,   0 }, { 255, 255, 255, 255 }}},
    {{{ -32,  32, 0 }, 0, {   0,   0 }, { 255, 255, 255, 255 }}},
};

Gfx brilliant_sparkle_blue_dl_draw[] = {
    gsSPClearGeometryMode(G_LIGHTING),
    gsDPSetCombineMode(G_CC_FADEA, G_CC_FADEA),
    gsDPSetEnvColor(40, 120, 255, 255),
    gsSPTexture(0xFFFF, 0xFFFF, 0, G_TX_RENDERTILE, G_ON),
    gsDPSetTile(G_IM_FMT_IA, G_IM_SIZ_16b, 0, 0, G_TX_LOADTILE, 0, G_TX_CLAMP, 5, G_TX_NOLOD, G_TX_CLAMP, 5, G_TX_NOLOD),
    gsDPLoadSync(),
    gsDPLoadBlock(G_TX_LOADTILE, 0, 0, 1023, 256),
    gsDPSetTile(G_IM_FMT_IA, G_IM_SIZ_16b, 8, 0, G_TX_RENDERTILE, 0, G_TX_CLAMP, 5, G_TX_NOLOD, G_TX_CLAMP, 5, G_TX_NOLOD),
    gsDPSetTileSize(0, 0, 0, 124, 124),
    gsSPVertex(brilliant_sparkle_blue_vtx, 4, 0),
    gsSP2Triangles(0, 1, 2, 0x0, 0, 2, 3, 0x0),
    gsSPTexture(0xFFFF, 0xFFFF, 0, G_TX_RENDERTILE, G_OFF),
    gsSPSetGeometryMode(G_LIGHTING),
    gsDPSetCombineMode(G_CC_SHADE, G_CC_SHADE),
    gsDPSetEnvColor(255, 255, 255, 255),
    gsSPEndDisplayList(),
};

Gfx brilliant_sparkle_blue_dl_0[] = {
    gsDPPipeSync(),
    gsDPSetTextureImage(G_IM_FMT_IA, G_IM_SIZ_16b, 1, sparkles_animation_seg4_texture_04032A88),
    gsSPDisplayList(brilliant_sparkle_blue_dl_draw),
    gsSPEndDisplayList(),
};

Gfx brilliant_sparkle_blue_dl_1[] = {
    gsDPPipeSync(),
    gsDPSetTextureImage(G_IM_FMT_IA, G_IM_SIZ_16b, 1, sparkles_animation_seg4_texture_04033288),
    gsSPDisplayList(brilliant_sparkle_blue_dl_draw),
    gsSPEndDisplayList(),
};

Gfx brilliant_sparkle_blue_dl_2[] = {
    gsDPPipeSync(),
    gsDPSetTextureImage(G_IM_FMT_IA, G_IM_SIZ_16b, 1, sparkles_animation_seg4_texture_04033A88),
    gsSPDisplayList(brilliant_sparkle_blue_dl_draw),
    gsSPEndDisplayList(),
};

Gfx brilliant_sparkle_blue_dl_3[] = {
    gsDPPipeSync(),
    gsDPSetTextureImage(G_IM_FMT_IA, G_IM_SIZ_16b, 1, sparkles_animation_seg4_texture_04034288),
    gsSPDisplayList(brilliant_sparkle_blue_dl_draw),
    gsSPEndDisplayList(),
};

Gfx brilliant_sparkle_blue_dl_4[] = {
    gsDPPipeSync(),
    gsDPSetTextureImage(G_IM_FMT_IA, G_IM_SIZ_16b, 1, sparkles_animation_seg4_texture_04034A88),
    gsSPDisplayList(brilliant_sparkle_blue_dl_draw),
    gsSPEndDisplayList(),
};
