// node tools/frame.js <t1,t2,...> <dir>  → PNG de los instantes pedidos (para revisar)
const fs = require('fs'); const { Engine, createCanvas, film } = require('./setup.js');
const f = film(), dir = process.argv[3] || 'out/frames'; fs.mkdirSync(dir, { recursive: true });
const c = createCanvas(Engine.W, Engine.H), ctx = c.getContext('2d');
for (const s of process.argv[2].split(',')) { const t = parseFloat(s); f.render(ctx, t); fs.writeFileSync(`${dir}/f${String(Math.round(t * 10)).padStart(5, '0')}.png`, c.toBuffer('image/png')); }
