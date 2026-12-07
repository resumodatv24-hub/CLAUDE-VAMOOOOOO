# Drawing mod art with Pillow

There are no image assets to copy: original characters are drawn in code. What makes it
look like FNF: thick dark outlines (6 px at final size), flat colours with one darker side
and one highlight, big readable shapes, exaggerated poses.

## Character recipe

1. One function `draw_char(pose, palette, scale=1.0, over=None)` returning an RGBA image.
   Every pose is a dict of parameters (body lean, squash, head offset, arm elbow/hand
   positions, eyes, mouth). Keep the dict table in one place so poses are easy to tweak.
2. Draw at 2x (supersampling) and downscale with LANCZOS at the end: smooth outlines.
3. Outline technique: draw each shape first in the outline colour, enlarged by the outline
   width, then the fill on top. Limbs: a thick line + circles at the joints, outline first.
4. Canvas and anchor: pick a canvas larger than any pose (a ~760 px tall character needs
   ~1100x960) and a fixed feet point, e.g. (550, 880). Every pose is drawn relative to it.
5. Poses:
   - idle: 3-4 drawings with a small squash (sy 1.0 → 0.955) held for 14 frames total.
   - singLEFT/RIGHT: lean ±6-9° with `sparrow.lean(img, deg, feet)` and an arm pointing that
     way. The opponent faces right, so LEFT points to screen-left. Do **not** slide the whole
     body sideways: feet that move look like a glitch in game.
   - singUP: stretch (sy ~1.05), arm up, eyes up. singDOWN: squash (sy ~0.9), head down.
   - 2 drawings per sing pose: frame 0 strong, frame 1 settled; sequence [a, a, b, b, b, b, b, b].
   - extras: `hey` for intros/outros, and anything a cutscene event needs.
6. Shift with `sparrow.translate()` only. `ImageChops.offset` wraps around: a hand pushed past
   the left edge comes back on the right edge, which is exactly the "broken left/right pose" bug.
7. Build the atlas with `sparrow.save_atlas()`; it warns when art touches the canvas edge.
8. A transformed form (e.g. "angry"/"overdrive") = same drawing with another palette, other
   eyes/mouth and a coloured glow (dilate + blur the alpha, put behind). Separate atlas and
   character json; swap with the `Change Character` event.

Character json position: if the stage puts the opponent at (100, 100) and the feet should land
at world (330, 860): position = (330 - 100 - anchorX, 860 - 100 - anchorY).

## Icons (300x150)

Draw the head only at 150x150 twice: normal, and losing (worried eyes, a crack, sweat).
Recognisable at 75 px: big shapes, strong outline.
**Every icon faces RIGHT in the file.** The opponent's icon (left of the health bar) is shown
as is; the player's icon is mirrored by the engine (`flipX = isPlayer`), so both end up facing
each other. The base `icon-bf.png` faces right too. A player character drawn facing left (as
BF is) needs its head crop mirrored before it goes into the icon. Check with a mock-up: the
opponent icon as is, the player icon mirrored, both on a bar.

## Stage

Wide images (2600-3200 px) for parallax layers: back wall (gradient + details), mid props,
floor with perspective, foreground light cones (blend `add`). Put readable text and signs where
both camera targets can see them; avoid placing busy detail behind the HUD strums.
Check by compositing a preview with the real camera maths (formats.md §7) and the base
BF/GF frames (from the Psych source assets) before shipping.

## Menus and title

- Story week title `images/storymenu/<week>.png`: bold white text with black stroke.
- `menubackgrounds/menu_<bg>.png` 1280x386 banner.
- Title: logo (big outlined title + 3D extrusion: draw the text 12-16 times offset in a dark
  colour, the outline once, then a gradient fill through the text mask), dancer, white
  "press enter" text, 1280x720 background. See formats.md §14 for sizes and json.
- Main menu: 1286x730 background, character on one side, centre column kept calm.
- Fonts: DejaVu Sans Bold is always available on Linux. Measure text with `textlength` and
  shrink until it fits — long Portuguese/Spanish phrases overflow fixed sizes.

## Look at it

Render a contact sheet of all poses (with the canvas border drawn) and a fake in-game frame,
and actually look at the images before delivering. Most art bugs are visible at a glance.
