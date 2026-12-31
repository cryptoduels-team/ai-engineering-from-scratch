/* figures-vision-speech.js — interactive lesson figures for Phase 4 (computer
   vision) and Phase 6 (speech & audio). Loads after lesson-figures.js and
   registers widgets through window.LF. Vanilla ES5, no deps, theme via CSS
   vars. Authoring is the same fenced block in docs/en.md:
       ```figure
       convolution-kernel
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider, select = LF.select;
  var clamp = LF.clamp;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  function shell(label, hint, grid, outKids, caption) {
    return el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [hint])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, outKids)]),
      el('div', { class: 'lf-cap' }, [caption])
    ]);
  }

  // ── convolution-kernel: slide a 3x3 kernel over a fixed 8x8 image ──────────
  function convolutionKernel(host) {
    var IMG = [
      [10, 12, 14, 80, 82, 16, 14, 12],
      [11, 13, 15, 81, 83, 17, 15, 13],
      [12, 14, 16, 82, 84, 18, 16, 14],
      [13, 15, 17, 83, 85, 19, 17, 15],
      [12, 14, 90, 90, 90, 90, 16, 14],
      [11, 13, 15, 17, 19, 17, 15, 13],
      [10, 12, 14, 16, 18, 16, 14, 12],
      [9, 11, 13, 15, 17, 15, 13, 11]
    ];
    var KERNELS = {
      identity: [[0, 0, 0], [0, 1, 0], [0, 0, 0]],
      edge: [[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]],
      blur: [[1, 1, 1], [1, 1, 1], [1, 1, 1]],
      sharpen: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]]
    };
    var DIV = { identity: 1, edge: 1, blur: 9, sharpen: 1 };
    var N = 8, OUT = N - 2;
    var state = { kernel: 'edge', wx: 0, wy: 0 };
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    function conv(ox, oy) {
      var k = KERNELS[state.kernel], s = 0, a, b;
      for (a = 0; a < 3; a++) for (b = 0; b < 3; b++) s += k[a][b] * IMG[oy + a][ox + b];
      return s / DIV[state.kernel];
    }
    function gray(v) { return clamp(v, 0, 255) / 255; }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var cell = 22, gx = 8, gy = 18, gx2 = 300, r, c;
      svg.appendChild(svgEl('text', { x: gx, y: 12, fill: 'var(--ink-mute,#777)', 'font-size': '10', 'font-family': 'monospace' }, [tnode('entrada 8x8')]));
      svg.appendChild(svgEl('text', { x: gx2, y: 12, fill: 'var(--ink-mute,#777)', 'font-size': '10', 'font-family': 'monospace' }, [tnode('salida 6x6')]));
      for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
        svg.appendChild(svgEl('rect', { x: gx + c * cell, y: gy + r * cell, width: cell - 1, height: cell - 1, fill: 'var(--blueprint,#3553ff)', opacity: gray(IMG[r][c]).toFixed(3) }));
      }
      var wx = state.wx, wy = state.wy;
      svg.appendChild(svgEl('rect', { x: gx + wx * cell - 1, y: gy + wy * cell - 1, width: 3 * cell, height: 3 * cell, fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' }));
      var ocell = 24;
      for (r = 0; r < OUT; r++) for (c = 0; c < OUT; c++) {
        var ov = conv(c, r);
        var hot = (c === wx && r === wy);
        svg.appendChild(svgEl('rect', { x: gx2 + c * ocell, y: gy + r * ocell, width: ocell - 1, height: ocell - 1, fill: 'var(--blueprint,#3553ff)', opacity: gray(ov).toFixed(3), stroke: hot ? 'var(--warn,#b8870f)' : 'none', 'stroke-width': '2' }));
      }
      var out = conv(wx, wy);
      meta.textContent = 'ventana en (' + wx + ',' + wy + ')  ·  salida = ' + esNum(out.toFixed(1)) + (DIV[state.kernel] > 1 ? '  (suma / ' + DIV[state.kernel] + ')' : '');
      var k = KERNELS[state.kernel];
      formula.textContent = 'salida = Σ kernel · parche   ·   filas del kernel [' + k[0].join(' ') + '] [' + k[1].join(' ') + '] [' + k[2].join(' ') + ']';
    };
    function tnode(t) { return document.createTextNode(t); }

    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'kernel', 'kernel', [['detección de bordes', 'edge'], ['blur (caja)', 'blur'], ['sharpen', 'sharpen'], ['identity', 'identity']]),
      slider(state, 'wx', 'ventana x', 0, OUT - 1, 1),
      slider(state, 'wy', 'ventana y', 0, OUT - 1, 1)
    ]);
    host.appendChild(shell('KERNEL DE CONVOLUCIÓN', 'elige un kernel, desliza la ventana',
      grid, [svg, meta, formula],
      'Una convolución coloca un kernel pequeño sobre cada parche 3x3 de la imagen y suma los productos elemento a elemento. El kernel de bordes cancela las regiones planas y enciende la banda vertical; el blur promedia los vecinos; el sharpen amplifica el centro contra su alrededor. La salida es dos píxeles más pequeña por lado porque la ventana no puede centrarse en el borde.'));
    state._render();
  }

  // ── pooling: 2x2 max or average pooling over a 4x4 grid, stride 2 ──────────
  function pooling(host) {
    var GRID = [
      [3, 8, 2, 1],
      [5, 1, 9, 4],
      [7, 2, 6, 3],
      [1, 4, 0, 8]
    ];
    var MAXV = 9;
    var state = { mode: 'max' };
    var svg = svgEl('svg', { viewBox: '0 0 520 220' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    function poolWindow(br, bc) {
      var vals = [GRID[br][bc], GRID[br][bc + 1], GRID[br + 1][bc], GRID[br + 1][bc + 1]];
      if (state.mode === 'max') {
        var m = vals[0], mi = 0, i;
        for (i = 1; i < 4; i++) if (vals[i] > m) { m = vals[i]; mi = i; }
        return { val: m, contrib: mi };
      }
      var sum = vals[0] + vals[1] + vals[2] + vals[3];
      return { val: sum / 4, contrib: -1 };
    }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var cell = 40, gx = 14, gy = 30, gx2 = 320, r, c;
      svg.appendChild(svgEl('text', { x: gx, y: 20, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx('entrada 4x4')]));
      svg.appendChild(svgEl('text', { x: gx2, y: 20, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx('salida 2x2')]));
      for (r = 0; r < 4; r++) for (c = 0; c < 4; c++) {
        var win = poolWindow(Math.floor(r / 2) * 2, Math.floor(c / 2) * 2);
        var local = (r % 2) * 2 + (c % 2);
        var picked = state.mode === 'max' && win.contrib === local;
        svg.appendChild(svgEl('rect', { x: gx + c * cell, y: gy + r * cell, width: cell - 2, height: cell - 2, fill: 'var(--blueprint,#3553ff)', opacity: (0.18 + 0.72 * GRID[r][c] / MAXV).toFixed(3), stroke: picked ? 'var(--warn,#b8870f)' : 'none', 'stroke-width': '2.5' }));
        svg.appendChild(svgEl('text', { x: gx + c * cell + (cell - 2) / 2, y: gy + r * cell + (cell - 2) / 2 + 4, fill: 'var(--bg,#fafaf5)', 'font-size': '13', 'font-family': 'monospace', 'text-anchor': 'middle' }, [tx(String(GRID[r][c]))]));
      }
      for (r = 0; r < 2; r++) for (c = 0; c < 2; c++) {
        var p = poolWindow(r * 2, c * 2);
        svg.appendChild(svgEl('rect', { x: gx2 + c * cell, y: gy + r * cell, width: cell - 2, height: cell - 2, fill: 'var(--blueprint,#3553ff)', opacity: (0.18 + 0.72 * p.val / MAXV).toFixed(3) }));
        svg.appendChild(svgEl('text', { x: gx2 + c * cell + (cell - 2) / 2, y: gy + r * cell + (cell - 2) / 2 + 4, fill: 'var(--bg,#fafaf5)', 'font-size': '13', 'font-family': 'monospace', 'text-anchor': 'middle' }, [tx(state.mode === 'max' ? String(p.val) : esNum(p.val.toFixed(1)))]));
      }
      meta.textContent = state.mode === 'max'
        ? 'cada ventana 2x2 conserva su valor más grande (delimitado en la entrada)'
        : 'cada ventana 2x2 conserva el promedio de sus cuatro valores';
      formula.textContent = 'ventana 2x2, stride 2  ·  4x4 → 2x2  ·  ' + (state.mode === 'max' ? 'salida = max(ventana)' : 'salida = mean(ventana)');
    };
    function tx(t) { return document.createTextNode(t); }

    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'mode', 'pooling', [['max', 'max'], ['average', 'average']])
    ]);
    host.appendChild(shell('POOLING', 'max o average',
      grid, [svg, meta, formula],
      'Pooling downsamples un feature map resumiendo cada ventana en un valor. Una ventana 2x2 con stride 2 reduce a la mitad ambas dimensiones, convirtiendo la cuadrícula 4x4 en 2x2. Max pooling transmite la activación más fuerte en cada ventana (resaltada); average pooling transmite la media. El resultado es más pequeño, tolerante a traslaciones, y más barato para la capa siguiente.'));
    state._render();
  }

  // ── receptive-field: how many input pixels one deep neuron sees ────────────
  function receptiveField(host) {
    var state = { layers: 4, k: 3, stride: 1 };
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    state._render = function () {
      var rf = 1, jump = 1, L;
      for (L = 0; L < state.layers; L++) {
        rf = rf + (state.k - 1) * jump;
        jump = jump * state.stride;
      }
      num.innerHTML = rf + ' <small>x ' + rf + ' píxeles</small>';
      meta.textContent = state.layers + ' capas conv  ·  kernel ' + state.k + '  ·  stride ' + state.stride + '  ·  una neurona de salida ve una región de ' + rf + ' píxeles de ancho';
      formula.textContent = 'El RF crece por (k − 1) · Π(strides) por capa   ·   RF = 1 + Σ (k − 1) · s^(capa−1)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'layers', 'capas conv', 1, 12, 1),
      slider(state, 'k', 'tamaño del kernel', 1, 7, 2),
      slider(state, 'stride', 'stride', 1, 3, 1)
    ]);
    host.appendChild(shell('CAMPO RECEPTIVO', 'apila las capas',
      grid, [num, meta, formula],
      'Una neurona profunda en una CNN no ve toda la imagen, solo el parche que la alimentó a través de cada capa de abajo. Cada kernel ensancha ese parche por (kernel − 1), y cualquier stride multiplica el alcance de todas las capas posteriores. Apilar kernels pequeños es cómo una red construye un campo receptivo grande de forma barata, sin un filtro gigante.'));
    state._render();
  }

  // ── conv-output-size: floor((W - K + 2P)/S) + 1 with a strip diagram ───────
  function convOutputSize(host) {
    var state = { W: 32, K: 3, S: 1, P: 1 };
    var svg = svgEl('svg', { viewBox: '0 0 520 200' });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    function outSize() {
      return Math.floor((state.W - state.K + 2 * state.P) / state.S) + 1;
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var out = outSize();
      var valid = out >= 1 && (state.W - state.K + 2 * state.P) >= 0;
      var x0 = 30, y0 = 70, full = 460;
      var unit = full / (state.W + 2 * state.P);
      if (state.P > 0) {
        svg.appendChild(svgEl('rect', { x: x0, y: y0, width: (state.P * unit).toFixed(1), height: 40, fill: 'var(--rule-soft,#ddd)' }));
        svg.appendChild(svgEl('rect', { x: (x0 + (state.P + state.W) * unit).toFixed(1), y: y0, width: (state.P * unit).toFixed(1), height: 40, fill: 'var(--rule-soft,#ddd)' }));
      }
      svg.appendChild(svgEl('rect', { x: (x0 + state.P * unit).toFixed(1), y: y0, width: (state.W * unit).toFixed(1), height: 40, fill: 'var(--blueprint,#3553ff)', opacity: '0.22' }));
      svg.appendChild(svgEl('rect', { x: x0, y: y0, width: (state.K * unit).toFixed(1), height: 40, fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' }));
      var i, maxBars = Math.min(out, 64);
      for (i = 0; i < maxBars && valid; i++) {
        var cx = x0 + (i * state.S + state.K / 2) * unit;
        svg.appendChild(svgEl('circle', { cx: cx.toFixed(1), cy: y0 + 60, r: '2.4', fill: 'var(--blueprint,#3553ff)' }));
      }
      svg.appendChild(svgEl('text', { x: x0, y: y0 - 12, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [t('entrada con padding = ' + (state.W + 2 * state.P) + ' (gris = padding, caja = kernel)')]));
      svg.appendChild(svgEl('text', { x: x0, y: y0 + 90, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [t('posiciones de salida = ' + (valid ? out : 0))]));
      num.innerHTML = (valid ? out : 0) + ' <small>x ' + (valid ? out : 0) + '</small>';
      meta.textContent = valid ? 'W ' + state.W + '  K ' + state.K + '  S ' + state.S + '  P ' + state.P + '  →  ' + out + ' por lado'
        : 'kernel más grande que la entrada con padding: sin salida válida';
      formula.textContent = 'salida = floor((W − K + 2P) / S) + 1 = floor((' + state.W + ' − ' + state.K + ' + ' + (2 * state.P) + ') / ' + state.S + ') + 1';
    };
    function t(s) { return document.createTextNode(s); }
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'W', 'entrada W', 4, 64, 1),
      slider(state, 'K', 'kernel K', 1, 11, 1),
      slider(state, 'S', 'stride S', 1, 4, 1),
      slider(state, 'P', 'padding P', 0, 5, 1)
    ]);
    host.appendChild(shell('TAMAÑO DE SALIDA CONV', 'arrastra W, K, S, P',
      grid, [svg, num, meta, formula],
      'El tamaño espacial de la salida de una convolución sigue una fórmula: floor((W − K + 2P) / S) + 1. El padding P añade borde para que el kernel alcance los bordes y conserve el tamaño; el stride S salta posiciones y encoge la salida. El padding "Same" elige P para que la salida coincida con la entrada; el padding "valid" usa P = 0 y encoge por K − 1.'));
    state._render();
  }

  // ── cnn-param-count: conv weight sharing vs a dense layer ──────────────────
  function cnnParamCount(host) {
    var state = { cin: 64, cout: 128, k: 3, hw: 32 };
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M', 'B'], i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return x.toFixed(x < 10 ? 2 : 1) + u[i]; }

    state._render = function () {
      var conv = (state.k * state.k * state.cin + 1) * state.cout;
      var inFeat = state.cin * state.hw * state.hw;
      var outFeat = state.cout * state.hw * state.hw;
      var dense = (inFeat + 1) * outFeat;
      var ratio = dense / conv;
      num.innerHTML = esNum(human(conv)) + ' <small>params conv</small>';
      bar.style.width = clamp(state.k * state.k * state.cin * state.cout / 1e6 * 4, 2, 100) + '%';
      meta.textContent = 'una capa densa sobre el mismo mapa ' + state.hw + 'x' + state.hw + ' = ' + esNum(human(dense)) + ' params  ·  ' + esNum(human(ratio)) + 'x más';
      formula.textContent = 'conv = (K·K·Cin + 1)·Cout = (' + state.k + '·' + state.k + '·' + state.cin + ' + 1)·' + state.cout + '   ·   independiente del tamaño espacial';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'cin', 'canales de entrada', 1, 512, 1),
      slider(state, 'cout', 'canales de salida', 1, 512, 1),
      slider(state, 'k', 'tamaño del kernel', 1, 7, 1),
      slider(state, 'hw', 'lado del mapa de features', 8, 64, 1)
    ]);
    host.appendChild(shell('CONTEO DE PARAMS CNN', 'conv vs densa',
      grid, [num, barWrap, meta, formula],
      'Una capa de convolución cuesta (K·K·Cin + 1)·Cout pesos y reutiliza ese único kernel en cada posición espacial. Una capa densa conectando el mismo mapa de features necesitaría un peso separado por par de píxeles entrada-salida, lo que explota con el tamaño de la imagen. Compartir pesos es por lo que las CNN se mantienen lo bastante pequeñas para entrenar en imágenes en absoluto.'));
    state._render();
  }

  // ── spectrogram-window: STFT window size and the time-frequency tradeoff ───
  function spectrogramWindow(host) {
    var state = { win: 256 };
    var SR = 16000;
    var svg = svgEl('svg', { viewBox: '0 0 520 220' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var W = 520, H = 220, x0 = 40, y0 = 16, gw = 440, gh = 168;
      var cols = 8, rows = 8;
      var winSec = state.win / SR;
      var freqRes = SR / state.win;
      var tFrac = clamp(state.win / 2048, 0.04, 1);
      var cw = gw / cols, ch = gh / rows;
      var r, c;
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        var timeSpread = tFrac;
        var freqSpread = 1 - tFrac;
        var op = 0.12 + 0.55 * (0.5 * timeSpread * (1 - Math.abs((c + 0.5) / cols - 0.5) * 2) + 0.5 * freqSpread * (1 - Math.abs((r + 0.5) / rows - 0.5) * 2));
        svg.appendChild(svgEl('rect', { x: x0 + c * cw, y: y0 + r * ch, width: cw - 1.5, height: ch - 1.5, fill: 'var(--blueprint,#3553ff)', opacity: clamp(op, 0.05, 0.95).toFixed(3) }));
      }
      svg.appendChild(svgEl('text', { x: x0, y: y0 + gh + 16, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [t('tiempo →')]));
      svg.appendChild(svgEl('text', { x: 8, y: y0 + 8, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [t('frec')]));
      meta.textContent = 'ventana de ' + state.win + ' muestras = ' + esNum((winSec * 1000).toFixed(1)) + ' ms  ·  bins de frecuencia cada ' + esNum(freqRes.toFixed(1)) + ' Hz  ·  '
        + (state.win <= 256 ? 'nítido en tiempo, borroso en frecuencia' : state.win >= 1024 ? 'nítido en frecuencia, borroso en tiempo' : 'balanceado');
      formula.textContent = 'res de tiempo = ventana / SR,  res de frecuencia = SR / ventana   ·   el producto es fijo (incertidumbre)';
    };
    function t(s) { return document.createTextNode(s); }
    var grid = el('div', {}, [slider(state, 'win', 'ventana STFT (muestras)', 64, 2048, 64)]);
    host.appendChild(shell('VENTANA DE ESPECTROGRAMA', 'arrastra el tamaño de ventana',
      grid, [svg, meta, formula],
      'Un espectrograma corta la señal en ventanas y toma una transformada de Fourier de cada una. Una ventana corta fija cuándo pasó algo pero dispersa su energía a través de la frecuencia; una ventana larga resuelve el tono con finura pero lo emborrona a través del tiempo. El producto de las dos resoluciones es fijo, así que cada elección intercambia una por la otra.'));
    state._render();
  }

  // ── mel-scale: linear Hz against the mel curve ─────────────────────────────
  function melScale(host) {
    var state = { f: 4000 };
    var FMAX = 16000;
    var W = 520, H = 220, PAD = 40;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function mel(f) { return 2595 * Math.log(1 + f / 700) / Math.LN10; }
    var MELMAX = mel(FMAX);
    function px(f) { return PAD + f / FMAX * (W - 2 * PAD); }
    function pyMel(m) { return H - PAD - m / MELMAX * (H - 2 * PAD); }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5', 'stroke-dasharray': '4 4' }));
      var d = '', i;
      for (i = 0; i <= 120; i++) { var f = FMAX * i / 120; d += (i ? 'L' : 'M') + px(f).toFixed(1) + ' ' + pyMel(mel(f)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2.2' }));
      var m = mel(state.f);
      svg.appendChild(svgEl('line', { x1: px(state.f), y1: pyMel(m), x2: px(state.f), y2: H - PAD, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(svgEl('line', { x1: PAD, y1: pyMel(m), x2: px(state.f), y2: pyMel(m), stroke: 'var(--warn,#b8870f)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(svgEl('circle', { cx: px(state.f), cy: pyMel(m), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      svg.appendChild(svgEl('text', { x: W - PAD - 4, y: H - PAD - 6, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace', 'text-anchor': 'end' }, [tx('Hz →')]));
      svg.appendChild(svgEl('text', { x: PAD - 6, y: PAD + 10, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace', 'text-anchor': 'end' }, [tx('mel')]));
      num.innerHTML = Math.round(m) + ' <small>mel</small>';
      var fracHz = state.f / FMAX, fracMel = m / MELMAX;
      meta.textContent = state.f + ' Hz es ' + Math.round(fracHz * 100) + '% del eje de Hz pero solo ' + Math.round(fracMel * 100) + '% arriba del eje mel  ·  las frecuencias altas se comprimen';
      formula.textContent = 'mel = 2595 · log10(1 + f / 700)   ·   la línea punteada es la identidad lineal para comparación';
    };
    function tx(s) { return document.createTextNode(s); }
    var grid = el('div', {}, [slider(state, 'f', 'frecuencia (Hz)', 100, FMAX, 100)]);
    host.appendChild(shell('ESCALA MEL', 'arrastra la frecuencia',
      grid, [svg, num, meta, formula],
      'La audición humana resuelve las frecuencias bajas con finura y las altas con grosería. La escala mel dobla los Hz lineales para cuadrar: es casi lineal por debajo de 1 kHz y se comprime empinadamente por encima, así que un salto de 8 a 9 kHz abarca muchos menos mels que 200 a 300 Hz. Los filterbanks mel gastan su resolución donde el oído realmente importa.'));
    state._render();
  }

  // ── nyquist-aliasing: sampling above fs/2 folds to a false low frequency ───
  function nyquistAliasing(host) {
    var state = { f: 7, fs: 20 };
    var W = 520, H = 220, PAD = 28, DUR = 1;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(t) { return PAD + t / DUR * (W - 2 * PAD); }
    function py(v) { return H / 2 - v * (H / 2 - PAD); }
    function aliasFreq(f, fs) {
      var fn = fs / 2;
      var m = f % fs;
      if (m > fn) m = fs - m;
      return m;
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0), x2: W - PAD, y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var d = '', i;
      for (i = 0; i <= 400; i++) { var t = DUR * i / 400; d += (i ? 'L' : 'M') + px(t).toFixed(1) + ' ' + py(Math.sin(2 * Math.PI * state.f * t)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--rule-soft,#bbb)', 'stroke-width': '1.5' }));
      var fa = aliasFreq(state.f, state.fs);
      var over = state.f > state.fs / 2;
      var n = Math.floor(state.fs * DUR), k, sx = [], sy = [];
      for (k = 0; k <= n; k++) { var ts = k / state.fs; sx.push(ts); sy.push(Math.sin(2 * Math.PI * state.f * ts)); }
      var ad = '';
      for (k = 0; k < sx.length; k++) { ad += (k ? 'L' : 'M') + px(sx[k]).toFixed(1) + ' ' + py(sy[k]).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: ad, fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5', 'stroke-dasharray': '5 3' }));
      for (k = 0; k < sx.length; k++) { svg.appendChild(svgEl('circle', { cx: px(sx[k]), cy: py(sy[k]), r: '3', fill: 'var(--blueprint,#3553ff)' })); }
      status.innerHTML = over ? 'alias → ' + esNum(fa.toFixed(1)) + ' Hz' : 'muestrado limpiamente';
      meta.textContent = 'señal ' + state.f + ' Hz  ·  tasa de muestreo ' + state.fs + ' Hz  ·  Nyquist = ' + (state.fs / 2) + ' Hz  ·  ' + (over ? 'sobre Nyquist: los puntos trazan una onda falsa de ' + esNum(fa.toFixed(1)) + ' Hz' : 'bajo Nyquist: capturada fielmente');
      formula.textContent = 'el alias aparece cuando f > fs/2   ·   f_alias = |f − round(f/fs)·fs|';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'f', 'frecuencia de la señal (Hz)', 1, 30, 1),
      slider(state, 'fs', 'tasa de muestreo (Hz)', 4, 40, 1)
    ]);
    host.appendChild(shell('NYQUIST Y ALIASING', 'arrastra frecuencia y tasa',
      grid, [svg, status, meta, formula],
      'El gris es la señal verdadera, los puntos azules son las muestras, la línea punteada es la onda que esos puntos implican. Mientras la tasa de muestreo exceda el doble de la frecuencia de la señal, las muestras reconstruyen la original. Empuja la frecuencia pasado Nyquist (fs/2) y los mismos puntos trazan una frecuencia más baja y falsa: eso es aliasing, y por eso el audio se filtra pasa-bajo antes de muestrearse.'));
    state._render();
  }

  LF.register({
    'convolution-kernel': convolutionKernel,
    'pooling': pooling,
    'receptive-field': receptiveField,
    'conv-output-size': convOutputSize,
    'cnn-param-count': cnnParamCount,
    'spectrogram-window': spectrogramWindow,
    'mel-scale': melScale,
    'nyquist-aliasing': nyquistAliasing
  });
})();
