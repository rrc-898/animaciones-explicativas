# TAL · Tema 2 · Autómatas finitos — animación con voz en off

- **Vídeo final:** `out/TAL-Tema2-Automatas-finitos.mp4` (1080p, 30 fps, capítulos) + subtítulos `.srt` / `.vtt`.
- **Reproductor interactivo:** abrir `index.html` en el navegador (misma animación en tiempo real,
  con capítulos, subtítulos, velocidad y pantalla completa). Teclas: espacio, ← →, `C`, `F`.

## Cómo está hecho

Todo es JavaScript sobre Canvas 2D; el mismo código dibuja en el navegador y en node.

| Fichero | Qué hace |
|---|---|
| `src/film.js` | **El guion**: escenas, texto de la locución y qué se anima en cada frase. |
| `src/engine.js` | Motor: línea de tiempo, texto matemático, estados, arcos, tablas. |
| `tools/voz.py` | Sintetiza cada frase con Kokoro (local) → `src/duraciones.js`. |
| `tools/alinea.py` | Whisper saca el instante de cada palabra → `src/palabras.js`. |
| `tools/pista.js` | Monta la pista de voz y los subtítulos. |
| `tools/render.js` | Renderiza los fotogramas (@napi-rs/canvas) y codifica con ffmpeg. |

En el guion, `film.say('... {a}texto ...', { a: () => ... })` dispara la acción `a` justo cuando la voz
llega a esa palabra, y `[q₀|cu cero]` separa lo que se ve en el subtítulo de lo que se pronuncia.
Los autómatas se simulan en el propio guion (clausuras, subconjuntos, tablas), así que lo que se
ve en pantalla está calculado, no escrito a mano; los `must(...)` paran la construcción si algo
no coincide con lo que dice la locución.

## Regenerar

```sh
./hacer.sh              # voz + alineación + pista + vídeo
./hacer.sh sin-video    # solo lo necesario para index.html
VOZ=em_alex ./hacer.sh  # otra voz de Kokoro (ef_dora, em_alex, em_santa)
node tools/frame.js 12.5,80 out/frames   # fotogramas sueltos para revisar
```

Solo se vuelven a sintetizar las frases cuyo texto haya cambiado (`audio/cache/`).
`out/qa/transcripcion.txt` compara el guion con lo que Whisper entiende de la voz.
