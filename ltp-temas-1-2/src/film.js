// Guion y puesta en escena de LTP: Tema 1 (Introducción) y Tema 2 (Fundamentos).
// build(Engine, duraciones, palabras) devuelve la película ya temporizada con la locución.
// Todo lo que se ve de SIMP (trazas, derivaciones, precondiciones) lo calcula el intérprete de abajo;
// los must(...) paran la construcción si algo no coincide con lo que dice la locución.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.buildFilm = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return function build(E, DUR, WORDS) {
    const { C, W } = E;
    const film = new E.Film(DUR, WORDS);
    const CX = W / 2, ORA = '#ff9f6b', TEA = '#5fd4c8', INK2 = '#0c1224';
    const must = (cond, msg) => { if (!cond) throw new Error('Comprobación fallida: ' + msg); };

    // ======================================================================
    // SIMP: expresiones, instrucciones, paso pequeño, paso grande y pmd
    // ======================================================================
    const CMP = { '=': '=', '<=': '≤', '≤': '≤', '>=': '≥', '≥': '≥', '<': '<', '>': '>' };
    function parseE(src) {
      if (typeof src !== 'string') return src;
      const ts = src.match(/\d+|[A-Za-z_]\w*|<=|>=|[-+*=<>()≤≥¬∧∨]/g); let p = 0;
      const is = (...o) => o.includes(ts[p]);
      const or = () => { let a = and(); while (is('or', '∨')) { p++; a = { k: 'or', a, b: and() }; } return a; };
      const and = () => { let a = not(); while (is('and', '∧')) { p++; a = { k: 'and', a, b: not() }; } return a; };
      const not = () => (is('not', '¬') ? (p++, { k: 'not', a: not() }) : cmp());
      const cmp = () => { const a = add(); if (CMP[ts[p]]) { const op = CMP[ts[p++]]; return { k: 'cmp', op, a, b: add() }; } return a; };
      const add = () => { let a = mul(); while (is('+', '-')) { const op = ts[p++]; a = { k: 'ar', op, a, b: mul() }; } return a; };
      const mul = () => { let a = atom(); while (is('*')) { p++; a = { k: 'ar', op: '*', a, b: atom() }; } return a; };
      const atom = () => {
        const t = ts[p++];
        if (t === '(') { const e = or(); must(ts[p++] === ')', 'paréntesis en ' + src); return e; }
        if (/^\d+$/.test(t)) return { k: 'n', n: +t };
        if (t === 'true' || t === 'false') return { k: 't', v: t === 'true' };
        must(/^[A-Za-z_]/.test(t || ''), 'átomo en ' + src); return { k: 'v', x: t };
      };
      const e = or(); must(p === ts.length, 'sobra texto en ' + src); return e;
    }
    function showE(e, need = 0) {
      let s, p;
      switch (e.k) {
        case 'n': return String(e.n);
        case 'v': return e.x;
        case 't': return String(e.v);
        case 'ar': p = e.op === '*' ? 6 : 5; s = `${showE(e.a, p)} ${e.op} ${showE(e.b, p + 1)}`; break;
        case 'cmp': p = 4; s = `${showE(e.a, 5)} ${e.op} ${showE(e.b, 5)}`; break;
        case 'not': p = 3; s = `¬${showE(e.a, 7)}`; break;
        case 'and': p = 2; s = `${showE(e.a, 2)} ∧ ${showE(e.b, 2)}`; break;
        default: p = 1; s = `${showE(e.a, 3)} ∨ ${showE(e.b, 3)}`;
      }
      return p < need ? `(${s})` : s;
    }
    function evE(e, s) {
      switch (e.k) {
        case 'n': return e.n;
        case 't': return e.v;
        case 'v': must(e.x in s, `la variable ${e.x} no tiene valor`); return s[e.x];
        case 'ar': { const a = evE(e.a, s), b = evE(e.b, s); return e.op === '+' ? a + b : e.op === '-' ? a - b : a * b; }
        case 'cmp': { const a = evE(e.a, s), b = evE(e.b, s); return e.op === '=' ? a === b : e.op === '≤' ? a <= b : e.op === '≥' ? a >= b : e.op === '<' ? a < b : a > b; }
        case 'not': return !evE(e.a, s);
        case 'and': return evE(e.a, s) && evE(e.b, s);
        default: return evE(e.a, s) || evE(e.b, s);
      }
    }
    const subst = (e, m) => (e.k === 'v' ? (m[e.x] || e) : e.a ? { ...e, a: subst(e.a, m), b: e.b && subst(e.b, m) } : e);
    const vars = (e, out = new Set()) => { if (e.k === 'v') out.add(e.x); if (e.a) vars(e.a, out); if (e.b) vars(e.b, out); return out; };
    function forAll(fs, pred) { // fuerza bruta: todas las variables con valores de −6 a 9
      const vs = [...new Set(fs.flatMap((f) => [...vars(f)]))], s = {};
      const rec = (i) => { if (i === vs.length) return pred(s); for (let n = -6; n <= 9; n++) { s[vs[i]] = n; if (!rec(i + 1)) return false; } return true; };
      return rec(0);
    }
    const equiv = (f, g) => { f = parseE(f); g = parseE(g); return forAll([f, g], (s) => evE(f, s) === evE(g, s)); };
    const implies = (f, g) => { f = parseE(f); g = parseE(g); return forAll([f, g], (s) => !evE(f, s) || evE(g, s)); };

    const SKIP = { k: 'skip' };
    const asg = (x, a) => ({ k: 'asg', x, a: parseE(a) });
    const masg = (xs, as) => ({ k: 'masg', xs, as: as.map((a) => parseE(a)) });
    const seq = (...is) => is.reduceRight((b, a) => ({ k: 'seq', a, b }));
    const ifte = (c, i1, i2) => ({ k: 'if', c: parseE(c), i1, i2 });
    const whl = (c, i) => ({ k: 'while', c: parseE(c), i });
    const rep = (i, c) => ({ k: 'rep', i, c: parseE(c) });
    function showI(i, inner) {
      switch (i.k) {
        case 'skip': return 'skip';
        case 'asg': return `${i.x} := ${showE(i.a)}`;
        case 'masg': return `${i.xs.join(', ')} := ${i.as.map((a) => showE(a)).join(', ')}`;
        case 'seq': { const s = `${showI(i.a)}; ${showI(i.b)}`; return inner ? `(${s})` : s; }
        case 'if': return `if ${showE(i.c)} then ${showI(i.i1, true)} else ${showI(i.i2, true)}`;
        case 'while': return `while ${showE(i.c)} do ${showI(i.i, true)}`;
        default: return `repeat ${showI(i.i, true)} until ${showE(i.c)}`;
      }
    }
    const showS = (s) => `{${Object.keys(s).map((k) => `${k} ↦ ${s[k]}`).join(', ')}}`;
    const cfg = (i, s) => `⟨${typeof i === 'string' ? i : showI(i)}, ${showS(s)}⟩`;
    const evS = (e, s) => `${cfg(showE(e), s)} ⇒ ${evE(e, s)}`;
    const sameS = (a, b) => showS(a) === showS(b);

    // un paso de la semántica de paso pequeño (reglas de las transparencias)
    function step(i, s) {
      switch (i.k) {
        case 'seq': {
          if (i.a.k === 'skip') return { i: i.b, s, r: 'sec-skip', sub: [] };
          const t = step(i.a, s); return { ...t, i: { k: 'seq', a: t.i, b: i.b }, inSeq: true };
        }
        case 'asg': return { i: SKIP, s: { ...s, [i.x]: evE(i.a, s) }, r: 'asig', sub: [evS(i.a, s)] };
        case 'if': { const v = evE(i.c, s); return { i: v ? i.i1 : i.i2, s, r: v ? 'if-true' : 'if-false', sub: [evS(i.c, s)] }; }
        case 'while': { const v = evE(i.c, s); return { i: v ? { k: 'seq', a: i.i, b: i } : SKIP, s, r: v ? 'while-true' : 'while-false', sub: [evS(i.c, s)] }; }
        case 'rep': return { i: { k: 'seq', a: i.i, b: ifte(i.c, SKIP, i) }, s, r: 'repeat', sub: [] };
        default: throw new Error('sin regla para ' + i.k);
      }
    }
    function trace(i, s) {
      const out = [{ i, s }];
      while (out[out.length - 1].i.k !== 'skip') { must(out.length < 200, 'traza demasiado larga'); const c = out[out.length - 1]; out.push(step(c.i, c.s)); }
      return out;
    }
    // paso grande: estado final y árbol de derivación
    function big(i, s, fuel = { n: 300 }) {
      must(fuel.n-- > 0, 'el programa no termina');
      const node = { lhs: `${cfg(i, s)} ⇓`, kids: [] };
      const ex = (e, st) => node.kids.push({ lhs: `${cfg(showE(e), st)} ⇒`, res: String(evE(e, st)), kids: [] });
      const run = (j, st) => { const r = big(j, st, fuel); node.kids.push(r.node); return r.s; };
      let out;
      switch (i.k) {
        case 'skip': out = s; break;
        case 'asg': ex(i.a, s); out = { ...s, [i.x]: evE(i.a, s) }; break;
        case 'seq': out = run(i.b, run(i.a, s)); break;
        case 'if': ex(i.c, s); out = run(evE(i.c, s) ? i.i1 : i.i2, s); break;
        case 'while': ex(i.c, s); out = evE(i.c, s) ? run(i, run(i.i, s)) : s; break;
        default: { const s1 = run(i.i, s); ex(i.c, s1); out = evE(i.c, s1) ? s1 : run(i, s1); }
      }
      node.res = showS(out); return { s: out, node };
    }
    const flat = (n, d = 0, out = []) => { out.push({ ...n, depth: d }); n.kids.forEach((k) => flat(k, d + 1, out)); return out; };
    function pmd(i, Q) {
      Q = parseE(Q);
      switch (i.k) {
        case 'skip': return Q;
        case 'asg': return subst(Q, { [i.x]: i.a });
        case 'masg': return subst(Q, Object.fromEntries(i.xs.map((x, k) => [x, i.as[k]])));
        case 'seq': return pmd(i.a, pmd(i.b, Q));
        case 'if': return { k: 'or', a: { k: 'and', a: i.c, b: pmd(i.i1, Q) }, b: { k: 'and', a: { k: 'not', a: i.c }, b: pmd(i.i2, Q) } };
        default: throw new Error('pmd no definida para ' + i.k);
      }
    }

    // ======================================================================
    // Piezas reutilizables
    // ======================================================================
    const mono = (s) => '`' + s + '`';
    // fórmulas con metavariables en cursiva y palabras clave en monoespaciada
    const M = (s) => '$' + s.replace(/\b(skip|if|then|else|while|do|true|false|repeat|until)\b/g, (m) => '$`' + m + '`$') + '$';
    const showAll = (list, stagger = 0.1, dur = 0.5) => list.forEach((o, i) => o.show(dur, i * stagger));
    const hideAll = (list, dur = 0.4) => list.forEach((o) => o.hide(dur));
    const card = (S, x, y, w, h, col) => S.rect({ x, y, w, h, r: 24, fill: C.panel, fa: 0.82, stroke: col, sa: 0.55, lw: 2 });
    const tag = (S, str, x, y, col, o = {}) => S.text(str, { x, y, size: o.size || 26, weight: 700, color: col, track: 3, align: o.align, rise: false });
    const pill = (S, str, x, y, col, o = {}) => S.text(str, { x, y, size: o.size || 34, weight: o.weight || 600, align: o.align || 'left', color: col, pill: col });
    const panel = (S, x, y, w, h, col, title) => [card(S, x, y, w, h, col), tag(S, title, x + 40, y + 58, col)];

    function bullets(S, items, x, y, o = {}) {
      const size = o.size || 34, gap = o.gap || size * 1.9; let cy = y;
      return items.map((it) => {
        const n = it.split('\n').length;
        const d = S.text('•', { x, y: cy, size, color: o.dot || C.hot, rise: false });
        const t = S.text(it, { x: x + size * 0.85, y: cy, size, color: o.color || C.ink, lh: 1.32 });
        cy += gap + (n - 1) * size * 1.32;
        return [d, t];
      });
    }

    // bloque de código; "código ## comentario" pone el comentario en otro color
    function code(S, lines, x, y, o = {}) {
      const size = o.size || 30, lh = o.lh || Math.round(size * 1.5), pad = o.pad ?? 26;
      const bg = S.rect({ x: x - pad, y: y - lh / 2 - pad * 0.6, w: 10, h: lines.length * lh + pad * 1.2, r: 18, fill: INK2, fa: 0.85, stroke: o.stroke || C.line, sa: 0.8 });
      const hl = lines.map((_, i) => S.rect({ x: x - pad + 6, y: y + i * lh - lh / 2 + 2, w: 10, h: lh - 4, r: 8, fill: C.hot, fa: 0.16, stroke: C.hot, sa: 0.7, lw: 2 }));
      const tx = [], cm = [];
      lines.forEach((l, i) => {
        const [a, b] = l.split('##');
        const t = S.text(mono(a || ' '), { x, y: y + i * lh, size, rise: false }); tx.push(t);
        if (b !== undefined) {
          const s = b.trim(), col = s[0] === '✓' ? C.ok : s[0] === '✗' ? C.bad : s[0] === '→' ? C.hot : C.faint;
          cm[i] = S.text(s, { x: x + t.w, y: y + i * lh, size: size * 0.92, color: col, weight: col === C.faint ? 400 : 600, rise: false });
        }
      });
      const w = o.w || Math.max(...tx.map((t, i) => t.w + (cm[i] ? cm[i].w : 0))) + 2 * pad;
      bg.p.w = w; hl.forEach((h) => { h.p.w = w - 12; });
      return {
        bg, hl, tx, cm, w, h: bg.p.h, lh,
        show(delay = 0, st = 0.07) { bg.show(0.5, delay); tx.forEach((t, i) => t.show(0.4, delay + 0.15 + i * st)); if (!o.lazy) cm.forEach((c, i) => c && c.show(0.4, delay + 0.25 + i * st)); },
        note(i, delay = 0) { cm[i].show(0.4, delay); },
        on(i, delay = 0) { hl[i].to({ alpha: 1 }, 0.25, { delay }); },
        off(i, delay = 0) { hl[i].to({ alpha: 0 }, 0.3, { delay }); },
        mark(i, hold = 1, delay = 0) { hl[i].to({ alpha: 1 }, 0.25, { delay }); hl[i].to({ alpha: 0 }, 0.3, { delay: delay + 0.25 + hold }); },
      };
    }

    // regla de inferencia: premisas sobre la raya, conclusión debajo (sin premisas: axioma)
    function rule(S, prem, concl, cx, y, o = {}) {
      const size = o.size || 34, R = [];
      const tc = S.text(concl, { x: cx, y: prem ? y + size * 0.85 : y, size, align: 'center', rise: false });
      let w = tc.w;
      if (prem) {
        const tp = S.text(prem, { x: cx, y: y - size * 0.8, size, align: 'center', rise: false });
        w = Math.max(tp.w, tc.w) + 50;
        R.push(tp, S.line({ x1: cx - w / 2, y1: y, x2: cx + w / 2, y2: y, color: C.dim, lw: 2.5 }));
      }
      R.push(tc);
      if (o.name) R.unshift(tag(S, o.name, cx, y - size * (prem ? 2.1 : 1.35), o.col || C.dim, { size: 22, align: 'center' }));
      if (o.side) R.push(S.text(o.side, { x: cx + w / 2 + 24, y, size: size * 0.8, color: C.dim, rise: false }));
      return R;
    }

    function box(S, str, cx, cy, w, h, col, o = {}) {
      const r = S.rect({ x: cx - w / 2, y: cy - h / 2, w, h, r: o.r ?? 16, fill: C.panel, fa: 0.92, stroke: col, sa: 0.85, lw: 2.5 });
      const size = o.size || 30, n = str.split('\n').length, lh = 1.25;
      const t = S.text(str, { x: cx, y: cy - ((n - 1) * size * lh) / 2, size, align: 'center', weight: o.weight || 600, color: o.color || C.ink, lh, rise: false });
      return { r, t, cx, cy, w, h, show(d = 0.5, delay = 0) { r.show(d, delay); t.show(d, delay + 0.05); } };
    }
    const arrow = (S, x1, y1, x2, y2, col = C.dim, o = {}) => S.line({ x1, y1, x2, y2, color: col, lw: o.lw || 3, arrow: o.arrow !== false, dash: o.dash });

    function table(S, o) {
      const xs = [o.x]; o.cols.forEach((w) => xs.push(xs[xs.length - 1] + w));
      const size = o.size || 34, cy = (r) => o.y + (r + 1) * o.rowH, nR = o.rows.length;
      const T = { hl: [], cells: [], head: [], xs, cy };
      o.rows.forEach((row, r) => { T.hl[r] = row.map((_, c) => S.rect({ x: xs[c] + 8, y: cy(r) - o.rowH / 2 + 8, w: o.cols[c] - 16, h: o.rowH - 16, r: 14, fill: C.hot, fa: 0.16, stroke: C.hot, sa: 0.85, lw: 2.5 })); });
      T.hline = S.line({ x1: xs[0], y1: o.y + o.rowH / 2, x2: xs[xs.length - 1], y2: o.y + o.rowH / 2, color: C.faint, lw: 2 });
      T.vline = S.line({ x1: xs[o.vline], y1: o.y - o.rowH / 2 + 12, x2: xs[o.vline], y2: cy(nR - 1) + o.rowH / 2 - 8, color: C.faint, lw: 2 });
      T.head = o.head.map((h, c) => S.text(h, { x: xs[c] + o.cols[c] / 2, y: o.y, size, align: 'center', weight: 600, color: (o.headColors && o.headColors[c]) || C.dim, rise: false }));
      o.rows.forEach((row, r) => { T.cells[r] = row.map((s, c) => S.text(s, { x: xs[c] + o.cols[c] / 2, y: cy(r), size: c < o.vline ? (o.labelSize || size) : size, align: 'center', color: c < o.vline ? (o.labelColor || C.ink) : C.ink })); });
      T.showHead = () => { T.head.forEach((h, i) => h.show(0.4, i * 0.06)); T.hline.show(0.6); T.vline.show(0.6, 0.1); };
      T.showRow = (r, delay = 0) => T.cells[r].forEach((c, i) => c.show(0.4, delay + i * 0.12));
      T.mark = (r, c, hold = 1.0, delay = 0) => { T.hl[r][c].to({ alpha: 1 }, 0.25, { delay }); T.hl[r][c].to({ alpha: 0 }, 0.4, { delay: delay + 0.25 + hold }); };
      return T;
    }

    // celda de memoria con un valor que puede cambiar
    function cell(S, cx, cy, label, val, col, o = {}) {
      const w = o.w || 150, h = o.h || 90;
      const r = S.rect({ x: cx - w / 2, y: cy - h / 2, w, h, r: 14, fill: C.panel, fa: 0.95, stroke: col, sa: 0.9, lw: 3 });
      const lab = label ? S.text(mono(label), { x: cx - w / 2 - 22, y: cy, size: o.lsize || 34, align: 'right', color: col, rise: false }) : null;
      let cur = S.text(mono(val), { x: cx, y: cy, size: o.size || 40, align: 'center', rise: false });
      return {
        r, lab, cx, cy,
        show(delay = 0) { r.show(0.4, delay); if (lab) lab.show(0.4, delay); cur.show(0.4, delay + 0.1); },
        set(v, delay = 0) { const n = S.text(mono(v), { x: cx, y: cy, size: o.size || 40, align: 'center', color: C.hot, rise: false }); cur.hide(0.2, delay); n.show(0.35, delay + 0.15); cur = n; r.to({ stroke: C.hot }, 0.2, { delay }); r.to({ stroke: col }, 0.5, { delay: delay + 0.9 }); },
        flash(delay = 0, c2 = C.hot) { r.to({ stroke: c2, fill: c2, fa: 0.3 }, 0.2, { delay }); r.to({ stroke: col, fill: C.panel, fa: 0.95 }, 0.5, { delay: delay + 0.9 }); },
      };
    }

    // líneas de una derivación sangrada: cada una es «lado izquierdo» + resultado
    function deriv(S, rows, x, y, o = {}) {
      const size = o.size || 30, gap = o.gap || 76, ind = o.ind || 64;
      return rows.map((r, i) => {
        const l = S.text(mono(r.lhs), { x: x + r.depth * ind, y: y + i * gap, size, rise: false });
        const res = S.text(mono(' ' + r.res), { x: x + r.depth * ind + l.w, y: y + i * gap, size, color: C.hot, rise: false });
        return { l, res, show(delay = 0) { l.show(0.4, delay); res.show(0.4, delay + 0.25); } };
      });
    }

    // ======================================================================
    // 0 · Portada y mapa
    // ======================================================================
    const P0 = seq(asg('x', '4'), whl('x > 3', asg('x', 'x - 1'))); // el programa estrella del tema 2
    film.chapter('Introducción', C.dim);
    {
      const S = film.scene();
      const kick = S.text('LENGUAJES, TECNOLOGÍAS Y PARADIGMAS DE PROGRAMACIÓN', { x: CX, y: 290, size: 28, weight: 600, align: 'center', color: C.afd, track: 5 });
      const title = S.text('Temas 1 y 2', { x: CX, y: 425, size: 140, weight: 700, align: 'center' });
      const sub = S.text('Conceptos, paradigmas y semántica de los lenguajes', { x: CX, y: 560, size: 40, align: 'center', color: C.dim });
      const pills = [['Conceptos esenciales', C.afd, 430], ['Paradigmas', C.afn, 960], ['Sintaxis y semántica', C.ok, 1470]].map(([s, c, x]) => pill(S, s, x, 740, c, { size: 38, align: 'center' }));
      const deco = S.text(mono(`${cfg(P0, {})}  ⇓  ${showS(big(P0, {}).s)}`), { x: CX, y: 900, size: 34, align: 'center', color: C.dim });
      kick.show(0.7); title.show(0.9, 0.25); sub.show(0.8, 0.7);
      film.say('Lenguajes, tecnologías y paradigmas de programación. Temas uno y dos.', null, { gap: 0.5 });
      film.say('En este vídeo repasamos todo lo que entra en el examen: {a}los conceptos que comparten todos los lenguajes, {b}los paradigmas de programación, {c}y cómo se define, con precisión matemática, lo que significa un programa.', {
        a: () => pills[0].show(0.6), b: () => pills[1].show(0.6), c: () => { pills[2].show(0.6); deco.show(0.8, 0.8); },
      }, { gap: 0.7 });
    }
    {
      const S = film.scene('El mapa de los dos temas');
      const mk = (x, col, title, items) => {
        const p = panel(S, x, 250, 790, 700, col, title);
        const b = bullets(S, items, x + 50, 250 + 150, { size: 34, gap: 78, dot: col });
        return { p, b };
      };
      const t1 = mk(150, C.afd, 'TEMA 1 · INTRODUCCIÓN', ['Tipos y sistemas de tipos', 'Polimorfismo', 'Reflexión', 'Paso de parámetros y ámbito', 'Gestión de memoria', 'Paradigmas de programación']);
      const t2 = mk(980, C.ok, 'TEMA 2 · FUNDAMENTOS', ['Sintaxis: gramáticas BNF', 'Fases de la compilación', 'Semántica operacional:\npaso pequeño y paso grande', 'Semántica axiomática:\nprecondición más débil', 'Equivalencia e implementación']);
      film.say('Este es el mapa. {a}El tema uno presenta los conceptos esenciales: tipos, polimorfismo, reflexión, paso de parámetros, ámbito y memoria; {b}y después, los paradigmas de programación.', {
        a: () => { showAll(t1.p); t1.b.slice(0, 5).forEach((g, i) => g.forEach((o) => o.show(0.4, 0.5 + i * 0.75))); },
        b: () => showAll(t1.b[5]),
      });
      film.say('El tema dos es más formal: {a}la sintaxis, las fases de la compilación, {b}y las semánticas operacional y axiomática, que son las que más se preguntan con ejercicios.', {
        start: () => showAll(t2.p),
        a: () => { showAll(t2.b[0]); t2.b[1].forEach((o) => o.show(0.4, 1.0)); },
        b: () => { showAll(t2.b[2]); t2.b[3].forEach((o) => o.show(0.4, 1.0)); t2.b[4].forEach((o) => o.show(0.4, 3.2)); },
      }, { gap: 0.8 });
    }

    // ======================================================================
    // 1 · Tipos
    // ======================================================================
    film.chapter('Tipos', C.afd);
    {
      const S = film.scene('Tipos y sistemas de tipos');
      const def = S.text('Un *tipo* representa el conjunto de valores que puede adoptar una variable o una expresión.', { x: 120, y: 275, size: 36, color: C.ink });
      const sets = [['Bool', '{ True, False }'], ['Int', '{ …, -1, 0, 1, 2, … }'], ['Char', '{ a, b, c, … }']].map(([n, v], i) => {
        const x = 150 + i * 560;
        return [card(S, x, 350, 500, 210, C.afd), S.text(mono(n), { x: x + 250, y: 415, size: 50, weight: 600, align: 'center', color: C.afd }), S.text(mono(v), { x: x + 250, y: 500, size: 32, align: 'center' })];
      });
      const use = tag(S, '¿PARA QUÉ SIRVEN?', 150, 660, C.hot);
      const b = bullets(S, ['*Detectar errores* de programación', '*Estructurar* la información', 'Saber qué *operaciones* admite cada estructura de datos'], 150, 740, { size: 38, gap: 84 });
      film.say('Un tipo representa el conjunto de valores que puede adoptar una variable o una expresión. {a}Por ejemplo, el tipo booleano contiene solo dos valores: cierto y falso.', {
        start: () => def.show(0.6),
        a: () => { showAll(sets[0]); sets[1].forEach((o) => o.show(0.5, 1.6)); sets[2].forEach((o) => o.show(0.5, 2.0)); },
      });
      film.say('Los tipos sirven para tres cosas: {a}detectar errores de programación, {b}estructurar la información, {c}y saber qué operaciones admite cada estructura de datos.', {
        start: () => use.show(), a: () => showAll(b[0]), b: () => showAll(b[1]), c: () => showAll(b[2]),
      }, { gap: 0.8 });
    }
    {
      const S = film.scene('Lenguajes tipificados');
      const data = [
        ['NO TIPIFICADO · PROLOG', C.dim, ['objeto(llave).', 'cosa(X) <- objeto(X).'], 'La variable `X` no tiene\nningún tipo asociado'],
        ['EXPLÍCITA · JAVA', C.afd, ['int x;', 'x = 42;'], 'El tipo se *declara*:\nforma parte de la sintaxis'],
        ['IMPLÍCITA · HASKELL', C.afn, ['fac 0 = 1', 'fac x = x * fac (x-1)'], 'El tipo no se escribe:\nel sistema lo *infiere*'],
      ].map(([t, col, src, cap], i) => {
        const x = 130 + i * 565;
        const p = panel(S, x, 250, 530, 450, col, t);
        const c = code(S, src, x + 60, 250 + 170, { size: 27, w: 440 });
        const n = S.text(cap, { x: x + 40, y: 250 + 330, size: 30, color: C.dim, lh: 1.35 });
        return { show: (d = 0) => { p.forEach((o) => o.show(0.5, d)); c.show(d + 0.2); n.show(0.5, d + 0.6); } };
      });
      const st = pill(S, 'Tipado *estático*: el tipo del valor no cambia durante la ejecución', CX, 800, C.ok, { align: 'center', weight: 400 });
      const dy = pill(S, 'Tipado *dinámico*: el tipo del valor puede cambiar durante la ejecución', CX, 900, C.lam, { align: 'center', weight: 400 });
      film.say('En un lenguaje tipificado, las variables tienen un tipo asociado. Es el caso de C, Java o [Haskell|Jásquel]. {a}En uno no tipificado, como Prolog o Lisp, una variable puede tomar cualquier valor.', { a: () => data[0].show() });
      film.say('Dentro de los tipificados hay dos estilos. {a}Con tipificación explícita, los tipos forman parte de la sintaxis: en Java hay que declarar que la variable es un entero. {b}Con tipificación implícita no se escriben: en [Haskell|Jásquel], el sistema de tipos los infiere automáticamente.', {
        a: () => data[1].show(), b: () => data[2].show(),
      });
      film.say('Y una distinción independiente de la anterior. {a}Con tipado estático, el tipo del valor de una variable no cambia durante la ejecución. {b}Con tipado dinámico, sí puede cambiar.', {
        a: () => st.show(0.6), b: () => dy.show(0.6),
      }, { gap: 0.8 });
    }
    {
      const S = film.scene('Expresiones de tipo');
      const g = S.text(mono('τ ::= Bool | Char | Int | … | τ → τ | τ × τ | [τ]'), { x: CX, y: 285, size: 46, align: 'center' });
      const leg = [['tipos básicos', 'Bool  Char  Int', 330], ['variables de tipo', 'a  b  c', 960], ['constructores de tipo', '→   ×   [ ]', 1590]].map(([n, v, x]) => [
        S.text(n, { x, y: 385, size: 28, align: 'center', color: C.dim }), S.text(mono(v), { x, y: 440, size: 36, align: 'center', color: C.hot })]);
      const e1 = [S.text(mono('fac :: Int → Int'), { x: 330, y: 570, size: 40 }), pill(S, 'monotipo', 1000, 570, C.afd, { size: 30 }), S.text('no hay variables de tipo', { x: 1230, y: 570, size: 28, color: C.dim })];
      const e2 = [S.text(mono('length :: [a] → Int'), { x: 330, y: 670, size: 40 }), pill(S, 'politipo', 1000, 670, C.afn, { size: 30 }), S.text('aparece la variable de tipo `a`', { x: 1230, y: 670, size: 28, color: C.dim })];
      const inst = S.text('representa infinitos monotipos:   `[Int] → Int`    `[Char] → Int`    `[[Bool]] → Int`    …', { x: 330, y: 765, size: 30, color: C.afn });
      const trap = [card(S, 150, 850, 1620, 130, C.bad), S.text(mono('τ ::= Int | Char | Bool | τ -> τ | [τ]'), { x: 190, y: 915, size: 32 }),
        S.text('`[a]`  ✗  no está permitida: aquí no hay variables de tipo', { x: 930, y: 915, size: 28, color: C.bad })];
      film.say('Para describir los tipos se usa un lenguaje de expresiones de tipo. {a}Hay tipos básicos, como booleano, carácter o entero; {b}variables de tipo, que se escriben con letras minúsculas; {c}y constructores de tipo: la flecha para las funciones, el producto para los pares, y los corchetes para las listas.', {
        start: () => g.show(0.7), a: () => showAll(leg[0]), b: () => showAll(leg[1]), c: () => showAll(leg[2]),
      });
      film.say('Si en la expresión no aparece ninguna variable de tipo, es un tipo monomórfico, o monotipo. {a}El factorial, que va de entero en entero, es un ejemplo. {b}Si aparece alguna variable de tipo, es un tipo polimórfico, o politipo: como la función que calcula la longitud de una lista, con elementos de cualquier tipo. {c}Un politipo representa un conjunto infinito de monotipos.', {
        a: () => showAll(e1, 0.3), b: () => showAll(e2, 0.3), c: () => inst.show(0.6),
      });
      film.say('Cuidado con una pregunta típica de test: {a}si la gramática de tipos que te dan no incluye variables de tipo, una expresión como lista de a no está permitida.', { a: () => showAll(trap, 0.2) }, { gap: 0.9 });
    }

    // ======================================================================
    // 2 · Polimorfismo
    // ======================================================================
    film.chapter('Polimorfismo', C.afn);
    {
      const S = film.scene('Polimorfismo');
      const def = S.text('Manejar valores de distintos tipos usando una *interfaz uniforme*', { x: 120, y: 250, size: 34, color: C.dim });
      const L = [[960, 385, 520, 515], [960, 385, 1400, 515], [520, 585, 300, 705], [520, 585, 740, 705], [1400, 585, 1180, 705], [1400, 585, 1620, 705]]
        .map(([x1, y1, x2, y2]) => arrow(S, x1, y1, x2, y2, C.faint, { arrow: false }));
      const root = box(S, 'Polimorfismo', 960, 350, 380, 80, C.ink, { size: 36 });
      const ah = box(S, 'Ad hoc\n(aparente)', 520, 550, 340, 110, C.lam, { size: 32 });
      const un = box(S, 'Universal\n(verdadero)', 1400, 550, 340, 110, C.afd, { size: 32 });
      const k = [['Sobrecarga', 300, C.lam], ['Coerción', 740, C.lam], ['Paramétrico\n(genericidad)', 1180, C.afd], ['Inclusión\n(herencia)', 1620, C.afd]].map(([s, x, c]) => box(S, s, x, 750, 330, 110, c, { size: 30 }));
      const n1 = S.text('número *finito* de tipos\n*no relacionados*', { x: 520, y: 880, size: 30, align: 'center', color: C.lam, lh: 1.35 });
      const n2 = S.text('número potencialmente *infinito* de tipos\ncon una *estructura común*', { x: 1400, y: 880, size: 30, align: 'center', color: C.afd, lh: 1.35 });
      film.say('El polimorfismo permite manejar valores de distintos tipos usando una interfaz uniforme. {a}Hay dos grandes familias, y cada una tiene dos variantes. Esta clasificación hay que saberla de memoria.', {
        start: () => { def.show(); root.show(0.5, 0.4); },
        a: () => { L[0].show(0.5); L[1].show(0.5); ah.show(0.5, 0.3); un.show(0.5, 0.5); },
      });
      film.say('{a}El polimorfismo ad hoc, o aparente, trabaja sobre un número finito de tipos que no están relacionados. {b}Tiene dos variantes: la sobrecarga y la coerción.', {
        a: () => n1.show(0.6), b: () => { L[2].show(0.4); k[0].show(0.5, 0.2); L[3].show(0.4, 1.0); k[1].show(0.5, 1.2); },
      });
      film.say('{a}El polimorfismo universal, o verdadero, trabaja sobre un número potencialmente infinito de tipos que comparten cierta estructura. {b}Tiene también dos variantes: el paramétrico, llamado genericidad, y el de inclusión, que es la herencia.', {
        a: () => n2.show(0.6), b: () => { L[4].show(0.4, 1.3); k[2].show(0.5, 1.5); L[5].show(0.4, 3.4); k[3].show(0.5, 3.6); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Ad hoc: sobrecarga y coerción');
      const pa = panel(S, 120, 250, 820, 720, C.lam, 'SOBRECARGA');
      const da = S.text('Distintas funciones con el *mismo nombre*', { x: 160, y: 380, size: 34 });
      const c1 = code(S, ['(+) :: Int   -> Int   -> Int', '(+) :: Float -> Float -> Float'], 190, 490, { size: 28, w: 700 });
      const c2 = code(S, ['int    add(int x, int y)', 'String add(String s, String t)'], 190, 680, { size: 28, w: 700 });
      const na = S.text('El compilador elige según los tipos de los argumentos.\nNo tienen por qué coincidir ni el número ni el tipo\nde los parámetros.', { x: 160, y: 820, size: 27, color: C.dim, lh: 1.4 });
      const pb = panel(S, 980, 250, 820, 720, C.lam, 'COERCIÓN');
      const db = S.text('*Conversión* de un valor de un tipo a otro', { x: 1020, y: 380, size: 34 });
      const c3 = code(S, ['int   n1 = 100;', 'long  n2 = n1;          ## implícita', 'short n3 = (short) n1;  ## explícita'], 1050, 500, { size: 28, w: 700, lazy: true });
      const nb = S.text('Hay una sola función:\nes el *valor* el que cambia de tipo.', { x: 1020, y: 740, size: 30, color: C.dim, lh: 1.4 });
      film.say('Sobrecarga: {a}existen varias funciones distintas con el mismo nombre, y el compilador elige una según los tipos de los argumentos. {b}El ejemplo clásico es el operador de suma: no es la misma operación sumar enteros que sumar reales. {c}En Java, se sobrecarga un método cambiando el tipo de sus parámetros.', {
        start: () => showAll(pa), a: () => da.show(), b: () => c1.show(), c: () => { c2.show(); na.show(0.5, 0.8); },
      });
      film.say('Coerción: {a}es la conversión de un valor de un tipo a otro. {b}Puede ser implícita, como al guardar un entero en una variable de tipo largo; {c}o explícita, cuando el programador la fuerza.', {
        start: () => showAll(pb), a: () => { db.show(); c3.show(0.5); },
        b: () => { c3.mark(1, 2.2); c3.note(1, 0.2); }, c: () => { c3.mark(2, 1.6); c3.note(2, 0.2); nb.show(0.5, 1.2); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Universal: genericidad e inclusión');
      const pa = panel(S, 120, 250, 820, 720, C.afd, 'GENERICIDAD (PARAMÉTRICO)');
      const da = S.text('Una definición válida para *infinitos tipos*', { x: 160, y: 380, size: 34 });
      const c1 = code(S, ['length :: [a] -> Int', 'length []     = 0', 'length (x:xs) = 1 + length xs'], 190, 490, { size: 28, w: 700 });
      const c2 = code(S, ['<T> int lengthA(T[] v) { … }', 'class Entry<K,V> { … }'], 190, 770, { size: 28, w: 700 });
      const la = [tag(S, 'HASKELL', 770, 440, C.faint, { size: 20 }), tag(S, 'JAVA', 810, 720, C.faint, { size: 20 })];
      const pb = panel(S, 980, 250, 820, 720, C.afd, 'INCLUSIÓN (HERENCIA)');
      const db = S.text('Tipos relacionados por una *jerarquía*', { x: 1020, y: 380, size: 34 });
      const ar = [arrow(S, 1250, 640, 1350, 545, C.afd), arrow(S, 1530, 640, 1430, 545, C.afd)];
      const sh = box(S, '`Shape`', 1390, 500, 220, 80, C.afd), ci = box(S, '`Circle`', 1230, 680, 220, 80, C.afd), sq = box(S, '`Square`', 1550, 680, 220, 80, C.afd);
      const c3 = code(S, ['Shape s = new Circle();   ## ✓'], 1080, 840, { size: 28, w: 640 });
      film.say('Genericidad: {a}la definición tiene una estructura común a infinitos tipos, y se expresa con variables de tipo. {b}En [Haskell|Jásquel], esta función calcula la longitud de una lista, sean cuales sean sus elementos. {c}En Java se consigue con métodos y clases genéricas, que llevan parámetros de tipo entre ángulos.', {
        start: () => showAll(pa), a: () => da.show(), b: () => { c1.show(); la[0].show(0.4, 0.4); }, c: () => { c2.show(); la[1].show(0.4, 0.4); },
      });
      film.say('Inclusión: {a}la definición trabaja sobre tipos relacionados por una jerarquía. {b}Es la herencia de la orientación a objetos: un círculo es también una figura, {c}así que puede usarse allí donde se espera una figura.', {
        start: () => showAll(pb), a: () => db.show(),
        b: () => { sh.show(); ci.show(0.5, 0.3); sq.show(0.5, 0.5); ar[0].show(0.5, 0.6); ar[1].show(0.5, 0.8); },
        c: () => c3.show(),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Ejercicio tipo: ¿qué polimorfismo es?');
      const rows = [
        [['"Hello " + "world"', '1 + 2'], 'Sobrecarga', C.lam, 'el mismo operador `+` con dos significados'],
        [['void add(int x, int y)', 'void add(float x, float y)'], 'Sobrecarga', C.lam, 'varias definiciones con el mismo nombre'],
        [['void subtract(float x, float y)', 'subtract(2, 1)'], 'Coerción', C.lam, 'una sola definición: los enteros se convierten'],
        [['<E> void printArray(E[] a)'], 'Genericidad', C.afd, 'hay una variable de tipo: `E`'],
        [['void carBrand(Car c)', 'carBrand(new Polo())'], 'Inclusión', C.afd, 'interviene una subclase: `Polo extends Car`'],
      ].map(([src, ans, col, hint], i) => {
        const y = 300 + i * 136;
        return {
          num: S.text(String(i + 1), { x: 150, y: y + (src.length > 1 ? 20 : 0), size: 30, weight: 700, align: 'center', color: C.hot, pill: C.hot }),
          c: src.map((l, j) => S.text(mono(l), { x: 220, y: y + j * 42, size: 28 })),
          ans: pill(S, ans, 900, y + (src.length > 1 ? 20 : 0), col, { size: 30 }),
          hint: S.text(hint, { x: 1170, y: y + (src.length > 1 ? 20 : 0), size: 27, color: C.dim }),
        };
      });
      const q = (i) => { rows[i].num.show(0.4); showAll(rows[i].c, 0.15, 0.4); };
      film.say('Este es el ejercicio tipo del tema: te dan fragmentos de Java, y hay que decir qué polimorfismo aparece en cada uno.', { start: () => rows.forEach((_, i) => film.at(0.5 + i * 0.45, () => q(i))) });
      film.say('{a}El operador más, usado para concatenar cadenas y para sumar enteros: sobrecarga. {b}Dos métodos con el mismo nombre y distintos tipos de parámetros: también sobrecarga. {c}Un método que espera números reales, y lo llamamos con enteros: coerción. {d}Un método con un parámetro de tipo entre ángulos: genericidad. {e}Y un método que espera un coche, y recibe un objeto de una subclase: inclusión.', Object.fromEntries('abcde'.split('').map((k, i) => [k, () => { rows[i].ans.show(0.5, 1.2); rows[i].num.flash(1.0); }])));
      film.say('El truco está en mirar cuántas definiciones hay. {a}Varias con el mismo nombre: sobrecarga. {b}Una sola, y el valor se convierte: coerción. {c}Una sola, con una variable de tipo: genericidad. {d}Y si interviene una subclase: inclusión.', {
        a: () => { rows[0].hint.show(); rows[1].hint.show(0.5, 0.2); }, b: () => rows[2].hint.show(), c: () => rows[3].hint.show(), d: () => rows[4].hint.show(),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Herencia en Java: lo que se pregunta');
      const c = code(S, ['ClassA obj1 = new ClassA();', 'ClassA obj2 = new ClassA();', 'ClassB obj3 = new ClassB();', 'obj1 = obj2;   ## ✓', 'obj1 = obj3;   ## ✓  superclase ← subclase', 'obj3 = obj2;   ## ✗', 'obj3 = obj1;   ## ✗  subclase ← superclase'], 170, 300, { size: 29, w: 900, lazy: true });
      const A = box(S, '`ClassA`', 1480, 320, 260, 84, C.afd), B = box(S, '`ClassB`', 1480, 540, 260, 84, C.afd);
      const ar = arrow(S, 1480, 496, 1480, 366, C.afd), ex = S.text('`extends`', { x: 1500, y: 430, size: 26, color: C.dim });
      const b = bullets(S, ['La subclase *hereda* atributos y métodos; puede añadir otros y *redefinir* los heredados',
        'Herencia *simple*: una sola superclase. La raíz de toda jerarquía es `Object`',
        'Una clase declarada `final` no admite subclases'], 150, 760, { size: 31, gap: 74 });
      film.say('De la herencia en Java se preguntan varias reglas. {a}Una subclase hereda los atributos y los métodos de su superclase; puede añadir otros nuevos, y redefinir los heredados. {b}Java solo tiene herencia simple, y la raíz de toda jerarquía es la clase [Object|óbyect]. {c}Y una clase declarada como final no admite subclases.', {
        start: () => { A.show(); B.show(0.5, 0.2); ar.show(0.5, 0.4); ex.show(0.4, 0.6); },
        a: () => showAll(b[0]), b: () => showAll(b[1]), c: () => showAll(b[2]),
      });
      film.say('La regla clave es la de las asignaciones. {a}A una variable de la superclase se le puede asignar un objeto de una subclase, {b}pero no al contrario. {c}Por eso, las dos últimas son errores de compilación: el compilador solo mira el tipo declarado de la variable, no el objeto que contenga en ese momento.', {
        start: () => c.show(),
        a: () => { c.note(3); c.mark(4, 2.2, 0.3); c.note(4, 0.5); },
        b: () => { c.on(6); c.note(6, 0.2); },
        c: () => { c.on(5); c.on(6); c.note(5, 0.2); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Clases abstractas e interfaces');
      const pa = panel(S, 120, 250, 820, 540, C.afn, 'CLASE ABSTRACTA');
      const ba = bullets(S, ['No puede tener *instancias*', 'Si tiene algún método abstracto,\nla clase *debe* ser abstracta', 'Puede tener también métodos\nya implementados',
        'Una subclase que no implemente todos\nlos métodos abstractos es abstracta'], 165, 375, { size: 29, gap: 62, dot: C.afn });
      const pb = panel(S, 980, 250, 820, 540, C.afd, 'INTERFAZ');
      const bb = bullets(S, ['Declara las operaciones que deben\ndefinir las clases que la *implementan*', 'Una clase puede implementar\n*varias* interfaces', 'Puede heredar de otras interfaces,\npero *no* de una clase',
        'Tampoco se puede instanciar'], 1025, 375, { size: 29, gap: 62, dot: C.afd });
      const trap = [card(S, 120, 830, 1680, 150, C.bad), S.text(mono('Node<Circle> nc = new Node<Circle>();'), { x: 160, y: 880, size: 28 }), S.text(mono('Node<Shape>  ns = nc;'), { x: 160, y: 930, size: 28 }),
        S.text('✗  no compila', { x: 560, y: 930, size: 28, weight: 600, color: C.bad }),
        S.text('Aunque `Circle` sea subclase de `Shape`,\n`Node<Circle>` *no* es subtipo de `Node<Shape>`', { x: 900, y: 885, size: 28, color: C.dim, lh: 1.45 })];
      film.say('Una clase abstracta {a}no puede tener instancias. {b}Si una clase tiene algún método abstracto, está obligada a ser abstracta; {c}pero no al revés: puede tener también métodos ya implementados. {d}Y una subclase que no implemente todos los métodos abstractos que hereda tiene que ser, a su vez, abstracta.', {
        start: () => showAll(pa), a: () => showAll(ba[0]), b: () => showAll(ba[1]), c: () => showAll(ba[2]), d: () => showAll(ba[3]),
      });
      film.say('Una interfaz {a}declara las operaciones que deben definir las clases que la implementan. {b}Una clase puede implementar varias interfaces, aunque solo herede de una clase. {c}Una interfaz puede heredar de otras interfaces, pero no de una clase. {d}Y tampoco se puede instanciar.', {
        start: () => showAll(pb), a: () => showAll(bb[0]), b: () => showAll(bb[1]), c: () => showAll(bb[2]), d: () => showAll(bb[3]),
      });
      film.say('Y una trampa que mezcla herencia y genericidad. {a}Aunque círculo sea subclase de figura, un nodo de círculos no es un subtipo de un nodo de figuras. {b}Esta asignación no compila.', {
        a: () => { trap[0].show(); trap[1].show(0.4, 0.2); trap[2].show(0.4, 0.4); trap[4].show(0.5, 0.8); }, b: () => trap[3].show(),
      }, { gap: 0.9 });
    }

    // ======================================================================
    // 3 · Reflexión, parámetros y ámbito
    // ======================================================================
    film.chapter('Reflexión, parámetros y ámbito', TEA);
    {
      const S = film.scene('Reflexión');
      const pr = box(S, 'Programa\nen ejecución', 330, 380, 340, 150, TEA, { size: 34 });
      const p1 = pill(S, 'ver su propia estructura', 600, 335, TEA, { size: 30 }), p2 = pill(S, 'manipularse a sí mismo', 600, 425, TEA, { size: 30 });
      const jl = S.text('Java: biblioteca `java.lang.reflect`', { x: 160, y: 580, size: 30, color: C.dim });
      const c = code(S, ['Class info = obj.getClass();', 'Field[] fs = info.getDeclaredFields();'], 190, 680, { size: 27, w: 780 });
      const wt = tag(S, 'CON CAUTELA', 1120, 300, C.hot);
      const wb = bullets(S, ['Costosa: afecta al *rendimiento*', 'Rompe la abstracción: accede a miembros\nprivados → riesgo para la *seguridad*'], 1120, 370, { size: 29, gap: 64 });
      const tt = tag(S, 'PARA EL TEST', 1120, 590, C.hot);
      const vf = [['✗', 'Todos los lenguajes permiten la reflexión'], ['✓', 'Permite observar y modificar el programa\nen tiempo de ejecución'], ['✗', 'Los lenguajes orientados a objetos\nno la soportan'], ['✗', 'Es una estrategia clave para el polimorfismo']];
      let y = 660; const vfT = vf.map(([m, s]) => { const r = [S.text(m, { x: 1130, y, size: 30, weight: 700, color: m === '✓' ? C.ok : C.bad }), S.text(s, { x: 1180, y, size: 28, lh: 1.35 })]; y += 62 + (s.includes('\n') ? 38 : 0); return r; });
      film.say('La reflexión es la infraestructura que permite a un programa, durante su ejecución, {a}ver su propia estructura, {b}y manipularse a sí mismo.', {
        start: () => pr.show(), a: () => p1.show(), b: () => p2.show(),
      });
      film.say('Se introdujo con el lenguaje Lisp. {a}En Java se usa a través de una biblioteca que permite, por ejemplo, obtener los atributos y los métodos de una clase sin conocer sus nombres al compilar.', {
        a: () => { jl.show(); c.show(0.4); },
      });
      film.say('Hay que usarla con cautela. {a}Suele ser costosa, así que puede afectar al rendimiento. {b}Y rompe la abstracción: con reflexión se puede acceder incluso a atributos y métodos privados, lo que compromete la seguridad.', {
        start: () => wt.show(), a: () => showAll(wb[0]), b: () => showAll(wb[1]),
      });
      film.say('Para el test, quédate con esto: {a}no todos los lenguajes la permiten; {b}sirve para observar y modificar el programa en tiempo de ejecución; {c}los lenguajes orientados a objetos, como Java, sí la soportan; {d}y no es una estrategia para el polimorfismo.', {
        start: () => tt.show(), a: () => showAll(vfT[0]), b: () => showAll(vfT[1]), c: () => showAll(vfT[2]), d: () => showAll(vfT[3]),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Paso de parámetros');
      const c = code(S, ['void inc(int v) {', '  v = v + v;', '}', 'int a = 10;', 'inc(a);'], 170, 310, { size: 31, w: 520 });
      const fr = S.text('parámetro *formal*: el de la declaración,  `v`', { x: 150, y: 590, size: 28, color: C.dim });
      const re = S.text('parámetro *real*: el de la llamada,  `a`', { x: 150, y: 640, size: 28, color: C.dim });
      const ps = [pill(S, 'por valor', 150 + 20, 760, C.afd, { size: 30 }), pill(S, 'por referencia', 360 + 20, 760, C.ok, { size: 30 }), pill(S, 'por necesidad', 170, 840, C.afn, { size: 30 })];
      // por valor
      const pv = panel(S, 780, 250, 490, 700, C.afd, 'POR VALOR');
      const va = cell(S, 970, 400, 'a', '10', C.afd), vv = cell(S, 970, 600, 'v', '10', C.afd);
      const cp = arrow(S, 970, 450, 970, 548, C.hot), cpt = S.text('se copia el valor', { x: 995, y: 500, size: 24, color: C.hot });
      const rv = pill(S, 'al volver:  `a = 10`', 1025, 850, C.afd, { size: 30, align: 'center' });
      const nv = S.text('la función trabaja sobre una copia', { x: 1025, y: 730, size: 26, align: 'center', color: C.dim });
      // por referencia
      const pf = panel(S, 1310, 250, 490, 700, C.ok, 'POR REFERENCIA');
      const ra = cell(S, 1500, 400, 'a', '10', C.ok);
      const rl = S.text(mono('v'), { x: 1500, y: 600, size: 34, align: 'center', color: C.ok });
      const rp = arrow(S, 1500, 570, 1500, 452, C.hot), rpt = S.text('misma posición\nde memoria', { x: 1525, y: 495, size: 24, color: C.hot, lh: 1.3 });
      const rr = pill(S, 'al volver:  `a = 20`', 1555, 850, C.ok, { size: 30, align: 'center' });
      const nr = S.text('`v` y `a` son el mismo objeto', { x: 1555, y: 730, size: 26, align: 'center', color: C.dim });
      film.say('Al llamar a una función, los parámetros reales de la llamada se asocian con los parámetros formales de la declaración. {a}Hay tres mecanismos principales: por valor, por referencia y por necesidad.', {
        start: () => { c.show(); fr.show(0.5, 1.2); re.show(0.5, 1.6); },
        a: () => ps.forEach((p, i) => p.show(0.5, 1.4 + i * 0.8)),
      });
      film.say('Paso por valor. {a}Se evalúa el argumento, y el valor se copia en el parámetro formal. {b}La función trabaja sobre una copia, en otra posición de memoria. {c}Aquí, el parámetro pasa a valer veinte, {d}pero la variable a sigue valiendo diez.', {
        start: () => { showAll(pv); va.show(0.3); c.mark(4, 2.5, 0.5); },
        a: () => { cp.show(0.5, 0.6); cpt.show(0.4, 0.8); vv.show(0.9); },
        b: () => nv.show(),
        c: () => { c.mark(1, 1.6); vv.set('20', 0.5); },
        d: () => { rv.show(0.6); va.flash(0.2, C.afd); },
      });
      film.say('Paso por referencia. {a}Se pasa la dirección de memoria, de modo que el parámetro formal y la variable son el mismo objeto. {b}Ahora, la asignación modifica directamente la variable a, que termina valiendo veinte.', {
        start: () => { showAll(pf); ra.show(0.3); },
        a: () => { rl.show(); rp.show(0.5, 0.2); rpt.show(0.4, 0.5); nr.show(0.5, 1.2); },
        b: () => { c.mark(1, 1.6); ra.set('20', 0.6); rr.show(0.6, 1.6); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Paso por necesidad, y un ejercicio');
      const pa = panel(S, 120, 250, 820, 700, C.afn, 'POR NECESIDAD');
      const da = S.text('Los argumentos no se evalúan\nhasta que se *usan* en el cuerpo', { x: 160, y: 365, size: 32, lh: 1.35 });
      const c1 = code(S, ['sel2nd x y = 2 * y', '', 'sel2nd (2*3) 5   ## → 10'], 190, 520, { size: 30, w: 700, lazy: true });
      const n1 = S.text('`(2*3)` no se llega a calcular nunca', { x: 160, y: 690, size: 30, color: C.afn });
      const n2 = S.text('Por valor y por referencia, en cambio, una expresión\nse evalúa siempre *antes* de la llamada.', { x: 160, y: 810, size: 28, color: C.dim, lh: 1.4 });
      const pb = panel(S, 980, 250, 820, 700, C.hot, 'EJERCICIO');
      const c2 = code(S, ['void foo(int a, int b) {', '  a = a + b;', '}', 'int x = 0, y = 10;', 'foo(x, y);'], 1050, 370, { size: 30, w: 700 });
      // simulación de las dos estrategias
      const byVal = (() => { const m = { x: 0, y: 10 }; let a = m.x; const b = m.y; a = a + b; return m; })();
      const byRef = (() => { const m = { x: 0, y: 10 }; m.x = m.x + m.y; return m; })();
      must(byVal.x === 0 && byRef.x === 10 && byRef.y === 10, 'foo por valor y por referencia');
      const r1 = [S.text('Por valor', { x: 1020, y: 700, size: 32, weight: 600, color: C.afd }), S.text(mono(`x = ${byVal.x},  y = ${byVal.y}`), { x: 1330, y: 700, size: 36 })];
      const r2 = [S.text('Por referencia', { x: 1020, y: 800, size: 32, weight: 600, color: C.ok }), S.text(mono(`x = ${byRef.x}, y = ${byRef.y}`), { x: 1330, y: 800, size: 36 })];
      film.say('El tercero es el paso por necesidad, propio de algunos lenguajes funcionales. {a}Las expresiones que se pasan como argumento no se evalúan hasta que se usan en el cuerpo de la función. {b}En esta llamada, el producto dos por tres no se llega a calcular nunca, porque la función no utiliza su primer argumento.', {
        start: () => showAll(pa), a: () => { da.show(); c1.show(0.8); }, b: () => { c1.mark(2, 2.5); n1.show(0.5, 0.8); c1.note(2, 3.4); },
      });
      film.say('Un matiz: {a}tanto por valor como por referencia, si el argumento es una expresión, se evalúa antes de hacer la llamada.', { a: () => n2.show() });
      film.say('Y el ejercicio típico: ¿cuánto valen [x|equis] e [y|i griega] al terminar? {a}Por valor, la función suma sobre sus copias, y fuera no cambia nada: cero y diez. {b}Por referencia, el parámetro a es la propia [x|equis], que pasa a valer diez.', {
        start: () => { showAll(pb); c2.show(0.3); },
        a: () => { c2.mark(1, 2.0); showAll(r1, 1.6); }, b: () => { c2.mark(1, 2.0); showAll(r2, 1.6); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Ámbito de las variables');
      const def = S.text('El *ámbito* (o alcance) de un nombre es la porción del código en la que ese nombre es visible.', { x: 120, y: 275, size: 36 });
      const pa = panel(S, 120, 370, 820, 360, C.ok, 'ALCANCE ESTÁTICO');
      const ba = bullets(S, ['El enlace se decide en tiempo\nde *compilación*', 'Se mira *dónde está escrito* el código'], 165, 500, { size: 32, gap: 76, dot: C.ok });
      const pb = panel(S, 980, 370, 820, 360, C.lam, 'ALCANCE DINÁMICO');
      const bb = bullets(S, ['El enlace se decide en tiempo\nde *ejecución*', 'Se mira *quién ha llamado a quién*'], 1025, 500, { size: 32, gap: 76, dot: C.lam });
      const mod = pill(S, 'Todos los lenguajes de programación modernos usan alcance estático', CX, 850, C.hot, { align: 'center' });
      film.say('El ámbito, o alcance, de un nombre es la porción del código en la que ese nombre es visible. {a}Con alcance estático, el enlace entre el nombre y su variable se decide en tiempo de compilación, mirando dónde está escrito el código. {b}Con alcance dinámico, se decide en tiempo de ejecución, según quién ha llamado a quién. {c}Todos los lenguajes modernos usan alcance estático.', {
        start: () => def.show(0.6),
        a: () => { showAll(pa); ba.forEach((g, i) => g.forEach((o) => o.show(0.5, 0.4 + i * 2.2))); },
        b: () => { showAll(pb); bb.forEach((g, i) => g.forEach((o) => o.show(0.5, 0.4 + i * 1.9))); },
        c: () => mod.show(0.6),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Ámbito: el ejemplo de Pascal');
      const src = ['program ambitos;', 'var a : TArray;               ## global', 'procedure uno;', '  procedure cambia(i, j : integer);', '  begin', '    aux := a[i]; a[i] := a[j]; a[j] := aux;', '  end;',
        '  procedure dos;', '  var a : TArray;             ## local de dos', '  begin', '    a[1] := 1; a[2] := 2; a[3] := 3;', '    cambia(1, 2);', '    writeln(a[1], a[2], a[3]);', '  end;', 'begin', '  a[1] := 0; a[2] := 0; a[3] := 0;', '  dos;', 'end;'];
      const c = code(S, src, 150, 275, { size: 24, lh: 38, w: 800 });
      const gl = tag(S, 'a  GLOBAL', 1060, 300, C.afd), lo = tag(S, 'a  LOCAL DE dos', 1060, 520, C.afn);
      const G = [0, 1, 2].map((i) => cell(S, 1130 + i * 170, 390, '', '?', C.afd, { w: 140 }));
      const L = [0, 1, 2].map((i) => cell(S, 1130 + i * 170, 610, '', '?', C.afn, { w: 140 }));
      // simulación con las dos reglas de alcance
      const run = (dynamic) => { const g = [0, 0, 0], l = [1, 2, 3], a = dynamic ? l : g; [a[0], a[1]] = [a[1], a[0]]; return { g, l }; };
      const st = run(false), dy = run(true);
      must(st.l.join(' ') === '1 2 3' && st.g.join(' ') === '0 0 0' && dy.l.join(' ') === '2 1 3', 'ámbito estático y dinámico');
      const rs = pill(S, `Alcance estático: imprime  \`${st.l.join(' ')}\``, 1060, 770, C.ok, { size: 32 });
      const rd = pill(S, `Alcance dinámico: imprimiría  \`${dy.l.join(' ')}\``, 1060, 880, C.lam, { size: 32 });
      film.say('Veámoslo con el ejemplo de las transparencias. {a}Hay una variable a global, {b}y otra variable a, local al procedimiento dos. {c}El procedimiento cambia intercambia dos posiciones de a. Pero… ¿de cuál de las dos?', {
        start: () => c.show(0, 0.04),
        a: () => { c.mark(1, 1.4); gl.show(); G.forEach((g, i) => g.show(0.2 + i * 0.1)); },
        b: () => { c.mark(8, 1.8); lo.show(); L.forEach((g, i) => g.show(0.2 + i * 0.1)); },
        c: () => { c.mark(5, 4.0); },
      });
      film.say('Con alcance estático se mira dónde está definido cambia: {a}dentro de uno, donde la única a visible es la global. {b}Así que uno pone la global a cero; {c}dos rellena su vector local con uno, dos y tres; {d}cambia intercambia dos ceros de la global; {e}y se imprime el vector local, intacto: uno, dos, tres.', {
        a: () => { c.on(3); c.mark(1, 2.5, 0.8); },
        b: () => { c.off(3); c.mark(15, 1.6); G.forEach((g, i) => g.set(String(st.g[i]), 0.3 + i * 0.15)); },
        c: () => { c.mark(10, 2.2); L.forEach((g, i) => g.set(String(i + 1), 0.3 + i * 0.3)); },
        d: () => { c.mark(11, 2.0); G[0].flash(0.4); G[1].flash(0.4); },
        e: () => { c.mark(12, 2.4); rs.show(0.6, 0.6); },
      });
      film.say('Con alcance dinámico, en cambio, {a}cambia usaría la a del procedimiento que lo ha llamado, que es dos, y se imprimiría dos, uno, tres.', {
        a: () => { L[0].flash(0.6, C.lam); L[1].flash(0.6, C.lam); rd.show(0.6, 2.2); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Visibilidad en Java');
      const Y = 'Sí', N = 'No';
      const T = table(S, { x: 270, y: 290, cols: [380, 250, 250, 250, 250], rowH: 92, vline: 1, size: 34,
        head: ['', 'Clase', 'Paquete', 'Subclase', 'Otros'],
        rows: [['`public`', Y, Y, Y, Y], ['`protected`', Y, Y, Y, N], ['(por defecto)', Y, Y, N, N], ['`private`', Y, N, N, N]] });
      T.cells.forEach((r) => r.forEach((t, c) => { if (c) t.p.color = E.hex(t.lines[0][0].s === Y ? C.ok : C.bad); }));
      const ex = [card(S, 150, 760, 1620, 220, C.bad),
        S.text(mono('package animals;   class Cat { int age; … }'), { x: 190, y: 815, size: 27 }),
        S.text(mono('package exam;      class Main extends Cat { … myself.age = 2; }'), { x: 190, y: 865, size: 27 }),
        S.text('✗  `age` no tiene calificador: no es visible desde una subclase de otro paquete', { x: 190, y: 930, size: 28, color: C.bad }),
        pill(S, 'error *semántico*, en compilación', 1490, 830, C.bad, { size: 26, align: 'center', weight: 400 })];
      film.say('En Java, el alcance de los atributos y los métodos se controla con calificadores. {a}Público: visible desde cualquier clase. {b}Protegido: visible en el mismo paquete, y en las subclases. {c}Sin calificador: visible solo dentro del mismo paquete. {d}Y privado: solo dentro de la propia clase.', {
        start: () => T.showHead(), a: () => T.showRow(0), b: () => T.showRow(1), c: () => T.showRow(2), d: () => T.showRow(3),
      });
      film.say('Una aplicación directa: {a}si una subclase de otro paquete intenta usar un atributo sin calificador, hay un error. {b}Y lo detecta el compilador, en el análisis semántico.', {
        a: () => { showAll(ex.slice(0, 3), 0.2); T.mark(2, 3, 2.5, 0.8); ex[3].show(0.5, 1.6); }, b: () => ex[4].show(0.6),
      }, { gap: 0.9 });
    }

    // ======================================================================
    // 4 · Memoria
    // ======================================================================
    film.chapter('Memoria', ORA);
    {
      const S = film.scene('Gestión de memoria');
      const mk = (x, col, title, when, items) => ({ p: panel(S, x, 250, 540, 480, col, title), w: S.text(when, { x: x + 40, y: 370, size: 30, color: col }), b: bullets(S, items, x + 40, 450, { size: 27, gap: 58, dot: col }) });
      const A = mk(120, C.afd, 'ESTÁTICA', 'en tiempo de *compilación*', ['Fija durante toda la ejecución', 'Variables globales, constantes,\ncódigo del programa', 'Eficiente, pero *sin recursión*\nni estructuras de tamaño variable']);
      const B = mk(690, ORA, 'DINÁMICA: PILA', 'en tiempo de *ejecución*', ['Registros de activación\nde las llamadas', 'Cada llamada apila su espacio', 'Se libera en *orden inverso*']);
      const H = mk(1260, C.afn, 'DINÁMICA: HEAP', 'en tiempo de *ejecución*', ['Bloques que se asignan y liberan\nen momentos *arbitrarios*', 'Estructuras cuyo tamaño cambia', 'Liberación explícita, o implícita:\n*recolector de basura*']);
      const stat = ['código', 'constantes', 'globales'].map((s, i) => box(S, s, 210 + i * 180, 870, 170, 70, C.afd, { size: 24, weight: 400 }));
      const fr = ['fact(3)', 'fact(2)', 'fact(1)'].map((s, i) => box(S, mono(s), 960, 950 - i * 72, 300, 62, ORA, { size: 26, weight: 400 }));
      const hp = [[1330, 800, 150, 60], [1510, 790, 110, 90], [1650, 810, 120, 50], [1340, 900, 110, 70], [1480, 910, 200, 56], [1710, 890, 70, 80]].map(([x, y, w, h]) => S.rect({ x, y, w, h, r: 10, fill: C.afn, fa: 0.25, stroke: C.afn, sa: 0.9, lw: 2 }));
      film.say('La gestión de memoria influye en el diseño del lenguaje. Hay tres formas de asignar el almacenamiento.', { start: () => { showAll(A.p); B.p.forEach((o) => o.show(0.5, 0.3)); H.p.forEach((o) => o.show(0.5, 0.6)); } });
      film.say('{a}Estática: se calcula en tiempo de compilación, y permanece fija durante toda la ejecución. {b}Se usa para las variables globales, las constantes y el propio código. {c}Es muy eficiente, pero es incompatible con la recursión, y con las estructuras de datos cuyo tamaño depende de la ejecución.', {
        a: () => { A.w.show(); showAll(A.b[0]); }, b: () => { showAll(A.b[1]); stat.forEach((b, i) => b.show(0.4, 0.4 + i * 0.3)); }, c: () => showAll(A.b[2]),
      });
      film.say('{a}Dinámica en pila: se usa para los registros de activación de las llamadas a funciones. {b}Cada llamada apila su espacio, {c}y, al terminar, se libera en orden inverso.', {
        a: () => { B.w.show(); showAll(B.b[0]); },
        b: () => { showAll(B.b[1]); fr.forEach((f, i) => f.show(0.35, 0.2 + i * 0.4)); },
        c: () => { showAll(B.b[2]); [2, 1].forEach((i, k) => { fr[i].r.hide(0.3, 0.5 + k * 0.5); fr[i].t.hide(0.3, 0.5 + k * 0.5); }); },
      });
      film.say('{a}Y dinámica en [heap|jip], o montículo: los bloques se reservan y se liberan en momentos arbitrarios. {b}Es necesaria para las estructuras cuyo tamaño cambia durante la ejecución, como las listas. {c}La liberación puede ser explícita, como en C o en Pascal; o implícita, mediante un recolector de basura, que detecta los elementos que ya no son alcanzables por ninguna variable.', {
        a: () => { H.w.show(); showAll(H.b[0]); hp.forEach((r, i) => r.show(0.4, 0.5 + i * 0.35)); },
        b: () => showAll(H.b[1]),
        c: () => { showAll(H.b[2]); [1, 4].forEach((i, k) => { hp[i].to({ stroke: C.bad, fill: C.bad }, 0.3, { delay: 5.2 + k * 0.4 }); hp[i].hide(0.5, 6.2 + k * 0.4); }); },
      }, { gap: 0.9 });
    }

    // ======================================================================
    // 5 · Paradigmas
    // ======================================================================
    film.chapter('Paradigmas', C.lam);
    {
      const S = film.scene('Paradigmas de programación');
      const def = S.text('Un *paradigma* es un modelo básico de diseño y desarrollo de programas:\nun estilo de plantear la solución a un problema.', { x: 120, y: 270, size: 36, lh: 1.4 });
      const ln = [arrow(S, 750, 575, 640, 685, C.faint, { arrow: false }), arrow(S, 750, 575, 860, 685, C.faint, { arrow: false })];
      const bx = [['Imperativo', 330, ORA], ['Declarativo', 750, C.ok], ['Orientado\na objetos', 1170, C.afd], ['Concurrente', 1590, C.afn]].map(([s, x, c]) => box(S, s, x, 520, 370, 110, c, { size: 34 }));
      const sub = [box(S, 'Funcional', 630, 720, 210, 70, C.ok, { size: 28 }), box(S, 'Lógico', 870, 720, 210, 70, C.ok, { size: 28 })];
      const more = S.text('Y además: el paradigma basado en interacción, y otros emergentes (biocomputación, computación cuántica).', { x: CX, y: 900, size: 28, align: 'center', color: C.dim });
      film.say('Un paradigma de programación es un modelo básico de diseño y desarrollo de programas: un estilo de plantear la solución a un problema. {a}Los principales son el imperativo; {b}el declarativo, que se divide en funcional y lógico; {c}el orientado a objetos; {d}y el concurrente.', {
        start: () => def.show(0.6), a: () => bx[0].show(),
        b: () => { bx[1].show(); ln[0].show(0.4, 1.3); sub[0].show(0.4, 1.5); ln[1].show(0.4, 2.1); sub[1].show(0.4, 2.3); },
        c: () => bx[2].show(), d: () => { bx[3].show(); more.show(0.6, 1.4); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Paradigma imperativo');
      const b = bullets(S, ['Describe *cómo* resolver el problema:\nun algoritmo', 'El *estado* de la máquina: los valores\nde las variables en memoria', '*Asignación destructiva* → efectos laterales', 'El orden de las instrucciones es crucial', 'Eficiente, pero difícil de verificar\ny de paralelizar'], 140, 290, { size: 32, gap: 70, dot: ORA });
      const c = code(S, ['var flag : boolean;   ## global', 'function f(x : integer) : integer;', 'begin', '  flag := not flag;', '  if flag then f := x', '          else f := x + 1;', 'end;', '', 'flag := false;', 'writeln(f(1));   ## → 1', 'writeln(f(1));   ## → 2'], 1010, 300, { size: 27, lh: 42, w: 760, lazy: true });
      // la misma función, ejecutada
      let flag = false; const f = (x) => { flag = !flag; return flag ? x : x + 1; }; const o1 = f(1), o2 = f(1);
      must(o1 === 1 && o2 === 2, 'efectos laterales: f(1) da 1 y luego 2');
      const vn = S.text('Ligado a la arquitectura de Von Neumann', { x: 1010, y: 800, size: 28, color: C.dim });
      const se = pill(S, 'misma llamada, resultados distintos', 1370, 880, C.bad, { size: 28, align: 'center' });
      film.say('El paradigma imperativo describe cómo resolver el problema: {a}un programa es una secuencia de instrucciones que van cambiando el estado de la máquina, {b}y el estado son los valores de las variables en memoria. Está muy ligado a la arquitectura de [Von Neumann|Fon Nóiman].', {
        start: () => showAll(b[0]), a: () => {}, b: () => { showAll(b[1]); vn.show(0.5, 3.5); },
      });
      film.say('Tiene un rasgo característico: la asignación destructiva, que provoca efectos laterales. {a}Esta función modifica una variable global, {b}así que dos llamadas idénticas devuelven resultados distintos: primero uno, y luego dos.', {
        start: () => { showAll(b[2]); c.show(0.6, 0.05); c.note(0, 1.2); },
        a: () => { c.mark(3, 2.0); c.mark(0, 2.0); },
        b: () => { c.mark(9, 1.2, 1.6); c.note(9, 2.2); c.mark(10, 1.2, 3.0); c.note(10, 3.4); se.show(0.5, 0.4); },
      });
      film.say('{a}El orden de las instrucciones es crucial. {b}Es un paradigma eficiente, pero sus programas son difíciles de verificar y de paralelizar.', { a: () => showAll(b[3]), b: () => showAll(b[4]) }, { gap: 0.9 });
    }
    {
      const S = film.scene('Paradigma declarativo');
      const def = S.text('Describe *qué* es la solución; el *cómo* lo decide el sistema.', { x: 120, y: 265, size: 36 });
      const kow = pill(S, 'PROGRAMA = LÓGICA + CONTROL', 1510, 265, C.hot, { size: 27, align: 'center' });
      const pa = panel(S, 120, 340, 820, 470, C.ok, 'FUNCIONAL');
      const ba = bullets(S, ['Basado en el *λ-cálculo*', 'Funciones definidas mediante ecuaciones', 'Polimorfismo y orden superior'], 165, 460, { size: 29, gap: 56, dot: C.ok });
      const ca = code(S, ['length []     = 0', 'length (x:xs) = length xs + 1'], 190, 680, { size: 25, w: 700 });
      const pb = panel(S, 980, 340, 820, 470, C.afd, 'LÓGICO');
      const bb = bullets(S, ['Basado en la *lógica de primer orden*', 'Relaciones definidas mediante reglas', 'Variables lógicas e indeterminismo'], 1025, 460, { size: 29, gap: 56, dot: C.afd });
      const cb = code(S, ['length([], 0).', 'length([X|Xs], N) :- length(Xs, M), N is M + 1.'], 1050, 680, { size: 25, w: 700 });
      const tr = pill(S, '*Transparencia referencial*: una expresión denota siempre el mismo valor', CX, 880, C.ok, { size: 32, align: 'center', weight: 400 });
      const cons = S.text('Sin efectos laterales: más fácil de verificar, de mantener y de paralelizar', { x: CX, y: 965, size: 28, align: 'center', color: C.dim });
      film.say('El paradigma declarativo describe qué es la solución, y deja al sistema el cómo encontrarla. {a}Responde a la ecuación de [Kowalski|Kovalski]: programa igual a lógica más control. El programador se ocupa de la lógica; y el sistema, del control.', {
        start: () => def.show(0.6), a: () => kow.show(0.6),
      });
      film.say('Tiene dos ramas. {a}El paradigma funcional, basado en el lambda cálculo: se definen funciones mediante ecuaciones, con polimorfismo y orden superior. {b}Y el paradigma lógico, basado en la lógica de primer orden: se definen relaciones mediante reglas, con variables lógicas e indeterminismo.', {
        a: () => { showAll(pa); ba.forEach((g, i) => g.forEach((o) => o.show(0.5, 0.5 + i * 1.5))); ca.show(4.5); },
        b: () => { showAll(pb); bb.forEach((g, i) => g.forEach((o) => o.show(0.5, 0.5 + i * 1.7))); cb.show(5.0); },
      });
      film.say('La propiedad estrella es la transparencia referencial: {a}una expresión denota siempre el mismo valor, independientemente del contexto. No hay efectos laterales. {b}Por eso, los programas son más fáciles de verificar, de mantener y de paralelizar.', {
        a: () => tr.show(0.6), b: () => cons.show(0.6),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Imperativo frente a declarativo');
      const T = table(S, { x: 170, y: 320, cols: [440, 570, 570], rowH: 130, vline: 1, size: 34, labelSize: 26, labelColor: C.dim,
        head: ['', 'Imperativo', 'Declarativo'], headColors: [C.dim, ORA, C.ok],
        rows: [['PROGRAMA', 'Transcripción de un algoritmo', 'Especificación de un problema'], ['INSTRUCCIONES', 'Órdenes a la máquina', 'Fórmulas lógicas'],
          ['MODELO DE CÓMPUTO', 'Máquina de estados', 'Máquina de inferencias'], ['VARIABLES', 'Referencias a memoria', 'Variables lógicas']] });
      const row = (r) => { T.cells[r][0].show(0.4); T.cells[r][1].show(0.4, 0.5); T.cells[r][2].show(0.4, 2.2); };
      film.say('Esta tabla comparativa es carne de examen. {a}En el imperativo, el programa es la transcripción de un algoritmo; en el declarativo, la especificación de un problema. {b}Las instrucciones son órdenes a la máquina, frente a fórmulas lógicas. {c}El modelo de cómputo es una máquina de estados, frente a una máquina de inferencias. {d}Y las variables son referencias a memoria, frente a variables lógicas.', {
        start: () => T.showHead(), a: () => { T.cells[0][0].show(0.4); T.cells[0][1].show(0.4, 1.0); T.cells[0][2].show(0.4, 3.6); }, b: () => row(1), c: () => row(2), d: () => row(3),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Orientado a objetos y concurrente');
      const pa = panel(S, 120, 250, 700, 720, C.afd, 'ORIENTADO A OBJETOS');
      const oa = S.text('Objeto = *estado* + *operaciones*', { x: 160, y: 380, size: 36 });
      const ob = S.text('Clases, instancias, subclases y herencia', { x: 160, y: 460, size: 29, color: C.dim });
      const el = ['Abstracción', 'Encapsulamiento', 'Modularidad', 'Jerarquía'].map((s, i) => pill(S, s, 470, 570 + i * 96, C.afd, { size: 32, align: 'center' }));
      const pb = panel(S, 860, 250, 940, 720, C.afn, 'CONCURRENTE');
      const cb = S.text('Varias tareas simultáneas que *interactúan*', { x: 900, y: 380, size: 34 });
      const pt = tag(S, 'PROBLEMAS', 900, 460, C.bad, { size: 22 });
      const pr = bullets(S, ['*Corrupción* de los datos compartidos', '*Interbloqueo*: dos procesos se esperan mutuamente', '*Inanición*: un proceso nunca consigue el recurso', '*Indeterminismo* en el orden de ejecución'], 900, 520, { size: 28, gap: 58, dot: C.bad });
      const at = tag(S, 'ABSTRACCIONES', 900, 780, C.ok, { size: 22 });
      const ab = [pill(S, 'Semáforos (Dijkstra)', 930, 850, C.ok, { size: 26 }), pill(S, 'Regiones críticas (Hoare)', 1240, 850, C.ok, { size: 26 }), pill(S, 'Monitores', 930, 925, C.ok, { size: 26 })];
      film.say('El paradigma orientado a objetos se basa en encapsular, en objetos, un estado y unas operaciones. {a}Trabaja con clases, instancias y herencia; {b}y tiene cuatro elementos fundamentales: abstracción, encapsulamiento, modularidad y jerarquía.', {
        start: () => { showAll(pa); oa.show(0.5, 0.6); }, a: () => ob.show(), b: () => el.forEach((e, i) => e.show(0.4, 1.6 + i * 0.8)),
      });
      film.say('El paradigma concurrente programa la ejecución simultánea de varias tareas que interactúan. {a}Trae cuatro problemas propios: la corrupción de los datos compartidos; {b}el interbloqueo, cuando dos procesos se esperan mutuamente; {c}la inanición, cuando un proceso nunca consigue el recurso; {d}y el indeterminismo en el orden de ejecución.', {
        start: () => { showAll(pb); cb.show(0.5, 0.6); }, a: () => { pt.show(); pr[0].forEach((o) => o.show(0.4, 1.4)); }, b: () => showAll(pr[1]), c: () => showAll(pr[2]), d: () => showAll(pr[3]),
      });
      film.say('Para controlarlo se introdujeron {a}los semáforos, de [Dijkstra|Déicstra]; {b}las regiones críticas, de [Hoare|Jor]; {c}y los monitores, que encapsulan los recursos compartidos.', {
        start: () => at.show(), a: () => ab[0].show(), b: () => ab[1].show(), c: () => ab[2].show(),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Hilos, paralelismo e interacción');
      const p1 = panel(S, 120, 250, 540, 600, C.afn, 'HILOS EN JAVA');
      const c1 = code(S, ['class MyThread extends Thread {', '  public void run() { … }', '}', 'MyThread t = new MyThread();', 't.start();'], 170, 370, { size: 23, lh: 38, w: 460 });
      const b1 = bullets(S, ['Heredando de `Thread`, o\nimplementando una interfaz', '`start()` arranca el hilo,\nque ejecuta `run()`', 'Memoria compartida'], 160, 610, { size: 25, gap: 50, dot: C.afn });
      const p2 = panel(S, 690, 250, 540, 600, ORA, 'PARALELA ≠ CONCURRENTE');
      const q2 = [S.text('Paralela', { x: 730, y: 380, size: 32, weight: 700, color: ORA }), S.text('Objetivo: *eficiencia*,\nrepartiendo la carga', { x: 730, y: 440, size: 27, lh: 1.35 }), S.text('Solo con *varios* procesadores', { x: 730, y: 530, size: 27 })];
      const r2 = [S.text('Concurrente', { x: 730, y: 630, size: 32, weight: 700, color: C.afn }), S.text('Varios procesos que *interactúan*', { x: 730, y: 690, size: 27 }), S.text('Compatible con *un* procesador', { x: 730, y: 745, size: 27 })];
      const p3 = panel(S, 1260, 250, 540, 600, TEA, 'BASADO EN EVENTOS');
      const b3 = [S.text('El flujo del programa lo\ndeterminan los *eventos*', { x: 1300, y: 380, size: 28, lh: 1.35 }), S.text('Bucle principal:', { x: 1300, y: 500, size: 28, color: C.dim }),
        S.text('1.  detección de eventos', { x: 1320, y: 555, size: 28 }), S.text('2.  manejo de eventos', { x: 1320, y: 610, size: 28 }), S.text('*Ortogonal* a los demás:\nno implica objetos\nni concurrencia', { x: 1300, y: 700, size: 28, lh: 1.35, color: TEA })];
      const multi = S.text('En la práctica, casi todos los lenguajes actuales son *multiparadigma*:  Python, Scala, Erlang…', { x: CX, y: 930, size: 30, align: 'center', color: C.hot });
      film.say('En Java, la concurrencia es nativa. {a}Un hilo se crea heredando de una clase predefinida, o implementando una interfaz. {b}El método de arranque inicia el hilo, que ejecuta su método principal. Y los hilos se comunican mediante memoria compartida.', {
        start: () => { showAll(p1); c1.show(0.3); }, a: () => { showAll(b1[0]); c1.mark(0, 2.2); }, b: () => { showAll(b1[1]); c1.mark(4, 1.4); c1.mark(1, 1.4, 1.6); b1[2].forEach((o) => o.show(0.4, 3.6)); },
      });
      film.say('No confundas concurrente con paralelo. {a}La programación paralela busca eficiencia, repartiendo la carga, y solo se concibe con varios procesadores. {b}La concurrente trata de procesos que interactúan, y es compatible con un solo procesador.', {
        start: () => showAll(p2), a: () => showAll(q2, 0.9), b: () => showAll(r2, 0.9),
      });
      film.say('Por último, el paradigma basado en interacción. {a}En la programación por eventos, el flujo del programa lo determinan los eventos: acciones del usuario, mensajes o señales. {b}La arquitectura típica es un bucle principal con dos partes: detección de eventos, y manejo de eventos. {c}Y es ortogonal a los demás paradigmas: no implica ni objetos, ni concurrencia.', {
        start: () => showAll(p3), a: () => b3[0].show(), b: () => { b3[1].show(); b3[2].show(0.4, 2.4); b3[3].show(0.4, 3.8); }, c: () => b3[4].show(),
      });
      film.say('En la práctica, casi todos los lenguajes actuales son multiparadigma.', { start: () => multi.show(0.6) }, { gap: 1.0 });
    }

    // ======================================================================
    // 6 · Tema 2: sintaxis y compilación
    // ======================================================================
    film.chapter('Sintaxis y compilación', C.afd);
    {
      const S = film.scene();
      const kick = S.text('TEMA 2', { x: CX, y: 200, size: 30, weight: 600, align: 'center', color: C.ok, track: 8 });
      const title = S.text('Fundamentos de los lenguajes de programación', { x: CX, y: 290, size: 66, weight: 700, align: 'center' });
      const pa = panel(S, 150, 400, 780, 330, C.afd, 'SINTAXIS'), pb = panel(S, 990, 400, 780, 330, C.ok, 'SEMÁNTICA');
      const ta = S.text('Qué secuencias de caracteres\nconstituyen un programa *legal*', { x: 190, y: 540, size: 36, lh: 1.4 });
      const tb = S.text('Qué *significa*, qué calcula,\nun programa legal', { x: 1030, y: 540, size: 36, lh: 1.4 });
      const use = bullets(S, ['Razonar sobre los programas', 'Implementar correctamente el lenguaje', 'Construir herramientas de análisis, depuración y verificación'], 320, 810, { size: 30, gap: 58, dot: C.ok });
      kick.show(0.6); title.show(0.8, 0.2);
      film.say('Empezamos el tema dos. Describir formalmente un lenguaje tiene dos partes. {a}La sintaxis: qué secuencias de caracteres constituyen un programa legal. {b}Y la semántica: qué significa, es decir, qué calcula, un programa legal.', {
        a: () => { showAll(pa); ta.show(0.5, 0.3); }, b: () => { showAll(pb); tb.show(0.5, 0.3); },
      });
      film.say('La semántica sirve para {a}razonar sobre los programas, {b}para implementar correctamente el lenguaje, {c}y para construir herramientas de análisis, depuración y verificación.', {
        a: () => showAll(use[0]), b: () => showAll(use[1]), c: () => showAll(use[2]),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Gramáticas BNF');
      const c = code(S, ['<letter> ::= a | b | c | d', '<digit>  ::= 0 | 1 | 2 | … | 9', '<id>     ::= <letter> | <id><letter> | <id><digit>'], 170, 310, { size: 31, w: 960 });
      const dl = S.text('Así se deriva el identificador `a1c`:', { x: 150, y: 510, size: 29, color: C.dim });
      const chain = ['<id>', '<id><letter>', '<id><digit><letter>', '<letter><digit><letter>', 'a1c'];
      let x = 150; const dv = chain.map((s, i) => { const t = S.text((i ? '→  ' : '') + mono(s), { x, y: 590, size: 26, color: i === chain.length - 1 ? C.ok : C.ink }); x += t.w + 18; return t; });
      const leg = [['<w>', 'un grupo de expresiones'], ['::=', '«se define como»'], ['|', '«o»: alternativa'], ['[ ]', 'opcional'], ['{ }   *', 'cero o más repeticiones'], ['+', 'una o más repeticiones']]
        .map(([a, b], i) => [S.text(mono(a), { x: 1200, y: 282 + i * 50, size: 30, color: C.hot }), S.text(b, { x: 1370, y: 282 + i * 50, size: 27, color: C.dim })]);
      const ext = [card(S, 150, 720, 1620, 230, C.afd), tag(S, 'NOTACIÓN EXTENDIDA', 190, 775, C.afd, { size: 22 }), S.text(mono('<IdNum> ::= <letter>+ {<digit>}'), { x: 190, y: 850, size: 34 }),
        S.text('una o más letras, seguidas de cero o más dígitos:  `ab12`,  `x`,  `abc7`', { x: 190, y: 915, size: 28, color: C.dim })];
      film.say('La sintaxis se describe con gramáticas en notación [BNF|be ene efe]. {a}Entre ángulos va el nombre de cada grupo de expresiones; {b}y la barra vertical significa o. {c}Por ejemplo, un identificador es una letra; o bien un identificador seguido de una letra, o de un dígito.', {
        start: () => c.show(),
        a: () => { showAll(leg[0]); leg[1].forEach((o) => o.show(0.4, 1.5)); }, b: () => showAll(leg[2]),
        c: () => { c.mark(2, 5.0); dl.show(0.5, 4.2); dv.forEach((t, i) => t.show(0.4, 4.8 + i * 0.55)); },
      });
      film.say('La notación extendida añade tres abreviaturas: {a}corchetes para lo opcional, {b}llaves o asterisco para cero o más repeticiones, {c}y el signo más para una o más.', {
        start: () => showAll(ext.slice(0, 2)), a: () => showAll(leg[3]), b: () => showAll(leg[4]), c: () => { showAll(leg[5]); ext[2].show(0.5, 0.6); ext[3].show(0.5, 1.2); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('BNF: ¿qué sentencias genera la gramática?');
      const c = code(S, ['<conditional> ::= IF <cond> THEN <exp> ELSE <exp>;', '<cond>        ::= X>0 | X<0', '<exp>         ::= X:=X+1 | X:=X-1'], 170, 295, { size: 29, w: 1000 });
      // el lenguaje de esta gramática es finito: se enumera y se comprueba cada sentencia
      const conds = ['X>0', 'X<0'], exps = ['X:=X+1', 'X:=X-1'], lang = new Set();
      for (const a of conds) for (const b of exps) for (const d of exps) lang.add(`IF ${a} THEN ${b} ELSE ${d};`);
      const sents = [['IF X>0 THEN X:=X+1;', 'falta la rama `ELSE`'], ['IF X<0 THEN X:=X+1 ELSE X:=X-1;', 'encaja pieza a pieza'], ['IF X>0 THEN X:=X+1 ELSE X<0;', '`X<0` es una `<cond>`, no una `<exp>`'], ['IF X>0 THEN X:=X-1 ELSE X:=X+1', 'falta el punto y coma final']];
      must(sents.map(([s]) => lang.has(s)).join() === 'false,true,false,false' && lang.size === 8, 'sentencias de la gramática del condicional');
      const rows = sents.map(([s, why], i) => {
        const y = 490 + i * 84, ok = lang.has(s);
        return [S.text(mono(s), { x: 150, y, size: 29 }), S.text(ok ? '✓  correcta' : '✗  incorrecta', { x: 800, y, size: 29, weight: 600, color: ok ? C.ok : C.bad }), S.text(why, { x: 1060, y, size: 27, color: C.dim })];
      });
      const trap = [card(S, 150, 830, 1620, 140, C.bad), S.text(mono('<earit> ::= <earit> <op> <earit>'), { x: 190, y: 900, size: 29 }), S.text('✗  recursiva y sin caso base:\nno genera ninguna expresión', { x: 830, y: 880, size: 27, color: C.bad, lh: 1.4 })];
      film.say('El ejercicio típico: dada una gramática, decidir qué sentencias genera. {a}Esta regla exige siempre las dos ramas del condicional, y un punto y coma al final.', {
        start: () => c.show(), a: () => { c.mark(0, 3.0); rows.forEach((r, i) => r[0].show(0.4, 1.5 + i * 0.3)); },
      });
      film.say('{a}A la primera le falta la rama alternativa: incorrecta. {b}La segunda encaja pieza a pieza: correcta. {c}En la tercera, la rama alternativa es una condición, no una expresión: incorrecta. {d}Y a la cuarta le falta el punto y coma final. La gramática hay que seguirla al pie de la letra.', Object.fromEntries('abcd'.split('').map((k, i) => [k, () => { rows[i][2].show(0.4, 0.4); rows[i][1].show(0.4, 1.6); }])));
      film.say('Y otra trampa de test: {a}una regla recursiva que no tiene caso base no puede generar ninguna expresión.', { a: () => showAll(trap, 0.25) }, { gap: 0.9 });
    }
    {
      const S = film.scene('Del programa fuente al ejecutable');
      const X = [195, 501, 807, 1113, 1419, 1725], Yb = 400;
      const names = ['Análisis\nléxico', 'Análisis\nsintáctico', 'Análisis\nsemántico', 'Optimización', 'Generación\nde código', 'Enlazado'];
      const cols = [C.afd, C.afd, C.afd, C.ok, C.ok, ORA];
      const ar = X.slice(0, 5).map((x) => arrow(S, x + 128, Yb, x + 178, Yb, C.dim));
      const B = names.map((s, i) => box(S, s, X[i], Yb, 250, 110, cols[i], { size: 28 }));
      const prod = ['palabras\n(tokens)', 'árbol\nsintáctico', 'código\nintermedio', 'código\noptimizado', 'código\nobjeto'].map((s, i) => S.text(s, { x: X[i] + 153, y: Yb + 90, size: 22, align: 'center', color: C.hot, lh: 1.25 }));
      const inp = [S.text('programa fuente', { x: X[0], y: 265, size: 24, align: 'center', color: C.hot }), arrow(S, X[0], 290, X[0], 338, C.dim)];
      const out = [arrow(S, X[5], 342, X[5], 296, C.dim), S.text('código ejecutable', { x: X[5], y: 265, size: 24, align: 'center', color: C.hot })];
      const ph = [[70, 932, 'FASE DE ANÁLISIS', C.afd], [988, 1544, 'FASE DE SÍNTESIS', C.ok], [1600, 1850, 'CARGA', ORA]].map(([a, b, s, c]) => [S.line({ x1: a, y1: 575, x2: b, y2: 575, color: c, lw: 4 }), tag(S, s, (a + b) / 2, 612, c, { size: 22, align: 'center' })]);
      // ejemplo: posicion = inicial + velocidad * 60
      const ex = [tag(S, 'CARACTERES', 120, 700, C.faint, { size: 20 }), S.text(mono('p o s = i n i + v e l * 6 0'), { x: 330, y: 700, size: 30 })];
      const tk = [tag(S, 'PALABRAS', 120, 800, C.faint, { size: 20 })]; let tx = 360;
      ['pos', '=', 'ini', '+', 'vel', '*', '60'].forEach((s) => { const t = pill(S, mono(s), tx, 800, C.afd, { size: 28 }); tk.push(t); tx += t.w + 62; });
      const tl = [tag(S, 'ÁRBOL SINTÁCTICO', 1110, 700, C.faint, { size: 20 }), tag(S, 'SEMÁNTICO', 120, 900, C.faint, { size: 20 })];
      const pos = { '=': [1490, 690], pos: [1380, 775], '+': [1600, 775], ini: [1510, 860], '*': [1690, 860], vel: [1610, 945], 60: [1770, 945] };
      const te = [['=', 'pos'], ['=', '+'], ['+', 'ini'], ['+', '*'], ['*', 'vel'], ['*', '60']].map(([a, b]) => arrow(S, pos[a][0], pos[a][1], pos[b][0], pos[b][1], C.faint, { arrow: false, lw: 2.5 }));
      const tn = Object.keys(pos).map((k) => S.node(mono(k), { x: pos[k][0], y: pos[k][1], r: 27, size: 24, color: /^[a-z]/.test(k) ? C.afd : C.hot }));
      const sem = S.text('comprobaciones de tipos y declaraciones\n→ código intermedio', { x: 360, y: 900, size: 26, color: C.dim, lh: 1.35 });
      film.say('Compilar un programa es una cadena de fases. {a}El análisis léxico divide la secuencia de caracteres en palabras, o [tokens|tókens]: identificadores, números, palabras reservadas. {b}El análisis sintáctico comprueba que esas palabras siguen la gramática, y construye el árbol sintáctico. {c}Y el análisis semántico comprueba las restricciones de la semántica estática, y produce un código intermedio.', {
        start: () => { showAll(inp, 0.2); showAll(ex, 0.2); },
        a: () => { B[0].show(); ar[0].show(0.4, 0.5); prod[0].show(0.4, 0.7); tk.forEach((t, i) => t.show(0.35, 1.6 + i * 0.22)); },
        b: () => { B[1].show(); ar[1].show(0.4, 0.5); prod[1].show(0.4, 0.7); tl[0].show(0.4, 3.0); tn.forEach((n, i) => n.show(0.4, 3.2 + i * 0.18)); te.forEach((l, i) => l.show(0.4, 3.5 + i * 0.18)); },
        c: () => { B[2].show(); ar[2].show(0.4, 0.5); prod[2].show(0.4, 0.7); tl[1].show(0.4, 1.8); sem.show(0.5, 2.0); },
      });
      film.say('{a}Después, ese código intermedio se optimiza; {b}la generación de código produce el código objeto; {c}y el enlazado lo une con el código de otras compilaciones y de las bibliotecas, para obtener el código ejecutable.', {
        a: () => { B[3].show(); ar[3].show(0.4, 0.5); prod[3].show(0.4, 0.7); }, b: () => { B[4].show(); ar[4].show(0.4, 0.5); prod[4].show(0.4, 0.7); }, c: () => { B[5].show(); showAll(out, 0.3); },
      });
      film.say('{a}Las tres primeras forman la fase de análisis; {b}la optimización y la generación de código, la fase de síntesis; {c}y el enlazado, la fase de carga.', {
        a: () => showAll(ph[0]), b: () => showAll(ph[1]), c: () => showAll(ph[2]),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Semántica estática y semántica dinámica');
      const pa = panel(S, 120, 250, 820, 700, C.afd, 'SEMÁNTICA ESTÁTICA');
      const da = S.text('Restricciones que *no se pueden expresar\nen BNF*, pero sí comprobar en\n*tiempo de compilación*', { x: 160, y: 370, size: 32, lh: 1.4 });
      const ba = bullets(S, ['Variables declaradas antes de usarse', 'Compatibilidad y conversión de tipos', 'Número y tipo de los parámetros\nde una llamada'], 165, 590, { size: 30, gap: 70, dot: C.afd });
      const pb = panel(S, 980, 250, 820, 700, C.lam, 'SEMÁNTICA DINÁMICA');
      const db = S.text('Restricciones que solo se pueden\ncomprobar *durante la ejecución*', { x: 1020, y: 370, size: 32, lh: 1.4 });
      const bb = bullets(S, ['`Z = X / Y`   falla si `Y` vale 0', '`Z = V[Y]`   falla si `Y` está fuera\ndel rango del vector'], 1025, 545, { size: 30, gap: 70, dot: C.lam });
      const un = S.text('Además, hay propiedades *no decidibles*:\nla terminación, o si dos programas\ncalculan lo mismo.', { x: 1020, y: 775, size: 28, color: C.dim, lh: 1.4 });
      film.say('La semántica estática son las restricciones que no se pueden expresar con la gramática, pero sí se pueden comprobar en tiempo de compilación. {a}Por ejemplo: que las variables estén declaradas antes de usarse, {b}que los tipos sean compatibles, {c}o que una llamada tenga el número y el tipo de parámetros correctos.', {
        start: () => { showAll(pa); da.show(0.5, 0.4); }, a: () => showAll(ba[0]), b: () => showAll(ba[1]), c: () => showAll(ba[2]),
      });
      film.say('La semántica dinámica recoge lo que solo se puede comprobar durante la ejecución: {a}una división por cero, {b}o un índice fuera del rango de un vector. {c}El compilador no puede detectarlo todo; de hecho, propiedades como la terminación de un programa ni siquiera son decidibles.', {
        start: () => { showAll(pb); db.show(0.5, 0.4); }, a: () => showAll(bb[0]), b: () => showAll(bb[1]), c: () => un.show(0.6),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('¿En qué fase se detecta el error?');
      const data = [
        [['int 3 = x;'], 'Error sintáctico', C.afd, 'Las palabras son válidas por separado,\npero su orden no sigue la gramática.'],
        [['int x = 20;', 'foo(x, y);   ## y no está declarada'], 'Error semántico', C.ok, 'La sintaxis es correcta: falla una\ncomprobación de la semántica estática.'],
        [['int x = 0;', 'int y = 42 / x;'], 'Semántica dinámica', C.lam, 'Ningún análisis del compilador lo detecta:\nsolo aparece al ejecutar.'],
      ].map(([src, ans, col, why], i) => {
        const y = 320 + i * 230;
        return { c: code(S, src, 180, y - (src.length - 1) * 22, { size: 30, w: 720 }), ar: arrow(S, 900, y, 990, y, C.dim), ans: pill(S, ans, 1040, y - 38, col, { size: 32 }), why: S.text(why, { x: 1020, y: y + 38, size: 26, color: C.dim, lh: 1.35 }) };
      });
      const go = (i) => { data[i].ar.show(0.4, 0.2); data[i].why.show(0.5, 0.6); };
      film.say('Pregunta fija de examen: ¿en qué fase se detecta cada error?', { start: () => data.forEach((d, i) => d.c.show(0.4 + i * 0.5)) }, { gap: 0.5 });
      film.say('{a}En la primera, todas las palabras son válidas por separado; pero después del tipo debería ir un identificador, y no un número. {b}Es un error sintáctico.', { a: () => go(0), b: () => data[0].ans.show(0.5) });
      film.say('{a}En la segunda se usa una variable que no está declarada. La sintaxis es correcta: {b}es un error semántico, de la semántica estática.', { a: () => go(1), b: () => data[1].ans.show(0.5) });
      film.say('{a}Y en la tercera hay una división por cero, que no ve ningún análisis del compilador: solo aparece al ejecutar. {b}Pertenece a la semántica dinámica.', { a: () => go(2), b: () => data[2].ans.show(0.5) }, { gap: 0.9 });
    }

    // ======================================================================
    // 7 · Semántica operacional
    // ======================================================================
    film.chapter('Semántica operacional', C.ok);
    {
      const S = film.scene('Estilos de semántica dinámica');
      const data = [['OPERACIONAL', C.ok, 'Se define una *máquina abstracta*.', 'El significado de cada instrucción\nson las acciones que realiza\nesa máquina al ejecutarla.'],
        ['AXIOMÁTICA', C.hot, 'Se razona con *asertos lógicos*.', 'Precondiciones y postcondiciones\nque se cumplen antes y después\nde ejecutar el programa.'],
        ['DECLARATIVA', C.dim, 'Solo se nombran:', 'denotacional, algebraica,\nteoría de modelos, punto fijo.']].map(([t, col, a, b], i) => {
        const x = 130 + i * 565;
        return [...panel(S, x, 280, 530, 480, col, t), S.text(a, { x: x + 40, y: 420, size: 30 }), S.text(b, { x: x + 40, y: 500, size: 28, color: C.dim, lh: 1.4 })];
      });
      film.say('Para definir la semántica dinámica hay varios estilos. {a}El operacional: se define una máquina abstracta, y el significado de cada instrucción son las acciones que realiza esa máquina. {b}El axiomático, basado en asertos lógicos. {c}Y los declarativos, como el denotacional o el algebraico, que aquí solo se nombran.', {
        a: () => showAll(data[0], 0.2), b: () => showAll(data[1], 0.2), c: () => showAll(data[2], 0.2),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Estado, configuración y tres flechas');
      const st = [tag(S, 'ESTADO', 150, 270, C.hot, { size: 22 }), S.text(mono('s = {x ↦ 2, y ↦ 0}'), { x: 150, y: 335, size: 44 }), S.text('asigna un valor a cada variable', { x: 150, y: 400, size: 27, color: C.dim })];
      const cf = [tag(S, 'CONFIGURACIÓN', 1000, 270, C.hot, { size: 22 }), S.text('$⟨i, s⟩$', { x: 1000, y: 335, size: 56 }), S.text('la instrucción que queda por ejecutar, y el estado actual', { x: 1000, y: 400, size: 27, color: C.dim })];
      const rel = [[M('⟨exp, s⟩ ⇒ n'), 'evaluación de expresiones', 'un valor', C.afd], [M('⟨i, s⟩ → ⟨i′, s′⟩'), 'paso pequeño (small-step)', 'una configuración', C.ok], [M('⟨i, s⟩ ⇓ s′'), 'paso grande (big-step)', 'un estado', C.afn]].map(([f, n, r, col], i) => {
        const y = 560 + i * 130;
        return { bg: card(S, 150, y - 55, 1620, 110, col), f: S.text(f, { x: 200, y, size: 46 }), n: S.text(n, { x: 760, y, size: 32, color: C.dim }), r: pill(S, 'da ' + r, 1330, y, col, { size: 32 }) };
      });
      film.say('Dos conceptos básicos. {a}El estado es una función que asigna un valor a cada variable; lo escribimos como un conjunto de pares, variable y valor. {b}Y la configuración es un par formado por la instrucción que queda por ejecutar, y el estado actual.', {
        a: () => showAll(st, 0.25), b: () => showAll(cf, 0.25),
      });
      film.say('Sobre ellos se definen tres relaciones, con tres flechas distintas. Distinguirlas es imprescindible. {a}La flecha doble evalúa una expresión, y da un valor. {b}La flecha simple es un paso pequeño: lleva de una configuración a otra configuración. {c}Y la flecha hacia abajo es el paso grande: lleva de una configuración, directamente, a un estado final.', Object.fromEntries('abc'.split('').map((k, i) => [k, () => { rel[i].bg.show(); rel[i].f.show(0.5, 0.2); rel[i].n.show(0.5, 0.5); }])));
      film.say('Fíjate en lo que hay a la derecha de cada flecha: {a}un valor, {b}una configuración, {c}o un estado. Con eso se resuelven varias preguntas de test.', {
        a: () => rel[0].r.show(), b: () => rel[1].r.show(), c: () => rel[2].r.show(),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('El lenguaje SIMP');
      const G = [['EXPRESIONES ARITMÉTICAS', M('a ::= C | V | a_1 + a_2 | a_1 − a_2 | a_1 * a_2'), C.afd], ['EXPRESIONES BOOLEANAS', M('b ::= true | false | a_1 = a_2 | a_1 ≤ a_2 | ¬b | b_1 ∨ b_2'), C.afn], ['INSTRUCCIONES', M('i ::= skip | V := a | i_1; i_2 | if b then i_1 else i_2 | while b do i'), C.ok]]
        .map(([t, f, col], i) => [tag(S, t, 150, 270 + i * 160, col, { size: 22 }), S.text(f, { x: 150, y: 335 + i * 160, size: 40 })]);
      const ex = [card(S, 150, 760, 1620, 200, C.ok), tag(S, 'UN PROGRAMA ES UNA INSTRUCCIÓN COMPUESTA', 190, 815, C.ok, { size: 22 }), S.text(mono(showI(P0)), { x: 190, y: 880, size: 36 }),
        S.text('En los ejercicios se usan también `>`, `<` y `≥`, con su significado habitual.', { x: 190, y: 935, size: 25, color: C.dim })];
      film.say('El lenguaje de trabajo es [SIMP|simp]: un lenguaje imperativo mínimo. {a}Tiene expresiones aritméticas: constantes, variables, sumas, restas y productos. {b}Expresiones booleanas: comparaciones, negación y disyunción. {c}Y cinco instrucciones: la instrucción vacía, llamada [skip|eskip]; la asignación; la secuencia; el condicional; y el bucle.', {
        a: () => showAll(G[0], 0.2), b: () => showAll(G[1], 0.2), c: () => showAll(G[2], 0.2),
      });
      film.say('Un programa completo no es más que una instrucción compuesta, como esta.', { start: () => showAll(ex, 0.2) }, { gap: 0.9 });
    }
    {
      const S = film.scene('Evaluar expresiones');
      const r1 = rule(S, '', M('⟨n, s⟩ ⇒ n'), 330, 330, { size: 38, name: 'CONSTANTE', col: C.afd });
      const r2 = rule(S, '', M('⟨x, s⟩ ⇒ s(x)'), 800, 330, { size: 38, name: 'VARIABLE', col: C.afd });
      const r3 = rule(S, M('⟨a_1, s⟩ ⇒ n_1        ⟨a_2, s⟩ ⇒ n_2'), M('⟨a_1 + a_2, s⟩ ⇒ n'), 1380, 345, { size: 36, name: 'SUMA', col: C.afd, side: '$n = n_1 + n_2$' });
      const lp = S.text('premisas', { x: 1075, y: 316, size: 24, align: 'right', color: C.hot }), lc = S.text('conclusión', { x: 1075, y: 376, size: 24, align: 'right', color: C.hot });
      const s0 = { X: 2, Y: 0 }, e0 = parseE('X + 3 <= Y');
      const evD = (e) => ({ lhs: `${cfg(showE(e), s0)} ⇒`, res: String(evE(e, s0)), kids: e.k === 'ar' || e.k === 'cmp' ? [evD(e.a), evD(e.b)] : [] });
      const rows = flat(evD(e0));
      must(rows.length === 5 && rows[0].res === 'false' && rows[1].res === '5' && rows[2].res === '2' && rows[4].res === '0', 'evaluación de X + 3 ≤ Y');
      const ej = tag(S, 'EJEMPLO, CON LOS CÓMPUTOS INTERMEDIOS SANGRADOS', 150, 500, C.hot, { size: 22 });
      const D = deriv(S, rows, 150, 580, { size: 32, gap: 80, ind: 80 });
      film.say('La evaluación de expresiones se define con reglas. {a}Una constante se evalúa a sí misma; {b}y una variable, al valor que tiene en el estado.', { a: () => showAll(r1, 0.15), b: () => showAll(r2, 0.15) });
      film.say('{a}La suma muestra cómo se lee una regla: arriba, las premisas; abajo, la conclusión. {b}Si los operandos se evalúan a ene uno y ene dos, la suma se evalúa a su resultado.', {
        a: () => { showAll(r3.slice(0, 4), 0.2); lp.show(0.4, 2.6); lc.show(0.4, 3.6); }, b: () => r3[4].show(0.5, 2.0),
      });
      film.say('Un ejemplo. ¿Cuánto vale [x|equis] más tres, menor o igual que [y|i griega], en este estado? {a}[x|Equis] vale dos; {b}tres vale tres; {c}y la suma, cinco. {d}[y|I griega] vale cero. {e}Y cinco no es menor o igual que cero: la expresión se evalúa a falso.', {
        start: () => { ej.show(); D[0].l.show(0.5, 0.4); },
        a: () => D[2].show(), b: () => D[3].show(), c: () => D[1].show(), d: () => D[4].show(), e: () => D[0].res.show(0.5, 1.8),
      }, { gap: 0.9 });
    }

    // ======================================================================
    // 8 · Paso pequeño
    // ======================================================================
    film.chapter('Paso pequeño', C.ok);
    {
      const S = film.scene('Paso pequeño: asignación y secuencia');
      const ra = rule(S, M('⟨a, s⟩ ⇒ n'), M('⟨x := a, s⟩ → ⟨skip, s[x ↦ n]⟩'), 520, 400, { size: 38, name: 'ASIGNACIÓN', col: C.ok });
      const na = S.text('$s[x ↦ n]$:  el estado $s$, pero con $x$ valiendo $n$', { x: 520, y: 530, size: 28, align: 'center', color: C.dim });
      const rs = rule(S, M('⟨i_1, s⟩ → ⟨i_1′, s′⟩'), M('⟨i_1; i_2, s⟩ → ⟨i_1′; i_2, s′⟩'), 1380, 400, { size: 38, name: 'SECUENCIA (1)', col: C.ok });
      const rk = rule(S, '', M('⟨skip; i, s⟩ → ⟨i, s⟩'), 1380, 640, { size: 38, name: 'SECUENCIA (2)', col: C.ok });
      const nk = S.text('descartar el `skip` es un paso de la traza', { x: 1380, y: 710, size: 28, align: 'center', color: C.hot });
      const tz = [card(S, 150, 800, 1620, 170, C.ok), tag(S, 'TRAZA: LA SECUENCIA DE CONFIGURACIONES', 190, 850, C.ok, { size: 22 }), S.text(M('⟨P, s_I⟩  →  ⟨P_2, s_2⟩  →  ···  →  ⟨skip, s_F⟩'), { x: 190, y: 920, size: 40 })];
      film.say('En la semántica de paso pequeño, la ejecución se sigue instrucción a instrucción, y se obtiene una secuencia de configuraciones, llamada traza.', { start: () => showAll(tz, 0.3) });
      film.say('Asignación: {a}se evalúa la expresión, y se pasa a la instrucción vacía, con el estado actualizado. {b}Esta notación representa el estado en el que la variable pasa a valer ene.', {
        a: () => showAll(ra, 0.2), b: () => na.show(),
      });
      film.say('Secuencia: {a}se da un paso en la primera instrucción, mientras la segunda espera. {b}Y cuando la primera ya es la instrucción vacía, se descarta, y se continúa con la segunda. {c}Ojo: descartar el [skip|eskip] es un paso propio de la traza.', {
        a: () => showAll(rs, 0.2), b: () => showAll(rk, 0.2), c: () => nk.show(),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Paso pequeño: condicional y bucle');
      const it = rule(S, M('⟨b, s⟩ ⇒ true'), M('⟨if b then i_1 else i_2, s⟩ → ⟨i_1, s⟩'), 500, 400, { size: 33, name: 'CONDICIONAL, CONDICIÓN CIERTA', col: C.ok });
      const ie = rule(S, M('⟨b, s⟩ ⇒ false'), M('⟨if b then i_1 else i_2, s⟩ → ⟨i_2, s⟩'), 1420, 400, { size: 33, name: 'CONDICIONAL, CONDICIÓN FALSA', col: C.ok });
      const wf = rule(S, M('⟨b, s⟩ ⇒ false'), M('⟨while b do i, s⟩ → ⟨skip, s⟩'), 500, 740, { size: 33, name: 'BUCLE, CONDICIÓN FALSA', col: C.afn });
      const wt = rule(S, M('⟨b, s⟩ ⇒ true'), M('⟨while b do i, s⟩ → ⟨i; while b do i, s⟩'), 1420, 740, { size: 33, name: 'BUCLE, CONDICIÓN CIERTA', col: C.afn });
      const n1 = S.text('el estado no cambia', { x: CX, y: 520, size: 28, align: 'center', color: C.dim });
      const n2 = S.text('se despliega: el cuerpo, y otra vez el bucle', { x: 1420, y: 860, size: 28, align: 'center', color: C.hot });
      film.say('Condicional: {a}se evalúa la condición; si es cierta, se continúa con la primera rama, {b}y si es falsa, con la segunda. {c}El estado no cambia.', { a: () => showAll(it, 0.2), b: () => showAll(ie, 0.2), c: () => n1.show() });
      film.say('Bucle: {a}si la condición es falsa, el bucle se convierte en la instrucción vacía. {b}Si es cierta, se despliega: el cuerpo, seguido otra vez del bucle completo.', { a: () => showAll(wf, 0.2), b: () => { showAll(wt, 0.2); n2.show(0.5, 1.6); } }, { gap: 0.9 });
    }
    {
      const S = film.scene('Una traza de paso pequeño');
      const tr = trace(P0, {});
      must(tr.slice(1).map((t) => t.r).join() === 'asig,sec-skip,while-true,asig,sec-skip,while-false' && tr[tr.length - 1].s.x === 3, 'traza de x := 4; while x > 3 do x := x - 1');
      const why = { asig: 'secuencia + asignación', 'sec-skip': 'secuencia: se descarta `skip`', 'while-true': 'bucle, condición cierta: se despliega', 'while-false': 'bucle, condición falsa' };
      const hd = S.text('$P$ = ' + mono(showI(P0)) + '        $s_I$ = ' + mono('{}'), { x: 150, y: 255, size: 30, color: C.dim });
      const rows = tr.map((c, k) => {
        const y = 335 + k * 86, i = S.text(mono(`⟨${showI(c.i)}, `), { x: 215, y, size: 29 });
        const st = S.text(mono(showS(c.s)), { x: 215 + i.w, y, size: 29, color: C.hot }), cl = S.text(mono('⟩'), { x: 215 + i.w + st.w, y, size: 29 });
        const R = { cfg: [i, st, cl] };
        if (k) { R.ar = S.text('→', { x: 150, y, size: 36, color: C.ok }); R.why = S.text(why[c.r], { x: 1140, y: y - (c.sub.length ? 17 : 0), size: 24, color: C.ok }); if (c.sub.length) R.sub = S.text(mono(c.sub[0]), { x: 1140, y: y + 19, size: 23, color: C.dim }); }
        R.show = () => { if (R.ar) R.ar.show(0.4); showAll(R.cfg, 0.05, 0.4); if (R.why) R.why.show(0.4, 0.5); if (R.sub) R.sub.show(0.4, 0.9); };
        return R;
      });
      const fin = pill(S, `termina: estado final  \`${showS(tr[tr.length - 1].s)}\``, 215, 985, C.ok, { size: 28 });
      const non = S.text('Si nunca se llega a `skip`, el programa *no termina*.', { x: 1140, y: 985, size: 27, color: C.dim });
      film.say('Hagamos la traza del ejercicio clásico, desde el estado vacío. {a}La configuración inicial es el programa completo, con el estado vacío.', { start: () => hd.show(), a: () => rows[0].show() });
      film.say('{a}Primer paso. Es una secuencia, así que avanza la instrucción de la izquierda: la asignación se convierte en [skip|eskip], y [x|equis] pasa a valer cuatro.', { a: () => rows[1].show() });
      film.say('{a}Segundo paso: se descarta el [skip|eskip], y queda el bucle.', { a: () => rows[2].show() });
      film.say('{a}Tercero: la condición, [x|equis] mayor que tres, es cierta, porque [x|equis] vale cuatro. El bucle se despliega: el cuerpo, seguido del bucle.', { a: () => rows[3].show() });
      film.say('{a}Cuarto: se ejecuta la asignación. [x|Equis] menos uno vale tres, así que [x|equis] pasa a valer tres.', { a: () => rows[4].show() });
      film.say('{a}Quinto: se descarta el [skip|eskip].', { a: () => rows[5].show() }, { gap: 0.3 });
      film.say('{a}Y sexto: ahora la condición es falsa, y el bucle se reduce a [skip|eskip].', { a: () => rows[6].show() });
      film.say('Hemos llegado a la instrucción vacía: {a}el programa termina, y el estado final es [x|equis] igual a tres. {b}Si nunca se llegara a ella, la traza sería infinita, y diríamos que el programa no termina.', {
        a: () => { fin.show(0.6); rows[6].cfg[1].flash(1.4); }, b: () => non.show(0.6),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Paso pequeño: tres avisos');
      const W0 = whl('X > 0', asg('X', 'X + 1')), r = step(W0, { X: 0 });
      must(r.i.k === 'skip' && r.s.X === 0, 'while con condición falsa');
      const n = [1, 2, 3].map((k, i) => S.text(String(k), { x: 170, y: [300, 640, 830][i], size: 32, weight: 700, align: 'center', color: C.hot, pill: C.hot }));
      const a1 = S.text('A la derecha de $→$ hay siempre una *configuración*, nunca un estado suelto', { x: 240, y: 300, size: 33 });
      const q = S.text(mono(`${cfg(W0, { X: 0 })} → ?`), { x: 240, y: 395, size: 31 });
      const bad = [S.text(mono(showS(r.s)), { x: 280, y: 480, size: 31 }), S.text('✗  es un estado: eso sería paso grande', { x: 560, y: 480, size: 28, color: C.bad })];
      const good = [S.text(mono(cfg(r.i, r.s)), { x: 280, y: 545, size: 31 }), S.text('✓  la condición es falsa: el bucle se reduce a `skip`', { x: 560, y: 545, size: 28, color: C.ok })];
      const a2 = S.text('No todos los pasos modifican el estado: solo lo cambian las *asignaciones*', { x: 240, y: 640, size: 33 });
      const a2b = S.text('descartar un `skip`, elegir una rama o desplegar un bucle dejan el estado igual', { x: 240, y: 705, size: 27, color: C.dim });
      const a3 = S.text('Las expresiones se evalúan igual en paso pequeño y en paso grande: con $⇒$', { x: 240, y: 830, size: 33 });
      const a3b = S.text(M('⟨a_0, s⟩ ⇒ n_0      ⟨a_1, s⟩ ⇒ n_1      ⟹      ⟨a_0 − a_1, s⟩ ⇒ n'), { x: 240, y: 905, size: 30, color: C.dim });
      film.say('Tres avisos para el examen. {a}Uno: a la derecha de una flecha simple hay siempre una configuración, nunca un estado suelto. {b}Si la condición de este bucle es falsa, el resultado no es un estado, {c}sino [skip|eskip], con el mismo estado.', {
        a: () => { n[0].show(); a1.show(0.5, 0.1); q.show(0.5, 2.6); }, b: () => showAll(bad, 0.6), c: () => showAll(good, 0.6),
      });
      film.say('{a}Dos: no todos los pasos modifican el estado. Solo lo cambian las asignaciones.', { a: () => { n[1].show(); a2.show(0.5, 0.1); a2b.show(0.5, 1.6); } });
      film.say('{a}Y tres: las expresiones se evalúan igual en paso pequeño que en paso grande, con la flecha doble, y el resultado es un valor.', { a: () => { n[2].show(); a3.show(0.5, 0.1); a3b.show(0.5, 2.4); } }, { gap: 0.9 });
    }

    // ======================================================================
    // 9 · Paso grande
    // ======================================================================
    film.chapter('Paso grande', C.afn);
    {
      const S = film.scene('Paso grande: las reglas');
      const sk = rule(S, '', M('⟨skip, s⟩ ⇓ s'), 470, 320, { size: 32, name: 'INSTRUCCIÓN VACÍA', col: C.afn });
      const as = rule(S, M('⟨a, s⟩ ⇒ n'), M('⟨x := a, s⟩ ⇓ s[x ↦ n]'), 470, 510, { size: 32, name: 'ASIGNACIÓN', col: C.afn });
      const sq = rule(S, M('⟨i_1, s⟩ ⇓ s_1      ⟨i_2, s_1⟩ ⇓ s′'), M('⟨i_1; i_2, s⟩ ⇓ s′'), 470, 760, { size: 32, name: 'SECUENCIA', col: C.afn });
      const cn = rule(S, M('⟨b, s⟩ ⇒ true      ⟨i_1, s⟩ ⇓ s′'), M('⟨if b then i_1 else i_2, s⟩ ⇓ s′'), 1380, 345, { size: 32, name: 'CONDICIONAL (CON FALSE: LA RAMA i₂)', col: C.afn });
      const wf = rule(S, M('⟨b, s⟩ ⇒ false'), M('⟨while b do i, s⟩ ⇓ s'), 1380, 580, { size: 32, name: 'BUCLE, CONDICIÓN FALSA', col: C.afn });
      const wt = rule(S, M('⟨b, s⟩ ⇒ true     ⟨i, s⟩ ⇓ s′     ⟨while b do i, s′⟩ ⇓ s″'), M('⟨while b do i, s⟩ ⇓ s″'), 1380, 820, { size: 32, name: 'BUCLE, CONDICIÓN CIERTA', col: C.afn });
      const note = S.text('Relaciona configuraciones con *estados*:   $⟨P, s⟩ ⇓ s′$', { x: CX, y: 965, size: 30, align: 'center', color: C.hot });
      film.say('La semántica de paso grande relaciona directamente una configuración con su estado final, sin mostrar los pasos intermedios. {a}La instrucción vacía deja el estado como está. {b}La asignación devuelve el estado actualizado. {c}Y la secuencia ejecuta la primera instrucción hasta el final; y desde el estado obtenido, la segunda.', {
        start: () => note.show(0.6, 1.0), a: () => showAll(sk, 0.2), b: () => showAll(as, 0.2), c: () => showAll(sq, 0.2),
      });
      film.say('{a}El condicional ejecuta por completo la rama elegida. {b}El bucle con condición falsa no cambia el estado. {c}Y con condición cierta: se ejecuta el cuerpo entero, y, desde ese nuevo estado, otra vez el bucle completo.', {
        a: () => showAll(cn, 0.2), b: () => showAll(wf, 0.2), c: () => showAll(wt, 0.2),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('El mismo programa, en paso grande');
      const d = big(P0, {}), rows = flat(d.node);
      must(rows.length === 9 && d.s.x === 3 && rows[1].depth === 1 && rows[3].depth === 1 && rows[4].res === 'true' && rows[8].res === 'false' && rows[7].res === '{x ↦ 3}', 'derivación de paso grande');
      const D = deriv(S, rows, 140, 270, { size: 28, gap: 76, ind: 70 });
      const lab = { 1: 'primera premisa de la secuencia', 3: 'segunda premisa: el bucle', 4: 'la condición es cierta', 5: 'el cuerpo', 7: 'de nuevo el bucle', 8: 'la condición es falsa' };
      const L = {}; for (const k in lab) L[k] = S.text(lab[k], { x: 1240, y: 270 + k * 76, size: 25, color: C.afn });
      const sh = (k, delay = 0) => { D[k].show(delay); if (L[k]) L[k].show(0.4, delay + 0.3); };
      const fin = pill(S, `$S_{big}(P)$ = \`${rows[0].res}\``, 1240, 270, C.hot, { size: 30 });
      film.say('Calculemos el mismo programa en paso grande. {a}Es una secuencia, así que tiene dos premisas. {b}La primera: la asignación, que deja [x|equis] a cuatro. {c}La segunda: el bucle, ejecutado desde ese estado.', {
        a: () => D[0].l.show(0.5), b: () => { sh(1); sh(2, 0.8); }, c: () => { D[3].l.show(0.5); L[3].show(0.4, 0.3); },
      });
      film.say('Para el bucle: {a}la condición es cierta; {b}el cuerpo deja [x|equis] a tres; {c}y el bucle, desde ese nuevo estado, tiene la condición falsa, y termina sin cambiar nada.', {
        a: () => sh(4), b: () => { sh(5); sh(6, 0.7); }, c: () => { D[7].l.show(0.5); L[7].show(0.4, 0.3); sh(8, 1.6); D[7].res.show(0.4, 3.0); D[3].res.show(0.4, 3.6); },
      });
      film.say('{a}El estado final es [x|equis] igual a tres: el mismo que en paso pequeño. La diferencia es que, en paso grande, a la derecha de la flecha hay solo un estado.', {
        a: () => { D[0].res.show(0.5); fin.show(0.6, 0.8); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Dos semánticas, un mismo resultado');
      const tr = trace(P0, {});
      const pa = panel(S, 120, 270, 1680, 250, C.ok, 'PASO PEQUEÑO');
      const fa = S.text('$S_{small}(P)$  =  la traza completa', { x: 160, y: 400, size: 38 });
      const ta = S.text(mono(`⟨P, {}⟩ → ${tr.slice(1, 3).map((c) => cfg(showI(c.i).replace(showI(P0.b), 'W'), c.s)).join(' → ')} → ··· → ${cfg(SKIP, tr[tr.length - 1].s)}`), { x: 160, y: 470, size: 26, color: C.dim });
      const pb = panel(S, 120, 560, 1680, 210, C.afn, 'PASO GRANDE');
      const fb = S.text(`$S_{big}(P)$  =  solo el estado final:   \`${showS(big(P0, {}).s)}\``, { x: 160, y: 690, size: 38 });
      const n = bullets(S, ['Las dos coinciden en el estado final $s_F$', '$S_{big}$ es más *abstracta*: no guarda los detalles del cómputo'], 170, 850, { size: 32, gap: 70 });
      film.say('Así que la semántica de un programa que termina es, en paso pequeño, su traza completa; {a}y en paso grande, solo el estado final.', { start: () => { showAll(pa); fa.show(0.5, 0.5); ta.show(0.6, 1.2); }, a: () => { showAll(pb); fb.show(0.5, 0.4); } });
      film.say('{a}Las dos coinciden en ese estado final; {b}pero la de paso grande es más abstracta: no guarda los detalles del cómputo.', { a: () => showAll(n[0]), b: () => showAll(n[1]) }, { gap: 0.9 });
    }
    {
      const S = film.scene('Extender SIMP con una instrucción nueva');
      const RP = rep(asg('X', 'X + 1'), 'X = Y'), s0 = { X: 1, Y: 3 }, d = big(RP, s0), tr = trace(RP, s0);
      const laps = tr.filter((t) => t.r === 'repeat').length;
      must(sameS(d.s, { X: 3, Y: 3 }) && sameS(tr[tr.length - 1].s, d.s) && laps === 2, 'repeat: paso pequeño y paso grande coinciden');
      const hd = [S.text(mono('repeat i until b'), { x: 150, y: 270, size: 40, color: C.hot }), S.text('ejecuta $i$ hasta que se cumpla $b$ (el cuerpo se ejecuta al menos una vez)', { x: 590, y: 270, size: 28, color: C.dim })];
      const sm = rule(S, '', M('⟨repeat i until b, s⟩ → ⟨i; if b then skip else repeat i until b, s⟩'), CX, 440, { size: 34, name: 'PASO PEQUEÑO: UNA REGLA', col: C.ok });
      const b1 = rule(S, M('⟨i, s⟩ ⇓ s′      ⟨b, s′⟩ ⇒ true'), M('⟨repeat i until b, s⟩ ⇓ s′'), 430, 680, { size: 31, name: 'PASO GRANDE: LA CONDICIÓN SE CUMPLE', col: C.afn });
      const b2 = rule(S, M('⟨i, s⟩ ⇓ s′     ⟨b, s′⟩ ⇒ false     ⟨repeat i until b, s′⟩ ⇓ s″'), M('⟨repeat i until b, s⟩ ⇓ s″'), 1290, 680, { size: 31, name: 'PASO GRANDE: NO SE CUMPLE', col: C.afn });
      const ex = [card(S, 150, 820, 1620, 150, C.hot), S.text(mono(`${cfg(RP, s0)} ⇓ ${showS(d.s)}`), { x: 190, y: 870, size: 31 }), S.text(`el cuerpo se ejecuta ${laps} veces; la condición se evalúa en el estado *posterior* al cuerpo`, { x: 190, y: 930, size: 26, color: C.dim })];
      film.say('Otro ejercicio habitual: añadir una instrucción nueva al lenguaje, y dar sus reglas. {a}Por ejemplo, un bucle que ejecuta el cuerpo hasta que se cumpla una condición; y, por tanto, al menos una vez.', { a: () => showAll(hd, 0.3) });
      film.say('En paso pequeño, {a}basta una regla que lo reescriba con instrucciones que ya existen: el cuerpo, y después un condicional, que o bien termina, o bien repite el bucle.', { a: () => showAll(sm, 0.2) });
      film.say('En paso grande hacen falta dos reglas. {a}Si, tras ejecutar el cuerpo, la condición es cierta, ese es el estado final. {b}Si es falsa, se vuelve a ejecutar el bucle desde el estado nuevo. Fíjate en que la condición se evalúa en el estado posterior al cuerpo.', { a: () => showAll(b1, 0.2), b: () => showAll(b2, 0.2) });
      film.say('Por ejemplo: {a}desde [x|equis] igual a uno, e [y|i griega] igual a tres, el cuerpo se ejecuta dos veces, y el bucle termina con [x|equis] igual a tres.', { a: () => showAll(ex, 0.3) }, { gap: 0.9 });
    }

    // ======================================================================
    // 10 · Semántica axiomática
    // ======================================================================
    film.chapter('Semántica axiomática', C.hot);
    {
      const S = film.scene('Ternas de Hoare');
      const parts = [['{P}', C.afd, 'precondición', 'restringe los\nestados de entrada'], ['S', C.ink, 'programa', ''], ['{Q}', C.ok, 'postcondición', 'describe los estados\nde salida deseados']];
      const xs = [520, 960, 1400];
      const T = parts.map(([s, col, n, d], i) => [S.text(mono(s), { x: xs[i], y: 350, size: 110, weight: 600, align: 'center', color: col }), S.text(n, { x: xs[i], y: 470, size: 34, weight: 600, align: 'center', color: col }), S.text(d, { x: xs[i], y: 530, size: 27, align: 'center', color: C.dim, lh: 1.35 })]);
      const cor = [card(S, 150, 650, 1620, 170, C.hot), tag(S, 'LA TERNA ES CORRECTA SI…', 190, 700, C.hot, { size: 22 }), S.text('siempre que el estado inicial satisface $P$, el estado final, tras ejecutar $S$, satisface $Q$', { x: 190, y: 765, size: 33 })];
      const ex = [S.text(mono('{y = 4}   x := y   {x = 4}'), { x: 330, y: 900, size: 38 }), S.text('✓', { x: 960, y: 900, size: 40, weight: 700, color: C.ok }),
        S.text(mono('{y ≤ x}   z := x; z := z + 1   {y < z}'), { x: 1060, y: 900, size: 30 }), S.text('✓', { x: 1730, y: 900, size: 40, weight: 700, color: C.ok })];
      must(implies('y = 4', pmd(asg('x', 'y'), 'x = 4')) && implies('y <= x', pmd(seq(asg('z', 'x'), asg('z', 'z + 1')), 'y < z')), 'ternas de ejemplo');
      film.say('La semántica axiomática no ejecuta el programa: razona sobre él con lógica. {a}Una terna de [Hoare|Jor] tiene tres partes: {b}una precondición, que restringe los estados de entrada; {c}el programa; {d}y una postcondición, que describe los estados de salida deseados.', {
        a: () => T.forEach((t, i) => t[0].show(0.5, i * 0.2)), b: () => { T[0][1].show(); T[0][2].show(0.5, 0.5); }, c: () => T[1][1].show(), d: () => { T[2][1].show(); T[2][2].show(0.5, 0.5); },
      });
      film.say('La terna es correcta si, {a}siempre que el estado inicial satisface la precondición, el estado final, tras ejecutar el programa, satisface la postcondición. {b}Estas dos ternas, por ejemplo, son correctas.', {
        a: () => showAll(cor, 0.25), b: () => { ex[0].show(); ex[1].show(0.4, 0.5); ex[2].show(0.5, 0.9); ex[3].show(0.4, 1.4); },
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('La precondición más débil');
      const def = S.text('$pmd(S, Q)$ describe los *estados iniciales* que garantizan que, tras ejecutar $S$, se cumple $Q$.', { x: 120, y: 265, size: 34 });
      const R = [['ASIGNACIÓN', M('pmd(x := a, Q) = Q[x ↦ a]'), 'sustituir $x$ por $a$ en $Q$'], ['SECUENCIA', M('pmd(i_1; i_2, Q) = pmd(i_1, pmd(i_2, Q))'), 'de atrás hacia delante'], ['CONDICIONAL', M('pmd(if b then i_1 else i_2, Q) = (b ∧ pmd(i_1, Q)) ∨ (¬b ∧ pmd(i_2, Q))'), '']]
        .map(([n, f, h], i) => { const y = 390 + i * 130; return [card(S, 120, y - 55, 1680, 110, C.hot), tag(S, n, 160, y, C.hot, { size: 22 }), S.text(f, { x: 430, y, size: i === 2 ? 34 : 38 }), S.text(h, { x: 1340, y, size: 27, color: C.dim })]; });
      const rec = [tag(S, '¿ES CORRECTA LA TERNA  {P} S {Q} ?', 160, 790, C.ok, { size: 24 }), S.text('1.   Calcular  $P′ = pmd(S, Q)$', { x: 200, y: 860, size: 36 }), S.text('2.   Comprobar que  $P ⇒ P′$', { x: 200, y: 930, size: 36 })];
      film.say('La herramienta de cálculo es la precondición más débil, de [Dijkstra|Déicstra]. {a}Describe el conjunto de estados iniciales que garantizan que, tras ejecutar el programa, se cumple la postcondición.', { a: () => def.show(0.6) });
      film.say('Se calcula con tres reglas. {a}Asignación: se sustituye, en la postcondición, la variable por la expresión asignada. {b}Secuencia: se empieza por la última instrucción, y lo que se obtiene sirve de postcondición para la anterior. {c}Condicional: la condición, junto con la precondición de la primera rama; o bien la condición negada, junto con la de la segunda.', {
        a: () => showAll(R[0], 0.2), b: () => showAll(R[1], 0.2), c: () => showAll(R[2], 0.2),
      });
      film.say('Y para comprobar que una terna es correcta, dos pasos: {a}calcular la precondición más débil; {b}y comprobar que la precondición dada la implica.', { start: () => rec[0].show(), a: () => rec[1].show(), b: () => rec[2].show() }, { gap: 0.9 });
    }
    {
      const S = film.scene('Ejemplo: una asignación');
      const prog = asg('x', 'x - 1'), Q = 'x >= 0', P = 'x = 1', w = pmd(prog, Q);
      must(showE(w) === 'x - 1 ≥ 0' && equiv(w, 'x >= 1') && implies(P, w), 'pmd(x := x - 1, x ≥ 0)');
      const tern = S.text(mono(`{${showE(parseE(P))}}   ${showI(prog)}   {${showE(parseE(Q))}}`), { x: CX, y: 300, size: 50, align: 'center' });
      const l = [
        S.text(mono(`pmd(${showI(prog)}, ${showE(parseE(Q))})`), { x: 250, y: 470, size: 38 }),
        S.text(mono(`= (${showE(parseE(Q))})[x ↦ x - 1]`), { x: 880, y: 470, size: 38, color: C.dim }),
        S.text(mono(`= ${showE(w)}`), { x: 880, y: 560, size: 38, color: C.hot }),
        S.text(mono('⇔ x ≥ 1'), { x: 880, y: 650, size: 38, color: C.hot }),
      ];
      const chk = [card(S, 250, 760, 1420, 140, C.ok), S.text(mono('x = 1  ⇒  x ≥ 1'), { x: 300, y: 830, size: 40 }), S.text('✓  la precondición implica la pmd: el programa es *correcto*', { x: 760, y: 830, size: 30, color: C.ok })];
      film.say('¿Es correcto este programa? {a}Tomamos la postcondición, [x|equis] mayor o igual que cero, {b}y sustituimos [x|equis] por [x|equis] menos uno. {c}Simplificando: [x|equis] mayor o igual que uno.', {
        start: () => tern.show(0.6), a: () => { l[0].show(); l[1].show(0.5, 1.2); }, b: () => l[2].show(), c: () => l[3].show(),
      });
      film.say('{a}La precondición dice que [x|equis] es igual a uno; y eso implica que es mayor o igual que uno. {b}El programa es correcto.', { a: () => { chk[0].show(); chk[1].show(0.5, 0.2); }, b: () => chk[2].show() }, { gap: 0.9 });
    }
    {
      const S = film.scene('Ejemplo: una secuencia, de abajo arriba');
      const is = [asg('t', 'x'), asg('x', 'y'), asg('y', 't')], Q = 'x = 1 and y = 0', P = 'x = 0 and y = 1 and z = 2';
      const P3 = pmd(is[2], Q), P2 = pmd(is[1], P3), P1 = pmd(is[0], P2);
      must(showE(P3) === 'x = 1 ∧ t = 0' && showE(P2) === 'y = 1 ∧ t = 0' && showE(P1) === 'y = 1 ∧ x = 0' && implies(P, P1) && showE(pmd(seq(...is), Q)) === showE(P1), 'pmd del intercambio');
      const X = 330, Y = [290, 385, 460, 535, 610, 685, 760, 855];
      const tP = S.text(mono(`{P} = {${showE(parseE(P))}}`), { x: X, y: Y[0], size: 34, color: C.afd });
      const tI = is.map((i, k) => S.text(mono(showI(i)), { x: X + 70, y: Y[2 + 2 * k], size: 36 }));
      const tA = [P1, P2, P3].map((p, k) => S.text(mono(`{${showE(p)}}`), { x: X, y: Y[1 + 2 * k], size: 32, color: C.hot }));
      const tQ = S.text(mono(`{Q} = {${showE(parseE(Q))}}`), { x: X, y: Y[7], size: 34, color: C.ok });
      const up = [arrow(S, 230, Y[7], 230, Y[1] - 10, C.hot, { lw: 4 }), S.text('de abajo\narriba', { x: 205, y: 600, size: 24, align: 'right', color: C.hot, lh: 1.3 })];
      const ex = [['P₃ = Q[y ↦ t]', 5], ['P₂ = P₃[x ↦ y]', 3], ['P₁ = P₂[t ↦ x]', 1]].map(([s, k]) => S.text(mono(s), { x: 1120, y: Y[k], size: 30, color: C.dim }));
      const chk = [card(S, 1080, 800, 720, 170, C.ok), S.text('$P ⇒ P_1$   ✓', { x: 1120, y: 855, size: 40, color: C.ok }), S.text('la terna es correcta', { x: 1120, y: 920, size: 28, color: C.dim })];
      film.say('Con varias instrucciones se trabaja de abajo arriba. Este programa intercambia los valores de [x|equis] y de [y|i griega]. {a}Partimos de la postcondición.', {
        start: () => { tP.show(); tI.forEach((t, i) => t.show(0.4, 0.4 + i * 0.25)); }, a: () => { tQ.show(0.5); tQ.flash(1.2); showAll(up, 0.3); },
      });
      film.say('{a}Última instrucción: sustituimos [y|i griega] por [t|te]. {b}Instrucción anterior: sustituimos [x|equis] por [y|i griega]. {c}Y en la primera, sustituimos [t|te] por [x|equis].', {
        a: () => { tI[2].flash(1.2); ex[0].show(0.4, 0.5); tA[2].show(0.5, 1.2); },
        b: () => { tI[1].flash(1.2); ex[1].show(0.4, 0.5); tA[1].show(0.5, 1.2); },
        c: () => { tI[0].flash(1.2); ex[2].show(0.4, 0.5); tA[0].show(0.5, 1.2); },
      });
      film.say('{a}La precondición más débil es: [y|i griega] igual a uno, y [x|equis] igual a cero. {b}La precondición dada la implica, así que la terna es correcta. {c}El error más frecuente es hacerlo de arriba abajo; y así no funciona.', {
        a: () => tA[0].flash(1.8), b: () => { tP.flash(1.4); showAll(chk, 0.3); }, c: () => up[0].flash(1.6),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Ejemplo: un condicional');
      const prog = ifte('x > 0', asg('y', 'x'), asg('x', '8')), Q = 'y = 0 and x = 1';
      const b1 = pmd(prog.i1, Q), b2 = pmd(prog.i2, Q), w = pmd(prog, Q);
      must(showE(b1) === 'x = 0 ∧ x = 1' && showE(b2) === 'y = 0 ∧ 8 = 1' && equiv(w, 'false'), 'pmd del condicional es false');
      const hd = [S.text(mono(showI(prog)), { x: 150, y: 280, size: 38 }), S.text(mono(`Q = (${showE(parseE(Q))})`), { x: 1200, y: 280, size: 34, color: C.ok })];
      const r1 = [tag(S, 'PRIMERA RAMA', 150, 400, C.afd, { size: 22 }), S.text(mono(`pmd(${showI(prog.i1)}, Q) = Q[y ↦ x] =`), { x: 150, y: 460, size: 32 }), S.text(mono(showE(b1)), { x: 990, y: 460, size: 34, color: C.hot })];
      const r2 = [tag(S, 'SEGUNDA RAMA', 150, 550, C.afd, { size: 22 }), S.text(mono(`pmd(${showI(prog.i2)}, Q) = Q[x ↦ 8] =`), { x: 150, y: 610, size: 32 }), S.text(mono(showE(b2)), { x: 990, y: 610, size: 34, color: C.hot })];
      const full = [tag(S, 'SE COMBINAN CON LA CONDICIÓN Y CON SU NEGACIÓN', 150, 710, C.hot, { size: 22 }), S.text(mono(showE(w)), { x: 150, y: 780, size: 36 })];
      const res = [card(S, 150, 850, 1620, 120, C.bad), S.text(mono('⇔ false'), { x: 190, y: 910, size: 40, color: C.bad }), S.text('las dos partes son imposibles: ningún estado inicial garantiza $Q$', { x: 520, y: 910, size: 30, color: C.dim })];
      film.say('Y ahora, un condicional. {a}En la primera rama, sustituimos [y|i griega] por [x|equis]: queda [x|equis] igual a cero, y [x|equis] igual a uno. {b}En la segunda rama, sustituimos [x|equis] por ocho: queda [y|i griega] igual a cero, y ocho igual a uno. {c}Las dos se combinan con la condición, y con su negación.', {
        start: () => showAll(hd, 0.3), a: () => showAll(r1, 0.5), b: () => showAll(r2, 0.5), c: () => showAll(full, 0.4),
      });
      film.say('{a}Las dos partes son imposibles, así que la precondición más débil es falso: ningún estado inicial garantiza esa postcondición.', { a: () => showAll(res, 0.3) }, { gap: 0.9 });
    }
    {
      const S = film.scene('Precondición más débil: casos de test');
      const A = asg('x', 'x + y'), wa = pmd(A, 'y = 0');
      const B = seq(asg('x', 'x + 1'), asg('y', 'x + y')), wb = pmd(B, 'y > 5');
      const Cm = masg(['x', 'y'], ['1', 'x + 1']), wc = pmd(Cm, 'x > 0 and y >= 1');
      must(showE(wa) === 'y = 0' && showE(wb) === 'x + 1 + y > 5' && equiv(wb, 'x + y > 4') && showE(wc) === '1 > 0 ∧ x + 1 ≥ 1' && equiv(wc, 'x >= 0'), 'pmd de los casos de test');
      must(implies('y = 1', pmd(seq(asg('t', 'x'), asg('x', 'y'), asg('y', 't')), 'x > 0')), 'test del intercambio con Q: x > 0');
      const rows = [[showI(A), 'y = 0', showE(wa), '', '`x` no aparece en $Q$: la sustitución no cambia nada'],
        [showI(B), 'y > 5', showE(wb), '⇔  x + y > 4', 'primero la última instrucción; después, la primera'],
        [showI(Cm), 'x > 0 ∧ y ≥ 1', showE(wc), '⇔  x ≥ 0', 'asignación múltiple: todas las sustituciones *a la vez*']].map(([p, q, w, simp, note], i) => {
        const y = 310 + i * 200;
        return { bg: card(S, 120, y - 70, 1680, 170, C.hot), p: S.text(mono(`${p}    {${q}}`), { x: 160, y: y - 20, size: 30 }), w: S.text(mono(`pmd = ${w}`), { x: 960, y: y - 20, size: 30, color: C.hot }),
          s: S.text(mono(simp), { x: 1480, y: y - 20, size: 30, color: C.ok }), n: S.text(note, { x: 160, y: y + 45, size: 26, color: C.dim }) };
      });
      const d43 = S.text('$pmd(S, Q)$: los *estados iniciales* que garantizan que $S$ termina en un estado que satisface $Q$', { x: CX, y: 935, size: 29, align: 'center', color: C.hot });
      film.say('Tres casos que salen en los test. {a}Si la variable asignada no aparece en la postcondición, la sustitución no cambia nada: {b}la precondición más débil es la propia postcondición.', {
        a: () => { rows[0].bg.show(); rows[0].p.show(0.5, 0.2); rows[0].n.show(0.5, 0.8); }, b: () => rows[0].w.show(),
      });
      film.say('{a}En una secuencia, primero la última instrucción: [y|i griega] se sustituye por [x|equis] más [y|i griega]. {b}Después, [x|equis] se sustituye por [x|equis] más uno. {c}El resultado, simplificado: [x|equis] más [y|i griega], mayor que cuatro.', {
        a: () => { rows[1].bg.show(); rows[1].p.show(0.5, 0.2); rows[1].n.show(0.5, 0.8); }, b: () => rows[1].w.show(), c: () => rows[1].s.show(),
      });
      film.say('{a}Y en la asignación múltiple, todas las sustituciones se hacen a la vez. [x|Equis] se cambia por uno; e [y|i griega], por [x|equis] más uno, con la [x|equis] original. {b}Simplificando, queda [x|equis] mayor o igual que cero.', {
        a: () => { rows[2].bg.show(); rows[2].p.show(0.5, 0.2); rows[2].n.show(0.5, 0.8); rows[2].w.show(0.5, 3.5); }, b: () => rows[2].s.show(),
      });
      film.say('Y la definición, que también se pregunta: {a}la precondición más débil describe los estados iniciales que garantizan que el programa termina en un estado que satisface la postcondición.', { a: () => d43.show(0.6) }, { gap: 0.9 });
    }

    // ======================================================================
    // 11 · Equivalencia e implementación
    // ======================================================================
    film.chapter('Equivalencia e implementación', C.afd);
    {
      const S = film.scene('Equivalencia de programas');
      const Pa = seq(asg('x', '1'), asg('x', '2')), Pb = asg('x', '2'), ta = trace(Pa, {}), tb = trace(Pb, {});
      must(sameS(big(Pa, {}).s, big(Pb, {}).s) && ta.length === 4 && tb.length === 2, 'x := 1; x := 2 frente a x := 2');
      const def = S.text('$P ≡_S P′$     si y solo si     $S(P) = S(P′)$', { x: CX, y: 270, size: 46, align: 'center' });
      const chain = (t) => t.map((c) => cfg(c.i, c.s)).join(' → ');
      const mk = (name, prog, t, y) => ({ n: S.text(name, { x: 150, y, size: 40, color: C.hot }), p: S.text(mono(showI(prog)), { x: 250, y, size: 36 }),
        b: [S.text('paso grande:', { x: 720, y, size: 26, color: C.afn }), S.text(mono(showS(t[t.length - 1].s)), { x: 900, y, size: 34, color: C.afn })],
        s: [S.text('paso pequeño:', { x: 250, y: y + 62, size: 26, color: C.ok }), S.text(mono(chain(t)), { x: 450, y: y + 62, size: 23, color: C.ok })] });
      const A = mk('$P$', Pa, ta, 400), B = mk('$P′$', Pb, tb, 570);
      const v1 = pill(S, '$P ≡_{big} P′$   ✓  mismo estado final', 170, 760, C.afn, { size: 32 }), v2 = pill(S, '$P ≢_{small} P′$   ✗  trazas distintas', 990, 760, C.ok, { size: 32 });
      const n = bullets(S, ['Paso grande solo mira el *estado final*; paso pequeño mira *todo el camino*', 'Por eso, solo el paso pequeño distingue cuál de dos programas da menos pasos: la *eficiencia*'], 150, 870, { size: 29, gap: 64 });
      film.say('Con una semántica podemos decidir si dos programas son equivalentes: {a}lo son, respecto a esa semántica, si les asigna el mismo significado.', { a: () => def.show(0.6) });
      film.say('Compara estos dos programas. {a}En paso grande, los dos terminan en el mismo estado: [x|equis] igual a dos. Son equivalentes. {b}En paso pequeño, sus trazas son distintas: no son equivalentes.', {
        start: () => { A.n.show(); A.p.show(0.4, 0.2); B.n.show(0.4, 0.5); B.p.show(0.4, 0.7); },
        a: () => { showAll(A.b, 0.2); B.b.forEach((o) => o.show(0.4, 0.5)); v1.show(0.6, 3.4); },
        b: () => { showAll(A.s, 0.2); B.s.forEach((o) => o.show(0.4, 0.6)); v2.show(0.6, 2.6); },
      });
      film.say('La regla práctica: {a}el paso grande solo mira el estado final, y el paso pequeño mira todo el camino. {b}Por eso, solo el paso pequeño puede distinguir cuál de dos programas da menos pasos; es decir, cuál es más eficiente.', { a: () => showAll(n[0]), b: () => showAll(n[1]) }, { gap: 0.9 });
    }
    {
      const S = film.scene('Equivalencia: dos casos de test');
      const A1 = seq(asg('x', '1'), asg('x', '2'), asg('x', '3')), A2 = seq(asg('x', '3'), whl('x > 5', seq(asg('x', '1'), asg('x', '2'))));
      const B1 = seq(asg('x', '0'), ifte('x > 0', asg('y', '10'), asg('y', '5'))), B2 = seq(asg('x', '0'), asg('x', 'x + 5'), asg('y', 'x'));
      const f = (p) => big(p, {}).s;
      must(sameS(f(A1), f(A2)) && f(A1).x === 3 && !sameS(f(B1), f(B2)) && f(B1).x === 0 && f(B1).y === 5 && f(B2).x === 5 && f(B2).y === 5, 'casos de equivalencia');
      const mk = (y, p1, p2, col) => ({ bg: card(S, 120, y - 70, 1680, 300, col),
        l: [S.text(mono(showI(p1)), { x: 160, y, size: 29 }), S.text(mono(showI(p2)), { x: 160, y: y + 70, size: 29 })],
        r: [S.text(mono('⇓ ' + showS(f(p1))), { x: 1260, y, size: 30, color: C.hot }), S.text(mono('⇓ ' + showS(f(p2))), { x: 1260, y: y + 70, size: 30, color: C.hot })] });
      const c1 = mk(320, A1, A2, C.afn), c2 = mk(660, B1, B2, C.bad);
      const v1 = S.text('Mismo estado final: equivalentes en *paso grande*.  Trazas distintas: no lo son en *paso pequeño*.', { x: 160, y: 480, size: 28, color: C.afn });
      const v2 = S.text('Estados finales distintos: no son equivalentes en *ninguna* de las dos semánticas.', { x: 160, y: 820, size: 28, color: C.bad });
      film.say('Dos casos de test. {a}Aquí, el bucle del segundo programa no llega a ejecutarse, y los dos terminan con [x|equis] igual a tres: {b}son equivalentes en paso grande, pero no en paso pequeño.', {
        a: () => { c1.bg.show(); showAll(c1.l, 0.3); c1.r.forEach((o, i) => o.show(0.4, 3.0 + i * 0.4)); }, b: () => v1.show(0.6),
      });
      film.say('{a}Y aquí, los estados finales son distintos: en uno, [x|equis] vale cero; y en el otro, cinco. {b}No son equivalentes en ninguna de las dos semánticas.', {
        a: () => { c2.bg.show(); showAll(c2.l, 0.3); c2.r.forEach((o, i) => o.show(0.4, 1.4 + i * 0.4)); }, b: () => v2.show(0.6),
      }, { gap: 0.9 });
    }
    {
      const S = film.scene('Implementación: compilar o interpretar');
      // diagrama de flujo en una línea: texto → [caja] → texto
      const flow = (x, y, a, b, c2, col) => {
        const ta = S.text(a, { x: x + 85, y: y - (a.includes('\n') ? 16 : 0), size: 23, align: 'center', color: C.hot, lh: 1.4 });
        const bx = box(S, b, x + 270, y, 170, 70, col, { size: 22 });
        const tc = S.text(c2, { x: x + 462, y, size: c2.length > 8 ? 21 : 23, align: 'center', color: C.hot });
        const a1 = arrow(S, x + 150, y, x + 180, y, C.dim, { lw: 2.5 }), a2 = arrow(S, x + 360, y, x + 395, y, C.dim, { lw: 2.5 });
        return { show(d = 0) { ta.show(0.4, d); a1.show(0.3, d + 0.3); bx.show(0.4, d + 0.4); a2.show(0.3, d + 0.8); tc.show(0.4, d + 1.0); } };
      };
      const X = [120, 690, 1260];
      const p = [panel(S, X[0], 250, 540, 560, C.afd, 'COMPILADO'), panel(S, X[1], 250, 540, 560, ORA, 'INTERPRETADO'), panel(S, X[2], 250, 540, 560, C.ok, 'MIXTO')];
      const f1 = flow(X[0] + 10, 400, 'fuente', 'Compilador', 'objeto', C.afd), f2 = flow(X[0] + 10, 530, 'entrada', 'Programa\nobjeto', 'salida', C.afd);
      const f3 = flow(X[1] + 10, 465, 'fuente\nentrada', 'Intérprete', 'salida', ORA);
      const f4 = flow(X[2] + 10, 400, 'fuente', 'Traductor', 'intermedio', C.ok), f5 = flow(X[2] + 10, 530, 'intermedio\nentrada', 'Máquina\nvirtual', 'salida', C.ok);
      const ex = [S.text('C, C++, Fortran, Ada', { x: X[0] + 270, y: 720, size: 27, align: 'center', color: C.afd }), S.text('Lisp, ML, Smalltalk, Perl', { x: X[1] + 270, y: 720, size: 27, align: 'center', color: ORA }),
        S.text('Pascal (P-code), Prolog (WAM),\nJava (bytecode)', { x: X[2] + 270, y: 700, size: 27, align: 'center', color: C.ok, lh: 1.4 })];
      const jvm = S.text('Java: el compilador genera *bytecode*, el mismo para todas las plataformas;\ncada plataforma tiene su máquina virtual, que lo interpreta → *portabilidad*', { x: CX, y: 880, size: 30, align: 'center', lh: 1.45 });
      film.say('Por último, cómo se implementa un lenguaje. {a}Un compilador traduce el programa fuente a un programa objeto; {b}y es ese programa objeto el que, después, recibe los datos de entrada y produce la salida. {c}Un intérprete, en cambio, recibe a la vez el programa fuente y los datos de entrada, y produce directamente la salida.', {
        a: () => { showAll(p[0]); f1.show(0.3); }, b: () => f2.show(), c: () => { showAll(p[1]); f3.show(0.3); },
      });
      film.say('{a}Lo más común es la implementación mixta: primero se traduce el programa a un código intermedio, {b}y después ese código se interpreta en una máquina virtual. {c}Es el caso de Java: el compilador genera un código intermedio, el [bytecode|báit coud], y la máquina virtual de cada plataforma lo interpreta. Eso es lo que lo hace portable.', {
        a: () => { showAll(p[2]); f4.show(0.3); }, b: () => f5.show(), c: () => jvm.show(0.6),
      });
      film.say('Ejemplos para memorizar. {a}Lenguajes compilados: C, Fortran y Ada. {b}Interpretados: Lisp y Perl. {c}Y mixtos: Pascal, Prolog y Java.', { a: () => ex[0].show(), b: () => ex[1].show(), c: () => ex[2].show() }, { gap: 0.9 });
    }

    // ======================================================================
    // 12 · Resumen
    // ======================================================================
    film.chapter('Resumen', C.hot);
    {
      const S = film.scene('Resumen para el examen');
      const items = [
        ['Polimorfismo', '*Ad hoc*: sobrecarga y coerción.  *Universal*: genericidad e inclusión', C.afn],
        ['Parámetros', 'Por valor se copia; por referencia se comparte; por necesidad, solo si se usa', TEA],
        ['Ámbito estático', 'Se mira dónde está escrito el código, no quién llama a quién', TEA],
        ['Paradigmas', 'Imperativo: *cómo*, con efectos laterales.  Declarativo: *qué*, con transparencia referencial', C.lam],
        ['Errores', 'Léxico, sintáctico y semántico: en compilación.  División por cero: semántica dinámica', C.afd],
        ['Tres flechas', '$⇒$ da un valor;   $→$ da una configuración;   $⇓$ da un estado', C.ok],
        ['Precondición más débil', 'Sustituir, de abajo arriba.  La terna es correcta si $P ⇒ pmd(S, Q)$', C.hot],
        ['Equivalencia', 'Paso grande: el estado final.  Paso pequeño: la traza completa', C.afd],
      ].map(([t, d, col], i) => {
        const y = 270 + i * 90;
        return [S.text(String(i + 1), { x: 165, y, size: 28, weight: 700, align: 'center', color: col, pill: col }), S.text(t, { x: 230, y, size: 31, weight: 700, color: col }), S.text(d, { x: 640, y, size: 28 })];
      });
      film.say('En resumen, ocho ideas para el examen. {a}Uno: el polimorfismo ad hoc es sobrecarga y coerción; el universal, genericidad e inclusión. {b}Dos: por valor se copia, por referencia se comparte, y por necesidad solo se evalúa lo que se usa. {c}Tres: con alcance estático se mira dónde está escrito el código. {d}Cuatro: el imperativo dice cómo, y tiene efectos laterales; el declarativo dice qué, y tiene transparencia referencial.', {
        a: () => showAll(items[0], 0.15), b: () => showAll(items[1], 0.15), c: () => showAll(items[2], 0.15), d: () => showAll(items[3], 0.15),
      });
      film.say('{a}Cinco: los errores léxicos, sintácticos y semánticos se detectan al compilar; una división por cero, solo al ejecutar. {b}Seis: la flecha doble da un valor; la simple, una configuración; y la flecha hacia abajo, un estado. {c}Siete: la precondición más débil se calcula sustituyendo, de abajo arriba. {d}Y ocho: el paso grande compara estados finales; el paso pequeño, trazas completas.', {
        a: () => showAll(items[4], 0.15), b: () => showAll(items[5], 0.15), c: () => showAll(items[6], 0.15), d: () => showAll(items[7], 0.15),
      });
      film.say('Con esto tienes los temas uno y dos. Ahora, a practicar con los ejercicios.', null, { gap: 1.0 });
    }

    return film.finish();
  };
});
