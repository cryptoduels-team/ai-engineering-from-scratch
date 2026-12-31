/* figures-agents2.js - interactive lesson figures for advanced agent
   engineering and multi-agent coordination. Loads after lesson-figures.js
   and registers through window.LF. No deps, ES5, theme via CSS vars.
   Authoring: a ```figure block naming one of the widgets below. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  function arrowDefs() {
    var marker = svgEl('marker', { id: 'lf-a2-arrow', viewBox: '0 0 8 8', refX: '7', refY: '4', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' }, [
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
    return svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.4', 'marker-end': 'url(#lf-a2-arrow)', 'stroke-dasharray': dash || '' });
  }
  function label(x, y, txt, fill, size) {
    var t = svgEl('text', { x: x, y: y, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': size || '10', fill: fill || 'var(--ink-mute,#777)' });
    t.appendChild(document.createTextNode(txt));
    return t;
  }

  // -- rewoo-plan: plan all tool calls up front, then execute, vs ReAct -------
  function rewooPlan(host) {
    var state = { steps: 4 };
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var n = state.steps;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(arrowDefs());
      var i;
      // ReWOO row: one planner, then a worker runs the whole plan
      svg.appendChild(label(W / 2, 16, 'ReWOO: planear una vez, luego ejecutar', 'var(--blueprint,#3553ff)', '11'));
      svg.appendChild(box(18, 30, 90, 34, 'PLANIFICADOR', true));
      var plX = 130;
      for (i = 0; i < n; i++) {
        var bx = plX + i * ((W - plX - 18) / n);
        svg.appendChild(box(bx, 30, (W - plX - 18) / n - 8, 34, 'llamada ' + (i + 1), false));
        if (i === 0) { svg.appendChild(arrow(108, 47, bx, 47)); }
        else { svg.appendChild(arrow(bx - 8, 47, bx, 47)); }
      }
      // ReAct row: interleaved think/act/observe, one LLM call per action
      svg.appendChild(label(W / 2, 120, 'ReAct: intercalar una llamada al modelo por paso', 'var(--warn,#b8870f)', '11'));
      var rx = 18, ry = 134;
      for (i = 0; i < n; i++) {
        svg.appendChild(box(rx, ry, 58, 30, 'LLM', false));
        svg.appendChild(arrow(rx + 58, ry + 15, rx + 78, ry + 15));
        svg.appendChild(box(rx + 78, ry, 42, 30, 'actuar', false));
        if (i < n - 1) { svg.appendChild(arrow(rx + 120, ry + 15, rx + 138, ry + 15)); }
        rx += 138;
        if (rx > W - 120) { rx = 18; ry += 40; }
      }
      var rewooCalls = 1;
      var reactCalls = n;
      meta.textContent = 'ReWOO usa ' + rewooCalls + ' llamada de planeación para ' + n + ' herramientas; ReAct usa ' + reactCalls + ' llamadas al modelo, una antes de cada herramienta';
      formula.textContent = 'llamadas al modelo de ReWOO = 1 (plan) + 1 (resolver) = 2  vs  llamadas al modelo de ReAct = ' + n + '  ->  2 total vs ' + n + ', pero ReWOO carga el contexto al inicio una vez';
    };
    var grid = el('div', {}, [LF.slider(state, 'steps', 'llamadas a herramientas en el plan', 2, 6, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['REWOO PLAN-EJECUCIÓN']), el('span', {}, ['arrastra el tamaño del plan'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['ReWOO separa el razonamiento de la observación. Un planificador escribe la cadena completa de llamadas a herramientas en una pasada, luego un trabajador las ejecuta sin volver a llamar al modelo entre pasos. ReAct en cambio invoca al modelo antes de cada acción, releyendo toda la trayectoria creciente cada vez, lo que cuesta más tokens conforme la ejecución se alarga.'])
    ]));
    state._render();
  }

  // -- tree-of-thoughts: branching reasoning tree, beam keeps the best path ---
  function treeOfThoughts(host) {
    var state = { breadth: 3, depth: 3, beam: 2 };
    var W = 520, H = 250, PAD = 22;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // deterministic pseudo-score from level and index
    function score(level, idx) {
      var v = Math.sin((level + 1) * 12.9898 + (idx + 1) * 78.233) * 43758.5453;
      return v - Math.floor(v);
    }
    state._render = function () {
      var b = state.breadth, depth = state.depth, beam = Math.min(state.beam, b);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var rowH = (H - 2 * PAD) / depth;
      var level, kept = [{ x: W / 2, idx: 0 }];
      svg.appendChild(svgEl('circle', { cx: W / 2, cy: PAD, r: '6', fill: 'var(--blueprint,#3553ff)' }));
      var lastBest = null, totalNodes = 1;
      for (level = 1; level <= depth; level++) {
        var children = [], parentRow = kept, y = PAD + rowH * level;
        var slot = 0, totalSlots = parentRow.length * b;
        parentRow.forEach(function (p, pi) {
          var k;
          for (k = 0; k < b; k++) {
            var x = (W) * (slot + 1) / (totalSlots + 1);
            var s = score(level, slot);
            children.push({ x: x, y: y, idx: slot, s: s, px: p.x });
            slot++;
            totalNodes++;
          }
        });
        // pick beam best children by score
        var ranked = children.slice().sort(function (a, c) { return c.s - a.s; });
        var keepSet = {};
        var m; for (m = 0; m < beam && m < ranked.length; m++) { keepSet[ranked[m].idx] = true; }
        children.forEach(function (c) {
          var on = !!keepSet[c.idx];
          svg.appendChild(svgEl('line', { x1: c.px, y1: PAD + rowH * (level - 1) + 6, x2: c.x, y2: c.y - 6, stroke: on ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ddd)', 'stroke-width': on ? '1.4' : '0.8', opacity: on ? '0.9' : '0.5' }));
          svg.appendChild(svgEl('circle', { cx: c.x, cy: c.y, r: on ? '6' : '4', fill: on ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1' }));
        });
        kept = children.filter(function (c) { return keepSet[c.idx]; }).map(function (c) { return { x: c.x, idx: c.idx }; });
        lastBest = ranked[0];
      }
      var explored = totalNodes - 1;
      meta.textContent = explored + ' pensamientos explorados en ' + depth + ' niveles  ·  beam conserva los ' + Math.min(state.beam, b) + ' mejores por nivel (azul), poda el resto';
      formula.textContent = 'anchura ' + b + ' x profundidad ' + depth + ' = hasta ' + Math.pow(b, depth) + ' hojas; la búsqueda beam limita el frente a ' + Math.min(state.beam, b) + ' para mantenerse manejable';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.slider(state, 'breadth', 'anchura (pensamientos por nodo)', 2, 4, 1),
      LF.slider(state, 'depth', 'profundidad (pasos de razonamiento)', 1, 4, 1),
      LF.slider(state, 'beam', 'anchura de beam conservada', 1, 4, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['TREE OF THOUGHTS']), el('span', {}, ['arrastra la anchura y la profundidad'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Tree of Thoughts convierte una cadena única en una búsqueda. En cada paso el modelo propone varios pensamientos candidatos; un puntuador los ordena y un beam conserva solo los mejores para expandir. Podar las ramas débiles es lo que hace asequible el árbol exponencial mientras permite al agente retroceder de una línea de razonamiento mala.'])
    ]));
    state._render();
  }

  // -- self-refine: critique-and-revise loop, quality climbs then plateaus ----
  function selfRefine(host) {
    var state = { iters: 3 };
    var W = 520, H = 210, PAD = 34, IMAX = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // quality(0)=52, gains shrink geometrically toward a ceiling of 94
    function quality(k) { return 94 - 42 * Math.pow(0.62, k); }
    function px(k) { return PAD + k / IMAX * (W - 2 * PAD); }
    function py(q) { return H - PAD - (q - 40) / 60 * (H - 2 * PAD); }
    state._render = function () {
      var n = state.iters;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(94), x2: W - PAD, y2: py(94), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(label(W - PAD - 30, py(94) - 6, 'techo', 'var(--ink-mute,#777)', '9'));
      var d = '', k;
      for (k = 0; k <= IMAX; k++) { d += (k ? 'L' : 'M') + px(k).toFixed(1) + ' ' + py(quality(k)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
      for (k = 0; k <= n; k++) {
        svg.appendChild(svgEl('circle', { cx: px(k), cy: py(quality(k)), r: k === n ? '5' : '3.5', fill: 'var(--blueprint,#3553ff)' }));
      }
      var q = quality(n), gain = quality(n) - quality(n - 1 < 0 ? 0 : n - 1);
      num.innerHTML = esNum(q.toFixed(1)) + ' <small>/ 100 calidad</small>';
      meta.textContent = n === 0 ? 'primer borrador, aún sin autocrítica'
        : 'la iteración ' + n + ' ganó +' + (n >= 1 ? esNum((quality(n) - quality(n - 1)).toFixed(1)) : '0') + ' puntos  ·  ' + (n >= 4 ? 'los rendimientos se aplanaron, deja de refinar' : 'aún mejora');
      formula.textContent = 'cada pasada: critica la propia salida -> revisa.  gain_k = techo - borrador se reduce geométricamente, así que la calidad se aplana';
    };
    var grid = el('div', {}, [LF.slider(state, 'iters', 'iteraciones de refinamiento', 0, IMAX, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['SELF-REFINE']), el('span', {}, ['arrastra las iteraciones'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Self-Refine tiene a un modelo escribir una respuesta, criticar su propio trabajo y revisar, devolviendo la salida como entrada. Las primeras pasadas atrapan los defectos obvios y ganan más; las posteriores encuentran menos que corregir, así que la calidad sube hacia un techo y se aplana. La destreza es saber cuándo las iteraciones extra dejan de pagar sus tokens.'])
    ]));
    state._render();
  }

  // -- memory-blocks: fixed core memory + unbounded archival, paging in/out ---
  function memoryBlocks(host) {
    var state = { paged: 3 };
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var CORE = 4; // fixed core slots
    var archival = ['specs de proyecto', 'nota de claves api', 'prefs de usuario', 'bug pasado', 'doc de diseño', 'log de reuniones', 'esquema v2', 'lista de tareas'];
    state._render = function () {
      var paged = state.paged;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(arrowDefs());
      // context window column (core memory, fixed)
      svg.appendChild(label(110, 18, 'ventana de contexto', 'var(--blueprint,#3553ff)', '11'));
      var cy = 30, slot;
      for (slot = 0; slot < CORE; slot++) {
        var filled = slot < paged;
        svg.appendChild(box(40, cy, 140, 38, filled ? archival[slot] : 'espacio libre', filled));
        cy += 46;
      }
      // archival store (unbounded)
      svg.appendChild(label(400, 18, 'almacén de archivo (ilimitado)', 'var(--ink-mute,#777)', '11'));
      var ax = 320, ay = 30, j;
      for (j = 0; j < archival.length; j++) {
        var inCtx = j < paged;
        var col = j % 2, row = Math.floor(j / 2);
        svg.appendChild(box(ax + col * 100, ay + row * 46, 92, 38, archival[j].split(' ')[0], false));
        if (inCtx) {
          svg.appendChild(svgEl('rect', { x: ax + col * 100, y: ay + row * 46, width: 92, height: 38, rx: '4', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.5', 'stroke-dasharray': '3 2' }));
        }
      }
      svg.appendChild(arrow(186, 120, 314, 120, '5 4'));
      svg.appendChild(label(250, 112, 'paginar dentro / fuera', 'var(--ink-soft,#555)', '9'));
      meta.textContent = paged + ' de ' + CORE + ' ranuras núcleo llenas  ·  ' + (archival.length - paged) + ' elementos quedan en archivo hasta recuperarse (contorno = actualmente dentro)';
      formula.textContent = 'la memoria núcleo es fija y siempre está en contexto; el archivo es ilimitado en disco.  el agente pagina elementos relevantes hacia dentro y desaloja los obsoletos para respetar la ventana';
    };
    var grid = el('div', {}, [LF.slider(state, 'paged', 'elementos dentro del núcleo', 0, 4, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['BLOQUES DE MEMORIA']), el('span', {}, ['arrastra lo que está dentro'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La memoria estructurada del agente separa un bloque núcleo fijo que siempre está en la ventana de contexto de un almacén de archivo ilimitado en disco. El agente lee y escribe su propia memoria: cuando el núcleo se llena, resume o desaloja los elementos menos relevantes al archivo y paginar de vuelta otros bajo demanda. Así el agente conserva un historial aparentemente ilimitado dentro de una ventana finita.'])
    ]));
    state._render();
  }

  // -- voyager-skills: skill library grows, later tasks compose old skills ----
  function voyagerSkills(host) {
    var state = { episodes: 4 };
    var W = 520, H = 230, PAD = 22;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // each episode adds skills; later episodes reuse some prior skills
    var newPerEp = [2, 2, 1, 2, 1, 1, 1, 1];
    var reusePerEp = [0, 1, 2, 2, 3, 3, 4, 4];
    state._render = function () {
      var ep = state.episodes;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var libSize = 0, reusedTotal = 0, i;
      for (i = 0; i < ep; i++) { libSize += newPerEp[i]; reusedTotal += reusePerEp[i]; }
      // growth bars: library size after each episode
      var maxLib = 0, cum = 0, sizes = [];
      for (i = 0; i < 8; i++) { cum += newPerEp[i]; sizes.push(cum); if (cum > maxLib) maxLib = cum; }
      var bw = (W - 2 * PAD) / 8;
      for (i = 0; i < 8; i++) {
        var active = i < ep;
        var h = sizes[i] / maxLib * (H - 2 * PAD - 30);
        svg.appendChild(svgEl('rect', { x: PAD + i * bw + 4, y: H - PAD - h, width: bw - 8, height: h, fill: active ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
        if (active) { svg.appendChild(label(PAD + i * bw + bw / 2, H - PAD - h - 5, String(sizes[i]), 'var(--blueprint,#3553ff)', '10')); }
        svg.appendChild(label(PAD + i * bw + bw / 2, H - PAD + 14, 'ep' + (i + 1), 'var(--ink-mute,#777)', '9'));
      }
      svg.appendChild(label(W / 2, 16, 'skills en la biblioteca tras cada episodio', 'var(--ink-soft,#555)', '11'));
      meta.textContent = 'episodio ' + ep + ': la biblioteca guarda ' + libSize + ' skills reutilizables  ·  esta corrida reusó ' + reusePerEp[ep - 1] + ' skills existentes antes de escribir nuevas';
      formula.textContent = 'cada tarea resuelta se destila en una skill con nombre y reutilizable.  las tareas posteriores se resuelven componiendo skills ya en la biblioteca, así que la curva se acumula';
    };
    var grid = el('div', {}, [LF.slider(state, 'episodes', 'episodios completados', 1, 8, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['BIBLIOTECA DE SKILLS VOYAGER']), el('span', {}, ['arrastra los episodios'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un agente de por vida convierte cada tarea resuelta en una skill con nombre y reutilizable y la almacena. Conforme se acumulan episodios, la biblioteca crece, y las tareas posteriores se resuelven más rápido componiendo skills ya en el estante en vez de empezar de cero. La capacidad se acumula: cada éxito abarata el siguiente problema.'])
    ]));
    state._render();
  }

  // -- langgraph-state: state machine of nodes, conditional edges, step through
  function langgraphState(host) {
    var state = { step: 0 };
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var stateOut = el('div', { class: 'lf-formula' });
    // nodes laid out; a deterministic walk visits them, updating a state object
    var nodes = [
      { x: 210, y: 24, w: 100, label: 'START' },
      { x: 70, y: 96, w: 110, label: 'retrieve' },
      { x: 340, y: 96, w: 110, label: 'generate' },
      { x: 210, y: 168, w: 120, label: 'grade' },
      { x: 40, y: 168, w: 90, label: 'rewrite' }
    ];
    // walk: START -> retrieve -> generate -> grade -> (rewrite) -> generate -> grade -> END
    var walk = [0, 1, 2, 3, 4, 2, 3];
    var updates = [
      { key: 'query', val: '"how to deploy"' },
      { key: 'docs', val: '[d1, d2, d3]' },
      { key: 'draft', val: '"run locally ..."' },
      { key: 'grade', val: 'fail (off-topic)' },
      { key: 'query', val: '"deploy a container"' },
      { key: 'draft', val: '"push image, deploy service"' },
      { key: 'grade', val: 'pass' }
    ];
    state._render = function () {
      var s = Math.min(state.step, walk.length - 1);
      var cur = walk[s];
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(arrowDefs());
      // static edges
      function center(i) { return { x: nodes[i].x + nodes[i].w / 2, y: nodes[i].y + 22 }; }
      var edges = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 2]];
      edges.forEach(function (e) {
        var a = center(e[0]), b = center(e[1]);
        svg.appendChild(arrow(a.x, a.y + 18, b.x, b.y - 18, e[0] === 3 ? '4 3' : ''));
      });
      var i;
      for (i = 0; i < nodes.length; i++) {
        svg.appendChild(box(nodes[i].x, nodes[i].y, nodes[i].w, 44, nodes[i].label, i === cur));
      }
      svg.appendChild(label(120, 168 - 8, 'grade=fail', 'var(--warn,#b8870f)', '9'));
      // render the state object accumulated so far
      var st = {}, j;
      for (j = 0; j <= s; j++) { st[updates[j].key] = updates[j].val; }
      while (stateOut.firstChild) stateOut.removeChild(stateOut.firstChild);
      var keys = ['query', 'docs', 'draft', 'grade'], lines = [];
      keys.forEach(function (k) { if (st[k] !== undefined) lines.push(k + ': ' + st[k]); });
      stateOut.appendChild(document.createTextNode('state = { ' + lines.join(',  ') + ' }'));
      meta.textContent = 'paso ' + (s + 1) + ' de ' + walk.length + ': el nodo "' + nodes[cur].label + '" corrió  ·  ' + (walk[s] === 4 ? 'la calificación falló, la arista condicional regresa a rewrite' : nodes[cur].label === 'grade' ? 'una arista condicional depende de la calificación' : 'objeto de estado actualizado y pasado al siguiente nodo');
    };
    var grid = el('div', {}, [LF.slider(state, 'step', 'avanza por el grafo', 0, 6, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['GRAFO CON ESTADO']), el('span', {}, ['arrastra para avanzar'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [stateOut]), meta])]),
      el('div', { class: 'lf-cap' }, ['Un grafo con estado modela un agente como nodos conectados por aristas, hilando un objeto de estado compartido por cada nodo. Cada nodo lee el estado, hace su trabajo y escribe de vuelta. Las aristas condicionales ramifican según el estado, así que una calificación fallida puede regresar a rewrite en vez de terminar. El grafo hace explícito el flujo de control y el estado es inspeccionable en cada paso.'])
    ]));
    state._render();
  }

  // -- multi-agent-debate: two agents converge over rounds, accuracy vs rounds
  function multiAgentDebate(host) {
    var state = { rounds: 3 };
    var W = 520, H = 240, PAD = 30;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var RMAX = 6;
    // two answer estimates start apart and pull toward a shared answer (0.5)
    var TRUTH = 0.5;
    function posA(r) { return TRUTH + (0.28) * Math.pow(0.55, r); }
    function posB(r) { return TRUTH - (0.34) * Math.pow(0.55, r); }
    // accuracy rises as the gap closes, with diminishing returns
    function acc(r) { return 62 + 32 * (1 - Math.pow(0.55, r)); }
    function px(r) { return PAD + r / RMAX * (W - 2 * PAD - 40); }
    function py(p) { return PAD + (1 - p) * (H - 2 * PAD); }
    state._render = function () {
      var n = state.rounds;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      // shared-answer line
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(TRUTH), x2: W - PAD - 40, y2: py(TRUTH), stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(label(W - PAD - 18, py(TRUTH) + 3, 'respuesta', 'var(--ink-mute,#777)', '9'));
      function track(fn, st) {
        var d = '', r; for (r = 0; r <= RMAX; r++) { d += (r ? 'L' : 'M') + px(r).toFixed(1) + ' ' + py(fn(r)).toFixed(1) + ' '; }
        svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: st, 'stroke-width': '1.4', 'stroke-dasharray': '4 3', opacity: '0.5' }));
      }
      track(posA, 'var(--blueprint,#3553ff)');
      track(posB, 'var(--warn,#b8870f)');
      var r;
      for (r = 0; r <= n; r++) {
        svg.appendChild(svgEl('circle', { cx: px(r), cy: py(posA(r)), r: r === n ? '5' : '3', fill: 'var(--blueprint,#3553ff)' }));
        svg.appendChild(svgEl('circle', { cx: px(r), cy: py(posB(r)), r: r === n ? '5' : '3', fill: 'var(--warn,#b8870f)' }));
      }
      svg.appendChild(label(PAD + 20, py(posA(0)) - 8, 'agente A', 'var(--blueprint,#3553ff)', '9'));
      svg.appendChild(label(PAD + 20, py(posB(0)) + 14, 'agente B', 'var(--warn,#b8870f)', '9'));
      var gap = Math.abs(posA(n) - posB(n));
      num.innerHTML = acc(n).toFixed(0) + ' <small>% de exactitud</small>';
      meta.textContent = 'ronda ' + n + ': las posiciones difieren por ' + (gap * 100).toFixed(0) + ' puntos  ·  ' + (gap < 0.06 ? 'los agentes han convergido' : n >= 4 ? 'las ganancias se aplanaron, rondas extra rara vez ayudan' : 'aún convergiendo');
      formula.textContent = 'en cada ronda, los agentes leen la transcripción del otro y actualizan.  la convergencia es geométrica, así que la exactitud sube con rendimientos decrecientes';
    };
    var grid = el('div', {}, [LF.slider(state, 'rounds', 'rondas de debate', 0, RMAX, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['DEBATE MULTIAGENTE']), el('span', {}, ['arrastra las rondas'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['En el debate, varios agentes responden de forma independiente, luego leen las transcripciones mutuas y revisan a través de rondas. El desacuerdo obliga a cada uno a defender o corregir su razonamiento, y las posiciones usualmente convergen hacia una mejor respuesta compartida. La primera o dos rondas capturan la mayor ganancia de exactitud; más allá los agentes coinciden y las rondas extra queman tokens.'])
    ]));
    state._render();
  }

  // -- orchestration-pattern: supervisor | swarm | hierarchical topologies ----
  function orchestrationPattern(host) {
    var state = { pat: 'supervisor' };
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var N = 5;
    function dot(x, y, on) { return svgEl('circle', { cx: x, cy: y, r: on ? '10' : '8', fill: on ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var edges = 0, i, j;
      if (state.pat === 'supervisor') {
        var sx = W / 2, sy = 40;
        var workers = [], k;
        for (k = 0; k < N; k++) { workers.push({ x: (W) * (k + 1) / (N + 1), y: 170 }); }
        for (k = 0; k < N; k++) {
          svg.appendChild(svgEl('line', { x1: sx, y1: sy + 10, x2: workers[k].x, y2: workers[k].y - 10, stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.2' }));
          edges++;
        }
        svg.appendChild(dot(sx, sy, true));
        for (k = 0; k < N; k++) { svg.appendChild(dot(workers[k].x, workers[k].y, false)); }
        svg.appendChild(label(sx, sy - 16, 'supervisor', 'var(--blueprint,#3553ff)', '10'));
        formula.textContent = 'un supervisor enruta a N trabajadores: ' + N + ' aristas, O(N).  planeación central, punto único de control y de fallo';
      } else if (state.pat === 'swarm') {
        var pts = [], a;
        for (i = 0; i < N; i++) { a = -Math.PI / 2 + 2 * Math.PI * i / N; pts.push({ x: W / 2 + 80 * Math.cos(a), y: 110 + 70 * Math.sin(a) }); }
        for (i = 0; i < N; i++) { for (j = i + 1; j < N; j++) {
          svg.appendChild(svgEl('line', { x1: pts[i].x, y1: pts[i].y, x2: pts[j].x, y2: pts[j].y, stroke: 'var(--warn,#b8870f)', 'stroke-width': '0.8', opacity: '0.55' }));
          edges++;
        } }
        for (i = 0; i < N; i++) { svg.appendChild(dot(pts[i].x, pts[i].y, false)); }
        formula.textContent = 'los pares se traspasan directamente: ' + edges + ' aristas, O(N^2).  sin cuello de botella central, pero el costo de coordinación crece rápido';
      } else {
        // hierarchical: root -> 2 mids -> leaves
        var rootX = W / 2, rootY = 30;
        var mids = [{ x: W / 3, y: 110 }, { x: 2 * W / 3, y: 110 }];
        svg.appendChild(dot(rootX, rootY, true));
        mids.forEach(function (m, mi) {
          svg.appendChild(svgEl('line', { x1: rootX, y1: rootY + 10, x2: m.x, y2: m.y - 10, stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.2' }));
          edges++;
          var li;
          for (li = 0; li < 2; li++) {
            var lx = m.x - 40 + li * 80, ly = 190;
            svg.appendChild(svgEl('line', { x1: m.x, y1: m.y + 10, x2: lx, y2: ly - 10, stroke: 'var(--ink-soft,#555)', 'stroke-width': '1' }));
            edges++;
            svg.appendChild(dot(lx, ly, false));
          }
          svg.appendChild(dot(m.x, m.y, false));
        });
        svg.appendChild(label(rootX, rootY - 14, 'raíz', 'var(--blueprint,#3553ff)', '10'));
        formula.textContent = 'árbol de supervisores: ' + edges + ' aristas, fan-out limitado por profundidad.  la delegación escala pero añade latencia por capa';
      }
      meta.textContent = 'patrón "' + (state.pat === 'hierarchical' ? 'jerárquico' : state.pat === 'swarm' ? 'enjambre' : 'supervisor') + '"  ·  ' + edges + ' aristas de coordinación entre ' + (state.pat === 'hierarchical' ? '7' : N) + ' agentes';
    };
    var grid = el('div', {}, [LF.select(state, 'pat', 'patrón de orquestación', [
      ['supervisor', 'supervisor'], ['enjambre (par a par)', 'swarm'], ['jerárquico', 'hierarchical']
    ])]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PATRÓN DE ORQUESTACIÓN']), el('span', {}, ['elige una topología'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Las tres topologías multiagente comunes intercambian control por resiliencia. Un supervisor centraliza el ruteo en O(N) aristas pero es un punto único de fallo. Un enjambre par a par no tiene cuello de botella pero paga costo de coordinación O(N al cuadrado). Una jerarquía delega por capas de supervisores, escalando el fan-out al precio de latencia añadida por nivel. La elección correcta depende de cuánto deben hablarse los agentes.'])
    ]));
    state._render();
  }

  LF.register({
    'rewoo-plan': rewooPlan,
    'tree-of-thoughts': treeOfThoughts,
    'self-refine': selfRefine,
    'memory-blocks': memoryBlocks,
    'voyager-skills': voyagerSkills,
    'langgraph-state': langgraphState,
    'multi-agent-debate': multiAgentDebate,
    'orchestration-pattern': orchestrationPattern
  });
})();
