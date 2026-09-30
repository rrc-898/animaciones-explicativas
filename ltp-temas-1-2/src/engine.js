// Motor de animación: línea de tiempo determinista sobre Canvas 2D.
// El mismo código dibuja en el navegador (reproductor) y en node (@napi-rs/canvas → vídeo).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W = 1920, H = 1080;
  const C = {
    bg0: '#0a0f1e', bg1: '#131b33', panel: '#172038', line: '#2c3a5e',
    ink: '#eef1f8', dim: '#a3aecb', faint: '#5f6d92',
    afd: '#6cb8ff', afn: '#b9a0ff', lam: '#ff8fa8',
    hot: '#ffc857', ok: '#7fe3a4', bad: '#ff7676',
  };

  // ---------- utilidades ----------
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = {
    lin: (x) => x,
    io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    out: (x) => 1 - Math.pow(1 - x, 3),
    back: (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2),
  };
  const hex = (s) => {
    const n = parseInt(s.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  };
  const toVal = (v) => (typeof v === 'string' && v[0] === '#' ? hex(v) : v);
  const mix = (a, b, x) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * x) : a + (b - a) * x);
  const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${(c[3] * a).toFixed(3)})`;
  const K = {}; for (const k in C) K[k] = hex(C[k]);

  let mctx = null; // contexto para medir texto
  function init(makeCanvas) { mctx = makeCanvas(8, 8).getContext('2d'); Film.makeCanvas = makeCanvas; }

  // ---------- texto enriquecido ----------
  // "`...`" código; "$...$" modo matemático (letras en cursiva serif, _ y ^ para sub/superíndices); "*...*" negrita.
  const isLetter = (ch) => /[A-Za-zα-ωϵ]/.test(ch) || ch === '̂';
  function parseRich(str) {
    const runs = [];
    const push = (s, f, lvl) => {
      const last = runs[runs.length - 1];
      if (last && last.f === f && last.lvl === lvl) last.s += s; else runs.push({ s, f, lvl });
    };
    const mathChunk = (s, lvl) => { // dentro de un subíndice, "_x" baja un nivel más (L_{q_1})
      for (let j = 0; j < s.length; j++) {
        let ch = s[j], l = lvl;
        if (lvl && ch === '_') { ch = s[++j]; l = lvl * 2; }
        push(ch, isLetter(ch) ? 'mi' : 'mr', l);
      }
    };
    let math = false, bold = false, code = false;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === '`') { code = !code; continue; } // `...` código en monoespaciada, literal
      if (code) { push(ch, bold ? 'cb' : 'c', 0); continue; }
      if (ch === '$') { math = !math; continue; }
      if (!math) { if (ch === '*') { bold = !bold; continue; } push(ch, bold ? 'b' : 'n', 0); continue; }
      if (ch === '_' || ch === '^') {
        let body;
        if (str[i + 1] === '{') { const j = str.indexOf('}', i); body = str.slice(i + 2, j); i = j; }
        else { body = str[i + 1]; i++; }
        mathChunk(body, ch === '_' ? -1 : 1);
        continue;
      }
      mathChunk(ch, 0);
    }
    return runs;
  }
  const SCALE = [1, 0.66, 0.5], SHIFT = { 0: 0, '-1': 0.2, '-2': 0.36, 1: -0.4, 2: -0.6 };
  function fontOf(run, size, weight) {
    const s = size * SCALE[Math.abs(run.lvl)];
    if (run.f === 'mi') return `italic ${s}px Stix, StixMath`;
    if (run.f === 'mr') return `${s}px Stix, StixMath`;
    if (run.f === 'c' || run.f === 'cb') return `${run.f === 'cb' || weight >= 600 ? 600 : 400} ${s * 0.9}px Mono, Stix, StixMath`;
    return `${run.f === 'b' ? 700 : weight} ${s}px Sans, Stix, StixMath`;
  }
  function measureRich(runs, size, weight = 400) {
    let w = 0;
    for (const r of runs) { mctx.font = fontOf(r, size, weight); w += mctx.measureText(r.s).width; }
    return w;
  }
  function drawRich(ctx, runs, x, y, size, align, weight = 400) {
    const w = measureRich(runs, size, weight);
    let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    const base = y + size * 0.33;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    for (const r of runs) {
      ctx.font = fontOf(r, size, weight);
      ctx.fillText(r.s, cx, base + size * SHIFT[r.lvl]);
      cx += ctx.measureText(r.s).width;
    }
    return w;
  }

  // ---------- objeto animable ----------
  class Obj {
    constructor(film, p) {
      this.film = film; this.p = {}; this.k = {};
      for (const n in p) this.p[n] = toVal(p[n]);
    }
    to(props, dur = 0.5, o = {}) {
      const t0 = this.film.t + (o.delay || 0);
      for (const n in props) {
        const arr = this.k[n] || (this.k[n] = []);
        const key = { t0, t1: t0 + dur, to: toVal(props[n]), e: o.ease || ease.io };
        let i = arr.length; while (i > 0 && arr[i - 1].t0 > t0) i--;
        arr.splice(i, 0, key);
      }
      return this;
    }
    set(props, o) { return this.to(props, 0, o); }
    v(n, t) {
      let v = this.p[n]; const arr = this.k[n];
      if (!arr) return v;
      for (const k of arr) {
        if (t < k.t0) break;
        if (t >= k.t1) { v = k.to; continue; }
        v = mix(v, k.to, k.e((t - k.t0) / (k.t1 - k.t0))); break;
      }
      return v;
    }
    show(dur = 0.5, delay = 0) { return this.to({ alpha: 1, dy: 0 }, dur, { delay, ease: ease.out }); }
    hide(dur = 0.4, delay = 0) { return this.to({ alpha: 0 }, dur, { delay }); }
    dim(a = 0.3, dur = 0.4, delay = 0) { return this.to({ alpha: a }, dur, { delay }); }
    on(dur = 0.3, delay = 0) { return this.to({ glow: 1 }, dur, { delay }); }
    off(dur = 0.4, delay = 0) { return this.to({ glow: 0 }, dur, { delay }); }
    flash(hold = 0.9, delay = 0) { this.on(0.25, delay); return this.off(0.45, delay + 0.25 + hold); }
  }

  class Txt extends Obj {
    constructor(film, str, o = {}) {
      super(film, { x: o.x || 0, y: o.y || 0, alpha: 0, dy: o.rise === false ? 0 : 14, scale: 1, glow: 0, color: o.color || C.ink });
      this.size = o.size || 40; this.align = o.align || 'left'; this.weight = o.weight || 400;
      this.lines = String(str).split('\n').map(parseRich);
      this.lh = o.lh || 1.4; this.pill = o.pill || null; this.track = o.track || 0;
      this.w = Math.max(...this.lines.map((r) => measureRich(r, this.size, this.weight)));
      this.h = this.size * this.lh * this.lines.length;
    }
    draw(ctx, t, A) {
      const a = this.v('alpha', t) * A; if (a < 0.004) return;
      const x = this.v('x', t), y = this.v('y', t) + this.v('dy', t), s = this.v('scale', t), g = this.v('glow', t);
      const col = mix(this.v('color', t), K.hot, g);
      ctx.save(); ctx.globalAlpha = a;
      if (s !== 1) { ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y); }
      if (this.pill) {
        const pc = hex(this.pill), px = this.size * 0.62, ph = this.size * 1.7;
        const x0 = this.align === 'center' ? x - this.w / 2 : this.align === 'right' ? x - this.w : x;
        ctx.beginPath(); ctx.roundRect(x0 - px, y - ph / 2, this.w + 2 * px, ph, ph / 2);
        ctx.fillStyle = css(pc, 0.13); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = css(pc, 0.6); ctx.stroke();
      }
      ctx.fillStyle = css(col);
      if (this.track) ctx.letterSpacing = this.track + 'px';
      this.lines.forEach((r, i) => drawRich(ctx, r, x, y + i * this.size * this.lh, this.size, this.align, this.weight));
      ctx.restore();
    }
  }

  class Rect extends Obj {
    constructor(film, o = {}) {
      super(film, { x: o.x, y: o.y, w: o.w, h: o.h, alpha: 0, dy: 0, fill: o.fill || '#000000', stroke: o.stroke || '#000000', fa: o.fa ?? 1, sa: o.sa ?? 0 });
      this.r = o.r ?? 12; this.lw = o.lw || 2;
    }
    draw(ctx, t, A) {
      const a = this.v('alpha', t) * A; if (a < 0.004) return;
      ctx.save(); ctx.globalAlpha = a;
      ctx.beginPath(); ctx.roundRect(this.v('x', t), this.v('y', t) + this.v('dy', t), this.v('w', t), this.v('h', t), this.r);
      const fa = this.v('fa', t), sa = this.v('sa', t);
      if (fa > 0) { ctx.fillStyle = css(this.v('fill', t), fa); ctx.fill(); }
      if (sa > 0) { ctx.lineWidth = this.lw; ctx.strokeStyle = css(this.v('stroke', t), sa); ctx.stroke(); }
      ctx.restore();
    }
  }

  function arrowHead(ctx, x, y, ang, size) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - size * Math.cos(ang - 0.42), y - size * Math.sin(ang - 0.42));
    ctx.lineTo(x - size * 0.62 * Math.cos(ang), y - size * 0.62 * Math.sin(ang));
    ctx.lineTo(x - size * Math.cos(ang + 0.42), y - size * Math.sin(ang + 0.42));
    ctx.closePath(); ctx.fill();
  }

  class Line extends Obj {
    constructor(film, o = {}) {
      super(film, { x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2, alpha: 0, draw: o.draw ?? 1, glow: 0, color: o.color || C.line });
      this.lw = o.lw || 2; this.arrow = !!o.arrow; this.dash = o.dash || null;
    }
    show(dur = 0.5, delay = 0) { this.set({ alpha: 1, draw: 0 }, { delay }); return this.to({ draw: 1 }, dur, { delay }); }
    draw(ctx, t, A) {
      const a = this.v('alpha', t) * A, d = this.v('draw', t); if (a < 0.004 || d <= 0) return;
      const x1 = this.v('x1', t), y1 = this.v('y1', t), g = this.v('glow', t);
      const x2 = x1 + (this.v('x2', t) - x1) * d, y2 = y1 + (this.v('y2', t) - y1) * d;
      const col = css(mix(this.v('color', t), K.hot, g));
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.fillStyle = col;
      ctx.lineWidth = this.lw + g * 1.5; ctx.lineCap = 'round';
      if (this.dash) ctx.setLineDash(this.dash);
      const ang = Math.atan2(y2 - y1, x2 - x1), cut = this.arrow ? 6 : 0;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - cut * Math.cos(ang), y2 - cut * Math.sin(ang)); ctx.stroke();
      if (this.arrow) arrowHead(ctx, x2, y2, ang, 13 + g * 2);
      ctx.restore();
    }
  }

  // ---------- estados y transiciones ----------
  class Node extends Obj {
    constructor(film, label, o = {}) {
      super(film, { x: o.x, y: o.y, alpha: 0, scale: 0.6, glow: 0, final: o.final ? 1 : 0, initial: o.initial ? 1 : 0, color: o.color || C.afd, tint: C.hot, dy: 0 });
      this.r = o.r || 46; this.size = o.size || 34;
      this.runs = parseRich(label || '');
      const lw = measureRich(this.runs, this.size);
      this.w = Math.max(2 * this.r, o.w || (lw + this.r * 1.1));
      this.initAng = o.initAng ?? Math.PI; // de dónde viene la flecha de inicial
    }
    show(dur = 0.5, delay = 0) { return this.to({ alpha: 1, scale: 1 }, dur, { delay, ease: ease.back }); }
    // punto del borde en dirección al punto (px,py)
    edgePoint(t, px, py, pad = 0) {
      const x = this.v('x', t), y = this.v('y', t);
      let dx = px - x, dy = py - y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const hw = this.w / 2, hh = this.r;
      let d;
      if (hw - hh < 1) d = hh;
      else { // píldora: tramo recto + semicírculos
        const flat = hw - hh;
        const tx = Math.abs(dy) < 1e-6 ? Infinity : hh / Math.abs(dy);
        if (Math.abs(dx) * tx <= flat) d = tx;
        else { // intersección con el semicírculo lateral centrado en (±flat, 0)
          const cx = flat * Math.sign(dx), b = dx * cx;
          d = b + Math.sqrt(Math.max(0, b * b - (cx * cx - hh * hh)));
        }
      }
      return [x + dx * (d + pad), y + dy * (d + pad), d];
    }
    path(ctx, x, y, inset = 0) {
      const hw = this.w / 2 - inset, hh = this.r - inset;
      ctx.beginPath(); ctx.roundRect(x - hw, y - hh, 2 * hw, 2 * hh, hh);
    }
    draw(ctx, t, A) {
      const a = this.v('alpha', t) * A; if (a < 0.004) return;
      const x = this.v('x', t), y = this.v('y', t), s = this.v('scale', t), g = this.v('glow', t);
      const tint = this.v('tint', t), col = mix(this.v('color', t), tint, g);
      ctx.save(); ctx.globalAlpha = a;
      const ini = this.v('initial', t);
      if (ini > 0.01) {
        const ca = Math.cos(this.initAng), sa = Math.sin(this.initAng);
        const [bx, by] = this.edgePoint(t, x + ca * 1000, y + sa * 1000, 5);
        ctx.globalAlpha = a * ini; ctx.strokeStyle = ctx.fillStyle = css(mix(K.dim, tint, g)); ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx + ca * 62, by + sa * 62); ctx.lineTo(bx + ca * 6, by + sa * 6); ctx.stroke();
        arrowHead(ctx, bx, by, this.initAng + Math.PI, 15);
        ctx.globalAlpha = a;
      }
      ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y);
      this.path(ctx, x, y);
      if (g > 0.02) { ctx.shadowColor = css(tint, 0.85 * g); ctx.shadowBlur = 34 * g; }
      ctx.fillStyle = css(mix(K.panel, tint, g * 0.24)); ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
      ctx.lineWidth = 3.5 + g; ctx.strokeStyle = css(col); ctx.stroke();
      const f = this.v('final', t);
      if (f > 0.01) { ctx.globalAlpha = a * f; this.path(ctx, x, y, 7.5); ctx.lineWidth = 2.5; ctx.stroke(); ctx.globalAlpha = a; }
      ctx.fillStyle = css(mix(K.ink, tint, g * 0.5));
      drawRich(ctx, this.runs, x, y, this.size, 'center');
      ctx.restore();
    }
  }

  class Edge extends Obj {
    constructor(film, a, b, label, o = {}) {
      super(film, { alpha: 0, draw: 0, glow: 0, pulse: -1, color: o.color || C.dim, tint: C.hot });
      this.a = a; this.b = b; this.runs = parseRich(label ? `$${label}$` : '');
      this.bend = o.bend || 0; this.loop = a === b ? (o.loop ?? -90) : null;
      this.side = o.side || (this.bend < 0 ? -1 : this.bend > 0 ? 1 : -1);
      this.loff = o.off ?? 26; this.size = o.size || 31; this.lt = o.lt ?? 0.5; this.dash = o.dash || null;
    }
    show(dur = 0.6, delay = 0) { this.set({ alpha: 1 }, { delay }); return this.to({ draw: 1 }, dur, { delay }); }
    fire(dur = 0.55, delay = 0) { // un punto recorre el arco
      this.set({ pulse: 0 }, { delay }); this.to({ pulse: 1 }, dur, { delay }); this.set({ pulse: -1 }, { delay: delay + dur + 0.001 });
      this.on(0.15, delay); return this.off(0.4, delay + dur);
    }
    geom(t) {
      const N = 36, pts = [];
      const ax = this.a.v('x', t), ay = this.a.v('y', t), bx = this.b.v('x', t), by = this.b.v('y', t);
      let lx, ly;
      if (this.loop !== null) {
        const th = (this.loop * Math.PI) / 180, d = (k) => [Math.cos(th + k), Math.sin(th + k)];
        const [d1x, d1y] = d(-0.44), [d2x, d2y] = d(0.44), [c1x, c1y] = d(-0.72), [c2x, c2y] = d(0.72), [mx, my] = d(0);
        const p0 = this.a.edgePoint(t, ax + d1x * 1e3, ay + d1y * 1e3, 3), p3 = this.a.edgePoint(t, ax + d2x * 1e3, ay + d2y * 1e3, 7);
        const R = this.a.edgePoint(t, ax + mx * 1e3, ay + my * 1e3)[2], ext = R + 118;
        const c1 = [ax + c1x * ext, ay + c1y * ext], c2 = [ax + c2x * ext, ay + c2y * ext];
        for (let i = 0; i <= N; i++) {
          const u = i / N, v = 1 - u;
          pts.push([v * v * v * p0[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * p3[0],
                    v * v * v * p0[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * p3[1]]);
        }
        const apex = pts[N / 2], al = Math.hypot(apex[0] - ax, apex[1] - ay);
        lx = ax + mx * (al + this.loff); ly = ay + my * (al + this.loff);
      } else {
        const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        const cx = (ax + bx) / 2 + nx * this.bend, cy = (ay + by) / 2 + ny * this.bend;
        const p0 = this.a.edgePoint(t, cx, cy, 3), p2 = this.b.edgePoint(t, cx, cy, 7);
        for (let i = 0; i <= N; i++) {
          const u = i / N, v = 1 - u;
          pts.push([v * v * p0[0] + 2 * v * u * cx + u * u * p2[0], v * v * p0[1] + 2 * v * u * cy + u * u * p2[1]]);
        }
        const m = pts[Math.round(N * this.lt)];
        lx = m[0] + nx * this.side * this.loff; ly = m[1] + ny * this.side * this.loff;
      }
      return { pts, lx, ly };
    }
    draw(ctx, t, A) {
      const a = this.v('alpha', t) * A, d = this.v('draw', t); if (a < 0.004 || d <= 0) return;
      const g = this.v('glow', t), tint = this.v('tint', t), col = css(mix(this.v('color', t), tint, g));
      const { pts, lx, ly } = this.geom(t), n = pts.length - 1;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.fillStyle = col;
      ctx.lineWidth = 3 + g * 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (g > 0.02) { ctx.shadowColor = css(tint, 0.8 * g); ctx.shadowBlur = 18 * g; }
      if (this.dash) ctx.setLineDash(this.dash);
      const f = d * n, last = Math.floor(f);
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= Math.min(last, n - 1); i++) ctx.lineTo(pts[i][0], pts[i][1]);
      let tip = pts[Math.min(last, n)], prev = pts[Math.max(0, Math.min(last, n) - 1)];
      if (last < n) { const u = f - last; prev = pts[last]; tip = [prev[0] + (pts[last + 1][0] - prev[0]) * u, prev[1] + (pts[last + 1][1] - prev[1]) * u]; ctx.lineTo(tip[0], tip[1]); }
      else { // trazo completo: llega hasta la base de la punta de flecha
        const dx = pts[n][0] - pts[n - 1][0], dy = pts[n][1] - pts[n - 1][1], L = Math.hypot(dx, dy) || 1;
        ctx.lineTo(pts[n][0] - (dx / L) * 8, pts[n][1] - (dy / L) * 8);
      }
      ctx.stroke(); ctx.setLineDash([]);
      const ha = clamp((d - 0.8) / 0.2);
      if (ha > 0) { ctx.globalAlpha = a * ha; arrowHead(ctx, pts[n][0], pts[n][1], Math.atan2(pts[n][1] - pts[n - 2][1], pts[n][0] - pts[n - 2][0]), 15 + g * 2); }
      ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
      const la = clamp((d - 0.4) / 0.4);
      if (la > 0 && this.runs.length) { ctx.globalAlpha = a * la; ctx.fillStyle = css(mix(K.ink, tint, g)); drawRich(ctx, this.runs, lx, ly, this.size, 'center'); }
      const pu = this.v('pulse', t);
      if (pu >= 0 && pu <= 1) {
        const q = pu * n, i = Math.min(n - 1, Math.floor(q)), u = q - i;
        const px = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, py = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u;
        ctx.globalAlpha = a; ctx.shadowColor = css(tint, 0.9); ctx.shadowBlur = 22; ctx.fillStyle = css(tint);
        ctx.beginPath(); ctx.arc(px, py, 9, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
  }

  // ---------- escenas y película ----------
  class Scene {
    constructor(film, start) { this.film = film; this.start = start; this.end = Infinity; this.objs = []; }
    add(o) { this.objs.push(o); return o; }
    text(str, o) { return this.add(new Txt(this.film, str, o)); }
    rect(o) { return this.add(new Rect(this.film, o)); }
    line(o) { return this.add(new Line(this.film, o)); }
    node(label, o) { return this.add(new Node(this.film, label, o)); }
    edge(a, b, label, o) { return this.add(new Edge(this.film, a, b, label, o)); }
    alpha(t) {
      if (t < this.start || t > this.end) return 0;
      return ease.io(clamp((t - this.start) / 0.5)) * (1 - ease.io(clamp((t - (this.end - 0.45)) / 0.45)));
    }
  }

  const PAUSE = { ',': 5, ';': 8, ':': 8, '.': 10, '?': 10, '!': 10, '…': 10 };
  function parseCue(text) {
    let spoken = '', display = ''; const marks = [];
    const re = /\{(\w+)\}|\[([^|\]]+)\|([^\]]+)\]/g; let last = 0, m;
    while ((m = re.exec(text))) {
      const lit = text.slice(last, m.index); spoken += lit; display += lit; last = re.lastIndex;
      if (m[1]) marks.push([m[1], spoken.length]); else { display += m[2]; spoken += m[3]; }
    }
    spoken += text.slice(last); display += text.slice(last);
    const norm = (s) => s.replace(/\s+/g, ' ').trim();
    // peso acumulado: los signos de puntuación «duran» como varias letras
    const acc = [0]; for (const ch of spoken) acc.push(acc[acc.length - 1] + (PAUSE[ch] || 1));
    const tot = acc[spoken.trimEnd().length - 1] || 1;
    const nw = (str) => (str.match(/[\p{L}\p{N}]+/gu) || []).length;
    // cada marca guarda su posición proporcional y el índice de la palabra que la sigue
    return { spoken: norm(spoken), display: norm(display), marks: marks.map(([n, i]) => [n, clamp(acc[i] / tot), nw(spoken.slice(0, i))]) };
  }

  class Film {
    constructor(dur, words) { this.D = dur || {}; this.WT = words || {}; this.t = 0; this.scenes = []; this.cues = []; this.chapters = []; this.cur = null; this.lead = 0.12; }
    scene(title, o = {}) {
      if (this.cur) { this.cur.end = this.t + 0.45; this.t += 0.4; }
      const S = new Scene(this, this.t); this.scenes.push(S); this.cur = S;
      if (title) { S.title = S.text(title, { x: 120, y: 165, size: 58, weight: 700, rise: false }); S.title.p.alpha = 1; }
      this.t += 0.35;
      return S;
    }
    chapter(title, color) { this.chapters.push({ t: this.t, title, color: color || C.dim }); }
    wait(s) { this.t += s; }
    at(dt, fn) { const t = this.t; this.t = t + dt; fn(); this.t = t; }
    // Narración: el texto lleva marcas {nombre} que disparan acts[nombre] cuando la voz llega a ese punto,
    // y [mostrado|pronunciado] cuando el subtítulo y la locución difieren.
    say(text, acts, o = {}) {
      const c = parseCue(text), t0 = this.t;
      const dur = this.D[c.spoken] ?? c.spoken.length * 0.066;
      this.cues.push({ spoken: c.spoken, display: c.display, t0, dur });
      if (typeof acts === 'function') acts();
      else if (acts) {
        if (acts.start) acts.start();
        const wt = this.WT[c.spoken]; // tiempos reales por palabra, si la voz ya está alineada
        for (const [n, f, wi] of c.marks) {
          const rel = wt ? (wi < wt.length ? wt[wi] : dur) : f * dur;
          this.t = Math.max(t0, t0 + rel - this.lead); if (acts[n]) acts[n]();
        }
      }
      this.t = t0 + dur + (o.gap ?? 0.4);
    }
    finish() { this.t += 1.2; if (this.cur) this.cur.end = this.t + 1; this.duration = this.t; return this; }
    chapterAt(t) { let c = -1; this.chapters.forEach((ch, i) => { if (t >= ch.t - 0.01) c = i; }); return c; }
    cueAt(t) { return this.cues.find((c) => t >= c.t0 - 0.05 && t <= c.t0 + c.dur + 0.25) || null; }

    background(ctx) {
      if (!this.bg) {
        this.bg = Film.makeCanvas(W, H); const b = this.bg.getContext('2d');
        const g = b.createLinearGradient(0, 0, W, H); g.addColorStop(0, C.bg1); g.addColorStop(1, C.bg0);
        b.fillStyle = g; b.fillRect(0, 0, W, H);
        const r = b.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.42, 1100);
        r.addColorStop(0, 'rgba(90,120,210,0.13)'); r.addColorStop(1, 'rgba(90,120,210,0)');
        b.fillStyle = r; b.fillRect(0, 0, W, H);
        b.fillStyle = 'rgba(160,180,230,0.075)';
        for (let y = 30; y < H; y += 60) for (let x = 30; x < W; x += 60) { b.beginPath(); b.arc(x, y, 1.6, 0, 7); b.fill(); }
      }
      ctx.drawImage(this.bg, 0, 0);
    }
    chrome(ctx, t) {
      const ci = this.chapterAt(t), n = this.chapters.length;
      ctx.save();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.font = '500 22px Sans, Stix, StixMath'; ctx.fillStyle = css(K.faint);
      ctx.fillText('LTP · Temas 1 y 2', W - 70, 56);
      // barra de capítulos
      const x0 = 70, x1 = W - 70, y = H - 34, gap = 8, T = this.duration;
      for (let i = 0; i < n; i++) {
        const a = this.chapters[i].t, b = i + 1 < n ? this.chapters[i + 1].t : T;
        const sx = x0 + ((x1 - x0) * a) / T + (i ? gap / 2 : 0), ex = x0 + ((x1 - x0) * b) / T - (i + 1 < n ? gap / 2 : 0);
        ctx.fillStyle = 'rgba(150,170,220,0.16)'; ctx.beginPath(); ctx.roundRect(sx, y, ex - sx, 5, 2.5); ctx.fill();
        const f = clamp((t - a) / (b - a));
        if (f > 0) { ctx.fillStyle = css(hex(this.chapters[i].color), i === ci ? 1 : 0.5); ctx.beginPath(); ctx.roundRect(sx, y, (ex - sx) * f, 5, 2.5); ctx.fill(); }
      }
      if (ci >= 0) {
        const ch = this.chapters[ci], a = ease.io(clamp((t - ch.t) / 0.6));
        ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.font = '600 22px Sans, Stix, StixMath'; ctx.fillStyle = css(hex(ch.color)); ctx.letterSpacing = '1.5px';
        ctx.fillText(`${String(ci + 1).padStart(2, '0')}   ${ch.title}`, 70, 56);
      }
      ctx.restore();
    }
    render(ctx, t) {
      this.background(ctx);
      for (const S of this.scenes) {
        const A = S.alpha(t); if (A < 0.004) continue;
        for (const o of S.objs) o.draw(ctx, t, A);
      }
      this.chrome(ctx, t);
    }
  }

  return { W, H, C, K, ease, init, Film, parseRich, measureRich, hex, css, clamp };
});
