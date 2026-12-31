/* figures-nlp2.js — interactive lesson figures for Phase 5 (NLP foundations to
   advanced). Loads after lesson-figures.js, uses the shared LF toolkit, registers
   via LF.register. No deps, ES5 only, theme via CSS vars. Authoring is the same
   fenced ```figure block in docs/en.md. */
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

  function svgText(x, y, str, anchor, fill, size) {
    return svgEl('text', { x: x, y: y, 'text-anchor': anchor || 'start', 'font-size': size || '10', 'font-family': 'monospace', fill: fill || 'var(--ink-soft,#555)' }, [document.createTextNode(str)]);
  }

  // ── bow-tfidf: raw term frequency vs tf-idf = tf · log(N/df) ────────────────
  function bowTfidf(host) {
    var state = { term: 0 };
    // Three short documents, fixed counts. N = 3 docs.
    var docs = [
      { name: 'doc1', tf: { the: 4, cat: 2, sat: 1, mat: 1 } },
      { name: 'doc2', tf: { the: 3, dog: 2, ran: 1 } },
      { name: 'doc3', tf: { the: 5, cat: 1, fox: 2 } }
    ];
    var terms = ['the', 'cat', 'sat', 'mat', 'dog', 'ran', 'fox'];
    var N = docs.length;
    function df(t) { var c = 0, i; for (i = 0; i < docs.length; i++) { if (docs[i].tf[t]) { c++; } } return c; }
    var rows = el('div', {});
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var t = terms[clamp(Math.round(state.term), 0, terms.length - 1)];
      var dft = df(t);
      var idf = Math.log(N / dft);
      while (rows.firstChild) { rows.removeChild(rows.firstChild); }
      var maxW = 0, i;
      for (i = 0; i < docs.length; i++) { var w = (docs[i].tf[t] || 0) * idf; if (w > maxW) { maxW = w; } }
      maxW = Math.max(maxW, 0.001);
      docs.forEach(function (d) {
        var tf = d.tf[t] || 0;
        var w = tf * idf;
        var bar = el('i'); bar.style.width = (w / maxW * 100).toFixed(1) + '%';
        if (w <= 0.0001) { bar.style.background = 'var(--rule-soft,#ccc)'; }
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [
          el('label', {}, [d.name + '  tf=' + tf, el('b', {}, [esNum(w.toFixed(3))])]),
          el('div', { class: 'lf-bar' }, [bar])
        ]));
      });
      meta.textContent = '"' + t + '" aparece en ' + dft + ' de ' + N + ' docs  ·  ' + (dft === N ? 'en todos los docs: idf 0, el peso colapsa' : dft === 1 ? 'raro: un idf alto eleva su peso' : 'idf ' + esNum(idf.toFixed(3)));
      formula.textContent = 'tf-idf = tf · log(N / df) = tf · log(' + N + ' / ' + dft + ') = tf · ' + esNum(idf.toFixed(3));
    };
    var sel = LF.select(state, 'term', 'término', terms.map(function (t, i) { return [t, i]; }));
    var orig = state._render;
    state._render = function () { state.term = Number(state.term); orig(); };
    var grid = el('div', {}, [sel]);
    shell(host, 'BOLSAS DE PALABRAS / TF-IDF', 'elige un término', grid, [rows, meta, formula],
      'Las bolsas de palabras cuentan la frecuencia cruda, así que "the" parece importante en todas partes. TF-IDF multiplica cada conteo por log(N sobre la frecuencia de documento): una palabra que está en todos los documentos tiene idf cero y su peso colapsa, mientras que una palabra que solo está en un documento obtiene un idf alto y sube. Las palabras raras y discriminativas ganan.');
    state._render();
  }

  // ── rnn-unroll: h_t = tanh(W h_{t-1} + U x_t) as a chain of cells ───────────
  function rnnUnroll(host) {
    var state = { len: 5 };
    var W = 520, H = 200;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var Wh = 0.6, Ux = 0.5, xs = [1.0, -0.5, 0.8, 0.2, -0.3, 0.6, -0.1, 0.4];
    state._render = function () {
      while (svg.firstChild) { svg.removeChild(svg.firstChild); }
      var n = clamp(Math.round(state.len), 1, 8);
      var step = (W - 60) / n, cy = 96, cw = Math.min(48, step - 16), ch = 40;
      var h = 0, i;
      for (i = 0; i < n; i++) {
        var cx = 30 + i * step + (step - cw) / 2;
        var ccx = cx + cw / 2;
        h = Math.tanh(Wh * h + Ux * xs[i]);
        if (i > 0) {
          var prevCx = 30 + (i - 1) * step + (step - cw) / 2 + cw;
          svg.appendChild(svgEl('line', { x1: prevCx.toFixed(1), y1: (cy + ch / 2).toFixed(1), x2: cx.toFixed(1), y2: (cy + ch / 2).toFixed(1), stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6' }));
        }
        svg.appendChild(svgEl('rect', { x: cx.toFixed(1), y: cy.toFixed(1), width: cw.toFixed(1), height: ch.toFixed(1), rx: '3', fill: 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
        svg.appendChild(svgText(ccx.toFixed(1), (cy + ch / 2 + 4).toFixed(1), 'h' + i, 'middle', 'var(--ink-soft,#555)', '11'));
        svg.appendChild(svgText(ccx.toFixed(1), (cy - 22).toFixed(1), 'x' + i, 'middle', 'var(--ink-mute,#777)', '10'));
        svg.appendChild(svgEl('line', { x1: ccx.toFixed(1), y1: (cy - 16).toFixed(1), x2: ccx.toFixed(1), y2: cy.toFixed(1), stroke: 'var(--ink-mute,#999)', 'stroke-width': '1' }));
        svg.appendChild(svgText(ccx.toFixed(1), (cy + ch + 16).toFixed(1), esNum(h.toFixed(2)), 'middle', 'var(--blueprint,#3553ff)', '9'));
      }
      meta.textContent = 'longitud de la secuencia ' + n + '  ·  el estado pasa de izquierda a derecha  ·  h' + (n - 1) + ' final = ' + esNum(h.toFixed(3));
      formula.textContent = 'h_t = tanh(W · h_{t-1} + U · x_t)   ·   W = ' + Wh + ', U = ' + Ux + '  (los mismos pesos en cada paso)';
    };
    var grid = el('div', {}, [slider(state, 'len', 'longitud de la secuencia', 1, 8, 1)]);
    shell(host, 'RNN DESPLEGADA', 'arrastra la longitud', grid, [svg, meta, formula],
      'Una red recurrente es una celda aplicada en cada paso de tiempo, compartiendo los mismos pesos. Desplegada a lo largo del tiempo se convierte en una cadena: cada celda integra la nueva entrada en el estado oculto anterior con tanh, y luego pasa el resultado hacia adelante. El estado final ha visto la secuencia completa, lo que también explica por qué en secuencias largas el gradiente es difícil de propagar hacia atrás.');
    state._render();
  }

  // ── lstm-gates: forget erases, input writes, output exposes the cell state ──
  function lstmGates(host) {
    var state = { f: 0.7, i: 0.5, o: 0.8 };
    var W = 520, H = 180;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var cPrev = 1.0, cand = 0.8; // previous cell state, candidate value
    function bar(x, y, w, val, vmax, color, label) {
      var hh = Math.abs(val) / vmax * 60;
      svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: (y - hh).toFixed(1), width: w.toFixed(1), height: hh.toFixed(1), fill: color, 'fill-opacity': '0.75' }));
      svg.appendChild(svgEl('line', { x1: x.toFixed(1), y1: y.toFixed(1), x2: (x + w).toFixed(1), y2: y.toFixed(1), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
      svg.appendChild(svgText((x + w / 2).toFixed(1), (y + 16).toFixed(1), label, 'middle', 'var(--ink-mute,#777)', '9'));
      svg.appendChild(svgText((x + w / 2).toFixed(1), (y - hh - 4).toFixed(1), esNum(val.toFixed(2)), 'middle', 'var(--ink-soft,#555)', '9'));
    }
    state._render = function () {
      while (svg.firstChild) { svg.removeChild(svg.firstChild); }
      var kept = state.f * cPrev;
      var written = state.i * cand;
      var cNew = kept + written;
      var hOut = state.o * Math.tanh(cNew);
      var baseY = 120, bw = 70, gap = 24, x0 = 36, vmax = 2.0;
      bar(x0, baseY, bw, cPrev, vmax, 'var(--ink-mute,#999)', 'c_{t-1}');
      bar(x0 + (bw + gap), baseY, bw, kept, vmax, 'var(--warn,#b8870f)', 'f·c (conservado)');
      bar(x0 + 2 * (bw + gap), baseY, bw, written, vmax, 'var(--blueprint,#3553ff)', 'i·g (escrito)');
      bar(x0 + 3 * (bw + gap), baseY, bw, cNew, vmax, 'var(--blueprint,#3553ff)', 'c_t');
      bar(x0 + 4 * (bw + gap), baseY, bw, hOut, vmax, 'var(--blueprint,#3553ff)', 'h_t = o·tanh');
      meta.textContent = 'olvido conserva ' + (state.f * 100).toFixed(0) + '% del estado viejo  ·  entrada escribe ' + (state.i * 100).toFixed(0) + '% del candidato  ·  salida expone ' + (state.o * 100).toFixed(0) + '%';
      formula.textContent = 'c_t = f · c_{t-1} + i · g  =  ' + esNum(state.f.toFixed(2)) + '·' + esNum(cPrev.toFixed(1)) + ' + ' + esNum(state.i.toFixed(2)) + '·' + esNum(cand.toFixed(1)) + ' = ' + esNum(cNew.toFixed(2)) + '   ·   h_t = o · tanh(c_t)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'f', 'puerta de olvido f', 0, 1, 0.02),
      slider(state, 'i', 'puerta de entrada i', 0, 1, 0.02),
      slider(state, 'o', 'puerta de salida o', 0, 1, 0.02)
    ]);
    shell(host, 'PUERTAS DE LSTM', 'arrastra las puertas', grid, [svg, meta, formula],
      'El estado de celda de una LSTM es una memoria que las puertas editan. La puerta de olvido borra parte del estado viejo, la puerta de entrada escribe parte de un nuevo candidato, y los dos se suman para formar el siguiente estado de celda. La puerta de salida controla entonces cuánto de ese estado se filtra como el vector oculto. Puertas cerca de cero o de uno permiten que la celda sostenga un valor durante muchos pasos sin que el gradiente se desvanezca.');
    state._render();
  }

  // ── seq2seq-alignment: encoder-decoder attention, rows sum to 1 ─────────────
  function seq2seqAlignment(host) {
    var state = { sharp: 1.0 };
    var src = ['the', 'red', 'house', '.'];
    var tgt = ['la', 'maison', 'rouge', '.'];
    // Base alignment logits: target row -> source columns. Reordering captured.
    var base = [
      [2.0, 0.2, 0.4, 0.1],
      [0.3, 0.5, 2.2, 0.1],
      [0.2, 2.1, 0.5, 0.1],
      [0.1, 0.1, 0.2, 2.4]
    ];
    var W = 520, H = 300, PAD = 70;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var n = src.length;
    var CELL = Math.min((W - PAD - 14) / n, (H - 30 - 14) / n);
    state._render = function () {
      while (svg.firstChild) { svg.removeChild(svg.firstChild); }
      var s = Math.max(0.1, state.sharp), r, c;
      for (r = 0; r < n; r++) {
        var row = base[r].map(function (z) { return Math.exp(z * s); });
        var sum = row.reduce(function (a, b) { return a + b; }, 0);
        var probs = row.map(function (e) { return e / sum; });
        for (c = 0; c < n; c++) {
          var x = PAD + c * CELL, y = 30 + r * CELL;
          svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: (CELL - 2).toFixed(1), height: (CELL - 2).toFixed(1), fill: 'var(--blueprint,#3553ff)', 'fill-opacity': probs[c].toFixed(3), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '0.5' }));
        }
        svg.appendChild(svgText((PAD - 6).toFixed(1), (30 + r * CELL + CELL / 2).toFixed(1), tgt[r], 'end', 'var(--ink-soft,#555)', '10'));
      }
      for (c = 0; c < n; c++) {
        svg.appendChild(svgText((PAD + c * CELL + CELL / 2).toFixed(1), '24', src[c], 'middle', 'var(--ink-mute,#777)', '10'));
      }
      meta.textContent = 'filas = tokens objetivo, columnas = tokens fuente  ·  cada fila hace softmax a 1  ·  las celdas fuera de la diagonal muestran el reordenamiento';
      formula.textContent = 'context_t = Σ_s align[t][s] · encoder_s   ·   align = softmax sobre la fuente para cada token objetivo';
    };
    var grid = el('div', {}, [slider(state, 'sharp', 'nitidez de la alineación', 0.2, 3.0, 0.05)]);
    shell(host, 'ALEACIÓN SEQ2SEQ', 'arrastra la nitidez', grid, [svg, meta, formula],
      'La atención le da al decoder una alineación suave sobre la fuente. Cada token objetivo lee una mezcla ponderada de todos los estados del encoder, y esos pesos hacen softmax a uno a lo largo de la fila de la fuente. Aquí "maison" atiende a "house" y "rouge" a "red", así que las celdas fuera de la diagonal revelan el reordenamiento que la traducción necesita. Pesos más nítidos eligen una palabra fuente; pesos más planos mezclan varias.');
    state._render();
  }

  // ── edit-distance: Levenshtein DP matrix, min-edit path, distance readout ───
  function editDistance(host) {
    var pairs = [['kitten', 'sitting'], ['flaw', 'lawn'], ['sunday', 'saturday'], ['book', 'back']];
    var state = { pair: 0 };
    var W = 520, H = 250;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      while (svg.firstChild) { svg.removeChild(svg.firstChild); }
      var pr = pairs[clamp(Math.round(state.pair), 0, pairs.length - 1)];
      var a = pr[0], b = pr[1], m = a.length, n = b.length;
      var D = [], i, j;
      for (i = 0; i <= m; i++) { D.push([]); for (j = 0; j <= n; j++) { D[i].push(0); } }
      for (i = 0; i <= m; i++) { D[i][0] = i; }
      for (j = 0; j <= n; j++) { D[0][j] = j; }
      for (i = 1; i <= m; i++) {
        for (j = 1; j <= n; j++) {
          var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
          D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + cost);
        }
      }
      // Backtrace the min-edit path.
      var path = {}; i = m; j = n;
      while (i > 0 || j > 0) {
        path[i + ',' + j] = 1;
        if (i > 0 && j > 0) {
          var cst = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
          if (D[i][j] === D[i - 1][j - 1] + cst) { i--; j--; continue; }
        }
        if (i > 0 && D[i][j] === D[i - 1][j] + 1) { i--; continue; }
        j--;
      }
      path['0,0'] = 1;
      var ox = 70, oy = 56, cell = Math.min(46, (W - ox - 12) / (n + 1), (H - oy - 12) / (m + 1));
      for (j = 0; j <= n; j++) { if (j > 0) { svg.appendChild(svgText((ox + j * cell + cell / 2).toFixed(1), (oy - cell / 2 + 4).toFixed(1), b.charAt(j - 1), 'middle', 'var(--ink-mute,#777)', '11')); } }
      for (i = 0; i <= m; i++) { if (i > 0) { svg.appendChild(svgText((ox - cell / 2).toFixed(1), (oy + i * cell + cell / 2 + 4).toFixed(1), a.charAt(i - 1), 'middle', 'var(--ink-mute,#777)', '11')); } }
      for (i = 0; i <= m; i++) {
        for (j = 0; j <= n; j++) {
          var on = path[i + ',' + j];
          svg.appendChild(svgEl('rect', { x: (ox + j * cell).toFixed(1), y: (oy + i * cell).toFixed(1), width: (cell - 1.5).toFixed(1), height: (cell - 1.5).toFixed(1), fill: on ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', 'fill-opacity': on ? '0.5' : '0.4', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '0.5' }));
          svg.appendChild(svgText((ox + j * cell + cell / 2).toFixed(1), (oy + i * cell + cell / 2 + 4).toFixed(1), String(D[i][j]), 'middle', on ? 'var(--blueprint,#3553ff)' : 'var(--ink-soft,#555)', '10'));
        }
      }
      num.innerHTML = D[m][n] + ' <small>ediciones</small>';
      meta.textContent = '"' + a + '" → "' + b + '"  ·  las celdas resaltadas son el camino de edición mínima  ·  abajo a la derecha está la distancia';
      formula.textContent = 'D[i][j] = min( D[i-1][j]+1 bor, D[i][j-1]+1 ins, D[i-1][j-1]+[a≠b] sub )';
    };
    var sel = LF.select(state, 'pair', 'par de cadenas', pairs.map(function (p, i) { return [p[0] + ' → ' + p[1], i]; }));
    var orig = state._render;
    state._render = function () { state.pair = Number(state.pair); orig(); };
    var grid = el('div', {}, [sel]);
    shell(host, 'DISTANCIA DE EDICIÓN', 'elige un par', grid, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula],
      'La distancia de Levenshtein llena una tabla donde cada celda es la forma más barata de convertir un prefijo en otro usando insertar, borrar y sustituir. Cada celda toma el mínimo de sus tres vecinos, así que la esquina inferior derecha es la distancia para las cadenas completas. Reconstruir hacia atrás las elecciones recupera el camino de edición real, que es como los correctores ortográficos y las métricas de traducción alinean texto.');
    state._render();
  }

  // ── ngram-backoff: higher n captures more context but sparser counts ────────
  function ngramBackoff(host) {
    var state = { n: 2 };
    // Toy corpus token count and vocabulary; observed n-grams shrink with n.
    var tokens = 100000, vocab = 5000;
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M', 'B', 'T'], i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return x.toFixed(x < 10 ? 1 : 0) + u[i]; }
    state._render = function () {
      var n = clamp(Math.round(state.n), 1, 5);
      var possible = Math.pow(vocab, n);
      // Distinct n-grams actually seen are bounded by corpus length and saturate.
      var observed = Math.min(tokens - n + 1, possible);
      var coverage = observed / possible;
      num.innerHTML = (coverage * 100 < 0.001 ? esNum(coverage.toExponential(1)) : esNum((coverage * 100).toFixed(coverage * 100 < 1 ? 4 : 1)) + '%') + ' <small>de n-gramas vistos</small>';
      bar.style.width = Math.max(1, Math.min(100, coverage * 100)).toFixed(2) + '%';
      barWrap.classList.toggle('over', coverage < 0.001);
      meta.textContent = n + '-grama: ' + esNum(human(observed)) + ' observados de ' + esNum(human(possible)) + ' posibles  ·  ' + (n >= 4 ? 'escasez severa: la mayoría de contextos nunca se ven, retrocede a n menor' : n === 1 ? 'unigrama: sin contexto, pero cada conteo es denso' : 'más contexto, menos conteos');
      formula.textContent = 'P(w | historial de n-1) necesita conteos de gramas de longitud n  ·  V^n = ' + vocab + '^' + n + ' = ' + esNum(human(possible)) + ' posibles';
    };
    var grid = el('div', {}, [slider(state, 'n', 'n (orden del grama)', 1, 5, 1)]);
    shell(host, 'ESCASEZ DE N-GRAMAS', 'arrastra n', grid, [num, barWrap, meta, formula],
      'Un modelo de n-gramas predice la siguiente palabra a partir de las n-1 anteriores. Subir n captura más contexto, pero el número de gramas posibles es el vocabulario elevado a n, así que la fracción que tu corpus realmente observa colapsa hacia cero. La mayoría de los contextos largos nunca se ven, y por eso los modelos de orden alto deben suavizar los gramas no vistos y retroceder a gramas más cortos y densos.');
    state._render();
  }

  // ── ner-bio-tagging: BIO tags per token, drag which span is the entity ──────
  function nerBioTagging(host) {
    var toks = ['Barack', 'Obama', 'visited', 'New', 'York', 'last', 'week'];
    // Candidate entity spans: [startIndex, length, type]
    var spans = [
      [0, 2, 'PER'],
      [3, 2, 'LOC'],
      [0, 1, 'PER']
    ];
    var state = { span: 0 };
    var W = 520, H = 130;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      while (svg.firstChild) { svg.removeChild(svg.firstChild); }
      var sp = spans[clamp(Math.round(state.span), 0, spans.length - 1)];
      var start = sp[0], len = sp[1], type = sp[2];
      var n = toks.length, bw = (W - 30) / n, x0 = 15, tags = [];
      var i;
      for (i = 0; i < n; i++) {
        var tag = 'O';
        if (i === start) { tag = 'B-' + type; }
        else if (i > start && i < start + len) { tag = 'I-' + type; }
        tags.push(tag);
        var inside = tag !== 'O';
        var x = x0 + i * bw;
        svg.appendChild(svgEl('rect', { x: (x + 3).toFixed(1), y: '34', width: (bw - 6).toFixed(1), height: '34', rx: '3', fill: inside ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', 'fill-opacity': inside ? (tag.charAt(0) === 'B' ? '0.8' : '0.5') : '0.4', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
        svg.appendChild(svgText((x + bw / 2).toFixed(1), '55', toks[i], 'middle', 'var(--ink-soft,#555)', '10'));
        svg.appendChild(svgText((x + bw / 2).toFixed(1), '88', tag, 'middle', inside ? 'var(--blueprint,#3553ff)' : 'var(--ink-mute,#777)', '9'));
      }
      meta.textContent = 'span de entidad "' + toks.slice(start, start + len).join(' ') + '" etiquetado como ' + type + '  ·  B = inicio, I = interior, O = exterior';
      formula.textContent = 'BIO: el primer token de una entidad recibe B-TYPE, los tokens de continuación reciben I-TYPE, todo lo demás es O';
    };
    var sel = LF.select(state, 'span', 'span de entidad', spans.map(function (s, i) { return [toks.slice(s[0], s[0] + s[1]).join(' ') + ' (' + s[2] + ')', i]; }));
    var orig = state._render;
    state._render = function () { state.span = Number(state.span); orig(); };
    var grid = el('div', {}, [sel]);
    shell(host, 'ETIQUETADO BIO NER', 'elige la entidad', grid, [svg, meta, formula],
      'El reconocimiento de entidades nombre se plantea como etiquetado por token. El esquema BIO marca el primer token de una entidad con B-TYPE, cada token de continuación con I-TYPE, y todos los demás tokens con O. Esto permite a un etiquetador de secuencias expresar entidades de varias palabras y fronteras exactas: "New York" se convierte en B-LOC y luego I-LOC, distinto de dos ubicaciones separadas de una sola palabra.');
    state._render();
  }

  // ── sentiment-logits: summed word weights → logit → sigmoid → probability ───
  function sentimentLogits(host) {
    var words = ['great', 'not', 'terrible', 'okay'];
    var state = { w0: 1.6, w1: -0.4, w2: -1.8, w3: 0.2, bias: 0.0 };
    var keys = ['w0', 'w1', 'w2', 'w3'];
    var W = 520, H = 164;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      while (svg.firstChild) { svg.removeChild(svg.firstChild); }
      var logit = state.bias, i;
      for (i = 0; i < keys.length; i++) { logit += state[keys[i]]; }
      var prob = 1 / (1 + Math.exp(-logit));
      var bw = (W - 30) / words.length, x0 = 15, vmax = 2.0, baseY = 80;
      for (i = 0; i < words.length; i++) {
        var v = state[keys[i]];
        var hh = Math.abs(v) / vmax * 40;
        var x = x0 + i * bw;
        var up = v >= 0;
        svg.appendChild(svgEl('rect', { x: (x + bw / 2 - 14).toFixed(1), y: (up ? baseY - hh : baseY).toFixed(1), width: '28', height: hh.toFixed(1), fill: up ? 'var(--blueprint,#3553ff)' : 'var(--warn,#b8870f)', 'fill-opacity': '0.75' }));
        svg.appendChild(svgEl('line', { x1: x.toFixed(1), y1: baseY.toFixed(1), x2: (x + bw).toFixed(1), y2: baseY.toFixed(1), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '0.5' }));
        svg.appendChild(svgText((x + bw / 2).toFixed(1), (baseY + 72).toFixed(1), words[i], 'middle', 'var(--ink-soft,#555)', '10'));
        svg.appendChild(svgText((x + bw / 2).toFixed(1), (up ? baseY - hh - 4 : baseY + hh + 13).toFixed(1), esNum(v.toFixed(2)), 'middle', 'var(--ink-mute,#777)', '9'));
      }
      num.innerHTML = esNum((prob * 100).toFixed(1)) + '% <small>positivo</small>';
      meta.textContent = 'logit sumado ' + esNum(logit.toFixed(2)) + '  ·  sigmoid → ' + (prob >= 0.5 ? 'positivo' : 'negativo') + '  ·  el azul eleva, el naranja baja';
      formula.textContent = 'logit = bias + Σ wᵢ = ' + esNum(logit.toFixed(2)) + '   ·   P(positivo) = σ(logit) = 1 / (1 + e^−logit)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'w0', 'peso de "great"', -2, 2, 0.05),
      slider(state, 'w1', 'peso de "not"', -2, 2, 0.05),
      slider(state, 'w2', 'peso de "terrible"', -2, 2, 0.05),
      slider(state, 'w3', 'peso de "okay"', -2, 2, 0.05),
      slider(state, 'bias', 'sesgo', -2, 2, 0.05)
    ]);
    shell(host, 'LOGITS DE SENTIMIENTO', 'arrastra los pesos de las palabras', grid, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula],
      'Un clasificador lineal de texto puntúa cada palabra con un peso aprendido, los suma con un sesgo en un solo logit, y luego los aplasta por la sigmoid en una probabilidad. Los pesos positivos empujan hacia el sentimiento positivo, los negativos tiran para el otro lado. La decisión gira en la probabilidad 0,5, donde el logit sumado cruza cero.');
    state._render();
  }

  LF.register({
    'bow-tfidf': bowTfidf,
    'rnn-unroll': rnnUnroll,
    'lstm-gates': lstmGates,
    'seq2seq-alignment': seq2seqAlignment,
    'edit-distance': editDistance,
    'ngram-backoff': ngramBackoff,
    'ner-bio-tagging': nerBioTagging,
    'sentiment-logits': sentimentLogits
  });
})();
