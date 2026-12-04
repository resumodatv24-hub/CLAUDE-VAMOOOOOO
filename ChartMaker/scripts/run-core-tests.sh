#!/usr/bin/env bash
# Compiles the pure-Java core and runs the JVM tests (no Android SDK needed).
set -e
cd "$(dirname "$0")/.."
OUT=${TMPDIR:-/tmp}/chartmaker-core-test
rm -rf "$OUT" && mkdir -p "$OUT"
javac --release 8 -Xlint:-options -d "$OUT" $(find app/src/main/java/com/chartmaker/core app/src/test/java -name '*.java')
java -cp "$OUT" com.chartmaker.core.CoreTests app/src/test/resources/real
