"""Arquivos de dados do mod (personagens, fase, semana, diálogos, conquistas, créditos...)."""
import json
import os

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(AQUI))
MOD = os.path.join(REPO, 'Episodio-Perdido')


def write(rel, data):
    p = os.path.join(MOD, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    if isinstance(data, str):
        open(p, 'w', encoding='utf-8').write(data)
    else:
        json.dump(data, open(p, 'w', encoding='utf-8'), indent='\t', ensure_ascii=False)


def anim(a, name, fps=24, loop=False):
    return {'anim': a, 'name': name, 'fps': fps, 'loop': loop, 'indices': [], 'offsets': [0, 0]}


# o desenho tem 1000x1000 com os pés em (470, 940); escala 0.85 põe os pés em (270, 870) no mundo.
# Com escala != 1 o Psych desenha o canto do quadro em x + 1000/2 * (1 - 0.85) = x + 75 (o playAnim
# troca o offset centralizado do updateHitbox pelo offset da animação): 170 - 470*0.85 - 75 = -305.
CHAR_BASE = {'vocals_file': '', 'no_antialiasing': False, 'position': [-305, -104], 'flip_x': False,
             'camera_position': [0, 0], 'sing_duration': 4, 'scale': 0.85, '_editor_isPlayer': False}

write('characters/rolo.json', dict(CHAR_BASE, image='characters/Rolo', healthicon='rolo',
                                   healthbar_colors=[176, 176, 180],
                                   animations=[anim('idle', 'rolo idle'), anim('singLEFT', 'rolo sing LEFT'),
                                               anim('singDOWN', 'rolo sing DOWN'), anim('singUP', 'rolo sing UP'),
                                               anim('singRIGHT', 'rolo sing RIGHT'), anim('hey', 'rolo hey'),
                                               anim('glitch', 'rolo glitch', 12, False)]))
write('characters/rolo-distorcido.json', dict(CHAR_BASE, image='characters/Rolo_Distorcido', healthicon='rolo-distorcido',
                                              healthbar_colors=[120, 30, 34], sing_duration=5,
                                              animations=[anim('idle', 'rolo dist idle'), anim('singLEFT', 'rolo dist sing LEFT'),
                                                          anim('singDOWN', 'rolo dist sing DOWN'), anim('singUP', 'rolo dist sing UP'),
                                                          anim('singRIGHT', 'rolo dist sing RIGHT'),
                                                          anim('glitch', 'rolo dist glitch', 24, True)]))

write('stages/rua.json', {
    'directory': '', 'defaultZoom': 0.8, 'isPixelStage': False, 'stageUI': 'normal',
    'boyfriend': [800, 110], 'girlfriend': [450, 130], 'opponent': [100, 100], 'hide_girlfriend': False,
    'camera_boyfriend': [0, 0], 'camera_opponent': [40, 40], 'camera_girlfriend': [0, 0], 'camera_speed': 1,
    'preload': {f'images/rua/{n}': 1 for n in ('ceu', 'predios', 'postes', 'calcada', 'vinheta', 'grao', 'estatica', 'fim')},
    '_editorMeta': {'dad': 'rolo', 'boyfriend': 'bf', 'gf': 'gf'}})

write('weeks/episodio-perdido.json', {
    'songs': [['Rua Sem Fim', 'rolo', [150, 150, 156]], ['Fita Velha', 'rolo', [112, 112, 118]],
              ['Quadro Final', 'rolo-distorcido', [92, 36, 40]]],
    'weekCharacters': ['rolo', 'bf', 'gf'], 'weekBackground': 'rua', 'weekBefore': 'tutorial',
    'storyName': 'O Episódio Perdido (1931)', 'weekName': 'Vs. Rolo', 'freeplayColor': [140, 140, 146],
    'startUnlocked': True, 'hiddenUntilUnlocked': False, 'hideStoryMode': False, 'hideFreeplay': False,
    'difficulties': ''})

write('images/menucharacters/rolo.json', {'image': 'Menu_Rolo', 'scale': 0.78, 'position': [73, 7],
                                          'idle_anim': 'rolo menu idle', 'confirm_anim': 'rolo menu hey',
                                          'flipX': False, 'antialiasing': True})

# retrato: quadro 700x600, conteúdo em (167, 103)-(591, 570). Tamanho = 0.7 * scale e o canto do desenho
# cai em x + fw/2 * (1 - s); position põe o centro do busto em x = 330 e a base em y = 505 (atrás do balão)
write('images/dialogue/rolo.json', {
    'image': 'Rolo_Dialogo', 'dialogue_pos': 'left', 'no_antialiasing': False, 'position': [18, -63], 'scale': 1.1,
    'animations': [{'anim': e, 'loop_name': f'rolo {e} talk', 'loop_offsets': [0, 0], 'idle_name': f'rolo {e} idle',
                    'idle_offsets': [0, 0]} for e in ('normal', 'triste', 'feliz', 'estranho', 'distorcido')]})


def L(who, expr, text, box='normal', speed=0.045):
    d = {'portrait': who, 'expression': expr, 'text': text, 'boxState': box, 'speed': speed}
    if who == 'rolo':
        d['sound'] = 'rolo-blip'
    return d


DIALOGOS = {
    'rua-sem-fim/dialogue.json': [
        L('gf', 'talk', 'Olha o que eu achei no porão: uma fita velha escrita "ROLO - Episódio Perdido, 1931".'),
        L('bf', 'talk', 'Beep bop?'),
        L('gf', 'talk', 'Vamos assistir! O que pode dar errado?'),
        L('rolo', 'feliz', 'Oh! Visitas! Faz tanto tempo que ninguém assiste ao meu desenho...'),
        L('rolo', 'normal', 'Eu sou o Rolo! Eu caminho por esta rua todo dia. Toda... santa... vez.'),
        L('bf', 'confused', 'Beep?'),
        L('rolo', 'normal', 'Vocês cantam? Então cantem comigo enquanto a gente caminha. A rua é longa. Bem longa.'),
        L('gf', 'shocked', '...Por que os prédios estão passando de novo? Aquele cinema já passou umas três vezes.'),
        L('rolo', 'estranho', 'Não liga pra isso, não. Só canta.', speed=0.06),
    ],
    'fita-velha/dialogue.json': [
        L('rolo', 'feliz', 'Vocês cantam bem! Fazia anos que a fita não rodava tanto tempo seguido.'),
        L('gf', 'talk', 'Rolo... como é que a gente sai do desenho?'),
        L('rolo', 'triste', 'Sair? A fita nunca chegou no final. Ela volta pro começo. De novo, e de novo, e de novo.'),
        L('rolo', 'triste', 'Ninguém nunca assistiu até o fim. Nem eu sei o que tem lá.'),
        L('bf', 'talk', 'Bop beep!'),
        L('rolo', 'estranho', 'Querem ver o final? ...Então continuem cantando. Mas não reparem no chiado.', speed=0.06),
        L('gf', 'confused', 'Que chiado?'),
    ],
    'quadro-final/dialogue.json': [
        L('rolo', 'estranho', 'Tá ouvindo? A fita tá gasta. Cada vez que ela passa, o meu rosto fica... diferente.', speed=0.06),
        L('gf', 'shocked', 'Rolo, os seus olhos...'),
        L('rolo', 'estranho', 'Não olha pra minha cara. Olha pras setas.', speed=0.07),
        L('rolo', 'distorcido', 'SE A FITA CHEGAR NO FIM, EU SOU ESQUECIDO DE VEZ! VOCÊS VÃO FICAR NA RUA COMIGO!', 'angry', 0.03),
        L('bf', 'pissed', 'BEEP!'),
        L('gf', 'talk', 'Então a gente vai assistir até o último quadro. E cuidado com as notas de estática!'),
    ],
    'quadro-final/dialogue-end.json': [
        L('rolo', 'triste', '...O último quadro. Então era isso que tinha no final.'),
        L('rolo', 'feliz', 'Uma tela escrita FIM. Que coisa boba. E eu com medo disso esse tempo todo.'),
        L('rolo', 'normal', 'Obrigado por assistirem até o fim. Agora alguém lembra do meu desenho.'),
        L('gf', 'talk', 'Tchau, Rolo. Foi um ótimo episódio.'),
        L('bf', 'excited', 'Beep bop!'),
        L('rolo', 'estranho', '...Só não deixem ninguém apertar REBOBINAR.', speed=0.08),
    ],
}
for rel, lines in DIALOGOS.items():
    write('data/' + rel, {'dialogue': lines})

write('data/achievements.json', [
    {'save': 'rolo_primeiro_passo', 'name': 'Primeiro Passo',
     'description': 'Termine Rua Sem Fim sem errar nenhuma nota.', 'hidden': False},
    {'save': 'rolo_sem_estatica', 'name': 'Sintonia Limpa',
     'description': 'Termine Quadro Final no Normal ou Hard sem apertar nenhuma Nota Estática.', 'hidden': False},
    {'save': 'rolo_fim_da_fita', 'name': 'Fim da Fita',
     'description': 'Assista o Episódio Perdido até o último quadro no Story Mode.', 'hidden': False},
])

write('data/settings.json', [
    {'name': 'Efeito de Filme Antigo', 'description': 'Grão, arranhões, vinheta e tremulação de projetor.',
     'save': 'filmeAntigo', 'type': 'bool', 'value': True},
    {'name': 'BF e GF em Preto e Branco', 'description': 'Deixa o BF e a GF sem cor dentro do desenho (precisa de Shaders ligados).',
     'save': 'pretoEBranco', 'type': 'bool', 'value': True},
    {'name': 'Estática e Tremor', 'description': 'Estática na tela e câmera tremendo nas Notas Estáticas e na fita rasgada.',
     'save': 'estatica', 'type': 'bool', 'value': True},
    {'name': 'Marca d\'água', 'description': 'Mostra o nome do episódio no canto da tela.',
     'save': 'marca', 'type': 'bool', 'value': True},
])

# créditos: Nome::ícone::descrição::link::cor (sem quebra de linha no final)
write('data/credits.txt', '\n'.join([
    'Vs. Rolo: Episódio Perdido',
    'Claude::claude::Músicas, charts, arte, cenário e scripts (tudo gerado por código)::https://claude.ai::D97757',
    'Rolo::rolo::Estrela de um desenho de 1931 que ninguém viu até o fim::::909090',
    'Inspiração',
    'Creepypasta Suicidemouse.avi::::Lenda da internet sobre um desenho antigo perdido (personagem e músicas daqui são originais)::::5A5A5A',
]))

write('data/introText.txt', '\n'.join([
    'ninguem assistiu--ate o fim', 'fita encontrada--no porao', 'aperte play--se tiver coragem',
    'rolo--1931', 'o cinema--passou de novo', 'nao repare--no chiado', 'a rua--nao acaba', 'rebobinando--rebobinando',
]))

write('images/gfDanceTitle.json', {'titlex': -10, 'titley': 10, 'startx': 50, 'starty': 610, 'gfx': 600, 'gfy': 60,
                                   'backgroundSprite': 'titleBG', 'bpm': 102, 'animation': 'rolo title dance',
                                   'dance_left': list(range(0, 8)), 'dance_right': list(range(8, 16)), 'idle': False})

write('pack.json', {'name': 'Vs. Rolo: Episódio Perdido',
                    'description': 'Uma fita de desenho de 1931 que ninguém assistiu até o fim. O Rolo caminha pela mesma rua '
                                   'para sempre... e a fita está se desfazendo. 3 músicas originais, Story Mode com diálogos, '
                                   'forma distorcida e Notas Estáticas.',
                    'restart': False, 'runsGlobally': False, 'color': [120, 120, 126], 'discordRPC': '', 'iconFramerate': 10})

for name, desc in (('Queima de Filme', 'Pisca a tela como um projetor antigo.\nValor 1: ignorado (o filme é preto e branco)\nValor 2: duração em segundos (padrão 0.5)'),
                   ('Fita Rasgada', 'Liga ou desliga a fita rasgada (cenário escuro, rua correndo, estática).\nValor 1: on / off\nValor 2: duração da transição em segundos')):
    write(f'custom_events/{name}.txt', desc)
write('custom_notetypes/Nota Estatica.txt', 'Nota de estática: NÃO aperte! Apertar conta como erro e tira vida.')
print('dados ok')
