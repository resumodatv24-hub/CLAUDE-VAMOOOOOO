#!/bin/bash
# Deixa chromatic.py pronto nas sessões na nuvem (a máquina começa vazia).
set -euo pipefail
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR"
python3 -c "import librosa, pyworld, soundfile" 2>/dev/null || pip install -q -r requirements.txt >&2
