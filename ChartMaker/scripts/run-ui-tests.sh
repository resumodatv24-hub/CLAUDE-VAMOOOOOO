#!/usr/bin/env bash
# Runs the Android UI on the JVM with Robolectric (real Skia rendering) and saves screenshots in
# tools/uitest/target/shots. Needs Maven and access to Maven Central (first run downloads ~600 MB).
# The androidx.test artifacts live only on Google's Maven, so tools/uitest has tiny stubs for the classes
# Robolectric touches. The API 34 android.jar used for compiling is built from org.robolectric:android-all.
#   ./scripts/run-ui-tests.sh                 # all UI tests
#   ./scripts/run-ui-tests.sh FlowTest        # one class
#   SHOTS=depois ./scripts/run-ui-tests.sh    # prefix for screenshot names
set -e
cd "$(dirname "$0")/../tools/uitest"
JAR=/opt/androidtools/android-34.jar
if ! ls ~/.m2/repository/local/android/android-jar/34/android-jar-34.jar >/dev/null 2>&1; then
  if [ ! -f "$JAR" ]; then
    mkdir -p /opt/androidtools && cd /opt/androidtools
    curl -sSfO https://repo1.maven.org/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar
    rm -rf slim && mkdir slim && (cd slim && unzip -q ../android-all-14-robolectric-10818077.jar 'android/*' 'dalvik/*' 'org/xmlpull/*' 'org/json/*' 'org/w3c/*' 'org/xml/*' && zip -q -r ../android-34.jar .) && rm -rf slim
    cd - >/dev/null
  fi
  mvn -q -B install:install-file -Dfile="$JAR" -DgroupId=local.android -DartifactId=android-jar -Dversion=34 -Dpackaging=jar
fi
ARGS="-Dshots.prefix=${SHOTS:-app}"
if [ -n "$1" ]; then ARGS="$ARGS -Dtest=$1"; fi
mvn -q -B test $ARGS
echo "OK -> $(pwd)/target/shots"
