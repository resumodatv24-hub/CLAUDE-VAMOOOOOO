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
#include "levels/castle_inside/header.h"

/* Replaces the vanilla castle interior (same script name) with one small room. */

const LevelScript level_castle_inside_entry[] = {
	INIT_LEVEL(),
	ALLOC_LEVEL_POOL(),
	MARIO(MODEL_MARIO, 0x00000001, bhvMario),

	AREA(1, pc_room_area_1),
		/* arrival point: every warp into the castle lands here (node 0x00). No door is used for it. */
		OBJECT(MODEL_NONE, 0, 0, 560, 0, 180, 0, 0x00000000, bhvInstantActiveWarp),
		/* the only door. Warp node 0x0A is redirected to the custom level by main.lua */
		OBJECT(E_MODEL_CASTLE_DOOR_0_STARS, 0, 0, -800, 0, 0, 0, 0x000A0000, id_bhvDoorWarp),
		/* two Bob-omb statues next to the door */
		OBJECT(E_MODEL_BLACK_BOBOMB, -330, 0, -680, 0, 0, 0, 0x00000000, id_bhvStaticObject),
		OBJECT(E_MODEL_BLACK_BOBOMB, 330, 0, -680, 0, 0, 0, 0x00000000, id_bhvStaticObject),
		WARP_NODE(0x00, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
		WARP_NODE(0x0A, LEVEL_BOB, 0x01, 0x0A, WARP_NO_CHECKPOINT),
		WARP_NODE(0xF1, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
		TERRAIN(pc_room_collision),
		MACRO_OBJECTS(pc_room_macro_objs),
		SET_BACKGROUND_MUSIC(0x0001, SEQ_LEVEL_INSIDE_CASTLE),
		TERRAIN_TYPE(TERRAIN_STONE),
	END_AREA(),

	FREE_LEVEL_POOL(),
	MARIO_POS(1, 180, 0, 0, 560),
	CALL(0, lvl_init_or_update),
	CALL_LOOP(1, lvl_init_or_update),
	CLEAR_LEVEL(),
	SLEEP_BEFORE_EXIT(1),
	EXIT(),
};
