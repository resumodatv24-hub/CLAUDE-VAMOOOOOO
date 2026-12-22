#include <ultra64.h>
#include "sm64.h"
#include "behavior_data.h"
#include "model_ids.h"
#include "seq_ids.h"
#include "dialog_ids.h"
#include "segment_symbols.h"
#include "level_commands.h"

#include "game/level_update.h"

#include "levels/scripts.h"

#include "make_const_nonconst.h"
#include "levels/pc_meadow/header.h"

/* Bob-omb Meadow: new level registered from main.lua with level_register(). */

const LevelScript level_pc_meadow_entry[] = {
	INIT_LEVEL(),
	ALLOC_LEVEL_POOL(),
	MARIO(MODEL_MARIO, 0x00000001, bhvMario),

	AREA(1, pc_meadow_area_1),
		/* every exit of this level (star, death, pause menu) returns to the castle room */
		WARP_NODE(0x0A, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
		WARP_NODE(0xF0, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
		WARP_NODE(0xF1, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
		WARP_NODE(0xF3, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
		OBJECT(MODEL_NONE, -3000, 500, 3000, 0, 135, 0, 0x000A0000, bhvAirborneWarp),
		OBJECT(E_MODEL_BUBBLY_TREE, -3500, -15, 3500, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BUBBLY_TREE, -3600, -49, 1900, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BUBBLY_TREE, -600, 44, 3400, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BUBBLY_TREE, 300, 3, 2600, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BUBBLY_TREE, -3400, 2, -3300, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BUBBLY_TREE, -300, 2, -3500, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BUBBLY_TREE, 3500, -3, 3300, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BUBBLY_TREE, 3300, -13, 1200, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BUBBLY_TREE, -800, -50, 300, 0, 0, 0, 0x00000000, id_bhvTree),
		OBJECT(E_MODEL_BLACK_BOBOMB, -1200, 69, 2600, 0, 0, 0, 0x00000000, id_bhvBobomb),
		OBJECT(E_MODEL_BLACK_BOBOMB, 200, 25, 1500, 0, 0, 0, 0x00000000, id_bhvBobomb),
		OBJECT(E_MODEL_BLACK_BOBOMB, -300, -34, -600, 0, 0, 0, 0x00000000, id_bhvBobomb),
		OBJECT(E_MODEL_BLACK_BOBOMB, 900, 49, 900, 0, 0, 0, 0x00000000, id_bhvBobomb),
		OBJECT(E_MODEL_BLACK_BOBOMB, -2600, -13, -2400, 0, 0, 0, 0x00000000, id_bhvBobomb),
		OBJECT(E_MODEL_GOOMBA, -1800, -33, 700, 0, 0, 0, 0x00000000, id_bhvGoomba),
		OBJECT(E_MODEL_GOOMBA, 1000, -34, 2600, 0, 0, 0, 0x00000000, id_bhvGoomba),
		OBJECT(E_MODEL_GOOMBA, 2600, -7, 400, 0, 0, 0, 0x00000000, id_bhvGoomba),
		OBJECT(E_MODEL_YELLOW_COIN, -2900, 50, 2750, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2720, 52, 2750, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2540, 34, 2750, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2360, 48, 2750, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2180, 63, 2750, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2000, 79, 2750, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2500, 90, 1600, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2500, 90, 1450, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2500, 90, 1300, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2500, 90, 1150, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -2500, 90, 1000, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -1500, 220, -1600, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -1200, 380, -1350, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -900, 540, -1600, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		OBJECT(E_MODEL_YELLOW_COIN, -600, 700, -1350, 0, 0, 0, 0x00000000, id_bhvYellowCoin),
		TERRAIN(pc_meadow_collision),
		MACRO_OBJECTS(pc_meadow_macro_objs),
		SET_BACKGROUND_MUSIC(0x00, SEQ_LEVEL_GRASS),
		TERRAIN_TYPE(TERRAIN_GRASS),
	END_AREA(),

	FREE_LEVEL_POOL(),
	MARIO_POS(1, 135, -3000, 0, 3000),
	CALL(0, lvl_init_or_update),
	CALL_LOOP(1, lvl_init_or_update),
	CLEAR_LEVEL(),
	SLEEP_BEFORE_EXIT(1),
	EXIT(),
};
