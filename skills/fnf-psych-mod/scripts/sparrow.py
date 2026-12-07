"""Sparrow atlas (PNG + XML) helpers for Psych Engine characters, icons and menus.

Import it from your drawing script:

    import sys; sys.path.insert(0, '<skill>/scripts')
    from sparrow import save_atlas, seq, translate, lean

    idle = [draw(...), ...]                       # PIL RGBA images, ALL the same size
    frames = seq('ghost idle', [idle[0], idle[0], idle[1], ...])   # repeat objects to hold a pose
    save_atlas(frames, 'Mod/images/characters/Ghost')   # writes Ghost.png + Ghost.xml
    char_position((feet_x, feet_y), (canvas_w, canvas_h), scale)   # -> character json "position"

Rules that keep characters from "jumping" in game:
  * every frame of a character has the same canvas size and the same foot anchor;
    then the character json can use offsets [0, 0] for every animation;
  * move a pose with translate() (never ImageChops.offset: it wraps pixels around,
    so a hand cut on the left edge reappears on the right edge);
  * lean with lean(), which rotates about the feet so they stay planted;
  * leave margin: check_frames() reports any frame whose pixels touch the edge.
Identical frames (same Python object) share one region of the sheet, and transparent
borders are trimmed (frameX/frameY keep the original size), so sheets stay small.
"""
import os

from PIL import Image


def seq(prefix, images):
    """('prefix0000', img), ('prefix0001', img)... — the name Psych animations match by prefix."""
    return [(f'{prefix}{i:04d}', im) for i, im in enumerate(images)]


def translate(img, dx, dy):
    """Shift without wrap-around."""
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    out.paste(img, (int(dx), int(dy)), img)
    return out


def lean(img, degrees, feet):
    """Rotate about the feet point (x, y); positive = top leans left."""
    return img.rotate(degrees, resample=Image.BICUBIC, center=feet)


def check_frames(frames):
    """Returns names of frames with opaque pixels on the canvas edge (= clipped art)."""
    bad = []
    for name, im in frames:
        a = im.split()[3]
        w, h = im.size
        edge = [a.crop((0, 0, w, 1)), a.crop((0, h - 1, w, h)), a.crop((0, 0, 1, h)), a.crop((w - 1, 0, w, h))]
        if any(e.getbbox() for e in edge):
            bad.append(name)
    return bad


def save_atlas(frames, out_base, max_w=4096, pad=4, warn_edges=True):
    """frames: list of (frame_name, RGBA image). Writes out_base.png and out_base.xml."""
    if warn_edges:
        bad = check_frames(frames)
        if bad:
            print(f'WARNING {os.path.basename(out_base)}: art touches the frame edge in {sorted(set(bad))[:6]}'
                  f'{"..." if len(set(bad)) > 6 else ""} (enlarge the canvas)')
    uniq, order = {}, []
    for _, im in frames:
        if id(im) not in uniq:
            bbox = im.getbbox() or (0, 0, 1, 1)
            uniq[id(im)] = {'bbox': bbox, 'crop': im.crop(bbox)}
            order.append(id(im))
    items = sorted(order, key=lambda k: -uniq[k]['crop'].height)
    x = y = shelf_h = width = 0
    for k in items:
        c = uniq[k]['crop']
        if x + c.width + pad > max_w:
            x, y, shelf_h = 0, y + shelf_h + pad, 0
        uniq[k]['pos'] = (x, y)
        x += c.width + pad
        shelf_h = max(shelf_h, c.height)
        width = max(width, x)
    sheet = Image.new('RGBA', (max(1, width), max(1, y + shelf_h)), (0, 0, 0, 0))
    for k in items:
        sheet.paste(uniq[k]['crop'], uniq[k]['pos'])
    name = os.path.basename(out_base)
    lines = ['<?xml version="1.0" encoding="utf-8"?>', f'<TextureAtlas imagePath="{name}.png">']
    for fname, im in frames:
        u = uniq[id(im)]
        (px, py), (l, t, r, b) = u['pos'], u['bbox']
        lines.append(f'\t<SubTexture name="{fname}" x="{px}" y="{py}" width="{r - l}" height="{b - t}" '
                     f'frameX="{-l}" frameY="{-t}" frameWidth="{im.width}" frameHeight="{im.height}"/>')
    lines.append('</TextureAtlas>')
    os.makedirs(os.path.dirname(os.path.abspath(out_base)), exist_ok=True)
    sheet.save(out_base + '.png', optimize=True)
    with open(out_base + '.xml', 'w') as f:
        f.write('\n'.join(lines) + '\n')
    print(f'atlas {name}: {len(order)} unique frames, {sheet.width}x{sheet.height}')
    if sheet.width > 8192 or sheet.height > 8192:
        print('WARNING: sheet larger than 8192px; some GPUs cannot load it. Draw smaller or reuse frames.')


def read_frame(png, xml, prefix):
    """Rebuild the first frame whose name starts with prefix (for previews/checks)."""
    import re
    text = open(xml).read()
    sheet = Image.open(png).convert('RGBA')
    for m in re.finditer(r'<SubTexture ([^>]*)/>', text):
        a = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
        if a['name'].startswith(prefix):
            x, y, w, h = (int(a[k]) for k in ('x', 'y', 'width', 'height'))
            fw, fh = int(a.get('frameWidth', w)), int(a.get('frameHeight', h))
            im = Image.new('RGBA', (fw, fh))
            im.paste(sheet.crop((x, y, x + w, y + h)), (-int(a.get('frameX', 0)), -int(a.get('frameY', 0))))
            return im
    return None


def char_position(feet, frame_size, scale=1.0):
    """Character json "position" that puts the feet anchor (x, y on the canvas) exactly on the
    stage json point (opponent / girlfriend / boyfriend).

    With scale != 1, Psych scales about the frame's centre but playAnim() then replaces the
    centring offset with the animation offset, so the frame's corner is drawn at
    x + frameWidth/2 * (1 - scale). This compensates for that (with all offsets [0, 0]).
    """
    (ax, ay), (w, h) = feet, frame_size
    return [-round(ax * scale + w / 2 * (1 - scale)), -round(ay * scale + h / 2 * (1 - scale))]


def portrait_position(xml, dialogue_pos, scale=1.0, centre_x=None, bottom=505):
    """Dialogue portrait json "position" from the atlas: centres the drawn content at centre_x
    (default 330 / 640 / 960 for left / center / right) with the bust's bottom at y=bottom, just
    behind the speech bubble (it starts at y ~455). DialogueBoxPsych places the character at
    x = -60 (left), 640 - w/2 (center) or 1280 - w - 100 (right), y = 60, with w = frame * 0.7 * scale,
    and the same corner shift as char_position(). Use idle/loop offsets [0, 0]."""
    import re
    box, fw, fh = None, 0, 0
    for m in re.finditer(r'<SubTexture ([^>]*)/>', open(xml, encoding='utf-8').read()):
        a = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
        x0, y0 = -int(a.get('frameX', 0)), -int(a.get('frameY', 0))
        b = (x0, y0, x0 + int(a['width']), y0 + int(a['height']))
        fw, fh = int(a.get('frameWidth', a['width'])), int(a.get('frameHeight', a['height']))
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    s = 0.7 * scale
    w = int(fw * s)
    left = {'left': -60, 'center': 640 - w / 2, 'right': 1280 - w - 100}[dialogue_pos] + fw / 2 * (1 - s)
    top = 60 + fh / 2 * (1 - s)
    if centre_x is None:
        centre_x = {'left': 330, 'center': 640, 'right': 960}[dialogue_pos]
    return [round(centre_x - left - (box[0] + box[2]) / 2 * s), round(bottom - top - box[3] * s)]
