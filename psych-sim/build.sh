#!/usr/bin/env bash
# Applies the simulator patch to the Psych Engine source and compiles it for Linux.
# Usage: psych-sim/build.sh [path to the Psych Engine source]
# The first build takes ~25 min on 4 cores; later builds only recompile what changed.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="${1:-/home/user/resumodatv24-hub/fnf-psychengine-claue}"
export PATH=/opt/haxetool/haxe:$PATH HAXE_STD_PATH=/opt/haxetool/haxe/std

cd "$SRC"
if [ ! -f source/debug/PsychSim.hx ]; then
  git apply "$HERE/psych-sim.patch"
  echo "simulator patch applied"
fi
# BASE_GAME_FILES = include the base game weeks (stages, sounds, characters) like a release build.
# PSYCH_SIM_BUILD = build without Discord.
haxelib run lime build linux -release -D PSYCH_SIM_BUILD -D BASE_GAME_FILES
echo "Build ready: $SRC/export/release/linux/bin/PsychEngine"
