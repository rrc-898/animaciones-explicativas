#!/usr/bin/env python
"""Sintetiza la locución frase a frase con Kokoro (local) y guarda las duraciones.
Uso: ~/.local/share/kokoro/venv/bin/python tools/voz.py   (VOZ=ef_dora VEL=1.0 por defecto)"""
import hashlib, json, os, sys
import numpy as np, soundfile as sf
import onnxruntime as ort
if "CUDAExecutionProvider" in ort.get_available_providers() and not os.environ.get("CPU"):  # gráfica si la hay (CPU=1 la desactiva)
    ort.preload_dlls(); os.environ.setdefault("ONNX_PROVIDER", "CUDAExecutionProvider")
from kokoro_onnx import Kokoro

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOZ, VEL = os.environ.get("VOZ", "ef_dora"), float(os.environ.get("VEL", "1.0"))
K = os.path.expanduser("~/.local/share/kokoro/")
cache = os.path.join(RAIZ, "audio", "cache", f"{VOZ}-{VEL}")
os.makedirs(cache, exist_ok=True)
cues = json.load(open(os.path.join(RAIZ, "out", "cues.json"), encoding="utf-8"))["cues"]
tts, dur, nuevos = None, {}, 0

def recorta(x, sr, umbral=0.004, margen=0.10):
    """Quita el silencio de los extremos para que las marcas del guion caigan en su sitio."""
    idx = np.flatnonzero(np.abs(x) > umbral)
    if not len(idx): return x
    a, b = max(0, idx[0] - int(margen * sr)), min(len(x), idx[-1] + int(margen * 1.5 * sr))
    x = x[a:b].copy(); n = int(0.008 * sr)
    x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x

PARTE = os.environ.get("PARTE")  # "i/n": solo las frases i, i+n, i+2n… (para lanzar varios procesos a la vez)
for k, c in enumerate(cues):
    if PARTE and k % int(PARTE.split("/")[1]) != int(PARTE.split("/")[0]): continue
    txt = c["spoken"]
    f = os.path.join(cache, hashlib.sha1(txt.encode()).hexdigest() + ".wav")
    if not os.path.exists(f):
        if tts is None: tts = Kokoro(K + "kokoro-v1.0.onnx", K + "voices-v1.0.bin")
        x, sr = tts.create(txt, voice=VOZ, speed=VEL, lang="es")
        sf.write(f, recorta(x, sr), sr, subtype="PCM_16"); nuevos += 1
        print(f"  + {txt[:70]}", flush=True)
    dur[txt] = round(sf.info(f).duration, 3)

if PARTE: sys.exit(0)
js = "(function (r, d) { if (typeof module === 'object' && module.exports) module.exports = d; else r.DUR = d; })(typeof self !== 'undefined' ? self : this, "
open(os.path.join(RAIZ, "src", "duraciones.js"), "w", encoding="utf-8").write(
    "// Generado por tools/voz.py: duración (s) de cada frase de la locución\n" + js + json.dumps(dur, ensure_ascii=False, indent=1) + ");\n")
json.dump({"voz": VOZ, "vel": VEL, "cache": cache}, open(os.path.join(RAIZ, "out", "voz.json"), "w"))
print(f"{len(dur)} frases ({nuevos} nuevas), {sum(dur.values())/60:.2f} min de voz")
