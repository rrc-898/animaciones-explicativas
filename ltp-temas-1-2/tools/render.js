// Renderiza la película a MP4: reparte los fotogramas entre varios procesos, cada uno con su ffmpeg,
// y al final une los tramos y añade la voz.   node tools/render.js [procesos] [fps]
const fs = require('fs'), path = require('path'), { spawn, fork } = require('child_process');
const WORKER = process.argv[2] === '--worker';
const FPS = +(WORKER ? process.argv[6] : process.argv[3]) || 30, OUT = 'out/LTP-Temas-1-y-2.mp4';

async function worker(from, to, file) {
  const { Engine, createCanvas, film } = require('./setup.js');
  const f = film(), c = createCanvas(Engine.W, Engine.H), ctx = c.getContext('2d');
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${Engine.W}x${Engine.H}`, '-r', String(FPS), '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-g', String(FPS * 2),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = from; i < to; i++) {
    f.render(ctx, i / FPS);
    if (!ff.stdin.write(c.data())) await new Promise((r) => ff.stdin.once('drain', r));
    if ((i - from) % 300 === 0) process.send && process.send({ done: i - from });
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
}

async function main() {
  const { film } = require('./setup.js');
  const N = +(process.argv[2] || 8), total = Math.ceil(film().duration * FPS), tmp = 'out/tramos';
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const prog = new Array(N).fill(0), t0 = Date.now();
  const jobs = [...Array(N)].map((_, k) => new Promise((res, rej) => {
    const a = Math.floor((total * k) / N), b = Math.floor((total * (k + 1)) / N), file = path.join(tmp, `t${String(k).padStart(2, '0')}.mp4`);
    const p = fork(__filename, ['--worker', a, b, file, FPS]);
    p.on('message', (m) => { prog[k] = m.done; process.stdout.write(`\r${((100 * prog.reduce((x, y) => x + y, 0)) / total).toFixed(0)}% `); });
    p.on('exit', (code) => (code ? rej(new Error('tramo ' + k)) : res(file)));
  }));
  const files = await Promise.all(jobs);
  fs.writeFileSync(path.join(tmp, 'lista.txt'), files.map((f) => `file '${path.resolve(f)}'`).join('\n'));
  const chap = film().chapters, dur = film().duration;
  fs.writeFileSync(path.join(tmp, 'meta.txt'), ';FFMETADATA1\ntitle=LTP · Temas 1 y 2\n' + chap.map((c, i) =>
    `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${Math.round(c.t * 1000)}\nEND=${Math.round((i + 1 < chap.length ? chap[i + 1].t : dur) * 1000)}\ntitle=${c.title}\n`).join(''));
  await new Promise((res, rej) => spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'lista.txt'), '-i', 'audio/narracion.wav', '-i', path.join(tmp, 'meta.txt'), '-i', OUT.replace('.mp4', '.srt'),
    '-map', '0:v', '-map', '1:a', '-map', '3:s', '-map_metadata', '2', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=spa', '-shortest', '-movflags', '+faststart', OUT], { stdio: 'inherit' }).on('close', (c) => (c ? rej(new Error('mux')) : res())));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${OUT}: ${total} fotogramas en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

const fail = (e) => { console.error(e); process.exit(1); };
if (WORKER) worker(+process.argv[3], +process.argv[4], process.argv[5]).then(() => process.exit(0), fail);
else main().catch(fail);
