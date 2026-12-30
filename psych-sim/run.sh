#!/usr/bin/env bash
# Psych Engine simulator: plays a song from a mod in botplay, with no screen,
# and saves screenshots plus a report of every script error.
#
# Usage:
#   psych-sim/run.sh <mod folder> "<Song Name>" [options]
#
# Options:
#   --shots 1,5,18.5    screenshots at these song times (seconds)
#   --every 2           also a screenshot every 2 seconds of song time
#   --start 40          start the song at 40 s (skips the countdown)
#   --end 30            stop at 30 s instead of the end of the song
#   --diff hard         difficulty (default: the week's default)
#   --out DIR           output folder (default: sim-output/<song>)
#   --player [MS]       play like a person instead of botplay: press the real note keys at each
#                       note's time + MS (default 0 = perfect; 60 = 60 ms late, -40 = early)
#                       and list the ratings (Sick/Good/Bad/Shit) in the report
#   --no-botplay        do not turn botplay on (the player misses every note)
#   --video             record a smooth .mp4 with sound: every frame at 60 fps, plus the
#                       song, countdown and script sounds (needs ffmpeg and python3-numpy)
#   --video-fps 30      frame rate of --video (60, 30, 20 or 15; lower = smaller file)
#   --strict-case       folder names must match in lowercase, like on Linux/Mac/Android
#                       (by default the simulator behaves like Windows and only warns)
#
# Needs a build made with psych-sim/build.sh (GAME_DIR points at it).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
GAME_DIR="${GAME_DIR:-/home/user/resumodatv24-hub/fnf-psychengine-claue/export/release/linux/bin}"

if [ $# -lt 2 ]; then sed -n 2,28p "$0"; exit 1; fi
MOD_SRC="$(cd "$1" && pwd)"; SONG="$2"; shift 2
MOD_NAME="$(basename "$MOD_SRC")"
SHOTS=""; EVERY=""; START=""; END=""; DIFF=""; OUT=""; BOTPLAY=1; PLAYER=""; VIDEO=0; VIDEO_FPS=60; STRICT_CASE=0
while [ $# -gt 0 ]; do
  case "$1" in
    --shots) SHOTS="$2"; shift 2;;
    --every) EVERY="$2"; shift 2;;
    --start) START="$2"; shift 2;;
    --end) END="$2"; shift 2;;
    --diff) DIFF="$2"; shift 2;;
    --out) OUT="$2"; shift 2;;
    --no-botplay) BOTPLAY=0; shift;;
    --player) if [[ "${2:-}" =~ ^-?[0-9.]+$ ]]; then PLAYER="$2"; shift 2; else PLAYER=0; shift; fi;;
    --video) VIDEO=1; shift;;
    --video-fps) VIDEO=1; VIDEO_FPS="$2"; shift 2;;
    --strict-case) STRICT_CASE=1; shift;;
    *) echo "unknown option $1"; exit 1;;
  esac
done
OUT="${OUT:-$PWD/sim-output/$(echo "$SONG" | tr -c 'A-Za-z0-9._-' '_')}"
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"

[ -x "$GAME_DIR/PsychEngine" ] || { echo "No build at $GAME_DIR - run psych-sim/build.sh first"; exit 1; }

# put the mod in the game's mods folder (a fresh copy every run)
rm -rf "$GAME_DIR/mods/$MOD_NAME"
cp -r "$MOD_SRC" "$GAME_DIR/mods/$MOD_NAME"
# rewritten whole: the game saves this list without a final line break, so appending would glue two entries together
LIST="$(awk -F'|' -v m="$MOD_NAME" 'NF && $1 != m' "$GAME_DIR/modsList.txt" 2>/dev/null || true)"
printf '%s\n%s|1\n' "$LIST" "$MOD_NAME" > "$GAME_DIR/modsList.txt"

# Windows does not care about upper/lower case in folder names, Linux/Mac/Android do.
# Psych looks for data/<song> and songs/<song> in lowercase, so warn and add lowercase links
# (like Windows would find them) unless --strict-case was given.
CASE_WARN=""
for sub in data songs; do
  [ -d "$GAME_DIR/mods/$MOD_NAME/$sub" ] || continue
  for d in "$GAME_DIR/mods/$MOD_NAME/$sub"/*/; do
    n="$(basename "$d")"; low="$(echo "$n" | tr 'A-Z' 'a-z')"
    if [ "$n" != "$low" ]; then
      CASE_WARN="$CASE_WARN\n  $sub/$n  (Psych looks for $sub/$low)"
      [ "$STRICT_CASE" = 1 ] || ln -sfn "$n" "$GAME_DIR/mods/$MOD_NAME/$sub/$low"
    fi
  done
done
if [ -n "$CASE_WARN" ]; then
  echo -e "WARNING: folders with upper case letters only load on Windows:$CASE_WARN"
  [ "$STRICT_CASE" = 1 ] || echo "  (simulating Windows: added lowercase links; use --strict-case to test like Linux/Mac/Android)"
fi

echo "Simulating \"$SONG\" from mod \"$MOD_NAME\"  ->  $OUT"
cd "$GAME_DIR"
set +e
env PSYCH_SIM_SONG="$SONG" PSYCH_SIM_MOD="$MOD_NAME" PSYCH_SIM_OUT="$OUT" \
    PSYCH_SIM_SHOTS="$SHOTS" PSYCH_SIM_EVERY="$EVERY" PSYCH_SIM_START="$START" PSYCH_SIM_END="$END" \
    PSYCH_SIM_DIFF="$DIFF" PSYCH_SIM_BOTPLAY="$BOTPLAY" PSYCH_SIM_PLAYER="$PLAYER" PSYCH_SIM_VIDEO="$([ "$VIDEO" = 1 ] && echo "$VIDEO_FPS")" \
    LIBGL_ALWAYS_SOFTWARE=1 ALSOFT_DRIVERS=wave XDG_CONFIG_HOME="$HERE/alsoft" SDL_AUDIODRIVER=dummy \
    xvfb-run -a -s "-screen 0 1280x720x24" ./PsychEngine > "$OUT/game.log" 2>&1
CODE=$?
set -e

if [ "$VIDEO" = 1 ] && [ -f "$OUT/video-noaudio.mp4" ]; then
  if [ -f "$OUT/audio-events.txt" ] && python3 "$HERE/mkaudio.py" "$OUT/audio-events.txt" "$OUT/audio.wav"; then
    ffmpeg -y -loglevel error -i "$OUT/video-noaudio.mp4" -i "$OUT/audio.wav" -c:v copy -c:a aac -b:a 192k \
      -shortest -movflags +faststart "$OUT/preview.mp4" && rm -f "$OUT/video-noaudio.mp4" "$OUT/audio.wav"
  else
    echo "could not build the audio - the video has no sound"; mv "$OUT/video-noaudio.mp4" "$OUT/preview.mp4"
  fi
  echo "video: $OUT/preview.mp4"
fi

if [ -f "$OUT/report.txt" ]; then cat "$OUT/report.txt"; else echo "No report - the game stopped early. Last lines of the log:"; tail -40 "$OUT/game.log"; fi
case $CODE in
  0) echo "RESULT: OK (no script errors)";;
  2) echo "RESULT: finished, but scripts reported errors (see report.txt)";;
  *) echo "RESULT: the game crashed or failed (exit $CODE) - see $OUT/game.log";;
esac
exit $CODE
