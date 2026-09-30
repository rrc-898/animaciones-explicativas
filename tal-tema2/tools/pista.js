// Monta la pista de voz completa (audio/narracion.wav) colocando cada frase en su instante,
// y escribe los subtítulos (.srt y .vtt).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { film } = require('./setup.js');
const f = film(), voz = JSON.parse(fs.readFileSync('out/voz.json'));
const SR = 24000, pcm = new Int16Array(Math.ceil((f.duration + 0.5) * SR));
for (const c of f.cues) {
  const b = fs.readFileSync(path.join(voz.cache, crypto.createHash('sha1').update(c.spoken).digest('hex') + '.wav'));
  let p = 12; while (b.toString('ascii', p, p + 4) !== 'data') p += 8 + b.readUInt32LE(p + 4);
  const n = b.readUInt32LE(p + 4) / 2, off = Math.round(c.t0 * SR);
  for (let i = 0; i < n; i++) pcm[off + i] = b.readInt16LE(p + 8 + 2 * i);
}
const h = Buffer.alloc(44), len = pcm.length * 2;
h.write('RIFF', 0); h.writeUInt32LE(36 + len, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(len, 40);
fs.writeFileSync('audio/narracion-cruda.wav', Buffer.concat([h, Buffer.from(pcm.buffer)]));

const ts = (t, sep) => { const ms = Math.round(t * 1000), p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`; };
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/TAL-Tema2-Automatas-finitos.srt', f.cues.map((c, i) => `${i + 1}\n${ts(c.t0, ',')} --> ${ts(c.t0 + c.dur, ',')}\n${c.display}\n`).join('\n'));
fs.writeFileSync('out/TAL-Tema2-Automatas-finitos.vtt', 'WEBVTT\n\n' + f.cues.map((c) => `${ts(c.t0, '.')} --> ${ts(c.t0 + c.dur, '.')}\n${c.display}\n`).join('\n'));
fs.writeFileSync('out/capitulos.txt', f.chapters.map((c) => `${ts(c.t, '.').slice(3, 8)} ${c.title}`).join('\n') + '\n');
console.log(`pista de ${(f.duration / 60).toFixed(2)} min, ${f.cues.length} frases`);
