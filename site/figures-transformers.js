/* figures-transformers.js — interactive lesson figures for Phase 5 (NLP) and
   Phase 7 (transformers deep dive). Loads after lesson-figures.js, uses the
   shared LF toolkit, registers via LF.register. No deps, ES5 only, theme via
   CSS vars. Authoring is the same fenced ```figure block in docs/en.md. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider, clamp = LF.clamp, fmtInt = LF.fmtInt;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  function shell(host, label, hint, grid, outKids, cap) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [hint])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, outKids)]),
      el('div', { class: 'lf-cap' }, [cap])
    ]));
  }

  // ── attention-heatmap: QK^T scores, softmax rows, opacity = weight ─────────
  function attentionHeatmap(host) {
    var toks = ['The', 'cat', 'sat', 'on', 'the', 'mat'];
    var n = toks.length;
    // Fixed Q,K vectors (3-dim) per token; deterministic, no randomness.
    var Q = [[1.0, 0.2, 0.0], [0.3, 1.0, 0.1], [0.1, 0.4, 0.9], [0.6, 0.1, 0.5], [0.9, 0.3, 0.0], [0.2, 0.5, 0.8]];
    var K = [[0.9, 0.1, 0.0], [0.2, 1.0, 0.2], [0.0, 0.3, 1.0], [0.5, 0.2, 0.4], [0.9, 0.2, 0.1], [0.1, 0.4, 0.9]];
    var state = { T: 1.0 };
    var W = 520, CELL = 34, H = 30 + n * CELL + 16, PAD = (W - n * CELL) / 2;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var T = Math.max(0.05, state.T);
      var r, c, x, y;
      for (r = 0; r < n; r++) {
        var scores = [];
        for (c = 0; c < n; c++) { scores.push(dot(Q[r], K[c]) / T); }
        var mx = Math.max.apply(null, scores);
        var ex = scores.map(function (s) { return Math.exp(s - mx); });
        var sum = ex.reduce(function (a, b) { return a + b; }, 0);
        var probs = ex.map(function (e) { return e / sum; });
        for (c = 0; c < n; c++) {
          x = PAD + c * CELL; y = 30 + r * CELL;
          svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: (CELL - 2).toFixed(1), height: (CELL - 2).toFixed(1), fill: 'var(--blueprint,#3553ff)', 'fill-opacity': probs[c].toFixed(3), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '0.5' }));
        }
        svg.appendChild(svgEl('text', { x: (PAD - 6).toFixed(1), y: (y + CELL / 2).toFixed(1), 'text-anchor': 'end', 'font-size': '10', 'font-family': 'monospace', fill: 'var(--ink-soft,#555)' }, [document.createTextNode(toks[r])]));
      }
      for (c = 0; c < n; c++) {
        x = PAD + c * CELL;
        svg.appendChild(svgEl('text', { x: (x + CELL / 2 - 1).toFixed(1), y: '24', 'text-anchor': 'middle', 'font-size': '10', 'font-family': 'monospace', fill: 'var(--ink-mute,#777)' }, [document.createTextNode(toks[c])]));
      }
      meta.textContent = 'filas = consultas, columnas = claves  ·  cada fila hace softmax hasta 1  ·  ' + (T < 0.6 ? 'afilada / concentrada' : T > 1.6 ? 'difusa / borrosa' : 'equilibrada');
      formula.textContent = 'A = softmax(QKᵀ / T),  T = ' + esNum(T.toFixed(2)) + '   ·   opacidad de celda = peso de atención';
    };
    var grid = el('div', {}, [slider(state, 'T', 'temperatura', 0.2, 3.0, 0.05)]);
    shell(host, 'MAPA DE CALOR DE ATENCIÓN', 'arrastra T', grid, [svg, meta, formula],
      'Cada token de consulta puntúa cada token clave por producto punto, divide por la temperatura y luego hace softmax de la fila para que los pesos sumen uno. Las celdas más oscuras reciben más atención. Una temperatura más baja afila sobre una sola clave; una más alta dispersa el foco.');
    state._render();
  }

  // ── multihead-split: split d_model into num_heads of size d_model/heads ─────
  function multiheadSplit(host) {
    var state = { dModel: 512, heads: 8 };
    var W = 520, H = 200, PAD = 24;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var divisors = [1, 2, 4, 8, 16, 32, 64];
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var d = state.dModel, h = state.heads;
      var even = d % h === 0;
      var dh = Math.floor(d / h);
      var rowY = 40, barW = W - 2 * PAD, barH = 36;
      svg.appendChild(svgEl('rect', { x: PAD, y: rowY, width: barW, height: barH, fill: 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: (PAD + barW / 2).toFixed(1), y: (rowY - 6).toFixed(1), 'text-anchor': 'middle', 'font-size': '11', 'font-family': 'monospace', fill: 'var(--ink-soft,#555)' }, [document.createTextNode('d_model = ' + d)]));
      var splitY = 120;
      if (even) {
        var i;
        for (i = 0; i < h; i++) {
          var x = PAD + i * (barW / h);
          svg.appendChild(svgEl('rect', { x: (x + 1).toFixed(1), y: splitY, width: (barW / h - 2).toFixed(1), height: barH, fill: 'var(--blueprint,#3553ff)', 'fill-opacity': (0.35 + 0.5 * (i % 2)).toFixed(2), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '0.5' }));
          svg.appendChild(svgEl('line', { x1: (PAD + (i + 0.5) * (barW / h)).toFixed(1), y1: (rowY + barH).toFixed(1), x2: (PAD + (i + 0.5) * (barW / h)).toFixed(1), y2: splitY.toFixed(1), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '0.5', 'stroke-dasharray': '2 2' }));
        }
        svg.appendChild(svgEl('text', { x: (PAD + barW / 2).toFixed(1), y: (splitY + barH + 18).toFixed(1), 'text-anchor': 'middle', 'font-size': '11', 'font-family': 'monospace', fill: 'var(--ink-soft,#555)' }, [document.createTextNode(h + ' cabezas × d_head ' + dh)]));
        meta.textContent = 'cada cabeza ve una porción de ' + dh + ' dims  ·  params totales sin cambio: ' + h + ' × ' + dh + ' = ' + d;
      } else {
        svg.appendChild(svgEl('text', { x: (PAD + barW / 2).toFixed(1), y: (splitY + barH).toFixed(1), 'text-anchor': 'middle', 'font-size': '13', 'font-family': 'monospace', fill: 'var(--warn,#b8870f)' }, [document.createTextNode(d + ' no es divisible por ' + h)]));
        meta.textContent = 'elige un número de cabezas que divida d_model exactamente: ' + divisors.filter(function (x) { return d % x === 0; }).join(', ');
      }
      formula.textContent = 'd_head = d_model / num_heads = ' + d + ' / ' + h + (even ? ' = ' + dh : ' (no entero)');
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'dModel', 'd_model', 64, 1024, 64),
      slider(state, 'heads', 'num_heads', 1, 32, 1)
    ]);
    shell(host, 'DIVISIÓN MULTI-CABEZA', 'arrastra las dims', grid, [svg, meta, formula],
      'La atención multi-cabeza divide la dimensión del modelo en porciones iguales, una por cabeza, así que el número de cabezas debe dividir d_model exactamente. Cada cabeza atiende en su propio subespacio; las porciones se concatenan de vuelta a d_model, así que añadir cabezas no cuesta ancho total.');
    state._render();
  }

  // ── causal-mask: NxN grid, upper triangle masked (greyed) ──────────────────
  function causalMask(host) {
    var state = { n: 7 };
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var n = state.n;
      var PAD = 30, size = Math.min(W - 2 * PAD, H - 40);
      var cell = size / n;
      var ox = (W - size) / 2, oy = 14;
      var r, c, visible = 0;
      for (r = 0; r < n; r++) {
        for (c = 0; c < n; c++) {
          var masked = c > r;
          if (!masked) { visible++; }
          svg.appendChild(svgEl('rect', {
            x: (ox + c * cell).toFixed(1), y: (oy + r * cell).toFixed(1),
            width: (cell - 1.5).toFixed(1), height: (cell - 1.5).toFixed(1),
            fill: masked ? 'var(--bg-surface,#eee)' : 'var(--blueprint,#3553ff)',
            'fill-opacity': masked ? '0.5' : (c === r ? '0.95' : '0.55'),
            stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '0.5'
          }));
        }
      }
      var total = n * n;
      meta.textContent = visible + ' de ' + total + ' posiciones atienden  ·  ' + (total - visible) + ' enmascaradas  ·  el token i ve los tokens 0..i';
      formula.textContent = 'mask[i][j] = −∞ cuando j > i  →  softmax manda los pesos futuros a 0  (triángulo inferior = causal)';
    };
    var grid = el('div', {}, [slider(state, 'n', 'longitud de secuencia N', 2, 14, 1)]);
    shell(host, 'MÁSCARA CAUSAL', 'arrastra N', grid, [svg, meta, formula],
      'Una máscara causal pone cada puntaje futuro en menos infinito antes del softmax, así que cada token atiende solo a sí mismo y a los tokens anteriores. El triángulo superior gris es el futuro prohibido. Esta única restricción es lo que permite a un transformer generar de izquierda a derecha sin mirar adelante.');
    state._render();
  }

  // ── softmax-attention-scaling: why divide by sqrt(d_k) ─────────────────────
  function softmaxAttentionScaling(host) {
    var state = { dk: 64, scaled: 1 };
    var W = 520, H = 210, PAD = 30;
    var n = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // Fixed unit-scale base logits; raw dot-product std grows as sqrt(d_k).
    var base = [1.4, 0.9, 0.5, 0.1, -0.2, -0.5, -0.9, -1.3];
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var dk = state.dk;
      // Unscaled dot product magnitude scales ~ sqrt(dk); scaled divides it back.
      var spread = Math.sqrt(dk);
      var logits = base.map(function (b) { return state.scaled ? b * spread / Math.sqrt(dk) : b * spread; });
      var mx = Math.max.apply(null, logits);
      var ex = logits.map(function (z) { return Math.exp(z - mx); });
      var sum = ex.reduce(function (a, b) { return a + b; }, 0);
      var probs = ex.map(function (e) { return e / sum; });
      var pmax = Math.max.apply(null, probs);
      var ent = -probs.reduce(function (a, p) { return a + (p > 0 ? p * Math.log2(p) : 0); }, 0);
      var barW = (W - 2 * PAD) / n;
      probs.forEach(function (p, i) {
        var hh = p * (H - 2 * PAD);
        svg.appendChild(svgEl('rect', { x: (PAD + i * barW + 2).toFixed(1), y: (H - PAD - hh).toFixed(1), width: (barW - 4).toFixed(1), height: hh.toFixed(1), fill: 'var(--blueprint,#3553ff)', 'fill-opacity': '0.75' }));
      });
      svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
      status.innerHTML = (pmax * 100).toFixed(0) + '% <small>en el token principal</small>';
      meta.textContent = (state.scaled ? 'escalado por 1/√d_k: ' : 'sin escalar: ') + (pmax > 0.85 ? 'softmax saturado, los gradientes se desvanecen' : 'la distribución se mantiene calibrada') + '  ·  entropía ' + esNum(ent.toFixed(2)) + ' bits';
      formula.textContent = state.scaled ? 'softmax(QKᵀ / √d_k),  d_k = ' + dk + ',  √d_k = ' + esNum(spread.toFixed(1)) : 'softmax(QKᵀ),  la varianza crece con d_k = ' + dk;
    };
    var sel = LF.select(state, 'scaled', 'escalado', [['escalado  (÷ √d_k)', 1], ['sin escalar', 0]]);
    // select stores string; coerce on render
    var origRender = state._render;
    state._render = function () { state.scaled = Number(state.scaled); origRender(); };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'dk', 'dim de cabeza d_k', 8, 256, 8),
      sel
    ]);
    shell(host, 'ESCALADO DE SOFTMAX', 'alterna el divisor √d_k', grid, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula],
      'Los productos punto crecen con la dimensión de cabeza, así que sin escalar los puntajes se vuelven grandes y el softmax satura sobre un token, matando el gradiente. Dividir por la raíz cuadrada de d_k cancela ese crecimiento y mantiene la distribución de atención calibrada en cualquier dimensión.');
    state._render();
  }

  // ── word-vector-arithmetic: king - man + woman ≈ queen ─────────────────────
  function wordVectorArithmetic(host) {
    var state = { t: 1.0 };
    var W = 520, H = 260, PAD = 36;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // Fixed 2D embedding space. Gender axis horizontal, royalty axis vertical.
    var pts = { man: [1.0, 1.0], woman: [3.0, 1.0], king: [1.0, 4.0], queen: [3.0, 4.0] };
    function px(x) { return PAD + (x + 0.5) / 4.5 * (W - 2 * PAD); }
    function py(y) { return H - PAD - (y) / 5 * (H - 2 * PAD); }
    function dot(label, x, y, color) {
      svg.appendChild(svgEl('circle', { cx: px(x).toFixed(1), cy: py(y).toFixed(1), r: '5', fill: color }));
      svg.appendChild(svgEl('text', { x: (px(x) + 8).toFixed(1), y: (py(y) + 4).toFixed(1), 'font-size': '11', 'font-family': 'monospace', fill: 'var(--ink-soft,#555)' }, [document.createTextNode(label)]));
    }
    function arrow(x1, y1, x2, y2, color, dash) {
      svg.appendChild(svgEl('line', { x1: px(x1).toFixed(1), y1: py(y1).toFixed(1), x2: px(x2).toFixed(1), y2: py(y2).toFixed(1), stroke: color, 'stroke-width': '1.6', 'stroke-dasharray': dash || '' }));
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      // result = king - man + woman, animated along t from king toward result.
      var resX = pts.king[0] - pts.man[0] + pts.woman[0];
      var resY = pts.king[1] - pts.man[1] + pts.woman[1];
      var t = clamp(state.t, 0, 1);
      var curX = pts.king[0] + t * (resX - pts.king[0]);
      var curY = pts.king[1] + t * (resY - pts.king[1]);
      arrow(pts.man[0], pts.man[1], pts.king[0], pts.king[1], 'var(--rule-soft,#ccc)', '3 3');
      arrow(pts.woman[0], pts.woman[1], pts.queen[0], pts.queen[1], 'var(--rule-soft,#ccc)', '3 3');
      arrow(pts.king[0], pts.king[1], curX, curY, 'var(--blueprint,#3553ff)');
      dot('man', pts.man[0], pts.man[1], 'var(--ink-mute,#999)');
      dot('woman', pts.woman[0], pts.woman[1], 'var(--ink-mute,#999)');
      dot('king', pts.king[0], pts.king[1], 'var(--blueprint,#3553ff)');
      dot('queen', pts.queen[0], pts.queen[1], 'var(--warn,#b8870f)');
      svg.appendChild(svgEl('circle', { cx: px(curX).toFixed(1), cy: py(curY).toFixed(1), r: '4', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.5' }));
      var dist = Math.sqrt(Math.pow(curX - pts.queen[0], 2) + Math.pow(curY - pts.queen[1], 2));
      meta.textContent = 'el resultado aterriza en (' + esNum(curX.toFixed(1)) + ', ' + esNum(curY.toFixed(1)) + ')  ·  distancia a "queen" ' + esNum(dist.toFixed(2)) + (dist < 0.05 ? '  ·  coincidencia' : '');
      formula.textContent = 'king − man + woman ≈ queen   ·   el mismo offset (man→king) lleva woman→queen';
    };
    var grid = el('div', {}, [slider(state, 't', 'recorre la aritmética', 0, 1, 0.02)]);
    shell(host, 'ARITMÉTICA DE VECTORES DE PALABRAS', 'arrastra para sumar los vectores', grid, [svg, meta, formula],
      'Word2Vec organiza palabras de modo que las relaciones se vuelven direcciones. El vector de man a king es el mismo que de woman a queen, así que restar man y sumar woman a king aterriza casi exactamente en queen. El significado se vuelve geometría, y la analogía se vuelve suma de vectores.');
    state._render();
  }

  // ── bpe-merge: step through byte-pair-encoding merges ──────────────────────
  function bpeMerge(host) {
    var state = { step: 0 };
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var rows = el('div', {});
    // Toy corpus of word counts (split into chars, words end in stop marker _).
    var corpus = [['l o w _', 5], ['l o w e r _', 2], ['n e w e s t _', 6], ['w i d e s t _', 3]];
    // Precompute the deterministic merge sequence.
    function tokenizeAll(words) { return words.map(function (w) { return [w[0].split(' '), w[1]]; }); }
    function pairCounts(toks) {
      var counts = {}, order = [];
      toks.forEach(function (t) {
        var arr = t[0], cnt = t[1], i;
        for (i = 0; i < arr.length - 1; i++) {
          var key = arr[i] + ' ' + arr[i + 1];
          if (counts[key] === undefined) { counts[key] = 0; order.push(key); }
          counts[key] += cnt;
        }
      });
      return { counts: counts, order: order };
    }
    function bestPair(toks) {
      var pc = pairCounts(toks), best = null, bestN = -1;
      pc.order.forEach(function (k) { if (pc.counts[k] > bestN) { bestN = pc.counts[k]; best = k; } });
      return best === null ? null : { pair: best, count: bestN };
    }
    function applyMerge(toks, pair) {
      var parts = pair.split(' '), a = parts[0], b = parts[1], merged = a + b;
      return toks.map(function (t) {
        var arr = t[0], out = [], i = 0;
        while (i < arr.length) {
          if (i < arr.length - 1 && arr[i] === a && arr[i + 1] === b) { out.push(merged); i += 2; }
          else { out.push(arr[i]); i += 1; }
        }
        return [out, t[1]];
      });
    }
    var merges = [];
    (function () {
      var toks = tokenizeAll(corpus), step;
      for (step = 0; step < 10; step++) {
        var bp = bestPair(toks);
        if (!bp || bp.count < 2) { break; }
        merges.push(bp);
        toks = applyMerge(toks, bp.pair);
      }
    })();
    var MAXSTEP = merges.length;
    function countTokens(toks) { return toks.reduce(function (a, t) { return a + t[0].length; }, 0); }
    function vocabAt(s) {
      var v = {};
      'l o w e r n s t i d _'.split(' ').forEach(function (c) { v[c] = 1; });
      var i; for (i = 0; i < s; i++) { var p = merges[i].pair.split(' '); v[p[0] + p[1]] = 1; }
      return Object.keys(v).length;
    }
    state._render = function () {
      var s = clamp(Math.round(state.step), 0, MAXSTEP);
      var toks = tokenizeAll(corpus), i;
      for (i = 0; i < s; i++) { toks = applyMerge(toks, merges[i].pair); }
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      toks.forEach(function (t) {
        var line = el('div', { class: 'lf-formula', style: 'margin-top:2px' }, [
          t[0].join(' · ') + '   (×' + t[1] + ')'
        ]);
        rows.appendChild(line);
      });
      var tc = countTokens(toks), vc = vocabAt(s);
      var nextStr = s < MAXSTEP ? 'siguiente fusión: "' + merges[s].pair.replace(' ', '" + "') + '" (freq ' + merges[s].count + ')' : 'ningún par ocurre dos veces: las fusiones se detienen';
      meta.textContent = 'paso ' + s + ' de ' + MAXSTEP + '  ·  vocabulario ' + vc + ' símbolos  ·  ' + tc + ' tokens en el corpus';
      formula.textContent = nextStr;
    };
    var grid = el('div', {}, [slider(state, 'step', 'paso de fusión', 0, MAXSTEP, 1)]);
    shell(host, 'FUSIÓN BPE', 'avanza en las fusiones', grid, [rows, meta, formula],
      'El byte-pair encoding parte de los caracteres y fusiona repetidamente el par adyacente más frecuente en un nuevo símbolo. Cada fusión añade una entrada al vocabulario y acorta el corpus. Secuencias comunes como "es" y "est" se vuelven tokens únicos, así que el texto frecuente se empaqueta en menos tokens mientras las palabras raras siguen recurriendo a piezas.');
    state._render();
  }

  // ── gqa-kv-sharing: query heads sharing kv heads (MHA / GQA / MQA) ──────────
  function gqaKvSharing(host) {
    var state = { qHeads: 8, kvHeads: 2 };
    var W = 520, H = 220;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var q = state.qHeads;
      var kv = clamp(state.kvHeads, 1, q);
      if (state.kvHeads > q) { state.kvHeads = q; kv = q; }
      // Snap kv to a divisor of q for clean grouping.
      var divs = [], d; for (d = 1; d <= q; d++) { if (q % d === 0) { divs.push(d); } }
      var nearest = divs[0];
      divs.forEach(function (x) { if (Math.abs(x - kv) <= Math.abs(nearest - kv)) { nearest = x; } });
      kv = nearest;
      var perGroup = q / kv;
      var qY = 36, kvY = 168, r = 9;
      var qStep = (W - 60) / q, kvStep = (W - 60) / kv;
      var i;
      for (i = 0; i < kv; i++) {
        var kx = 30 + (i + 0.5) * kvStep;
        svg.appendChild(svgEl('rect', { x: (kx - 14).toFixed(1), y: kvY.toFixed(1), width: '28', height: '20', fill: 'var(--warn,#b8870f)', 'fill-opacity': '0.7' }));
      }
      svg.appendChild(svgEl('text', { x: '30', y: (kvY + 38).toFixed(1), 'font-size': '10', 'font-family': 'monospace', fill: 'var(--ink-mute,#777)' }, [document.createTextNode(kv + (kv > 1 ? ' cabezas kv' : ' cabeza kv'))]));
      for (i = 0; i < q; i++) {
        var qx = 30 + (i + 0.5) * qStep;
        var grp = Math.floor(i / perGroup);
        var kx2 = 30 + (grp + 0.5) * kvStep;
        svg.appendChild(svgEl('line', { x1: qx.toFixed(1), y1: (qY + r).toFixed(1), x2: kx2.toFixed(1), y2: kvY.toFixed(1), stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1' }));
        svg.appendChild(svgEl('circle', { cx: qx.toFixed(1), cy: qY.toFixed(1), r: String(r), fill: 'var(--blueprint,#3553ff)', 'fill-opacity': '0.8' }));
      }
      svg.appendChild(svgEl('text', { x: '30', y: '20', 'font-size': '10', 'font-family': 'monospace', fill: 'var(--ink-mute,#777)' }, [document.createTextNode(q + ' cabezas de consulta')]));
      var mode = kv === q ? 'MHA (una kv por consulta)' : kv === 1 ? 'MQA (todas las consultas comparten una kv)' : 'GQA (' + perGroup + ' consultas por kv)';
      var factor = q / kv;
      status.innerHTML = esNum(factor.toFixed(factor < 10 ? 1 : 0)) + 'x <small>kv-cache más pequeña</small>';
      meta.textContent = mode + '  ·  ' + q + ' cabezas de consulta → ' + kv + ' cabezas kv';
      formula.textContent = 'reducción de kv-cache = query_heads / kv_heads = ' + q + ' / ' + kv + ' = ' + esNum(factor.toFixed(2)) + 'x';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'qHeads', 'cabezas de consulta', 1, 16, 1),
      slider(state, 'kvHeads', 'cabezas kv (grupos)', 1, 16, 1)
    ]);
    shell(host, 'COMPARTICIÓN KV GQA', 'arrastra los conteos de cabezas', grid, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula],
      'Cada cabeza de consulta conserva su propia proyección, pero varias pueden compartir una cabeza key-value. Una kv por consulta es atención multi-cabeza completa; una kv para todas es multi-query; unos pocos grupos intermedios es atención grouped-query. Menos cabezas kv encogen el caché por la razón de cabezas de consulta a kv, conservando la mayoría de la calidad.');
    state._render();
  }

  // ── transformer-residual: one block with residual skip connections ─────────
  function transformerResidual(host) {
    var state = { skip: 1 };
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function box(x, y, w, h, label, fill) {
      svg.appendChild(svgEl('rect', { x: x, y: y, width: w, height: h, rx: '3', fill: fill || 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: (x + w / 2).toFixed(1), y: (y + h / 2 + 4).toFixed(1), 'text-anchor': 'middle', 'font-size': '11', 'font-family': 'monospace', fill: 'var(--ink-soft,#555)' }, [document.createTextNode(label)]));
    }
    function flow(x1, y1, x2, y2, color) {
      svg.appendChild(svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || 'var(--ink-mute,#999)', 'stroke-width': '1.6' }));
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var cx = W / 2, bw = 150, bh = 30, lx = cx - bw / 2;
      var skip = state.skip ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#eee)';
      // main spine
      flow(cx, 16, cx, 36);
      box(lx, 36, bw, bh, 'auto-atención', 'var(--blueprint,#3553ff)');
      var attnAdd = 86;
      flow(cx, 66, cx, attnAdd);
      box(cx - 36, attnAdd, 72, 24, 'suma y norm');
      flow(cx, attnAdd + 24, cx, attnAdd + 44);
      box(lx, attnAdd + 44, bw, bh, 'FFN', 'var(--blueprint,#3553ff)');
      var ffnAdd = attnAdd + 78;
      flow(cx, attnAdd + 44 + bh, cx, ffnAdd);
      box(cx - 36, ffnAdd, 72, 24, 'suma y norm');
      flow(cx, ffnAdd + 24, cx, ffnAdd + 40);
      // input/output labels
      svg.appendChild(svgEl('text', { x: cx.toFixed(1), y: '12', 'text-anchor': 'middle', 'font-size': '10', 'font-family': 'monospace', fill: 'var(--ink-mute,#777)' }, [document.createTextNode('x in')]));
      svg.appendChild(svgEl('text', { x: cx.toFixed(1), y: (ffnAdd + 38).toFixed(1), 'text-anchor': 'middle', 'font-size': '10', 'font-family': 'monospace', fill: 'var(--ink-mute,#777)' }, [document.createTextNode('x out')]));
      // residual skips (curve around the blocks)
      var rx = cx + bw / 2 + 24;
      svg.appendChild(svgEl('path', { d: 'M ' + cx + ' 30 C ' + rx + ' 30, ' + rx + ' ' + attnAdd + ', ' + (cx + 36) + ' ' + (attnAdd + 12), fill: 'none', stroke: skip, 'stroke-width': '2', 'stroke-dasharray': '5 3' }));
      svg.appendChild(svgEl('path', { d: 'M ' + cx + ' ' + (attnAdd + 30) + ' C ' + rx + ' ' + (attnAdd + 30) + ', ' + rx + ' ' + ffnAdd + ', ' + (cx + 36) + ' ' + (ffnAdd + 12), fill: 'none', stroke: skip, 'stroke-width': '2', 'stroke-dasharray': '5 3' }));
      meta.textContent = state.skip ? 'residual activado: la entrada se vuelve a sumar después de cada subcapa, así que los gradientes fluyen directo' : 'residual desactivado: pilas profundas de estos bloques dejan de entrenar, los gradientes se desvanecen';
      formula.textContent = 'x → x + Attention(Norm(x)) → x + FFN(Norm(x))   ·   el + es la conexión de salto';
    };
    var grid = el('div', {}, [LF.select(state, 'skip', 'salto residual', [['activado', 1], ['desactivado', 0]])]);
    var orig = state._render;
    state._render = function () { state.skip = Number(state.skip); orig(); };
    shell(host, 'BLOQUE TRANSFORMER', 'alterna el residual', grid, [svg, meta, formula],
      'Un bloque transformer son dos subcapas: auto-atención, luego una red de alimentación hacia adelante, cada una envuelta en suma y norm. Las líneas discontinuas son los saltos residuales que llevan la entrada x hacia adelante y la vuelven a sumar después de cada subcapa. Esos saltos son lo que permite apilar cientos de bloques sin que el gradiente muera en el descenso.');
    state._render();
  }

  // ── flash-attention-memory: O(N^2) standard vs O(N) tiled ──────────────────
  function flashAttentionMemory(host) {
    var state = { logN: 12 };
    var W = 520, H = 220, PAD = 36;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var bytesPerEl = 2; // bf16 score
    function human(x) { var u = ['B', 'KB', 'MB', 'GB', 'TB']; var i = 0; while (x >= 1024 && i < u.length - 1) { x /= 1024; i++; } return esNum(x.toFixed(x < 10 ? 1 : 0)) + ' ' + u[i]; }
    var NMIN = 9, NMAX = 18; // 2^9 .. 2^18 tokens
    function stdBytes(N) { return N * N * bytesPerEl; }
    function flashBytes(N) { var blk = 128; return N * blk * bytesPerEl; }
    function px(ln) { return PAD + (ln - NMIN) / (NMAX - NMIN) * (W - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var ymax = Math.log2(stdBytes(Math.pow(2, NMAX)));
      var ymin = Math.log2(flashBytes(Math.pow(2, NMIN)));
      function py(bytes) { return H - PAD - (Math.log2(bytes) - ymin) / (ymax - ymin) * (H - 2 * PAD); }
      function curve(fn, color) {
        var d = '', i; for (i = 0; i <= 80; i++) { var ln = NMIN + (NMAX - NMIN) * i / 80; var N = Math.pow(2, ln); d += (i ? 'L' : 'M') + px(ln).toFixed(1) + ' ' + py(fn(N)).toFixed(1) + ' '; }
        svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: color, 'stroke-width': '2' }));
      }
      curve(stdBytes, 'var(--warn,#b8870f)');
      curve(flashBytes, 'var(--blueprint,#3553ff)');
      var ln = state.logN, N = Math.pow(2, ln);
      var sx = px(ln);
      svg.appendChild(svgEl('line', { x1: sx, y1: PAD, x2: sx, y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(svgEl('circle', { cx: sx.toFixed(1), cy: py(stdBytes(N)).toFixed(1), r: '4', fill: 'var(--warn,#b8870f)' }));
      svg.appendChild(svgEl('circle', { cx: sx.toFixed(1), cy: py(flashBytes(N)).toFixed(1), r: '4', fill: 'var(--blueprint,#3553ff)' }));
      var sb = stdBytes(N), fb = flashBytes(N), saved = sb / fb;
      num.innerHTML = esNum(saved.toFixed(saved < 10 ? 1 : 0)) + 'x <small>menos memoria</small>';
      meta.textContent = 'N = ' + fmtInt(N) + '  ·  estándar (naranja) ' + human(sb) + '  ·  flash (azul) ' + human(fb);
      formula.textContent = 'el estándar materializa la matriz completa N×N: O(N²)  ·  flash la trocea y nunca la almacena: O(N)';
    };
    var grid = el('div', {}, [slider(state, 'logN', 'longitud de secuencia (2^x)', NMIN, NMAX, 1, function (v) { return fmtInt(Math.pow(2, v)); })]);
    shell(host, 'MEMORIA DE FLASH ATTENTION', 'arrastra la longitud de secuencia', grid, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula],
      'La atención estándar escribe la matriz completa de puntajes N×N en memoria, así que crece con el cuadrado de la longitud de secuencia y pronto domina. FlashAttention calcula la atención en bloques (tiles) y nunca materializa esa matriz, así que su memoria crece linealmente. Las dos curvas se separan rápido: en contexto largo el ahorro es de órdenes de magnitud.');
    state._render();
  }

  LF.register({
    'attention-heatmap': attentionHeatmap,
    'multihead-split': multiheadSplit,
    'causal-mask': causalMask,
    'softmax-attention-scaling': softmaxAttentionScaling,
    'word-vector-arithmetic': wordVectorArithmetic,
    'bpe-merge': bpeMerge,
    'gqa-kv-sharing': gqaKvSharing,
    'transformer-residual': transformerResidual,
    'flash-attention-memory': flashAttentionMemory
  });
})();
