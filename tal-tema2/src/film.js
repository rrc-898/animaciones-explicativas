// Guion y puesta en escena del Tema 2 de TAL: Autómatas finitos.
// build(Engine, duraciones) devuelve la película ya temporizada con la locución.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.buildFilm = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return function build(E, DUR, WORDS) {
    const { C, W } = E;
    const film = new E.Film(DUR, WORDS);
    const CX = W / 2;

    // ======================================================================
    // Autómatas del tema (los mismos ejemplos de las transparencias)
    // ======================================================================
    const AFD = {
      states: { q0: { x: 0, y: 0, initial: true }, q1: { x: 1, y: 0, final: true }, q2: { x: 2, y: 0, final: true } },
      edges: [['q0', 'q0', 'a'], ['q0', 'q1', 'b'], ['q1', 'q1', 'b'], ['q1', 'q2', 'a'], ['q2', 'q2', 'a, b']],
    };
    const AFN = {
      states: { q0: { x: 0, y: 0, initial: true, final: true }, q1: { x: 1, y: 0, final: true }, q2: { x: 2, y: 0, final: true } },
      edges: [['q0', 'q0', 'a'], ['q0', 'q1', 'a, b'], ['q1', 'q1', 'b'], ['q1', 'q2', 'b, c'], ['q2', 'q2', 'c'],
              ['q0', 'q2', 'a, b, c', { bend: 0.72 }]],
    };
    const LAF = {
      states: { q0: { x: 0, y: 0, initial: true, final: true }, q1: { x: 1, y: 0 }, q2: { x: 2, y: 0 }, q3: { x: 1, y: 0.82 } },
      edges: [['q0', 'q1', 'λ', { lam: 1 }], ['q1', 'q2', 'λ', { lam: 1, bend: -0.17 }], ['q2', 'q1', '0', { bend: -0.17 }],
              ['q2', 'q2', '1'], ['q1', 'q3', '1'], ['q3', 'q0', 'λ', { lam: 1 }], ['q3', 'q3', '1', { loop: 90 }]],
    };

    const lbl = (id) => `$${id[0]}_${id.slice(1)}$`;
    const fmt = (set) => (set.length ? `$\{${set.map((q) => `${q[0]}_${q.slice(1)}`).join(', ')}\}$` : '$∅$');
    const key = (set) => set.join(',');

    // Crea nodos y arcos de un autómata en la escena; k = separación entre estados en px.
    function automaton(S, spec, ox, oy, k, o = {}) {
      const nodes = {}, edges = [], delta = {}, ids = Object.keys(spec.states);
      for (const id of ids) {
        const s = spec.states[id];
        nodes[id] = S.node(s.label || lbl(id), { x: ox + s.x * k, y: oy + s.y * k, initial: s.initial && !o.bare, final: s.final && !o.bare,
          color: o.color, r: o.r, size: o.size, initAng: s.initAng });
        delta[id] = {};
      }
      for (const [a, b, lab, eo = {}] of spec.edges) {
        const e = S.edge(nodes[a], nodes[b], lab, { ...eo, bend: (eo.bend || 0) * k, color: eo.lam ? C.lam : undefined, size: o.esize });
        e.from = a; e.dest = b; e.syms = lab.split(',').map((s) => s.trim()); edges.push(e);
        for (const s of e.syms) (delta[a][s] || (delta[a][s] = [])).push(b);
      }
      const sort = (set) => ids.filter((q) => set.includes(q));
      const A = {
        nodes, edges, delta, ids, spec,
        finals: ids.filter((q) => spec.states[q].final),
        edge: (a, b) => edges.find((e) => e.from === a && e.dest === b),
        step: (set, sym) => sort(set.flatMap((p) => delta[p][sym] || [])),
        closure(set) { const seen = [...set]; for (let i = 0; i < seen.length; i++) for (const q of delta[seen[i]]['λ'] || []) if (!seen.includes(q)) seen.push(q); return sort(seen); },
        show(stagger = 0.12) {
          ids.forEach((id, i) => nodes[id].show(0.5, i * stagger));
          edges.forEach((e, i) => e.show(0.6, ids.length * stagger + i * stagger * 0.8));
        },
        // visible desde el primer fotograma de la escena
        preset() { for (const id of ids) { nodes[id].p.alpha = 1; nodes[id].p.scale = 1; } for (const e of edges) { e.p.alpha = 1; e.p.draw = 1; } },
        active(set, delay = 0) { for (const id of ids) set.includes(id) ? nodes[id].on(0.3, delay) : nodes[id].off(0.3, delay); },
        // dispara todos los arcos con símbolo sym que salen de los estados de set
        fire(set, sym, dur = 0.6) { for (const e of edges) if (set.includes(e.from) && e.syms.includes(sym)) e.fire(dur); },
      };
      return A;
    }

    // Construcción de subconjuntos (con clausura si el autómata tiene λ)
    function subsets(A, syms, useCl) {
      const cl = (s) => (useCl ? A.closure(s) : s);
      const rows = [{ set: cl([A.ids[0]]), to: {} }];
      for (let i = 0; i < rows.length; i++) for (const a of syms) {
        const dst = cl(A.step(rows[i].set, a)); rows[i].to[a] = dst;
        if (dst.length && !rows.some((r) => key(r.set) === key(dst))) rows.push({ set: dst, to: {} });
      }
      return rows;
    }
    const must = (cond, msg) => { if (!cond) throw new Error('Comprobación fallida: ' + msg); };

    // ---------- piezas reutilizables ----------
    function table(S, o) {
      const xs = [o.x]; o.cols.forEach((w) => xs.push(xs[xs.length - 1] + w));
      const size = o.size || 34, cy = (r) => o.y + (r + 1) * o.rowH, nR = o.rows.length;
      const T = { hl: [], cells: [], head: [], xs, cy };
      o.rows.forEach((row, r) => { T.hl[r] = row.map((_, c) => S.rect({ x: xs[c] + 8, y: cy(r) - o.rowH / 2 + 8, w: o.cols[c] - 16, h: o.rowH - 16, r: 14, fill: C.hot, fa: 0.16, stroke: C.hot, sa: 0.85, lw: 2.5 })); });
      T.hline = S.line({ x1: xs[0], y1: o.y + o.rowH / 2, x2: xs[xs.length - 1], y2: o.y + o.rowH / 2, color: C.faint, lw: 2 });
      T.vline = S.line({ x1: xs[o.vline], y1: o.y - o.rowH / 2 + 12, x2: xs[o.vline], y2: cy(nR - 1) + o.rowH / 2 - 8, color: C.faint, lw: 2 });
      T.head = o.head.map((h, c) => S.text(h, { x: xs[c] + o.cols[c] / 2, y: o.y, size, align: 'center', color: o.headColor || C.dim, rise: false }));
      o.rows.forEach((row, r) => { T.cells[r] = row.map((s, c) => S.text(s, { x: xs[c] + o.cols[c] / 2, y: cy(r), size, align: 'center', color: c < o.vline ? (o.stateColor || C.ink) : C.ink })); });
      T.showHead = () => { T.head.forEach((h, i) => h.show(0.4, i * 0.06)); T.hline.show(0.6); T.vline.show(0.6, 0.1); };
      T.mark = (r, c, hold = 1.0, delay = 0) => { T.hl[r][c].to({ alpha: 1 }, 0.25, { delay }); T.hl[r][c].to({ alpha: 0 }, 0.4, { delay: delay + 0.25 + hold }); };
      return T;
    }

    function tape(S, word, cx, y, cell = 78) {
      const x0 = cx - (word.length * cell) / 2, T = { n: word.length };
      T.boxes = [...word].map((_, i) => S.rect({ x: x0 + i * cell + 3, y: y - cell / 2 + 3, w: cell - 6, h: cell - 6, r: 12, fill: C.panel, fa: 0.9, stroke: C.line, sa: 1 }));
      T.syms = [...word].map((ch, i) => S.text(`$${ch}$`, { x: x0 + (i + 0.5) * cell, y, size: 44, align: 'center', rise: false }));
      T.head = S.rect({ x: x0, y: y - cell / 2, w: cell, h: cell, r: 14, fill: C.hot, fa: 0.13, stroke: C.hot, sa: 1, lw: 4 });
      T.show = (d = 0) => { T.boxes.forEach((b, i) => b.show(0.4, d + i * 0.07)); T.syms.forEach((s, i) => s.show(0.4, d + i * 0.07)); T.head.show(0.4, d + 0.3); };
      T.step = (i, d = 0) => {
        if (i > 0) T.syms[i - 1].dim(0.35, 0.3, d);
        if (i < T.n) T.head.to({ x: x0 + i * cell }, 0.4, { delay: d }); else T.head.hide(0.3, d);
      };
      T.hide = () => [...T.boxes, ...T.syms, T.head].forEach((o) => o.hide(0.3));
      return T;
    }

    // un paso determinista: ilumina el arco, mueve la marca y avanza la cinta
    function runStep(A, tp, cur, sym, i) {
      const nxt = A.delta[cur][sym][0];
      A.edge(cur, nxt).fire(0.55);
      A.nodes[cur].off(0.2); A.nodes[nxt].on(0.25, 0.45);
      if (tp) tp.step(i + 1, 0.3);
      return nxt;
    }
    const card = (S, x, y, w, h, col) => S.rect({ x, y, w, h, r: 24, fill: C.panel, fa: 0.82, stroke: col, sa: 0.55, lw: 2 });
    const showAll = (list, stagger = 0.1, dur = 0.5) => list.forEach((o, i) => o.show(dur, i * stagger));

    // ======================================================================
    // 0 · Portada
    // ======================================================================
    film.chapter('Introducción', C.dim);
    {
      const S = film.scene();
      const kick = S.text('TEORÍA DE AUTÓMATAS Y LENGUAJES  ·  TEMA 2', { x: CX, y: 300, size: 28, weight: 600, align: 'center', color: C.afd, track: 6 });
      const title = S.text('Autómatas finitos', { x: CX, y: 430, size: 136, weight: 700, align: 'center' });
      const sub = S.text('Deterministas, no deterministas y con transiciones λ', { x: CX, y: 560, size: 40, align: 'center', color: C.dim });
      const A = automaton(S, AFD, CX - 340, 800, 340);
      const verdict = S.text('¿$x ∈ L$?', { x: CX + 610, y: 800, size: 46, align: 'center', color: C.hot, pill: C.hot });
      kick.show(0.7); title.show(0.9, 0.25); sub.show(0.8, 0.7);
      film.at(1.0, () => A.show(0.1));
      film.say('Tema dos: autómatas finitos.', null, { gap: 0.5 });
      film.say('Son las máquinas más sencillas capaces de responder a una pregunta: {a}dada una palabra, ¿pertenece, o no, a un lenguaje?', {
        start: () => { let q = 'q0'; A.nodes.q0.on(); 'aba'.split('').forEach((s, i) => film.at(0.5 + i * 0.95, () => { q = runStep(A, null, q, s, i); })); },
        a: () => verdict.show(0.6),
      }, { gap: 0.7 });
    }

    // ---------- índice ----------
    {
      const S = film.scene('Tres modelos, una misma potencia');
      const xs = [150, 710, 1270], y = 300, w = 500, h = 400;
      const data = [
        ['AFD', C.afd, 'Autómata finito\ndeterminista', 'Un solo camino posible\npara cada palabra.'],
        ['AFN', C.afn, 'Autómata finito\nno determinista', 'Varios caminos posibles\na la vez.'],
        ['λ-AF', C.lam, 'Autómata finito con\ntransiciones vacías', 'Puede cambiar de estado\nsin leer ningún símbolo.'],
      ];
      const cards = data.map(([tag, col, name, desc], i) => {
        const r = card(S, xs[i], y, w, h, col);
        const t = S.text(tag, { x: xs[i] + 44, y: y + 70, size: 54, weight: 700, color: col });
        const n = S.text(name, { x: xs[i] + 44, y: y + 160, size: 36, weight: 600, lh: 1.3 });
        const d = S.text(desc, { x: xs[i] + 44, y: y + 290, size: 30, color: C.dim, lh: 1.4 });
        return [r, t, n, d];
      });
      const eq = [S.text('$≡$', { x: 680, y: y + h / 2, size: 72, align: 'center', color: C.hot }), S.text('$≡$', { x: 1240, y: y + h / 2, size: 72, align: 'center', color: C.hot })];
      const moral = S.text('Los tres reconocen exactamente los mismos lenguajes', { x: CX, y: 830, size: 40, weight: 600, align: 'center', color: C.hot, pill: C.hot });
      film.say('Vamos a ver tres modelos. {a}El autómata finito determinista. {b}El no determinista. {c}Y el autómata con transiciones vacías, o transiciones lambda.', {
        a: () => showAll(cards[0]), b: () => showAll(cards[1]), c: () => showAll(cards[2]),
      });
      film.say('Y la idea más importante del tema: {a}aunque cada uno parece más potente que el anterior, los tres reconocen exactamente los mismos lenguajes.', {
        a: () => { eq[0].show(0.5); eq[1].show(0.5, 0.25); moral.show(0.6, 0.6); },
      }, { gap: 0.8 });
    }

    // ======================================================================
    // 1 · AFD
    // ======================================================================
    film.chapter('AFD', C.afd);
    {
      const S = film.scene('Autómata finito determinista (AFD)');
      const A = automaton(S, AFD, 560, 600, 400);
      const tp = tape(S, 'aab', CX, 340);
      const res = S.text('$aab$  ✓  aceptada', { x: CX, y: 880, size: 44, weight: 600, align: 'center', color: C.ok, pill: C.ok });
      film.say('Empecemos por el autómata finito determinista. {a}Es una máquina con un número finito de estados, {b}unidos por transiciones etiquetadas con símbolos.', {
        a: () => A.ids.forEach((id, i) => A.nodes[id].show(0.5, i * 0.15)),
        b: () => A.edges.forEach((e, i) => e.show(0.6, i * 0.12)),
      });
      let q = 'q0', runEnd = 0;
      film.say('Funciona así: {a}arranca en el estado inicial, {b}lee la palabra símbolo a símbolo, {c}y con cada símbolo sigue el arco correspondiente.', {
        a: () => A.nodes.q0.on(),
        b: () => tp.show(),
        c: () => { runEnd = film.t + 3.2; 'aab'.split('').forEach((s, i) => film.at(i * 1.0, () => { q = runStep(A, tp, q, s, i); })); },
      });
      film.t = Math.max(film.t, runEnd);
      film.say('Si al terminar está en un estado final, {a}los que se dibujan con doble círculo, {b}la palabra se acepta. Si no, se rechaza.', {
        a: () => { A.nodes.q1.set({ tint: C.ok }); A.nodes.q2.set({ tint: C.ok }); A.nodes.q2.flash(1.2); },
        b: () => res.show(0.6),
      }, { gap: 0.7 });
    }

    // ---------- definición formal ----------
    {
      const S = film.scene('La definición formal');
      const A = automaton(S, AFD, 1130, 560, 290);
      A.preset();
      // quíntupla, pieza a pieza para poder iluminarlas
      const parts = ['$A = ($', '$Q$', '$, $', '$Σ$', '$, $', '$δ$', '$, $', '$q_0$', '$, $', '$F$', '$)$'];
      let x = 120; const tup = parts.map((p) => { const t = S.text(p, { x, y: 320, size: 88, rise: false }); x += t.w; return t; });
      const [tQ, tS, tD, tq, tF] = [1, 3, 5, 7, 9].map((i) => tup[i]);
      const rows = [
        ['$Q$', 'conjunto finito de estados'],
        ['$Σ$', 'alfabeto: conjunto finito de símbolos'],
        ['$δ : Q × Σ → Q$', 'función de transición'],
        ['$q_0 ∈ Q$', 'estado inicial'],
        ['$F ⊆ Q$', 'conjunto de estados finales'],
      ].map(([a, b], i) => [S.text(a, { x: 120, y: 470 + i * 84, size: 44, color: C.afd }), S.text(b, { x: 440, y: 470 + i * 84, size: 34, color: C.dim })]);
      const n1 = S.text('$δ$ parcial: puede faltar alguna transición', { x: 1130 - 46, y: 800, size: 32, color: C.dim });
      const n2 = S.text('$δ$ total: autómata *completo*', { x: 1130 - 46, y: 870, size: 32, color: C.ink });
      const lit = (t) => t.to({ color: C.afd }, 0.3);
      film.say('Formalmente, un autómata determinista es una quíntupla. {Q}[Q|Cu], un conjunto finito de estados. {S}Sigma, el alfabeto. {d}Delta, la función de transición: dado un estado y un símbolo, indica a qué estado se pasa. {q}[q₀|Cu cero], el estado inicial. {F}Y [F|efe], el conjunto de estados finales.', {
        start: () => showAll(tup, 0.04, 0.5),
        Q: () => { lit(tQ); showAll(rows[0]); A.ids.forEach((id) => A.nodes[id].flash(0.9)); },
        S: () => { lit(tS); showAll(rows[1]); A.edges.forEach((e) => e.flash(0.9)); },
        d: () => { lit(tD); showAll(rows[2]); film.at(0.8, () => { A.nodes.q1.flash(1.4); A.edge('q1', 'q2').fire(0.8, 0.5); A.nodes.q2.flash(0.8, 1.3); }); },
        q: () => { lit(tq); showAll(rows[3]); A.nodes.q0.flash(1.1); },
        F: () => { lit(tF); showAll(rows[4]); A.nodes.q1.flash(1.4); A.nodes.q2.flash(1.4); },
      });
      film.say('Determinista quiere decir que, para cada estado y cada símbolo, hay como mucho un destino. {a}Delta puede ser parcial: si falta una transición, el autómata se bloquea y la palabra se rechaza. {b}Y si está definida en todos los casos, se dice que el autómata es completo.', {
        a: () => n1.show(), b: () => n2.show(),
      }, { gap: 0.7 });
    }

    // ---------- representación ----------
    {
      const S = film.scene('Dos formas de representarlo');
      const A = automaton(S, AFD, 1130, 520, 290, { bare: true });
      const T = table(S, { x: 150, y: 340, cols: [90, 150, 170, 170], rowH: 100, vline: 2, size: 42,
        head: ['', '', '$a$', '$b$'],
        rows: [['→', '$q_0$', '$q_0$', '$q_1$'], ['←', '$q_1$', '$q_2$', '$q_1$'], ['←', '$q_2$', '$q_2$', '$q_2$']] });
      const f = S.text('$δ(q_1, a) = q_2$', { x: 440, y: 850, size: 60, align: 'center', color: C.hot });
      film.say('Un autómata se puede representar de dos formas. {t}La primera, una tabla de transiciones: una fila por estado, una columna por símbolo, {c}y en cada celda, el estado de destino. {m}Una flecha hacia la derecha señala el inicial, y una hacia la izquierda, los finales.', {
        t: () => { T.showHead(); T.cells.forEach((r, i) => r[1].show(0.4, 0.3 + i * 0.12)); },
        c: () => T.cells.forEach((r, i) => { r[2].show(0.4, i * 0.2); r[3].show(0.4, 0.1 + i * 0.2); }),
        m: () => { T.cells[0][0].to({ alpha: 1, dy: 0, color: C.hot }, 0.4); T.cells[1][0].to({ alpha: 1, dy: 0, color: C.hot }, 0.4, { delay: 2.0 }); T.cells[2][0].to({ alpha: 1, dy: 0, color: C.hot }, 0.4, { delay: 2.15 }); },
      });
      film.say('La segunda, un diagrama: {n}cada estado es un nodo; {e}cada transición, un arco con su símbolo; {i}el inicial lleva una flecha de entrada, {f}y los finales, doble círculo.', {
        n: () => A.ids.forEach((id, i) => A.nodes[id].show(0.5, i * 0.12)),
        e: () => A.edges.forEach((e, i) => e.show(0.6, i * 0.12)),
        i: () => { A.nodes.q0.to({ initial: 1 }, 0.5); A.nodes.q0.flash(0.8); },
        f: () => { A.nodes.q1.to({ final: 1 }, 0.5); A.nodes.q2.to({ final: 1 }, 0.5); A.nodes.q1.flash(0.8); A.nodes.q2.flash(0.8); },
      });
      film.say('Las dos dicen lo mismo. {x}Por ejemplo, delta de [q₁|cu uno] con a es [q₂|cu dos]: {y}está en esta celda, y en este arco.', {
        x: () => f.show(0.6),
        y: () => { T.hl[1][2].show(0.3); A.edge('q1', 'q2').on(0.3, 0.9); A.edge('q1', 'q2').fire(0.8, 0.9); A.edge('q1', 'q2').on(0.2, 2.2); },
      }, { gap: 1.0 });
    }

    // ---------- leer palabras ----------
    {
      const S = film.scene('Leer una palabra completa');
      const d1 = S.text('$δ̂(q, λ) = q$', { x: 120, y: 290, size: 46 });
      const g1 = S.text('con la palabra vacía, no se mueve', { x: 760, y: 290, size: 30, color: C.dim });
      const d2 = S.text('$δ̂(q, ya) = δ(δ̂(q, y), a)$', { x: 120, y: 368, size: 46 });
      const g2 = S.text('primero $y$; después, el último símbolo', { x: 760, y: 368, size: 30, color: C.dim });
      const A = automaton(S, AFD, 560, 700, 400);
      A.preset();
      const tp1 = tape(S, 'aab', CX, 500), tp2 = tape(S, 'aa', CX, 500);
      const r1 = S.text('$δ(q_0, aab) = q_1 ∈ F$   ✓  aceptada', { x: CX, y: 900, size: 42, weight: 600, align: 'center', color: C.ok, pill: C.ok });
      const r2 = S.text('$δ(q_0, aa) = q_0 ∉ F$   ✗  rechazada', { x: CX, y: 900, size: 42, weight: 600, align: 'center', color: C.bad, pill: C.bad });
      const LA = S.text('$L(A) = {x ∈ Σ* : δ(q_0, x) ∈ F}$', { x: CX, y: 880, size: 56, align: 'center' });
      const Lb = S.text('aquí: palabras con al menos una $b$', { x: CX, y: 970, size: 34, align: 'center', color: C.hot });
      film.say('Para leer palabras completas, delta se extiende a cadenas. {a}Con la palabra vacía, lambda, el autómata no se mueve. {b}Y una palabra que termina en el símbolo a se procesa por partes: primero todo lo anterior, y desde el estado alcanzado, ese último símbolo.', {
        a: () => { d1.show(); g1.show(0.5, 0.3); }, b: () => { d2.show(); g2.show(0.5, 0.3); },
      });
      let q = 'q0';
      film.say('Probemos con la palabra a, a, be. {s}Empezamos en [q₀|cu cero]. {x}Con a, seguimos en [q₀|cu cero]. {y}Otra a, y seguimos ahí. {z}Con be, pasamos a [q₁|cu uno]. {f}[q₁|Cu uno] es final: palabra aceptada.', {
        start: () => tp1.show(0.2),
        s: () => A.nodes.q0.on(),
        x: () => { q = runStep(A, tp1, q, 'a', 0); }, y: () => { q = runStep(A, tp1, q, 'a', 1); }, z: () => { q = runStep(A, tp1, q, 'b', 2); },
        f: () => { A.nodes.q1.set({ tint: C.ok }); r1.show(0.5); },
      }, { gap: 0.9 });
      must(q === 'q1', 'aab debe acabar en q1');
      film.say('Ahora probemos solo con a, a. {x}Las dos aes nos dejan en [q₀|cu cero], {f}que no es final. Rechazada.', {
        start: () => { tp1.hide(); r1.hide(); A.nodes.q1.off(0.3); A.nodes.q1.set({ tint: C.hot }, { delay: 0.35 }); tp2.show(0.35); A.nodes.q0.on(0.3, 0.4); q = 'q0'; },
        x: () => { q = runStep(A, tp2, q, 'a', 0); film.at(0.8, () => { q = runStep(A, tp2, q, 'a', 1); }); },
        f: () => { A.nodes.q0.set({ tint: C.bad }); r2.show(0.5); },
      }, { gap: 0.9 });
      must(q === 'q0', 'aa debe acabar en q0');
      film.say('El lenguaje del autómata, [L(A)|ele de a], es el conjunto de todas las palabras aceptadas: {a}las que llevan del estado inicial a un estado final. {b}En este ejemplo, las palabras que contienen al menos una letra be.', {
        start: () => { r2.hide(); tp2.hide(); A.nodes.q0.off(0.3); A.nodes.q0.set({ tint: C.hot }, { delay: 0.35 }); },
        a: () => LA.show(0.6),
        b: () => { Lb.show(); A.edge('q0', 'q1').flash(1.6); },
      }, { gap: 0.9 });
    }

    // ---------- lenguajes por la izquierda y la derecha ----------
    {
      const S = film.scene('Lenguajes por la izquierda y por la derecha');
      const A = automaton(S, AFD, 560, 480, 400);
      A.preset();
      const cl = card(S, 150, 640, 780, 270, C.afd), cr = card(S, 990, 640, 780, 270, C.ok);
      const lt = S.text('POR LA IZQUIERDA: llegar hasta $q$', { x: 190, y: 692, size: 26, weight: 600, color: C.afd });
      const lf = S.text('$L_q = {x ∈ Σ* : δ(q_0, x) = q}$', { x: 190, y: 770, size: 44 });
      const le = S.text('$L_{q_1} = {a^n b^m : n ≥ 0, m ≥ 1}$', { x: 190, y: 852, size: 40, color: C.hot });
      const rt = S.text('POR LA DERECHA: desde $q$ hasta un final', { x: 1030, y: 692, size: 26, weight: 600, color: C.ok });
      const rf = S.text('$R_q = {x ∈ Σ* : δ(q, x) ∈ F}$', { x: 1030, y: 770, size: 44 });
      const re = S.text('$R_{q_1} = Σ*$', { x: 1030, y: 852, size: 40, color: C.hot });
      const fin = S.text('$R_{q_0} = L(A)$', { x: CX, y: 968, size: 44, align: 'center', color: C.hot, pill: C.hot });
      const L = [A.edge('q0', 'q0'), A.edge('q0', 'q1'), A.edge('q1', 'q1')], R = [A.edge('q1', 'q1'), A.edge('q1', 'q2'), A.edge('q2', 'q2')];
      film.say('Dos ideas más, que volverán a aparecer más adelante. Elige un estado cualquiera; {a}por ejemplo, [q₁|cu uno].', { a: () => A.nodes.q1.on() });
      film.say('{a}El lenguaje por la izquierda de un estado son las palabras que llevan desde el estado inicial hasta él. {b}Aquí: las aes que queramos, una be, y después, más bes.', {
        a: () => { cl.show(); lt.show(0.5, 0.1); lf.show(0.5, 0.3); },
        b: () => { L.forEach((e, i) => e.on(0.3, i * 0.9)); le.show(0.5, 2.0); },
      }, { gap: 0.7 });
      film.say('{a}Y el lenguaje por la derecha son las palabras que, partiendo de él, llegan a un estado final. {b}Desde [q₁|cu uno], cualquier palabra lo consigue: es sigma estrella.', {
        a: () => { L.forEach((e) => e.off()); cr.show(); rt.show(0.5, 0.1); rf.show(0.5, 0.3); },
        b: () => { R.forEach((e, i) => { e.set({ tint: C.ok }); e.on(0.3, 0.2 + i * 0.5); }); re.show(0.5, 1.6); },
      }, { gap: 0.7 });
      film.say('Y una consecuencia inmediata: {a}el lenguaje por la derecha del estado inicial es, precisamente, el lenguaje del autómata.', {
        a: () => { fin.show(0.6); A.nodes.q1.off(); A.nodes.q0.on(0.3, 0.2); },
      }, { gap: 0.9 });
    }

    // ======================================================================
    // 2 · AFN
    // ======================================================================
    film.chapter('AFN', C.afn);
    {
      const S = film.scene('Autómata finito no determinista (AFN)');
      const t1 = S.text('AFD', { x: 150, y: 290, size: 28, weight: 700, color: C.afd, pill: C.afd });
      const f1 = S.text('$δ : Q × Σ → Q$', { x: 270, y: 290, size: 46, color: C.dim });
      const t2 = S.text('AFN', { x: 150, y: 374, size: 28, weight: 700, color: C.afn, pill: C.afn });
      const f2 = S.text('$δ : Q × Σ → 2^Q$', { x: 270, y: 374, size: 46 });
      const g2 = S.text('devuelve un *conjunto* de estados', { x: 690, y: 374, size: 32, color: C.afn });
      const A = automaton(S, AFN, 330, 640, 400, { color: C.afn });
      const e1 = S.text('$δ(q_0, a) = {q_0, q_1, q_2}$', { x: 1330, y: 590, size: 44, color: C.hot });
      const e2 = S.text('$δ(q_1, a) = ∅$', { x: 1330, y: 680, size: 44, color: C.hot });
      const idea = S.text('En cada instante: un *conjunto* de estados activos', { x: CX, y: 965, size: 36, align: 'center', color: C.afn, pill: C.afn });
      film.say('Segundo modelo: el autómata finito no determinista. {a}Lo único que cambia es delta: ya no devuelve un estado, sino un conjunto de estados.', {
        start: () => { t1.show(); f1.show(0.5, 0.1); film.at(0.4, () => A.show(0.1)); },
        a: () => { t2.show(); f2.show(0.5, 0.1); g2.show(0.5, 1.6); },
      });
      film.say('Mira [q₀|cu cero]. {a}Con el símbolo a puede quedarse donde está, {b}pasar a [q₁|cu uno], {c}o saltar a [q₂|cu dos]. {d}Tres destinos para un mismo símbolo.', {
        start: () => A.nodes.q0.on(),
        a: () => { A.edge('q0', 'q0').fire(0.7); A.edge('q0', 'q0').on(0.2, 1.2); },
        b: () => { A.edge('q0', 'q1').fire(0.7); A.edge('q0', 'q1').on(0.2, 1.2); A.nodes.q1.on(0.3, 0.6); },
        c: () => { A.edge('q0', 'q2').fire(0.8); A.edge('q0', 'q2').on(0.2, 1.3); A.nodes.q2.on(0.3, 0.7); },
        d: () => e1.show(),
      }, { gap: 0.7 });
      film.say('En cambio, desde [q₁|cu uno], con a, no sale ningún arco: {a}el resultado es el conjunto vacío.', {
        start: () => { A.edges.forEach((e) => e.off(0.3)); A.active(['q1']); },
        a: () => e2.show(),
      }, { gap: 0.6 });
      film.say('¿Y cómo lee una palabra? Piensa que explora todos los caminos a la vez: {a}en cada instante no está en un estado, sino en un conjunto de estados.', {
        start: () => A.active([]),
        a: () => { idea.show(0.6); A.active(['q0', 'q1', 'q2'], 0.3); },
      }, { gap: 0.8 });
    }

    // ---------- grafo multietapa ----------
    {
      const S = film.scene('Todos los caminos a la vez');
      const word = 'abbc', X = (i) => 560 + i * 230, Y = (j) => 300 + j * 96, ids = ['q0', 'q1', 'q2'];
      const A = automaton(S, AFN, 640, 800, 320, { color: C.afn, r: 40, size: 30, esize: 28 });
      const rowL = ids.map((id, j) => S.text(lbl(id), { x: X(0) - 90, y: Y(j), size: 38, align: 'center', color: C.dim, rise: false }));
      const symL = [...word].map((ch, i) => S.text(`$${ch}$`, { x: (X(i) + X(i + 1)) / 2, y: 235, size: 44, align: 'center', color: C.hot, rise: false }));
      const dots = [...Array(5)].map((_, i) => ids.map((_, j) => S.node('', { x: X(i), y: Y(j), r: 17, color: C.afn })));
      // conjuntos alcanzados y arcos de cada etapa, calculados con el propio autómata
      const sets = [['q0']]; const arcs = [];
      [...word].forEach((ch, i) => {
        arcs[i] = [];
        for (const p of sets[i]) for (const q of A.delta[p][ch] || []) {
          const x1 = X(i), y1 = Y(ids.indexOf(p)), x2 = X(i + 1), y2 = Y(ids.indexOf(q)), L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
          arcs[i].push(S.line({ x1: x1 + ux * 24, y1: y1 + uy * 24, x2: x2 - ux * 26, y2: y2 - uy * 26, color: C.afn, lw: 2.5, arrow: true }));
        }
        sets.push(A.step(sets[i], ch));
      });
      must(key(sets[4]) === 'q2' && key(sets[2]) === 'q1,q2', 'δ(q0, abbc) = {q2}');
      const setL = sets.map((s, i) => S.text(fmt(s), { x: X(i), y: Y(2) + 84, size: 28, align: 'center', color: C.dim }));
      const dead = S.text('✗', { x: X(1) + 58, y: Y(2), size: 40, align: 'center', color: C.bad });
      const resF = S.text('$δ(q_0, abbc) = {q_2}$', { x: CX - 40, y: 740, size: 52, align: 'center', color: C.hot });
      const LA = S.text('$L(A) = {x ∈ Σ* : δ(q_0, x) ∩ F ≠ ∅}$', { x: CX - 40, y: 850, size: 52, align: 'center' });
      const okp = S.text('${q_2} ∩ F ≠ ∅$   ✓  aceptada', { x: CX - 40, y: 960, size: 38, weight: 600, align: 'center', color: C.ok, pill: C.ok });
      const stage = (i) => { // leer el símbolo i
        symL[i].to({ alpha: 1 }, 0.3);
        A.fire(sets[i], word[i], 0.7);
        arcs[i].forEach((l, k) => l.show(0.55, k * 0.06));
        ids.forEach((id, j) => { if (sets[i + 1].includes(id)) dots[i + 1][j].on(0.3, 0.55); });
        A.active(sets[i + 1], 0.6); setL[i + 1].show(0.4, 0.7);
      };
      film.say('Calculemos delta de [q₀|cu cero] con la palabra a, be, be, ce, {a}dibujando una columna por cada símbolo leído. {b}Al principio solo está activo [q₀|cu cero].', {
        start: () => { A.show(0.08); rowL.forEach((t, i) => t.show(0.4, 0.3 + i * 0.1)); },
        a: () => { dots.forEach((col, i) => col.forEach((d, j) => d.show(0.4, i * 0.12 + j * 0.04))); symL.forEach((t, i) => t.to({ alpha: 0.35 }, 0.4, { delay: 0.2 + i * 0.12 })); },
        b: () => { dots[0][0].on(); A.active(['q0']); setL[0].show(); },
      });
      film.say('{a}Leemos a: desde [q₀|cu cero] se llega a los tres estados.', { a: () => stage(0) }, { gap: 0.6 });
      film.say('{a}Leemos be. [q₀|Cu cero] y [q₁|cu uno] llevan a [q₁|cu uno] y a [q₂|cu dos]. {b}Pero [q₂|cu dos] no tiene salida con be: ese camino muere.', {
        a: () => stage(1), b: () => { dead.show(0.4); dots[1][2].set({ tint: C.bad }); },
      }, { gap: 0.6 });
      film.say('{a}Leemos la segunda be, y seguimos en [q₁|cu uno] y [q₂|cu dos].', { a: () => stage(2) }, { gap: 0.6 });
      film.say('{a}Y con ce, todos los caminos que quedan vivos terminan en [q₂|cu dos].', { a: () => stage(3) }, { gap: 0.7 });
      film.say('¿Se acepta la palabra? {a}Basta con que uno solo de los caminos acabe en un estado final. {b}Dicho con conjuntos: el conjunto alcanzado y [F|efe] deben tener intersección no vacía.', {
        start: () => { [...Object.values(A.nodes), ...A.edges].forEach((o) => o.hide(0.5)); resF.show(0.6, 0.5); },
        a: () => { dots[4][2].set({ tint: C.ok }); },
        b: () => { LA.show(0.6); okp.show(0.6, 2.2); },
      }, { gap: 1.0 });
    }

    // ======================================================================
    // 3 · AFN ≡ AFD
    // ======================================================================
    film.chapter('AFN ≡ AFD', C.hot);
    {
      const S = film.scene('¿Es más potente el no determinista?');
      const a = S.text('AFD', { x: 620, y: 330, size: 60, weight: 700, align: 'center', color: C.afd, pill: C.afd });
      const b = S.text('AFN', { x: 1300, y: 330, size: 60, weight: 700, align: 'center', color: C.afn, pill: C.afn });
      const l1 = S.line({ x1: 760, y1: 306, x2: 1160, y2: 306, color: C.dim, lw: 3, arrow: true });
      const l2 = S.line({ x1: 1160, y1: 356, x2: 760, y2: 356, color: C.hot, lw: 3, arrow: true });
      const c1 = S.text('caso particular', { x: 960, y: 270, size: 28, align: 'center', color: C.dim });
      const c2 = S.text('construcción de subconjuntos', { x: 960, y: 396, size: 28, align: 'center', color: C.hot });
      const idea = S.text('un *conjunto* de estados del AFN   =   un *estado* del AFD', { x: CX, y: 540, size: 40, align: 'center', color: C.hot, pill: C.hot });
      const F = [
        S.text('$Q′ = 2^Q$', { x: 250, y: 700, size: 52 }), S.text('$q_0′ = {q_0}$', { x: 250, y: 830, size: 52 }),
        S.text('$δ′(P, a) = ⋃_{p∈P} δ(p, a)$', { x: 900, y: 700, size: 52 }), S.text('$F′ = {P ∈ Q′ : P ∩ F ≠ ∅}$', { x: 900, y: 830, size: 52 }),
      ];
      const G = [
        S.text('estados: subconjuntos de $Q$', { x: 250, y: 755, size: 26, color: C.dim }), S.text('inicial', { x: 250, y: 885, size: 26, color: C.dim }),
        S.text('unión de las transiciones de sus elementos', { x: 900, y: 755, size: 26, color: C.dim }), S.text('finales: los que contienen algún final', { x: 900, y: 885, size: 26, color: C.dim }),
      ];
      film.say('¿Un autómata no determinista reconoce más lenguajes? No. {a}Todo determinista es un caso particular de no determinista. {b}Y, al revés, cualquier no determinista se puede convertir en uno determinista equivalente.', {
        start: () => { a.show(); b.show(0.5, 0.2); },
        a: () => { l1.show(0.7); c1.show(0.5, 0.3); }, b: () => { l2.show(0.7); c2.show(0.5, 0.3); },
      });
      film.say('La idea clave: aunque el autómata esté en varios estados a la vez, ese conjunto de estados evoluciona de forma totalmente determinista. {a}Así que cada conjunto será un estado del nuevo autómata.', { a: () => idea.show(0.6) });
      film.say('{a}Los estados son subconjuntos de [Q|cu]. {b}El inicial, el conjunto que solo contiene a [q₀|cu cero]. {c}La transición de un conjunto es la unión de las transiciones de sus elementos. {d}Y son finales los conjuntos que contienen algún estado final.', {
        a: () => { F[0].show(); G[0].show(0.5, 0.3); }, b: () => { F[1].show(); G[1].show(0.5, 0.3); },
        c: () => { F[2].show(); G[2].show(0.5, 0.3); }, d: () => { F[3].show(); G[3].show(0.5, 0.3); },
      }, { gap: 0.9 });
    }

    // ---------- construcción de subconjuntos ----------
    let afnRows;
    {
      const S = film.scene('Construcción de subconjuntos');
      const A = automaton(S, AFN, 170, 470, 300, { color: C.afn, r: 42, size: 31, esize: 29 });
      const syms = ['a', 'b', 'c'], rows = (afnRows = subsets(A, syms, false));
      must(rows.map((r) => key(r.set)).join('|') === 'q0|q0,q1,q2|q1,q2|q2', 'subconjuntos del AFN');
      must(key(rows[2].to.a) === '' && key(rows[3].to.c) === 'q2', 'filas del AFN');
      const T = table(S, { x: 890, y: 300, cols: [80, 250, 250, 210, 150], rowH: 104, vline: 2, size: 34,
        head: ['', '', '$a$', '$b$', '$c$'],
        rows: rows.map((r, i) => [i ? '←' : '⇄', fmt(r.set), ...syms.map((s) => fmt(r.to[s]))]) });
      const tip1 = S.text('$2^3 = 8$ subconjuntos posibles', { x: 150, y: 800, size: 36, color: C.dim });
      const tip2 = S.text('solo *4* alcanzables desde el inicial', { x: 150, y: 868, size: 36, color: C.hot });
      const cell = (r, c) => { // calcula δ'(fila r, símbolo c)
        A.active(rows[r].set); A.fire(rows[r].set, syms[c], 0.7);
        T.cells[r][c + 2].show(0.45, 0.55); T.mark(r, c + 2, 0.7, 0.45);
      };
      film.say('Hagámoslo con el ejemplo. {a}La primera fila es el estado inicial: el conjunto formado por [q₀|cu cero]. {b}Con a, llega a [q₀|cu cero], [q₁|cu uno] y [q₂|cu dos]. {c}Con be, a [q₁|cu uno] y [q₂|cu dos]. {d}Y con ce, a [q₂|cu dos].', {
        start: () => { A.show(0.08); film.at(0.5, () => T.showHead()); },
        a: () => { T.cells[0][1].show(); A.active(['q0']); }, b: () => cell(0, 0), c: () => cell(0, 1), d: () => cell(0, 2),
      });
      film.say('Han aparecido tres conjuntos nuevos, {a}y cada uno necesita su propia fila.', {
        start: () => A.active([]),
        a: () => [1, 2, 3].forEach((r, i) => { T.cells[r][1].show(0.5, i * 0.3); T.mark(0, i + 2, 0.5, i * 0.3); }),
      }, { gap: 0.5 });
      film.say('{a}Para el conjunto [{q₀, q₁, q₂}|cu cero, cu uno, cu dos], se unen las transiciones de sus tres estados, {b}y sale exactamente la misma fila.', {
        a: () => { A.active(rows[1].set); T.mark(1, 1, 2.2); },
        b: () => [0, 1, 2].forEach((c) => film.at(c * 0.5, () => cell(1, c))),
      }, { gap: 1.0 });
      film.say('{a}Para [{q₁, q₂}|cu uno, cu dos]: con a, ninguno de los dos tiene transición, y queda el conjunto vacío. {b}Con be, [q₁|cu uno] y [q₂|cu dos]. {c}Con ce, [q₂|cu dos].', {
        a: () => { T.mark(2, 1, 1.0); cell(2, 0); }, b: () => cell(2, 1), c: () => cell(2, 2),
      }, { gap: 0.6 });
      film.say('{a}Y para [{q₂}|cu dos], solo hay transición con ce, hacia sí mismo. {b}Ya no aparece ningún conjunto nuevo: la tabla está completa.', {
        a: () => { T.mark(3, 1, 1.0); A.active(rows[3].set); T.cells[3][2].show(0.4, 0.5); T.cells[3][3].show(0.4, 0.7); film.at(1.3, () => cell(3, 2)); },
        b: () => A.active([]),
      }, { gap: 0.6 });
      film.say('{a}Son finales los conjuntos que contienen algún estado final del autómata original; aquí, los cuatro.', {
        a: () => rows.forEach((_, r) => T.cells[r][0].to({ alpha: 1, dy: 0, color: C.hot }, 0.4, { delay: r * 0.15 })),
      }, { gap: 0.6 });
      film.say('Un consejo para el examen: {a}con tres estados hay ocho subconjuntos posibles, {b}pero solo hemos necesitado cuatro. Construye únicamente los que sean alcanzables desde el estado inicial.', {
        a: () => tip1.show(), b: () => { tip2.show(); rows.forEach((_, r) => T.mark(r, 1, 1.6, r * 0.1)); },
      }, { gap: 0.8 });
    }

    // ---------- AFD resultante ----------
    {
      const S = film.scene('El AFD equivalente');
      const P = [[440, 830], [960, 350], [960, 610], [1480, 830]];
      const D = { states: {}, edges: [] };
      afnRows.forEach((r, i) => { D.states['p' + i] = { x: P[i][0], y: P[i][1], label: fmt(r.set), initial: i === 0, final: true }; });
      const opt = { 'p1,p1': { loop: -90 }, 'p2,p2': { loop: 90 }, 'p3,p3': { loop: -55 }, 'p0,p2': { side: 1 }, 'p1,p3': { side: -1 }, 'p2,p3': { side: -1 } };
      afnRows.forEach((r, i) => { // agrupa símbolos con el mismo destino
        const by = {};
        for (const s of ['a', 'b', 'c']) { const j = afnRows.findIndex((x) => r.to[s].length && key(x.set) === key(r.to[s])); if (j >= 0) (by[j] || (by[j] = [])).push(s); }
        for (const j in by) D.edges.push(['p' + i, 'p' + j, by[j].join(', '), opt[`p${i},p${j}`] || {}]);
      });
      const A = automaton(S, D, 0, 0, 1, { color: C.afd, r: 44, size: 30 });
      const tp = tape(S, 'abbc', 1500, 330);
      const ok = S.text('✓  aceptada', { x: 1500, y: 440, size: 36, weight: 600, align: 'center', color: C.ok, pill: C.ok });
      film.say('Dibujada como diagrama, la tabla es este autómata determinista. {a}Acepta exactamente las mismas palabras, pero sin ninguna ambigüedad.', {
        start: () => A.show(0.12),
      });
      let q = 'p0', runEnd = 0;
      film.say('La palabra de antes, a, be, be, ce, {a}recorre ahora un único camino, {b}y termina en un estado final.', {
        start: () => { tp.show(); A.nodes.p0.on(0.3, 0.3); },
        a: () => { runEnd = film.t + 3 * 0.85 + 0.8; 'abbc'.split('').forEach((s, i) => film.at(i * 0.85, () => { q = runStep(A, tp, q, s, i); })); },
      });
      must(q === 'p3', 'abbc en el AFD acaba en {q2}');
      film.t = Math.max(film.t, runEnd);
      A.nodes.p3.set({ tint: C.ok }); ok.show(0.5);
      film.wait(1.6);
    }

    // ======================================================================
    // 4 · λ-AF
    // ======================================================================
    film.chapter('λ-AF', C.lam);
    {
      const S = film.scene('Autómata con transiciones vacías (λ-AF)');
      const A = automaton(S, LAF, 560, 520, 400, { color: C.lam });
      const f = S.text('$δ : Q × (Σ ∪ {λ}) → 2^Q$', { x: 120, y: 290, size: 50 });
      const g = S.text('λ es una columna más de la tabla', { x: 760, y: 290, size: 30, color: C.lam });
      const lam = A.edges.filter((e) => e.syms[0] === 'λ');
      film.say('Tercer modelo: el autómata finito con transiciones vacías, o transiciones lambda. {a}Una transición lambda permite cambiar de estado sin consumir ningún símbolo de la entrada.', {
        start: () => A.show(0.1),
        a: () => lam.forEach((e, i) => { e.set({ tint: C.lam }); e.fire(0.8, i * 0.5); }),
      });
      film.say('{a}En la definición, basta con añadir lambda como una columna más de la función de transición.', { a: () => { f.show(); g.show(0.5, 0.8); } });
      film.say('En este ejemplo, desde [q₀|cu cero] se puede pasar, gratis, a [q₁|cu uno]; {a}y de ahí, también gratis, a [q₂|cu dos].', {
        start: () => { A.nodes.q0.on(); A.edge('q0', 'q1').fire(0.8, 1.6); A.nodes.q1.on(0.3, 2.3); },
        a: () => { A.edge('q1', 'q2').fire(0.8, 0.5); A.nodes.q2.on(0.3, 1.2); },
      }, { gap: 0.9 });
    }

    const LX = 240, LY = 450, LK = 330; // posición del λ-AF cuando comparte pantalla
    const cls = {};
    // ---------- λ-clausura ----------
    {
      const S = film.scene('La λ-clausura');
      const A = automaton(S, LAF, LX, LY, LK, { color: C.lam });
      A.edges.forEach((e) => e.set({ tint: C.lam }));
      for (const id of A.ids) cls[id] = A.closure([id]);
      must(key(cls.q0) === 'q0,q1,q2' && key(cls.q1) === 'q1,q2' && key(cls.q2) === 'q2' && key(cls.q3) === 'q0,q1,q2,q3', 'λ-clausuras');
      const h = S.text('$λ$-clausura$(q)$', { x: 1110, y: 290, size: 46, color: C.lam });
      const d = S.text('estados alcanzables desde $q$ usando solo\ntransiciones $λ$: ninguna, una o varias', { x: 1110, y: 364, size: 30, color: C.dim });
      const rows = A.ids.map((id, i) => S.text(`$λ$-cl$(${id[0]}_${id[1]}) = $${fmt(cls[id])}`, { x: 1110, y: 520 + i * 84, size: 42 }));
      const warn = S.text('$q$ siempre está en su propia clausura', { x: 150, y: 965, size: 34, weight: 600, color: C.hot, pill: C.hot });
      const uni = S.text('$λ$-cl$(P) = ⋃_{p∈P}$ $λ$-cl$(p)$', { x: 1110, y: 900, size: 42, color: C.lam });
      film.say('La herramienta fundamental es la lambda clausura de un estado: {a}el conjunto de estados a los que se llega usando solo transiciones lambda; ninguna, una, o varias.', {
        start: () => { A.show(0.08); h.show(0.5, 0.6); }, a: () => d.show(),
      });
      film.say('Como se puede no usar ninguna, {a}cada estado pertenece siempre a su propia clausura. Olvidarlo es el error más típico.', { a: () => warn.show(0.6) });
      film.say('{a}Desde [q₀|cu cero]: él mismo; {b}con una lambda, [q₁|cu uno]; {c}y con otra, [q₂|cu dos].', {
        a: () => A.nodes.q0.on(),
        b: () => { A.edge('q0', 'q1').fire(0.6); A.nodes.q1.on(0.3, 0.5); },
        c: () => { A.edge('q1', 'q2').fire(0.6); A.nodes.q2.on(0.3, 0.5); rows[0].show(0.5, 0.8); },
      }, { gap: 0.7 });
      film.say('{a}Desde [q₁|cu uno]: [q₁|cu uno] y [q₂|cu dos]. {b}Desde [q₂|cu dos] no sale ninguna lambda: solo él mismo.', {
        a: () => { A.active(['q1']); A.edge('q1', 'q2').fire(0.6, 0.5); A.nodes.q2.on(0.3, 1.0); rows[1].show(0.5, 1.2); },
        b: () => { A.active(['q2']); rows[2].show(0.5, 0.8); },
      }, { gap: 0.6 });
      film.say('{a}Y desde [q₃|cu tres], una lambda lleva a [q₀|cu cero], y de ahí, a todos los demás: {b}los cuatro estados.', {
        a: () => { A.active(['q3']); A.edge('q3', 'q0').fire(0.7, 0.8); A.nodes.q0.on(0.3, 1.4); A.edge('q0', 'q1').fire(0.6, 1.9); A.nodes.q1.on(0.3, 2.4); A.edge('q1', 'q2').fire(0.6, 2.6); A.nodes.q2.on(0.3, 3.1); },
        b: () => rows[3].show(0.5, 0.2),
      }, { gap: 0.7 });
      film.say('La clausura de un conjunto es, simplemente, la unión de las clausuras de sus estados.', { start: () => { A.active([]); uni.show(0.6, 0.4); } }, { gap: 0.8 });
    }

    // ---------- leer una palabra en un λ-AF ----------
    {
      const S = film.scene('Leer una palabra: clausura, símbolo, clausura…');
      const A = automaton(S, LAF, LX, LY, LK, { color: C.lam });
      A.preset();
      const s0 = A.closure(['q0']), m1 = A.step(s0, '0'), s1 = A.closure(m1), m2 = A.step(s1, '1'), s2 = A.closure(m2);
      must(key(m1) === 'q1' && key(s1) === 'q1,q2' && key(m2) === 'q2,q3' && key(s2) === 'q0,q1,q2,q3', 'δ̂(q0, 01)');
      const raw1 = A.step(['q0'], '1'), ext1 = A.closure(A.step(A.closure(['q0']), '1'));
      must(raw1.length === 0 && ext1.length === 4, 'δ frente a δ̂');
      const h = S.text('$δ̂(q_0, 01)$', { x: 1110, y: 290, size: 54, color: C.hot });
      const steps = [['λ-clausura', C.lam, s0], ['leer 0', C.afd, m1], ['λ-clausura', C.lam, s1], ['leer 1', C.afd, m2], ['λ-clausura', C.lam, s2]]
        .map(([tag, col, set], i) => [S.text(tag, { x: 1130, y: 400 + i * 90, size: 28, weight: 600, color: col, pill: col }), S.text(fmt(set), { x: 1390, y: 400 + i * 90, size: 44 })]);
      const ok = S.text('contiene a $q_0 ∈ F$   ✓  aceptada', { x: 1110 + 20, y: 870, size: 34, weight: 600, color: C.ok, pill: C.ok });
      const w1 = S.text('$δ(q_0, 1) = ∅$', { x: 150, y: 900, size: 42, color: C.dim });
      const w2 = S.text(`$δ̂(q_0, 1) = $${fmt(ext1)}`, { x: 150, y: 972, size: 42, color: C.hot });
      const st = (i, set) => { showAll(steps[i], 0.15); A.active(set, 0.3); };
      film.say('Para leer una palabra se alternan dos pasos: clausura, símbolo, clausura, símbolo, y una clausura final. {a}Calculemos delta extendida de [q₀|cu cero] con la palabra cero, uno.', { a: () => h.show(0.6) });
      film.say('{a}Primero, la clausura de [q₀|cu cero]: [q₀|cu cero], [q₁|cu uno] y [q₂|cu dos].', { a: () => st(0, s0) }, { gap: 0.6 });
      film.say('{a}Leemos el cero: solo [q₂|cu dos] tiene transición con cero, y va a [q₁|cu uno]. {b}Clausura: [q₁|cu uno] y [q₂|cu dos].', {
        a: () => { A.fire(s0, '0', 0.8); st(1, m1); }, b: () => { A.fire(m1, 'λ', 0.7); st(2, s1); },
      }, { gap: 0.6 });
      film.say('{a}Leemos el uno: [q₁|cu uno] va a [q₃|cu tres], y [q₂|cu dos] se queda donde está. {b}Y la clausura final añade [q₀|cu cero] y [q₁|cu uno]: los cuatro estados.', {
        a: () => { A.fire(s1, '1', 0.8); st(3, m2); }, b: () => { A.edge('q3', 'q0').fire(0.6); A.edge('q0', 'q1').fire(0.6, 0.5); st(4, s2); },
      }, { gap: 0.6 });
      film.say('{a}Entre ellos está [q₀|cu cero], que es final: la palabra cero, uno, se acepta.', {
        a: () => { A.active(['q0']); A.nodes.q0.set({ tint: C.ok }); ok.show(0.6, 0.3); },
      }, { gap: 0.8 });
      film.say('Cuidado con la notación. {a}En estos autómatas, delta es lo que pone en la tabla, {b}y delta extendida incluye las clausuras. No coinciden, ni siquiera para un solo símbolo.', {
        start: () => A.active([]),
        a: () => w1.show(), b: () => w2.show(),
      }, { gap: 0.9 });
    }

    // ======================================================================
    // 5 · Eliminar las transiciones λ
    // ======================================================================
    film.chapter('Eliminar λ', C.hot);
    {
      const S = film.scene('De λ-AF a AFN: quitar las lambdas');
      const A = automaton(S, LAF, LX, LY, LK, { color: C.lam });
      A.preset();
      const ext = (q, a) => A.closure(A.step(A.closure([q]), a));
      must(key(ext('q0', '0')) === 'q1,q2' && key(ext('q2', '1')) === 'q2' && ext('q3', '1').length === 4, 'δ′ del AFN sin λ');
      const f = S.text('$δ′(q, a) = δ̂(q, a)$', { x: 1000, y: 282, size: 46, color: C.hot });
      const g = S.text('clausura → símbolo → clausura', { x: 1420, y: 282, size: 28, color: C.dim });
      const T = table(S, { x: 980, y: 392, cols: [110, 270, 200, 280], rowH: 94, vline: 2, size: 32, stateColor: C.ink,
        head: ['', '$λ$-clausura', '$0$', '$1$'],
        rows: A.ids.map((q) => [lbl(q), fmt(cls[q]), fmt(ext(q, '0')), fmt(ext(q, '1'))]) });
      const fin = S.text('$F′ = F ∪ {q_0}$   si   $λ$-cl$(q_0) ∩ F ≠ ∅$', { x: 1000, y: 900, size: 38, color: C.hot });
      film.say('Las transiciones lambda tampoco añaden potencia. Para eliminarlas y obtener un autómata no determinista sin lambdas, {a}se conservan los mismos estados, {b}y la nueva transición de cada estado con cada símbolo es su delta extendida: clausura, símbolo, clausura.', {
        a: () => { T.showHead(); T.cells.forEach((r, i) => r[0].show(0.4, 0.3 + i * 0.1)); },
        b: () => { f.show(); g.show(0.5, 2.6); },
      });
      film.say('{a}Empezamos anotando la clausura de cada estado.', { a: () => T.cells.forEach((r, i) => { r[1].to({ alpha: 1, dy: 0, color: C.lam }, 0.4, { delay: i * 0.2 }); }) });
      film.say('{a}En la fila de [q₀|cu cero], con el cero: de su clausura, solo [q₂|cu dos] avanza, hasta [q₁|cu uno]; {b}y la clausura de [q₁|cu uno] es [q₁|cu uno], [q₂|cu dos]. {c}Con el uno se alcanzan [q₂|cu dos] y [q₃|cu tres], {d}cuya clausura son los cuatro estados.', {
        a: () => { A.active(cls.q0); T.mark(0, 1, 1.6); film.at(1.6, () => { A.fire(cls.q0, '0', 0.8); A.active(['q1'], 0.7); }); },
        b: () => { A.fire(['q1'], 'λ', 0.6); A.active(['q1', 'q2'], 0.5); T.cells[0][2].show(0.5, 0.6); T.mark(0, 2, 0.8, 0.5); },
        c: () => { A.active(cls.q0); film.at(0.5, () => { A.fire(cls.q0, '1', 0.8); A.active(['q2', 'q3'], 0.7); }); },
        d: () => { A.edge('q3', 'q0').fire(0.6); A.edge('q0', 'q1').fire(0.6, 0.4); A.active(A.ids, 0.6); T.cells[0][3].show(0.5, 0.7); T.mark(0, 3, 0.8, 0.6); },
      }, { gap: 0.6 });
      film.say('{a}El resto de filas se calculan exactamente igual.', {
        a: () => { A.active([]); [1, 2, 3].forEach((r, i) => { T.cells[r][2].show(0.4, i * 0.3); T.cells[r][3].show(0.4, 0.15 + i * 0.3); }); },
      }, { gap: 0.7 });
      film.say('Un detalle con los finales: {a}si la clausura del estado inicial contiene algún final, el estado inicial también pasa a ser final, porque el autómata acepta la palabra vacía.', { a: () => fin.show(0.6) }, { gap: 0.9 });
    }

    // ---------- λ-AF → AFD ----------
    let lamRows;
    {
      const S = film.scene('De λ-AF a AFD, directamente');
      const A = automaton(S, LAF, LX, LY, LK, { color: C.lam });
      A.preset();
      const rows = (lamRows = subsets(A, ['0', '1'], true));
      must(rows.map((r) => key(r.set)).join('|') === 'q0,q1,q2|q1,q2|q0,q1,q2,q3', 'subconjuntos del λ-AF');
      must(key(rows[1].to['0']) === 'q1,q2' && rows[1].to['1'].length === 4 && key(rows[2].to['0']) === 'q1,q2' && rows[2].to['1'].length === 4, 'filas del λ-AF');
      const isF = (r) => r.set.some((q) => A.finals.includes(q));
      must(isF(rows[0]) && !isF(rows[1]) && isF(rows[2]), 'finales del AFD');
      const r1 = S.text('*1*   $q_0′ = λ$-cl$(q_0)$', { x: 1000, y: 282, size: 40 });
      const r2 = S.text('*2*   $δ′(P, a) = λ$-cl$( ⋃_{p∈P} δ(p, a) )$', { x: 1000, y: 356, size: 40 });
      const T = table(S, { x: 960, y: 476, cols: [80, 300, 220, 290], rowH: 100, vline: 2, size: 33,
        head: ['', '', '$0$', '$1$'],
        rows: rows.map((r, i) => [(i === 0 ? '→' : '') + (isF(r) ? '←' : ''), fmt(r.set), fmt(r.to['0']), fmt(r.to['1'])].map((s, c) => (c === 0 && s === '→←' ? '⇄' : s))) });
      const cell = (r, c, sym) => {
        A.active(rows[r].set); A.fire(rows[r].set, sym, 0.7);
        film.at(0.8, () => { A.active(rows[r].to[sym], 0.4); A.fire(A.step(rows[r].set, sym), 'λ', 0.6); });
        T.cells[r][c].show(0.45, 1.3); T.mark(r, c, 0.7, 1.2);
      };
      film.say('Y ahora, lo que suele caer en el examen: pasar directamente de un autómata con lambdas a uno determinista. Es la construcción de subconjuntos, con dos cambios. {a}Uno: el estado inicial es la clausura de [q₀|cu cero]. {b}Dos: después de cada transición, se aplica la clausura.', {
        a: () => r1.show(), b: () => { r2.show(); film.at(1.2, () => T.showHead()); },
      });
      film.say('{a}Estado inicial: la clausura de [q₀|cu cero]; es decir, [q₀|cu cero], [q₁|cu uno], [q₂|cu dos]. {b}Con cero se llega a [q₁|cu uno], y tras la clausura, a [q₁|cu uno], [q₂|cu dos]. {c}Con uno, a [q₂|cu dos] y [q₃|cu tres], y tras la clausura, a los cuatro estados.', {
        a: () => { A.active(rows[0].set); T.cells[0][1].show(0.5, 0.8); },
        b: () => cell(0, 2, '0'), c: () => cell(0, 3, '1'),
      }, { gap: 0.6 });
      film.say('{a}En la fila de [{q₁, q₂}|cu uno, cu dos]: con cero, se queda igual; {b}y con uno, de nuevo los cuatro.', {
        a: () => { T.cells[1][1].show(); T.mark(1, 1, 0.8); cell(1, 2, '0'); }, b: () => cell(1, 3, '1'),
      }, { gap: 0.9 });
      film.say('{a}En la fila de los cuatro estados: con cero, [q₁|cu uno], [q₂|cu dos]; {b}con uno, ella misma. No hay conjuntos nuevos: hemos terminado.', {
        a: () => { T.cells[2][1].show(); T.mark(2, 1, 0.8); cell(2, 2, '0'); }, b: () => cell(2, 3, '1'),
      }, { gap: 0.6 });
      film.say('{a}Son finales los conjuntos que contienen a [q₀|cu cero], el único final del original: {b}el primero y el tercero.', {
        a: () => { A.active(['q0']); A.nodes.q0.set({ tint: C.ok }); },
        b: () => { T.cells[0][0].to({ alpha: 1, dy: 0, color: C.hot }, 0.4); T.cells[2][0].to({ alpha: 1, dy: 0, color: C.hot }, 0.4, { delay: 0.5 }); T.mark(0, 1, 1.2); T.mark(2, 1, 1.2, 0.5); },
      }, { gap: 0.9 });
    }

    // ---------- AFD resultante ----------
    {
      const S = film.scene('El AFD resultante');
      const P = [[470, 580], [1250, 370], [1250, 790]];
      const D = { states: {}, edges: [] };
      lamRows.forEach((r, i) => { D.states['p' + i] = { x: P[i][0], y: P[i][1], label: fmt(r.set), initial: i === 0, final: r.set.includes('q0') }; });
      const opt = { 'p1,p1': { loop: -90 }, 'p2,p2': { loop: 90 }, 'p1,p2': { bend: -60 }, 'p2,p1': { bend: -60 }, 'p0,p2': { side: 1 } };
      lamRows.forEach((r, i) => ['0', '1'].forEach((s) => { const j = lamRows.findIndex((x) => key(x.set) === key(r.to[s])); D.edges.push(['p' + i, 'p' + j, s, opt[`p${i},p${j}`] || {}]); }));
      const A = automaton(S, D, 0, 0, 1, { color: C.afd, r: 46, size: 32 });
      const tags = [S.text('sin λ', { x: 420, y: 900, size: 32, weight: 600, align: 'center', color: C.ok, pill: C.ok }),
                    S.text('determinista', { x: 640, y: 900, size: 32, weight: 600, align: 'center', color: C.ok, pill: C.ok }),
                    S.text('mismo lenguaje', { x: 920, y: 900, size: 32, weight: 600, align: 'center', color: C.ok, pill: C.ok })];
      film.say('Y este es el resultado: {a}tres estados, ninguna lambda y ninguna ambigüedad, para exactamente el mismo lenguaje.', {
        start: () => A.show(0.12), a: () => showAll(tags, 0.7, 0.5),
      }, { gap: 1.0 });
    }

    // ======================================================================
    // 6 · Resumen
    // ======================================================================
    film.chapter('Resumen', C.ok);
    {
      const S = film.scene('Resumen');
      const xs = [150, 710, 1270], y = 250, w = 500, h = 370;
      const data = [
        ['AFD', C.afd, '$δ : Q × Σ → Q$', 'Un único camino', 'acepta si  $δ(q_0, x) ∈ F$'],
        ['AFN', C.afn, '$δ : Q × Σ → 2^Q$', 'Varios caminos a la vez', 'acepta si  $δ(q_0, x) ∩ F ≠ ∅$'],
        ['λ-AF', C.lam, '$δ : Q × (Σ ∪ {λ}) → 2^Q$', 'Además, saltos sin leer', 'acepta si  $δ̂(q_0, x) ∩ F ≠ ∅$'],
      ];
      const cards = data.map(([tag, col, sig, idea, acc], i) => [
        card(S, xs[i], y, w, h, col),
        S.text(tag, { x: xs[i] + 40, y: y + 66, size: 50, weight: 700, color: col }),
        S.text(idea, { x: xs[i] + 40, y: y + 150, size: 34, weight: 600 }),
        S.text(sig, { x: xs[i] + 40, y: y + 232, size: 36 }),
        S.text(acc, { x: xs[i] + 40, y: y + 310, size: 30, color: C.dim }),
      ]);
      const eq = [S.text('$≡$', { x: 680, y: y + h / 2, size: 72, align: 'center', color: C.hot }), S.text('$≡$', { x: 1240, y: y + h / 2, size: 72, align: 'center', color: C.hot })];
      const tips = ['La $λ$-clausura siempre incluye al propio estado.', 'Construye solo los subconjuntos alcanzables desde el inicial.', 'Un conjunto es final si contiene al menos un estado final.']
        .map((s, i) => [S.text(String(i + 1), { x: 186, y: 720 + i * 84, size: 30, weight: 700, align: 'center', color: C.hot, pill: C.hot }), S.text(s, { x: 260, y: 720 + i * 84, size: 38 })]);
      film.say('En resumen. {a}El determinista sigue un único camino. {b}El no determinista explora varios a la vez, y le basta con que uno llegue a un estado final. {c}Y con transiciones lambda puede, además, saltar sin leer.', {
        a: () => showAll(cards[0]), b: () => showAll(cards[1]), c: () => showAll(cards[2]),
      });
      film.say('{a}Los tres modelos son equivalentes: con la construcción de subconjuntos y la lambda clausura, cualquiera de ellos se convierte en un autómata determinista.', {
        a: () => { eq[0].show(0.5); eq[1].show(0.5, 0.3); },
      });
      film.say('Y tres reglas para el examen. {a}Uno: la clausura siempre incluye al propio estado. {b}Dos: construye solo los subconjuntos alcanzables. {c}Tres: un conjunto es final si contiene al menos un estado final.', {
        a: () => showAll(tips[0], 0.15), b: () => showAll(tips[1], 0.15), c: () => showAll(tips[2], 0.15),
      });
      film.say('Con esto tienes el tema dos. Ahora, a practicar con los ejercicios.', null, { gap: 1.0 });
    }

    return film.finish();
  };
});
