"""Monta os atlases (Sparrow) de todos os personagens do mod "Última Luz", ícones,
personagens do Story Mode, retratos de diálogo e a Lumi dançando na tela de título.

Uso: python arte_build.py [chars|dupla|icons|menu|portraits|title|all]
"""
import os
import sys

from PIL import Image, ImageDraw

import arte_bf as B
import arte_dupla as D
import arte_lumi as L
import arte_pompom as P
from arte_base import IMG, OUT, sparrow

seq = sparrow.seq
DIRS = (('LEFT', 'left'), ('DOWN', 'down'), ('UP', 'up'), ('RIGHT', 'right'))
NUDGE = {'left': (-6, 0), 'right': (6, 0), 'up': (0, -6), 'down': (0, 6)}
IDLE14 = ['idle0', 'idle0', 'idle1', 'idle1', 'idle2', 'idle2', 'idle2', 'idle2', 'idle1', 'idle1', 'idle1',
          'idle0', 'idle0', 'idle0']


def save(frames, rel, pad=4):
    sparrow.save_atlas(frames, os.path.join(IMG, rel), pad=pad)


# o shader glitch-rgb desloca a leitura em até 17 px: folga maior entre os quadros do Pompom para
# não puxar pixels do quadro vizinho no atlas
SHADER_PAD = 20

# ---------------------------------------------------------------- personagens


def build_bf():
    fr = []
    idle = {p: B.draw_bf(p) for p in ('idle0', 'idle1', 'idle2')}
    fr += seq('bf sobrevivente idle', [idle[p] for p in IDLE14])
    for D_, p in DIRS:
        eyes = 'determined' if p in ('left', 'right') else 'normal'
        b = B.draw_bf(p, eyes=eyes, mouth='open')
        a = sparrow.translate(B.draw_bf(p, eyes=eyes, mouth='wide'), *NUDGE[p])
        fr += seq(f'bf sobrevivente {D_}', [a, a, b, b, b, b, b, b])
        m = B.miss_tint(B.draw_bf(p, eyes='shut', mouth='teeth'))
        m1, m2 = sparrow.translate(m, -4, 0), sparrow.translate(m, 4, 0)
        fr += seq(f'bf sobrevivente {D_} miss', [m1, m2, m1, m2, m, m, m, m])
    hey = B.draw_bf('hey', eyes='wink', mouth='grin')
    fr += seq('bf sobrevivente hey', [hey] * 12)
    save(fr, 'characters/BF_Sobrevivente')


def build_lumi():
    fr = []
    dl = {k: L.draw_lumi(k) for k in ('danceL0', 'danceL1', 'danceL2', 'danceR0', 'danceR1', 'danceR2')}
    order = ['0', '0', '1', '1', '2', '2', '2', '2', '1', '1', '1', '0', '0', '0', '0']
    fr += seq('lumi dance left', [dl['danceL' + k] for k in order])
    fr += seq('lumi dance right', [dl['danceR' + k] for k in order])
    sad = L.draw_lumi('sad')
    fr += seq('lumi sad', [sparrow.translate(sad, -3, 0), sparrow.translate(sad, 3, 0)] * 2 + [sad] * 8)
    cheer = L.draw_lumi('cheer')
    fr += seq('lumi cheer', [cheer] * 12)
    for D_, p in DIRS:
        b = L.draw_lumi(p, mouth='open')
        a = sparrow.translate(L.draw_lumi(p, mouth='wide'), *NUDGE[p])
        fr += seq(f'lumi sing {D_}', [a, a, b, b, b, b, b, b])
    save(fr, 'characters/Lumi')


def build_pompom():
    fr = []
    idle = {p: P.draw_pompom(p, seed=i * 3) for i, p in enumerate(('idle0', 'idle1', 'idle2'))}
    glitchy = P.draw_pompom('idle2', seed=1, slices=4)   # um tranco de glitch no meio do idle
    seq_idle = [idle[p] for p in IDLE14]
    seq_idle[6] = glitchy
    fr += seq('pompom idle', seq_idle)
    for D_, p in DIRS:
        b = P.draw_pompom(p, mouth='open', eyes='angry' if p == 'right' else 'normal', seed=3)
        a = sparrow.translate(P.draw_pompom(p, mouth='wide', eyes='angry' if p == 'right' else 'normal', seed=6),
                              *NUDGE[p])
        fr += seq(f'pompom sing {D_}', [a, a, b, b, b, b, b, b])
    hey = P.draw_pompom('hey', eyes='closed', mouth='wide', seed=3)
    fr += seq('pompom hey', [hey] * 12)
    # transformação: a gosma toma conta
    g = []
    for i in range(12):
        t = i / 11
        goo = 0.35 + 0.65 * t
        eyes = 'corrupt' if i >= 6 else 'normal'
        mouth = 'grin' if i >= 8 else ('sad' if i >= 3 else 'smile')
        g.append(P.draw_pompom('idle2' if i % 2 else 'idle1', eyes=eyes, mouth=mouth, goo=1.0 if i >= 9 else goo,
                               seed=40 + i, slices=3 + i // 2))
    fr += seq('pompom glitch', g)
    save(fr, 'characters/Pompom', SHADER_PAD)

    fr = []
    kw = dict(eyes='corrupt', mouth='grin', goo=1.0)
    idle = [P.draw_pompom(p, seed=10 + i, **kw) for i, p in enumerate(('idle0', 'idle1', 'idle2', 'idle1'))]
    fr += seq('pompom corrompido idle', [idle[0], idle[0], idle[1], idle[1], idle[2], idle[2], idle[2], idle[2],
                                         idle[3], idle[3], idle[3], idle[0], idle[0], idle[0]])
    for D_, p in DIRS:
        a = sparrow.translate(P.draw_pompom(p, seed=20, **kw), *NUDGE[p])
        b = P.draw_pompom(p, seed=21, **kw)
        c = P.draw_pompom(p, seed=22, **kw)
        fr += seq(f'pompom corrompido sing {D_}', [a, a, b, b, c, c, b, b])
    gl = [P.draw_pompom('idle0', seed=60 + i, slices=8, **kw) for i in range(6)]
    fr += seq('pompom corrompido glitch', gl + gl[::-1])
    save(fr, 'characters/Pompom_Corrompido', SHADER_PAD)


def build_dupla():
    fr = D.build_frames()
    frames = (seq('dupla firstDeath', fr['first']) + seq('dupla deathLoop', fr['loop'])
              + seq('dupla deathConfirm', fr['confirm']))
    save(frames, 'characters/Dupla_Corrompida')

# ---------------------------------------------------------------- ícones


def head_tile(im, box, losing=False, sweat=True, flip=False):
    h = im.crop(box)
    h = h.crop(h.getbbox())
    if flip:    # ícones olham para a DIREITA no arquivo; o jogo espelha o ícone do jogador
        h = h.transpose(Image.FLIP_LEFT_RIGHT)
    s = 146 / max(h.size)
    h = h.resize((int(h.width * s), int(h.height * s)), Image.LANCZOS)
    tile = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
    tile.alpha_composite(h, ((150 - h.width) // 2, (150 - h.height) // 2))
    if losing and sweat:
        d = ImageDraw.Draw(tile)
        d.ellipse([16, 66, 28, 84], fill=(200, 226, 240), outline=OUT, width=2)
    return tile


def icon(name, win, lose):
    out = Image.new('RGBA', (300, 150), (0, 0, 0, 0))
    out.alpha_composite(win, (0, 0))
    out.alpha_composite(lose, (150, 0))
    os.makedirs(os.path.join(IMG, 'icons'), exist_ok=True)
    out.save(os.path.join(IMG, 'icons', f'icon-{name}.png'))


def build_icons():
    bbox = (B.AX - 200, B.AY - 520, B.AX + 170, B.AY - 300)
    # o BF é desenhado olhando para a esquerda: espelha para o arquivo olhar para a direita
    # (HealthIcon do jogador usa flipX = true, então na partida ele volta a olhar para o Pompom)
    icon('bf-sobrevivente', head_tile(B.draw_bf('idle0', eyes='determined', mouth='grin'), bbox, flip=True),
         head_tile(B.miss_tint(B.draw_bf('idle0', eyes='shut', mouth='teeth')), bbox, True, flip=True))
    lb = (L.AX - 140, L.AY - 380, L.AX + 140, L.AY - 196)
    icon('lumi', head_tile(L.draw_lumi('danceL0'), lb), head_tile(L.draw_lumi('sad'), lb, True))
    pb = (P.AX - 160, P.AY - 760, P.AX + 220, P.AY - 350)
    icon('pompom', head_tile(P.draw_pompom('idle0', seed=3, slices=0), pb),
         head_tile(P.draw_pompom('idle0', eyes='closed', mouth='sad', seed=3, slices=0), pb, True))
    kw = dict(eyes='corrupt', mouth='grin', goo=1.0)
    icon('pompom-corrompido', head_tile(P.draw_pompom('idle0', seed=11, slices=2, **kw), pb),
         head_tile(P.draw_pompom('idle0', seed=12, slices=7, **kw), pb, True, sweat=False))

# ---------------------------------------------------------------- Story Mode


def shrink(im, s):
    return im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)


MENU_SCALE = {'bf': 0.6, 'lumi': 0.68, 'pompom': 0.55}


def build_menu():
    s = MENU_SCALE['pompom']
    idle = [shrink(P.draw_pompom(p, seed=3, slices=0), s) for p in ('idle0', 'idle1', 'idle2')]
    save(seq('pompom menu idle', [idle[i] for i in (0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0)]), 'menucharacters/Menu_Pompom')
    s = MENU_SCALE['bf']
    idle = [shrink(B.draw_bf(p), s) for p in ('idle0', 'idle1', 'idle2')]
    hey = shrink(B.draw_bf('hey', eyes='wink', mouth='grin'), s)
    save(seq('bf sobrevivente menu idle', [idle[i] for i in (0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0)])
         + seq('bf sobrevivente menu hey', [hey] * 10), 'menucharacters/Menu_BF_Sobrevivente')
    s = MENU_SCALE['lumi']
    dl = [shrink(L.draw_lumi(k), s) for k in ('danceL0', 'danceL1', 'danceL2', 'danceR0', 'danceR1', 'danceR2')]
    order = [0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 3, 3, 4, 4, 5, 5, 5, 4, 4, 3]
    save(seq('lumi menu dance', [dl[i] for i in order]), 'menucharacters/Menu_Lumi')

# ---------------------------------------------------------------- retratos


def bust(im, box, size=(700, 600), scale=1.0):
    b = im.crop(box)
    if scale != 1.0:
        b = shrink(b, scale)
    c = Image.new('RGBA', size, (0, 0, 0, 0))
    c.alpha_composite(b, ((size[0] - b.width) // 2, size[1] - b.height))
    return c


def portrait_set(name, exprs, draw, box, scale):
    fr = []
    for ex, kw_idle, kw_talk in exprs:
        idle = bust(draw(**kw_idle), box, scale=scale)
        talk = bust(draw(**kw_talk), box, scale=scale)
        fr += seq(f'{name} {ex} idle', [idle])
        fr += seq(f'{name} {ex} talk', [talk, talk, talk, idle, idle, idle])
    return fr


def build_portraits():
    bb = (B.AX - 250, B.AY - 540, B.AX + 230, B.AY - 140)
    fr = portrait_set('bf', [
        ('normal', dict(pose='idle0'), dict(pose='idle0', mouth='open')),
        ('determinado', dict(pose='idle0', eyes='determined', mouth='closed'), dict(pose='idle0', eyes='determined', mouth='wide')),
        ('assustado', dict(pose='scared', eyes='wide', mouth='o'), dict(pose='scared', eyes='wide', mouth='wide')),
        ('feliz', dict(pose='idle0', mouth='grin'), dict(pose='idle0', eyes='wink', mouth='wide')),
    ], B.draw_bf, bb, 1.4)
    save(fr, 'dialogue/BF_Sobrevivente_Dialogo')
    lb = (L.AX - 200, L.AY - 390, L.AX + 200, L.AY - 60)
    fr = portrait_set('lumi', [
        ('normal', dict(pose='danceL0'), dict(pose='danceL0', mouth='open')),
        ('feliz', dict(pose='danceR0', eyes='closed', mouth='smile'), dict(pose='danceR0', eyes='closed', mouth='wide')),
        ('preocupada', dict(pose='sad'), dict(pose='sad', mouth='o')),
        ('determinada', dict(pose='danceL0', eyes='determined', mouth='smile'), dict(pose='danceL0', eyes='determined', mouth='open')),
    ], L.draw_lumi, lb, 1.6)
    save(fr, 'dialogue/Lumi_Dialogo')
    pb = (P.AX - 260, P.AY - 720, P.AX + 300, P.AY - 220)
    fr = portrait_set('pompom', [
        ('normal', dict(pose='idle0', seed=3, slices=0), dict(pose='idle0', mouth='open', seed=3, slices=0)),
        ('feliz', dict(pose='idle0', eyes='closed', seed=3, slices=0), dict(pose='idle0', eyes='closed', mouth='wide', seed=3, slices=0)),
        ('triste', dict(pose='idle0', mouth='sad', seed=3, slices=0), dict(pose='idle0', mouth='open', seed=3, slices=2)),
        ('glitch', dict(pose='idle0', eyes='corrupt', mouth='grin', goo=1.0, seed=11),
         dict(pose='idle0', eyes='corrupt', mouth='grin', goo=1.0, seed=14, slices=8)),
    ], P.draw_pompom, pb, 1.2)
    save(fr, 'dialogue/Pompom_Dialogo')

# ---------------------------------------------------------------- título


def build_title_dance():
    """gfDanceTitle: 31 quadros 'gfDance' (0-14 esquerda, 15-29 direita, 30 = começo da esquerda)."""
    s = 0.9
    dl = {k: shrink(L.draw_lumi(k), s) for k in ('danceL0', 'danceL1', 'danceL2', 'danceR0', 'danceR1', 'danceR2')}
    order = ['0', '0', '1', '1', '2', '2', '2', '2', '1', '1', '1', '0', '0', '0', '0']
    frames = [dl['danceL' + k] for k in order] + [dl['danceR' + k] for k in order] + [dl['danceL0']]
    sparrow.save_atlas(seq('gfDance', frames), os.path.join(IMG, 'gfDanceTitle'))


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    jobs = {'bf': build_bf, 'lumi': build_lumi, 'pompom': build_pompom, 'dupla': build_dupla, 'icons': build_icons,
            'menu': build_menu, 'portraits': build_portraits, 'title': build_title_dance}
    if what == 'chars':
        for k in ('bf', 'lumi', 'pompom'):
            jobs[k]()
    elif what in jobs:
        jobs[what]()
    else:
        for f in jobs.values():
            f()
