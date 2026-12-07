"""Builds Easy/Normal/Hard charts (Psych Engine 1.0.x, format psych_v1) from a notes file
written by synth.py.

Usage:
  python make_charts.py <notes.json> --mod <mod_dir> --player2 <char> --stage <stage>
         [--player1 bf] [--gf gf] [--speeds 2.2,2.5,2.8]
         [--hazard-note "Glitch Note" --hazard-sections overdrive]
         [--transform-to <char-after-transform>]
         [--game-over-char <dead-char> --game-over-sound <sfx> --game-over-loop <music> --game-over-end <music>]

Lane convention in psych_v1: 0-3 = player (BF), 4-7 = opponent, regardless of
mustHitSection (mustHitSection only moves the camera).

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


LOW_TO_HIGH = [1, 0, 3, 2]  # down, left, right, up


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


def build(data, diff, opt):
    key = data['key']
    bpm = data['bpm']
    step_ms = 60000.0 / bpm / 4
    bars = data['bars']
    sections = []
    for b in bars:
        typ, who = b['type'], b['who']
        sections.append({
            'sectionNotes': [], 'sectionBeats': 4,
            'mustHitSection': who in ('bf', 'gf') or (who is None and typ == 'outro'),
            # who 'gf': o jogador aperta, a GF canta (gfNote = gfSection e nota do lado da câmera)
            'gfSection': typ == 'break' or who == 'gf', 'altAnim': False, 'changeBPM': False, 'bpm': bpm,
        })

    # agrupa por frase
    phrases = {}
    for n in data['vocal']:
        n['abs'] = n['bar'] * 16 + n['pos']
        phrases.setdefault((n['who'], n['phrase']), []).append(n)

    count = {'bf': 0, 'opp': 0}
    side = lambda w: 'opp' if w == 'opp' else 'bf'   # noqa: E731  ('gf' canta nas setas do jogador)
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
            col = lane + (0 if side(who) == 'bf' else 4)
            t = round(n['time'], 3)
            note = [t, col, sus]
            sections[n['bar'] + n['pos'] // 16]['sectionNotes'].append(note)
            placed.append((t, col, n))
            count[side(who)] += 1
            # Hard: acordes (duas setas) nos tempos fortes dos refrões
            if diff == 'hard' and n['type'] in ('chorus', 'overdrive') and n['pos'] in (0, 16):
                jump = (lane + 2) % 4 + (0 if side(who) == 'bf' else 4)
                sections[n['bar'] + n['pos'] // 16]['sectionNotes'].append([t, jump, sus])

            # Glitch Notes na parte Overdrive
            if opt.hazard_note and diff != 'easy' and n['type'] in opt.hazard_sections:
                every = 3 if diff == 'hard' else 5
                idx = count[side(who)]
                if (side(who) == 'bf' and idx % every == 1) or (who == 'opp' and idx % 6 == 3):
                    g_lane = (lane + 2) % 4
                    gcol = g_lane + (0 if side(who) == 'bf' else 4)
                    sections[n['bar'] + n['pos'] // 16]['sectionNotes'].append([t, gcol, 0, opt.hazard_note])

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

    events = build_events(bars, step_ms, opt)
    song = {
        'song': data['title'],
        'notes': sections,
        'events': events,
        'bpm': bpm,
        'needsVoices': True,
        'speed': opt.speed[diff],
        'offset': 0,
        'player1': opt.player1,
        'player2': opt.player2,
        'gfVersion': opt.gf,
        'stage': opt.stage,
        'format': 'psych_v1',
    }
    # tela de morte própria (GameOverSubstate.resetVariables lê estes campos do chart)
    for key, val in (('gameOverChar', opt.game_over_char), ('gameOverSound', opt.game_over_sound),
                     ('gameOverLoop', opt.game_over_loop), ('gameOverEnd', opt.game_over_end)):
        if val:
            song[key] = val
    return song, count


def build_events(bars, step_ms, opt):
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
            if typ in ('chorus', 'overdrive') and opt.flash_event:
                push(t, opt.flash_event, FLASH_COLORS[flash_i % 4] if typ == 'chorus' else 'FF2030', '0.7')
                flash_i += 1
            if typ == 'transform':
                push(t, 'Play Animation', 'glitch', 'dad')
                if opt.flash_event:
                    push(t, opt.flash_event, 'FF2030', '1.2')
            if typ == 'overdrive' and prev == 'transform' and opt.transform_to:
                push(t, 'Change Character', 'dad', opt.transform_to)
                if opt.overdrive_event:
                    push(t, opt.overdrive_event, 'on', '1')
            if typ == 'outro':
                push(t + step_ms * 8, 'Hey!', '', '0.8')
        if typ in ('chorus', 'overdrive'):
            push(t, 'Add Camera Zoom', '0.02', '0.03')
            if typ == 'overdrive':
                push(t + step_ms * 8, 'Add Camera Zoom', '0.015', '0.02')
        prev = typ

    if opt.intro_hey:
        push(bar_ms * 1, 'Play Animation', 'hey', 'dad')
    # transform: zooms crescentes
    if True:
        tb = [i for i, b in enumerate(bars) if b['type'] == 'transform']
        for j, i in enumerate(tb[1:], 1):
            push(i * bar_ms, 'Add Camera Zoom', str(0.03 * j), '0.05')
    ev.sort(key=lambda e: e[0])
    return ev


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('notes')
    ap.add_argument('--mod', required=True)
    ap.add_argument('--player1', default='bf')
    ap.add_argument('--player2', required=True)
    ap.add_argument('--gf', default='gf')
    ap.add_argument('--stage', default='stage')
    ap.add_argument('--speeds', default='2.2,2.5,2.8', help='easy,normal,hard scroll speeds')
    ap.add_argument('--hazard-note', default='', help='custom note type placed on the opposite lane (not for easy)')
    ap.add_argument('--hazard-sections', default='overdrive', help='comma list of section types that get hazard notes')
    ap.add_argument('--transform-to', default='', help='character swapped in when a transform section ends')
    ap.add_argument('--overdrive-event', default='', help='custom event fired together with the transform')
    ap.add_argument('--flash-event', default='', help='custom event fired at chorus starts (value1 color, value2 seconds)')
    ap.add_argument('--intro-hey', action='store_true', help="play the opponent's 'hey' animation in bar 1")
    ap.add_argument('--game-over-char', default='', help='character json used on the death screen (needs firstDeath/deathLoop/deathConfirm)')
    ap.add_argument('--game-over-sound', default='', help='sounds/<name>.ogg played when you die')
    ap.add_argument('--game-over-loop', default='', help='music/<name>.ogg looped on the death screen')
    ap.add_argument('--game-over-end', default='', help='music/<name>.ogg played when you retry')
    opt = ap.parse_args()
    e, n, h = [float(x) for x in opt.speeds.split(',')]
    opt.speed = {'easy': e, 'normal': n, 'hard': h}
    opt.hazard_sections = opt.hazard_sections.split(',')
    data = json.load(open(opt.notes))
    key = data['key']
    for diff in ('easy', 'normal', 'hard'):
        song, count = build(json.loads(json.dumps(data)), diff, opt)
        d = os.path.join(opt.mod, 'data', key)
        os.makedirs(d, exist_ok=True)
        name = key + ('' if diff == 'normal' else '-' + diff) + '.json'
        with open(os.path.join(d, name), 'w') as f:
            json.dump(song, f, indent='\t')
        hz = sum(1 for s in song['notes'] for x in s['sectionNotes'] if len(x) > 3)
        print(f'{name}: player {count["bf"]} notes, opponent {count["opp"]}, hazard {hz}, events {len(song["events"])}')


if __name__ == '__main__':
    main()
