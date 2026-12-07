"""Arquivos de dados do mod "Última Luz": personagens, fase (json + Lua das camadas), semana,
diálogos, conquistas, opções, créditos, tela de título e pack.json.

Os jsons dos personagens põem os pés exatamente na posição da fase (stage json). Com escala != 1
o Psych desenha o canto do quadro em x + largura/2 * (1 - escala) (o playAnim troca o offset
centralizado do updateHitbox pelo offset da animação), por isso feet() desconta isso.
"""
import json
import os

import arte_bf as B
import arte_dupla as D
import arte_lumi as L
import arte_pompom as P

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(AQUI))
MOD = os.path.join(REPO, 'Ultima-Luz')


def write(rel, data):
    p = os.path.join(MOD, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    if isinstance(data, str):
        open(p, 'w', encoding='utf-8').write(data)
    else:
        json.dump(data, open(p, 'w', encoding='utf-8'), indent='\t', ensure_ascii=False)


def anim(a, name, fps=24, loop=False, indices=None):
    return {'anim': a, 'name': name, 'fps': fps, 'loop': loop, 'indices': indices or [], 'offsets': [0, 0]}


def feet(ax, ay, scale, w, h):
    """position para os pés (ax, ay) do quadro w x h caírem na posição da fase."""
    return [-round(ax * scale + w / 2 * (1 - scale)), -round(ay * scale + h / 2 * (1 - scale))]


BASE = {'vocals_file': '', 'no_antialiasing': False, 'camera_position': [0, 0], 'sing_duration': 4,
        '_editor_isPlayer': False}

# ---------------------------------------------------------------- personagens

# BF sobrevivente: desenhado olhando para a esquerda -> flip_x true (como jogador, flipX = flip_x != isPlayer = false)
bf_anims = [anim('idle', 'bf sobrevivente idle')]
for d in ('LEFT', 'DOWN', 'UP', 'RIGHT'):
    # 'LEFT0' e não 'LEFT': o prefixo 'bf sobrevivente LEFT' também pegaria os quadros de 'LEFT miss'
    bf_anims.append(anim(f'sing{d}', f'bf sobrevivente {d}0'))
    bf_anims.append(anim(f'sing{d}miss', f'bf sobrevivente {d} miss'))
bf_anims.append(anim('hey', 'bf sobrevivente hey'))
write('characters/bf-sobrevivente.json', dict(BASE, image='characters/BF_Sobrevivente', healthicon='bf-sobrevivente',
                                              healthbar_colors=[49, 176, 209], flip_x=True, scale=1,
                                              position=feet(B.AX, B.AY, 1, B.W, B.H), camera_position=[0, 40],
                                              _editor_isPlayer=True, animations=bf_anims))

# Lumi no lugar da GF: danceLeft/danceRight (dança a cada batida), sad (quando o BF erra com combo), cheer (Hey!)
LUMI_SCALE = 1.1
write('characters/lumi.json', dict(BASE, image='characters/Lumi', healthicon='lumi', healthbar_colors=[255, 206, 52],
                                   flip_x=False, scale=LUMI_SCALE, position=feet(L.AX, L.AY, LUMI_SCALE, L.W, L.H),
                                   animations=[anim('danceLeft', 'lumi dance left'), anim('danceRight', 'lumi dance right'),
                                               anim('sad', 'lumi sad'), anim('cheer', 'lumi cheer'),
                                               anim('singLEFT', 'lumi sing LEFT'), anim('singDOWN', 'lumi sing DOWN'),
                                               anim('singUP', 'lumi sing UP'), anim('singRIGHT', 'lumi sing RIGHT')]))

POM_SCALE = 0.9
write('characters/pompom.json', dict(BASE, image='characters/Pompom', healthicon='pompom', healthbar_colors=[124, 192, 238],
                                     flip_x=False, scale=POM_SCALE, position=feet(P.AX, P.AY, POM_SCALE, P.W, P.H),
                                     camera_position=[20, 40],
                                     animations=[anim('idle', 'pompom idle'), anim('singLEFT', 'pompom sing LEFT'),
                                                 anim('singDOWN', 'pompom sing DOWN'), anim('singUP', 'pompom sing UP'),
                                                 anim('singRIGHT', 'pompom sing RIGHT'), anim('hey', 'pompom hey'),
                                                 anim('glitch', 'pompom glitch', 16)]))
write('characters/pompom-corrompido.json', dict(BASE, image='characters/Pompom_Corrompido', healthicon='pompom-corrompido',
                                                healthbar_colors=[86, 50, 150], flip_x=False, scale=POM_SCALE,
                                                position=feet(P.AX, P.AY, POM_SCALE, P.W, P.H), camera_position=[20, 40], sing_duration=5,
                                                animations=[anim('idle', 'pompom corrompido idle'),
                                                            anim('singLEFT', 'pompom corrompido sing LEFT'),
                                                            anim('singDOWN', 'pompom corrompido sing DOWN'),
                                                            anim('singUP', 'pompom corrompido sing UP'),
                                                            anim('singRIGHT', 'pompom corrompido sing RIGHT'),
                                                            anim('glitch', 'pompom corrompido glitch', 24)]))

# tela de morte: a dupla. firstDeath -> deathLoop (loop) -> deathConfirm (ao recomeçar)
# camera_position: o GameOverSubstate mira em getGraphicMidpoint() + camera_position
write('characters/dupla-corrompida.json', dict(BASE, image='characters/Dupla_Corrompida', healthicon='bf-sobrevivente',
                                               healthbar_colors=[49, 176, 209], flip_x=True, scale=1,
                                               position=feet(D.ANCHOR[0], D.ANCHOR[1], 1, D.W, D.H), camera_position=[10, 40],
                                               _editor_isPlayer=True,
                                               animations=[anim('firstDeath', 'dupla firstDeath'),
                                                           anim('deathLoop', 'dupla deathLoop', loop=True),
                                                           anim('deathConfirm', 'dupla deathConfirm')]))

# ---------------------------------------------------------------- fase

STAGE = {'opponent': [190, 900], 'girlfriend': [680, 860], 'boyfriend': [1080, 900]}
# camadas: (tag, imagem, x, y, scroll, na frente?, animação)
LAYERS = [
    ('luzCeu', 'cidade/ceu', -700, -420, 0.15, False, None),
    ('luzRasgo', 'cidade/rasgo', -700 + 1220, -420, 0.15, False, ('estatica', 12)),
    ('luzCasas', 'cidade/casas', -1000, 60, 0.45, False, None),
    ('luzEstudio', 'cidade/estudio', -1300, -110, 0.75, False, None),
    ('luzChao', 'cidade/chao', -1300, 780, 1.0, False, None),
    ('luzGosmaFrente', 'cidade/gosma_frente', -650, -330, 1.2, True, None),
]
write('stages/cidade-desbotada.json', {
    'directory': '', 'defaultZoom': 0.78, 'isPixelStage': False, 'stageUI': 'normal',
    'boyfriend': STAGE['boyfriend'], 'girlfriend': STAGE['girlfriend'], 'opponent': STAGE['opponent'],
    'hide_girlfriend': False, 'camera_boyfriend': [0, 0], 'camera_opponent': [0, 0], 'camera_girlfriend': [0, -40],
    'camera_speed': 1,
    'preload': {f'images/cidade/{n}': 1 for n in ('ceu', 'rasgo', 'casas', 'estudio', 'chao', 'gosma_frente', 'escuridao', 'facho')},
    '_editorMeta': {'dad': 'pompom', 'boyfriend': 'bf-sobrevivente', 'gf': 'lumi'}})

lua = ['-- Fase "Cidade Desbotada" (Última Luz) -- camadas geradas por gerador/ultima-luz/dados.py',
       '-- A cidade do Show do Pompom, sendo comida pela Escuridão.', '', 'function onCreate()']
for tag, img, x, y, sf, front, an in LAYERS:
    if an:
        lua.append(f"\tmakeAnimatedLuaSprite('{tag}', '{img}', {x}, {y})")
        lua.append(f"\taddAnimationByPrefix('{tag}', 'a', '{an[0]}', {an[1]}, true)")
        lua.append(f"\tplayAnim('{tag}', 'a')")
    else:
        lua.append(f"\tmakeLuaSprite('{tag}', '{img}', {x}, {y})")
    if sf != 1.0:
        lua.append(f"\tsetScrollFactor('{tag}', {sf}, {sf})")
    lua.append(f"\taddLuaSprite('{tag}', {'true' if front else 'false'})")
lua.append('\tcriarEfeitos()   -- definida em lua_fase.lua')
lua.append('end')
STAGE_LAYERS_LUA = '\n'.join(lua) + '\n'

# ---------------------------------------------------------------- semana, menu, diálogos

write('weeks/ultima-luz.json', {
    'songs': [['Sinal Fraco', 'pompom', [124, 192, 238]], ['Desbotado', 'pompom', [96, 140, 200]],
              ['Fim da Transmissao', 'pompom-corrompido', [86, 50, 150]]],
    'weekCharacters': ['pompom', 'bf-sobrevivente', 'lumi'], 'weekBackground': 'cidade', 'weekBefore': 'tutorial',
    'storyName': 'A cidade do Show do Pompom', 'weekName': 'Última Luz', 'freeplayColor': [124, 192, 238],
    'startUnlocked': True, 'hiddenUntilUnlocked': False, 'hideStoryMode': False, 'hideFreeplay': False,
    'difficulties': ''})


def menu_pos(ax, ay, s):
    """MenuCharacter fica em x = 320*(1+i) - 150, y = 70 e desenha em (x - position[0], y - position[1]).
    Queremos os pés em (x + 150, 440)."""
    return [round(ax * s - 150), round(ay * s - 370)]


import arte_build as AB  # noqa: E402
write('images/menucharacters/pompom.json', {'image': 'Menu_Pompom', 'scale': 1,
                                            'position': menu_pos(P.AX, P.AY, AB.MENU_SCALE['pompom']),
                                            'idle_anim': 'pompom menu idle', 'confirm_anim': 'pompom menu idle',
                                            'flipX': False, 'antialiasing': True})
write('images/menucharacters/bf-sobrevivente.json', {'image': 'Menu_BF_Sobrevivente', 'scale': 1,
                                                     'position': menu_pos(B.AX, B.AY, AB.MENU_SCALE['bf']),
                                                     'idle_anim': 'bf sobrevivente menu idle',
                                                     'confirm_anim': 'bf sobrevivente menu hey',
                                                     'flipX': False, 'antialiasing': True})
write('images/menucharacters/lumi.json', {'image': 'Menu_Lumi', 'scale': 1,
                                          'position': menu_pos(L.AX, L.AY, AB.MENU_SCALE['lumi']),
                                          'idle_anim': 'lumi menu dance', 'confirm_anim': 'lumi menu dance',
                                          'flipX': False, 'antialiasing': True})

PORTRAITS = {
    'pompom': ('Pompom_Dialogo', 'left', ('normal', 'feliz', 'triste', 'glitch')),
    'lumi': ('Lumi_Dialogo', 'center', ('normal', 'feliz', 'preocupada', 'determinada')),
    'bf-sobrevivente': ('BF_Sobrevivente_Dialogo', 'right', ('normal', 'determinado', 'assustado', 'feliz')),
}
PREFIX = {'pompom': 'pompom', 'lumi': 'lumi', 'bf-sobrevivente': 'bf'}
PORTRAIT_SCALE = 1.1
# centro do conteúdo na tela (x) e base do busto (y, fica escondida atrás do balão, que começa em y ~455)
PORTRAIT_SPOT = {'left': 330, 'center': 640, 'right': 960}
PORTRAIT_BOTTOM = 505


def portrait_position(img, prefix, pos, scale):
    """DialogueBoxPsych: x = -60 (left), 640 - w/2 (center) ou 1280 - w - 100 (right); y = 60; tamanho
    = quadro * 0.7 * scale, e o canto do desenho cai em x + fw/2 * (1 - s) (o playAnim troca o offset
    do updateHitbox pelos idle/loop_offsets). Mede o conteúdo de verdade dos quadros e devolve position."""
    import re
    box, fw, fh = None, 0, 0
    xml = open(os.path.join(MOD, 'images', 'dialogue', img + '.xml'), encoding='utf-8').read()
    for m in re.finditer(r'<SubTexture ([^>]*)/>', xml):     # quadros já vêm recortados no conteúdo
        a = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
        x0, y0 = -int(a.get('frameX', 0)), -int(a.get('frameY', 0))
        b = (x0, y0, x0 + int(a['width']), y0 + int(a['height']))
        fw, fh = int(a.get('frameWidth', a['width'])), int(a.get('frameHeight', a['height']))
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    s = 0.7 * scale
    w = int(fw * s)
    base_x = {'left': -60, 'center': 640 - w / 2, 'right': 1280 - w - 100}[pos]
    left = base_x + fw / 2 * (1 - s)
    top = 60 + fh / 2 * (1 - s)
    cx = (box[0] + box[2]) / 2
    return [round(PORTRAIT_SPOT[pos] - left - cx * s), round(PORTRAIT_BOTTOM - top - box[3] * s)]


for who, (img, pos, exprs) in PORTRAITS.items():
    write(f'images/dialogue/{who}.json', {
        'image': img, 'dialogue_pos': pos, 'no_antialiasing': False,
        'position': portrait_position(img, PREFIX[who], pos, PORTRAIT_SCALE), 'scale': PORTRAIT_SCALE,
        'animations': [{'anim': e, 'loop_name': f'{PREFIX[who]} {e} talk', 'loop_offsets': [0, 0],
                        'idle_name': f'{PREFIX[who]} {e} idle', 'idle_offsets': [0, 0]} for e in exprs]})

SOUND = {'pompom': 'pompom-blip', 'lumi': 'lumi-blip', 'bf-sobrevivente': 'bf-blip'}


def F(who, expr, text, box='normal', speed=0.045):
    snd = SOUND[who]
    if who == 'pompom' and expr == 'glitch':
        snd = 'pompom-blip-glitch'
    return {'portrait': who, 'expression': expr, 'text': text, 'boxState': box, 'speed': speed, 'sound': snd}


DIALOGOS = {
    'sinal-fraco/dialogue.json': [
        F('lumi', 'normal', 'Tá ouvindo isso, BF? Parece... música de abertura de desenho.'),
        F('bf-sobrevivente', 'normal', 'Beep?'),
        F('lumi', 'preocupada', 'Essa cidade era do Show do Pompom. A Escuridão já comeu metade dela.'),
        F('pompom', 'feliz', 'Oláááá, amiguinhos! Bem-vindos ao Show do Pompom!'),
        F('pompom', 'glitch', 'Hoje a gente vai aprender a... a... a FICAR NO ESCURO.', speed=0.07),
        F('lumi', 'determinada', 'Ele ainda tá lá dentro! Se a gente cantar com ele, talvez ele lembre quem é.'),
        F('bf-sobrevivente', 'determinado', 'Beep bop!'),
        F('pompom', 'normal', 'Uma batalha de música? Eu ADORO batalha de música! ...Eu acho.'),
    ],
    'desbotado/dialogue.json': [
        F('pompom', 'triste', 'As cores... tão sumindo. Eu não lembro mais de que cor eu era.'),
        F('lumi', 'normal', 'Azul! Você era azul, Pompom. Azul-céu, com uma estrela vermelha no peito.'),
        F('pompom', 'glitch', 'AZUL É SÓ UMA COR. AS CORES ACABAM.', 'angry', 0.05),
        F('lumi', 'determinada', 'BF, segura o ritmo. No meio da música eu entro com a lanterna!'),
        F('bf-sobrevivente', 'feliz', 'Bop!'),
        F('pompom', 'normal', 'Então mostrem. Se a música de vocês for mais forte que o chiado...'),
    ],
    'fim-da-transmissao/dialogue.json': [
        F('pompom', 'glitch', 'O SINAL TÁ CAINDO. QUANDO A TELA FICAR PRETA, O SHOW ACABA. PRA SEMPRE.', 'angry', 0.05),
        F('lumi', 'preocupada', 'Não, não, não... A Escuridão tá tomando ele inteiro!'),
        F('bf-sobrevivente', 'assustado', 'Beep!!'),
        F('lumi', 'determinada', 'Fica do meu lado. Se ela passar pela gente, eu acendo a luz. Prometo.'),
        F('pompom', 'glitch', 'AQUI NINGUÉM ACENDE A LUZ.', 'angry', 0.07),
    ],
    'fim-da-transmissao/dialogue-end.json': [
        F('pompom', 'triste', '...Que claridade é essa? Eu... eu tô enxergando de novo.'),
        F('lumi', 'feliz', 'É a minha lanterna. A Escuridão morre de medo dela.'),
        F('pompom', 'feliz', 'Vocês cantaram até o sinal voltar. Obrigado, amiguinhos!'),
        F('bf-sobrevivente', 'feliz', 'Beep bop!'),
        F('pompom', 'normal', 'A cidade ainda tá escura lá pra frente... Vão com cuidado. E não deixem a luz apagar.'),
        F('lumi', 'determinada', 'Não vamos. Vem, BF: tem mais gente pra salvar.'),
    ],
}
for rel, lines in DIALOGOS.items():
    write('data/' + rel, {'dialogue': lines})

write('data/achievements.json', [
    {'save': 'luz_primeiro_sinal', 'name': 'Sinal Recebido',
     'description': 'Termine Sinal Fraco sem errar nenhuma nota.', 'hidden': False},
    {'save': 'luz_lanterna_acesa', 'name': 'Lanterna Acesa',
     'description': 'Termine Desbotado ou Fim da Transmissao (Normal ou Hard) sem apertar nenhuma Nota Corrompida.',
     'hidden': False},
    {'save': 'luz_fim_da_transmissao', 'name': 'Fim da Transmissão',
     'description': 'Termine a semana Última Luz no Story Mode.', 'hidden': False},
])

write('data/settings.json', [
    {'name': 'Glitch nos Personagens', 'description': 'Efeito de glitch (RGB separado) no Pompom. Precisa de Shaders ligados.',
     'save': 'glitchShader', 'type': 'bool', 'value': True},
    {'name': 'Escuridão nas Bordas', 'description': 'A Escuridão toma as bordas da tela na parte final.',
     'save': 'escuridao', 'type': 'bool', 'value': True},
    {'name': 'Tremor de Câmera', 'description': 'Câmera tremendo nas Notas Corrompidas e na tela de morte.',
     'save': 'tremor', 'type': 'bool', 'value': True},
    {'name': 'Marca d\'água', 'description': 'Mostra o nome da música no canto da tela.',
     'save': 'marca', 'type': 'bool', 'value': True},
])

write('data/credits.txt', '\n'.join([
    'Última Luz',
    'Claude::claude::Músicas, charts, arte, cenário e scripts (tudo gerado por código)::https://claude.ai::D97757',
    'Lumi::lumi::A garota da lanterna. Onde ela passa, a Escuridão recua::::FFCE34',
    'Pompom::pompom::Apresentador do Show do Pompom (antes de o sinal cair)::::7CC0EE',
    'BF Sobrevivente::bf-sobrevivente::Mochila nas costas, microfone remendado e muita teimosia::::31B0D1',
]))

write('data/introText.txt', '\n'.join([
    'o sinal--esta caindo', 'nao apague--a lanterna', 'show do pompom--fora do ar', 'cores--desbotando',
    'bf e lumi--contra o escuro', 'se escurecer--acende a luz', 'beep bop--beep bop', 'fim da--transmissao',
]))

write('images/gfDanceTitle.json', {'titlex': -40, 'titley': -10, 'startx': 50, 'starty': 610, 'gfx': 560, 'gfy': 40,
                                   'backgroundSprite': 'titleBG', 'bpm': 115, 'animation': 'gfDance',
                                   'dance_left': list(range(0, 15)), 'dance_right': list(range(15, 30)), 'idle': False})

write('pack.json', {'name': 'Última Luz',
                    'description': 'A Escuridão está engolindo os desenhos animados. BF (agora um sobrevivente) e a Lumi, '
                                   'a garota da lanterna, encontram o Pompom corrompido e decidem enfrentá-lo. '
                                   '3 músicas originais, Story Mode com diálogos, Notas Corrompidas e uma tela de morte nova.',
                    'restart': False, 'runsGlobally': False, 'color': [124, 192, 238], 'discordRPC': '', 'iconFramerate': 10})

write('custom_events/Lanterna.txt', 'A lanterna da Lumi pisca: clarão na tela e um facho de luz na direção do Pompom.\n'
      'Valor 1: cor do clarão em hex (padrão FFF6C8)\nValor 2: duração em segundos (padrão 0.6)')
write('custom_events/Escuridao.txt', 'A Escuridão toma as bordas da tela e o cenário escurece.\n'
      'Valor 1: on / off\nValor 2: duração da transição em segundos (padrão 1)')
write('custom_notetypes/Nota Corrompida.txt', 'Nota corrompida pela Escuridão: NÃO aperte! Apertar conta como erro e tira vida.')

# a Lua da fase = camadas geradas acima + efeitos escritos à mão (lua_fase.lua)
write('stages/cidade-desbotada.lua', STAGE_LAYERS_LUA + '\n' + open(os.path.join(AQUI, 'lua_fase.lua'), encoding='utf-8').read())

if __name__ == '__main__':
    print('dados ok')
