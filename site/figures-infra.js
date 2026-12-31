/* figures-infra.js: interactive lesson figures for Phase 17 (infrastructure and
   production). Loads after lesson-figures.js and registers through window.LF.register.
   Vanilla ES5, no deps, theme via CSS vars. Authoring is the same fenced block:
       ```figure
       data-parallel
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider, select = LF.select, fmtInt = LF.fmtInt;
  function esNum(s) { return String(s).replace('.', ','); }

  // ── data-parallel: split the global batch into per-GPU shards, all-reduce ──
  function dataParallel(host) {
    var state = { gpus: 4, batch: 256 };
    var W = 520, H = 210, PAD = 24;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var g = state.gpus, B = state.batch;
      var shard = Math.ceil(B / g);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var colW = (W - 2 * PAD) / g, boxW = Math.min(colW - 10, 84), top = 34, boxH = 64;
      var i;
      for (i = 0; i < g; i++) {
        var cx = PAD + i * colW + (colW - boxW) / 2;
        svg.appendChild(svgEl('rect', { x: cx.toFixed(1), y: top, width: boxW.toFixed(1), height: boxH, rx: '3',
          fill: 'var(--bg-surface,#eee)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }));
        var lab = svgEl('text', { x: (cx + boxW / 2).toFixed(1), y: (top + 26).toFixed(1), 'text-anchor': 'middle',
          'font-family': 'monospace', 'font-size': '10', fill: 'var(--ink,#1a1a1a)' });
        lab.appendChild(document.createTextNode('GPU ' + (i + 1)));
        svg.appendChild(lab);
        var cp = svgEl('text', { x: (cx + boxW / 2).toFixed(1), y: (top + 44).toFixed(1), 'text-anchor': 'middle',
          'font-family': 'monospace', 'font-size': '9', fill: 'var(--ink-mute,#777)' });
        cp.appendChild(document.createTextNode('copia completa'));
        svg.appendChild(cp);
        var shB = svgEl('rect', { x: cx.toFixed(1), y: (top + boxH + 10).toFixed(1), width: boxW.toFixed(1), height: '20', rx: '2',
          fill: 'var(--blueprint,#3553ff)', opacity: '0.85' });
        svg.appendChild(shB);
        var sl = svgEl('text', { x: (cx + boxW / 2).toFixed(1), y: (top + boxH + 24).toFixed(1), 'text-anchor': 'middle',
          'font-family': 'monospace', 'font-size': '9', fill: 'var(--bg,#fafaf5)' });
        sl.appendChild(document.createTextNode(shard + ' filas'));
        svg.appendChild(sl);
      }
      var ry = top + boxH + 48;
      svg.appendChild(svgEl('line', { x1: PAD, y1: ry, x2: W - PAD, y2: ry, stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' }));
      var rl = svgEl('text', { x: (W / 2).toFixed(1), y: (ry + 16).toFixed(1), 'text-anchor': 'middle',
        'font-family': 'monospace', 'font-size': '10', fill: 'var(--warn,#b8870f)' });
      rl.appendChild(document.createTextNode('all-reduce de gradientes entre ' + g + ' GPUs'));
      svg.appendChild(rl);
      num.innerHTML = g + 'x <small>rendimiento (ideal)</small>';
      meta.textContent = 'batch global ' + B + ' dividido en ' + g + ' shards de ' + shard + '  ·  cada GPU guarda una copia completa del modelo';
      formula.textContent = 'batch por GPU = ceil(' + B + ' / ' + g + ') = ' + shard + '  ·  los gradientes se suman con all-reduce, los pesos siguen sincronizados';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'gpus', 'número de GPUs', 1, 8, 1),
      slider(state, 'batch', 'tamaño del batch global', 8, 1024, 8)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PARALELISMO DE DATOS']), el('span', {}, ['arrastra el número de GPUs'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Cada GPU guarda una copia completa del modelo y procesa una porción distinta del batch global. Tras la pasada backward, un all-reduce suma los gradientes de cada GPU para que las copias permanezcan idénticas. El rendimiento escala casi linealmente con el número de GPUs, pero la memoria no baja porque cada dispositivo aún almacena el modelo entero.'])
    ]));
    state._render();
  }

  // ── tensor-parallel: split a matmul column-wise, gather partial outputs ────
  function tensorParallel(host) {
    var state = { gpus: 4, dim: 4096 };
    var W = 520, H = 200, PAD = 24;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var g = state.gpus, d = state.dim;
      var colsEach = Math.ceil(d / g);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var mx = PAD, my = 40, mw = W - 2 * PAD, mh = 90;
      svg.appendChild(svgEl('rect', { x: mx, y: my, width: mw, height: mh, fill: 'none',
        stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.4' }));
      var i;
      for (i = 0; i < g; i++) {
        var sx = mx + i * mw / g;
        svg.appendChild(svgEl('rect', { x: sx.toFixed(1), y: my, width: (mw / g - 2).toFixed(1), height: mh, rx: '2',
          fill: 'var(--blueprint,#3553ff)', opacity: (0.4 + 0.5 * (i % 2)).toFixed(2) }));
        var lab = svgEl('text', { x: (sx + mw / g / 2).toFixed(1), y: (my + mh / 2 + 4).toFixed(1), 'text-anchor': 'middle',
          'font-family': 'monospace', 'font-size': '10', fill: 'var(--bg,#fafaf5)' });
        lab.appendChild(document.createTextNode('GPU ' + (i + 1)));
        svg.appendChild(lab);
      }
      var gy = my + mh + 28;
      svg.appendChild(svgEl('line', { x1: PAD, y1: gy, x2: W - PAD, y2: gy, stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' }));
      var gl = svgEl('text', { x: (W / 2).toFixed(1), y: (gy + 16).toFixed(1), 'text-anchor': 'middle',
        'font-family': 'monospace', 'font-size': '10', fill: 'var(--warn,#b8870f)' });
      gl.appendChild(document.createTextNode('all-gather de las salidas parciales en el resultado completo'));
      svg.appendChild(gl);
      num.innerHTML = colsEach + ' <small>columnas / GPU</small>';
      meta.textContent = 'la matriz de pesos W se divide por columnas entre ' + g + ' GPUs  ·  cada una guarda 1/' + g + ' de los parámetros';
      formula.textContent = 'Y = X·W  con W = [W₁ | … | W' + (g > 1 ? 'ₙ' : '₁') + '],  cada GPU calcula X·Wᵢ y luego all-gather  ·  mem/GPU ≈ d/' + g + ' cols = ' + colsEach;
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'gpus', 'número de GPUs', 1, 8, 1),
      slider(state, 'dim', 'anchura de salida (columnas)', 512, 8192, 256)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PARALELISMO DE TENSORES']), el('span', {}, ['arrastra el número de GPUs'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un solo matmul grande se divide entre GPUs particionando la matriz de pesos en bloques de columnas. Cada GPU multiplica la entrada completa por su porción, produciendo una salida parcial, y luego un all-gather cose las porciones en el resultado completo. Los parámetros por GPU bajan con el número de GPUs, y así se sirve una capa demasiado grande para un solo dispositivo.'])
    ]));
    state._render();
  }

  // ── pipeline-parallel: bubble fraction shrinks as micro-batches rise ───────
  function pipelineParallel(host) {
    var state = { micro: 4, stages: 4 };
    var W = 520, H = 210, PAD = 24;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var m = state.micro, s = state.stages;
      var totalSlots = m + s - 1;
      var bubbleFrac = (s - 1) / (m + s - 1);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var rowH = (H - 2 * PAD) / s, cw = (W - 2 * PAD) / totalSlots;
      var r, c;
      for (r = 0; r < s; r++) {
        var y = PAD + r * rowH + 2;
        for (c = 0; c < totalSlots; c++) {
          var x = PAD + c * cw;
          // stage r processes micro-batch (c - r); busy when 0 <= c-r < m
          var mb = c - r;
          var busy = mb >= 0 && mb < m;
          svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: (cw - 2).toFixed(1), height: (rowH - 4).toFixed(1), rx: '2',
            fill: busy ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ccc)',
            opacity: busy ? '0.85' : '0.6' }));
        }
        var sl = svgEl('text', { x: (PAD - 4).toFixed(1), y: (y + rowH / 2).toFixed(1), 'text-anchor': 'end',
          'font-family': 'monospace', 'font-size': '9', fill: 'var(--ink-mute,#777)' });
        sl.appendChild(document.createTextNode('S' + (r + 1)));
        svg.appendChild(sl);
      }
      num.innerHTML = esNum((bubbleFrac * 100).toFixed(1)) + ' <small>% de burbuja (ocioso)</small>';
      bar.style.width = (bubbleFrac * 100).toFixed(1) + '%';
      barWrap.classList.toggle('over', bubbleFrac > 0.4);
      meta.textContent = m + ' micro-batches entre ' + s + ' etapas  ·  las celdas grises son burbuja de pipeline ociosa al llenar y vaciar';
      formula.textContent = 'fracción de burbuja = (etapas − 1) / (micro-batches + etapas − 1) = ' + (s - 1) + ' / ' + (m + s - 1) + ' = ' + (bubbleFrac * 100).toFixed(1) + '%';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'micro', 'micro-batches', 1, 16, 1),
      slider(state, 'stages', 'etapas del pipeline', 2, 8, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PARALELISMO DE PIPELINE']), el('span', {}, ['arrastra el número de micro-batches'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['El modelo se divide en etapas, una por GPU, y los micro-batches fluyen por ellas como una línea de montaje. Mientras el pipeline se llena y se vacía, algunas etapas quedan ociosas: la burbuja gris. La fracción de burbuja es (etapas menos uno) sobre (micro-batches más etapas menos uno), así que alimentar con más micro-batches amortiza hacia cero el costo fijo de llenar y vaciar.'])
    ]));
    state._render();
  }

  // ── zero-sharding: ZeRO stages shard optimizer, gradients, then params ─────
  function zeroSharding(host) {
    var state = { stage: '2', gpus: 8 };
    var num = el('span', { class: 'lf-num' });
    var rows = el('div', {});
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // per-parameter bytes in mixed precision Adam: params 2, grads 2, opt states 12
    var COMPONENTS = [
      { key: 'params', label: 'parámetros (fp16)', bytes: 2, shardAt: 3 },
      { key: 'grads', label: 'gradientes (fp16)', bytes: 2, shardAt: 2 },
      { key: 'opt', label: 'estados del optimizador (Adam)', bytes: 12, shardAt: 1 }
    ];
    state._render = function () {
      var stage = Number(state.stage), g = state.gpus;
      var total = 0, i;
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      var maxBytes = 16; // full per-param footprint, for bar scale
      for (i = 0; i < COMPONENTS.length; i++) {
        var c = COMPONENTS[i];
        var sharded = stage >= c.shardAt;
        var perGpu = sharded ? c.bytes / g : c.bytes;
        total += perGpu;
        var bw = el('i'); bw.style.width = Math.min(100, perGpu / maxBytes * 100).toFixed(1) + '%';
        if (sharded) bw.style.background = 'var(--warn,#b8870f)';
        var lab = el('label', {}, [c.label + (sharded ? ' ÷ ' + g : ''),
          el('b', {}, [esNum(perGpu.toFixed(2)) + ' B/param'])]);
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [lab, el('div', { class: 'lf-bar' }, [bw])]));
      }
      num.innerHTML = esNum(total.toFixed(2)) + ' <small>bytes / param / GPU</small>';
      meta.textContent = 'etapa ZeRO ' + stage + '  ·  ' + g + ' GPUs  ·  '
        + (stage === 0 ? 'nada fragmentado (paralelismo de datos simple)'
          : stage === 1 ? 'estados del optimizador fragmentados'
            : stage === 2 ? 'estados del optimizador + gradientes fragmentados'
              : 'estados del optimizador + gradientes + parámetros fragmentados');
      formula.textContent = 'huella completa 16 B/param  →  componentes fragmentados divididos entre ' + g + ' GPUs  →  ' + total.toFixed(2) + ' B/param por GPU';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'stage', 'etapa ZeRO', [['etapa 0', '0'], ['etapa 1', '1'], ['etapa 2', '2'], ['etapa 3', '3']]),
      slider(state, 'gpus', 'GPUs de paralelismo de datos', 2, 64, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['FRAGMENTACIÓN ZERO']), el('span', {}, ['elige la etapa ZeRO'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, rows, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['El paralelismo de datos simple replica el estado completo del optimizador, los gradientes y los parámetros en cada GPU. ZeRO elimina esa redundancia en etapas: la etapa 1 fragmenta los pesados estados del optimizador Adam, la etapa 2 añade los gradientes, la etapa 3 añade los parámetros mismos. Cada etapa recorta más la memoria por GPU, cambiando un poco de comunicación por la capacidad de entrenar modelos mucho más grandes.'])
    ]));
    state._render();
  }

  // ── gpu-memory-breakdown: stacked training memory vs GPU capacity ──────────
  function gpuMemoryBreakdown(host) {
    var state = { params: 7, batch: 8 };
    var GB = 1e9, REF = 80; // one 80 GB GPU
    var num = el('span', { class: 'lf-num' });
    var rows = el('div', {});
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var N = state.params * 1e9; // params in billions
      var weights = N * 2 / GB;
      var grads = N * 2 / GB;
      var opt = N * 12 / GB;
      // activations: rough per-sample cost grows with batch, here a simple linear model
      var acts = state.batch * state.params * 0.6;
      var total = weights + grads + opt + acts;
      var parts = [
        { label: 'pesos (2 B)', v: weights },
        { label: 'gradientes (2 B)', v: grads },
        { label: 'estados del optimizador (Adam ~12 B)', v: opt },
        { label: 'activaciones (batch ' + state.batch + ')', v: acts }
      ];
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      parts.forEach(function (p) {
        var bw = el('i'); bw.style.width = Math.min(100, p.v / REF * 100).toFixed(1) + '%';
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [
          el('label', {}, [p.label, el('b', {}, [esNum(p.v.toFixed(1)) + ' GB'])]),
          el('div', { class: 'lf-bar' }, [bw])
        ]));
      });
      num.innerHTML = esNum(total.toFixed(total < 100 ? 1 : 0)) + ' <small>GB total</small>';
      var pct = Math.min(100, total / REF * 100);
      bar.style.width = pct + '%';
      barWrap.classList.toggle('over', total > REF);
      meta.textContent = (total > REF ? '⚠ excede ' : '') + Math.round(total / REF * 100) + '% de una GPU de ' + REF + ' GB  ·  los estados del optimizador dominan en tiempo de entrenamiento';
      formula.textContent = state.params + 'B params × (2 + 2 + 12) B = ' + (weights + grads + opt).toFixed(0) + ' GB fijos, + ' + acts.toFixed(1) + ' GB de activaciones';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'params', 'parámetros del modelo (miles de millones)', 1, 70, 1),
      slider(state, 'batch', 'tamaño de batch', 1, 64, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['MEMORIA DE ENTRENAMIENTO']), el('span', {}, ['arrastra parámetros y batch'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, rows, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La memoria de entrenamiento es más que los pesos. En Adam de precisión mixta cada parámetro cuesta dos bytes por el peso fp16, dos por el gradiente y unos doce por los estados del optimizador, así que el costo fijo es de unos dieciséis bytes por parámetro antes de una sola activación. Las activaciones luego escalan con el tamaño de batch. Por eso un modelo que cabe para inferencia puede ser demasiado grande para entrenarlo en una GPU.'])
    ]));
    state._render();
  }

  // ── throughput-latency: batch size lifts throughput and per-request latency ─
  function throughputLatency(host) {
    var state = { batch: 16 };
    var W = 520, H = 220, PAD = 36, BMAX = 128;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // throughput saturates (Amdahl-ish); latency rises with batch (queueing + compute)
    function thru(b) { return 4000 * b / (b + 24); } // tokens/sec, saturating
    function lat(b) { return 20 + 0.9 * b; }          // ms per request, linear
    var TMAX = thru(BMAX), LMAX = lat(BMAX);
    // knee: where marginal throughput per unit latency drops most; here near saturation onset
    var knee = 24;
    function px(b) { return PAD + b / BMAX * (W - 2 * PAD); }
    function pyT(t) { return H - PAD - t / TMAX * (H - 2 * PAD); }
    function pyL(l) { return H - PAD - l / LMAX * (H - 2 * PAD); }
    state._render = function () {
      var b = state.batch;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var d = '', i, x;
      for (i = 0; i <= 100; i++) { x = 1 + (BMAX - 1) * i / 100; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + pyT(thru(x)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      var d2 = '';
      for (i = 0; i <= 100; i++) { x = 1 + (BMAX - 1) * i / 100; d2 += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + pyL(lat(x)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d2, fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '2', 'stroke-dasharray': '4 3' }));
      var kx = px(knee);
      svg.appendChild(svgEl('line', { x1: kx, y1: PAD, x2: kx, y2: H - PAD, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5', 'stroke-dasharray': '3 3' }));
      svg.appendChild(svgEl('circle', { cx: px(b), cy: pyT(thru(b)), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      svg.appendChild(svgEl('circle', { cx: px(b), cy: pyL(lat(b)), r: '4', fill: 'var(--ink-mute,#999)' }));
      num.innerHTML = fmtInt(Math.round(thru(b))) + ' <small>tokens/sec</small>';
      meta.textContent = 'batch ' + b + '  ·  latencia por petición ' + lat(b).toFixed(0) + ' ms  ·  la rodilla queda cerca del batch ' + knee + ' (naranja)';
      formula.textContent = 'batch más grande → el rendimiento sube hacia la saturación, la latencia sube linealmente  ·  elige el batch en la rodilla para lo mejor de ambos';
    };
    var grid = el('div', {}, [slider(state, 'batch', 'tamaño de batch', 1, BMAX, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['RENDIMIENTO / LATENCIA']), el('span', {}, ['arrastra el tamaño de batch'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['El azul es el rendimiento, la línea gris discontinua es la latencia por petición. Los batches más grandes mantienen la GPU más ocupada, así que los tokens totales por segundo suben, pero cada petición individual espera más detrás de las demás, y la latencia también sube. La rodilla (naranja) es donde el rendimiento deja de crecer mucho mientras la latencia sigue subiendo, y es el tamaño de batch que buscan la mayoría de sistemas de serving.'])
    ]));
    state._render();
  }

  // ── autoscaling: replicas track incoming QPS to hold latency under target ──
  function autoscaling(host) {
    var state = { qps: 120, cap: 40 };
    var W = 520, H = 200, PAD = 26;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var RMAX = 12;
    state._render = function () {
      var qps = state.qps, cap = state.cap;
      var replicas = Math.max(1, Math.ceil(qps / cap));
      var shown = Math.min(RMAX, replicas);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var perRow = 6, bw = 56, bh = 30, gx = 14, gy = 18, ox = PAD, oy = 36;
      var i;
      for (i = 0; i < shown; i++) {
        var col = i % perRow, row = Math.floor(i / perRow);
        var x = ox + col * (bw + gx), y = oy + row * (bh + gy);
        // load on this replica
        var thisLoad = Math.min(cap, qps - i * cap);
        var fillFrac = Math.max(0, thisLoad) / cap;
        svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: bw, height: bh, rx: '3',
          fill: 'var(--bg-surface,#eee)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.1' }));
        svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: (y + bh - bh * fillFrac).toFixed(1), width: bw, height: (bh * fillFrac).toFixed(1), rx: '3',
          fill: 'var(--blueprint,#3553ff)', opacity: '0.85' }));
      }
      if (replicas > RMAX) {
        var more = svgEl('text', { x: (ox + 5 * (bw + gx)).toFixed(1), y: (oy + 2 * (bh + gy) + 14).toFixed(1),
          'font-family': 'monospace', 'font-size': '11', fill: 'var(--ink-mute,#777)' });
        more.appendChild(document.createTextNode('+ ' + (replicas - RMAX) + ' más'));
        svg.appendChild(more);
      }
      var headroom = replicas * cap - qps;
      num.innerHTML = replicas + ' <small>replicas</small>';
      meta.textContent = qps + ' QPS  ·  ' + cap + ' QPS por réplica  ·  un margen de ' + headroom + ' QPS mantiene la latencia bajo el objetivo';
      formula.textContent = 'replicas = ceil(QPS / per-replica capacity) = ceil(' + qps + ' / ' + cap + ') = ' + replicas;
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'qps', 'carga entrante (QPS)', 0, 480, 10),
      slider(state, 'cap', 'capacidad por réplica (QPS)', 10, 80, 5)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['AUTOESCALADO']), el('span', {}, ['arrastra la carga entrante'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un autoescaler añade y quita réplicas para que la carga ofrecida se mantenga dentro de la capacidad y la latencia se sostenga bajo su objetivo. El número de réplicas es la carga dividida entre lo que una réplica puede servir, redondeado hacia arriba. Sube el QPS y las réplicas se levantan; bájalo y reducen la escala, y eso es lo que mantiene la latencia y el costo en control.'])
    ]));
    state._render();
  }

  // ── cost-per-token: GPU price and throughput set the cost per 1M tokens ────
  function costPerToken(host) {
    var state = { price: 2.5, tps: 2000 };
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var REF = 5; // $5 / 1M tokens as a visual reference
    state._render = function () {
      var price = state.price, tps = state.tps;
      var tokensPerHr = tps * 3600;
      var costPerMillion = price / tokensPerHr * 1e6;
      num.innerHTML = '$' + esNum(costPerMillion.toFixed(costPerMillion < 1 ? 3 : 2)) + ' <small>/ 1M tokens</small>';
      bar.style.width = Math.min(100, costPerMillion / REF * 100).toFixed(1) + '%';
      barWrap.classList.toggle('over', costPerMillion > REF);
      meta.textContent = '$' + esNum(price.toFixed(2)) + '/h por GPU  ·  ' + fmtInt(tps) + ' tokens/sec  ·  ' + esNum((tokensPerHr / 1e6).toFixed(1)) + 'M de tokens/h servidos';
      formula.textContent = 'coste/1M = (precio/h) / (tokens/sec × 3600) × 10⁶ = (' + price.toFixed(2) + ' / ' + fmtInt(tokensPerHr) + ') × 10⁶ = $' + costPerMillion.toFixed(3);
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'price', 'precio de la GPU ($/h)', 0.5, 12, 0.1),
      slider(state, 'tps', 'rendimiento (tokens/sec)', 100, 8000, 100)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['COSTE POR TOKEN']), el('span', {}, ['arrastra precio y rendimiento'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La economía del serving se reduce a dos números: lo que cuesta la GPU por hora y cuántos tokens produce en esa hora. El coste por millón de tokens es el precio horario dividido entre los tokens servidos por hora, escalado a un millón. Duplicar el rendimiento reduce a la mitad el coste unitario, y por eso el batching, la cuantización y los kernels más rápidos se traducen directamente en un precio por token más bajo.'])
    ]));
    state._render();
  }

  // ── roofline: arithmetic intensity sets memory-bound vs compute-bound ──────
  function roofline(host) {
    var state = { logAI: 1.2 };
    var W = 520, H = 230, PAD = 40;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var PEAK = 1000;      // peak compute, GFLOP/s (arbitrary units)
    var BW = 8;           // memory bandwidth, GB/s units -> attainable = BW * AI
    var ridge = PEAK / BW; // arithmetic intensity where the two regimes meet
    var AIMIN = 0.5, AIMAX = 1000;
    function lx(ai) { return PAD + (Math.log10(ai) - Math.log10(AIMIN)) / (Math.log10(AIMAX) - Math.log10(AIMIN)) * (W - 2 * PAD); }
    function ly(perf) { return H - PAD - (Math.log10(perf) - Math.log10(8)) / (Math.log10(PEAK) - Math.log10(8)) * (H - 2 * PAD); }
    function attainable(ai) { return Math.min(PEAK, BW * ai); }
    state._render = function () {
      var ai = Math.pow(10, state.logAI);
      var perf = attainable(ai);
      var bound = ai < ridge ? 'ligado a memoria' : 'ligado a cálculo';
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      // roofline: slanted memory roof then flat compute roof
      var d = '', i, a;
      for (i = 0; i <= 100; i++) {
        a = Math.pow(10, Math.log10(AIMIN) + (Math.log10(AIMAX) - Math.log10(AIMIN)) * i / 100);
        d += (i ? 'L' : 'M') + lx(a).toFixed(1) + ' ' + ly(attainable(a)).toFixed(1) + ' ';
      }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      // ridge line
      var rx = lx(ridge);
      svg.appendChild(svgEl('line', { x1: rx, y1: PAD, x2: rx, y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      // kernel marker
      svg.appendChild(svgEl('circle', { cx: lx(ai), cy: ly(perf), r: '5', fill: 'var(--warn,#b8870f)' }));
      var rl = svgEl('text', { x: (rx + 4).toFixed(1), y: (PAD + 12).toFixed(1), 'font-family': 'monospace', 'font-size': '9', fill: 'var(--ink-mute,#777)' });
      rl.appendChild(document.createTextNode('cresta ' + ridge.toFixed(0) + ' FLOP/B'));
      svg.appendChild(rl);
      num.innerHTML = bound + ' <small>en AI ' + esNum(ai.toFixed(ai < 10 ? 1 : 0)) + ' FLOP/B</small>';
      meta.textContent = 'alcanzable ' + perf.toFixed(0) + ' GFLOP/s  ·  ' + (ai < ridge ? 'con hambre de ancho de banda de memoria: dale más reutilización' : 'saturando las unidades de cálculo: cerca del pico');
      formula.textContent = 'alcanzable = min(pico de cálculo, ancho de banda × AI)  ·  la cresta en AI = peak/BW = ' + ridge.toFixed(0) + ' FLOP/byte';
    };
    var grid = el('div', {}, [slider(state, 'logAI', 'intensidad aritmética (10^x FLOP/byte)', -0.3, 3, 0.05)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['ROOFLINE']), el('span', {}, ['arrastra la intensidad aritmética'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La intensidad aritmética es la cantidad de FLOPs que hace un kernel por cada byte que mueve. A la izquierda, el techo inclinado significa que el rendimiento está limitado por el ancho de banda de memoria; a la derecha, el techo plano significa que está limitado por el cálculo bruto. La cresta es donde se encuentran los dos. Un kernel por debajo y a la izquierda de la cresta (naranja) está ligado a memoria, y la solución es más reutilización de datos, no un chip más rápido.'])
    ]));
    state._render();
  }

  LF.register({
    'data-parallel': dataParallel,
    'tensor-parallel': tensorParallel,
    'pipeline-parallel': pipelineParallel,
    'zero-sharding': zeroSharding,
    'gpu-memory-breakdown': gpuMemoryBreakdown,
    'throughput-latency': throughputLatency,
    'autoscaling': autoscaling,
    'cost-per-token': costPerToken,
    'roofline': roofline
  });
})();
