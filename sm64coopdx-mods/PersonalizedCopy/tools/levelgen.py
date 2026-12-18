#!/usr/bin/env python3
"""Generates the C sources (DynOS / Fast64 layout) for the two PersonalizedCopy levels.

    python3 levelgen.py <mod_folder>

Writes <mod_folder>/levels/castle_inside/... and <mod_folder>/levels/pc_meadow/...
Geometry is untextured: every material is a flat colour lit by the N64 lighting
engine, so no image files or ROM textures are needed.
"""
import math, os, sys


def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


class Model:
    def __init__(self, prefix):
        self.prefix = prefix
        self.materials = {}   # name -> (r, g, b)
        self.order = []
        self.render = {}      # material -> [tri]
        self.collision = {}   # surface -> [tri]

    def material(self, name, rgb):
        self.materials[name] = rgb
        self.order.append(name)
        self.render[name] = []

    def tri(self, mat, a, b, c, hint=None, col=True, surf="SURFACE_DEFAULT"):
        a, b, c = [tuple(int(round(v)) for v in p) for p in (a, b, c)]
        n = cross(sub(b, a), sub(c, b))
        if n == (0, 0, 0):
            return
        if hint is not None and dot(n, hint) < 0:
            b, c = c, b
        if mat is not None:
            self.render[mat].append((a, b, c))
        if col:
            self.collision.setdefault(surf, []).append((a, b, c))

    def quad(self, mat, a, b, c, d, hint=None, **kw):
        self.tri(mat, a, b, c, hint, **kw)
        self.tri(mat, a, c, d, hint, **kw)

    def poly(self, mat, pts, hint, **kw):
        for i in range(1, len(pts) - 1):
            self.tri(mat, pts[0], pts[i], pts[i + 1], hint, **kw)

    # axis aligned box, optionally rotated around its vertical axis (degrees)
    def box(self, mat, cx, cz, sx, sz, y0, y1, yaw=0.0, top=None, col=True, bottom=False):
        r = math.radians(yaw)
        cs, sn = math.cos(r), math.sin(r)

        def P(lx, ly, lz):
            return (cx + lx * cs + lz * sn, ly, cz - lx * sn + lz * cs)
        hx, hz = sx / 2, sz / 2
        corners = [(-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz)]
        tm = top or mat
        self.poly(tm, [P(x, y1, z) for x, z in corners], (0, 1, 0), col=col)
        if bottom:
            self.poly(mat, [P(x, y0, z) for x, z in corners], (0, -1, 0), col=col)
        for i in range(4):
            x0, z0 = corners[i]
            x1, z1 = corners[(i + 1) % 4]
            mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
            hint = sub(P(mx, 0, mz), P(0, 0, 0))
            self.quad(mat, P(x0, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z0), hint, col=col)

    # n-sided prism (hill tiers, pillars, fire pit ring)
    def prism(self, top, side, cx, cz, radius, sides, y0, y1, rot=0.0, col=True, cap=True):
        pts = []
        for i in range(sides):
            a = math.radians(rot) + 2 * math.pi * i / sides
            pts.append((cx + radius * math.cos(a), cz + radius * math.sin(a)))
        if cap:
            self.poly(top, [(x, y1, z) for x, z in pts], (0, 1, 0), col=col)
        for i in range(sides):
            x0, z0 = pts[i]
            x1, z1 = pts[(i + 1) % sides]
            hint = ((x0 + x1) / 2 - cx, 0, (z0 + z1) / 2 - cz)
            self.quad(side, (x0, y0, z0), (x1, y0, z1), (x1, y1, z1), (x0, y1, z0), hint, col=col)

    # inclined plank from (x0,y0,z0) to (x1,y1,z1) with a given width
    def ramp(self, mat, p0, p1, width, thick=40, side=None, col=True):
        dx, dz = p1[0] - p0[0], p1[2] - p0[2]
        L = math.hypot(dx, dz)
        px, pz = -dz / L * width / 2, dx / L * width / 2
        a = (p0[0] + px, p0[1], p0[2] + pz)
        b = (p0[0] - px, p0[1], p0[2] - pz)
        c = (p1[0] - px, p1[1], p1[2] - pz)
        d = (p1[0] + px, p1[1], p1[2] + pz)
        self.quad(mat, a, b, c, d, (0, 1, 0), col=col)
        s = side or mat
        lo = [(p[0], p[1] - thick, p[2]) for p in (a, b, c, d)]
        self.quad(s, a, d, lo[3], lo[0], (px, 0, pz), col=col)
        self.quad(s, b, c, lo[2], lo[1], (-px, 0, -pz), col=col)
        self.quad(s, lo[0], lo[1], lo[2], lo[3], (0, -1, 0), col=False)

    # low-poly sphere, render only unless col=True
    def sphere(self, mat, c, r, seg=10, rings=6, col=False, sy=1.0):
        def P(i, j):
            th = math.pi * j / rings
            ph = 2 * math.pi * i / seg
            return (c[0] + r * math.sin(th) * math.cos(ph), c[1] + r * sy * math.cos(th), c[2] + r * math.sin(th) * math.sin(ph))
        for j in range(rings):
            for i in range(seg):
                a, b, cc, d = P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)
                mid = [(a[k] + cc[k]) / 2 - c[k] for k in range(3)]
                self.tri(mat, a, b, cc, mid, col=col)
                self.tri(mat, a, cc, d, mid, col=col)

    # ------------------------------------------------------------------
    def emit_model(self):
        p = self.prefix
        out = []
        decl = []
        for name in self.order:
            tris = self.render[name]
            if not tris:
                continue
            r, g, b = self.materials[name]
            amb = tuple(int(v * 0.5) for v in (r, g, b))
            out.append(f"Lights1 {p}_{name}_lights = gdSPDefLights1(\n\t0x{amb[0]:02X}, 0x{amb[1]:02X}, 0x{amb[2]:02X},\n"
                       f"\t0x{r:02X}, 0x{g:02X}, 0x{b:02X}, 0x28, 0x28, 0x28);\n")
            decl.append(f"extern Lights1 {p}_{name}_lights;")
        for name in self.order:
            tris = self.render[name]
            if not tris:
                continue
            nv = len(tris) * 3
            lines = []
            for (a, b, c) in tris:
                n = cross(sub(b, a), sub(c, b))
                L = math.sqrt(dot(n, n))
                nn = [int(round(v / L * 127)) & 0xFF for v in n]
                for v in (a, b, c):
                    lines.append(f"\t{{{{{{{v[0]}, {v[1]}, {v[2]}}}, 0, {{0, 0}}, {{0x{nn[0]:02X}, 0x{nn[1]:02X}, 0x{nn[2]:02X}, 0xFF}}}}}},")
            out.append(f"Vtx {p}_{name}_vtx[{nv}] = {{\n" + "\n".join(lines) + "\n};\n")
            decl.append(f"extern Vtx {p}_{name}_vtx[{nv}];")
            dl = []
            for start in range(0, len(tris), 10):
                count = min(10, len(tris) - start)
                dl.append(f"\tgsSPVertex({p}_{name}_vtx + {start * 3}, {count * 3}, 0),")
                for k in range(count):
                    dl.append(f"\tgsSP1Triangle({k * 3}, {k * 3 + 1}, {k * 3 + 2}, 0),")
            dl.append("\tgsSPEndDisplayList(),")
            out.append(f"Gfx {p}_{name}_tri[] = {{\n" + "\n".join(dl) + "\n};\n")
            decl.append(f"extern Gfx {p}_{name}_tri[];")
            out.append(f"Gfx mat_{p}_{name}[] = {{\n\tgsDPPipeSync(),\n"
                       "\tgsDPSetCombineLERP(0, 0, 0, SHADE, 0, 0, 0, ENVIRONMENT, 0, 0, 0, SHADE, 0, 0, 0, ENVIRONMENT),\n"
                       "\tgsSPSetGeometryMode(G_LIGHTING),\n"
                       "\tgsSPTexture(65535, 65535, 0, 0, 0),\n"
                       f"\tgsSPSetLights1({p}_{name}_lights),\n\tgsSPEndDisplayList(),\n}};\n")
            decl.append(f"extern Gfx mat_{p}_{name}[];")
        body = []
        for name in self.order:
            if self.render[name]:
                body.append(f"\tgsSPDisplayList(mat_{p}_{name}),\n\tgsSPDisplayList({p}_{name}_tri),")
        body.append("\tgsSPEndDisplayList(),")
        out.append(f"Gfx {p}_dl_mesh[] = {{\n" + "\n".join(body) + "\n};\n")
        out.append(f"Gfx {p}_dl_revert[] = {{\n\tgsDPPipeSync(),\n\tgsSPSetGeometryMode(G_LIGHTING),\n"
                   "\tgsSPClearGeometryMode(G_TEXTURE_GEN),\n"
                   "\tgsDPSetCombineLERP(0, 0, 0, SHADE, 0, 0, 0, ENVIRONMENT, 0, 0, 0, SHADE, 0, 0, 0, ENVIRONMENT),\n"
                   "\tgsSPTexture(65535, 65535, 0, 0, 0),\n\tgsDPSetEnvColor(255, 255, 255, 255),\n"
                   "\tgsDPSetAlphaCompare(G_AC_NONE),\n\tgsSPEndDisplayList(),\n};\n")
        decl += [f"extern Gfx {p}_dl_mesh[];", f"extern Gfx {p}_dl_revert[];"]
        return "\n".join(out), decl

    def emit_collision(self):
        p = self.prefix
        verts, index = [], {}
        groups = []
        for surf, tris in self.collision.items():
            ids = []
            for t in tris:
                tri = []
                for v in t:
                    if v not in index:
                        index[v] = len(verts)
                        verts.append(v)
                    tri.append(index[v])
                if len(set(tri)) == 3:
                    ids.append(tri)
            groups.append((surf, ids))
        lines = [f"const Collision {p}_collision[] = {{", "\tCOL_INIT(),", f"\tCOL_VERTEX_INIT({len(verts)}),"]
        lines += [f"\tCOL_VERTEX({v[0]}, {v[1]}, {v[2]})," for v in verts]
        for surf, ids in groups:
            lines.append(f"\tCOL_TRI_INIT({surf}, {len(ids)}),")
            lines += [f"\tCOL_TRI({a}, {b}, {c})," for a, b, c in ids]
        lines += ["\tCOL_TRI_STOP(),", "\tCOL_END(),", "};", ""]
        for v in verts:
            assert all(-32768 <= c <= 32767 for c in v), v
        return "\n".join(lines), len(verts), sum(len(i) for _, i in groups)


def bg_color(r, g, b):
    return ((r >> 3) << 11) | ((g >> 3) << 6) | ((b >> 3) << 1) | 1


def write_level(root, folder, level, area_name, model, script_body, background, camera_mode, extra_comment):
    d = os.path.join(root, "levels", folder)
    os.makedirs(os.path.join(d, "area_1"), exist_ok=True)
    p = model.prefix
    model_src, decl = model.emit_model()
    col_src, nverts, ntris = model.emit_collision()

    def w(rel, text):
        with open(os.path.join(d, rel), "w", newline="\n") as f:
            f.write(text)

    w("script.c", f"""#include <ultra64.h>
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
#include "levels/{folder}/header.h"

/* {extra_comment} */

const LevelScript {level}[] = {{
{script_body}}};
""")
    w("geo.c", f"""#include <ultra64.h>
#include "sm64.h"
#include "geo_commands.h"

#include "game/level_geo.h"
#include "game/geo_misc.h"
#include "game/camera.h"
#include "game/moving_texture.h"
#include "game/screen_transition.h"
#include "game/paintings.h"

#include "make_const_nonconst.h"

#include "levels/{folder}/header.h"

#include "levels/{folder}/geo.inc.c"
""")
    w("geo.inc.c", f'#include "levels/{folder}/area_1/geo.inc.c"\n')
    w("leveldata.c", f"""#include <ultra64.h>
#include "sm64.h"
#include "surface_terrains.h"
#include "moving_texture_macros.h"
#include "level_misc_macros.h"
#include "macro_preset_names.h"
#include "special_preset_names.h"
#include "textures.h"
#include "dialog_ids.h"

#include "make_const_nonconst.h"

#include "levels/{folder}/leveldata.inc.c"
""")
    w("leveldata.inc.c", f"""#include "levels/{folder}/area_1/collision.inc.c"
#include "levels/{folder}/area_1/macro.inc.c"
#include "levels/{folder}/model.inc.c"
""")
    guard = folder.upper() + "_HEADER_H"
    w("header.h", f"""#ifndef {guard}
#define {guard}

#include "types.h"
#include "game/moving_texture.h"

extern const LevelScript {level}[];

#include "levels/{folder}/header.inc.h"

#endif
""")
    w("header.inc.h", "\n".join([
        f"extern const GeoLayout {area_name}_geo[];",
        f"extern const GeoLayout {area_name}[];",
        f"extern const Collision {p}_collision[];",
        f"extern const MacroObject {p}_macro_objs[];",
    ] + decl) + "\n")
    w("model.inc.c", model_src)
    w("area_1/collision.inc.c", col_src)
    w("area_1/macro.inc.c", f"const MacroObject {p}_macro_objs[] = {{\n\tMACRO_OBJECT_END(),\n}};\n")
    w("area_1/geo.inc.c", f"""#include "game/envfx_snow.h"

const GeoLayout {area_name}_geo[] = {{
\tGEO_NODE_START(),
\tGEO_OPEN_NODE(),
\t\tGEO_DISPLAY_LIST(LAYER_OPAQUE, {p}_dl_mesh),
\tGEO_CLOSE_NODE(),
\tGEO_RETURN(),
}};
const GeoLayout {area_name}[] = {{
\tGEO_NODE_SCREEN_AREA(10, SCREEN_WIDTH/2, SCREEN_HEIGHT/2, SCREEN_WIDTH/2, SCREEN_HEIGHT/2),
\tGEO_OPEN_NODE(),
\t\tGEO_ZBUFFER(0),
\t\tGEO_OPEN_NODE(),
\t\t\tGEO_NODE_ORTHO(100.0000),
\t\t\tGEO_OPEN_NODE(),
\t\t\t\t{background},
\t\t\tGEO_CLOSE_NODE(),
\t\tGEO_CLOSE_NODE(),
\t\tGEO_ZBUFFER(1),
\t\tGEO_OPEN_NODE(),
\t\t\tGEO_CAMERA_FRUSTUM_WITH_FUNC(45.0000, 100, 30000, geo_camera_fov),
\t\t\tGEO_OPEN_NODE(),
\t\t\t\tGEO_CAMERA({camera_mode}, 0, 0, 0, 0, -100, 0, geo_camera_main),
\t\t\t\tGEO_OPEN_NODE(),
\t\t\t\t\tGEO_BRANCH(1, {area_name}_geo),
\t\t\t\t\tGEO_RENDER_OBJ(),
\t\t\t\t\tGEO_ASM(ENVFX_MODE_NONE, geo_envfx_main),
\t\t\t\tGEO_CLOSE_NODE(),
\t\t\tGEO_CLOSE_NODE(),
\t\tGEO_CLOSE_NODE(),
\t\tGEO_DISPLAY_LIST(LAYER_OPAQUE, {p}_dl_revert),
\tGEO_CLOSE_NODE(),
\tGEO_END(),
}};
""")
    rtris = sum(len(t) for t in model.render.values())
    print(f"{folder}: {rtris} render tris, {ntris} collision tris, {nverts} collision verts")


# ======================================================================
# 1) Castle interior: one small room, one door
# ======================================================================
def build_room():
    m = Model("pc_room")
    m.material("floor_a", (0xB4, 0xAA, 0x96))
    m.material("floor_b", (0x6E, 0x64, 0x5A))
    m.material("carpet", (0x96, 0x14, 0x19))
    m.material("wall", (0xD2, 0xC3, 0xA0))
    m.material("trim", (0x8C, 0x5A, 0x3C))
    m.material("ceiling", (0x46, 0x37, 0x2D))
    m.material("pillar", (0xBE, 0xB4, 0xA5))
    m.material("frame", (0xDC, 0x5A, 0x82))   # pink frame, like Bob-omb Buddy's colour
    m.material("dark", (0x05, 0x05, 0x08))
    m.material("bomb", (0x19, 0x19, 0x1E))
    m.material("eye", (0xF0, 0xF0, 0xF0))
    m.material("gold", (0xDC, 0xB4, 0x28))
    m.material("fuse", (0x5A, 0x46, 0x32))
    m.material("grass", (0x46, 0xA0, 0x37))

    S = 800          # half size of the room
    H = 700          # ceiling height
    T = 200          # floor tile size
    # checkered floor (collision + render)
    for ix in range(-S, S, T):
        for iz in range(-S, S, T):
            mat = "floor_a" if ((ix + iz) // T) % 2 == 0 else "floor_b"
            if -100 <= ix < 100:
                mat = "carpet"   # red carpet from the entrance to the door
            m.quad(mat, (ix, 0, iz), (ix + T, 0, iz), (ix + T, 0, iz + T), (ix, 0, iz + T), (0, 1, 0))
    # ceiling
    m.quad("ceiling", (-S, H, -S), (S, H, -S), (S, H, S), (-S, H, S), (0, -1, 0))
    # walls (inward facing).  North wall has a doorway: x in [-DW, DW], y in [0, DH]
    DW, DH = 170, 330
    m.quad("wall", (-S, 0, S), (S, 0, S), (S, H, S), (-S, H, S), (0, 0, -1))      # south
    m.quad("wall", (-S, 0, -S), (-S, 0, S), (-S, H, S), (-S, H, -S), (1, 0, 0))    # west
    m.quad("wall", (S, 0, -S), (S, 0, S), (S, H, S), (S, H, -S), (-1, 0, 0))       # east
    m.quad("wall", (-S, 0, -S), (-DW, 0, -S), (-DW, H, -S), (-S, H, -S), (0, 0, 1))  # north, left of door
    m.quad("wall", (DW, 0, -S), (S, 0, -S), (S, H, -S), (DW, H, -S), (0, 0, 1))      # north, right of door
    m.quad("wall", (-DW, DH, -S), (DW, DH, -S), (DW, H, -S), (-DW, H, -S), (0, 0, 1))  # above the door
    # skirting trim
    m.box("trim", 0, S - 6, 2 * S, 12, 0, 40, col=False)
    m.box("trim", -S + 6, 0, 12, 2 * S, 0, 40, col=False)
    m.box("trim", S - 6, 0, 12, 2 * S, 0, 40, col=False)
    # alcove behind the door: dark, so the door model reads clearly
    AD = 260
    m.quad("dark", (-DW, 0, -S - AD), (DW, 0, -S - AD), (DW, 0, -S), (-DW, 0, -S), (0, 1, 0))
    m.quad("dark", (-DW, 0, -S - AD), (DW, 0, -S - AD), (DW, DH, -S - AD), (-DW, DH, -S - AD), (0, 0, 1))
    m.quad("dark", (-DW, 0, -S - AD), (-DW, 0, -S), (-DW, DH, -S), (-DW, DH, -S - AD), (1, 0, 0))
    m.quad("dark", (DW, 0, -S - AD), (DW, 0, -S), (DW, DH, -S), (DW, DH, -S - AD), (-1, 0, 0))
    m.quad("dark", (-DW, DH, -S - AD), (DW, DH, -S - AD), (DW, DH, -S), (-DW, DH, -S), (0, -1, 0))
    # pink door frame
    m.box("frame", -DW - 25, -S + 15, 50, 30, 0, DH + 50, col=False)
    m.box("frame", DW + 25, -S + 15, 50, 30, 0, DH + 50, col=False)
    m.box("frame", 0, -S + 15, 2 * DW + 100, 30, DH, DH + 50, col=False)
    # Bob-omb emblem above the door (a little grassy hill with a Bob-omb on it)
    ez, ey = -S + 34, DH + 190
    m.box("grass", 0, ez - 4, 260, 8, ey - 110, ey - 60, col=False)
    m.sphere("bomb", (0, ey, ez + 25), 70, seg=10, rings=6)
    m.box("eye", -22, ez + 92, 14, 6, ey + 5, ey + 40, col=False)
    m.box("eye", 22, ez + 92, 14, 6, ey + 5, ey + 40, col=False)
    m.box("fuse", 0, ez + 25, 12, 12, ey + 65, ey + 105, col=False)
    m.box("gold", 0, ez - 40, 60, 10, ey - 10, ey + 10, col=False)
    m.box("gold", 0, ez - 40, 10, 10, ey - 30, ey + 30, col=False)
    # four corner pillars
    for x in (-S + 90, S - 90):
        for z in (-S + 90, S - 90):
            m.prism("pillar", "pillar", x, z, 60, 8, 0, H, rot=22.5, cap=False)
    # a small pedestal in the middle of the room (minimal decoration)
    m.prism("trim", "trim", 0, 150, 90, 8, 0, 60, rot=22.5)

    script = """\tINIT_LEVEL(),
\tALLOC_LEVEL_POOL(),
\tMARIO(MODEL_MARIO, 0x00000001, bhvMario),

\tAREA(1, pc_room_area_1),
\t\t/* arrival point: every warp into the castle lands here (node 0x00). No door is used for it. */
\t\tOBJECT(MODEL_NONE, 0, 0, 560, 0, 180, 0, 0x00000000, bhvInstantActiveWarp),
\t\t/* the only door. Warp node 0x0A is redirected to the custom level by main.lua */
\t\tOBJECT(E_MODEL_CASTLE_DOOR_0_STARS, 0, 0, -800, 0, 0, 0, 0x000A0000, id_bhvDoorWarp),
\t\t/* two Bob-omb statues next to the door */
\t\tOBJECT(E_MODEL_BLACK_BOBOMB, -330, 0, -680, 0, 0, 0, 0x00000000, id_bhvStaticObject),
\t\tOBJECT(E_MODEL_BLACK_BOBOMB, 330, 0, -680, 0, 0, 0, 0x00000000, id_bhvStaticObject),
\t\tWARP_NODE(0x00, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
\t\tWARP_NODE(0x0A, LEVEL_BOB, 0x01, 0x0A, WARP_NO_CHECKPOINT),
\t\tWARP_NODE(0xF1, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
\t\tTERRAIN(pc_room_collision),
\t\tMACRO_OBJECTS(pc_room_macro_objs),
\t\tSET_BACKGROUND_MUSIC(0x0001, SEQ_LEVEL_INSIDE_CASTLE),
\t\tTERRAIN_TYPE(TERRAIN_STONE),
\tEND_AREA(),

\tFREE_LEVEL_POOL(),
\tMARIO_POS(1, 180, 0, 0, 560),
\tCALL(0, lvl_init_or_update),
\tCALL_LOOP(1, lvl_init_or_update),
\tCLEAR_LEVEL(),
\tSLEEP_BEFORE_EXIT(1),
\tEXIT(),
"""
    return m, script


# ======================================================================
# 2) "Bob-omb Meadow": compact custom level inspired by Bob-omb Battlefield
# ======================================================================
HILL = (1700, -1700)        # centre of the tiered hill
TIERS = [(1500, 400), (1050, 800), (650, 1200)]   # (radius, top height)
SUMMIT_Y = 1200
STAR = (HILL[0] - 150, SUMMIT_Y + 160, HILL[1] + 150)
FIREPIT = (HILL[0] + 260, HILL[1] - 260)
SPAWN = (-3000, 3000)
BRIDGE_X = -2500
RAVINE_Z = 1300


def ground_height(x, z):
    h = 45 * math.sin(x / 650.0) * math.cos(z / 820.0) + 30 * math.sin((x + z) / 1300.0)
    # ravine along z = RAVINE_Z, from the west edge until x = -400 (then it rises back)
    d = abs(z - RAVINE_Z)
    if x < -400 and d < 380:
        depth = 360 * min(1.0, (380 - d) / 140.0)
        fade = min(1.0, (-400 - x) / 700.0)
        h -= depth * fade
    # flatten the spawn and the area around the hill base
    if math.hypot(x - SPAWN[0], z - SPAWN[1]) < 500:
        h *= 0.2
    return h


def build_meadow():
    m = Model("pc_meadow")
    m.material("grass", (0x5A, 0xB4, 0x3C))
    m.material("grass2", (0x46, 0x96, 0x32))
    m.material("dirt", (0x9B, 0x6E, 0x41))
    m.material("cliff", (0x82, 0x6E, 0x5A))
    m.material("wood", (0xA0, 0x6E, 0x3C))
    m.material("wood_dark", (0x6E, 0x46, 0x28))
    m.material("stone", (0x8C, 0x8C, 0x91))
    m.material("ash", (0x28, 0x23, 0x23))
    m.material("bomb", (0x19, 0x19, 0x1E))
    m.material("eye", (0xF0, 0xF0, 0xF0))
    m.material("gold", (0xDC, 0xB4, 0x28))
    m.material("fuse", (0x5A, 0x46, 0x32))
    m.material("pink", (0xDC, 0x5A, 0x82))

    E = 4000      # half size of the playable square
    C = 250       # ground cell size
    n = 2 * E // C
    hs = [[ground_height(-E + i * C, -E + j * C) for j in range(n + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(n):
            x0, z0 = -E + i * C, -E + j * C
            p00 = (x0, hs[i][j], z0)
            p10 = (x0 + C, hs[i + 1][j], z0)
            p11 = (x0 + C, hs[i + 1][j + 1], z0 + C)
            p01 = (x0, hs[i][j + 1], z0 + C)
            low = min(p[1] for p in (p00, p10, p11, p01))
            mat = "dirt" if low < -120 else ("grass" if (i // 2 + j // 2) % 2 == 0 else "grass2")
            m.quad(mat, p00, p10, p11, p01, (0, 1, 0))
    # perimeter cliffs (inward facing walls, 1800 high) and a rim on top
    top = 1800
    for (a, b, hint) in [((-E, -E), (E, -E), (0, 0, 1)), ((E, -E), (E, E), (-1, 0, 0)),
                         ((E, E), (-E, E), (0, 0, -1)), ((-E, E), (-E, -E), (1, 0, 0))]:
        m.quad("cliff", (a[0], -600, a[1]), (b[0], -600, b[1]), (b[0], top, b[1]), (a[0], top, a[1]), hint)
    m.quad("grass2", (-E - 600, top, -E - 600), (E + 600, top, -E - 600), (E + 600, top, -E), (-E - 600, top, -E), (0, 1, 0))
    m.quad("grass2", (-E - 600, top, E), (E + 600, top, E), (E + 600, top, E + 600), (-E - 600, top, E + 600), (0, 1, 0))
    m.quad("grass2", (-E - 600, top, -E), (-E, top, -E), (-E, top, E), (-E - 600, top, E), (0, 1, 0))
    m.quad("grass2", (E, top, -E), (E + 600, top, -E), (E + 600, top, E), (E, top, E), (0, 1, 0))
    # death plane far below (only reached if something goes wrong)
    m.quad(None, (-8000, -2500, -8000), (8000, -2500, -8000), (8000, -2500, 8000), (-8000, -2500, 8000), (0, 1, 0),
           surf="SURFACE_DEATH_PLANE")

    # ---- the tiered hill (like the mountain of Bob-omb Battlefield) ----
    hx, hz = HILL
    for k, (r, y) in enumerate(TIERS):
        m.prism("grass" if k % 2 == 0 else "grass2", "cliff", hx, hz, r, 12, -300, y, rot=15)
    # wooden ramps between tiers (rise 400 over ~950 units)
    r0, r1, r2 = TIERS[0][0], TIERS[1][0], TIERS[2][0]
    m.ramp("wood", (hx - r0 - 900, ground_height(hx - r0 - 900, hz) + 5, hz), (hx - r0 + 60, 400, hz), 320, side="wood_dark")
    m.ramp("wood", (hx, 400, hz + r0 - 60), (hx, 800, hz + r1 - 120), 300, side="wood_dark")
    # ramp 2->3 runs along the east side of tier 2
    m.ramp("wood", (hx + r1 - 180, 800, hz + 200), (hx + r2 - 60, 1200, hz - 250), 280, side="wood_dark")
    # fences on the summit edge
    for i in range(12):
        a = math.radians(15) + 2 * math.pi * i / 12
        if i in (0, 11):
            continue   # leave the ramp side open
        fx, fz = hx + (r2 - 40) * math.cos(a), hz + (r2 - 40) * math.sin(a)
        m.box("wood_dark", fx, fz, 24, 24, SUMMIT_Y, SUMMIT_Y + 150, col=False)
        b = math.radians(15) + 2 * math.pi * (i + 0.5) / 12
        m.box("wood", hx + (r2 - 40) * math.cos(b), hz + (r2 - 40) * math.sin(b), 330, 14,
              SUMMIT_Y + 90, SUMMIT_Y + 120, yaw=-math.degrees(b) + 90, col=False)
    # the fire pit on the summit: a cold stone ring with ash (fire only appears in the cinematic)
    fx, fz = FIREPIT
    m.prism("stone", "stone", fx, fz, 170, 10, SUMMIT_Y, SUMMIT_Y + 60, cap=False)
    m.prism("stone", "stone", fx, fz, 130, 10, SUMMIT_Y, SUMMIT_Y + 60, cap=False)
    m.prism("ash", "ash", fx, fz, 130, 10, SUMMIT_Y, SUMMIT_Y + 8, col=False)

    # ---- wooden bridge over the ravine ----
    bz0, bz1 = RAVINE_Z + 420, RAVINE_Z - 420
    m.box("wood", BRIDGE_X, RAVINE_Z, 320, 2 * 420 + 120, -10, 20, top="wood")
    for z in (bz0, RAVINE_Z, bz1):
        for x in (BRIDGE_X - 150, BRIDGE_X + 150):
            m.box("wood_dark", x, z, 30, 30, -400, 140, col=(z == RAVINE_Z))
    for x in (BRIDGE_X - 150, BRIDGE_X + 150):
        m.box("wood_dark", x, RAVINE_Z, 16, 2 * 420, 100, 125, col=False)

    # ---- wooden scaffold (stairs of platforms) in the west meadow ----
    sx, sz = -1500, -1600
    steps = [(0, 0, 160), (300, 250, 320), (600, 0, 480), (900, 250, 640)]
    for dx, dz, y in steps:
        x, z = sx + dx, sz + dz
        m.box("wood", x, z, 320, 320, y - 40, y, top="wood")
        for ox in (-140, 140):
            for oz in (-140, 140):
                m.box("wood_dark", x + ox, z + oz, 30, 30, ground_height(x + ox, z + oz) - 50, y - 40)

    # ---- fences along the path from the spawn ----
    for k in range(9):
        x = -3500 + k * 330
        for zz in (2400,):
            y = ground_height(x, zz)
            m.box("wood_dark", x, zz, 26, 26, y - 30, y + 140, col=True)
            if k < 8:
                y2 = ground_height(x + 165, zz)
                m.box("wood", x + 165, zz, 330, 14, y2 + 80, y2 + 110, col=False)

    # ---- big Bob-omb statue near the spawn ----
    bx, bz = -2300, 3100
    by = ground_height(bx, bz)
    m.box("stone", bx, bz, 420, 420, by - 50, by + 120)
    m.sphere("bomb", (bx, by + 370, bz), 250, seg=12, rings=8, col=True)
    m.box("eye", bx - 70, bz + 246, 40, 10, by + 380, by + 480, col=False)
    m.box("eye", bx + 70, bz + 246, 40, 10, by + 380, by + 480, col=False)
    m.box("fuse", bx, bz, 40, 40, by + 615, by + 720, col=False)
    m.box("gold", bx, bz - 270, 30, 50, by + 330, by + 410, col=False)
    m.box("gold", bx, bz - 300, 220, 20, by + 310, by + 430, col=False)
    m.box("pink", bx - 160, bz + 60, 120, 160, by + 120, by + 170, col=False)
    m.box("pink", bx + 160, bz + 60, 120, 160, by + 120, by + 170, col=False)

    def obj(model, x, z, yoff, yaw, param, bhv):
        y = int(ground_height(x, z) + yoff)
        return f"\t\tOBJECT({model}, {int(x)}, {y}, {int(z)}, 0, {yaw}, 0, 0x{param:08X}, {bhv}),\n"

    objs = ""
    objs += f"\t\tOBJECT(MODEL_NONE, {SPAWN[0]}, 500, {SPAWN[1]}, 0, 135, 0, 0x000A0000, bhvAirborneWarp),\n"
    # trees
    for (x, z) in [(-3500, 3500), (-3600, 1900), (-600, 3400), (300, 2600), (-3400, -3300), (-300, -3500),
                   (3500, 3300), (3300, 1200), (-800, 300)]:
        objs += obj("E_MODEL_BUBBLY_TREE", x, z, 0, 0, 0, "id_bhvTree")
    # walking Bob-ombs and Goombas
    for (x, z) in [(-1200, 2600), (200, 1500), (-300, -600), (900, 900), (-2600, -2400)]:
        objs += obj("E_MODEL_BLACK_BOBOMB", x, z, 0, 0, 0, "id_bhvBobomb")
    for (x, z) in [(-1800, 700), (1000, 2600), (2600, 400)]:
        objs += obj("E_MODEL_GOOMBA", x, z, 0, 0, 0, "id_bhvGoomba")
    # coin trails
    for k in range(6):
        objs += obj("E_MODEL_YELLOW_COIN", -2900 + k * 180, 2750, 60, 0, 0, "id_bhvYellowCoin")
    for k in range(5):
        objs += f"\t\tOBJECT(E_MODEL_YELLOW_COIN, {BRIDGE_X}, 90, {RAVINE_Z + 300 - k * 150}, 0, 0, 0, 0x00000000, id_bhvYellowCoin),\n"
    for dx, dz, y in steps:
        objs += f"\t\tOBJECT(E_MODEL_YELLOW_COIN, {sx + dx}, {y + 60}, {sz + dz}, 0, 0, 0, 0x00000000, id_bhvYellowCoin),\n"

    script = f"""\tINIT_LEVEL(),
\tALLOC_LEVEL_POOL(),
\tMARIO(MODEL_MARIO, 0x00000001, bhvMario),

\tAREA(1, pc_meadow_area_1),
\t\t/* every exit of this level (star, death, pause menu) returns to the castle room */
\t\tWARP_NODE(0x0A, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
\t\tWARP_NODE(0xF0, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
\t\tWARP_NODE(0xF1, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
\t\tWARP_NODE(0xF3, LEVEL_CASTLE, 0x01, 0x00, WARP_NO_CHECKPOINT),
{objs}\t\tTERRAIN(pc_meadow_collision),
\t\tMACRO_OBJECTS(pc_meadow_macro_objs),
\t\tSET_BACKGROUND_MUSIC(0x00, SEQ_LEVEL_GRASS),
\t\tTERRAIN_TYPE(TERRAIN_GRASS),
\tEND_AREA(),

\tFREE_LEVEL_POOL(),
\tMARIO_POS(1, 135, {SPAWN[0]}, 0, {SPAWN[1]}),
\tCALL(0, lvl_init_or_update),
\tCALL_LOOP(1, lvl_init_or_update),
\tCLEAR_LEVEL(),
\tSLEEP_BEFORE_EXIT(1),
\tEXIT(),
"""
    return m, script


def main():
    root = sys.argv[1]
    m, s = build_room()
    write_level(root, "castle_inside", "level_castle_inside_entry", "pc_room_area_1", m, s,
                f"GEO_BACKGROUND_COLOR(0x{bg_color(0, 0, 0):04X})", "CAMERA_MODE_FREE_ROAM",
                "Replaces the vanilla castle interior (same script name) with one small room.")
    m, s = build_meadow()
    write_level(root, "pc_meadow", "level_pc_meadow_entry", "pc_meadow_area_1", m, s,
                "GEO_BACKGROUND(BACKGROUND_OCEAN_SKY, geo_skybox_main)", "CAMERA_MODE_FREE_ROAM",
                "Bob-omb Meadow: new level registered from main.lua with level_register().")
    print("STAR", STAR, "FIREPIT", FIREPIT, "SUMMIT_Y", SUMMIT_Y, "HILL", HILL)


if __name__ == "__main__":
    main()
