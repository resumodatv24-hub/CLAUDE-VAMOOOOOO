#!/bin/bash
# Gera o APK do mod. Uso: mobile/compilar.sh <pasta do mod> <pasta de trabalho>
# Precisa de: Linux x86_64, java 17, neko, g++, python3 com Pillow, uns 12 GB livres
# O SDK do Android e baixado aqui; rodar o script aceita as licencas dele
set -eo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
MOD=$(realpath "$1"); mkdir -p "$2"; T=$(realpath "$2")
export HAXE_STD_PATH=$T/haxe/std PATH=$T/haxe:$PATH JAVA_HOME=${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}
cd "$T"

repo() { # pasta, endereco, commit
	[ -d "$1" ] && return
	git init -q "$1.tmp" && git -C "$1.tmp" fetch -q --depth 1 "$2" "$3" && git -C "$1.tmp" checkout -q FETCH_HEAD
	git -C "$1.tmp" submodule update -q --init --recursive --depth 1
	mv "$1.tmp" "$1"
}

if [ ! -d haxe ]; then
	curl -sSfL https://github.com/HaxeFoundation/haxe/releases/download/4.3.6/haxe-4.3.6-linux64.tar.gz | tar xz
	mv haxe_* haxe
fi
if [ ! -d ndk ]; then
	curl -sSfLo ndk.zip https://dl.google.com/android/repository/android-ndk-r27c-linux.zip
	unzip -q ndk.zip && rm ndk.zip && mv android-ndk-r27c ndk
fi
if [ ! -d sdk/platforms ]; then
	curl -sSfLo clt.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
	mkdir -p sdk && unzip -qo clt.zip -d sdk && rm clt.zip
	(yes || true) | sdk/cmdline-tools/bin/sdkmanager --sdk_root="$T/sdk" platform-tools "platforms;android-35" "build-tools;35.0.0" >/dev/null
fi

mkdir -p lib; haxelib setup "$T/lib" >/dev/null
G=https://github.com
while read -r nome url commit; do
	mkdir -p lib/$nome; repo lib/$nome/git $url $commit; printf git > lib/$nome/.current
done <<FIM
hxcpp $G/kittycathy233/hxcpp e216864a968ac5fdd238ac6eefe74dcecf483bff
lime $G/kittycathy233/lime 4be60de549cacdf86522187fe5f16e71bcea369e
flixel $G/kittycathy233/flixel b07c67a79e07bf5c54b42623e3ee74e6bd380e07
linc_luajit $G/kittycathy233/linc_luajit 84cd9c6ea089047ed8072de681547a727772a32c
flxanimate $G/Dot-Stuff/flxanimate 768740a56b26aa0c072720e0d1236b94afe68e3e
FIM
for l in openfl-9,4,1 flixel-addons-3,3,2 hscript-iris-1,1,3 tjson-1,4,0; do
	n=${l%-*}; [ -d lib/$n ] && continue
	curl -sSfLO https://lib.haxe.org/files/3.0/$l.zip; haxelib install $l.zip --skip-dependencies --quiet; rm $l.zip
done
# Sem a versao alvo, o Android poe sozinho permissao de telefone e armazenamento no APK
grep -q defaultConfig lib/lime/git/dependencies/androidtools/build.gradle ||
	sed -i 's/^\tbuildToolsVersion .*/&\n\tdefaultConfig { minSdkVersion project.ANDROID_BUILD_MIN_SDK_VERSION as int; targetSdkVersion project.ANDROID_BUILD_TARGET_SDK_VERSION as int }/' lib/lime/git/dependencies/androidtools/build.gradle
lime() { haxelib run lime "$@"; }
for c in "ANDROID_SDK $T/sdk" "ANDROID_NDK_ROOT $T/ndk" "JAVA_HOME $JAVA_HOME" "ANDROID_SETUP true"; do lime config $c >/dev/null; done

if [ ! -d motor ]; then
	repo motor $G/kittycathy233/FNF-PsychEngine-Mobile-1.0.4 8e33eafecb7e3460a35cd73583fb02476dbf3c33
	git -C motor apply "$AQUI/motor.patch"
fi
# O Maven Central recusa (429) quem compila em nuvem; este e o espelho oficial do Google
export GRADLE_USER_HOME=$T/gradle; mkdir -p gradle
cat > gradle/init.gradle <<'FIM'
def espelho = 'https://maven-central.storage-download.googleapis.com/maven2'
allprojects {
	buildscript { repositories { maven { url espelho } } }
	repositories { maven { url espelho } }
}
FIM
mkdir -p motor/mod
python3 "$AQUI/mod.py" "$MOD" "motor/mod/Elgato vs Grok" lib motor/icone.png
cd motor && lime build android -final
ls -l "$PWD"/export/release/android/bin/app/build/outputs/apk/release/*.apk
