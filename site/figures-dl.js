/* figures-dl.js — interactive lesson figures for Phase 3 (deep learning core).
   Loaded after lesson-figures.js; registers nine widgets via LF.register.
   No deps, ES5 only, theme through CSS vars. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider, select = LF.select, clamp = LF.clamp;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  // ── perceptron-boundary: drag the weights, move the decision line ──────────
  function perceptronBoundary(host) {
    // Two linearly separable clusters (deterministic, data space x,y in [-3,3]).
    var pos = [[1.4, 1.2], [2.0, 0.6], [1.0, 2.1], [2.4, 1.7], [0.7, 1.0], [1.8, 2.4]];
    var neg = [[-1.3, -1.0], [-2.0, -0.5], [-0.8, -1.8], [-2.3, -1.6], [-0.6, -0.7], [-1.7, -2.2]];
    var state = { w1: 1, w2: 1, b: 0 };
    var W = 520, H = 230, PAD = 28, RNG = 3;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(x) { return PAD + (x + RNG) / (2 * RNG) * (W - 2 * PAD); }
    function py(y) { return H - PAD - (y + RNG) / (2 * RNG) * (H - 2 * PAD); }
    function score(p) { return state.w1 * p[0] + state.w2 * p[1] + state.b; }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      // axes
      svg.appendChild(svgEl('line', { x1: px(-RNG), y1: py(0), x2: px(RNG), y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('line', { x1: px(0), y1: py(-RNG), x2: px(0), y2: py(RNG), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      // decision line w1 x + w2 y + b = 0 → y = -(w1 x + b)/w2 (or vertical)
      if (Math.abs(state.w2) > 1e-6) {
        var xa = -RNG, xb = RNG;
        var ya = -(state.w1 * xa + state.b) / state.w2;
        var yb = -(state.w1 * xb + state.b) / state.w2;
        svg.appendChild(svgEl('line', { x1: px(xa), y1: py(ya), x2: px(xb), y2: py(yb), stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' }));
      } else if (Math.abs(state.w1) > 1e-6) {
        var xv = -state.b / state.w1;
        svg.appendChild(svgEl('line', { x1: px(xv), y1: py(-RNG), x2: px(xv), y2: py(RNG), stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' }));
      }
      var miss = 0;
      pos.forEach(function (p) {
        var ok = score(p) > 0;
        if (!ok) miss++;
        svg.appendChild(svgEl('circle', { cx: px(p[0]), cy: py(p[1]), r: '5', fill: ok ? 'var(--blueprint,#3553ff)' : 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      });
      neg.forEach(function (p) {
        var ok = score(p) < 0;
        if (!ok) miss++;
        svg.appendChild(svgEl('rect', { x: px(p[0]) - 4, y: py(p[1]) - 4, width: '8', height: '8', fill: ok ? 'var(--ink-mute,#999)' : 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '2' }));
      });
      var total = pos.length + neg.length;
      status.innerHTML = miss + ' <small>de ' + total + ' mal clasificados</small>';
      meta.textContent = miss === 0 ? 'todos los puntos correctos: esta línea separa las dos clases' : 'relleno = correcto, hueco = lado equivocado de la línea';
      formula.textContent = 'predice + cuando  ' + state.w1.toFixed(1) + '·x + ' + state.w2.toFixed(1) + '·y + (' + state.b.toFixed(1) + ') > 0';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'w1', 'peso w1', -3, 3, 0.1),
      slider(state, 'w2', 'peso w2', -3, 3, 0.1),
      slider(state, 'b', 'sesgo b', -3, 3, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['FRONTERA DEL PERCEPTRÓN']), el('span', {}, ['arrastra los pesos'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un perceptrón predice por el signo de w·x + b, así que su superficie de decisión es una recta. Arrastra los pesos y el sesgo para rotar y desplazar esa recta hasta que cada círculo azul quede del lado positivo y cada cuadrado gris del negativo.'])
    ]));
    state._render();
  }

  // ── mlp-forward: drag the inputs, watch a 2-3-1 net fire ───────────────────
  function mlpForward(host) {
    // Fixed weights: W1 is 3x2, b1 length 3; w2 length 3, b2 scalar. tanh hidden + output.
    var W1 = [[1.2, -0.8], [-0.5, 1.4], [0.9, 0.7]], b1 = [0.1, -0.2, 0.0];
    var w2 = [1.1, -1.3, 0.8], b2 = 0.2;
    var state = { x1: 0.6, x2: -0.4 };
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function tanh(z) { var e = Math.exp(2 * z); return (e - 1) / (e + 1); }
    function actFill(a) { // a in [-1,1] → blueprint at +1, bg at -1
      var t = (a + 1) / 2;
      return 'rgba(53,83,255,' + (0.12 + 0.78 * t).toFixed(3) + ')';
    }
    var inX = 90, hidX = 260, outX = 430;
    var inY = [80, 150], hidY = [55, 115, 175], outY = 115;
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var x = [state.x1, state.x2];
      var h = [0, 0, 0], j, i;
      for (j = 0; j < 3; j++) { var z = b1[j]; for (i = 0; i < 2; i++) z += W1[j][i] * x[i]; h[j] = tanh(z); }
      var zo = b2; for (j = 0; j < 3; j++) zo += w2[j] * h[j];
      var out = tanh(zo);
      // edges input→hidden
      for (j = 0; j < 3; j++) for (i = 0; i < 2; i++) {
        var wgt = W1[j][i];
        svg.appendChild(svgEl('line', { x1: inX, y1: inY[i], x2: hidX, y2: hidY[j], stroke: wgt >= 0 ? 'var(--blueprint,#3553ff)' : 'var(--warn,#b8870f)', 'stroke-width': (0.4 + Math.abs(wgt)).toFixed(2), opacity: '0.45' }));
      }
      // edges hidden→output
      for (j = 0; j < 3; j++) {
        svg.appendChild(svgEl('line', { x1: hidX, y1: hidY[j], x2: outX, y2: outY, stroke: w2[j] >= 0 ? 'var(--blueprint,#3553ff)' : 'var(--warn,#b8870f)', 'stroke-width': (0.4 + Math.abs(w2[j])).toFixed(2), opacity: '0.45' }));
      }
      // nodes: input (raw, scaled to [-1,1] for fill cue), hidden, output
      [0, 1].forEach(function (i2) {
        svg.appendChild(svgEl('circle', { cx: inX, cy: inY[i2], r: '15', fill: actFill(clamp(x[i2], -1, 1)), stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }));
      });
      h.forEach(function (hv, j2) {
        svg.appendChild(svgEl('circle', { cx: hidX, cy: hidY[j2], r: '15', fill: actFill(hv), stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }));
      });
      svg.appendChild(svgEl('circle', { cx: outX, cy: outY, r: '18', fill: actFill(out), stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      num.innerHTML = esNum(out.toFixed(3)) + ' <small>salida</small>';
      meta.textContent = 'oculta = [' + h.map(function (v) { return esNum(v.toFixed(2)); }).join(', ') + ']  ·  nodo más oscuro = activación más fuerte';
      formula.textContent = 'h = tanh(W₁x + b₁),  y = tanh(w₂·h + b₂)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'x1', 'entrada x1', -2, 2, 0.05),
      slider(state, 'x2', 'entrada x2', -2, 2, 0.05)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PROPAGACIÓN DIRECTA MLP']), el('span', {}, ['arrastra las dos entradas'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Dos entradas alimentan tres unidades ocultas mediante pesos fijos, cada una comprimida por tanh, que luego se combinan en una sola salida. Las aristas azules son pesos positivos y las doradas, negativos; el sombreado de los nodos muestra cuán fuerte se activa cada unidad con las entradas que fijaste.'])
    ]));
    state._render();
  }

  // ── backprop-vanishing: product of activation derivatives across depth ─────
  function backpropVanishing(host) {
    var state = { act: 'sigmoid', depth: 10 };
    var W = 520, H = 220, PAD = 34;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // representative per-layer derivative magnitude (typical mid-activation regime)
    function dPerLayer() {
      if (state.act === 'sigmoid') return 0.25;   // max sigmoid'(x) = 0.25
      if (state.act === 'tanh') return 0.42;       // typical |tanh'| away from 0
      return 1.0;                                  // relu derivative = 1 for active units
    }
    function px(layer) { return PAD + (state.depth <= 1 ? 0 : (layer / (state.depth)) * (W - 2 * PAD)); }
    function py(logmag) { // logmag in [-9, 0] → bottom..top
      var t = clamp((logmag + 9) / 9, 0, 1);
      return H - PAD - t * (H - 2 * PAD);
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0), x2: W - PAD, y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var per = dPerLayer(), mag = 1, d = '', l;
      var lastLog = 0;
      for (l = 0; l <= state.depth; l++) {
        var lg = l * Math.log(per) / Math.LN10; // log10 of mag after l layers
        lastLog = lg;
        d += (l ? 'L' : 'M') + px(l).toFixed(1) + ' ' + py(lg).toFixed(1) + ' ';
      }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      for (l = 0; l <= state.depth; l += Math.max(1, Math.round(state.depth / 10))) {
        svg.appendChild(svgEl('circle', { cx: px(l), cy: py(l * Math.log(per) / Math.LN10), r: '2.5', fill: 'var(--blueprint,#3553ff)' }));
      }
      mag = Math.pow(per, state.depth);
      status.innerHTML = mag < 1e-4 ? '≈ ' + mag.toExponential(1) + ' <small>gradiente</small>' : esNum(mag.toFixed(4)) + ' <small>gradiente</small>';
      var verdict = state.act === 'relu' ? 'estable: la derivada se mantiene en 1, el gradiente sobrevive a la profundidad'
        : (mag < 1e-3 ? 'desvanecido: el gradiente es demasiado pequeño para entrenar las capas iniciales' : 'se encoge con la profundidad');
      meta.textContent = 'factor por capa ' + esNum(per.toFixed(2)) + '  ·  tras ' + state.depth + ' capas  ·  ' + verdict;
      formula.textContent = '∂L/∂early ∝ Π σ′(zₗ) ≈ (' + per.toFixed(2) + ')^depth   (log scale)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'act', 'activación', [['sigmoid', 'sigmoid'], ['tanh', 'tanh'], ['relu', 'relu']]),
      slider(state, 'depth', 'profundidad (capas)', 2, 20, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['GRADIENTES QUE SE DESVANECEN']), el('span', {}, ['elige activación, arrastra la profundidad'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La retropropagación multiplica una derivada de activación por capa. La sigmoide limita esa derivada a 0,25 y la tanh se queda por debajo de uno, así que el producto colapsa hacia cero en redes profundas (nota el eje logarítmico). ReLU mantiene una derivada de uno en unidades activas, y por eso hizo práctico el entrenamiento profundo.'])
    ]));
    state._render();
  }

  // ── optimizer-trajectory: SGD vs Momentum vs Adam on an ill-conditioned bowl
  function optimizerTrajectory(host) {
    var state = { opt: 'momentum', lr: 0.08 };
    var W = 520, H = 230, PAD = 26, STEPS = 30;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // f(x,y) = 0.5*(a x^2 + b y^2), ravine: a small, b large → ill-conditioned
    var A = 1.0, B = 20.0, X0 = -2.6, Y0 = 0.9;
    var RX = 3, RY = 1.2;
    function px(x) { return PAD + (x + RX) / (2 * RX) * (W - 2 * PAD); }
    function py(y) { return H / 2 - (y / RY) * (H / 2 - PAD); }
    function run() {
      var x = X0, y = Y0, pts = [[x, y]];
      var beta = 0.9, vx = 0, vy = 0;          // momentum / adam first moment
      var b2 = 0.999, sx = 0, sy = 0, t = 0;   // adam second moment
      var eps = 1e-8;
      for (var s = 0; s < STEPS; s++) {
        var gx = A * x, gy = B * y;
        if (state.opt === 'sgd') {
          x -= state.lr * gx; y -= state.lr * gy;
        } else if (state.opt === 'momentum') {
          vx = beta * vx + gx; vy = beta * vy + gy;
          x -= state.lr * vx; y -= state.lr * vy;
        } else { // adam
          t++;
          vx = beta * vx + (1 - beta) * gx; vy = beta * vy + (1 - beta) * gy;
          sx = b2 * sx + (1 - b2) * gx * gx; sy = b2 * sy + (1 - b2) * gy * gy;
          var mhx = vx / (1 - Math.pow(beta, t)), mhy = vy / (1 - Math.pow(beta, t));
          var shx = sx / (1 - Math.pow(b2, t)), shy = sy / (1 - Math.pow(b2, t));
          x -= state.lr * 8 * mhx / (Math.sqrt(shx) + eps);
          y -= state.lr * 8 * mhy / (Math.sqrt(shy) + eps);
        }
        if (!isFinite(x) || !isFinite(y) || Math.abs(x) > RX || Math.abs(y) > RY) { pts.push([clamp(x, -RX, RX), clamp(y, -RY, RY)]); break; }
        pts.push([x, y]);
      }
      return pts;
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      // ravine contours (ellipses)
      [0.3, 0.7, 1.2].forEach(function (lvl) {
        svg.appendChild(svgEl('ellipse', { cx: px(0), cy: py(0), rx: (px(Math.sqrt(2 * lvl / A)) - px(0)).toFixed(1), ry: (py(0) - py(Math.sqrt(2 * lvl / B))).toFixed(1), fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
      });
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0), x2: W - PAD, y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var pts = run(), d = '';
      pts.forEach(function (p, i) { d += (i ? 'L' : 'M') + px(p[0]).toFixed(1) + ' ' + py(p[1]).toFixed(1) + ' '; });
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6' }));
      pts.forEach(function (p, i) { if (i % 2 === 0 || i === pts.length - 1) svg.appendChild(svgEl('circle', { cx: px(p[0]), cy: py(p[1]), r: i === pts.length - 1 ? '5' : '2.4', fill: 'var(--blueprint,#3553ff)' })); });
      svg.appendChild(svgEl('circle', { cx: px(0), cy: py(0), r: '3', fill: 'var(--warn,#b8870f)' }));
      var last = pts[pts.length - 1];
      var dist = Math.sqrt(last[0] * last[0] + last[1] * last[1]);
      status.innerHTML = '‖θ − θ*‖ = ' + esNum(dist.toFixed(3));
      meta.textContent = 'el punto dorado es el mínimo  ·  ' + (state.opt === 'sgd' ? 'el SGD sin momentum zigzaguea por la pared escarpada del barranco' : state.opt === 'momentum' ? 'momentum promedia el zigzag y baja rodando por el valle' : 'Adam reescala cada eje, así que las direcciones escarpada y llana avanzan juntas');
      formula.textContent = 'f(x,y) = ½(x² + 20y²)   número de condición 20  ·  ' + STEPS + ' pasos';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'opt', 'optimizador', [['SGD', 'sgd'], ['Momentum', 'momentum'], ['Adam', 'adam']]),
      slider(state, 'lr', 'tasa de aprendizaje', 0.01, 0.18, 0.005)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['TRAYECTORIA DEL OPTIMIZADOR']), el('span', {}, ['elige optimizador, arrastra la tasa'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La pérdida es un barranco estrecho: suave a lo largo de x, veinte veces más escarpada a lo largo de y. El SGD plano rebota contra las paredes escarpadas y arrastra los pasos por el valle. El momentum suaviza el rebote; Adam normaliza cada dirección para que ambos ejes convergencias a un ritmo similar.'])
    ]));
    state._render();
  }

  // ── weight-init-variance: activation std across depth for three schemes ────
  function weightInitVariance(host) {
    var state = { scheme: 'xavier', fanin: 256 };
    var L = 10;
    var W = 520, H = 220, PAD = 34;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // Variance recursion for a linear/tanh stack: var_out = n * w_var * var_in.
    // gain g = n * w_var. naive: w_var = 1 (g = n, explodes). xavier: w_var=1/n (g≈1).
    // he: w_var=2/n with relu halving → effective g≈1.
    function gain() {
      var n = state.fanin;
      if (state.scheme === 'naive') return n * 1.0 / 50;        // scaled so it visibly grows
      if (state.scheme === 'xavier') return n * (1.0 / n);      // = 1
      return 0.5 * n * (2.0 / n);                               // he with relu halving = 1
    }
    function px(l) { return PAD + l / L * (W - 2 * PAD); }
    function py(logstd) { // log10(std) in [-4,4]
      var t = clamp((logstd + 4) / 8, 0, 1);
      return H - PAD - t * (H - 2 * PAD);
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0), x2: W - PAD, y2: py(0), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var g = gain(), varc = 1, d = '', l, lastStd = 1;
      for (l = 0; l <= L; l++) {
        var std = Math.sqrt(varc);
        lastStd = std;
        d += (l ? 'L' : 'M') + px(l).toFixed(1) + ' ' + py(Math.log(std) / Math.LN10).toFixed(1) + ' ';
        varc *= g;
      }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      for (l = 0; l <= L; l++) { var v = Math.pow(g, l); svg.appendChild(svgEl('circle', { cx: px(l), cy: py(Math.log(Math.sqrt(v)) / Math.LN10), r: '2.6', fill: 'var(--blueprint,#3553ff)' })); }
      status.innerHTML = lastStd < 1e-3 ? '≈ ' + lastStd.toExponential(1) + ' <small>desv. @ L10</small>' : esNum(lastStd.toFixed(lastStd < 10 ? 2 : 0)) + ' <small>desv. @ L10</small>';
      var verdict = state.scheme === 'naive' ? 'explosiva: las activaciones crecen capa a capa'
        : 'estable: la varianza se mantiene cerca de uno en las diez capas';
      meta.textContent = 'ganancia por capa ' + esNum(g.toFixed(2)) + '  ·  ' + verdict;
      formula.textContent = state.scheme === 'naive' ? 'Var = 1 (demasiado grande)  →  la ganancia n·Var crece con el ancho'
        : state.scheme === 'xavier' ? 'Var(w) = 1/n  →  ganancia ≈ 1' : 'Var(w) = 2/n  →  ganancia ≈ 1 tras ReLU';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'scheme', 'esquema de inicialización', [['ingenuo (grande)', 'naive'], ['Xavier / Glorot', 'xavier'], ['He / Kaiming', 'he']]),
      slider(state, 'fanin', 'fan-in n', 64, 1024, 64)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['VARIANZA DE INICIALIZACIÓN DE PESOS']), el('span', {}, ['elige un esquema'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Cada capa multiplica la varianza de la activación por una ganancia de n·Var(w). Los pesos ingenuos grandes hacen que esa ganancia crezca con el ancho, así que las activaciones explotan (eje logarítmico). Xavier fija Var(w)=1/n y He fija 2/n para ReLU; ambos mantienen la ganancia cerca de uno, de modo que la magnitud de la señal se mantiene plana a lo largo de la profundidad.'])
    ]));
    state._render();
  }

  // ── dropout-mask: drag p, drop a deterministic fraction of units ───────────
  function dropoutMask(host) {
    var state = { p: 0.3 };
    var N = 24;
    var W = 520, H = 200, COLS = 8, PAD = 24;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var rows = Math.ceil(N / COLS);
      var cw = (W - 2 * PAD) / COLS, ch = (H - 2 * PAD) / rows;
      var r = Math.min(cw, ch) / 2 - 5;
      var dropped = 0, i;
      var nDrop = Math.round(state.p * N);
      var dropSet = {};
      for (i = 0; i < nDrop; i++) { dropSet[Math.floor((i + 0.5) * N / Math.max(1, nDrop))] = true; }
      for (i = 0; i < N; i++) {
        var col = i % COLS, row = Math.floor(i / COLS);
        var cx = PAD + col * cw + cw / 2, cy = PAD + row * ch + ch / 2;
        var off = !!dropSet[i];
        if (off) dropped++;
        svg.appendChild(svgEl('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: r.toFixed(1), fill: off ? 'var(--rule-soft,#ddd)' : 'var(--blueprint,#3553ff)', stroke: off ? 'var(--rule-soft,#ccc)' : 'var(--blueprint,#3553ff)', 'stroke-width': '1', opacity: off ? '0.45' : '1' }));
      }
      var scale = 1 / (1 - Math.min(0.95, state.p));
      status.innerHTML = dropped + ' <small>de ' + N + ' desactivadas</small>';
      meta.textContent = 'las unidades conservadas se escalan por 1/(1−p) = ' + esNum(scale.toFixed(2)) + ' para que la suma esperada no cambie';
      formula.textContent = 'desactiva cada unidad con probabilidad p = ' + esNum(state.p.toFixed(2)) + ',  luego divide las supervivientes entre (1 − p)';
    };
    var grid = el('div', {}, [slider(state, 'p', 'tasa de dropout p', 0, 0.9, 0.05)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['MÁSCARA DE DROPOUT']), el('span', {}, ['arrastra la tasa'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Dropout desactiva una fracción p de unidades en cada paso para que la red no pueda apoyarse en ninguna en particular. Como solo las supervivientes pasan señal, se escalan por 1/(1−p) para mantener la activación esperada igual, y en prueba la capa completa corre sin escala.'])
    ]));
    state._render();
  }

  // ── batchnorm-effect: shift the input, watch BN re-center it ───────────────
  function batchnormEffect(host) {
    var state = { shift: 1.4, scaleIn: 1.8 };
    var W = 520, H = 220, PAD = 30;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var RNG = 6;
    function px(x) { return PAD + (x + RNG) / (2 * RNG) * (W - 2 * PAD); }
    function py(v, peak) { return H - PAD - (v / peak) * (H - 2 * PAD); }
    function gauss(x, mu, sd) { return Math.exp(-0.5 * Math.pow((x - mu) / sd, 2)); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: px(0), y1: PAD, x2: px(0), y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var muIn = state.shift, sdIn = Math.max(0.2, state.scaleIn);
      var i, d1 = '', d2 = '';
      // pre-activation distribution (shifted and scaled)
      for (i = 0; i <= 140; i++) { var x = -RNG + 2 * RNG * i / 140; d1 += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(gauss(x, muIn, sdIn), 1).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d1, fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '2' }));
      // after BN: zero mean, unit variance
      for (i = 0; i <= 140; i++) { var x2 = -RNG + 2 * RNG * i / 140; d2 += (i ? 'L' : 'M') + px(x2).toFixed(1) + ' ' + py(gauss(x2, 0, 1), 1).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d2, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      status.innerHTML = 'μ ' + esNum(muIn.toFixed(2)) + ' → 0 <small>· σ ' + esNum(sdIn.toFixed(2)) + ' → 1</small>';
      meta.textContent = 'gris es la preactivación cruda, azul es tras la normalización por lotes  ·  recentrada y reescalada en cada lote';
      formula.textContent = 'x̂ = (x − μ_B) / √(σ²_B + ε),  luego  y = γ·x̂ + β';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'shift', 'desplazamiento de la media de entrada', -3, 3, 0.1),
      slider(state, 'scaleIn', 'dispersión de entrada σ', 0.3, 3, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['NORMALIZACIÓN POR LOTES']), el('span', {}, ['arrastra el desplazamiento de entrada'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Sea cual sea la media y la dispersión que envía la capa inferior (gris), la normalización por lotes resta la media del lote y divide por su desviación estándar, clavando la distribución en media cero y varianza unitaria (azul). Las γ y β aprendibles permiten a la red reestirarla si otra escala resulta útil.'])
    ]));
    state._render();
  }

  // ── learning-curves: capacity vs train/val loss, mark early stopping ───────
  function learningCurves(host) {
    var state = { cap: 6 };
    var W = 520, H = 230, PAD = 34, CMAX = 14;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // train falls monotonically; val is U-shaped (bias term down, variance term up)
    function train(c) { return 0.3 + 4.5 / (c + 0.5); }
    function val(c) { return 4.5 / (c + 0.5) + 0.11 * c + 0.45; }
    var best = 1, bv = 1e9, c;
    for (c = 1; c <= CMAX; c++) { if (val(c) < bv) { bv = val(c); best = c; } }
    var YMAX = Math.max(val(1), train(1), val(CMAX)) + 0.4;
    function px(c2) { return PAD + (c2 - 1) / (CMAX - 1) * (W - 2 * PAD); }
    function py(y) { return H - PAD - (y / YMAX) * (H - 2 * PAD); }
    function curve(fn, stroke) { var d = '', i; for (i = 0; i <= 80; i++) { var x = 1 + (CMAX - 1) * i / 80; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(fn(x)).toFixed(1) + ' '; } return svgEl('path', { d: d, fill: 'none', stroke: stroke, 'stroke-width': '2' }); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: px(best), y1: PAD, x2: px(best), y2: H - PAD, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
      svg.appendChild(curve(train, 'var(--ink-mute,#999)'));
      svg.appendChild(curve(val, 'var(--blueprint,#3553ff)'));
      svg.appendChild(svgEl('circle', { cx: px(state.cap), cy: py(val(state.cap)), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      svg.appendChild(svgEl('circle', { cx: px(state.cap), cy: py(train(state.cap)), r: '4', fill: 'var(--ink-mute,#999)' }));
      var gap = val(state.cap) - train(state.cap);
      status.innerHTML = 'brecha ' + esNum(gap.toFixed(2)) + ' <small>· ' + (state.cap < best ? 'subajuste' : state.cap > best ? 'sobreajuste' : 'óptimo') + '</small>';
      meta.textContent = 'entrenamiento ' + esNum(train(state.cap).toFixed(2)) + '  ·  validación ' + esNum(val(state.cap).toFixed(2)) + '  ·  parada temprana en capacidad ' + best + ' (línea dorada)';
      formula.textContent = 'la pérdida de entrenamiento baja con la capacidad; la de validación es en U; detente donde la validación toca fondo';
    };
    var grid = el('div', {}, [slider(state, 'cap', 'capacidad del modelo / épocas', 1, CMAX, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['CURVAS DE APRENDIZAJE']), el('span', {}, ['arrastra la capacidad'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Gris es la pérdida de entrenamiento, azul la de validación. Más capacidad siempre baja la pérdida de entrenamiento, pero la de validación toca fondo y luego sube cuando el modelo empieza a memorizar ruido. La brecha que se abre es la señal de sobreajuste; la línea dorada marca donde la parada temprana congelaría el modelo.'])
    ]));
    state._render();
  }

  // ── gradient-clipping: tame an exploding update by capping the norm ────────
  function gradientClipping(host) {
    var state = { thresh: 1.0, norm: 4.0 };
    var W = 520, H = 200, PAD = 32, GMAX = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(g) { return PAD + g / GMAX * (W - 2 * PAD); }
    function py(g) { return H - PAD - g / GMAX * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      // identity line y = x (clipped output before threshold)
      svg.appendChild(svgEl('line', { x1: px(0), y1: py(0), x2: px(GMAX), y2: py(GMAX), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      // clip response: out = min(g, thresh)
      var t = state.thresh;
      var d = 'M' + px(0) + ' ' + py(0) + ' L' + px(t) + ' ' + py(t) + ' L' + px(GMAX) + ' ' + py(t);
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      // threshold marker
      svg.appendChild(svgEl('line', { x1: px(t), y1: PAD, x2: px(t), y2: H - PAD, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1', 'stroke-dasharray': '2 3' }));
      var clipped = Math.min(state.norm, t);
      var raw = state.norm;
      // current point
      svg.appendChild(svgEl('circle', { cx: px(raw), cy: py(clipped), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      var scale = raw > t ? t / raw : 1;
      status.innerHTML = esNum(clipped.toFixed(2)) + ' <small>norma recortada</small>';
      bar.style.width = Math.min(100, clipped / GMAX * 100) + '%';
      barWrap.classList.toggle('over', raw > t);
      meta.textContent = raw > t ? 'explosiva: norma cruda ' + esNum(raw.toFixed(2)) + ' escalada por ' + esNum(scale.toFixed(2)) + ' hasta el tope'
        : 'dentro del presupuesto: el gradiente pasa sin cambios';
      formula.textContent = 'si ‖g‖ > τ:  g ← g · τ / ‖g‖   →   recortado = min(‖g‖, τ) = min(' + raw.toFixed(1) + ', ' + t.toFixed(1) + ')';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'thresh', 'umbral de recorte τ', 0.2, 6, 0.1),
      slider(state, 'norm', 'norma cruda del gradiente', 0.2, 8, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['RECORTADO DE GRADIENTES']), el('span', {}, ['arrastra umbral y norma'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Cuando la norma de un gradiente se dispara, un solo paso puede tirar los pesos por un barranco. El recorte reescala todo gradiente cuya norma supera el umbral τ de vuelta a τ, conservando la dirección pero limitando la magnitud. Por debajo de τ el gradiente queda intacto; por encima, el paso se doma a min(‖g‖, τ).'])
    ]));
    state._render();
  }

  LF.register({
    'perceptron-boundary': perceptronBoundary,
    'mlp-forward': mlpForward,
    'backprop-vanishing': backpropVanishing,
    'optimizer-trajectory': optimizerTrajectory,
    'weight-init-variance': weightInitVariance,
    'dropout-mask': dropoutMask,
    'batchnorm-effect': batchnormEffect,
    'learning-curves': learningCurves,
    'gradient-clipping': gradientClipping
  });
})();
