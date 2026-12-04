#!/usr/bin/env bash
# Gera dist/PlaygroundDoHeitor.mcaddon (abre direto no Minecraft Bedrock).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/PlaygroundDoHeitor.mcaddon
zip -qr dist/PlaygroundDoHeitor.mcaddon PlaygroundDoHeitor_BP PlaygroundDoHeitor_RP
echo "pronto: $(pwd)/dist/PlaygroundDoHeitor.mcaddon"
