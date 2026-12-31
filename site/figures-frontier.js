/* figures-frontier.js - interactive lesson figures for autonomous systems
   (Phase 15) and the capstone projects (Phase 19). Loads after
   lesson-figures.js and registers through window.LF. No deps, ES5, theme via
   CSS vars. Authoring: a ```figure block naming one of the widgets below. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  function arrowDefs() {
    var marker = svgEl('marker', { id: 'lf-fr-arrow', viewBox: '0 0 8 8', refX: '7', refY: '4', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' }, [
      svgEl('path', { d: 'M0 0 L8 4 L0 8 z', fill: 'var(--ink-soft,#555)' })
    ]);
    return svgEl('defs', {}, [marker]);
  }
  function box(x, y, w, h, label, on) {
    var r = svgEl('rect', { x: x, y: y, width: w, height: h, rx: '4', fill: on ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', stroke: on ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ddd)', 'stroke-width': '1.5' });
    var t = svgEl('text', { x: x + w / 2, y: y + h / 2 + 4, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': '11', fill: on ? 'var(--bg,#fafaf5)' : 'var(--ink,#1a1a1a)' });
    t.appendChild(document.createTextNode(label));
    return svgEl('g', {}, [r, t]);
  }
  function arrow(x1, y1, x2, y2, dash) {
    return svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.4', 'marker-end': 'url(#lf-fr-arrow)', 'stroke-dasharray': dash || '' });
  }
  function label(x, y, txt, fill) {
    var t = svgEl('text', { x: x, y: y, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': '10', fill: fill || 'var(--ink-mute,#777)' });
    t.appendChild(document.createTextNode(txt));
    return t;
  }
  function esNum(v) { return String(v).replace('.', ','); }

  // ── task-decomposition: a goal fans out into sub-tasks (a planning tree) ────
  function taskDecomposition(host) {
    var state = { branch: 3, depth: 2 };
    var W = 520, H = 250;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var b = state.branch, depth = state.depth;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var top = 30, rowH = (H - 70) / Math.max(1, depth);
      var prev = [{ x: W / 2 }];
      svg.appendChild(box(W / 2 - 32, top - 14, 64, 28, 'META', true));
      var lv;
      for (lv = 1; lv <= depth; lv++) {
        var count = Math.pow(b, lv);
        if (count > 27) { count = 27; }
        var y = top + rowH * lv;
        var cur = [], k;
        for (k = 0; k < count; k++) {
          var x = W * (k + 1) / (count + 1);
          cur.push({ x: x });
          var parent = prev[Math.floor(k / b) % prev.length] || prev[0];
          svg.appendChild(svgEl('line', { x1: parent.x, y1: top + rowH * (lv - 1) + 14, x2: x, y2: y - 7, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
          var leaf = lv === depth;
          svg.appendChild(svgEl('circle', { cx: x, cy: y, r: leaf ? '6' : '8', fill: leaf ? 'var(--bg-surface,#eee)' : 'var(--blueprint,#3553ff)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1' }));
        }
        prev = cur;
      }
      var total = 0;
      for (lv = 0; lv <= depth; lv++) { total += Math.pow(b, lv); }
      var leaves = Math.pow(b, depth);
      meta.textContent = 'ramificación ' + b + ', profundidad ' + depth + '  ->  ' + leaves + ' subtareas hoja, ' + total + ' nodos en total (las hojas son los pasos ejecutables)';
      formula.textContent = 'hojas = b^profundidad ;  nodos totales = (b^(profundidad+1) - 1) / (b - 1)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.slider(state, 'branch', 'ramificación (subtareas por nodo)', 1, 4, 1),
      LF.slider(state, 'depth', 'profundidad del plan', 1, 3, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['DECOMPOSICIÓN DE TAREA']), el('span', {}, ['arrastra ramificación y profundidad'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un agente de horizonte largo no ataca un objetivo complejo de frente. Descompone la meta en subtareas, y luego descompone esas de nuevo, hasta que las hojas son pasos que puede ejecutar directamente. Una ramificación más ancha y árboles más profundos planifican más a fondo pero multiplican el trabajo a rastrear, y por eso los planes útiles se mantienen superficial.'])
    ]));
    state._render();
  }

  // ── reflection-loop: act -> evaluate -> critique -> revise, quality climbs ──
  function reflectionLoop(host) {
    var state = { iter: 3 };
    var stages = ['ACTUAR', 'EVALUAR', 'CRITICAR', 'REVISAR'];
    var W = 520, H = 170;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    function quality(n) { return 100 * (1 - 0.7 * Math.pow(0.6, n)); }
    state._render = function () {
      var n = state.iter;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(arrowDefs());
      var bw = 104, gap = 14, x0 = 18, y = 60, h = 44, active = (n - 1) % 4;
      var x = x0, i;
      for (i = 0; i < 4; i++) {
        svg.appendChild(box(x, y, bw, h, stages[i], i === active));
        if (i < 3) { svg.appendChild(arrow(x + bw, y + h / 2, x + bw + gap, y + h / 2)); }
        x += bw + gap;
      }
      svg.appendChild(arrow(x0 + bw / 2, y + h, x0 + bw / 2, y + h + 18, '4 4'));
      svg.appendChild(svgEl('path', { d: 'M ' + (x0 + bw / 2) + ' ' + (y + h + 18) + ' L ' + (x - gap - bw / 2) + ' ' + (y + h + 18) + ' L ' + (x - gap - bw / 2) + ' ' + (y + h + 6), fill: 'none', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.4', 'stroke-dasharray': '4 4', 'marker-end': 'url(#lf-fr-arrow)' }));
      svg.appendChild(label(W / 2, y + h + 34, 'revisar alimenta el siguiente intento'));
      var q = quality(n);
      status.innerHTML = esNum(q.toFixed(1)) + ' <small>calidad</small>';
      bar.style.width = q.toFixed(1) + '%';
      var gain = quality(n) - quality(n - 1);
      meta.textContent = 'iteración ' + n + '  ·  ganancia en esta pasada +' + esNum(gain.toFixed(1)) + '  ·  ' + (gain < 2 ? 'los rendimientos se aplanaron: deja de reflexionar' : 'aún mejora');
    };
    var grid = el('div', {}, [LF.slider(state, 'iter', 'iteraciones de reflexión', 1, 8, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['BUCLE DE REFLEXIÓN']), el('span', {}, ['arrastra las iteraciones'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:12px' }, [status]), barWrap, meta])]),
      el('div', { class: 'lf-cap' }, ['Un bucle de auto-mejora actúa, evalúa el resultado, critica lo que salió mal, y revisa antes del siguiente intento. Cada pasada eleva la calidad, pero la ganancia se encoge geométricamente y pronto se aplana. La habilidad es saber cuándo la reflexión dejó de pagarse a sí misma.'])
    ]));
    state._render();
  }

  // ── memory-consolidation: episodic events compress into a semantic summary ──
  function memoryConsolidation(host) {
    var state = { events: 24, threshold: 8 };
    var W = 520, H = 150;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var n = state.events, thr = state.threshold;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(arrowDefs());
      var consolidated = n > thr ? n - thr : 0;
      var recent = n - consolidated;
      var dotW = Math.min(11, (W - 200) / Math.max(1, n));
      var x = 14, i;
      for (i = 0; i < n; i++) {
        var old = i < consolidated;
        svg.appendChild(svgEl('rect', { x: x, y: 26, width: Math.max(2, dotW - 2), height: 22, rx: '2', fill: old ? 'var(--rule-soft,#ddd)' : 'var(--blueprint,#3553ff)', opacity: old ? '0.5' : '1' }));
        x += dotW;
      }
      svg.appendChild(label(x / 2 + 7, 18, 'eventos episódicos (recientes en azul)'));
      var summaryX = W - 150, summaryY = 80;
      svg.appendChild(box(summaryX, summaryY, 132, 40, 'memoria semántica', consolidated > 0));
      svg.appendChild(arrow(consolidated > 0 ? (14 + consolidated * dotW / 2) : 14, 50, summaryX + 4, summaryY + 6, '4 4'));
      svg.appendChild(label(summaryX + 66, summaryY - 8, consolidated + ' eventos -> 1 resumen'));
      meta.textContent = recent + ' eventos recientes guardados literalmente  ·  ' + consolidated + ' eventos antiguos comprimidos en memoria a largo plazo';
      formula.textContent = 'guarda los ' + thr + ' episódicos más recientes; consolida el resto en un resumen semántico a medida que el búfer se desborda';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.slider(state, 'events', 'eventos episódicos', 4, 40, 1),
      LF.slider(state, 'threshold', 'umbral de consolidación', 2, 20, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['CONSOLIDACIÓN DE MEMORIA']), el('span', {}, ['arrastra el umbral'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Los pasos recientes viven como registros episódicos detallados. Una vez que el búfer cruza un umbral, los episodios más antiguos se comprimen en un resumen semántico compacto que preserva la esencia mientras libera la ventana. Un agente de larga ejecución sobrevive consolidando en lugar de recordar cada token por siempre.'])
    ]));
    state._render();
  }

  // ── world-model-rollout: imagine future states with a learned model ────────
  function worldModelRollout(host) {
    var state = { rollout: 2, branch: 2 };
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var depth = state.rollout, b = state.branch;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var top = 28, rowH = (H - 66) / Math.max(1, depth);
      var prev = [{ x: W / 2 }];
      svg.appendChild(svgEl('circle', { cx: W / 2, cy: top, r: '9', fill: 'var(--blueprint,#3553ff)' }));
      svg.appendChild(label(W / 2, top - 14, 'ahora'));
      var lv;
      for (lv = 1; lv <= depth; lv++) {
        var count = Math.pow(b, lv);
        if (count > 32) { count = 32; }
        var y = top + rowH * lv;
        var cur = [], k;
        for (k = 0; k < count; k++) {
          var x = W * (k + 1) / (count + 1);
          cur.push({ x: x });
          var parent = prev[Math.floor(k / b) % prev.length] || prev[0];
          svg.appendChild(svgEl('line', { x1: parent.x, y1: top + rowH * (lv - 1) + 9, x2: x, y2: y - 6, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
          svg.appendChild(svgEl('circle', { cx: x, cy: y, r: '6', fill: 'var(--bg-surface,#eee)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1' }));
        }
        prev = cur;
      }
      var imagined = 0;
      for (lv = 1; lv <= depth; lv++) { imagined += Math.pow(b, lv); }
      meta.textContent = 'mirando ' + depth + ' paso' + (depth > 1 ? 's' : '') + ' adelante, ' + b + ' acciones por estado  ->  ' + imagined + ' futuros imaginados simulados antes de una acción real';
      formula.textContent = 'estados imaginados = suma b^k para k=1..profundidad  ·  el costo crece exponencialmente con la profundidad del rollout';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.slider(state, 'rollout', 'profundidad del rollout (pasos adelante)', 1, 3, 1),
      LF.slider(state, 'branch', 'acciones por estado', 1, 4, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['ROLLOUT DE MODELO DE MUNDO']), el('span', {}, ['arrastra profundidad y ramificación'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La planificación basada en modelo simula el futuro antes de tocar el mundo. Desde el estado actual el agente imagina los estados a los que llevaría cada acción candidata, los avanza con un modelo aprendido, y solo entonces se compromete con la mejor primera jugada. Los rollouts más profundos planifican mejor pero el árbol imaginado crece exponencialmente.'])
    ]));
    state._render();
  }

  // ── autonomy-oversight: a risk dial routes actions to auto or a human gate ──
  function autonomyOversight(host) {
    var state = { autonomy: 50 };
    var actions = [
      { name: 'leer un archivo', risk: 10 },
      { name: 'ejecutar una consulta', risk: 30 },
      { name: 'escribir un archivo', risk: 55 },
      { name: 'ejecutar un comando de shell', risk: 75 },
      { name: 'desplegar a producción', risk: 92 }
    ];
    var rows = el('div', {});
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    state._render = function () {
      var allow = state.autonomy;
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      var auto = 0;
      actions.forEach(function (a) {
        var ok = a.risk <= allow;
        if (ok) { auto++; }
        var bar = el('i'); bar.style.width = a.risk + '%';
        if (!ok) { bar.style.background = 'var(--warn,#b8870f)'; }
        var lab = el('label', {}, [a.name + ' (riesgo ' + a.risk + ')', el('b', {}, [ok ? 'auto-aprobado' : 'escalar ->'])]);
        if (!ok) { lab.style.color = 'var(--warn,#b8870f)'; }
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [lab, el('div', { class: 'lf-bar' + (ok ? '' : ' over') }, [bar])]));
      });
      status.innerHTML = auto + ' / ' + actions.length + ' <small>auto-aprobado</small>';
      meta.textContent = 'autonomía ' + allow + ': las acciones en o por debajo del dial corren sin supervisión; cualquier cosa más arriesgada escala a una puerta humana';
    };
    var grid = el('div', {}, [LF.slider(state, 'autonomy', 'dial de autonomía / riesgo', 0, 100, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['SUPERVISIÓN DE AUTONOMÍA']), el('span', {}, ['arrastra el dial'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [rows, el('div', { style: 'margin-top:12px' }, [status]), meta])]),
      el('div', { class: 'lf-cap' }, ['El humano en el circuito es un dial, no un interruptor. Un único umbral de autonomía permite que las acciones de bajo riesgo corran sin supervisión mientras cualquier cosa por encima se detiene para aprobación humana. Sube el dial por velocidad, bájalo por control. Desplegar a producción debería situarse cerca del tope sin importar dónde descanse el dial.'])
    ]));
    state._render();
  }

  // ── pass-at-k: pass@k = 1 - (1-p)^k rises toward 1 as k grows ───────────────
  function passAtK(host) {
    var state = { p: 0.3, k: 5 };
    var W = 520, H = 210, PAD = 34, KMAX = 20;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function passK(p, k) { return 1 - Math.pow(1 - p, k); }
    function px(k) { return PAD + (k - 1) / (KMAX - 1) * (W - 2 * PAD); }
    function py(v) { return H - PAD - v * (H - 2 * PAD); }
    state._render = function () {
      var p = state.p, k = state.k;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(1), x2: W - PAD, y2: py(1), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var d = '', kk;
      for (kk = 1; kk <= KMAX; kk++) { d += (kk === 1 ? 'M' : 'L') + px(kk).toFixed(1) + ' ' + py(passK(p, kk)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      svg.appendChild(svgEl('circle', { cx: px(k), cy: py(passK(p, k)), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      var v = passK(p, k);
      num.innerHTML = esNum((v * 100).toFixed(1)) + ' <small>% pass@' + k + '</small>';
      meta.textContent = 'una muestra tiene éxito el ' + (p * 100).toFixed(0) + '% de las veces  ·  ' + k + ' intentos la elevan a ' + esNum((v * 100).toFixed(1)) + '%';
      formula.textContent = 'pass@k = 1 - (1 - p)^k,  p = ' + esNum(p.toFixed(2)) + ', k = ' + k + '   ·   k -> infinito lo empuja hacia 1';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.slider(state, 'p', 'éxito por muestra p', 0.02, 0.95, 0.01),
      LF.slider(state, 'k', 'muestras k', 1, KMAX, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PASS @ K']), el('span', {}, ['arrastra p y k'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Pass@k pregunta si al menos una de k muestras independientes resuelve la tarea. Si cada intento tiene éxito con probabilidad p, los k fallan con probabilidad (1-p)^k, así que pass@k es uno menos eso. Incluso un modelo débil sube empinadamente con más muestras, y por eso best-of-k es una palanca tan barata y por qué pass@1 y pass@k cuentan historias distintas.'])
    ]));
    state._render();
  }

  // ── eval-harness-matrix: tasks x variants grid, aggregate per variant ──────
  function evalHarnessMatrix(host) {
    var state = { variant: '0' };
    var tasks = ['parse-json', 'sort-list', 'sql-join', 'regex-extract', 'recursion', 'edge-cases'];
    // deterministic pass(1)/fail(0) per [variant][task]
    var grids = [
      [1, 1, 0, 1, 1, 0],
      [1, 1, 1, 1, 1, 1],
      [1, 0, 0, 1, 0, 0]
    ];
    var names = ['base', 'ajustado', 'ablación'];
    var W = 520, H = 200;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    state._render = function () {
      var sel = Number(state.variant);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var x0 = 110, y0 = 24, cw = (W - x0 - 20) / tasks.length, ch = 30;
      var v, t;
      tasks.forEach(function (tn, ti) {
        var lx = x0 + cw * ti + cw / 2;
        var t1 = svgEl('text', { x: lx, y: y0 - 6, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': '8.5', fill: 'var(--ink-mute,#777)', transform: 'rotate(-18 ' + lx + ' ' + (y0 - 6) + ')' });
        t1.appendChild(document.createTextNode(tn)); svg.appendChild(t1);
      });
      for (v = 0; v < grids.length; v++) {
        var ry = y0 + 8 + v * (ch + 8);
        var on = v === sel;
        var nt = svgEl('text', { x: x0 - 10, y: ry + ch / 2 + 4, 'text-anchor': 'end', 'font-family': 'var(--font-mono,monospace)', 'font-size': '11', fill: on ? 'var(--blueprint,#3553ff)' : 'var(--ink-soft,#555)' });
        nt.appendChild(document.createTextNode(names[v])); svg.appendChild(nt);
        for (t = 0; t < tasks.length; t++) {
          var pass = grids[v][t] === 1;
          var cx = x0 + cw * t + 2;
          svg.appendChild(svgEl('rect', { x: cx, y: ry, width: cw - 4, height: ch, rx: '3', fill: pass ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', stroke: pass ? 'var(--blueprint,#3553ff)' : 'var(--warn,#b8870f)', 'stroke-width': pass ? '0' : '1.4', opacity: on ? '1' : '0.4' }));
          var mark = svgEl('text', { x: cx + (cw - 4) / 2, y: ry + ch / 2 + 4, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': '11', fill: pass ? 'var(--bg,#fafaf5)' : 'var(--warn,#b8870f)', opacity: on ? '1' : '0.4' });
          mark.appendChild(document.createTextNode(pass ? 'P' : 'F')); svg.appendChild(mark);
        }
      }
      var passed = 0; for (t = 0; t < tasks.length; t++) { if (grids[sel][t] === 1) { passed++; } }
      status.innerHTML = passed + ' / ' + tasks.length + ' <small>' + names[sel] + '</small>';
      meta.textContent = 'puntuación agregada para ' + names[sel] + ' = ' + (passed / tasks.length * 100).toFixed(0) + '%  ·  P = pasa, F = falla por tarea de prueba';
    };
    var grid = el('div', {}, [LF.select(state, 'variant', 'variante del modelo', [
      ['base', '0'], ['ajustado', '1'], ['ablación', '2']
    ])]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['MATRIZ DE ARNÉS DE EVALS']), el('span', {}, ['elige una variante'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta])]),
      el('div', { class: 'lf-cap' }, ['Un arnés de evals ejecuta cada tarea contra cada variante del modelo y registra pasa o falla en una cuadrícula. Leer hacia abajo una columna muestra qué tareas son difíciles; leer a través de una fila da a una variante su puntuación agregada. La matriz es lo que convierte una sospecha vaga en un número contra el que puedes hacer pruebas de regresión.'])
    ]));
    state._render();
  }

  // ── canary-rollout: traffic split, error rate, rollback trigger ────────────
  function canaryRollout(host) {
    var state = { canary: 10 };
    var stableErr = 0.4, canaryErr = 2.6, sla = 1.5;
    var W = 520, H = 120;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var c = state.canary, s = 100 - c;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var x0 = 14, y = 30, h = 44, fullW = W - 28;
      var sw = fullW * s / 100;
      svg.appendChild(svgEl('rect', { x: x0, y: y, width: Math.max(0, sw), height: h, fill: 'var(--blueprint,#3553ff)' }));
      svg.appendChild(svgEl('rect', { x: x0 + sw, y: y, width: Math.max(0, fullW - sw), height: h, fill: 'var(--warn,#b8870f)' }));
      var segLabel = function (cx, segW, text, outsideFill) {
        var tw = text.length * 6;
        if (segW >= tw + 16) { return label(cx, y + h / 2 + 4, text, 'var(--bg,#fafaf5)'); }
        var lx = Math.min(Math.max(cx, x0 + tw / 2), x0 + fullW - tw / 2);
        return label(lx, y - 8, text, outsideFill);
      };
      if (s > 6) { svg.appendChild(segLabel(x0 + sw / 2, sw, 'estable ' + s + '%', 'var(--blueprint,#3553ff)')); }
      if (c > 6) { svg.appendChild(segLabel(x0 + sw + (fullW - sw) / 2, fullW - sw, 'canary ' + c + '%', 'var(--warn,#b8870f)')); }
      var blended = (s * stableErr + c * canaryErr) / 100;
      var rollback = canaryErr > sla;
      svg.appendChild(label(W / 2, y + h + 22, 'error de canary ' + esNum(canaryErr.toFixed(1)) + '% vs SLA ' + esNum(sla.toFixed(1)) + '%' + (rollback ? '  ROLLBACK ACTIVADO' : ''), rollback ? 'var(--warn,#b8870f)' : 'var(--ink-mute,#777)'));
      status.innerHTML = esNum(blended.toFixed(2)) + ' <small>% error combinado</small>';
      meta.textContent = rollback ? 'el canary viola el SLA: drena su tráfico de vuelta a la versión estable' : 'el canary dentro del SLA: es seguro ampliar el rollout';
      formula.textContent = 'error combinado = (estable% · ' + esNum(stableErr) + ' + canary% · ' + esNum(canaryErr) + ') / 100  ·  dispara el rollback cuando el error de canary > SLA';
    };
    var grid = el('div', {}, [LF.slider(state, 'canary', 'tráfico de canary %', 0, 100, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['ROLLOUT CANARY']), el('span', {}, ['arrastra el % de canary'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un lanzamiento canary enruta una pequeña porción del tráfico a la nueva versión mientras el resto permanece en la probada. La tasa de error en el canary se vigila contra un SLA; en el momento en que lo viola, el tráfico se drena de vuelta a estable. Aquí el canary corre caliente, así que ampliar la división eleva el error combinado y mantiene el rollback armado.'])
    ]));
    state._render();
  }

  // ── trace-spans: nested spans on a timeline, expand one to see children ────
  function traceSpans(host) {
    // each span: name, start, dur (ms), depth
    var spans = [
      { name: 'handle_request', start: 0, dur: 1200, depth: 0 },
      { name: 'llm_call (plan)', start: 40, dur: 420, depth: 1 },
      { name: 'retrieval', start: 480, dur: 260, depth: 1 },
      { name: 'vector_search', start: 510, dur: 150, depth: 2 },
      { name: 'rerank', start: 670, dur: 60, depth: 2 },
      { name: 'tool_call (db)', start: 760, dur: 180, depth: 1 },
      { name: 'llm_call (answer)', start: 960, dur: 230, depth: 1 }
    ];
    var state = { expand: 1 };
    var W = 520, total = 1200;
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    state._render = function () {
      var pad = 14, x0 = 150, rowH = 24, axW = W - x0 - 18;
      var H = pad * 2 + spans.length * rowH + 10;
      var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
      function px(ms) { return x0 + ms / total * axW; }
      var sel = LF.clamp(state.expand, 0, spans.length - 1);
      var i;
      for (i = 0; i <= 4; i++) {
        var gx = px(total * i / 4);
        svg.appendChild(svgEl('line', { x1: gx, y1: pad, x2: gx, y2: H - pad, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '2 4' }));
        svg.appendChild(label(gx, H - 2, (total * i / 4) + 'ms'));
      }
      spans.forEach(function (sp, idx) {
        var y = pad + idx * rowH;
        var on = idx === sel;
        var nt = svgEl('text', { x: 8 + sp.depth * 12, y: y + rowH / 2 + 4, 'font-family': 'var(--font-mono,monospace)', 'font-size': '9.5', fill: on ? 'var(--blueprint,#3553ff)' : 'var(--ink-soft,#555)' });
        nt.appendChild(document.createTextNode(sp.name)); svg.appendChild(nt);
        svg.appendChild(svgEl('rect', { x: px(sp.start), y: y + 4, width: Math.max(2, axW * sp.dur / total), height: rowH - 10, rx: '2', fill: on ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', stroke: on ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
        if (on) { svg.appendChild(label(px(sp.start) + Math.max(2, axW * sp.dur / total) + 22, y + rowH / 2 + 4, sp.dur + 'ms', 'var(--blueprint,#3553ff)')); }
      });
      while (out.firstChild) { out.removeChild(out.firstChild); }
      out.appendChild(svg);
      out.appendChild(el('div', { style: 'margin-top:10px' }, [status]));
      out.appendChild(meta);
      var s = spans[sel];
      status.innerHTML = s.dur + ' <small>ms · ' + s.name + '</small>';
      meta.textContent = 'el span comienza en ' + s.start + 'ms, corre ' + s.dur + 'ms, profundidad ' + s.depth + '  ·  traza total ' + total + 'ms (un span raíz, sus hijos anidados por indentación)';
    };
    var out = el('div', { class: 'lf-out' });
    var grid = el('div', {}, [LF.slider(state, 'expand', 'inspeccionar span', 0, spans.length - 1, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['SPANS DE TRAZA']), el('span', {}, ['arrastra para inspeccionar'])]),
      el('div', { class: 'lf-body' }, [grid, out]),
      el('div', { class: 'lf-cap' }, ['Una traza distribuida es un árbol de spans desplegado en una línea de tiempo. El span raíz cubre toda la solicitud; los spans hijos de cada llamada LLM, recuperación, y llamada a herramienta se anidan dentro de él por hora de inicio y duración. Leer el gantt muestra dónde fue la latencia realmente, que es la primera pregunta que hace cada incidente de producción.'])
    ]));
    state._render();
  }

  LF.register({
    'task-decomposition': taskDecomposition,
    'reflection-loop': reflectionLoop,
    'memory-consolidation': memoryConsolidation,
    'world-model-rollout': worldModelRollout,
    'autonomy-oversight': autonomyOversight,
    'pass-at-k': passAtK,
    'eval-harness-matrix': evalHarnessMatrix,
    'canary-rollout': canaryRollout,
    'trace-spans': traceSpans
  });
})();
