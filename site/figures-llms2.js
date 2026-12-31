/* figures-llms2.js: a second batch of interactive lesson figures for Phase 10
   (LLMs from scratch). Loads after lesson-figures.js and registers through
   window.LF.register. Vanilla ES5, no deps, theme via CSS vars. Authoring is
   the same fenced block:
       ```figure
       rmsnorm-vs-layernorm
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider, select = LF.select, fmtInt = LF.fmtInt;
  function esNum(v) { return String(v).replace('.', ','); }

  // ── rmsnorm-vs-layernorm: center+scale vs scale-only over a feature vector ─
  function rmsnormVsLayernorm(host) {
    var feats = [2.4, -1.2, 0.8, 3.1, -0.6, 1.7];
    var state = { mode: 'rmsnorm', shift: 0 };
    var W = 520, H = 200, PAD = 28, N = feats.length;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(i) { return PAD + (i + 0.5) / N * (W - 2 * PAD); }
    function py(v) { return H / 2 - v * 22; }
    state._render = function () {
      var x = feats.map(function (f) { return f + state.shift; });
      var mean = x.reduce(function (a, b) { return a + b; }, 0) / N;
      var ss = x.reduce(function (a, b) { return a + b * b; }, 0) / N;
      var meanSq = x.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / N;
      var rms = Math.sqrt(ss + 1e-5);
      var std = Math.sqrt(meanSq + 1e-5);
      var out;
      if (state.mode === 'rmsnorm') { out = x.map(function (v) { return v / rms; }); }
      else { out = x.map(function (v) { return (v - mean) / std; }); }
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0), x2: W - PAD, y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var i;
      for (i = 0; i < N; i++) {
        svg.appendChild(svgEl('rect', { x: (px(i) - 9).toFixed(1), y: Math.min(py(0), py(x[i])).toFixed(1), width: '6', height: Math.abs(py(x[i]) - py(0)).toFixed(1), fill: 'var(--ink-mute,#999)', opacity: '0.6' }));
        svg.appendChild(svgEl('rect', { x: (px(i) + 3).toFixed(1), y: Math.min(py(0), py(out[i])).toFixed(1), width: '6', height: Math.abs(py(out[i]) - py(0)).toFixed(1), fill: 'var(--blueprint,#3553ff)' }));
      }
      var outMean = out.reduce(function (a, b) { return a + b; }, 0) / N;
      num.innerHTML = (state.mode === 'rmsnorm' ? 'RMS ' + esNum(rms.toFixed(2)) : 'std ' + esNum(std.toFixed(2))) + ' <small>divisor</small>';
      meta.textContent = state.mode === 'rmsnorm'
        ? 'sin sustracción de media: media de salida ' + esNum(outMean.toFixed(2)) + ' (el shift sobrevive) · más barato, sin centrado'
        : 'media ' + esNum(mean.toFixed(2)) + ' sustraída primero: media de salida ' + esNum(outMean.toFixed(2)) + ' (recentrada a 0)';
      formula.textContent = state.mode === 'rmsnorm'
        ? 'RMSNorm: xᵢ / sqrt(mean(x²) + ε)   ·   salta la media, conserva la escala'
        : 'LayerNorm: (xᵢ − mean) / sqrt(var + ε)   ·   centra luego escala';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'mode', 'normalización', [['RMSNorm', 'rmsnorm'], ['LayerNorm', 'layernorm']]),
      slider(state, 'shift', 'agrega un shift constante', -2, 2, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['RMSNORM vs LAYERNORM']), el('span', {}, ['alterna y desplaza'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Gris es el vector de característica crudo, azul la salida normalizada. LayerNorm sustrae la media y luego divide por la desviación estándar, recentrando cada vector a cero. RMSNorm salta la media por completo y divide por la raíz del cuadrado medio, así que es más barato y deja pasar cualquier shift constante. Agrega un shift y mira cómo LayerNorm lo absorbe mientras RMSNorm lo deja pasar.'])
    ]));
    state._render();
  }

  // ── swiglu-ffn: a gate path modulates a value path, vs plain ReLU ──────────
  function swigluFfn(host) {
    var state = { x: 1.2, mode: 'swiglu' };
    var W = 520, H = 200, PAD = 30;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var wV = 1.0, wG = 0.8;
    function swish(z) { return z / (1 + Math.exp(-z)); }
    function relu(z) { return z > 0 ? z : 0; }
    function out(x) {
      var v = x * wV;
      if (state.mode === 'swiglu') { return v * swish(x * wG); }
      return relu(v);
    }
    function px(x) { return PAD + (x + 4) / 8 * (W - 2 * PAD); }
    function py(y) { return H - PAD - (y + 4) / 8 * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: px(-4), y1: py(0), x2: px(4), y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('line', { x1: px(0), y1: py(-4), x2: px(0), y2: py(4), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var d = '', i;
      for (i = 0; i <= 160; i++) { var x = -4 + 8 * i / 160; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(out(x)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      var y = out(state.x);
      svg.appendChild(svgEl('circle', { cx: px(state.x), cy: py(y), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      var v = state.x * wV, g = swish(state.x * wG);
      num.innerHTML = esNum(y.toFixed(3)) + ' <small>salida</small>';
      meta.textContent = state.mode === 'swiglu'
        ? 'ruta de valor ' + esNum(v.toFixed(2)) + ' × gate swish(' + esNum((state.x * wG).toFixed(2)) + ') = ' + esNum(g.toFixed(2)) + '  →  ' + esNum(y.toFixed(2))
        : 'FFN plano: ReLU(' + esNum(v.toFixed(2)) + ') = ' + esNum(y.toFixed(2)) + ' (sin gate)';
      formula.textContent = state.mode === 'swiglu'
        ? 'SwiGLU: (x·W) ⊙ swish(x·V)   ·   el gate modula suavemente el valor'
        : 'ReLU FFN: max(0, x·W)   ·   un corte duro, sin segunda ruta';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'mode', 'feed-forward', [['SwiGLU (con gate)', 'swiglu'], ['ReLU (plano)', 'relu']]),
      slider(state, 'x', 'entrada x', -4, 4, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['FEED-FORWARD SwiGLU']), el('span', {}, ['alterna y arrastra x'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un FFN plano pasa la entrada por una matriz y un ReLU: un quiebre duro en cero. SwiGLU se divide en dos rutas desde la misma entrada, un valor x·W y un gate swish(x·V), y las multiplica. El gate escala suavemente el valor hacia arriba o abajo por coordenada, dándole a la red un interruptor suave y aprendible que los modelos abiertos modernos prefieren sobre un ReLU plano.'])
    ]));
    state._render();
  }

  // ── rlhf-pipeline: SFT → reward model → PPO, three stages with data flow ────
  function rlhfPipeline(host) {
    var state = { stage: 0 };
    var W = 520, H = 210, PAD = 18;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var STAGES = [
      { name: 'SFT', sub: 'ajuste fino supervisado', data: 'demostraciones', out: 'política π₀' },
      { name: 'Recompensa', sub: 'entrena modelo de recompensa', data: 'pares de preferencia', out: 'recompensa r(x,y)' },
      { name: 'PPO', sub: 'optimización RL', data: 'prompts + recompensa', out: 'política alineada π' }
    ];
    var DESC = [
      'Etapa 1: ajuste fino del modelo base con demostraciones escritas por humanos para obtener una política inicial.',
      'Etapa 2: entrena un modelo con pares elegido-vs-rechazado para puntuar qué tan buena es una respuesta.',
      'Etapa 3: optimiza la política contra el modelo de recompensa con una penalty KL de vuelta a la política SFT.'
    ];
    function box(x, y, w, h, label, sub, active) {
      var g = svgEl('g', {});
      g.appendChild(svgEl('rect', { x: x, y: y, width: w, height: h, rx: '4',
        fill: active ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)',
        stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }));
      var t = svgEl('text', { x: (x + w / 2).toFixed(1), y: (y + 20).toFixed(1), 'text-anchor': 'middle',
        'font-family': 'monospace', 'font-size': '12', fill: active ? 'var(--bg,#fafaf5)' : 'var(--ink,#1a1a1a)' });
      t.appendChild(document.createTextNode(label));
      g.appendChild(t);
      var s = svgEl('text', { x: (x + w / 2).toFixed(1), y: (y + 36).toFixed(1), 'text-anchor': 'middle',
        'font-family': 'monospace', 'font-size': '9', fill: active ? 'var(--bg,#fafaf5)' : 'var(--ink-mute,#777)' });
      s.appendChild(document.createTextNode(sub));
      g.appendChild(s);
      return g;
    }
    function caption(x, y, txt, st) {
      var t = svgEl('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle',
        'font-family': 'monospace', 'font-size': '9.5', fill: st });
      t.appendChild(document.createTextNode(txt));
      return t;
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var bw = 134, bh = 48, gap = (W - 2 * PAD - 3 * bw) / 2, midY = 80;
      var i, xs = [];
      for (i = 0; i < 3; i++) { xs.push(PAD + i * (bw + gap)); }
      for (i = 0; i < 3; i++) {
        svg.appendChild(box(xs[i], midY, bw, bh, STAGES[i].name, STAGES[i].sub, i === state.stage));
        svg.appendChild(caption(xs[i] + bw / 2, midY - 14, STAGES[i].data + ' →', 'var(--ink-mute,#777)'));
        svg.appendChild(caption(xs[i] + bw / 2, midY + bh + 18, '→ ' + STAGES[i].out, 'var(--ink-soft,#555)'));
        if (i < 2) {
          var ax = xs[i] + bw, bx = xs[i + 1];
          svg.appendChild(svgEl('line', { x1: ax, y1: midY + bh / 2, x2: bx, y2: midY + bh / 2, stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
          svg.appendChild(svgEl('polygon', { points: bx + ',' + (midY + bh / 2) + ' ' + (bx - 8) + ',' + (midY + bh / 2 - 4) + ' ' + (bx - 8) + ',' + (midY + bh / 2 + 4), fill: 'var(--blueprint,#3553ff)' }));
        }
      }
      meta.textContent = DESC[state.stage];
      formula.textContent = 'SFT(demos) → RM(preferencias) → PPO(maximizar recompensa − β·KL[π ‖ π₀])';
    };
    var grid = el('div', {}, [slider(state, 'stage', 'etapa del pipeline', 0, 2, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PIPELINE RLHF']), el('span', {}, ['avanza por las etapas'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['RLHF corre en tres etapas. Primero el ajuste fino supervisado enseña al modelo base a seguir instrucciones desde demostraciones humanas. Luego un modelo de recompensa aprende a puntuar respuestas desde pares de preferencia. Finalmente PPO optimiza la política para maximizar esa recompensa mientras una penalty KL la mantiene cerca del modelo SFT para que no derive hacia reward hacking.'])
    ]));
    state._render();
  }

  // ── dpo-loss: margin between chosen and rejected, scaled by beta ───────────
  function dpoLoss(host) {
    var state = { beta: 0.3, gap: 0.0 };
    var W = 520, H = 200, PAD = 32, GMAX = 6;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }
    function loss(gap, beta) { return -Math.log(sigmoid(beta * gap)); }
    function px(g) { return PAD + (g + GMAX) / (2 * GMAX) * (W - 2 * PAD); }
    var LMAX = loss(-GMAX, state.beta);
    function py(l, lmax) { return H - PAD - Math.min(l, lmax) / lmax * (H - 2 * PAD); }
    state._render = function () {
      var beta = state.beta;
      var lmax = Math.max(0.5, loss(-GMAX, beta));
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: px(0), y1: PAD, x2: px(0), y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var d = '', i;
      for (i = 0; i <= 160; i++) { var g = -GMAX + 2 * GMAX * i / 160; d += (i ? 'L' : 'M') + px(g).toFixed(1) + ' ' + py(loss(g, beta), lmax).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      var l = loss(state.gap, beta);
      svg.appendChild(svgEl('circle', { cx: px(state.gap), cy: py(l, lmax), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      num.innerHTML = esNum(l.toFixed(3)) + ' <small>pérdida DPO</small>';
      meta.textContent = state.gap > 0.5 ? 'elegido por delante de rechazado: pérdida pequeña, el modelo ya prefiere la respuesta correcta'
        : state.gap < -0.5 ? 'rechazado por delante de elegido: pérdida grande, gradiente fuerte para arreglarlo'
          : 'empate: pérdida ≈ ' + esNum(loss(0, beta).toFixed(2)) + ' (−log ½ escalado por β)';
      formula.textContent = 'L = −log σ( β · ( (logπ(yc) − logπref(yc)) − (logπ(yr) − logπref(yr)) ) )   ·   β = ' + esNum(beta.toFixed(2));
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'beta', 'β (fuerza KL)', 0.05, 1.0, 0.05),
      slider(state, 'gap', 'margen elegido − rechazado', -GMAX, GMAX, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PÉRDIDA DPO']), el('span', {}, ['arrastra β y el margen'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['DPO salta el modelo de recompensa separado: entrena directamente la política para que la respuesta elegida puntúe por encima de la rechazada, ambas medidas relativa a una referencia congelada. La pérdida es −log σ de β por ese margen. Un margen positivo (elegido por delante) empuja la pérdida hacia cero; uno negativo empuja un gradiente grande. β controla qué tan fuerte la restricción KL implícita jalca de vuelta hacia la referencia.'])
    ]));
    state._render();
  }

  // ── paged-kv-cache: fixed pages vs contiguous, fragmentation and waste ─────
  function pagedKvCache(host) {
    var state = { seq: 70, page: 16 };
    var W = 520, H = 210, PAD = 18;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var SLOTS = 128; // a contiguous reservation must over-allocate to max length
    var MAXLEN = 128;
    state._render = function () {
      var seq = state.seq, page = state.page;
      var pages = Math.ceil(seq / page);
      var paged = pages * page;
      var pagedWaste = paged - seq;
      var contigWaste = MAXLEN - seq; // contiguous reserves the full max up front
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var cols = 32, cw = (W - 2 * PAD) / cols, ch = 12;
      // contiguous row: one reservation of MAXLEN, used part blue, reserved-but-empty grey
      var rowY = 40, i;
      var ttop = svgEl('text', { x: PAD, y: (rowY - 8).toFixed(1), 'font-family': 'monospace', 'font-size': '10', fill: 'var(--ink-mute,#777)' });
      ttop.appendChild(document.createTextNode('contiguo: reserva la longitud máxima por adelantado'));
      svg.appendChild(ttop);
      for (i = 0; i < MAXLEN; i++) {
        var cx = PAD + (i % cols) * cw, cy = rowY + Math.floor(i / cols) * (ch + 2);
        svg.appendChild(svgEl('rect', { x: cx.toFixed(1), y: cy.toFixed(1), width: (cw - 2).toFixed(1), height: ch, rx: '1',
          fill: i < seq ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ccc)', opacity: i < seq ? '0.9' : '0.5' }));
      }
      // paged row: pages allocated on demand, only the last page partly wasted
      var rowY2 = rowY + 4 * (ch + 2) + 30;
      var tbot = svgEl('text', { x: PAD, y: (rowY2 - 8).toFixed(1), 'font-family': 'monospace', 'font-size': '10', fill: 'var(--ink-mute,#777)' });
      tbot.appendChild(document.createTextNode('paged: ' + pages + ' páginas de ' + page + ', solo la última parcialmente libre'));
      svg.appendChild(tbot);
      for (i = 0; i < paged; i++) {
        var px2 = PAD + (i % cols) * cw, py2 = rowY2 + Math.floor(i / cols) * (ch + 2);
        var usedCell = i < seq;
        svg.appendChild(svgEl('rect', { x: px2.toFixed(1), y: py2.toFixed(1), width: (cw - 2).toFixed(1), height: ch, rx: '1',
          fill: usedCell ? 'var(--blueprint,#3553ff)' : 'var(--warn,#b8870f)', opacity: usedCell ? '0.9' : '0.55' }));
        if (i % page === 0) {
          svg.appendChild(svgEl('line', { x1: px2.toFixed(1), y1: py2.toFixed(1), x2: px2.toFixed(1), y2: (py2 + ch).toFixed(1), stroke: 'var(--ink,#1a1a1a)', 'stroke-width': '1' }));
        }
      }
      var savedPct = Math.round((1 - paged / MAXLEN) * 100);
      num.innerHTML = pagedWaste + ' <small>celdas desperdiciadas (paged)</small>';
      bar.style.width = Math.max(2, Math.min(100, savedPct)) + '%';
      meta.textContent = 'el contiguo desperdicia ' + contigWaste + ' celdas reservadas · paged desperdicia solo ' + pagedWaste
        + ' (última página) · ' + savedPct + '% menos memoria reservada';
      formula.textContent = 'páginas = ⌈seq / page⌉ = ⌈' + seq + ' / ' + page + '⌉ = ' + pages
        + '  ·  desperdicio interno ≤ page − 1 por secuencia, no max − seq';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'seq', 'longitud de secuencia', 1, MAXLEN, 1),
      slider(state, 'page', 'tamaño de página (bloque)', 4, 32, 4)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['KV CACHE PAGINADA']), el('span', {}, ['arrastra longitud y tamaño de página'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un KV cache contiguo reserva la longitud máxima completa de secuencia por solicitud por adelantado, así que la mayor parte queda vacía (gris). PagedAttention almacena el cache en páginas de tamaño fijo asignadas bajo demanda: solo la última página queda parcialmente libre (naranja). El desperdicio interno cae de máximo menos longitud a como máximo una página, y por eso los caches paginados caben muchas más secuencias concurrentes en la misma GPU.'])
    ]));
    state._render();
  }

  // ── expert-capacity: capacity factor vs tokens, dropped vs wasted slots ─────
  function expertCapacity(host) {
    var state = { cap: 1.25, tokens: 64 };
    var W = 520, H = 200, PAD = 24, E = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // deterministic skewed routing: expert e gets a fixed share of tokens
    var SHARE = [0.22, 0.18, 0.15, 0.13, 0.11, 0.09, 0.07, 0.05];
    state._render = function () {
      var T = state.tokens, cap = state.cap;
      var perExpert = Math.floor(cap * T / E); // capacity slots per expert
      var loads = SHARE.map(function (s) { return Math.round(s * T); });
      var sum = loads.reduce(function (a, b) { return a + b; }, 0);
      loads[0] += (T - sum); // keep total exactly T
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var bw = (W - 2 * PAD) / E - 8, dropped = 0, wasted = 0, e;
      var maxBar = H - 2 * PAD;
      var capRef = Math.max(1, Math.max.apply(null, loads), perExpert);
      var capY = H - PAD - perExpert / capRef * maxBar;
      for (e = 0; e < E; e++) {
        var x = PAD + e * ((W - 2 * PAD) / E) + 4;
        var load = loads[e];
        var routed = Math.min(load, perExpert);
        var over = Math.max(0, load - perExpert);
        dropped += over; wasted += Math.max(0, perExpert - load);
        var hUsed = routed / capRef * maxBar;
        svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: (H - PAD - hUsed).toFixed(1), width: bw.toFixed(1), height: hUsed.toFixed(1), fill: 'var(--blueprint,#3553ff)', opacity: '0.9' }));
        if (over > 0) {
          var hOver = over / capRef * maxBar;
          svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: (H - PAD - hUsed - hOver).toFixed(1), width: bw.toFixed(1), height: hOver.toFixed(1), fill: 'var(--warn,#b8870f)', opacity: '0.7' }));
        }
      }
      svg.appendChild(svgEl('line', { x1: PAD, y1: capY.toFixed(1), x2: W - PAD, y2: capY.toFixed(1), stroke: 'var(--ink,#1a1a1a)', 'stroke-width': '1', 'stroke-dasharray': '4 3' }));
      num.innerHTML = dropped + ' <small>tokens descartados</small>';
      meta.textContent = 'capacidad ' + perExpert + ' / experto · descartados ' + dropped + ' (desborde, naranja) · slots ociosos ' + wasted
        + ' (cómputo desperdiciado) · ' + (cap < 1 ? 'demasiado apretado' : cap > 1.5 ? 'demasiado suelto' : 'balanceado');
      formula.textContent = 'capacidad = ⌊factor_de_capacidad · tokens / expertos⌋ = ⌊' + esNum(cap.toFixed(2)) + ' · ' + T + ' / ' + E + '⌋ = ' + perExpert;
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'cap', 'factor de capacidad', 0.5, 2.0, 0.05),
      slider(state, 'tokens', 'tokens en el batch', 16, 128, 8)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['CAPACIDAD DE EXPERTOS']), el('span', {}, ['arrastra capacidad y tokens'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Cada experto en una capa MoE recibe un número fijo de slots de token, fijado por el factor de capacidad. El enrutamiento es desigual, así que los expertos populares desbordan y los tokens extra se descartan (naranja por encima de la línea punteada). Fija el factor demasiado bajo y descartas muchos tokens; demasiado alto y los expertos ligeramente cargados quedan ociosos, desperdiciando cómputo rellenado. El factor se ajusta para mantener ambos pequeños.'])
    ]));
    state._render();
  }

  // ── sliding-window-attention: banded mask of width w vs full O(N^2) ────────
  function slidingWindowAttention(host) {
    var state = { window: 4 };
    var W = 520, H = 240, PAD = 24, N = 16;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var GRID = 200;
    state._render = function () {
      var w = state.window;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var ox = PAD, oy = (H - GRID) / 2, cell = GRID / N;
      var active = 0, full = 0, i, j;
      for (i = 0; i < N; i++) {
        for (j = 0; j < N; j++) {
          var causal = j <= i;
          if (causal) full++;
          var inWindow = causal && (i - j) < w;
          if (inWindow) active++;
          var fill;
          if (inWindow) fill = 'var(--blueprint,#3553ff)';
          else if (causal) fill = 'var(--rule-soft,#ccc)';
          else fill = 'var(--bg,#fafaf5)';
          svg.appendChild(svgEl('rect', { x: (ox + j * cell).toFixed(1), y: (oy + i * cell).toFixed(1),
            width: (cell - 1).toFixed(1), height: (cell - 1).toFixed(1),
            fill: fill, opacity: inWindow ? '0.9' : '0.5' }));
        }
      }
      svg.appendChild(svgEl('rect', { x: ox, y: oy.toFixed(1), width: GRID, height: GRID, fill: 'none', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1' }));
      var saved = Math.round((1 - active / full) * 100);
      num.innerHTML = active + ' <small>de ' + full + ' pares atendidos</small>';
      meta.textContent = 'ventana w = ' + w + ' · cada token ve los ' + (w - 1) + ' previos más él mismo · '
        + saved + '% menos pares que la atención causal completa';
      formula.textContent = 'atender(i, j) si y solo si 0 ≤ i − j < w   ·   costo O(N·w) vs completo O(N²) cuando w ≪ N';
    };
    var grid = el('div', {}, [slider(state, 'window', 'tamaño de ventana w', 1, N, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['ATENCIÓN DE VENTANA DESLIZANTE']), el('span', {}, ['arrastra el ancho de ventana'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Las filas son queries, las columnas son keys. Las celdas azules son los pares a los que un token realmente atienda; las celdas grises están dentro del triángulo causal pero cortadas por la ventana; el blanco es el futuro, siempre enmascarado. La atención causal completa llena todo el triángulo inferior con costo O(N²). Una ventana deslizante de ancho w conserva solo la diagonal bandeada, cayendo a O(N·w) para que el contexto largo siga siendo asequible.'])
    ]));
    state._render();
  }

  // ── differential-attention: two softmax maps subtracted, λ cancels noise ────
  function differentialAttention(host) {
    var state = { lambda: 0.6 };
    var W = 520, H = 200, PAD = 30, N = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // map1: a real signal peak at token 2 plus broad noise; map2: the same broad noise
    var sig = [0.04, 0.06, 0.55, 0.07, 0.05, 0.07, 0.06, 0.10];
    var noise = [0.10, 0.13, 0.11, 0.14, 0.12, 0.15, 0.13, 0.12];
    function norm(a) { var s = a.reduce(function (x, y) { return x + y; }, 0); return a.map(function (v) { return v / s; }); }
    state._render = function () {
      var lam = state.lambda;
      var m1 = norm(sig.map(function (v, i) { return v + noise[i]; }));
      var m2 = norm(noise.slice());
      var diff = m1.map(function (v, i) { return Math.max(0, v - lam * m2[i]); });
      var ds = diff.reduce(function (a, b) { return a + b; }, 0) || 1;
      var out = diff.map(function (v) { return v / ds; });
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var cw = (W - 2 * PAD) / N;
      var i, peak = out[2];
      var maxV = Math.max.apply(null, out.concat(m1));
      for (i = 0; i < N; i++) {
        var x = PAD + i * cw;
        var h1 = m1[i] / maxV * 60;
        svg.appendChild(svgEl('rect', { x: (x + 2).toFixed(1), y: (90 - h1).toFixed(1), width: (cw / 2 - 3).toFixed(1), height: h1.toFixed(1), fill: 'var(--ink-mute,#999)', opacity: '0.6' }));
        var ho = out[i] / maxV * 60;
        svg.appendChild(svgEl('rect', { x: (x + cw / 2).toFixed(1), y: (170 - ho).toFixed(1), width: (cw / 2 - 3).toFixed(1), height: ho.toFixed(1), fill: 'var(--blueprint,#3553ff)' }));
      }
      var t1 = svgEl('text', { x: PAD, y: '24', 'font-family': 'monospace', 'font-size': '9.5', fill: 'var(--ink-mute,#777)' });
      t1.appendChild(document.createTextNode('mapa 1 (señal + ruido)'));
      svg.appendChild(t1);
      var t2 = svgEl('text', { x: PAD, y: '104', 'font-family': 'monospace', 'font-size': '9.5', fill: 'var(--blueprint,#3553ff)' });
      t2.appendChild(document.createTextNode('mapa1 − λ·mapa2 (sin ruido)'));
      svg.appendChild(t2);
      num.innerHTML = (peak * 100).toFixed(0) + ' <small>% de masa en el token verdadero</small>';
      meta.textContent = lam < 0.3 ? 'λ pequeño: se sustrae poco, el ruido ancho sobrevive'
        : lam > 0.9 ? 'λ grande: cancelación agresiva, la señal se agudiza'
          : 'λ = ' + esNum(lam.toFixed(2)) + ': el ruido de modo común se cancela, el pico verdadero destaca';
      formula.textContent = 'Attn = softmax(Q₁K₁) − λ · softmax(Q₂K₂)   ·   el ruido compartido se sustrae, la señal permanece';
    };
    var grid = el('div', {}, [slider(state, 'lambda', 'λ (peso de sustracción)', 0, 1.0, 0.05)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['ATENCIÓN DIFERENCIAL']), el('span', {}, ['arrastra λ'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La atención diferencial calcula dos mapas softmax separados y sustrae el segundo, escalado por una λ aprendida, del primero. Ambos mapas llevan el mismo ruido de atención ancho, así que la sustracción lo cancela como modo común, mientras el pico de señal genuino (el token 2 aquí) sobrevive. Subir λ sustrae más agresivamente, agudizando la masa sobre el token relevante en lugar de dispersarla por contexto irrelevante.'])
    ]));
    state._render();
  }

  // ── weight-tying: reuse the embedding matrix as the output projection ──────
  function weightTying(host) {
    var state = { logV: 15, dim: 768 };
    var W = 520, H = 190, PAD = 22;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M', 'B']; var i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return (x < 10 ? esNum(x.toFixed(1)) : x.toFixed(0)) + u[i]; }
    function box(x, y, w, h, label, fill) {
      var g = svgEl('g', {});
      g.appendChild(svgEl('rect', { x: x, y: y, width: w, height: h, rx: '3', fill: fill, stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }));
      var t = svgEl('text', { x: (x + w / 2).toFixed(1), y: (y + h / 2 + 4).toFixed(1), 'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': '10.5', fill: 'var(--ink,#1a1a1a)' });
      t.appendChild(document.createTextNode(label));
      g.appendChild(t);
      return g;
    }
    state._render = function () {
      var vocab = Math.pow(2, state.logV), d = state.dim;
      var saved = vocab * d;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(box(PAD, 30, 150, 44, 'embedding de entrada', 'var(--blueprint,#3553ff)'));
      svg.appendChild(box(W - PAD - 150, 116, 150, 44, 'proyección de salida', 'var(--blueprint,#3553ff)'));
      // tie arrow: same matrix reused (transposed)
      svg.appendChild(svgEl('line', { x1: PAD + 75, y1: 74, x2: W - PAD - 75, y2: 116, stroke: 'var(--warn,#b8870f)', 'stroke-width': '2', 'stroke-dasharray': '5 3' }));
      var tt = svgEl('text', { x: (W / 2).toFixed(1), y: '100', 'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': '10', fill: 'var(--warn,#b8870f)' });
      tt.appendChild(document.createTextNode('atados: misma matriz V×d, transpuesta'));
      svg.appendChild(tt);
      num.innerHTML = human(saved) + ' <small>params salvados</small>';
      meta.textContent = 'vocab ' + human(vocab) + ' × dim ' + d + ' = una matriz en lugar de dos · el readout reutiliza el embedding';
      formula.textContent = 'logits = h · Eᵀ   ·   salvado = vocab × d_model = ' + human(vocab) + ' × ' + d + ' = ' + human(saved);
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'logV', 'vocabulario (2^x)', 10, 18, 1),
      slider(state, 'dim', 'dim del modelo d', 128, 4096, 128)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['ATADO DE PESOS']), el('span', {}, ['arrastra vocab y dim'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['El embedding de entrada mapea cada id de token a un vector d-dimensional; la proyección de salida mapea un vector oculto de vuelta a un logit por entrada del vocabulario. Ambas son matrices vocab×d que juegan roles inversos, así que muchos modelos los atan: la capa de salida reutiliza el embedding transpuesto. Eso elimina un bloque entero vocab×d_model de parámetros, un ahorro grande cuando el vocabulario es de decenas de miles de tokens de ancho.'])
    ]));
    state._render();
  }

  LF.register({
    'rmsnorm-vs-layernorm': rmsnormVsLayernorm,
    'swiglu-ffn': swigluFfn,
    'rlhf-pipeline': rlhfPipeline,
    'dpo-loss': dpoLoss,
    'paged-kv-cache': pagedKvCache,
    'expert-capacity': expertCapacity,
    'sliding-window-attention': slidingWindowAttention,
    'differential-attention': differentialAttention,
    'weight-tying': weightTying
  });
})();
