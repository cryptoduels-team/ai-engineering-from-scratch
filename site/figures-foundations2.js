/* figures-foundations2.js — interactive lesson figures for Phase 4 (computer
   vision), Phase 6 (speech & audio), and Phase 8 (generative AI). Loads after
   lesson-figures.js and registers widgets through window.LF. Vanilla ES5, no
   deps, theme via CSS vars. Authoring is the same fenced block in docs/en.md:
       ```figure
       data-augmentation
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider, select = LF.select;
  var clamp = LF.clamp, lerp = LF.lerp, fmtInt = LF.fmtInt;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  function shell(label, hint, grid, outKids, caption) {
    return el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [hint])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, outKids)]),
      el('div', { class: 'lf-cap' }, [caption])
    ]);
  }
  function tx(s) { return document.createTextNode(s); }

  // ── data-augmentation: one source image, four transformed copies ───────────
  function dataAugmentation(host) {
    var SRC = [
      [0, 0, 6, 6, 0, 0],
      [0, 6, 9, 9, 3, 0],
      [6, 9, 2, 2, 9, 3],
      [3, 9, 2, 2, 9, 6],
      [0, 3, 9, 9, 6, 0],
      [0, 0, 3, 6, 0, 0]
    ];
    var N = 6;
    var state = { mode: 'flip', copies: 4 };
    var svg = svgEl('svg', { viewBox: '0 0 520 200' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    function sample(r, c, variant) {
      if (state.mode === 'flip') { return SRC[r][variant % 2 ? N - 1 - c : c]; }
      if (state.mode === 'rotate') {
        var q = variant % 4, rr = r, cc = c, t;
        while (q-- > 0) { t = rr; rr = cc; cc = N - 1 - t; }
        return SRC[rr][cc];
      }
      if (state.mode === 'crop') {
        var off = variant % 3;
        var sr = clamp(r + off - 1, 0, N - 1), sc = clamp(c + off - 1, 0, N - 1);
        return SRC[sr][sc];
      }
      var shift = (variant - 1) * 2;
      return clamp(SRC[r][c] + shift, 0, 9);
    }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var gap = 16, x0 = 8, y0 = 28;
      var cell = Math.min(18, (520 - 2 * x0 - 30 - (state.copies - 1) * gap) / (N * (state.copies + 1)), (200 - y0 - 8) / N);
      svg.appendChild(svgEl('text', { x: x0, y: 18, fill: 'var(--ink-mute,#777)', 'font-size': '10', 'font-family': 'monospace' }, [tx('origen')]));
      var p, r, c;
      for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
        svg.appendChild(svgEl('rect', { x: x0 + c * cell, y: y0 + r * cell, width: cell - 1, height: cell - 1, fill: 'var(--blueprint,#3553ff)', opacity: (0.08 + 0.9 * SRC[r][c] / 9).toFixed(3) }));
      }
      var bx = x0 + N * cell + 30;
      for (p = 1; p <= state.copies; p++) {
        var px0 = bx + (p - 1) * (N * cell + gap);
        svg.appendChild(svgEl('text', { x: px0, y: 18, fill: 'var(--warn,#b8870f)', 'font-size': '10', 'font-family': 'monospace' }, [tx('copia ' + p)]));
        for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
          svg.appendChild(svgEl('rect', { x: px0 + c * cell, y: y0 + r * cell, width: cell - 1, height: cell - 1, fill: 'var(--blueprint,#3553ff)', opacity: (0.08 + 0.9 * sample(r, c, p) / 9).toFixed(3) }));
        }
      }
      var base = 1000;
      meta.textContent = 'cada pasada produce una vista nueva  ·  ' + base + ' imágenes x ' + (state.copies + 1) + ' = ' + fmtInt(base * (state.copies + 1)) + ' ejemplos efectivos';
      formula.textContent = 'augment(x) preserva la etiqueta mientras cambia los píxeles  ·  el modelo ve más variación y generaliza mejor';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'mode', 'transformación', [['volteo horizontal', 'flip'], ['rotar 90', 'rotate'], ['recorte aleatorio', 'crop'], ['variación de color', 'color']]),
      slider(state, 'copies', 'copias aumentadas', 1, 4, 1)
    ]);
    host.appendChild(shell('AUMENTACIÓN DE DATOS', 'elige una transformación',
      grid, [svg, meta, formula],
      'La augmentación aplica transformaciones que preservan la etiqueta (voltios, rotaciones, recortes, cambios de color) a cada imagen de entrenamiento, de modo que un ejemplo etiquetado se vuelve muchos. La red nunca ve la misma entrada exacta dos veces y aprende características que sobreviven a esos cambios, lo que expande el conjunto de datos efectivo y frena el sobreajuste sin recolectar más datos.'));
    state._render();
  }

  // ── transfer-learning: freeze a pretrained backbone, train the head ────────
  function transferLearning(host) {
    var TOTAL = 24, FULL = 24e6;
    var state = { frozen: 18 };
    var svg = svgEl('svg', { viewBox: '0 0 520 150' });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M', 'B'], i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return esNum(x.toFixed(x < 10 ? 1 : 0)) + u[i]; }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var frozen = clamp(state.frozen, 0, TOTAL), trainable = TOTAL - frozen;
      var x0 = 30, y0 = 40, bw = 460 / TOTAL, bh = 46, i;
      for (i = 0; i < TOTAL; i++) {
        var isFrozen = i < frozen;
        svg.appendChild(svgEl('rect', { x: x0 + i * bw, y: y0, width: bw - 1.5, height: bh, fill: isFrozen ? 'var(--rule-soft,#ddd)' : 'var(--blueprint,#3553ff)', opacity: isFrozen ? '0.9' : '0.85' }));
      }
      svg.appendChild(svgEl('text', { x: x0, y: y0 - 10, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx('entrada →  ' + frozen + ' congeladas (gris)  ·  ' + trainable + ' entrenables (azul)  → cabeza')]));
      var fracTrain = trainable / TOTAL;
      var trainableParams = FULL * fracTrain;
      var epochs = Math.max(2, Math.round(2 + 22 * fracTrain));
      svg.appendChild(svgEl('text', { x: x0, y: y0 + bh + 22, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx('los gradientes fluyen solo por las capas azules')]));
      num.innerHTML = human(trainableParams) + ' <small>params entrenables</small>';
      meta.textContent = Math.round(fracTrain * 100) + '% de la base entrena  ·  unas ' + epochs + ' épocas para converger en un conjunto pequeño';
      formula.textContent = 'las capas congeladas conservan pesos preentrenados y no aportan gradientes  ·  menos params entrenables → menos datos y cómputo necesarios';
    };
    var grid = el('div', {}, [slider(state, 'frozen', 'capas congeladas', 0, TOTAL, 1)]);
    host.appendChild(shell('APRENDIZAJE POR TRANSFERENCIA', 'arrastra la línea de congelación',
      grid, [svg, num, meta, formula],
      'Una base preentrenada ya conoce características genéricas: bordes, texturas, formas. El aprendizaje por transferencia congela esas capas inferiores y entrena solo las superiores más una cabeza nueva en la tarea objetivo. Menos parámetros entrenables significa menos gradientes que almacenar, muchos menos datos para ajustar y convergencia más rápida; congela más cuando tu conjunto es diminuto, y menos cuando es grande y distinto.'));
    state._render();
  }

  // ── batchnorm-inference: batch stats in training vs running averages ───────
  function batchnormInference(host) {
    var POP_MEAN = 0.0, POP_STD = 1.0;
    var state = { batch: 8, seed: 3 };
    var svg = svgEl('svg', { viewBox: '0 0 520 200' });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function rng(s) { var x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); }
    function gauss(s) { var u = Math.max(1e-6, rng(s)), v = rng(s + 7.13); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var W = 520, H = 200, PAD = 30, n = state.batch, i, sum = 0, sumsq = 0, xs = [];
      for (i = 0; i < n; i++) { var g = POP_MEAN + POP_STD * gauss(state.seed * 31 + i * 1.7); xs.push(g); sum += g; sumsq += g * g; }
      var bMean = sum / n, bVar = sumsq / n - bMean * bMean, bStd = Math.sqrt(Math.max(1e-6, bVar));
      function px(v) { return W / 2 + v / 4 * (W - 2 * PAD) / 2; }
      svg.appendChild(svgEl('line', { x1: PAD, y1: 70, x2: W - PAD, y2: 70, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      for (i = 0; i < n; i++) { svg.appendChild(svgEl('circle', { cx: px(xs[i]), cy: 70, r: '4', fill: 'var(--blueprint,#3553ff)', opacity: '0.8' })); }
      svg.appendChild(svgEl('line', { x1: px(bMean), y1: 50, x2: px(bMean), y2: 90, stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' }));
      svg.appendChild(svgEl('text', { x: PAD, y: 44, fill: 'var(--warn,#b8870f)', 'font-size': '11', 'font-family': 'monospace' }, [tx('entrenamiento: este lote  μ=' + esNum(bMean.toFixed(2)) + '  σ=' + esNum(bStd.toFixed(2)))]));
      svg.appendChild(svgEl('line', { x1: PAD, y1: 150, x2: W - PAD, y2: 150, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('line', { x1: px(POP_MEAN), y1: 130, x2: px(POP_MEAN), y2: 170, stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      svg.appendChild(svgEl('text', { x: PAD, y: 124, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx('inferencia: promedio móvil  μ=' + esNum(POP_MEAN.toFixed(2)) + '  σ=' + esNum(POP_STD.toFixed(2)))]));
      var err = Math.abs(bMean - POP_MEAN) + Math.abs(bStd - POP_STD);
      num.innerHTML = esNum(err.toFixed(3)) + ' <small>brecha lote-población</small>';
      meta.textContent = n + ' muestras por lote  ·  ' + (n <= 4 ? 'lote pequeño: estimaciones ruidosas, normalización inestable' : n >= 32 ? 'lote grande: estimaciones estables cercanas a la población' : 'lote moderado: estimaciones utilizables');
      formula.textContent = 'entrenamiento: normaliza con μ,σ de ESTE lote  ·  evaluación: normaliza con promedios móviles acumulados durante el entrenamiento';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'batch', 'tamaño de lote', 1, 64, 1),
      slider(state, 'seed', 'remuestrear lote', 1, 20, 1)
    ]);
    host.appendChild(shell('BATCHNORM: ENTRENAMIENTO vs EVALUACIÓN', 'arrastra el tamaño de lote',
      grid, [svg, num, meta, formula],
      'Durante el entrenamiento, BatchNorm normaliza cada activación por la media y la varianza del mini-lote actual (naranja), y acumula discretamente un promedio móvil. En inferencia cambia a esos promedios móviles congelados (azul) para que una sola entrada se procese de forma determinista. Los lotes pequeños vuelven ruidosas las estadísticas por lote, y por eso los lotes diminutos dañan a BatchNorm y motivan Group Norm o Layer Norm.'));
    state._render();
  }

  // ── ctc-collapse: per-frame chars collapse to a transcript ─────────────────
  function ctcCollapse(host) {
    var FRAMES = ['_', 'h', 'h', 'e', '_', 'l', 'l', '_', 'l', 'l', 'o', 'o', '_'];
    var state = { stage: 2 };
    var svg = svgEl('svg', { viewBox: '0 0 520 170' });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    function collapseRepeats(seq) {
      var out = [], prev = null, i;
      for (i = 0; i < seq.length; i++) { if (seq[i] !== prev) { out.push(seq[i]); } prev = seq[i]; }
      return out;
    }
    function removeBlanks(seq) { return seq.filter(function (c) { return c !== '_'; }); }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var shown;
      if (state.stage === 0) { shown = FRAMES.slice(); }
      else if (state.stage === 1) { shown = collapseRepeats(FRAMES); }
      else { shown = removeBlanks(collapseRepeats(FRAMES)); }
      var x0 = 20, y0 = 50, cw = 36, i;
      var stageLabel = state.stage === 0 ? 'argmax crudo por frame (' + FRAMES.length + ' frames)'
        : state.stage === 1 ? 'fusiona repeticiones adyacentes' : 'elimina el token en blanco "_"';
      svg.appendChild(svgEl('text', { x: x0, y: 30, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx(stageLabel)]));
      for (i = 0; i < shown.length; i++) {
        var blank = shown[i] === '_';
        svg.appendChild(svgEl('rect', { x: x0 + i * cw, y: y0, width: cw - 4, height: 36, fill: blank ? 'var(--rule-soft,#ddd)' : 'var(--blueprint,#3553ff)', opacity: blank ? '0.7' : '0.85' }));
        svg.appendChild(svgEl('text', { x: x0 + i * cw + (cw - 4) / 2, y: y0 + 24, fill: 'var(--bg,#fafaf5)', 'font-size': '16', 'font-family': 'monospace', 'text-anchor': 'middle' }, [tx(blank ? '∅' : shown[i])]));
      }
      var transcript = removeBlanks(collapseRepeats(FRAMES)).join('');
      svg.appendChild(svgEl('text', { x: x0, y: y0 + 70, fill: 'var(--warn,#b8870f)', 'font-size': '13', 'font-family': 'monospace' }, [tx('transcripción final: "' + transcript + '"')]));
      num.innerHTML = shown.length + ' <small>símbolos en esta etapa</small>';
      meta.textContent = state.stage === 0 ? 'el modelo acústico emite un símbolo por frame de audio, con repeticiones y blancos'
        : state.stage === 1 ? 'las repeticiones del mismo símbolo se vuelven una' : 'se eliminan los blancos y queda el texto';
      formula.textContent = 'decodificación CTC: colapsa repeticiones primero, LUEGO elimina blancos  ·  el blanco permite al modelo separar letras dobles reales';
    };
    var grid = el('div', {}, [slider(state, 'stage', 'etapa de decodificación (0 crudo → 1 fusión → 2 final)', 0, 2, 1)]);
    host.appendChild(shell('COLAPSO CTC', 'avanza en la decodificación',
      grid, [svg, num, meta, formula],
      'CTC permite a un modelo acústico emitir una etiqueta por frame sin conocer la alineación. La decodificación ejecuta dos pasos en orden: primero colapsa toda secuencia de símbolos idénticos en una, luego elimina el token en blanco. El blanco es esencial: se sitúa entre dos frames reales de "l" para que "hello" conserve ambas letras en vez de fusionarlas en una.'));
    state._render();
  }

  // ── mfcc-pipeline: spectrogram → mel → log → DCT → keep N coeffs ────────────
  function mfccPipeline(host) {
    var state = { keep: 13 };
    var MELS = 40;
    var svg = svgEl('svg', { viewBox: '0 0 520 170' });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var stages = ['espectrograma', 'filtro mel', 'log', 'DCT', 'MFCC'];
      var x0 = 16, y0 = 30, sw = 88, gap = 12, i;
      for (i = 0; i < stages.length; i++) {
        var sx = x0 + i * (sw + gap);
        svg.appendChild(svgEl('rect', { x: sx, y: y0, width: sw, height: 40, fill: i === stages.length - 1 ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', opacity: i === stages.length - 1 ? '0.85' : '1', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
        svg.appendChild(svgEl('text', { x: sx + sw / 2, y: y0 + 24, fill: i === stages.length - 1 ? 'var(--bg,#fafaf5)' : 'var(--ink-soft,#555)', 'font-size': '10', 'font-family': 'monospace', 'text-anchor': 'middle' }, [tx(stages[i])]));
        if (i < stages.length - 1) {
          svg.appendChild(svgEl('text', { x: sx + sw + gap / 2, y: y0 + 26, fill: 'var(--ink-mute,#777)', 'font-size': '12', 'font-family': 'monospace', 'text-anchor': 'middle' }, [tx('→')]));
        }
      }
      var bx = 16, by = 110, bw = 488 / MELS;
      for (i = 0; i < MELS; i++) {
        var kept = i < state.keep;
        var energy = Math.exp(-i * 0.12);
        svg.appendChild(svgEl('rect', { x: bx + i * bw, y: by, width: bw - 0.8, height: 36, fill: kept ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ddd)', opacity: kept ? (0.3 + 0.7 * energy).toFixed(3) : '0.5' }));
      }
      svg.appendChild(svgEl('text', { x: bx, y: by - 6, fill: 'var(--ink-mute,#777)', 'font-size': '10', 'font-family': 'monospace' }, [tx('coeficientes cepstrales: azules se conservan, grises se descartan (' + MELS + ' en total)')]));
      num.innerHTML = state.keep + ' <small>coeficientes MFCC conservados</small>';
      meta.textContent = 'se conservan los primeros ' + state.keep + ' de ' + MELS + ' coeficientes  ·  ' + (state.keep <= 8 ? 'grueso: solo la envolvente espectral suave' : state.keep >= 26 ? 'fino: incluye detalle tipo tono y ruido' : 'típico para voz (12-13)');
      formula.textContent = 'potencia STFT → filtro mel → log → DCT → conserva coeficientes bajos  ·  la DCT compacta la envolvente en los primeros';
    };
    var grid = el('div', {}, [slider(state, 'keep', 'coeficientes cepstrales conservados', 4, 40, 1)]);
    host.appendChild(shell('PIPELINE MFCC', 'arrastra el conteo de coeficientes',
      grid, [svg, num, meta, formula],
      'Los MFCC siguen un pipeline fijo: toma el espectrograma, lo proyecta sobre filtros espaciados en mel, toma el log para imitar la percepción de sonoridad y luego aplica una DCT. La DCT compacta la envolvente espectral suave en los primeros coeficientes, de modo que conservar solo los 12-13 más bajos captura la forma del tracto vocal que distingue fonemas, descartando tono y ruido en los coeficientes altos.'));
    state._render();
  }

  // ── autoencoder-bottleneck: reconstruction quality vs latent dim ───────────
  function autoencoderBottleneck(host) {
    var DIN = 16;
    var SIGNAL = [];
    (function () { var i; for (i = 0; i < DIN; i++) { SIGNAL.push(0.5 + 0.45 * Math.sin(i * 0.9) + 0.18 * Math.sin(i * 2.7)); } })();
    var state = { latent: 4 };
    var svg = svgEl('svg', { viewBox: '0 0 520 180' });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    function reconstruct(z) {
      var coeffs = [], k2;
      for (k2 = 0; k2 < z; k2++) {
        var c = 0, i2;
        for (i2 = 0; i2 < DIN; i2++) { c += (SIGNAL[i2] - 0.5) * Math.cos(Math.PI * (k2 + 0.5) * i2 / DIN); }
        coeffs.push(c * 2 / DIN);
      }
      var rec = [], i3, kk;
      for (i3 = 0; i3 < DIN; i3++) {
        var s = 0.5;
        for (kk = 0; kk < z; kk++) { s += coeffs[kk] * Math.cos(Math.PI * (kk + 0.5) * i3 / DIN); }
        rec.push(s);
      }
      return rec;
    }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var rec = reconstruct(state.latent);
      var x0 = 30, y0 = 16, gw = 460, gh = 110, i;
      function px(i) { return x0 + i / (DIN - 1) * gw; }
      function py(v) { return y0 + gh - clamp(v, -0.2, 1.2) / 1.4 * gh; }
      var od = '', rd = '';
      for (i = 0; i < DIN; i++) { od += (i ? 'L' : 'M') + px(i).toFixed(1) + ' ' + py(SIGNAL[i]).toFixed(1) + ' '; rd += (i ? 'L' : 'M') + px(i).toFixed(1) + ' ' + py(rec[i]).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: od, fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '2' }));
      svg.appendChild(svgEl('path', { d: rd, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2', 'stroke-dasharray': '5 3' }));
      svg.appendChild(svgEl('text', { x: x0, y: y0 + gh + 20, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx('gris = entrada (' + DIN + ' dims)')]));
      svg.appendChild(svgEl('text', { x: x0, y: y0 + gh + 36, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx('azul discontinua = reconstrucción desde un cuello de ' + state.latent + ' dims')]));
      var mse = 0;
      for (i = 0; i < DIN; i++) { mse += (rec[i] - SIGNAL[i]) * (rec[i] - SIGNAL[i]); }
      mse /= DIN;
      var ratio = DIN / state.latent;
      num.innerHTML = esNum(mse.toFixed(4)) + ' <small>MSE de reconstrucción</small>';
      meta.textContent = esNum(ratio.toFixed(1)) + 'x de compresión (' + DIN + ' → ' + state.latent + ')  ·  ' + (state.latent <= 2 ? 'cuello demasiado pequeño: se pierde detalle' : state.latent >= DIN - 1 ? 'cuello ancho: casi perfecto pero sin compresión' : 'comprime conservando la estructura principal');
      formula.textContent = 'x → encoder → z (' + state.latent + ' dims) → decoder → x̂  ·  el cuello obliga a la red a conservar solo lo que importa';
    };
    var grid = el('div', {}, [slider(state, 'latent', 'dimensión del cuello', 1, DIN, 1)]);
    host.appendChild(shell('CUELLO DE AUTOENCODER', 'arrastra la dim latente',
      grid, [svg, num, meta, formula],
      'Un autoencoder comprime su entrada por un cuello estrecho y la reconstruye al otro lado. Un cuello ancho copia todo pero no aprende nada; uno diminuto obliga a la red a descartar detalle y conservar solo la estructura dominante, así que el error de reconstrucción sube al aumentar la compresión. El punto óptimo conserva la señal y desecha el ruido: ese código aprendido es la representación útil.'));
    state._render();
  }

  // ── normalizing-flow: invertible map, base → target, log-det Jacobian ──────
  function normalizingFlow(host) {
    var state = { a: 1.4 };
    var W = 520, H = 210, PAD = 34;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function base(z) { return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI); }
    function fwd(z, a) { return z + a * Math.tanh(z); }
    function dfwd(z, a) { var th = Math.tanh(z); return 1 + a * (1 - th * th); }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var a = state.a, i;
      var xs = [], baseY = [], tgtY = [];
      for (i = 0; i <= 160; i++) { var z = -3.4 + 6.8 * i / 160; xs.push(z); }
      function px(x) { return PAD + (x + 3.6) / 7.2 * (W - 2 * PAD); }
      var maxP = 0;
      var pts = [];
      for (i = 0; i < xs.length; i++) {
        var z = xs[i], x = fwd(z, a);
        var pz = base(z), jac = Math.abs(dfwd(z, a));
        var pxden = pz / jac;
        pts.push({ z: z, x: x, pz: pz, px: pxden });
        if (pz > maxP) maxP = pz; if (pxden > maxP) maxP = pxden;
      }
      function py(p) { return H - PAD - p / maxP * (H - 2 * PAD); }
      var bd = '', td = '';
      for (i = 0; i < pts.length; i++) { bd += (i ? 'L' : 'M') + px(pts[i].z).toFixed(1) + ' ' + py(pts[i].pz).toFixed(1) + ' '; td += (i ? 'L' : 'M') + px(pts[i].x).toFixed(1) + ' ' + py(pts[i].px).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: bd, fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '2' }));
      svg.appendChild(svgEl('path', { d: td, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2.2' }));
      svg.appendChild(svgEl('text', { x: PAD, y: PAD - 6, fill: 'var(--ink-mute,#777)', 'font-size': '11', 'font-family': 'monospace' }, [tx('gris = gaussiana base p(z)   ·   azul = densidad empujada hacia adelante p(x)')]));
      var logdetAt0 = Math.log(Math.abs(dfwd(0, a)));
      num.innerHTML = esNum(logdetAt0.toFixed(3)) + ' <small>log|det J| en z=0</small>';
      meta.textContent = 'fuerza del flujo a = ' + esNum(a.toFixed(2)) + '  ·  ' + (a < 0.3 ? 'casi identidad: el objetivo queda cerca de la base' : a > 1.8 ? 'deformación fuerte: la densidad se acumula donde el mapa comprime' : 'deformación moderada hacia una forma multimodal');
      formula.textContent = 'x = z + a·tanh(z)  invertible  ·  p(x) = p(z) / |dx/dz|  ·  log p(x) = log p(z) − log|det J|';
    };
    var grid = el('div', {}, [slider(state, 'a', 'fuerza del flujo a', 0, 2.5, 0.05)]);
    host.appendChild(shell('FLUJO DE NORMALIZACIÓN', 'arrastra el parámetro del flujo',
      grid, [svg, num, meta, formula],
      'Un flujo de normalización mapea una densidad base simple (gaussiana gris) mediante una función invertible hacia un objetivo complejo (azul). Como el mapa es invertible, la fórmula de cambio de variables da la densidad exacta: divide por el determinante jacobiano absoluto, o en logs, resta log|det J|. Donde el mapa estira el espacio la densidad se adelgaza; donde comprime, la densidad se acumula; y como todo es exacto, el flujo puede entrenarse por máxima verosimilitud.'));
    state._render();
  }

  // ── score-matching: score vector field and Langevin sampling steps ─────────
  function scoreMatching(host) {
    var state = { steps: 18, step: 0.06 };
    var W = 520, H = 240, PAD = 24;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var MODES = [{ x: -1.1, y: 0.4 }, { x: 1.2, y: -0.5 }];
    function dens(x, y) { var s = 0, m; for (m = 0; m < MODES.length; m++) { var dx = x - MODES[m].x, dy = y - MODES[m].y; s += Math.exp(-2 * (dx * dx + dy * dy)); } return s + 1e-6; }
    function score(x, y) {
      var sx = 0, sy = 0, w = 0, m;
      for (m = 0; m < MODES.length; m++) { var dx = x - MODES[m].x, dy = y - MODES[m].y; var g = Math.exp(-2 * (dx * dx + dy * dy)); w += g; sx += g * (-4 * dx); sy += g * (-4 * dy); }
      return { x: sx / w, y: sy / w };
    }
    function gx(x) { return PAD + (x + 2.4) / 4.8 * (W - 2 * PAD); }
    function gy(y) { return H - PAD - (y + 2.0) / 4.0 * (H - 2 * PAD); }

    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var ix, iy;
      for (ix = -2; ix <= 2; ix += 0.5) for (iy = -1.6; iy <= 1.6; iy += 0.5) {
        var s = score(ix, iy);
        var mag = Math.sqrt(s.x * s.x + s.y * s.y) + 1e-6;
        var ux = s.x / mag, uy = s.y / mag, L = 11;
        var x1 = gx(ix), y1 = gy(iy), x2 = gx(ix) + ux * L, y2 = gy(iy) - uy * L;
        svg.appendChild(svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: 'var(--ink-mute,#999)', 'stroke-width': '1', opacity: '0.7' }));
        svg.appendChild(svgEl('circle', { cx: x2, cy: y2, r: '1.6', fill: 'var(--ink-mute,#999)' }));
      }
      var m;
      for (m = 0; m < MODES.length; m++) { svg.appendChild(svgEl('circle', { cx: gx(MODES[m].x), cy: gy(MODES[m].y), r: '6', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '2' })); }
      var px = -2.0, py = 1.4, path = '', i;
      for (i = 0; i <= state.steps; i++) {
        path += (i ? 'L' : 'M') + gx(px).toFixed(1) + ' ' + gy(py).toFixed(1) + ' ';
        var sc = score(px, py);
        px = px + state.step * sc.x;
        py = py + state.step * sc.y;
      }
      svg.appendChild(svgEl('path', { d: path, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6', 'stroke-dasharray': '4 3' }));
      svg.appendChild(svgEl('circle', { cx: gx(px), cy: gy(py), r: '5', fill: 'var(--warn,#b8870f)' }));
      var finalDens = dens(px, py);
      num.innerHTML = esNum(finalDens.toFixed(3)) + ' <small>densidad en la muestra</small>';
      meta.textContent = state.steps + ' pasos de Langevin  ·  la muestra sube por las flechas grises hacia un modo de alta densidad';
      formula.textContent = 'score s(x) = ∇ₓ log p(x)  ·  Langevin: x ← x + ε·s(x) (+ ruido)  ·  las flechas apuntan hacia donde los datos son densos';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'steps', 'pasos de Langevin', 0, 40, 1),
      slider(state, 'step', 'tamaño de paso ε', 0.01, 0.2, 0.01)
    ]);
    host.appendChild(shell('SCORE MATCHING', 'arrastra los pasos',
      grid, [svg, num, meta, formula],
      'Un modelo basado en score aprende el score (el gradiente del log-densidad), mostrado aquí como el campo vectorial gris que apunta hacia donde los datos son densos. La generación no necesita una densidad explícita: empieza desde ruido y da pasos repetidos a lo largo del score (dinámica de Langevin, con algo de ruido añadido en cada paso). La muestra naranja sigue las flechas fuera de las regiones vacías y se asienta en un modo de alta densidad, que es exactamente como los modelos de difusión dibujan muestras.'));
    state._render();
  }

  LF.register({
    'data-augmentation': dataAugmentation,
    'transfer-learning': transferLearning,
    'batchnorm-inference': batchnormInference,
    'ctc-collapse': ctcCollapse,
    'mfcc-pipeline': mfccPipeline,
    'autoencoder-bottleneck': autoencoderBottleneck,
    'normalizing-flow': normalizingFlow,
    'score-matching': scoreMatching
  });
})();
