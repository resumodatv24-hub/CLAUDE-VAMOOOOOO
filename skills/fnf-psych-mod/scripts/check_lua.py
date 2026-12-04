"""Runs every .lua file of a mod against a fake Psych Engine 1.0.4 that only has the
callbacks and globals that really exist in 1.0.4 (lists in ../references/).

Catches: syntax errors, calls to functions that do not exist in 1.0.4 (e.g. noteTweenColor),
typos in callback names, and runtime errors in the usual callbacks.

Usage: python check_lua.py <mod_dir>
Needs: pip install lupa
"""
import glob
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, '..', 'references')

CALLS = [
    ('onCreate', ()), ('onCreatePost', ()), ('onSongStart', ()), ('onCountdownTick', (0,)),
    ('onStartCountdown', ()), ('onTimerCompleted', ('startDialogue', 1, 0)),
    ('onBeatHit', ()), ('onStepHit', ()), ('onSectionHit', ()), ('onUpdate', (0.016,)), ('onUpdatePost', (0.016,)),
    ('goodNoteHit', (0, 1, '', False)), ('opponentNoteHit', (0, 1, '', False)),
    ('noteMiss', (0, 1, '', False)), ('noteMissPress', (1,)),
    ('onNextDialogue', (1,)), ('onSkipDialogue', (1,)), ('onTweenCompleted', ('t',)),
    ('onGameOver', ()), ('onPause', ()), ('onEndSong', ()), ('onEndSong', ()),
]


def main(mod):
    try:
        from lupa import LuaRuntime
    except ImportError:
        sys.exit('pip install lupa  (needed to run the Lua check)')
    callbacks = open(os.path.join(REF, 'lua-callbacks-1.0.4.txt')).read().split()
    files = sorted(glob.glob(os.path.join(mod, '**', '*.lua'), recursive=True))
    note_types = [os.path.splitext(os.path.basename(f))[0] for f in glob.glob(os.path.join(mod, 'custom_notetypes', '*.lua'))]
    events = [os.path.splitext(os.path.basename(f))[0] for f in glob.glob(os.path.join(mod, 'custom_events', '*.lua'))]
    failed = 0
    for f in files:
        lua = LuaRuntime()
        lua.execute('__calls = {}')
        for n in callbacks:
            # every callback exists and returns something harmless
            lua.execute(f"""function {n}(...)
                __calls[#__calls+1] = '{n}'
                local a, b, c = ...
                if '{n}' == 'getProperty' then
                    if type(a) == 'string' and a:find('length$') then return 2 end
                    return 0
                elseif '{n}' == 'getPropertyFromGroup' then
                    if c == 'noteType' then return __noteType end
                    if c == 'mustPress' then return true end
                    return 0
                elseif '{n}' == 'getHealth' then return 1
                elseif '{n}' == 'getRandomBool' then return true
                elseif '{n}' == 'getRandomInt' or '{n}' == 'getRandomFloat' then return a or 0
                elseif '{n}' == 'luaSpriteExists' or '{n}' == 'luaTextExists' then return true
                elseif string.sub('{n}', 1, 3) == 'get' then return 0
                end
                return nil
            end""")
        lua.execute("""Function_Stop='##PSYCHLUA_FUNCTIONSTOP' Function_Continue='##PSYCHLUA_FUNCTIONCONTINUE'
            Function_StopLua='##PSYCHLUA_FUNCTIONSTOPLUA' Function_StopAll='##PSYCHLUA_FUNCTIONSTOPALL'
            Function_StopHScript='##PSYCHLUA_FUNCTIONSTOPHSCRIPT'
            isStoryMode=true seenCutscene=false lowQuality=false flashingLights=true downscroll=false middlescroll=false
            curBeat=8 curStep=32 curSection=2 bpm=150 crochet=400 stepCrochet=100 songName='Test Song'
            difficultyName='Hard' difficulty=2 misses=0 score=0 hits=0 screenWidth=1280 screenHeight=720
            mustHitSection=false gfSection=false altAnim=false startedCountdown=true inGameOver=false
            botPlay=false practice=false modFolder='Mod' currentModDirectory='Mod' scriptName='x'
            playbackRate=1 healthGainMult=1 healthLossMult=1 songLength=60000 version='1.0.4'
            curStage='stage' dadName='dad' boyfriendName='bf' gfName='gf' week='week' weekRaw=0""")
        lua.globals()['__noteType'] = note_types[0] if note_types else ''
        rel = os.path.relpath(f, mod)
        try:
            lua.execute(open(f, encoding='utf-8').read())
            g = lua.globals()
            for fn, args in CALLS:
                if g[fn] is not None:
                    g[fn](*args)
            if g['onEvent'] is not None:
                for ev in events or ['Test']:
                    g['onEvent'](ev, 'on', '1')
                    g['onEvent'](ev, 'FF0000', '0.5')
                    g['onEvent'](ev, '', '')
            nt = note_types[0] if note_types else ''
            for fn in ('goodNoteHit', 'opponentNoteHit', 'noteMiss'):
                if g[fn] is not None:
                    g[fn](0, 2, nt, False)
                    g[fn](0, 2, nt, True)
            used = sorted(set(lua.eval('__calls').values()))
            print(f'OK   {rel}  ({len(used)} distinct callbacks)')
        except Exception as e:  # noqa: BLE001
            failed += 1
            msg = str(e).splitlines()[0]
            hint = ''
            if 'attempt to call a nil value' in msg:
                hint = '  <- this function does NOT exist in Psych 1.0.4 (see references/lua-callbacks-1.0.4.txt)'
            print(f'FAIL {rel}: {msg}{hint}')
    print(f'\n{len(files) - failed}/{len(files)} Lua files passed')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
