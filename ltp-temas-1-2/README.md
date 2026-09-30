# LTP · Temas 1 y 2 — animación con voz en off

- **Vídeo final:** `out/LTP-Temas-1-y-2.mp4` (1080p, 30 fps, capítulos y subtítulos incrustados) + `.srt` / `.vtt`.
- **Reproductor interactivo:** abrir `index.html` en el navegador (misma animación en tiempo real,
  con capítulos, subtítulos, velocidad y pantalla completa). Teclas: espacio, ← →, `C`, `F`.

## Qué cubre

| Capítulo | Contenido |
|---|---|
| Tipos | tipos, lenguajes tipificados, tipado estático/dinámico, expresiones de tipo, monotipos y politipos |
| Polimorfismo | ad hoc (sobrecarga, coerción) y universal (genericidad, inclusión); herencia, clases abstractas e interfaces |
| Reflexión, parámetros y ámbito | reflexión; paso por valor, referencia y necesidad; alcance estático/dinámico; visibilidad en Java |
| Memoria | estática, pila y heap |
| Paradigmas | imperativo, declarativo (funcional y lógico), OO, concurrente, paralelo, eventos |
| Sintaxis y compilación | BNF, fases del compilador, semántica estática y dinámica, en qué fase se detecta cada error |
| Semántica operacional | estado, configuración, las tres flechas, SIMP, evaluación de expresiones |
| Paso pequeño / Paso grande | reglas, la traza y la derivación de `x := 4; while x > 3 do x := x - 1`, extender SIMP (`repeat`) |
| Semántica axiomática | ternas de Hoare, pmd (asignación, secuencia, condicional, asignación múltiple) |
| Equivalencia e implementación | equivalencia según cada semántica; compilador, intérprete, implementación mixta |

Sale de `Cas-Tema1-1.pdf`, `Cas-Tema2.pdf`, `Ejer_Tema1.pdf` y `ejerciciosTema2.pdf`. No entra Haskell de prácticas.

## Cómo está hecho

Mismo motor que [`../tal-tema2`](../tal-tema2) (Canvas 2D; el mismo código dibuja en el navegador y en node).
`src/film.js` lleva el guion **y un intérprete de SIMP** (paso pequeño, paso grande y pmd): las trazas,
derivaciones y precondiciones que se ven están calculadas, y los `must(...)` paran la construcción si un
resultado no coincide con lo que dice la locución (las equivalencias lógicas se comprueban por fuerza bruta).

Novedad del motor: `` `texto` `` dentro de un rótulo lo pone en monoespaciada (código), literal.

## Regenerar

```sh
./hacer.sh              # voz + alineación + pista + vídeo
./hacer.sh sin-video    # solo lo necesario para index.html
node tools/frame.js 12.5,80 out/frames   # fotogramas sueltos para revisar
PARTE=0/4 ~/.local/share/kokoro/venv/bin/python tools/voz.py   # sintetizar solo una de cada 4 frases
```

Solo se vuelven a sintetizar las frases cuyo texto haya cambiado (`audio/cache/`).
`out/qa/transcripcion.txt` compara el guion con lo que Whisper entiende de la voz.
