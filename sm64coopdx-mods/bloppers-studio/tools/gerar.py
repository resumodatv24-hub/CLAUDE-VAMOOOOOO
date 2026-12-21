#!/usr/bin/env python3
"""Generates the assets of Bloppers Studio.

    python3 -I gerar.py level <out_folder>                       C sources of the studio level
    python3 -I gerar.py eyes <extracted_pack> <mod_folder>       textures/*.tex + scripts/eye_list.lua
    python3 -I gerar.py anims <smlua_constants_autogen.c> <mod_folder>   scripts/anim_list.lua

The game compiles <out_folder>/levels/bloppers_studio into level_bloppers_studio_entry.lvl.
"""
import glob, importlib.util, io, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))

# ---------------------------------------------------------------- level
SPACING, HALF, HEIGHT, FLOOR = 20000, 8000, 12000, 6500   # cube centre distance, cube half size, height, floor half size
CUBES = [("green", (0, 255, 0), 0x0A), ("blue", (0, 0, 255), 0x0B), ("pink", (255, 0, 255), 0x0C)]


def level(out):
    spec = importlib.util.spec_from_file_location("levelgen", os.path.join(HERE, "../../PersonalizedCopy/tools/levelgen.py"))
    lg = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(lg)

    class FlatModel(lg.Model):
        """Every material is the PRIMITIVE colour: no lights, no vertex colour, no texture, no fog."""
        def emit_model(self):
            p, out, decl, body = self.prefix, [], [], []
            for name in self.order:
                r, g, b = self.materials[name]
                verts = [v for t in self.render[name] for v in t]
                out.append(f"Vtx {p}_{name}_vtx[{len(verts)}] = {{\n" + "\n".join(
                    f"\t{{{{{{{x}, {y}, {z}}}, 0, {{0, 0}}, {{0xFF, 0xFF, 0xFF, 0xFF}}}}}}," for x, y, z in verts) + "\n};\n")
                cmds = [f"\tgsDPSetPrimColor(0, 0, {r}, {g}, {b}, 255),"]
                for s in range(0, len(verts), 30):
                    n = min(30, len(verts) - s)
                    cmds.append(f"\tgsSPVertex({p}_{name}_vtx + {s}, {n}, 0),")
                    cmds += [f"\tgsSP1Triangle({k}, {k + 1}, {k + 2}, 0)," for k in range(0, n, 3)]
                out.append(f"Gfx {p}_{name}_tri[] = {{\n" + "\n".join(cmds) + "\n\tgsSPEndDisplayList(),\n};\n")
                decl += [f"extern Vtx {p}_{name}_vtx[{len(verts)}];", f"extern Gfx {p}_{name}_tri[];"]
                body.append(f"\tgsSPDisplayList({p}_{name}_tri),")
            out.append(f"Gfx {p}_dl_mesh[] = {{\n\tgsDPPipeSync(),\n\tgsSPClearGeometryMode(G_LIGHTING | G_FOG),\n"
                       "\tgsDPSetCombineLERP(0, 0, 0, PRIMITIVE, 0, 0, 0, PRIMITIVE, 0, 0, 0, PRIMITIVE, 0, 0, 0, PRIMITIVE),\n"
                       "\tgsSPTexture(65535, 65535, 0, 0, 0),\n" + "\n".join(body) +
                       "\n\tgsDPPipeSync(),\n\tgsSPSetGeometryMode(G_LIGHTING),\n"
                       "\tgsDPSetCombineLERP(0, 0, 0, SHADE, 0, 0, 0, SHADE, 0, 0, 0, SHADE, 0, 0, 0, SHADE),\n"
                       "\tgsSPEndDisplayList(),\n};\n")
            out.append(f"Gfx {p}_dl_revert[] = {{\n\tgsDPPipeSync(),\n\tgsSPSetGeometryMode(G_LIGHTING),\n\tgsSPEndDisplayList(),\n}};\n")
            return "\n".join(out), decl + [f"extern Gfx {p}_dl_mesh[];", f"extern Gfx {p}_dl_revert[];"]

    m = FlatModel("bstudio")
    objs = nodes = ""
    for i, (name, rgb, node) in enumerate(CUBES):
        cx, h = (i - 1) * SPACING, HALF
        m.material(name, rgb)
        c = [(cx - h, -h), (cx + h, -h), (cx + h, h), (cx - h, h)]
        # drawn from the inside only, and with no collision at all
        m.poly(name, [(x, 0, z) for x, z in c], (0, 1, 0), col=False)
        m.poly(name, [(x, HEIGHT, z) for x, z in c], (0, -1, 0), col=False)
        for k in range(4):
            (x0, z0), (x1, z1) = c[k], c[(k + 1) % 4]
            m.quad(name, (x0, 0, z0), (x1, 0, z1), (x1, HEIGHT, z1), (x0, HEIGHT, z0),
                   (cx - (x0 + x1) / 2, 0, -(z0 + z1) / 2), col=False)
        # invisible floor: collision only, smaller than the cube so the camera never leaves it
        step = FLOOR // 2
        for ix in range(-2, 2):
            for iz in range(-2, 2):
                x, z = cx + ix * step, iz * step
                m.quad(None, (x, 0, z), (x + step, 0, z), (x + step, 0, z + step), (x, 0, z + step), (0, 1, 0))
        nodes += f"\t\tWARP_NODE(0x{node:02X}, LEVEL_CASTLE_GROUNDS, 0x01, 0x0A, WARP_NO_CHECKPOINT),\n"
        objs += f"\t\tOBJECT(MODEL_NONE, {cx}, 300, 0, 0, 0, 0, 0x00{node:02X}0000, bhvAirborneWarp),\n"
    for node in (0xF0, 0xF1, 0xF3):
        nodes += f"\t\tWARP_NODE(0x{node:02X}, LEVEL_CASTLE_GROUNDS, 0x01, 0x0A, WARP_NO_CHECKPOINT),\n"
    script = f"""\tINIT_LEVEL(),
\tALLOC_LEVEL_POOL(),
\tMARIO(MODEL_MARIO, 0x00000001, bhvMario),

\tAREA(1, bstudio_area_1),
{nodes}{objs}\t\tTERRAIN(bstudio_collision),
\t\tMACRO_OBJECTS(bstudio_macro_objs),
\t\tTERRAIN_TYPE(TERRAIN_STONE),
\tEND_AREA(),

\tFREE_LEVEL_POOL(),
\tMARIO_POS(1, 0, {-SPACING}, 0, 0),
\tCALL(0, lvl_init_or_update),
\tCALL_LOOP(1, lvl_init_or_update),
\tCLEAR_LEVEL(),
\tSLEEP_BEFORE_EXIT(1),
\tEXIT(),
"""
    lg.write_level(out, "bloppers_studio", "level_bloppers_studio_entry", "bstudio_area_1", m, script,
                   "GEO_BACKGROUND_COLOR(0x0001)", "CAMERA_MODE_FREE_ROAM", "Three chroma-key cubes, seen from the inside.")


# ---------------------------------------------------------------- eyes
OPEN, HALF_CLOSED, CLOSED, MUSTACHE = "6B8D43C4", "9FBECEF9", "5D6B0678", "E9FCBF74"
EYES = [   # folder of the pack, id, name in the menu
    ("happy_eyes", "happy", "Happy"), ("sad_eyes", "sad", "Sad"), ("angry_eyes", "angry", "Angry"), ("mad_eyes", "mad", "Mad"),
    ("surprised_eyes", "surprised", "Surprised"), ("confused_eyes", "confused", "Confused"), ("derpy_eyes", "derpy", "Derpy"),
    ("drunk_eyes", "drunk", "Drunk"), ("meh_eyes", "meh", "Meh"), ("sneaky_eyes", "sneaky", "Sneaky"),
    ("stressed_or_sleepy_eyes", "stressed", "Stressed / Sleepy"), ("can_t_sleep_eyes", "cant_sleep", "Can't Sleep"),
    ("look_left", "look_left", "Look Left"), ("look_right", "look_right", "Look Right"), ("eyes_closed", "closed", "Eyes Closed"),
    ("xd_eyes", "xd", "XD"), ("t_t_eyes", "t_t", "T_T"), ("kawaii_sugoii", "kawaii", "Kawaii Sugoii"),
    ("dot_eyes", "dot", "Dot Eyes"), ("swag_glasses", "swag", "Swag Glasses"), ("no_eyes", "none", "No Eyes"),
]
MOUTHS = [("mouth", "mouth_line", "Line Mouth"), ("no_stache", "no_stache", "No Mustache")]
DATA_TYPE_TEXTURE = 2   # data/dynos.cpp.h


def eyes(pack, mod):
    from PIL import Image
    tex_dir = os.path.join(mod, "textures")
    os.makedirs(tex_dir, exist_ok=True)

    def load(folder, code):
        im = Image.open(glob.glob(f"{pack}/{folder}/*{code}*")[0]).convert("RGBA")
        side = 64 if im.width >= 64 else 32
        return im.crop((0, 0, side, side))     # the game only draws power-of-two textures (one pack is 33x32)

    def save(name, im):                        # DynOS_Tex_WriteBinary: type, u8 length + name, s32 size + PNG
        png = io.BytesIO()
        im.save(png, "PNG", optimize=True)
        data = png.getvalue()
        with open(os.path.join(tex_dir, name + ".tex"), "wb") as f:
            f.write(bytes([DATA_TYPE_TEXTURE, len(name)]) + name.encode() + len(data).to_bytes(4, "little") + data)

    lines = ["-- gerado por tools/gerar.py; para somar uma expressao, veja o README",
             "-- id, nome no menu, textura do olho aberto, meio fechado e fechado (sem as duas ultimas: nao pisca)", "local EYES = {"]
    for folder, eid, name in EYES:
        o, h, c = (load(folder, k) for k in (OPEN, HALF_CLOSED, CLOSED))
        save(f"bs_eye_{eid}", o)
        extra = ""
        if h.tobytes() != o.tobytes() or c.tobytes() != o.tobytes():
            save(f"bs_eye_{eid}_half", h)
            save(f"bs_eye_{eid}_closed", c)
            extra = f', half = "bs_eye_{eid}_half", closed = "bs_eye_{eid}_closed"'
        lines.append(f'    {{ id = "{eid}", name = "{name}", open = "bs_eye_{eid}"{extra} }},')
    lines += ["}", "local MOUTHS = {"]
    for folder, mid, name in MOUTHS:
        save(f"bs_{mid}", load(folder, MUSTACHE))
        lines.append(f'    {{ id = "{mid}", name = "{name}", texture = "bs_{mid}" }},')
    lines += ["}", "return { eyes = EYES, mouths = MOUTHS }", ""]
    write_lua(mod, "eye_list.lua", lines)


# ---------------------------------------------------------------- animations
GROUPS = [   # first match wins
    ("Swim", r"SWIM|WATER|FLUTTERKICK|DROWN"),
    ("Story & Stars", r"CREDITS|FINAL_BOWSER|STAR$|STAR_|DOOR|POCKET|THROW_CATCH_KEY|CAP_ON|CAP_OFF|MISSING_CAP"),
    ("Carry & Throw", r"OBJ|BOWSER|HEAVY|GROUND_THROW"),
    ("Fly & Shell", r"FLY|SHELL|CANNON|OWL"),
    ("Climb & Hang", r"POLE|HANDSTAND|LEDGE|CEILING|WIRE_NET"),
    ("Sleep & Cold", r"SLEEP|SHIVER|WAKE|PANTING|COUGHING"),
    ("Hurt & Stuck", r"_KB$|DYING|SUFFOC|STUCK|QUICKSAND|ELECTRO|SHOCKED|BONK|LAVA|GRABBED|STOMACH|FALL_OVER"),
    ("Attack", r"PUNCH|KICK|GROUND_POUND|BREAKDANCE|DIVE"),
    ("Jump & Spin", r"JUMP|FLIP|TWIRL|SPINNING|FALL|LAND"),
    ("Slide & Crouch", r"SLID|CROUCH|CRAWL"),
    ("Walk & Run", r"WALK|RUN|TIPTOE|TURNING|SKID|SIDESTEP|PUSHING"),
    ("Idle", r"."),
]


def anims(src, mod):
    names = re.findall(r'"CHAR_ANIM_([A-Z0-9_]+)=(\d+)', open(src).read())
    groups = {g: [] for g, _ in GROUPS}
    for name, _ in names:
        if name == "MAX":
            continue
        g = next(g for g, rx in GROUPS if re.search(rx, name))
        nice = re.sub(r"_KB$", "_KNOCKBACK", name.replace("KNESS", "KNEES")).replace("_", " ").title()
        groups[g].append((name, re.sub(r"\bObj\b", "Object", nice)))
    order = ["Idle", "Walk & Run", "Jump & Spin", "Attack", "Slide & Crouch", "Hurt & Stuck", "Sleep & Cold",
             "Story & Stars", "Carry & Throw", "Climb & Hang", "Swim", "Fly & Shell"]
    lines = ["-- gerado por tools/gerar.py a partir das constantes CHAR_ANIM_* do jogo", "return {"]
    for g in order:
        lines.append(f'    {{ name = "{g}", anims = {{')
        lines += [f'        {{ CHAR_ANIM_{c}, "{n}" }},' for c, n in groups[g]]
        lines.append("    } },")
    lines += ["}", ""]
    write_lua(mod, "anim_list.lua", lines)
    print({g: [c for c, _ in v] for g, v in groups.items()}, sum(map(len, groups.values())))


def write_lua(mod, name, lines):
    os.makedirs(os.path.join(mod, "scripts"), exist_ok=True)
    with open(os.path.join(mod, "scripts", name), "w", newline="\n") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    {"level": level, "eyes": eyes, "anims": anims}[sys.argv[1]](*sys.argv[2:])
