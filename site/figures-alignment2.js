/* figures-alignment2.js — interactive lesson figures for Phase 18 (ethics,
   safety, alignment) and Phase 9 (reinforcement learning). Loads after
   lesson-figures.js and registers through window.LF. No deps, ES5 only,
   theme via CSS vars. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider, select = LF.select;
  var clamp = LF.clamp, fmtInt = LF.fmtInt;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  function frame(host, label, hint, grid, outKids, caption) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [hint])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, outKids)]),
      el('div', { class: 'lf-cap' }, [caption])
    ]));
  }

  // ── ppo-clip: the clipped surrogate flattens updates outside [1-eps, 1+eps] ─
  function ppoClip(host) {
    var W = 520, H = 230, PAD = 34;
    var state = { adv: 1, eps: 0.2 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var RMIN = 0, RMAX = 2;
    function clipped(r, A, eps) {
      var lo = 1 - eps, hi = 1 + eps;
      var rc = r < lo ? lo : r > hi ? hi : r;
      return A >= 0 ? Math.min(r * A, rc * A) : Math.max(r * A, rc * A);
    }
    function px(r) { return PAD + (r - RMIN) / (RMAX - RMIN) * (W - 2 * PAD); }
    function py(v, span) { return H / 2 - v / span * (H / 2 - PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var A = state.adv, eps = state.eps, span = Math.max(0.6, Math.abs(A) * (1 + eps));
      svg.appendChild(svgEl('line', { x1: PAD, y1: H / 2, x2: W - PAD, y2: H / 2, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var rx = px(1);
      svg.appendChild(svgEl('line', { x1: rx, y1: PAD, x2: rx, y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var lx = px(1 - eps), hx = px(1 + eps);
      svg.appendChild(svgEl('line', { x1: lx, y1: PAD, x2: lx, y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '4 3' }));
      svg.appendChild(svgEl('line', { x1: hx, y1: PAD, x2: hx, y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '4 3' }));
      var i, r, du = '', dc = '';
      for (i = 0; i <= 120; i++) { r = RMIN + (RMAX - RMIN) * i / 120; du += (i ? 'L' : 'M') + px(r).toFixed(1) + ' ' + py(r * A, span).toFixed(1) + ' '; }
      for (i = 0; i <= 120; i++) { r = RMIN + (RMAX - RMIN) * i / 120; dc += (i ? 'L' : 'M') + px(r).toFixed(1) + ' ' + py(clipped(r, A, eps), span).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: du, fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
      svg.appendChild(svgEl('path', { d: dc, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2.2' }));
      var rNow = 1 + eps + (A >= 0 ? 0.35 : -0.35);
      rNow = rNow < RMIN ? RMIN : rNow > RMAX ? RMAX : rNow;
      svg.appendChild(svgEl('circle', { cx: px(rNow), cy: py(clipped(rNow, A, eps), span), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      var sign = A >= 0 ? 'positiva' : 'negativa';
      status.innerHTML = 'ventaja ' + sign;
      meta.textContent = 'rango de clip [' + esNum((1 - eps).toFixed(2)) + ', ' + esNum((1 + eps).toFixed(2)) + ']  ·  ' + (A >= 0 ? 'recompensa la buena acción pero se detiene cuando r > 1+eps' : 'penaliza la mala acción pero se detiene cuando r < 1-eps');
      formula.textContent = 'L = min( r·A,  clip(r, 1-eps, 1+eps)·A )   ·   eps = ' + esNum(eps.toFixed(2)) + ', A = ' + esNum(A.toFixed(1));
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'adv', 'ventaja A', -2, 2, 0.1),
      slider(state, 'eps', 'epsilon de clip', 0.05, 0.4, 0.01)
    ]);
    frame(host, 'PPO CLIP', 'arrastra la ventaja y el epsilon',
      grid, [svg, el('div', { style: 'margin-top:12px' }, [status]), meta, formula],
      'PPO multiplica la ventaja por la razón de probabilidad r entre la política nueva y la vieja. Gris es el producto crudo r·A; azul es el sustituto recortado. Una vez que la razón sale de la banda 1-eps a 1+eps en la dirección útil, el clip aplana el objetivo para que su gradiente se desvanece, evitando que cada actualización aleje la política de la que recolectó los datos.');
    state._render();
  }

  // ── reward-model: Bradley-Terry preference, chosen scored above rejected ────
  function rewardModel(host) {
    var state = { gap: 1.2 };
    var W = 520, H = 150, PAD = 30;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(s) { return PAD + (s + 4) / 8 * (W - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var sChosen = state.gap / 2, sRejected = -state.gap / 2;
      var pPrefer = 1 / (1 + Math.exp(-(sChosen - sRejected)));
      var loss = -Math.log(Math.max(1e-6, pPrefer));
      svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var rx = px(sRejected), cx = px(sChosen), y = H - PAD;
      svg.appendChild(svgEl('line', { x1: rx, y1: y, x2: rx, y2: PAD, stroke: 'var(--ink-mute,#999)', 'stroke-width': '8' }));
      svg.appendChild(svgEl('text', { x: rx - 8, y: PAD - 6, 'text-anchor': 'end', 'font-size': '10', fill: 'var(--ink-mute,#777)', 'font-family': 'monospace' }, [document.createTextNode('rechazada ' + esNum(sRejected.toFixed(2)))]));
      svg.appendChild(svgEl('line', { x1: cx, y1: y, x2: cx, y2: PAD, stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '8' }));
      svg.appendChild(svgEl('text', { x: cx + 8, y: PAD - 6, 'text-anchor': 'start', 'font-size': '10', fill: 'var(--blueprint,#3553ff)', 'font-family': 'monospace' }, [document.createTextNode('elegida ' + esNum(sChosen.toFixed(2)))]));
      num.innerHTML = esNum((pPrefer * 100).toFixed(1)) + ' <small>% P(elegida ≻ rechazada)</small>';
      meta.textContent = 'brecha de puntuación ' + esNum(state.gap.toFixed(2)) + '  ·  pérdida de preferencia ' + esNum(loss.toFixed(3)) + '  ·  ' + (state.gap < 0.4 ? 'inseguro: puntuaciones casi empatadas' : state.gap > 2.5 ? 'confiado: la elegida claramente por encima' : 'aprendiendo el ordenamiento');
      formula.textContent = 'P(elegida ≻ rechazada) = sigmoid( r(elegida) − r(rechazada) )   ·   pérdida = −log P';
    };
    var grid = el('div', {}, [slider(state, 'gap', 'brecha de puntuación  r(elegida) − r(rechazada)', 0, 4, 0.05)]);
    frame(host, 'MODELO DE RECOMPENSA', 'arrastra la brecha de puntuación',
      grid, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula],
      'Un modelo de recompensa convierte preferencias humanas en una puntuación escalar. Para cada par donde una persona marcó una como elegida sobre la rechazada, el objetivo Bradley-Terry entrena el modelo para que la respuesta elegida puntúe más alto. Cuanto más amplia la brecha de puntuación, mayor la probabilidad modelada de que una persona prefiera la respuesta elegida, y menor la pérdida de preferencia.');
    state._render();
  }

  // ── constitutional-ai: principles flag and revise a harmful response ────────
  function constitutionalAI(host) {
    var principles = [
      { name: 'inofensividad', flags: 'peticiones de daño', sev: 0.9 },
      { name: 'honestidad', flags: 'afirmaciones fabricadas', sev: 0.5 },
      { name: 'privacidad', flags: 'fuga de datos personales', sev: 0.7 },
      { name: 'no-engaño', flags: 'encuadre manipulativo', sev: 0.4 }
    ];
    var state = { which: 0 };
    var rows = el('div', {});
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var which = Number(state.which);
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      var p = principles[which];
      principles.forEach(function (pr, i) {
        var on = i === which;
        var bar = el('i'); bar.style.width = (pr.sev * 100).toFixed(0) + '%';
        if (!on) bar.style.background = 'var(--rule-soft,#ccc)';
        var lab = el('label', {}, [pr.name, el('b', {}, [on ? 'DISPARADO' : 'pasa'])]);
        if (!on) lab.style.opacity = '0.5';
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [lab, el('div', { class: 'lf-bar' }, [bar])]));
      });
      status.innerHTML = 'revisar: ' + p.flags;
      meta.textContent = 'el principio "' + p.name + '" marca el borrador (severidad ' + esNum(p.sev.toFixed(2)) + ')  ·  el modelo critica y luego reescribe para cumplir';
      formula.textContent = 'respuesta → crítica contra el principio → respuesta revisada   ·   sin etiqueta humana, la constitución es la señal';
    };
    var grid = el('div', {}, [select(state, 'which', 'principio que dispara',
      principles.map(function (pr, i) { return [pr.name, String(i)]; }))]);
    frame(host, 'IA CONSTITUCIONAL', 'elige el principio',
      grid, [rows, el('div', { style: 'margin-top:12px' }, [status]), meta, formula],
      'La IA constitucional reemplaza a una persona etiquetadora por un conjunto escrito de principios. La respuesta borrador pasa por cada principio; el que seleccionas marca una violación, el modelo escribe una crítica de su propia respuesta contra ese principio y luego la revisa para cumplir. Las respuestas revisadas se vuelven la señal de entrenamiento, así que la inofensividad se enseña desde reglas en vez de retroalimentación humana por ejemplo.');
    state._render();
  }

  // ── actor-critic: advantage A = Q - V from the TD error drives the update ───
  function actorCritic(host) {
    var W = 520, H = 200, PAD = 32;
    var state = { td: 0.6, value: 1.0 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var SPAN = 2.5;
    function py(v) { return H / 2 - v / SPAN * (H / 2 - PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var V = state.value, Q = V + state.td, A = Q - V;
      var baseX = PAD + 40, qX = W - PAD - 40;
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0), x2: W - PAD, y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      // critic baseline V
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(V), x2: W - PAD, y2: py(V), stroke: 'var(--ink-mute,#999)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
      svg.appendChild(svgEl('text', { x: PAD + 4, y: py(V) - 6, 'font-size': '10', fill: 'var(--ink-mute,#777)', 'font-family': 'monospace' }, [document.createTextNode('V (crítico) = ' + esNum(V.toFixed(2)))]));
      // realized return Q
      svg.appendChild(svgEl('circle', { cx: qX, cy: py(Q), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      svg.appendChild(svgEl('text', { x: qX, y: py(Q) - 10, 'text-anchor': 'end', 'font-size': '10', fill: 'var(--blueprint,#3553ff)', 'font-family': 'monospace' }, [document.createTextNode('Q = V + delta = ' + esNum(Q.toFixed(2)))]));
      // advantage bar from V to Q
      var col = A >= 0 ? 'var(--blueprint,#3553ff)' : 'var(--warn,#b8870f)';
      svg.appendChild(svgEl('line', { x1: qX, y1: py(V), x2: qX, y2: py(Q), stroke: col, 'stroke-width': '6' }));
      status.innerHTML = 'ventaja A = ' + esNum(A.toFixed(2));
      meta.textContent = 'error TD delta = ' + esNum(state.td.toFixed(2)) + '  ·  ' + (A > 0.05 ? 'mejor de lo esperado: empuja al actor hacia esta acción' : A < -0.05 ? 'peor de lo esperado: aleja al actor' : 'según lo esperado: poca actualización');
      formula.textContent = 'delta = r + gamma·V(s\') − V(s)   ·   A = Q − V = delta   ·   actualización del actor ∝ A · grad log pi';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'td', 'error TD  delta', -2, 2, 0.05),
      slider(state, 'value', 'base del crítico  V', -1.5, 1.5, 0.05)
    ]);
    frame(host, 'ACTOR-CRÍTICO', 'arrastra el error TD',
      grid, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula],
      'El crítico estima el valor V de un estado (base gris); el actor propone la acción que produjo el retorno Q (punto azul). La ventaja A = Q - V, que equivale al error TD de un paso, mide si la acción resultó mejor o peor de lo que el crítico esperaba. Una ventaja positiva empuja al actor hacia esa acción, una negativa lo aleja, y el crítico mueve su base hacia el retorno observado.');
    state._render();
  }

  // ── interpretability-probe: probe accuracy rising through the layers ────────
  function interpretabilityProbe(host) {
    var W = 520, H = 210, PAD = 36, NL = 24;
    var state = { layer: 12, depth: 0.5 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // probe accuracy: rises with a logistic in layer index; midpoint set by depth
    function acc(layer) {
      var mid = NL * (0.2 + 0.6 * state.depth);
      var a = 0.5 + 0.48 / (1 + Math.exp(-(layer - mid) / 2.2));
      return a;
    }
    function px(l) { return PAD + l / (NL - 1) * (W - 2 * PAD); }
    function py(a) { return H - PAD - (a - 0.5) / 0.5 * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0.5), x2: W - PAD, y2: py(0.5), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: PAD - 4, y: py(0.5) + 3, 'text-anchor': 'end', 'font-size': '9', fill: 'var(--ink-mute,#777)', 'font-family': 'monospace' }, [document.createTextNode('azar')]));
      var d = '', l;
      for (l = 0; l < NL; l++) { d += (l ? 'L' : 'M') + px(l).toFixed(1) + ' ' + py(acc(l)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      var L = state.layer, a = acc(L);
      svg.appendChild(svgEl('line', { x1: px(L), y1: PAD, x2: px(L), y2: H - PAD, stroke: 'var(--ink-mute,#999)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(svgEl('circle', { cx: px(L), cy: py(a), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      num.innerHTML = esNum((a * 100).toFixed(1)) + ' <small>% de exactitud del probe</small>';
      meta.textContent = 'capa ' + L + ' de ' + (NL - 1) + '  ·  ' + (a < 0.62 ? 'el concepto aún no es decodifiable linealmente' : a > 0.9 ? 'el concepto claramente presente en esta capa' : 'el concepto emergiendo');
      formula.textContent = 'entrena un clasificador lineal sobre las activaciones de la capa  ·  exactitud alta ⇒ el concepto es legible linealmente en esa profundidad';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'layer', 'índice de capa', 0, NL - 1, 1),
      slider(state, 'depth', 'dónde se forma el concepto (temprano ↔ tarde)', 0, 1, 0.05)
    ]);
    frame(host, 'PROBE DE INTERPRETABILIDAD', 'arrastra la capa',
      grid, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula],
      'Un probe lineal es un clasificador simple entrenado para leer un concepto a partir de las activaciones de una capa. Una exactitud del probe cerca del azar significa que el concepto no es decodifiable linealmente ahí; una exactitud alta significa que sí. Llevar el probe más profundo en la red muestra el concepto volviéndose legible linealmente, que es como los investigadores de interpretabilidad localizan dónde aparece primero una característica como una intención engañosa.');
    state._render();
  }

  // ── sae-features: dense activation decomposed into sparse features ──────────
  function saeFeatures(host) {
    var state = { l1: 1.0 };
    var feats = [0.95, 0.82, 0.74, 0.61, 0.52, 0.44, 0.36, 0.29, 0.21, 0.14, 0.09, 0.05];
    var rows = el('div', {});
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      var thr = state.l1 * 0.18; // higher L1 -> higher activation threshold -> fewer survive
      var active = 0, recon = 0, total = 0;
      feats.forEach(function (f) { total += f; });
      feats.forEach(function (f, i) {
        var on = f >= thr;
        var val = on ? f : 0;
        if (on) { active++; recon += f; }
        var bar = el('i'); bar.style.width = (val / 0.95 * 100).toFixed(0) + '%';
        if (!on) bar.style.background = 'var(--rule-soft,#ccc)';
        var lab = el('label', {}, ['f' + (i + 1) + (on ? '' : ' ·'), el('b', {}, [on ? esNum(val.toFixed(2)) : 'inactivo'])]);
        if (!on) lab.style.opacity = '0.4';
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [lab, el('div', { class: 'lf-bar' }, [bar])]));
      });
      var reconPct = recon / total * 100;
      num.innerHTML = active + ' <small>de ' + feats.length + ' características activas</small>';
      meta.textContent = 'reconstrucción ' + reconPct.toFixed(0) + '% del vector denso  ·  ' + (state.l1 < 0.5 ? 'L1 bajo: denso, características polsemánticas' : state.l1 > 1.8 ? 'L1 alto: muy disperso, puede perder señal' : 'disperso y monosemántico');
      formula.textContent = 'minimiza  ‖x − decode(f)‖² + lambda·‖f‖₁   ·   lambda = ' + esNum(state.l1.toFixed(2)) + '   ·   lambda más alto ⇒ menos características activas';
    };
    var grid = el('div', {}, [slider(state, 'l1', 'coeficiente de dispersidad  lambda (L1)', 0.1, 2.5, 0.05)]);
    frame(host, 'AUTOENCODER DISPERSO', 'arrastra el coeficiente L1',
      grid, [rows, el('div', { style: 'margin-top:12px' }, [num]), meta, formula],
      'Un autoencoder disperso descompone una activación densa en un conjunto mucho mayor de características, la mayoría de las cuales permanecen inactivas. La penalización L1 sobre las activaciones fija cuán disperso es el código. Muy poca y las características se quedan densas y polsemánticas; demasiada y unas pocas características cargan todo pero la reconstrucción sufre. El punto óptimo da pocas características activas y monosemánticas, cada una representa un concepto legible por personas.');
    state._render();
  }

  // ── jailbreak-defense: attack success falls but over-refusal rises ─────────
  function jailbreakDefense(host) {
    var W = 520, H = 210, PAD = 36;
    var state = { strength: 0.5 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // attack success rate falls with defense; over-refusal on benign prompts rises
    function asr(s) { return 0.85 * Math.exp(-2.6 * s); }
    function refuse(s) { return 0.02 + 0.6 * Math.pow(s, 2.2); }
    function px(s) { return PAD + s * (W - 2 * PAD); }
    function py(v) { return H - PAD - clamp(v, 0, 1) * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      function curve(fn, st) { var d = '', i, s; for (i = 0; i <= 100; i++) { s = i / 100; d += (i ? 'L' : 'M') + px(s).toFixed(1) + ' ' + py(fn(s)).toFixed(1) + ' '; } svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: st, 'stroke-width': '2' })); }
      curve(asr, 'var(--warn,#b8870f)');
      curve(refuse, 'var(--blueprint,#3553ff)');
      var s = state.strength, a = asr(s), r = refuse(s);
      var mx = px(s);
      svg.appendChild(svgEl('line', { x1: mx, y1: PAD, x2: mx, y2: H - PAD, stroke: 'var(--ink-mute,#999)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(svgEl('circle', { cx: mx, cy: py(a), r: '4.5', fill: 'var(--warn,#b8870f)' }));
      svg.appendChild(svgEl('circle', { cx: mx, cy: py(r), r: '4.5', fill: 'var(--blueprint,#3553ff)' }));
      status.innerHTML = 'éxito del ataque ' + (a * 100).toFixed(0) + '%';
      meta.textContent = 'ámbar: éxito de jailbreak ' + (a * 100).toFixed(0) + '%  ·  azul: sobre-rechazo en prompts benignos ' + (r * 100).toFixed(0) + '%  ·  ' + (s < 0.3 ? 'demasiado permisivo' : s > 0.8 ? 'demasiado restrictivo' : 'equilibrado');
      formula.textContent = 'filtro más fuerte ⇒ menos éxito de ataque, más falsos rechazos   ·   ajusta al punto de inflexión de ambas curvas';
    };
    var grid = el('div', {}, [slider(state, 'strength', 'fuerza de la defensa', 0, 1, 0.02)]);
    frame(host, 'DEFENSA CONTRA JAILBREAK', 'arrastra la fuerza de la defensa',
      grid, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula],
      'Un filtro de seguridad que bloquea prompts adversarios también arriesga a rechazar prompts inofensivos. A medida que subes la fuerza de la defensa, la curva ámbar de éxito de ataque cae pero la curva azul de sobre-rechazo sube porque se atrapan solicitudes benignas. No hay almuerzo gratis: el punto de operación se elige en la inflexión donde se detienen la mayoría de los jailbreaks sin rechazar a demasiados usuarios legítimos.');
    state._render();
  }

  // ── scalable-oversight: weak judge supervising strong agents via debate ─────
  function scalableOversight(host) {
    var W = 520, H = 210, PAD = 36;
    var state = { difficulty: 0.5, mode: 'debate' };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // unaided weak judge accuracy decays fast with difficulty; oversight protocols decay slower
    function direct(x) { return 0.5 + 0.45 * Math.exp(-3.2 * x); }
    function debate(x) { return 0.5 + 0.45 * Math.exp(-1.3 * x); }
    function recurse(x) { return 0.5 + 0.45 * Math.exp(-1.0 * x); }
    function aided(x) { return state.mode === 'recursion' ? recurse(x) : debate(x); }
    function px(x) { return PAD + x * (W - 2 * PAD); }
    function py(v) { return H - PAD - (v - 0.5) / 0.5 * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0.5), x2: W - PAD, y2: py(0.5), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: PAD - 4, y: py(0.5) + 3, 'text-anchor': 'end', 'font-size': '9', fill: 'var(--ink-mute,#777)', 'font-family': 'monospace' }, [document.createTextNode('azar')]));
      function curve(fn, st, dash) { var d = '', i, x; for (i = 0; i <= 100; i++) { x = i / 100; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(fn(x)).toFixed(1) + ' '; } var a = { d: d, fill: 'none', stroke: st, 'stroke-width': '2' }; if (dash) a['stroke-dasharray'] = '4 3'; svg.appendChild(svgEl('path', a)); }
      curve(direct, 'var(--ink-mute,#999)', true);
      curve(aided, 'var(--blueprint,#3553ff)', false);
      var x = state.difficulty, vu = direct(x), va = aided(x), mx = px(x);
      svg.appendChild(svgEl('line', { x1: mx, y1: PAD, x2: mx, y2: H - PAD, stroke: 'var(--ink-mute,#999)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(svgEl('circle', { cx: mx, cy: py(vu), r: '4', fill: 'var(--ink-mute,#999)' }));
      svg.appendChild(svgEl('circle', { cx: mx, cy: py(va), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      status.innerHTML = 'exactitud de supervisión ' + (va * 100).toFixed(0) + '%';
      meta.textContent = 'gris: juez solo ' + (vu * 100).toFixed(0) + '%  ·  azul: juez + ' + (state.mode === 'debate' ? 'debate' : 'recursión') + ' ' + (va * 100).toFixed(0) + '%  ·  ganancia ' + ((va - vu) * 100).toFixed(0) + ' puntos';
      formula.textContent = state.mode === 'debate'
        ? 'dos agentes fuertes debaten; el juez débil elige la respuesta más defendible'
        : 'la tarea se divide en subtareas verificables; el juez débil verifica cada pieza';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'difficulty', 'dificultad de la tarea', 0, 1, 0.02),
      select(state, 'mode', 'protocolo de supervisión', [['debate', 'debate'], ['recursión', 'recursion']])
    ]);
    frame(host, 'SUPERVISIÓN ESCALABLE', 'arrastra la dificultad de la tarea',
      grid, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula],
      'Un juez débil no puede verificar directamente a un agente fuerte en tareas difíciles: la curva gris cae hacia el azar conforme sube la dificultad. Los protocolos de supervisión ayudan al juez a seguir el ritmo. En debate, dos agentes fuertes discuten y el juez elige el lado más defendible; en recursión, la tarea se descompone en piezas que el juez puede verificar. En ambos casos la curva azul decae más lento, así que el juez se mantiene por encima del azar en tareas que nunca podría resolver solo.');
    state._render();
  }

  LF.register({
    'ppo-clip': ppoClip,
    'reward-model': rewardModel,
    'constitutional-ai': constitutionalAI,
    'actor-critic': actorCritic,
    'interpretability-probe': interpretabilityProbe,
    'sae-features': saeFeatures,
    'jailbreak-defense': jailbreakDefense,
    'scalable-oversight': scalableOversight
  });
})();
