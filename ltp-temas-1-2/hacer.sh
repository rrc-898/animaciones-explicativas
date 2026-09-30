#!/usr/bin/env bash
# Reconstruye todo: voz (Kokoro) → alineación (Whisper) → pista de audio → vídeo MP4.
# Uso: ./hacer.sh            (VOZ=ef_dora|em_alex|em_santa  VEL=1.0  para cambiar la locución)
#      ./hacer.sh sin-video  (solo voz y pista; suficiente para el reproductor index.html)
set -euo pipefail
cd "$(dirname "$0")"
KOKORO=~/.local/share/kokoro/venv/bin/python
WHISPER=~/.local/share/pipx/venvs/whisper-ctranslate2/bin/python

node tools/cues.js                 # guion → out/cues.json
$KOKORO tools/voz.py               # sintetiza las frases nuevas → src/duraciones.js
node tools/cues.js                 # tiempos con las duraciones reales
$WHISPER tools/alinea.py           # tiempos por palabra → src/palabras.js
node tools/cues.js
node tools/pista.js                # pista completa + subtítulos
ffmpeg -v error -y -i audio/narracion-cruda.wav -af "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000" audio/narracion.wav
ffmpeg -v error -y -i audio/narracion.wav -c:a libmp3lame -b:a 160k audio/narracion.mp3
[ "${1:-}" = "sin-video" ] || node tools/render.js "${PROCESOS:-8}"
