#!/usr/bin/env bash
# Installs everything needed to compile Psych Engine 1.0.4 on Linux (Ubuntu 24.04),
# taking every library from GitHub/GitLab (lib.haxe.org is not needed).
# Installs into /opt/haxetool. Takes ~10 minutes (most of it compiling lime).
set -euo pipefail
T=/opt/haxetool
export PATH=$T/haxe:$PATH HAXE_STD_PATH=$T/haxe/std

apt-get install -y -q neko libneko2 xvfb libgl1-mesa-dev libglu1-mesa-dev libgl1-mesa-dri \
  libasound2-dev libx11-dev libxext-dev libxi-dev libxrandr-dev libxinerama-dev libpulse-dev g++ git curl ffmpeg python3-numpy

mkdir -p $T/lib && cd $T
if [ ! -x $T/haxe/haxe ]; then
  curl -sSL -o haxe.tgz https://github.com/HaxeFoundation/haxe/releases/download/4.3.6/haxe-4.3.6-linux64.tar.gz
  tar xzf haxe.tgz && rm haxe.tgz && mv haxe_* haxe
fi
haxelib setup $T/lib >/dev/null

curl -sSL -o hxcpp.zip https://github.com/HaxeFoundation/hxcpp/releases/download/v4.3.2/hxcpp-4.3.2.zip
haxelib install hxcpp.zip --always >/dev/null && rm hxcpp.zip

g() { haxelib git "$@" --always --skip-dependencies >/dev/null && echo "ok $1"; }
g flixel        https://github.com/HaxeFlixel/flixel 5.6.1
g flixel-addons https://github.com/HaxeFlixel/flixel-addons 3.2.2
g hscript-iris  https://github.com/crowplexus/hscript-iris
g tjson         https://github.com/JWambaugh/TJSON
g flxanimate    https://github.com/Dot-Stuff/flxanimate 768740a56b26aa0c072720e0d1236b94afe68e3e
g linc_luajit   https://github.com/superpowers04/linc_luajit 1906c4a96f6bb6df66562b3f24c62f4c5bba14a7
g openfl        https://github.com/openfl/openfl 9.3.3
g format        https://github.com/HaxeFoundation/format
g hxp           https://github.com/openfl/hxp
g funkin.vis    https://github.com/FunkinCrew/funkVis 22b1ce089dd924f15cdc4632397ef3504d464e90
g grig.audio    https://gitlab.com/haxe-grig/grig.audio.git cbf91e2180fd2e374924fe74844086aab7891666
g tink_core     https://github.com/haxetink/tink_core 1.26.0
sed -i 's/"tink_core": "1.26.0"/"tink_core": ""/' "$T/lib/grig,audio/git/haxelib.json"

# Project.xml asks for exact versions: register the git checkouts under those versions
cd $T/lib
for lv in flixel:5.6.1 flixel-addons:3.2.2 hscript-iris:1.1.3; do
  l=${lv%%:*}; v=${lv##*:}; d=$(echo $v | tr . ,)
  [ -d "$l/git" ] && rm -rf "$l/$d" && mv "$l/git" "$l/$d"; printf "%s" "$v" > "$l/.current"
done
if [ -d tjson/git ]; then rm -rf "tjson/1,4,0"; mv tjson/git tjson/src && mv tjson/src/lib "tjson/1,4,0" && rm -rf tjson/src; printf "1.4.0" > tjson/.current; fi

# lime: compiled from source (its native library is not in the git repo)
if [ ! -f $T/lime-src/ndll/Linux64/lime.ndll ]; then
  [ -d $T/lime-src ] || git clone --depth 1 --branch 8.1.2 --recurse-submodules --shallow-submodules https://github.com/openfl/lime $T/lime-src
  haxelib dev lime $T/lime-src
  (cd /tmp && haxelib run lime rebuild linux -64 -release)
else
  haxelib dev lime $T/lime-src
fi
haxelib list
echo "Toolchain ready. Next: psych-sim/build.sh"
