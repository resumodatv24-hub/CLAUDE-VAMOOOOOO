#!/bin/bash
# render em 3 partes paralelas (cada uma com seu Chrome) e junta sem recodificar
cd "$(dirname "$0")/.."
OUT=out/cidade; mkdir -p $OUT/parts
run() { TMPDIR=/tmp/claude-0/s/487817799701/scratchpad/rtmp/$1 npx remotion render src/index.ts CidadeSonhos $OUT/parts/p$1.mp4 --frames=$2 --codec h264 --crf 16 --scale 1.3333333333333333 --gl=angle --browser-executable /usr/bin/google-chrome --concurrency 1 > $OUT/parts/log$1.txt 2>&1; echo "parte $1 saiu $?"; }
mkdir -p /tmp/claude-0/s/487817799701/scratchpad/rtmp/{1,2,3}
run 1 0-399 & run 2 400-799 & run 3 800-1199 & wait
printf "file 'p1.mp4'\nfile 'p2.mp4'\nfile 'p3.mp4'\n" > $OUT/parts/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i $OUT/parts/list.txt -c copy $OUT/video.mp4 && echo "video ok"
