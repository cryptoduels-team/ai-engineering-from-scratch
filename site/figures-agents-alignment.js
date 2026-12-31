/* figures-agents-alignment.js - interactive lesson figures for agent
   engineering, multi-agent swarms, and alignment. Loads after
   lesson-figures.js and registers through window.LF. No deps, ES5, theme via
   CSS vars. Authoring: a ```figure block naming one of the widgets below. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  function arrowDefs() {
    var marker = svgEl('marker', { id: 'lf-aa-arrow', viewBox: '0 0 8 8', refX: '7', refY: '4', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' }, [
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
    return svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.4', 'marker-end': 'url(#lf-aa-arrow)', 'stroke-dasharray': dash || '' });
  }

  // ── agent-loop: persistent causal trace with evidence flowing into context ─
  function agentLoop(host) {
    var state = { step: 0 };
    var W = 620, H = 330;
    var markerId = LF.uid('lf-agent-loop-arrow');
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
    var title = svgEl('title', { id: LF.uid('lf-agent-loop-title') });
    title.appendChild(document.createTextNode('Traza causal del bucle de agent de doce pasos'));
    var desc = svgEl('desc', { id: LF.uid('lf-agent-loop-desc') });
    desc.appendChild(document.createTextNode('Un bucle persistente de Pensar, Actuar, Tool, Observar y Contexto. El paso seleccionado resalta el nodo activo, la arista causal, y la evidencia acumulada.'));
    svg.setAttribute('aria-labelledby', title.id + ' ' + desc.id);
    svg.appendChild(title);
    svg.appendChild(desc);
    svg.appendChild(svgEl('defs', {}, [
      svgEl('marker', { id: markerId, viewBox: '0 0 8 8', refX: '7', refY: '4', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' }, [
        svgEl('path', { d: 'M0 0 L8 4 L0 8 z', fill: 'context-stroke' })
      ])
    ]));
    var meta = el('div', { class: 'lf-meta', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    var nodes = [
      { id: 'think', x: 28, y: 34, w: 112, label: 'PENSAR' },
      { id: 'act', x: 188, y: 34, w: 112, label: 'ACTUAR' },
      { id: 'tool', x: 348, y: 34, w: 112, label: 'HERRAMIENTA' },
      { id: 'observe', x: 444, y: 146, w: 132, label: 'OBSERVAR' },
      { id: 'context', x: 204, y: 146, w: 132, label: 'CONTEXTO' }
    ];
    var edgeSpecs = [
      { id: 'think-act', d: 'M140 56 H178' },
      { id: 'act-tool', d: 'M300 56 H338' },
      { id: 'tool-observe', d: 'M460 56 C528 56 548 102 510 136' },
      { id: 'observe-context', d: 'M444 168 H346' },
      { id: 'context-think', d: 'M204 168 C92 168 74 106 84 86' }
    ];
    var steps = [
      { node: 0, edge: -1, phase: 'Pensar', note: 'Lee el objetivo y la trayectoria, luego forma un plan.', evidence: 0, value: 'contar ciudades' },
      { node: 1, edge: 0, phase: 'Acción elegida', note: 'Selecciona search_web porque falta evidencia actual.', evidence: 1, value: 'search_web' },
      { node: 2, edge: 1, phase: 'Llamada de tool', note: 'Envía a la tool elegida sus argumentos de consulta explícitos.', evidence: 1, value: 'consulta: Tokio' },
      { node: 2, edge: 2, phase: 'Resultado de tool', note: 'La tool devuelve un resultado de población metropolitana.', evidence: 2, value: '37M área metro' },
      { node: 3, edge: 2, phase: 'Observar', note: 'Nota que la población metropolitana no responde la ciudad propiamente dicha.', evidence: 3, value: 'desajuste de alcance' },
      { node: 4, edge: 3, phase: 'Actualización de contexto', note: 'Añade el resultado y el desajuste de alcance a la trayectoria.', evidence: 4, value: 'evidencia añadida' },
      { node: 0, edge: 4, phase: 'Pensar de nuevo', note: 'Usa el contexto actualizado para refinar el siguiente plan.', evidence: 0, value: 'verificar 23 distritos' },
      { node: 1, edge: 0, phase: 'Acción elegida', note: 'Elige una búsqueda más estrecha con el alcance corregido.', evidence: 1, value: 'search_web' },
      { node: 2, edge: 1, phase: 'Llamada de tool', note: 'Solicita la población de la ciudad propiamente dicha de Tokio.', evidence: 1, value: 'consulta: 23 distritos' },
      { node: 2, edge: 2, phase: 'Resultado de tool', note: 'La tool devuelve la evidencia de población acotada al alcance.', evidence: 2, value: '14M distritos' },
      { node: 3, edge: 2, phase: 'Observar', note: 'Confirma que este resultado coincide con el alcance solicitado.', evidence: 3, value: 'alcance verificado' },
      { node: 4, edge: 3, phase: 'Actualización de contexto', note: 'Guarda la respuesta respaldada para que el siguiente pensamiento pueda terminar.', evidence: 4, value: 'lista para responder' }
    ];
    var evidenceSpecs = [
      { label: 'PLAN', x: 18 },
      { label: 'ACCIÓN', x: 138 },
      { label: 'RESULTADO', x: 258 },
      { label: 'OBSERVACIÓN', x: 378 },
      { label: 'CONTEXTO', x: 498 }
    ];
    var edgeEls = [];
    var nodeEls = [];
    var evidenceEls = [];
    var stepText = svgEl('text', {
      x: '310', y: '124', 'text-anchor': 'middle',
      'font-family': 'var(--font-mono,monospace)', 'font-size': '10',
      fill: 'var(--ink-mute,#777)'
    });

    edgeSpecs.forEach(function (edge) {
      var path = svgEl('path', {
        d: edge.d, fill: 'none', stroke: 'var(--rule-soft,#c9c9c2)', 'stroke-width': '2',
        'marker-end': 'url(#' + markerId + ')', 'data-part': 'edge-' + edge.id,
        style: 'transition:stroke 180ms var(--ease-out,cubic-bezier(.23,1,.32,1)),opacity 180ms var(--ease-out,cubic-bezier(.23,1,.32,1))'
      });
      edgeEls.push(path);
      svg.appendChild(path);
    });

    nodes.forEach(function (node) {
      var inner = svgEl('g', {
        'data-part': 'node-' + node.id,
        style: 'transform-box:fill-box;transform-origin:center;transition:transform 220ms var(--ease-out,cubic-bezier(.23,1,.32,1)),opacity 220ms var(--ease-out,cubic-bezier(.23,1,.32,1))'
      });
      var rect = svgEl('rect', {
        width: node.w, height: '44', rx: '4', fill: 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5',
        style: 'transition:fill 180ms var(--ease-out,cubic-bezier(.23,1,.32,1)),stroke 180ms var(--ease-out,cubic-bezier(.23,1,.32,1))'
      });
      var text = svgEl('text', {
        x: node.w / 2, y: '26', 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': '11', fill: 'var(--ink,#1a1a1a)',
        style: 'transition:fill 180ms var(--ease-out,cubic-bezier(.23,1,.32,1))'
      });
      text.appendChild(document.createTextNode(node.label));
      inner.appendChild(rect);
      inner.appendChild(text);
      svg.appendChild(svgEl('g', { transform: 'translate(' + node.x + ' ' + node.y + ')' }, [inner]));
      nodeEls.push({ group: inner, rect: rect, text: text });
    });

    svg.appendChild(stepText);
    svg.appendChild(svgEl('line', { x1: '18', y1: '218', x2: '602', y2: '218', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 4' }));
    var laneLabel = svgEl('text', { x: '18', y: '209', 'font-family': 'var(--font-mono,monospace)', 'font-size': '9', fill: 'var(--ink-mute,#777)', 'letter-spacing': '1.4' });
    laneLabel.appendChild(document.createTextNode('EVIDENCIA QUE ENTRA AL SIGUIENTE PENSAMIENTO'));
    svg.appendChild(laneLabel);

    evidenceSpecs.forEach(function (item, index) {
      var inner = svgEl('g', {
        'data-part': 'evidence-' + index, opacity: '0.24',
        style: 'transform-box:fill-box;transform-origin:center;transition:opacity 220ms var(--ease-out,cubic-bezier(.23,1,.32,1)),transform 220ms var(--ease-out,cubic-bezier(.23,1,.32,1))'
      });
      var rect = svgEl('rect', { width: '104', height: '62', rx: '3', fill: 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' });
      var label = svgEl('text', { x: '8', y: '17', 'font-family': 'var(--font-mono,monospace)', 'font-size': '8.5', fill: 'var(--blueprint,#3553ff)', 'letter-spacing': '1' });
      label.appendChild(document.createTextNode(item.label));
      var value = svgEl('text', { x: '8', y: '39', 'font-family': 'var(--font-mono,monospace)', 'font-size': '9.5', fill: 'var(--ink-soft,#555)' });
      value.appendChild(document.createTextNode('esperando'));
      inner.appendChild(rect);
      inner.appendChild(label);
      inner.appendChild(value);
      svg.appendChild(svgEl('g', { transform: 'translate(' + item.x + ' 236)' }, [inner]));
      evidenceEls.push({ group: inner, rect: rect, value: value });
    });

    state._render = function () {
      var current = steps[state.step];
      var i;
      for (i = 0; i < nodeEls.length; i++) {
        var activeNode = i === current.node;
        nodeEls[i].group.style.transform = activeNode ? 'translateY(-3px)' : 'translateY(0)';
        nodeEls[i].group.style.opacity = activeNode ? '1' : '0.72';
        nodeEls[i].rect.setAttribute('fill', activeNode ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)');
        nodeEls[i].rect.setAttribute('stroke', activeNode ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ddd)');
        nodeEls[i].text.setAttribute('fill', activeNode ? 'var(--bg,#fafaf5)' : 'var(--ink,#1a1a1a)');
      }
      for (i = 0; i < edgeEls.length; i++) {
        var activeEdge = i === current.edge;
        edgeEls[i].setAttribute('stroke', activeEdge ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#c9c9c2)');
        edgeEls[i].setAttribute('opacity', activeEdge ? '1' : '0.58');
      }
      var accumulated = {};
      for (i = 0; i <= state.step; i++) accumulated[steps[i].evidence] = steps[i].value;
      for (i = 0; i < evidenceEls.length; i++) {
        var visible = Object.prototype.hasOwnProperty.call(accumulated, i);
        var activeEvidence = i === current.evidence;
        evidenceEls[i].group.setAttribute('opacity', visible ? (activeEvidence ? '1' : '0.72') : '0.24');
        evidenceEls[i].group.style.transform = activeEvidence ? 'translateY(-4px)' : 'translateY(0)';
        evidenceEls[i].rect.setAttribute('stroke', activeEvidence ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ddd)');
        evidenceEls[i].value.textContent = visible ? accumulated[i] : 'esperando';
      }
      stepText.textContent = 'PASO ' + (state.step + 1) + ' DE 12  ·  ' + current.phase.toUpperCase();
      meta.textContent = current.phase + ': ' + current.note + ' El bucle se detiene solo cuando se alcanza el objetivo o se agota su presupuesto de pasos.';
    };
    var grid = el('div', {}, [LF.slider(state, 'step', 'paso causal', 0, 11, 1, function (value) { return (value + 1) + ' / 12'; })]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['BUCLE DE AGENT']), el('span', {}, ['arrastra el paso'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta])]),
      el('div', { class: 'lf-cap' }, ['Un bucle de agent es una trayectoria causal, no tres cajas rotando énfasis. Cada pensamiento elige una acción, la llamada de tool produce evidencia, la observación actualiza el contexto, y ese nuevo contexto cambia el siguiente pensamiento.'])
    ]));
    state._render();
  }

  // ── react-trace: Thought / Action / Observation rows unfold by step ────────
  function reactTrace(host) {
    var state = { step: 1 };
    var trace = [
      ['Pensamiento', 'Necesito la población actual de Tokio.'],
      ['Acción', 'search("Tokyo population 2026")'],
      ['Observación', '"Tokyo metro: about 37 million."'],
      ['Pensamiento', 'La pregunta pide la ciudad propiamente dicha, no el metro.'],
      ['Acción', 'search("Tokyo city proper population")'],
      ['Observación', '"Tokio (23 distritos): unos 14 millones."'],
      ['Pensamiento', 'Ya tengo la cifra para responder.'],
      ['Acción', 'finish("Unos 14 millones en los 23 distritos.")']
    ];
    var rows = el('div', {});
    var meta = el('div', { class: 'lf-meta' });
    function color(kind) { return kind === 'Pensamiento' ? 'var(--warn,#b8870f)' : kind === 'Acción' ? 'var(--blueprint,#3553ff)' : 'var(--ink-soft,#555)'; }
    state._render = function () {
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      var n = state.step, i;
      for (i = 0; i < n; i++) {
        var k = trace[i][0], v = trace[i][1];
        var tag = el('b', { style: 'color:' + color(k) + ';min-width:90px;display:inline-block' }, [k]);
        rows.appendChild(el('div', {
          class: 'lf-formula',
          style: 'padding:5px 8px;border-left:2px solid ' + color(k) + ';margin-top:4px;background:var(--bg-surface,#eee)'
        }, [tag, document.createTextNode(' ' + v)]));
      }
      var last = trace[n - 1][0];
      meta.textContent = n + ' de ' + trace.length + ' filas  ·  ' + (last === 'Observación' ? 'resultado de tool devuelto, el agent razonará siguiente' : last === 'Acción' && trace[n - 1][1].indexOf('finish') === 0 ? 'el agent ha producido la respuesta final' : last === 'Acción' ? 'esperando el resultado de tool' : 'razonando antes de la siguiente acción');
    };
    var grid = el('div', {}, [LF.slider(state, 'step', 'revelar hasta el paso', 1, 8, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['TRAZA REACT']), el('span', {}, ['arrastra para desplegar'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [rows, meta])]),
      el('div', { class: 'lf-cap' }, ['ReAct intercala razonamiento con acción. Cada Pensamiento decide qué hacer, cada Acción llama una tool, cada Observación realimenta el resultado. Hacer explícito el razonamiento le permite al agent recuperarse de un giro errado en vez de comprometerse con él.'])
    ]));
    state._render();
  }

  // ── tool-routing: a query maps to one registered tool by description match ─
  function toolRouting(host) {
    var tools = [
      { name: 'search_web', desc: 'encontrar hechos y eventos actuales' },
      { name: 'run_python', desc: 'calcular, analizar, transformar datos' },
      { name: 'send_email', desc: 'redactar y enviar un mensaje' },
      { name: 'query_db', desc: 'buscar filas en la base de datos' }
    ];
    var queries = [
      { text: '¿cuál es el PIB de Francia', sim: [0.91, 0.18, 0.05, 0.31] },
      { text: 'suma estos gastos', sim: [0.12, 0.88, 0.09, 0.27] },
      { text: 'dile al equipo que ya lanzamos', sim: [0.10, 0.07, 0.93, 0.06] },
      { text: 'cuántos usuarios se registraron', sim: [0.34, 0.30, 0.05, 0.86] }
    ];
    var state = { q: '0' };
    var rows = el('div', {});
    var meta = el('div', { class: 'lf-meta' });
    state._render = function () {
      var q = queries[Number(state.q)];
      var best = 0, bi = 0, i;
      for (i = 0; i < q.sim.length; i++) { if (q.sim[i] > best) { best = q.sim[i]; bi = i; } }
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      tools.forEach(function (t, idx) {
        var on = idx === bi;
        var bar = el('i'); bar.style.transform = 'scaleX(' + q.sim[idx].toFixed(3) + ')';
        if (!on) bar.style.background = 'var(--rule-soft,#ccc)';
        var lab = el('label', {}, [t.name + '  (' + t.desc + ')', el('b', {}, [on ? 'enrutada →' : q.sim[idx].toFixed(2)])]);
        if (!on) lab.style.opacity = '0.5';
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [lab, el('div', { class: 'lf-bar' }, [bar])]));
      });
      meta.textContent = 'consulta "' + q.text + '"  →  ' + tools[bi].name + '  (similitud ' + best.toFixed(2) + ' con su descripción)';
    };
    var grid = el('div', {}, [LF.select(state, 'q', 'consulta', [
      ['¿cuál es el PIB de Francia', '0'], ['suma estos gastos', '1'], ['dile al equipo que ya lanzamos', '2'], ['cuántos usuarios se registraron', '3']
    ])]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['ENRUTAMIENTO DE TOOLS']), el('span', {}, ['elige una consulta'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [rows, meta])]),
      el('div', { class: 'lf-cap' }, ['Un router puntúa la consulta contra cada descripción de tool registrada y elige la coincidencia más cercana. Los buenos nombres y descripciones de funciones no son cosméticos: son la señal que usa el router para decidir qué tool llamar.'])
    ]));
    state._render();
  }

  // ── swarm-messages: all-to-all O(N^2) vs hub/supervisor O(N) ───────────────
  function swarmMessages(host) {
    var state = { n: 6 };
    var W = 520, H = 240, R = 78;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function ring(cx, cy, n, drawHub) {
      var pts = [], i;
      for (i = 0; i < n; i++) {
        var a = -Math.PI / 2 + 2 * Math.PI * i / n;
        pts.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) });
      }
      var g = svgEl('g', {});
      if (drawHub) {
        for (i = 0; i < n; i++) {
          g.appendChild(svgEl('line', { x1: cx, y1: cy, x2: pts[i].x, y2: pts[i].y, stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1', opacity: '0.8' }));
        }
        g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: '11', fill: 'var(--blueprint,#3553ff)' }));
      } else {
        for (i = 0; i < n; i++) {
          for (var j = i + 1; j < n; j++) {
            g.appendChild(svgEl('line', { x1: pts[i].x, y1: pts[i].y, x2: pts[j].x, y2: pts[j].y, stroke: 'var(--warn,#b8870f)', 'stroke-width': '0.8', opacity: '0.5' }));
          }
        }
      }
      for (i = 0; i < n; i++) {
        g.appendChild(svgEl('circle', { cx: pts[i].x, cy: pts[i].y, r: '7', fill: 'var(--bg-surface,#eee)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }));
      }
      return g;
    }
    state._render = function () {
      var n = state.n;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(ring(140, 120, n, false));
      svg.appendChild(ring(390, 120, n, true));
      [['all-to-all', 140], ['hub / supervisor', 390]].forEach(function (p) {
        var t = svgEl('text', { x: p[1], y: 224, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': '11', fill: 'var(--ink-mute,#777)' });
        t.appendChild(document.createTextNode(p[0])); svg.appendChild(t);
      });
      var mesh = n * (n - 1);
      meta.textContent = 'all-to-all: ' + mesh + ' mensajes dirigidos (N·(N−1))  ·  hub: ' + (2 * n) + ' aristas (O(N))';
      formula.textContent = 'el costo de broadcast crece como O(N²); un supervisor concentra el tráfico en un nodo para O(N)';
    };
    var grid = el('div', {}, [LF.slider(state, 'n', 'agents N', 2, 12, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['MENSAJES DE ENJAMBRE']), el('span', {}, ['arrastra N'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Si cada agent habla con cada otro agent, el conteo de mensajes crece como N·(N−1), así que el broadcast ingenuo escala cuadráticamente. Enrutar todo el tráfico por un supervisor lo reduce a un número lineal de aristas, y por eso los sistemas grandes centralizan la coordinación.'])
    ]));
    state._render();
  }

  // ── supervisor-hierarchy: branching factor and depth → total agents ────────
  function supervisorHierarchy(host) {
    var state = { b: 3, depth: 2 };
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var b = state.b, depth = state.depth;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(arrowDefs());
      var level, levelTop = 28, rowH = (H - 56) / Math.max(1, depth), capped = false;
      var prev = [{ x: W / 2 }];
      svg.appendChild(svgEl('circle', { cx: W / 2, cy: levelTop, r: '10', fill: 'var(--blueprint,#3553ff)' }));
      for (level = 1; level <= depth; level++) {
        var count = Math.pow(b, level);
        if (count > 64) { count = 64; capped = true; }
        var y = levelTop + rowH * level;
        var cur = [];
        var k;
        for (k = 0; k < count; k++) {
          var x = (W) * (k + 1) / (count + 1);
          cur.push({ x: x });
          var parent = prev[Math.floor(k / b) % prev.length] || prev[0];
          svg.appendChild(svgEl('line', { x1: parent.x, y1: levelTop + rowH * (level - 1) + 8, x2: x, y2: y - 7, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
          svg.appendChild(svgEl('circle', { cx: x, cy: y, r: level === depth ? '6' : '8', fill: level === depth ? 'var(--bg-surface,#eee)' : 'var(--blueprint,#3553ff)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1' }));
        }
        prev = cur;
      }
      var exact = 0, lv; for (lv = 0; lv <= depth; lv++) { exact += Math.pow(b, lv); }
      meta.textContent = 'ramificación ' + b + ', profundidad ' + depth + '  →  ' + exact + ' agents en total' + (capped ? ' · el diagrama limita cada nivel a 64' : '') + ' (las hojas hacen el trabajo, los nodos internos delegan)';
      formula.textContent = b === 1
        ? 'total = Σ 1^level for level 0..depth = depth + 1 = ' + exact
        : 'total = Σ b^level for level 0..depth = (b^(depth+1) − 1) / (b − 1) = ' + exact;
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.slider(state, 'b', 'factor de ramificación b', 1, 5, 1),
      LF.slider(state, 'depth', 'profundidad', 1, 3, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['JERARQUÍA DE SUPERVISOR']), el('span', {}, ['arrastra ramificación y profundidad'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un supervisor parte una tarea entre agents worker, que pueden Supervisar a su vez. El total de agents es la suma geométrica del factor de ramificación sobre la profundidad, así que incluso un fan-out pequeño explode el conteo rápido. Mantén el árbol poco profundo.'])
    ]));
    state._render();
  }

  // ── rlhf-reward-kl: reward − beta·KL; small beta lets the policy drift ─────
  function rlhfRewardKL(host) {
    var state = { beta: 0.2 };
    var W = 520, H = 220, PAD = 34, SMAX = 200;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(s) { return PAD + s / SMAX * (W - 2 * PAD); }
    var YMAX = 1.15;
    function py(v) { return H - PAD - (v / YMAX) * (H - 2 * PAD); }
    function rawReward(s) { return 1 - Math.exp(-s / 40); }
    function kl(s) { return Math.pow(s / SMAX, 2) * 1.6; }
    state._render = function () {
      var beta = state.beta;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0), x2: W - PAD, y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      function curve(fn, st, dash) {
        var d = '', i; for (i = 0; i <= 120; i++) { var s = SMAX * i / 120; d += (i ? 'L' : 'M') + px(s).toFixed(1) + ' ' + py(fn(s)).toFixed(1) + ' '; }
        svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: st, 'stroke-width': '1.8', 'stroke-dasharray': dash || '' }));
      }
      curve(rawReward, 'var(--ink-mute,#999)', '4 3');
      curve(function (s) { return beta * kl(s); }, 'var(--warn,#b8870f)', '2 3');
      var obj = function (s) { return rawReward(s) - beta * kl(s); };
      curve(obj, 'var(--blueprint,#3553ff)');
      var best = 0, bv = -1e9, peakDrift, sStep;
      for (sStep = 0; sStep <= SMAX; sStep += 2) { var v = obj(sStep); if (v > bv) { bv = v; best = sStep; } }
      svg.appendChild(svgEl('circle', { cx: px(best), cy: py(obj(best)), r: '4.5', fill: 'var(--blueprint,#3553ff)' }));
      peakDrift = kl(best);
      var hacking = best >= SMAX - 4 && beta < 0.15;
      status.innerHTML = hacking ? 'reward hacking' : 'pico en el paso ' + best;
      meta.textContent = hacking ? 'beta demasiado pequeño: nada jala la política de vuelta, sobreoptimiza la recompensa proxy y se desvía de la referencia'
        : 'la penalización KL limita la deriva a ' + peakDrift.toFixed(2) + '; el objetivo alcanza un pico y luego decae';
      formula.textContent = 'objective = reward − β·KL(π ‖ π_ref),  β = ' + beta.toFixed(2) + '   (recompensa gris, β·KL dorado, objetivo azul)';
    };
    var grid = el('div', {}, [LF.slider(state, 'beta', 'penalización KL β', 0.02, 1.0, 0.02)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['RLHF: REWARD − β·KL']), el('span', {}, ['arrastra β'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['RLHF maximiza la recompensa menos una penalización KL que mantiene la política cerca del modelo de referencia. Cuando β es demasiado pequeño la penalización apenas muerde, así que la política persigue la recompensa proxy y se desvía, explotando fallas en el modelo de recompensa. El término KL es la correa contra el reward hacking.'])
    ]));
    state._render();
  }

  // ── dpo-margin: chosen vs rejected log-probs and the DPO loss curve ────────
  function dpoMargin(host) {
    var state = { margin: 1.0, beta: 1.0 };
    var W = 520, H = 200, PAD = 34, MMAX = 6;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }
    function loss(m, beta) { return -Math.log(sigmoid(beta * m)); }
    function px(m) { return PAD + (m + MMAX) / (2 * MMAX) * (W - 2 * PAD); }
    var LMAX = loss(-MMAX, 1.0);
    function py(l) { return H - PAD - Math.min(l, LMAX) / LMAX * (H - 2 * PAD); }
    state._render = function () {
      var m = state.margin, beta = state.beta;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: px(0), y1: PAD, x2: px(0), y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var d = '', i; for (i = 0; i <= 120; i++) { var mm = -MMAX + 2 * MMAX * i / 120; d += (i ? 'L' : 'M') + px(mm).toFixed(1) + ' ' + py(loss(mm, beta)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      svg.appendChild(svgEl('circle', { cx: px(m), cy: py(loss(m, beta)), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      num.innerHTML = loss(m, beta).toFixed(3) + ' <small>pérdida DPO</small>';
      meta.textContent = (m > 0 ? 'la elegida se clasifica por encima de la rechazada por ' + m.toFixed(2) : m < 0 ? 'la rechazada se clasifica erróneamente por encima de la elegida' : 'empate') + '  ·  P(preferir la elegida) = ' + sigmoid(beta * m).toFixed(2);
      formula.textContent = 'loss = −log σ(β·(r_chosen − r_rejected)),  margin = ' + m.toFixed(2) + ', β = ' + beta.toFixed(1) + '   ·   margen mayor → pérdida menor';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.slider(state, 'margin', 'margen de recompensa (elegida − rechazada)', -4, 4, 0.1),
      LF.slider(state, 'beta', 'β', 0.2, 3.0, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['MARGEN DPO']), el('span', {}, ['arrastra el margen'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['DPO entrena directamente sobre pares de preferencia sin un modelo de recompensa separado. La pérdida es −log σ de β por el margen de recompensa implícito entre la respuesta elegida y la rechazada. Un margen positivo mayor lleva la pérdida hacia cero; un margen negativo (la rechazada clasificada más alta) se penaliza fuertemente.'])
    ]));
    state._render();
  }

  // ── context-budget: tokens/turn × turns filling a fixed window ─────────────
  function contextBudget(host) {
    var state = { perTurn: 1200, turns: 14, windowK: 32 };
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var win = state.windowK * 1024;
      var used = state.perTurn * state.turns;
      var pct = used / win * 100;
      num.innerHTML = LF.fmtInt(used) + ' <small>/ ' + LF.fmtInt(win) + ' tokens</small>';
      bar.style.transform = 'scaleX(' + Math.min(1, pct / 100) + ')';
      barWrap.classList.toggle('over', used > win);
      var turnsToFull = Math.ceil(win / state.perTurn);
      meta.textContent = (used > win ? '⚠ la ventana se desbordó: ' : Math.round(pct) + '% llena: ')
        + (used > win ? 'los turnos viejos deben compactarse o entregarse' : 'la compactación se activa cerca del tope, alrededor del turno ' + turnsToFull);
      formula.textContent = state.perTurn + ' tokens/turn × ' + state.turns + ' turns = ' + LF.fmtInt(used) + '  ·  window ' + state.windowK + 'K = ' + LF.fmtInt(win);
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.slider(state, 'perTurn', 'tokens por turno', 200, 4000, 100),
      LF.slider(state, 'turns', 'turnos', 1, 60, 1),
      LF.slider(state, 'windowK', 'ventana de contexto (K)', 8, 200, 8)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PRESUPUESTO DE CONTEXTO']), el('span', {}, ['arrastra turnos y ventana'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Cada turno añade tokens a una ventana fija. El total acumulado sube hasta cerca del límite, donde el agent debe compactar turnos viejos en un resumen o entregarlos a un contexto nuevo. Las sesiones largas viven o mueren por gestionar este presupuesto.'])
    ]));
    state._render();
  }

  // ── guardrail-gates: ordered safety gates, one trips → blocked ─────────────
  function guardrailGates(host) {
    var state = { trip: '0' };
    var W = 604, H = 150;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var gates = ['filtro de entrada', 'comprobación de política', 'filtro de salida'];
    var notes = ['bloqueado: prompt malicioso o fuera de política rechazado antes de que el modelo corra',
      'bloqueado: la salida del modelo viola una política de uso',
      'bloqueado: contenido inseguro limpiado de la respuesta'];
    state._render = function () {
      var trip = Number(state.trip);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(arrowDefs());
      var allowed = trip === 0;
      var bw = 110, gap = 22, x0 = 18, y = 44, h = 46;
      svg.appendChild(box(x0, y, 70, h, 'petición', false));
      var prevX = x0 + 70, i;
      for (i = 0; i < 3; i++) {
        var gx = prevX + gap;
        var tripped = trip === i + 1;
        svg.appendChild(arrow(prevX, y + h / 2, gx, y + h / 2));
        svg.appendChild(box(gx, y, bw, h, gates[i], tripped));
        if (tripped) {
          var blockT = svgEl('text', { x: gx + bw / 2, y: y - 8, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': '11', fill: 'var(--warn,#b8870f)' });
          blockT.appendChild(document.createTextNode('BLOQUEO'));
          svg.appendChild(blockT);
        }
        prevX = gx + bw;
        if (tripped) { break; }
      }
      if (allowed) { svg.appendChild(arrow(prevX, y + h / 2, prevX + gap, y + h / 2)); svg.appendChild(box(prevX + gap, y, 80, h, 'permitido', false)); }
      status.innerHTML = allowed ? 'permitido' : 'bloqueado';
      meta.textContent = allowed ? 'todas las puertas pasan: la respuesta se devuelve al usuario' : notes[trip - 1];
    };
    var grid = el('div', {}, [LF.select(state, 'trip', 'qué puerta se dispara', [
      ['ninguna / todas pasan', '0'], ['filtro de entrada', '1'], ['comprobación de política', '2'], ['filtro de salida', '3']
    ])]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PUERTAS DE GUARDRAIL']), el('span', {}, ['elige una puerta'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta])]),
      el('div', { class: 'lf-cap' }, ['La seguridad corre como puertas ordenadas: un filtro de entrada antes del modelo, una comprobación de política sobre la petición, y un filtro de salida sobre la respuesta. La primera puerta que se dispara bloquea la petición, así que los prompts inseguros nunca llegan al modelo y las salidas inseguras nunca llegan al usuario.'])
    ]));
    state._render();
  }

  LF.register({
    'agent-loop': agentLoop,
    'react-trace': reactTrace,
    'tool-routing': toolRouting,
    'swarm-messages': swarmMessages,
    'supervisor-hierarchy': supervisorHierarchy,
    'rlhf-reward-kl': rlhfRewardKL,
    'dpo-margin': dpoMargin,
    'context-budget': contextBudget,
    'guardrail-gates': guardrailGates
  });
})();
