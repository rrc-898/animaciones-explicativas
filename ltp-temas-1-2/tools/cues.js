// Vuelca el guion (locución, subtítulos y tiempos) a out/cues.json
const fs = require('fs'); const { film } = require('./setup.js');
const f = film(); fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/cues.json', JSON.stringify({ duration: f.duration, chapters: f.chapters, scenes: f.scenes.map((s) => s.start), cues: f.cues }, null, 1));
const w = f.cues.reduce((n, c) => n + c.spoken.split(' ').length, 0);
console.log(`${f.cues.length} frases, ${w} palabras, ${f.scenes.length} escenas, duración ${(f.duration / 60).toFixed(2)} min`);
