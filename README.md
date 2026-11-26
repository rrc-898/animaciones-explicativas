# Animaciones explicativas

**Narrated study videos generated entirely from code.** The script is JavaScript, the voice is local
text-to-speech (Kokoro), Whisper aligns every word to the audio, and a Canvas 2D engine animates diagrams
in sync with the narration.

![JavaScript](https://img.shields.io/badge/JavaScript-Canvas%202D-F7DF1E?logo=javascript&logoColor=black)
![TTS](https://img.shields.io/badge/TTS-Kokoro-555)
![Whisper](https://img.shields.io/badge/alignment-Whisper-412991)
![License](https://img.shields.io/badge/license-MIT-green)

---

Vídeos de apuntes con voz en off generados **enteramente por código**: el guion es
un fichero JavaScript, la voz se sintetiza en local y la animación se sincroniza
palabra a palabra con la locución.

| Carpeta | Asignatura | Contenido |
|---|---|---|
| [`tal-tema2/`](tal-tema2) | Teoría de Autómatas y Lenguajes | Autómatas finitos: AFD, AFN, λ-clausuras, construcción de subconjuntos |
| [`ltp-temas-1-2/`](ltp-temas-1-2) | Lenguajes, Tecnologías y Paradigmas | Tipos, polimorfismo, memoria, paradigmas, semántica operacional y axiomática |

## El pipeline

```
src/film.js ──► Kokoro (TTS, GPU) ──► Whisper (tiempos por palabra) ──► Canvas 2D ──► ffmpeg
   guion            voz                     alineación                   fotogramas     MP4
```

- **Un solo motor, dos destinos.** `src/engine.js` dibuja sobre Canvas 2D; el mismo
  código corre en el navegador (`index.html`, reproductor interactivo con capítulos y
  subtítulos) y en node con `@napi-rs/canvas` para renderizar el vídeo.
- **Animación atada a la voz.** `film.say('... {a}texto ...', { a: () => ... })`
  dispara la acción `a` justo cuando la locución llega a esa palabra.
- **Lo que se ve está calculado.** Los autómatas se simulan en el propio guion y el de
  LTP lleva un intérprete de SIMP (paso pequeño, paso grande y pmd); los `must(...)`
  paran la construcción si un resultado no coincide con lo que dice la voz.
- **Caché de voz.** Sólo se vuelven a sintetizar las frases cuyo texto ha cambiado.

## Usarlo

```bash
cd tal-tema2            # o ltp-temas-1-2
npm install
xdg-open index.html     # reproductor: sin audio generado, avanza con su propio reloj
./hacer.sh              # voz + alineación + pista + vídeo (ver requisitos)
```

Requisitos para regenerar: Node ≥ 18, `ffmpeg`, [Kokoro](https://github.com/hexgrad/kokoro)
y `whisper-ctranslate2`. `hacer.sh` espera sus entornos en `~/.local/share/kokoro/venv`
y `~/.local/share/pipx/venvs/whisper-ctranslate2`.

El audio y los vídeos generados (`audio/`, `out/`) no están en el repo: pesan cientos
de megas y se reconstruyen con `hacer.sh`.

## Notas

- El contenido explicado sigue el temario de las asignaturas de la ETSINF (UPV); los
  guiones y el código son propios.
- Las fuentes de `fonts/` (STIX Two, Adwaita Sans, Source Code Pro) se distribuyen bajo
  la SIL Open Font License.
