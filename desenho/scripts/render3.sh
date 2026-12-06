#!/bin/bash
# Render final em 3 partes paralelas (cada uma com seu Chrome) e junta sem recodificar.
# uso: bash scripts/render3.sh <Composição> <pasta de saída> [quadros=1800]
#   saída: <pasta>/video.mp4 (2K vertical 1440x2560). Junte o som depois com -map 0:v:0 -map 1:a:0.
# Mac: CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" e TMPDIR numa pasta com espaço.
cd "$(dirname "$0")/.."
COMP=${1:?Composição}; OUT=${2:?pasta}; N=${3:-1800}
CHROME=${CHROME:-/usr/bin/google-chrome}
TMPB=${TMPDIR:-/tmp}/render3; mkdir -p $OUT/parts $TMPB/{1,2,3}
A=$((N / 3)); B=$((2 * N / 3))
run() { TMPDIR=$TMPB/$1 npx remotion render src/index.ts $COMP $OUT/parts/p$1.mp4 --frames=$2 --codec h264 --crf 16 \
  --scale 1.3333333333333333 --gl=angle --browser-executable "$CHROME" --concurrency 1 > $OUT/parts/log$1.txt 2>&1; echo "parte $1 saiu $?"; }
run 1 0-$((A - 1)) & run 2 $A-$((B - 1)) & run 3 $B-$((N - 1)) & wait
printf "file 'p1.mp4'\nfile 'p2.mp4'\nfile 'p3.mp4'\n" > $OUT/parts/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i $OUT/parts/list.txt -c copy $OUT/video.mp4 && echo "video ok"
