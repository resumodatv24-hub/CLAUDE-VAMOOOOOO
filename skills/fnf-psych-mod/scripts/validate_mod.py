"""Static checker for a Psych Engine 1.0.x mod folder.

Usage: python validate_mod.py <mod_dir>

Checks that every file the engine will look for exists (in the mod or in the base game),
that JSON/XML parse, that charts use the psych_v1 lane convention, that every note type
and event in the charts has a script, that animation prefixes match atlas frames, and that
character frames are not clipped. Prints ERROR (will crash or break) and WARN (looks wrong).
Exit code 1 when there is any ERROR.
"""
import glob
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = json.load(open(os.path.join(HERE, '..', 'references', 'base-assets-1.0.4.json')))
ERR, WARN = [], []


def err(m):
    ERR.append(m)


def warn(m):
    WARN.append(m)


def fmt_song(name):
    """Paths.formatToSongPath"""
    s = re.sub(r'[~&;:<>#\s]', '-', name)
    s = re.sub(r"[.,'\"%?!]", '', s)
    return s.strip().lower()


def load_json(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:  # noqa: BLE001
        err(f'{path}: invalid JSON ({e})')
        return None


def atlas_frames(base):
    """Frame names of images/<base>.xml, or None if the atlas is not in the mod."""
    xml = base + '.xml'
    if not os.path.exists(xml):
        return None
    try:
        root = ET.parse(xml).getroot()
    except ET.ParseError as e:
        err(f'{xml}: invalid XML ({e})')
        return []
    if not os.path.exists(base + '.png'):
        err(f'{xml}: has no matching PNG')
    return [(st.get('name'), st.attrib) for st in root.iter('SubTexture')]


def check_prefix_overlap(frames, animations, where):
    """addByPrefix pega todo quadro que COMEÇA com o prefixo: 'bf LEFT' também pega 'bf LEFT miss0000'."""
    if not frames:
        return
    names = [n for n, _ in frames]
    by_anim = [(a.get('anim'), a.get('name', '')) for a in animations if not a.get('indices')]
    for anim, pre in by_anim:
        if not pre:
            continue
        for other, opre in by_anim:
            if other == anim or not opre or opre == pre or not opre.startswith(pre):
                continue
            stolen = [n for n in names if n.startswith(opre)]
            if stolen:
                err(f'{where}: anim "{anim}" prefix "{pre}" also grabs the frames of "{other}" ({stolen[0]}...); '
                    f'make the prefix longer (e.g. "{pre}0") or rename one of them')
                break


def check_prefix(frames, prefix, where):
    if frames is None:
        return
    if not any(n.startswith(prefix) for n, _ in frames):
        err(f'{where}: no frame in the atlas starts with "{prefix}"')


def main(mod):
    if not os.path.exists(os.path.join(mod, 'pack.json')):
        warn('pack.json missing: the mod will have no name/description in the Mods menu')
    else:
        load_json(os.path.join(mod, 'pack.json'))
    img = lambda *p: os.path.join(mod, 'images', *p)  # noqa: E731

    for f in glob.glob(os.path.join(mod, '**', '*.json'), recursive=True):
        if '.fnf-build' not in f:
            load_json(f)

    # ---------------- characters
    death_chars = set()
    chars = {os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(mod, 'characters', '*.json'))}
    for name in sorted(chars):
        p = os.path.join(mod, 'characters', name + '.json')
        c = load_json(p)
        if not c:
            continue
        for k in ('animations', 'image', 'healthicon', 'position', 'healthbar_colors'):
            if k not in c:
                err(f'{p}: missing "{k}"')
        frames = atlas_frames(img(*c.get('image', '').split('/')))
        if frames is None:
            err(f'{p}: image "{c.get("image")}" not found (expected images/{c.get("image")}.png + .xml)')
        anims = {a.get('anim') for a in c.get('animations', [])}
        for a in c.get('animations', []):
            check_prefix(frames, a.get('name', ''), f'{p} anim "{a.get("anim")}"')
        check_prefix_overlap(frames, c.get('animations', []), p)
        if 'firstDeath' in anims:
            # personagem de tela de morte (gameOverChar): não precisa de idle/sing
            death_chars.add(name)
            if 'deathLoop' not in anims:
                err(f'{p}: death character has "firstDeath" but no "deathLoop" (the screen freezes on the last frame)')
            if 'deathConfirm' not in anims:
                warn(f'{p}: no "deathConfirm"; on retry the engine just replays "deathLoop"')
        else:
            for need in ('idle', 'singLEFT', 'singDOWN', 'singUP', 'singRIGHT'):
                if need not in anims and not ({'danceLeft', 'danceRight'} <= anims and need == 'idle'):
                    warn(f'{p}: no "{need}" animation')
        if frames:
            sizes = {(a.get('frameWidth', a['width']), a.get('frameHeight', a['height'])) for _, a in frames}
            offsets_zero = all(a.get('offsets', [0, 0]) in ([0, 0], None) for a in c.get('animations', []))
            if len(sizes) > 1 and offsets_zero:
                warn(f'{p}: frames have different sizes {sorted(sizes)[:4]} but all offsets are [0,0]; '
                     'the character will jump between poses')
            clipped = edge_frames(img(*c['image'].split('/')), frames)
            if clipped:
                err(f'{p}: art touches the frame edge (clipped) in {clipped[:5]}')
        icon = c.get('healthicon', '')
        if not (os.path.exists(img('icons', f'icon-{icon}.png')) or os.path.exists(img('icons', f'{icon}.png'))
                or icon in BASE['icons']):
            err(f'{p}: health icon "{icon}" not found (images/icons/icon-{icon}.png, 300x150 = 2 frames of 150)')
        else:
            ip = img('icons', f'icon-{icon}.png')
            if os.path.exists(ip):
                from PIL import Image
                w, h = Image.open(ip).size
                if w != 2 * h and w != h:
                    warn(f'{ip}: icons are 150x150 frames side by side (e.g. 300x150); got {w}x{h}')
    known_chars = chars | set(BASE['characters'])

    # ---------------- stages
    stages = {os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(mod, 'stages', '*.json'))}
    for lua in glob.glob(os.path.join(mod, '**', '*.lua'), recursive=True):
        text = open(lua, encoding='utf-8').read()
        for m in re.finditer(r"make(?:Animated)?LuaSprite\(\s*'[^']*'\s*,\s*'([^']+)'", text):
            imgname = m.group(1)
            if not os.path.exists(img(*imgname.split('/')) + '.png'):
                warn(f'{lua}: sprite image "{imgname}" not in the mod (fine only if it exists in the base game)')
        for m in re.finditer(r"(?:playSound|precacheSound)\(\s*'([^']+)'", text):
            if not os.path.exists(os.path.join(mod, 'sounds', m.group(1) + '.ogg')) and m.group(1) not in BASE['sounds']:
                err(f'{lua}: sound "{m.group(1)}" not found (sounds/{m.group(1)}.ogg)')
        for m in re.finditer(r"startDialogue\(\s*'([^']+)'\s*(?:,\s*'([^']*)')?", text):
            mus = m.group(2)
            if mus and not os.path.exists(os.path.join(mod, 'music', mus + '.ogg')) and mus not in BASE['music']:
                err(f'{lua}: dialogue music "{mus}" not found (music/{mus}.ogg)')
    known_stages = stages | set(BASE['stages'])

    # ---------------- charts
    note_scripts = {os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(mod, 'custom_notetypes', '*'))}
    event_scripts = {os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(mod, 'custom_events', '*'))}
    for ev in event_scripts:
        if not os.path.exists(os.path.join(mod, 'custom_events', ev + '.txt')):
            warn(f'custom_events/{ev}: add {ev}.txt (its description, and what lists it in the Chart Editor)')
    songs_in_data = set()
    for chart in glob.glob(os.path.join(mod, 'data', '*', '*.json')):
        folder = os.path.basename(os.path.dirname(chart))
        base = os.path.basename(chart)[:-5]
        if base in ('events', 'preload') or 'dialogue' in base:
            if 'dialogue' in base:
                check_dialogue(mod, chart)
            continue
        if not (base == folder or base.startswith(folder + '-')):
            continue
        d = load_json(chart)
        if not d:
            continue
        if 'song' in d and isinstance(d['song'], dict):
            d = d['song']
        songs_in_data.add(folder)
        if fmt_song(d.get('song', '')) != folder:
            err(f'{chart}: "song" is "{d.get("song")}" but the folder is "{folder}" (folder must be formatToSongPath(song))')
        if d.get('format') != 'psych_v1':
            warn(f'{chart}: no "format": "psych_v1"; the engine will convert it as a legacy chart '
                 '(lanes 0-3 then mean "whoever mustHitSection says")')
        for k in ('player1', 'player2', 'gfVersion'):
            if d.get(k) and d[k] not in known_chars:
                err(f'{chart}: {k} "{d[k]}" is not a character of the mod or the base game')
        # tela de morte própria (GameOverSubstate.resetVariables lê estes campos)
        goc = d.get('gameOverChar')
        if goc:
            if goc not in known_chars:
                err(f'{chart}: gameOverChar "{goc}" is not a character of the mod or the base game')
            elif goc in chars and goc not in death_chars:
                err(f'{chart}: gameOverChar "{goc}" has no "firstDeath" animation (needs firstDeath, deathLoop, deathConfirm)')
        for k, folder_, lst in (('gameOverSound', 'sounds', 'sounds'), ('gameOverLoop', 'music', 'music'),
                                ('gameOverEnd', 'music', 'music')):
            v = d.get(k)
            if v and not os.path.exists(os.path.join(mod, folder_, v + '.ogg')) and v not in BASE[lst]:
                err(f'{chart}: {k} "{v}" not found ({folder_}/{v}.ogg)')
        if d.get('stage') and d['stage'] not in known_stages:
            err(f'{chart}: stage "{d["stage"]}" not found (stages/{d["stage"]}.json)')
        nplayer = nopp = 0
        for sec in d.get('notes', []):
            for n in sec.get('sectionNotes', []):
                if not (0 <= n[1] <= 7):
                    err(f'{chart}: note with lane {n[1]} (valid 0-7; events go in "events")')
                    break
                if len(n) > 2 and n[2] < 0:
                    err(f'{chart}: negative sustain at {n[0]}')
                nt = n[3] if len(n) > 3 else ''
                if nt and nt not in BASE['note_types'] and nt not in note_scripts:
                    err(f'{chart}: note type "{nt}" has no custom_notetypes/{nt}.lua')
                if n[1] < 4:
                    nplayer += 1
                else:
                    nopp += 1
        if nplayer == 0:
            err(f'{chart}: no player notes (lanes 0-3)')
        for ev in d.get('events', []):
            for sub in ev[1]:
                if sub[0] not in BASE['events'] and sub[0] not in event_scripts:
                    err(f'{chart}: event "{sub[0]}" is neither built-in nor in custom_events/')
                if sub[0] == 'Change Character' and sub[2] not in known_chars:
                    err(f'{chart}: Change Character to unknown "{sub[2]}"')
        sd = os.path.join(mod, 'songs', folder)
        if not os.path.exists(os.path.join(sd, 'Inst.ogg')) and folder not in BASE['songs']:
            err(f'songs/{folder}/Inst.ogg missing')
        if d.get('needsVoices'):
            split = os.path.exists(os.path.join(sd, 'Voices-Player.ogg'))
            single = os.path.exists(os.path.join(sd, 'Voices.ogg'))
            if not split and not single and folder not in BASE['songs']:
                err(f'songs/{folder}: needsVoices is true but there is no Voices-Player.ogg/Voices-Opponent.ogg or Voices.ogg')
            if split and single:
                warn(f'songs/{folder}: both Voices.ogg and Voices-Player.ogg; the engine uses Voices-Player + Voices-Opponent')
            if split and not os.path.exists(os.path.join(sd, 'Voices-Opponent.ogg')):
                warn(f'songs/{folder}: Voices-Player.ogg without Voices-Opponent.ogg (opponent will be silent)')

    # ---------------- weeks
    for wp in glob.glob(os.path.join(mod, 'weeks', '*.json')):
        w = load_json(wp)
        if not w:
            continue
        wname = os.path.splitext(os.path.basename(wp))[0]
        diffs = [x.strip().lower() for x in (w.get('difficulties') or 'Easy, Normal, Hard').split(',') if x.strip()]
        for s in w.get('songs', []):
            folder = fmt_song(s[0])
            for dname in diffs:
                path = os.path.join(mod, 'data', folder, folder + ('' if dname == 'normal' else '-' + dname) + '.json')
                if not os.path.exists(path) and folder not in BASE['songs']:
                    err(f'{wp}: song "{s[0]}" has no {os.path.relpath(path, mod)}')
            icon = s[1] if len(s) > 1 else ''
            if icon and not (os.path.exists(img('icons', f'icon-{icon}.png')) or icon in BASE['icons']):
                err(f'{wp}: freeplay icon "{icon}" not found')
        for ch in w.get('weekCharacters', []):
            if ch and not os.path.exists(img('menucharacters', ch + '.json')) and ch not in BASE['menucharacters']:
                err(f'{wp}: story menu character "{ch}" needs images/menucharacters/{ch}.json')
            elif ch and os.path.exists(img('menucharacters', ch + '.json')):
                mc = load_json(img('menucharacters', ch + '.json')) or {}
                fr = atlas_frames(img('menucharacters', mc.get('image', '')))
                if fr is None:
                    err(f'menucharacters/{ch}.json: atlas images/menucharacters/{mc.get("image")} not found')
                else:
                    check_prefix(fr, mc.get('idle_anim', ''), f'menucharacters/{ch}.json idle_anim')
                    check_prefix(fr, mc.get('confirm_anim', ''), f'menucharacters/{ch}.json confirm_anim')
        if not os.path.exists(img('storymenu', wname + '.png')) and not w.get('hideStoryMode'):
            warn(f'{wp}: no images/storymenu/{wname}.png (the week title in Story Mode)')
        bg = w.get('weekBackground')
        if bg and not os.path.exists(img('menubackgrounds', f'menu_{bg}.png')) and bg not in ('stage',):
            err(f'{wp}: weekBackground "{bg}" needs images/menubackgrounds/menu_{bg}.png (1280x386)')

    # ---------------- achievements / credits / settings
    ap = os.path.join(mod, 'data', 'achievements.json')
    if os.path.exists(ap):
        for a in load_json(ap) or []:
            if not a.get('save'):
                err(f'{ap}: every achievement needs a "save" key')
            elif not os.path.exists(img('achievements', a['save'] + '.png')):
                warn(f'{ap}: no icon images/achievements/{a["save"]}.png (150x150)')
    cp = os.path.join(mod, 'data', 'credits.txt')
    if os.path.exists(cp):
        for i, line in enumerate(open(cp, encoding='utf-8').read().split('\n'), 1):
            parts = line.split('::')
            if len(parts) not in (1, 5):
                err(f'{cp}:{i}: use "Section title" or "Name::icon::Description::Link::HEXCOLOR"')
            if len(parts) == 5 and parts[1] and not os.path.exists(img('credits', parts[1] + '.png')):
                warn(f'{cp}:{i}: icon images/credits/{parts[1]}.png not found (shows missing_icon)')
        if open(cp, encoding='utf-8').read().endswith('\n'):
            warn(f'{cp}: trailing newline adds an empty row to the credits list')

    # ---------------- title screen
    tj = img('gfDanceTitle.json')
    if os.path.exists(tj):
        t = load_json(tj) or {}
        fr = atlas_frames(img('gfDanceTitle'))
        if fr is not None:
            check_prefix(fr, t.get('animation', 'gfDance'), 'gfDanceTitle atlas')
        if t.get('backgroundSprite') and not os.path.exists(img(t['backgroundSprite'] + '.png')):
            err(f'{tj}: backgroundSprite images/{t["backgroundSprite"]}.png not found')
    fr = atlas_frames(img('titleEnter'))
    if fr is not None:
        check_prefix(fr, 'ENTER IDLE', 'titleEnter atlas')
        check_prefix(fr, 'ENTER PRESSED', 'titleEnter atlas')
    fr = atlas_frames(img('logoBumpin'))
    if fr is not None:
        check_prefix(fr, 'logo bumpin', 'logoBumpin atlas')
    if os.path.exists(img('menuBG.png')) and not os.path.exists(img('menuDesat.png')):
        warn('images/menuBG.png without menuDesat.png: the confirm flash will show the base-game image')

    # ---------------- shaders
    for sp in sorted(glob.glob(os.path.join(mod, 'shaders', '*'))):
        if not sp.endswith(('.frag', '.vert')):
            continue
        raw = open(sp, 'rb').read()
        if raw.startswith(b'\xef\xbb\xbf'):
            err(f'{sp}: starts with a UTF-8 BOM; save it without BOM')
        bad = sorted({i for i, line in enumerate(raw.split(b'\n'), 1) if any(c > 127 for c in line)})
        if bad:
            # hxcpp keeps strings with non-ASCII characters as UTF-16, so the GPU receives "#\0p\0r..."
            # and fails at line 1 with "Unknown preprocessing directive ''"
            err(f'{sp}: non-ASCII characters on lines {bad[:8]} (accents count, even in comments): '
                'the shader fails to compile in Psych. Use plain ASCII')
        if sp.endswith('.frag') and b'#pragma header' not in raw:
            warn(f'{sp}: no "#pragma header": openfl_TextureCoordv, bitmap and flixel_texture2D will be undefined')

    for m in ERR:
        print('ERROR', m)
    for m in WARN:
        print('WARN ', m)
    print(f'\n{len(ERR)} errors, {len(WARN)} warnings')
    sys.exit(1 if ERR else 0)


def edge_frames(base, frames):
    """Frames whose trimmed art reaches the frame border (art was cut when drawn)."""
    bad = []
    for name, a in frames:
        fx, fy = -int(a.get('frameX', 0)), -int(a.get('frameY', 0))
        w, h = int(a['width']), int(a['height'])
        fw, fh = int(a.get('frameWidth', w)), int(a.get('frameHeight', h))
        if 'frameWidth' in a and (fx <= 0 or fy <= 0 or fx + w >= fw or fy + h >= fh):
            bad.append(re.sub(r'\d{4}$', '', name))
    return sorted(set(bad))


def check_dialogue(mod, path):
    d = load_json(path)
    if not d:
        return
    for i, line in enumerate(d.get('dialogue', [])):
        p = line.get('portrait', '')
        cj = os.path.join(mod, 'images', 'dialogue', p + '.json')
        if os.path.exists(cj):
            c = load_json(cj) or {}
            exprs = {a.get('anim') for a in c.get('animations', [])}
            if line.get('expression') not in exprs:
                err(f'{path} line {i + 1}: portrait "{p}" has no expression "{line.get("expression")}" ({sorted(exprs)})')
            fr = atlas_frames(os.path.join(mod, 'images', 'dialogue', c.get('image', '')))
            for a in c.get('animations', []):
                check_prefix(fr, a.get('loop_name', ''), f'{cj} loop_name')
                check_prefix(fr, a.get('idle_name', ''), f'{cj} idle_name')
        elif p not in BASE['dialogue']:
            err(f'{path} line {i + 1}: portrait "{p}" not found (images/dialogue/{p}.json); base has {BASE["dialogue"]}')
        if line.get('sound') and not os.path.exists(os.path.join(mod, 'sounds', line['sound'] + '.ogg')) \
                and line['sound'] not in BASE['sounds']:
            err(f'{path} line {i + 1}: sound "{line["sound"]}" not found')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
