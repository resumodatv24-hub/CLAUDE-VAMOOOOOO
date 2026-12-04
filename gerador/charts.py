"""Gera os charts (Easy/Normal/Hard) no formato psych_v1 a partir das notas cantadas.

Regras:
  * Cada nota de voz vira uma seta; a direção segue a altura da nota dentro da frase
    (grave -> baixo/esquerda, agudo -> direita/cima), então a mesma melodia sempre
    usa as mesmas setas, como num chart feito à mão.
  * Notas longas viram sustain.
  * Normal remove as semicolcheias fora do tempo; Easy fica só com notas nos tempos.
  * Final Boss tem Glitch Notes (não aperte!) na parte Overdrive.
"""
import json
import os

RAIZ = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.join(os.path.dirname(RAIZ), 'Arcade-Showdown')
CACHE = os.path.join(RAIZ, 'cache')

LOW_TO_HIGH = [1, 0, 3, 2]  # down, left, right, up

SPEED = {
    'insert-coin': {'easy': 2.0, 'normal': 2.2, 'hard': 2.5},
    'power-up': {'easy': 2.3, 'normal': 2.6, 'hard': 2.9},
    'final-boss': {'easy': 2.5, 'normal': 2.9, 'hard': 3.2},
}

FLASH_COLORS = ['00F0FF', 'FF3CF0', 'FFE040', '7CFF6B']


def lanes_for_phrase(notes):
    degs = sorted({n['deg'] for n in notes})
    k = len(degs)
    out = {}
    for i, d in enumerate(degs):
        r = 0 if k == 1 else round(i * 3 / (k - 1))
        out[d] = LOW_TO_HIGH[r]
    return out


def keep(n, diff, last_kept_pos):
    if diff == 'hard':
        return True
    if diff == 'normal':
        return n['pos'] % 2 == 0
    # easy
    if n['pos'] % 4 != 0 and n['len'] < 4:
        return False
    return last_kept_pos is None or n['abs'] - last_kept_pos >= 4


def build(key, diff):
    data = json.load(open(os.path.join(CACHE, key + '.json')))
    bpm = data['bpm']
    step_ms = 60000.0 / bpm / 4
    bars = data['bars']
    sections = []
    for b in bars:
        typ, who = b['type'], b['who']
        sections.append({
            'sectionNotes': [], 'sectionBeats': 4,
            'mustHitSection': who == 'bf' or (who is None and typ == 'outro'),
            'gfSection': typ == 'break', 'altAnim': False, 'changeBPM': False, 'bpm': bpm,
        })

    # agrupa por frase
    phrases = {}
    for n in data['vocal']:
        n['abs'] = n['bar'] * 16 + n['pos']
        phrases.setdefault((n['who'], n['phrase']), []).append(n)

    count = {'bf': 0, 'opp': 0}
    placed = []
    for (who, _), notes in sorted(phrases.items(), key=lambda kv: kv[1][0]['abs']):
        lanes = lanes_for_phrase(notes)
        last = None
        prev_lane = None
        run = 0
        for n in notes:
            if not keep(n, diff, last):
                continue
            last = n['abs']
            lane = lanes[n['deg']]
            # evita 3+ repetições seguidas na mesma seta fora do Hard
            if lane == prev_lane:
                run += 1
                if run >= 2 and diff != 'hard':
                    lane = (lane + 1) % 4
                    run = 0
            else:
                run = 0
            prev_lane = lane
            sus = 0.0
            if n['len'] >= 4:
                sus = round((n['len'] - 1.5) * step_ms, 2)
            col = lane + (0 if who == 'bf' else 4)
            t = round(n['time'], 3)
            note = [t, col, sus]
            sections[n['bar'] + n['pos'] // 16]['sectionNotes'].append(note)
            placed.append((t, col, n))
            count[who] += 1
            # Hard: acordes (duas setas) nos tempos fortes dos refrões
            if diff == 'hard' and n['type'] in ('chorus', 'overdrive') and n['pos'] in (0, 16):
                jump = (lane + 2) % 4 + (0 if who == 'bf' else 4)
                sections[n['bar'] + n['pos'] // 16]['sectionNotes'].append([t, jump, sus])

            # Glitch Notes na parte Overdrive
            if key == 'final-boss' and diff != 'easy' and n['type'] == 'overdrive':
                every = 3 if diff == 'hard' else 5
                idx = count[who]
                if (who == 'bf' and idx % every == 1) or (who == 'opp' and idx % 6 == 3):
                    g_lane = (lane + 2) % 4
                    gcol = g_lane + (0 if who == 'bf' else 4)
                    sections[n['bar'] + n['pos'] // 16]['sectionNotes'].append([t, gcol, 0, 'Glitch Note'])

    # remove glitch notes que caem perto de uma nota real na mesma coluna
    real = []
    for s in sections:
        real += [(n[0], n[1], n[2]) for n in s['sectionNotes'] if len(n) == 3]
    for s in sections:
        filtered = []
        for note in s['sectionNotes']:
            if len(note) > 3:
                if any(c == note[1] and t - step_ms * 2.5 < note[0] < t + sus + step_ms * 2.5 for t, c, sus in real):
                    continue
            filtered.append(note)
        s['sectionNotes'] = sorted(filtered, key=lambda x: (x[0], x[1]))

    events = build_events(key, bars, step_ms)
    song = {
        'song': data['title'],
        'notes': sections,
        'events': events,
        'bpm': bpm,
        'needsVoices': True,
        'speed': SPEED[key][diff],
        'offset': 0,
        'player1': 'bf',
        'player2': 'b1t',
        'gfVersion': 'gf',
        'stage': 'arcade',
        'format': 'psych_v1',
    }
    return song, count


def build_events(key, bars, step_ms):
    ev = []
    bar_ms = step_ms * 16

    def push(t, name, v1='', v2=''):
        t = round(t, 3)
        for e in ev:
            if abs(e[0] - t) < 0.5:
                e[1].append([name, v1, v2])
                return
        ev.append([t, [[name, v1, v2]]])

    prev = None
    flash_i = 0
    for i, b in enumerate(bars):
        typ = b['type']
        t = i * bar_ms
        if typ != prev:
            if typ in ('chorus', 'overdrive'):
                push(t, 'Neon Flash', FLASH_COLORS[flash_i % 4] if typ == 'chorus' else 'FF2030', '0.7')
                flash_i += 1
            if typ == 'transform':
                push(t, 'Play Animation', 'glitch', 'dad')
                push(t, 'Neon Flash', 'FF2030', '1.2')
            if typ == 'overdrive' and prev == 'transform':
                push(t, 'Change Character', 'dad', 'b1t-overdrive')
                push(t, 'Overdrive', 'on', '1')
            if typ == 'outro':
                push(t + step_ms * 8, 'Hey!', '', '0.8')
        if typ in ('chorus', 'overdrive'):
            push(t, 'Add Camera Zoom', '0.02', '0.03')
            if typ == 'overdrive':
                push(t + step_ms * 8, 'Add Camera Zoom', '0.015', '0.02')
        prev = typ

    if key == 'insert-coin':
        push(bar_ms * 1, 'Play Animation', 'hey', 'dad')
    if key == 'power-up':
        push(bar_ms * 4, 'Play Animation', 'hey', 'dad')
    # transform: piscadas crescentes
    if key == 'final-boss':
        tb = [i for i, b in enumerate(bars) if b['type'] == 'transform']
        for j, i in enumerate(tb[1:], 1):
            push(i * bar_ms, 'Add Camera Zoom', str(0.03 * j), '0.05')
    ev.sort(key=lambda e: e[0])
    return ev


def main():
    for key in SPEED:
        for diff in ('easy', 'normal', 'hard'):
            song, count = build(key, diff)
            d = os.path.join(MOD, 'data', key)
            os.makedirs(d, exist_ok=True)
            name = key + ('' if diff == 'normal' else '-' + diff) + '.json'
            with open(os.path.join(d, name), 'w') as f:
                json.dump(song, f, indent='\t')
            glitch = sum(1 for s in song['notes'] for n in s['sectionNotes'] if len(n) > 3)
            print(f'{name}: jogador {count["bf"]} notas, oponente {count["opp"]}, glitch {glitch}, '
                  f'eventos {len(song["events"])}')


if __name__ == '__main__':
    main()
