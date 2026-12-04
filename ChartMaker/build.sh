#!/usr/bin/env bash
# Builds ChartMaker Mobile without Gradle: aapt2 + javac + d8/dx + zipalign + apksigner.
# Requirements: JDK 11+ (javac --release 8), Android build tools (aapt2, zipalign, apksigner, d8 or dx)
# and an android.jar of API 23 or newer.
#   ANDROID_JAR=/path/to/android.jar BUILD_TOOLS=/path/to/build-tools/XX ./build.sh
set -euo pipefail
cd "$(dirname "$0")"
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
BT=${BUILD_TOOLS:-}
tool() { if [ -n "$BT" ] && [ -x "$BT/$1" ]; then echo "$BT/$1"; elif command -v "$1" >/dev/null; then command -v "$1"; elif [ -x "/usr/lib/android-sdk/build-tools/debian/$1" ]; then echo "/usr/lib/android-sdk/build-tools/debian/$1"; else echo ""; fi; }
AAPT2=$(tool aapt2); ZIPALIGN=$(tool zipalign); APKSIGNER=$(tool apksigner); D8=$(tool d8); DX=$(tool dx)
OUT=build; rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex"
VERSION_CODE=1; VERSION_NAME=1.0.0

echo "[1/6] Resources (aapt2)"
"$AAPT2" compile --dir app/src/main/res -o "$OUT/res.zip"
"$AAPT2" link -o "$OUT/base.apk" -I "$ANDROID_JAR" --manifest app/src/main/AndroidManifest.xml \
  --java "$OUT/gen" --min-sdk-version 26 --target-sdk-version 34 \
  --version-code $VERSION_CODE --version-name $VERSION_NAME "$OUT/res.zip"

echo "[2/6] Java (javac --release 8)"
javac --release 8 -Xlint:-options -encoding UTF-8 -cp "$ANDROID_JAR" -d "$OUT/classes" \
  $(find "$OUT/gen" app/src/main/java -name '*.java')

echo "[3/6] Dex"
if [ -n "$D8" ]; then
  "$D8" --min-api 26 --lib "$ANDROID_JAR" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
else
  "$DX" --dex --min-sdk-version=26 --output="$OUT/dex/classes.dex" "$OUT/classes"
fi

echo "[4/6] Package"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -j ../unsigned.apk classes.dex)

echo "[5/6] Align"
"$ZIPALIGN" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

echo "[6/6] Sign"
KS=${KEYSTORE:-$HOME/.android/chartmaker-debug.keystore}
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -storepass android -keypass android -alias chartmaker \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=ChartMaker Mobile" >/dev/null
fi
"$APKSIGNER" sign --ks "$KS" --ks-pass pass:${KS_PASS:-android} --key-pass pass:${KEY_PASS:-android} \
  --ks-key-alias ${KS_ALIAS:-chartmaker} --out "$OUT/ChartMaker-Mobile-$VERSION_NAME.apk" "$OUT/aligned.apk"
"$APKSIGNER" verify "$OUT/ChartMaker-Mobile-$VERSION_NAME.apk"
echo "OK -> $OUT/ChartMaker-Mobile-$VERSION_NAME.apk"
