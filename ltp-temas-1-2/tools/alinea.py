#!/usr/bin/env python
"""Alinea cada frase sintetizada con su texto (Whisper, tiempos por palabra) para que las
marcas {x} del guion se disparen justo cuando la voz dice la palabra siguiente.
Uso: ~/.local/share/pipx/venvs/whisper-ctranslate2/bin/python tools/alinea.py
Escribe src/palabras.js y out/qa/transcripcion.txt (para revisar la pronunciación)."""
import difflib, hashlib, json, os, re, unicodedata
from faster_whisper import WhisperModel

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
voz = json.load(open(os.path.join(RAIZ, "out", "voz.json")))
cues = json.load(open(os.path.join(RAIZ, "out", "cues.json"), encoding="utf-8"))["cues"]
memo_f = os.path.join(voz["cache"], "palabras.json")
memo = json.load(open(memo_f)) if os.path.exists(memo_f) else {}
modelo = None

def norm(w):
    w = unicodedata.normalize("NFD", w.lower())
    return "".join(c for c in w if c.isalnum())

def palabras(txt):
    return re.findall(r"[^\W_]+", txt)

for c in cues:
    txt = c["spoken"]
    if txt in memo: continue
    if modelo is None: modelo = WhisperModel("small", device="cpu", compute_type="int8")
    wav = os.path.join(voz["cache"], hashlib.sha1(txt.encode()).hexdigest() + ".wav")
    segs, _ = modelo.transcribe(wav, language="es", word_timestamps=True, initial_prompt="Lenguajes de programación: polimorfismo, sobrecarga, coerción, genericidad, semántica operacional, paso pequeño, paso grande, precondición más débil, BNF, SIMP.")
    oido = [(w.word.strip(), w.start) for s in segs for w in s.words]
    ref = palabras(txt)
    a, b = [norm(w) for w in ref], [norm(w) for w, _ in oido]
    t = [None] * len(ref)
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size): t[blk.a + k] = oido[blk.b + k][1]
    # las palabras sin emparejar se reparten entre sus vecinas
    dur = c["dur"]; anclas = [(-1, 0.0)] + [(i, x) for i, x in enumerate(t) if x is not None] + [(len(ref), dur)]
    for (i0, t0), (i1, t1) in zip(anclas, anclas[1:]):
        for i in range(i0 + 1, i1): t[i] = t0 + (t1 - t0) * (i - i0) / (i1 - i0)
    for i in range(1, len(t)): t[i] = max(t[i], t[i - 1])
    memo[txt] = {"t": [round(x, 2) for x in t], "oido": " ".join(w for w, _ in oido), "ok": sum(x is not None for x in t)}
    print(f"  {txt[:60]!r}", flush=True)

json.dump(memo, open(memo_f, "w"), ensure_ascii=False)
data = {c["spoken"]: memo[c["spoken"]]["t"] for c in cues}
js = "(function (r, d) { if (typeof module === 'object' && module.exports) module.exports = d; else r.WORDS = d; })(typeof self !== 'undefined' ? self : this, "
open(os.path.join(RAIZ, "src", "palabras.js"), "w", encoding="utf-8").write(
    "// Generado por tools/alinea.py: instante (s) en que empieza cada palabra de cada frase\n" + js + json.dumps(data, ensure_ascii=False) + ");\n")
os.makedirs(os.path.join(RAIZ, "out", "qa"), exist_ok=True)
with open(os.path.join(RAIZ, "out", "qa", "transcripcion.txt"), "w", encoding="utf-8") as f:
    for c in cues: f.write(f"GUION: {c['spoken']}\nOÍDO:  {memo[c['spoken']]['oido']}\n\n")
print(f"{len(data)} frases alineadas")
