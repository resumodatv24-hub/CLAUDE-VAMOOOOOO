"""Desenha as texturas e monta dist/. Uso: python3 build.py (precisa de Pillow)."""
import io, json, zipfile
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
BORDER, PANEL, DARK, LIP, WHITE = "#1e1e1f", "#48494a", "#313233", "#333334", "#ffffff"
GREEN, GREEN_HI, GREEN_LIP = "#3c8527", "#639d52", "#1d4d13"
LIGHT, LIGHT_HI, LIGHT_LIP = "#d0d1d4", "#ecedee", "#58585a"
textures = {}  # nome -> (imagem, nineslice ou None); nineslice = [esquerda, cima, direita, baixo]


def canvas(w, h, fill="#00000000"):
    im = Image.new("RGBA", (w, h), fill)
    return im, ImageDraw.Draw(im)


def add(names, im, nine=None):
    for name in names.split():
        textures[name] = (im, nine)


def flat(names, color):
    add(names, canvas(1, 1, color)[0], 0)


def framed(names, border, fill):
    add(names, canvas(3, 3, border)[0], 1)
    textures[names.split()[0]][0].putpixel((1, 1), Image.new("RGBA", (1, 1), fill).getpixel((0, 0)))


def button(names, face, hi, lip):
    im, d = canvas(3, 5, hi)
    d.point((1, 1), face); d.point((1, 2), face)
    d.rectangle((0, 3, 2, 4), lip)
    add(names, im, [1, 1, 1, 2])


def panel(name, w, h, nine, holes=()):
    im, d = canvas(w, h, PANEL)
    d.rectangle((1, h - 3, w - 2, h - 2), LIP)
    d.line((1, 1, w - 2, 1), "#5a5b5c")
    d.rectangle((0, 0, w - 1, h - 1), outline=BORDER)
    for x0, y0, x1, y1 in holes:
        d.rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), BORDER)
    for hole in holes:
        d.rectangle(hole, "#00000000")
    add(name, im, nine)


def tab(name, w, h, box, open_side, fill, border):
    im, d = canvas(w, h)
    d.rectangle(box, fill, border)
    x0, y0, x1, y1 = box
    side = {"bottom": (x0 + 1, y1, x1 - 1, y1), "right": (x1, y0 + 1, x1, y1 - 1), "left": (x0, y0 + 1, x0, y1 - 1)}[open_side]
    d.line(side, fill)
    add(name, im, [4] * 4)


# Botões: cinza claro no normal, verde ao tocar/focar, como na Ore UI.
button("button_borderless_light pocket_button_default recipe_book_button_borderless_light", LIGHT, LIGHT_HI, LIGHT_LIP)
button("button_borderless_dark", PANEL, "#6d6d6e", LIP)
button("button_borderless_lighthover button_borderless_darkhover pocket_button_hover recipe_book_button_borderless_lighthover", GREEN, GREEN_HI, GREEN_LIP)
button("button_borderless_lightpressed button_borderless_darkpressed recipe_book_button_borderless_lightpressed", "#2a641c", "#549040", "#2a641c")
button("button_borderless_lightpressednohover pocket_button_pressed recipe_book_button_borderless_lightpressednohover", "#b1b2b5", LIGHT, "#b1b2b5")
button("button_borderless_darkpressednohover", DARK, PANEL, DARK)

# Painéis e janelas. Os tamanhos e recortes seguem os do jogo, que as telas usam para posicionar o conteúdo.
panel("dialog_background_opaque", 16, 16, [4] * 4)
panel("dialog_background_opaque_overlap_bottom", 16, 16, [4] * 4)
panel("background_panel", 16, 16, [4] * 4)
panel("NormalButtonThin", 5, 5, [1, 1, 1, 3])
panel("pocket_tab_right_side", 14, 14, [3] * 4)
for name, w, h, nine in [("1", 18, 101, [8, 23, 8, 76]), ("2", 18, 67, [8, 23, 8, 42]), ("3", 18, 33, [8, 23, 8, 8]), ("4", 18, 18, [8] * 4),
                         ("4_thin", 14, 14, [6] * 4), ("5", 18, 61, [8, 17, 8, 42]), ("6", 18, 128, [8, 23, 8, 104]), ("7", 18, 76, [8, 66, 8, 8])]:
    panel(f"dialog_background_hollow_{name}", w, h, nine, [(nine[0], nine[1], w - nine[2] - 1, h - nine[3] - 1)])
panel("dialog_background_hollow_8", 42, 42, [8, 8, 33, 33], [(8, 8, 33, 9), (8, 8, 9, 33)])
framed("background_with_border", BORDER, PANEL)
framed("dropdown_background", BORDER, PANEL)
add("dialog_divider", canvas(3, 1, BORDER)[0], [1, 0, 1, 0])

# Abas do inventário. "Front" é a aba aberta e se junta ao painel.
for side, w, h, back, front, ends in [("Top", 12, 11, (0, 0, 11, 6), (0, 0, 11, 9), ("LeftMost", "RightMost")),
                                      ("Left", 11, 12, (0, 0, 6, 11), (0, 0, 9, 11), ("TopMost", "BottomMost")),
                                      ("Right", 11, 12, (4, 0, 10, 11), (1, 0, 10, 11), ("TopMost", "BottomMost"))]:
    open_side = {"Top": "bottom", "Left": "right", "Right": "left"}[side]
    for end in ("",) + ends:
        tab(f"Tab{side}Back{end}", w, h, back, open_side, DARK, BORDER)
        tab(f"Tab{side}Back{end}Hover", w, h, back, open_side, GREEN, WHITE)
        tab(f"Tab{side}Front{end}", w, h, front, open_side, PANEL, BORDER)
        tab(f"Tab{side}Front{end}Hover", w, h, front, open_side, GREEN, WHITE)
tab("TabTopBackRightMostDark", 12, 11, (0, 0, 11, 6), "bottom", DARK, BORDER)
tab("TabTopBackRightMostDarkHover", 12, 11, (0, 0, 11, 6), "bottom", GREEN, WHITE)

# Interruptores, caixas de seleção e botões de rádio
for state in ("on", "off"):
    for suffix, edge in (("", BORDER), ("_hover", WHITE)):
        on = state == "on"
        im, d = canvas(30, 16)
        d.rectangle((4, 2, 29, 13) if on else (0, 2, 25, 13), GREEN if on else "#8c8d90", edge)
        if on:
            d.rectangle((11, 5, 12, 10), WHITE)
        else:
            d.rectangle((15, 5, 20, 10), None, WHITE)
        x = 20 if on else 0
        d.rectangle((x, 0, x + 9, 15), LIGHT, edge)
        d.line((x + 1, 1, x + 8, 1), LIGHT_HI)
        d.rectangle((x + 1, 13, x + 8, 14), LIGHT_LIP)
        add(f"toggle_{state}{suffix}", im)

CHECK = [(2, 5), (3, 6), (4, 7), (5, 6), (6, 5), (7, 4), (7, 3)]
for names, edge, fill, mark in [("checkbox_space radio_off", BORDER, DARK, None), ("checkbox_spaceHover radio_off_hover", WHITE, DARK, None),
                                ("checkbox_check radio_checked radio_checked_dark", BORDER, GREEN, "check"),
                                ("checkbox_checkHover radio_checked_hover", WHITE, GREEN, "check"),
                                ("radio_on", BORDER, GREEN, "dot"), ("radio_on_hover", WHITE, GREEN, "dot")]:
    im, d = canvas(10, 10)
    d.rectangle((0, 0, 9, 9), fill, edge)
    if mark == "check":
        d.point(CHECK, WHITE)
    elif mark == "dot":
        d.rectangle((3, 3, 6, 6), WHITE)
    add(names, im)

# Controles deslizantes, rolagem e campos de texto
flat("slider_background slider_step_background ScrollRail", DARK)
flat("slider_background_hover slider_step_background_hover", PANEL)
flat("slider_progress slider_step_progress slider_progress_hover slider_step_progress_hover", GREEN)
flat("touchScrollBox newTouchScrollBox", LIGHT)
for name, edge, face, hi, lip in [("slider_button_default", BORDER, LIGHT, LIGHT_HI, LIGHT_LIP), ("slider_button_hover", WHITE, GREEN, GREEN_HI, GREEN_LIP),
                                  ("slider_button_indent", WHITE, "#2a641c", "#549040", GREEN_LIP)]:
    im, d = canvas(6, 6, face)
    d.line((1, 1, 4, 1), hi); d.line((1, 4, 4, 4), lip)
    d.rectangle((0, 0, 5, 5), outline=edge)
    add(name, im, [2] * 4)
framed("ScrollBox", LIGHT_HI, LIGHT)
im, d = canvas(3, 5, BORDER)
d.line((1, 1, 1, 3), LIGHT)
add("ScrollHandle", im, [1, 2, 1, 2])
framed("edit_box_indent", BORDER, DARK)
framed("edit_box_indent_hover", WHITE, DARK)

# Espaços de item
framed("cell_image cell_image_normal cell_image_invert", BORDER, "#8c8d90")
framed("cell_image_darkgrey cell_image_lock", BORDER, DARK)
framed("cell_image_red", BORDER, "#c33636")

# Panorama: 6 imagens de 1024x1024 viram 6 de 16x16 numa cor só.
add(" ".join(f"panorama_{i}" for i in range(6)), canvas(16, 16, DARK)[0])


def png(im):
    out = io.BytesIO()
    im.save(out, "PNG", optimize=True)
    return out.getvalue()


def icon():
    im, d = canvas(16, 16, DARK)
    for y, face, hi, lip in ((2, GREEN, GREEN_HI, GREEN_LIP), (9, LIGHT, LIGHT_HI, LIGHT_LIP)):
        d.rectangle((1, y, 14, y + 5), face, BORDER)
        d.line((2, y + 1, 13, y + 1), hi); d.line((2, y + 4, 13, y + 4), lip)
    return png(im.resize((128, 128), Image.NEAREST))


def pack_files(folder):
    files = {str(p.relative_to(HERE / folder)): p.read_bytes() for p in sorted((HERE / folder).rglob("*")) if p.is_file()}
    files["pack_icon.png"] = icon()
    if folder == "RP":
        for name, (im, nine) in textures.items():
            files[f"textures/ui/{name}.png"] = png(im)
            if nine is not None:
                files[f"textures/ui/{name}.json"] = json.dumps({"nineslice_size": nine, "base_size": im.size}).encode()
    return files


def write_zip(name, files):
    with zipfile.ZipFile(HERE / "dist" / name, "w", zipfile.ZIP_DEFLATED) as z:
        for path, data in files.items():
            z.writestr(zipfile.ZipInfo(path, (2026, 1, 1, 0, 0, 0)), data, zipfile.ZIP_DEFLATED)


if __name__ == "__main__":
    (HERE / "dist").mkdir(exist_ok=True)
    rp, bp = pack_files("RP"), pack_files("BP")
    write_zip("OreUILite-visual.mcpack", rp)
    write_zip("OreUILite.mcaddon", {f"{d}/{p}": data for d, files in (("OreUILite_RP", rp), ("OreUILite_BP", bp)) for p, data in files.items()})
    print(f"{len(textures)} texturas, {sum(im.width * im.height * 4 for im, _ in textures.values()) / 1024:.1f} KB descomprimidas")
