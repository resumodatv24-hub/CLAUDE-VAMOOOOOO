#!/usr/bin/env bash
# Compila o APK de debug sem Gradle, só com ferramentas de linha de comando.
# Foi assim que o APK entregue foi gerado (o ambiente não tinha acesso ao repositório do Google).
#
# Precisa de: aapt, dalvik-exchange (dx), zipalign, apksigner, keytool, javac  (apt: aapt dalvik-exchange zipalign apksigner)
#             kotlinc 2.x, ProGuard 7 e um android.jar da API 34.
# Variáveis: ANDROID_JAR, KOTLINC, PROGUARD_CP (classpath com proguard-base, proguard-core e dependências)
set -euo pipefail
cd "$(dirname "$0")"

ANDROID_JAR=${ANDROID_JAR:?defina ANDROID_JAR}
KOTLINC=${KOTLINC:-kotlinc}
PROGUARD_CP=${PROGUARD_CP:?defina PROGUARD_CP}
KOTLIN_STDLIB=${KOTLIN_STDLIB:-$(dirname "$(readlink -f "$(command -v "$KOTLINC")")")/../lib/kotlin-stdlib.jar}

PKG=com.desktopleve.launcher
SRC=app/src/main
OUT="$PWD/build-cli"
rm -rf "$OUT"; mkdir -p "$OUT"/{gen,classes,dex}

echo "1/6 recursos (aapt)"
# O manifesto do Gradle não tem 'package' (vem do namespace); o aapt precisa dele.
sed "s#<manifest #<manifest package=\"$PKG\" #" "$SRC/AndroidManifest.xml" > "$OUT/AndroidManifest.xml"
aapt package -f -m --auto-add-overlay \
  -M "$OUT/AndroidManifest.xml" -S "$SRC/res" -I "$ANDROID_JAR" \
  -J "$OUT/gen" -F "$OUT/res.apk" \
  --min-sdk-version 26 --target-sdk-version 34 --version-code 1 --version-name 1.0

echo "2/6 Kotlin + R.java"
javac -nowarn -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -d "$OUT/classes" \
  $(find "$OUT/gen" -name '*.java') 2>&1 | grep -v "^warning" || true
"$KOTLINC" $(find "$SRC/java" -name '*.kt') -cp "$ANDROID_JAR:$OUT/classes" -d "$OUT/classes" \
  -jvm-target 1.8 -no-reflect -Xlambdas=class -Xsam-conversions=class -Xno-param-assertions \
  -Xno-call-assertions -Xno-receiver-assertions 2>&1 | grep -v "^Picked up" || true

echo "3/6 encolher (ProGuard)"
cat > "$OUT/rules.pro" <<EOF
-injars $OUT/classes
-injars $KOTLIN_STDLIB(!META-INF/**,!kotlin/**.kotlin_builtins)
-outjars $OUT/min.jar
-libraryjars $ANDROID_JAR
-dontpreverify
-dontwarn **
-dontnote **
-allowaccessmodification
-optimizationpasses 3
-optimizations !code/simplification/arithmetic,!code/simplification/cast,!field/*,!class/merging/*
-keep public class $PKG.MainActivity { *; }
-keepclassmembers class * extends android.content.BroadcastReceiver { public void onReceive(...); }
EOF
java -cp "$PROGUARD_CP" proguard.ProGuard @"$OUT/rules.pro" 2>&1 | grep -v "^Picked up" | tail -3

echo "4/6 dex"
dalvik-exchange --dex --min-sdk-version=26 --output="$OUT/dex/classes.dex" "$OUT/min.jar"

echo "5/6 empacotar e alinhar"
cp "$OUT/res.apk" "$OUT/unaligned.apk"
(cd "$OUT/dex" && zip -q -j ../unaligned.apk classes.dex)
zipalign -f -p 4 "$OUT/unaligned.apk" "$OUT/aligned.apk"

echo "6/6 assinar (chave de debug)"
KS=${DEBUG_KEYSTORE:-$HOME/.android/debug.keystore}
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -storepass android -alias androiddebugkey -keypass android \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US" 2>&1 | grep -v "^Picked up" || true
fi
apksigner sign --ks "$KS" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias androiddebugkey --min-sdk-version 26 --out "$OUT/DesktopLeve-debug.apk" "$OUT/aligned.apk"
apksigner verify -v "$OUT/DesktopLeve-debug.apk" | head -4
ls -la "$OUT/DesktopLeve-debug.apk"
