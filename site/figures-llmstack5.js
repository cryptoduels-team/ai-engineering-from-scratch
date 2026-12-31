/* figures-llmstack5.js: SMIL-animated lesson figures for Phase 10 (LLMs from
   scratch), Phase 11 (LLM engineering) and Phase 12 (multimodal AI).
   Loads after lesson-figures.js and registers through window.LF.register.
   Vanilla ES5, no deps, theme via CSS vars. Each figure is a self-driving
   animated SVG (SMIL only, no JS loops driving frames). Authoring:
       ```figure
       l5-data-pipeline
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  var BP = 'var(--blueprint,#3553ff)';
  var INK = 'var(--ink,#1a1a1a)';
  var SOFT = 'var(--ink-soft,#555)';
  var MUTE = 'var(--ink-mute,#777)';
  var RULE = 'var(--rule-soft,#ddd)';
  var SURF = 'var(--bg-surface,#eee)';
  var WARN = 'var(--warn,#b8870f)';
  var MONO = 'var(--font-mono,monospace)';
  var EASE = '0.23 1 0.32 1';

  function anim(attr, vals, dur, extra) {
    var a = { attributeName: attr, values: vals, dur: dur, repeatCount: 'indefinite' };
    if (extra) { for (var k in extra) { a[k] = extra[k]; } }
    return svgEl('animate', a);
  }
  function txt(x, y, s, size, fill, anchor) {
    var a = { x: x, y: y, 'font-family': MONO, 'font-size': size, fill: fill };
    if (anchor) { a['text-anchor'] = anchor; }
    var t = svgEl('text', a);
    t.appendChild(document.createTextNode(s));
    return t;
  }
  function box(x, y, w, h, stroke, fill, sw) {
    return svgEl('rect', { x: x, y: y, width: w, height: h, rx: 4, fill: fill || 'none', stroke: stroke, 'stroke-width': sw || 1.3 });
  }
  // One-shot mount entry: fade in from opacity 0 while growing 95% -> 100%
  // about the figure center (cx, cy). Runs once, then the loops take over.
  function entry(g, cx, cy) {
    var common = { dur: '0.7s', begin: '0s', fill: 'freeze', repeatCount: '1', calcMode: 'spline', keyTimes: '0;1', keySplines: EASE };
    g.setAttribute('opacity', '0');
    var o = { attributeName: 'opacity', values: '0;1' }, k;
    for (k in common) { o[k] = common[k]; }
    g.appendChild(svgEl('animate', o));
    var t = { attributeName: 'transform', type: 'translate', values: (cx * 0.05).toFixed(1) + ' ' + (cy * 0.05).toFixed(1) + ';0 0' };
    for (k in common) { t[k] = common[k]; }
    g.appendChild(svgEl('animateTransform', t));
    var s = { attributeName: 'transform', type: 'scale', values: '0.95;1', additive: 'sum' };
    for (k in common) { s[k] = common[k]; }
    g.appendChild(svgEl('animateTransform', s));
    return g;
  }
  function card(host, label, sub, svg, cap) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [sub])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, [cap])
    ]));
  }

  // ── l5-data-pipeline: docs stream through filters, only survivors batch ──
  function dataPipeline(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 230' });
    var g = svgEl('g');
    g.appendChild(svgEl('line', { x1: 24, y1: 84, x2: 470, y2: 84, stroke: RULE, 'stroke-width': 1 }));
    var i;
    for (i = 0; i < 3; i++) {
      g.appendChild(svgEl('rect', { x: 22, y: 63 + i * 9, width: 44, height: 7, fill: SURF, stroke: MUTE, 'stroke-width': 0.8 }));
    }
    g.appendChild(txt(44, 110, 'texto crudo', 9, MUTE, 'middle'));
    var names = ['dedup', 'calidad', 'pack'];
    for (i = 0; i < 3; i++) {
      var sx = 110 + i * 100;
      g.appendChild(box(sx, 52, 72, 44, BP));
      g.appendChild(txt(sx + 36, 67, names[i], 10, BP, 'middle'));
    }
    g.appendChild(txt(146, 150, 'duplicado', 8.5, WARN, 'middle'));
    g.appendChild(txt(246, 150, 'baja calidad', 8.5, WARN, 'middle'));
    for (i = 0; i < 6; i++) {
      var bx = 420 + (i % 2) * 30, by = 52 + Math.floor(i / 2) * 17;
      var cell = svgEl('rect', { x: bx, y: by, width: 26, height: 13, fill: BP, opacity: 0 });
      var at = 0.56 + i * 0.055;
      cell.appendChild(anim('opacity', '0;0;0.85;0.85;0', '5s', { keyTimes: '0;' + at.toFixed(3) + ';' + (at + 0.04).toFixed(3) + ';0.94;1' }));
      g.appendChild(cell);
    }
    g.appendChild(txt(448, 118, 'lotes', 8.5, SOFT, 'middle'));
    function doc(path, begin, fill, opVals, opTimes, kp, kt) {
      var c = svgEl('circle', { r: 4.5, fill: fill, opacity: 0 });
      var m = { dur: '5s', repeatCount: 'indefinite', path: path, begin: begin, calcMode: 'linear', keyPoints: kp, keyTimes: kt };
      c.appendChild(svgEl('animateMotion', m));
      c.appendChild(anim('opacity', opVals, '5s', { begin: begin, keyTimes: opTimes }));
      g.appendChild(c);
    }
    doc('M 44 84 L 432 84', '0s', BP, '0;1;1;0;0', '0;0.05;0.5;0.58;1', '0;1;1', '0;0.52;1');
    doc('M 44 84 L 146 84 L 146 132', '0.35s', MUTE, '0;1;1;0;0', '0;0.05;0.32;0.44;1', '0;0.65;1;1', '0;0.3;0.42;1');
    doc('M 44 84 L 246 84 L 246 132', '0.7s', MUTE, '0;1;1;0;0', '0;0.05;0.4;0.52;1', '0;0.786;1;1', '0;0.38;0.5;1');
    entry(g, 260, 115);
    svg.appendChild(g);
    card(host, 'PIPELINE DE DATOS DE PREENTRENAMIENTO', 'filtra, empaqueta, mantiene la GPU alimentada', svg,
      'Terabytes de texto crudo fluyen por filtros de deduplicación y calidad antes de ser empaquetados en secuencias de longitud fija. Solo una fracción sobrevive, y el pipeline tiene que producir lotes más rápido de lo que las GPUs los consumen, o el clúster entero espera al dataloader.');
  }

  // ── l5-spec-decode-eagle: draft proposes, one verifier pass stamps ──
  function specDecode(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 220' });
    var g = svgEl('g');
    g.appendChild(box(8, 88, 50, 26, MUTE));
    g.appendChild(txt(33, 105, 'borrador', 9, MUTE, 'middle'));
    g.appendChild(box(160, 16, 220, 26, INK, 'none', 1.4));
    g.appendChild(txt(270, 33, 'verifier: una pasada forward', 9.5, INK, 'middle'));
    var sweep = svgEl('rect', { x: 66, y: 80, width: 78, height: 42, fill: BP, opacity: 0 });
    sweep.appendChild(anim('x', '66;66;320;320', '5.5s', { calcMode: 'linear', keyTimes: '0;0.28;0.52;1' }));
    sweep.appendChild(anim('opacity', '0;0;0.16;0.16;0;0', '5.5s', { keyTimes: '0;0.26;0.3;0.52;0.58;1' }));
    g.appendChild(sweep);
    var slotX = [70, 154, 238, 322];
    var appear = ['0;0.05;0.09;0.93;1', '0;0.095;0.135;0.93;1', null, null];
    var i;
    for (i = 0; i < 4; i++) {
      var gs = svgEl('g', { opacity: 0 });
      gs.appendChild(svgEl('rect', { x: slotX[i], y: 84, width: 70, height: 34, rx: 4, fill: 'none', stroke: MUTE, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }));
      gs.appendChild(txt(slotX[i] + 35, 106, 'd' + (i + 1), 10, SOFT, 'middle'));
      if (i < 2) {
        gs.appendChild(anim('opacity', '0;0;0.9;0.9;0', '5.5s', { keyTimes: appear[i] }));
      } else {
        var s0 = i === 2 ? '0.14' : '0.185', s1 = i === 2 ? '0.18' : '0.225';
        var e0 = i === 2 ? '0.56' : '0.5', e1 = i === 2 ? '0.62' : '0.56';
        gs.appendChild(anim('opacity', '0;0;0.9;0.9;0;0', '5.5s', { keyTimes: '0;' + s0 + ';' + s1 + ';' + e0 + ';' + e1 + ';1' }));
      }
      g.appendChild(gs);
    }
    var accTimes = ['0;0.34;0.38;0.93;1', '0;0.42;0.46;0.93;1'];
    for (i = 0; i < 2; i++) {
      var acc = svgEl('rect', { x: slotX[i], y: 84, width: 70, height: 34, rx: 4, fill: BP, opacity: 0 });
      acc.appendChild(anim('opacity', '0;0;0.5;0.5;0', '5.5s', { keyTimes: accTimes[i] }));
      g.appendChild(acc);
    }
    var xm = svgEl('path', { d: 'M 263 91 L 283 111 M 283 91 L 263 111', stroke: WARN, 'stroke-width': 2, fill: 'none', opacity: 0 });
    xm.appendChild(anim('opacity', '0;0;1;1;0;0', '5.5s', { keyTimes: '0;0.5;0.53;0.58;0.63;1' }));
    g.appendChild(xm);
    var fix = svgEl('g', { opacity: 0 });
    fix.appendChild(svgEl('rect', { x: 238, y: 84, width: 70, height: 34, rx: 4, fill: BP }));
    fix.appendChild(txt(273, 106, 'remuestrear', 8.5, 'var(--bg,#fafaf5)', 'middle'));
    fix.appendChild(anim('opacity', '0;0;1;1;0', '5.5s', { keyTimes: '0;0.6;0.66;0.93;1', calcMode: 'spline', keySplines: EASE + ';' + EASE + ';' + EASE + ';' + EASE }));
    g.appendChild(fix);
    g.appendChild(txt(260, 190, 'dos tokens aceptados + uno corregido de una sola pasada forward del verifier', 9, MUTE, 'middle'));
    entry(g, 260, 110);
    svg.appendChild(g);
    card(host, 'DECODIFICACIÓN ESPECULATIVA', 'borrador barato, verifica una vez', svg,
      'El draft head propone cuatro tokens baratos. Una pasada forward del verifier los puntúa a todos a la vez: el prefijo que coincide se acepta, el primer desacuerdo se rechaza y se reemplaza por una muestra de la distribución residual, y todo lo que viene después se descarta. En una aceptación completa el verifier emite un token bonus, así que una pasada del modelo grande puede rendir N+1 tokens con la distribución del verifier preservada exactamente.');
  }

  // ── l5-prod-app-paths: cache miss pays the full path, cache hit is free ──
  function prodApp(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    var g = svgEl('g');
    var stages = [[12, 62, 'solicitud', SOFT], [100, 60, 'guard', BP], [186, 60, 'caché', BP], [272, 54, 'RAG', BP], [352, 50, 'LLM', BP], [428, 78, 'responder', INK]];
    g.appendChild(svgEl('line', { x1: 74, y1: 82, x2: 428, y2: 82, stroke: RULE, 'stroke-width': 1 }));
    var i;
    for (i = 0; i < 6; i++) {
      g.appendChild(box(stages[i][0], 50, stages[i][1], 44, stages[i][3]));
      g.appendChild(txt(stages[i][0] + stages[i][1] / 2, 66, stages[i][2], 9.5, stages[i][3], 'middle'));
    }
    g.appendChild(svgEl('path', { d: 'M 216 94 C 216 150 300 150 340 150 L 400 150 C 452 150 460 120 462 98', fill: 'none', stroke: RULE, 'stroke-width': 1.2, 'stroke-dasharray': '5 4' }));
    g.appendChild(txt(310, 164, 'atajo de cache hit', 8.5, MUTE, 'middle'));
    var missTag = txt(216, 42, 'miss', 8.5, WARN, 'middle');
    missTag.setAttribute('opacity', 0);
    missTag.appendChild(anim('opacity', '0;0;1;1;0;0', '6s', { keyTimes: '0;0.12;0.16;0.3;0.36;1' }));
    g.appendChild(missTag);
    var flash = svgEl('rect', { x: 186, y: 50, width: 60, height: 44, rx: 4, fill: BP, opacity: 0 });
    flash.appendChild(anim('opacity', '0;0;0.4;0;0', '6s', { keyTimes: '0;0.58;0.62;0.68;1' }));
    g.appendChild(flash);
    var miss = svgEl('circle', { r: 4.5, fill: BP, opacity: 0 });
    miss.appendChild(svgEl('animateMotion', { dur: '6s', repeatCount: 'indefinite', path: 'M 20 82 L 460 82', calcMode: 'linear', keyPoints: '0;1;1', keyTimes: '0;0.4;1' }));
    miss.appendChild(anim('opacity', '0;1;1;0;0', '6s', { keyTimes: '0;0.04;0.4;0.47;1' }));
    g.appendChild(miss);
    var hit = svgEl('circle', { r: 4.5, fill: BP, opacity: 0 });
    hit.appendChild(svgEl('animateMotion', { dur: '6s', repeatCount: 'indefinite', path: 'M 20 82 L 216 82 L 216 94 C 216 150 320 150 400 150 C 452 150 460 120 462 100', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;0.55;0.78;1' }));
    hit.appendChild(anim('opacity', '0;0;1;1;0;0', '6s', { keyTimes: '0;0.55;0.58;0.78;0.84;1' }));
    g.appendChild(hit);
    g.appendChild(txt(60, 208, 'miss', 9, SOFT, 'end'));
    g.appendChild(txt(60, 228, 'hit', 9, SOFT, 'end'));
    g.appendChild(svgEl('rect', { x: 72, y: 198, width: 240, height: 12, fill: 'none', stroke: RULE, 'stroke-width': 1 }));
    g.appendChild(svgEl('rect', { x: 72, y: 218, width: 240, height: 12, fill: 'none', stroke: RULE, 'stroke-width': 1 }));
    var mb = svgEl('rect', { x: 72, y: 198, width: 0, height: 12, fill: WARN });
    mb.appendChild(anim('width', '0;0;220;220;0', '6s', { calcMode: 'linear', keyTimes: '0;0.08;0.4;0.94;1' }));
    g.appendChild(mb);
    var hb = svgEl('rect', { x: 72, y: 218, width: 0, height: 12, fill: BP });
    hb.appendChild(anim('width', '0;0;14;14;0', '6s', { calcMode: 'linear', keyTimes: '0;0.55;0.78;0.94;1' }));
    g.appendChild(hb);
    g.appendChild(txt(320, 208, '~2 s, costo completo de tokens', 8.5, MUTE));
    g.appendChild(txt(320, 228, '~50 ms, gratis', 8.5, MUTE));
    entry(g, 260, 125);
    svg.appendChild(g);
    card(host, 'SERVICIO LLM DE PRODUCCIÓN', 'dos solicitudes, dos caminos muy distintos', svg,
      'Una solicitud falla todos los caches y paga el camino completo: guardrails, recuperación, el modelo mismo. Segundos de latencia y costo completo de tokens. Una solicitud idéntica momentos después hace cortocircuito en la caché y regresa en milisegundos por casi nada. La ingeniería LLM de producción es en gran parte el trabajo de hacer que el segundo camino sea el común.');
  }

  // ── l5-state-graph-ledger: explicit graph, every edge writes a checkpoint ──
  function stateGraph(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    var g = svgEl('g');
    var nodes = [[50, 70, 80, 'modelo', BP], [210, 26, 80, 'herramientas', BP], [210, 114, 80, 'humano', WARN], [390, 114, 70, 'END', MUTE]];
    var i;
    for (i = 0; i < 4; i++) {
      g.appendChild(box(nodes[i][0], nodes[i][1], nodes[i][2], 32, nodes[i][4]));
      g.appendChild(txt(nodes[i][0] + nodes[i][2] / 2, nodes[i][1] + 20, nodes[i][3], 10, nodes[i][4], 'middle'));
    }
    g.appendChild(svgEl('line', { x1: 130, y1: 78, x2: 210, y2: 48, stroke: RULE, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 210, y1: 56, x2: 130, y2: 90, stroke: RULE, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 130, y1: 98, x2: 210, y2: 126, stroke: RULE, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 290, y1: 130, x2: 390, y2: 130, stroke: RULE, 'stroke-width': 1.2 }));
    var walker = svgEl('circle', { r: 5, fill: BP, opacity: 0 });
    walker.appendChild(svgEl('animateMotion', { dur: '6s', repeatCount: 'indefinite', path: 'M 90 86 L 250 42 L 90 86 L 250 130 L 425 130', calcMode: 'linear', keyPoints: '0;0.25;0.5;0.75;0.75;1;1', keyTimes: '0;0.15;0.3;0.45;0.72;0.88;1' }));
    walker.appendChild(anim('opacity', '0;1;1;0;0', '6s', { keyTimes: '0;0.04;0.88;0.94;1' }));
    g.appendChild(walker);
    var ring = svgEl('circle', { cx: 250, cy: 130, r: 24, fill: 'none', stroke: WARN, 'stroke-width': 1.5, opacity: 0 });
    ring.appendChild(anim('opacity', '0;0;0.9;0.9;0;0', '6s', { keyTimes: '0;0.48;0.52;0.68;0.74;1' }));
    g.appendChild(ring);
    var itx = txt(250, 172, 'interrupción: esperando aprobación', 8.5, WARN, 'middle');
    itx.setAttribute('opacity', 0);
    itx.appendChild(anim('opacity', '0;0;1;1;0;0', '6s', { keyTimes: '0;0.48;0.52;0.68;0.74;1' }));
    g.appendChild(itx);
    g.appendChild(txt(60, 206, 'checkpointer', 9, MUTE));
    var cpAt = [0.15, 0.3, 0.45, 0.88];
    for (i = 0; i < 4; i++) {
      var cp = svgEl('rect', { x: 170 + i * 36, y: 194, width: 30, height: 16, rx: 2, fill: BP, opacity: 0 });
      cp.appendChild(anim('opacity', '0;0;0.8;0.8;0', '6s', { keyTimes: '0;' + cpAt[i] + ';' + (cpAt[i] + 0.04).toFixed(2) + ';0.94;1' }));
      g.appendChild(cp);
    }
    entry(g, 260, 125);
    svg.appendChild(g);
    card(host, 'MÁQUINA DE ESTADOS DEL AGENTE', 'el loop se vuelve un grafo que puedes pausar', svg,
      'El mismo loop ReAct dibujado como un grafo explícito. El walker cruza los nodos de modelo, herramientas y aprobación humana, y cada transición escribe un checkpoint en el libro de abajo. En el nodo humano la ejecución simplemente se detiene: el estado ya está persistido, así que el grafo puede reanudarse después, o rebobinarse a cualquier checkpoint anterior y ramificar por un camino distinto.');
  }

  // ── l5-framework-fit: four whiteboards, one per core abstraction ──
  function frameworkFit(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 260' });
    var g = svgEl('g');
    g.appendChild(txt(260, 20, 'la prueba de la pizarra: ¿qué forma tiene tu problema?', 9.5, MUTE, 'middle'));
    function panel(x, y, name, tag, sketch, vals, times) {
      var p = svgEl('g', { opacity: 0.35 });
      p.appendChild(svgEl('rect', { x: x, y: y, width: 240, height: 102, fill: 'none', stroke: RULE, 'stroke-width': 1 }));
      p.appendChild(txt(x + 10, y + 20, name, 10.5, INK));
      p.appendChild(txt(x + 10, y + 92, tag, 8.5, MUTE));
      var i;
      for (i = 0; i < sketch.length; i++) { p.appendChild(sketch[i]); }
      p.appendChild(anim('opacity', vals, '6s', { keyTimes: times }));
      g.appendChild(p);
    }
    panel(10, 32, 'LangGraph', 'dibujas un grafo: estado tipado, aristas', [
      svgEl('circle', { cx: 158, cy: 62, r: 7, fill: 'none', stroke: BP, 'stroke-width': 1.4 }),
      svgEl('circle', { cx: 204, cy: 84, r: 7, fill: 'none', stroke: BP, 'stroke-width': 1.4 }),
      svgEl('circle', { cx: 158, cy: 106, r: 7, fill: 'none', stroke: BP, 'stroke-width': 1.4 }),
      svgEl('line', { x1: 164, y1: 66, x2: 198, y2: 81, stroke: BP, 'stroke-width': 1.1 }),
      svgEl('line', { x1: 198, y1: 88, x2: 164, y2: 103, stroke: BP, 'stroke-width': 1.1 })
    ], '0.35;1;1;0.35;0.35', '0;0.03;0.21;0.26;1');
    panel(270, 32, 'CrewAI', 'dibujas un organigrama: roles + tareas', [
      svgEl('rect', { x: 420, y: 52, width: 36, height: 14, rx: 2, fill: 'none', stroke: BP, 'stroke-width': 1.4 }),
      svgEl('rect', { x: 396, y: 90, width: 32, height: 14, rx: 2, fill: SURF, stroke: MUTE, 'stroke-width': 1 }),
      svgEl('rect', { x: 448, y: 90, width: 32, height: 14, rx: 2, fill: SURF, stroke: MUTE, 'stroke-width': 1 }),
      svgEl('line', { x1: 432, y1: 66, x2: 412, y2: 90, stroke: MUTE, 'stroke-width': 1.1 }),
      svgEl('line', { x1: 444, y1: 66, x2: 464, y2: 90, stroke: MUTE, 'stroke-width': 1.1 })
    ], '0.35;0.35;1;1;0.35;0.35', '0;0.25;0.28;0.46;0.51;1');
    panel(10, 148, 'AutoGen', 'dibujas un chat: los agentes toman turnos', [
      svgEl('rect', { x: 146, y: 174, width: 62, height: 18, rx: 9, fill: 'none', stroke: BP, 'stroke-width': 1.4 }),
      svgEl('rect', { x: 168, y: 202, width: 62, height: 18, rx: 9, fill: SURF, stroke: MUTE, 'stroke-width': 1 })
    ], '0.35;0.35;1;1;0.35;0.35', '0;0.5;0.53;0.71;0.76;1');
    panel(270, 148, 'Agno', 'dibujas una caja: agente + baterías', [
      svgEl('rect', { x: 418, y: 168, width: 50, height: 30, rx: 4, fill: 'none', stroke: BP, 'stroke-width': 1.4 }),
      svgEl('rect', { x: 414, y: 212, width: 12, height: 12, fill: SURF, stroke: MUTE, 'stroke-width': 1 }),
      svgEl('rect', { x: 436, y: 212, width: 12, height: 12, fill: SURF, stroke: MUTE, 'stroke-width': 1 }),
      svgEl('rect', { x: 458, y: 212, width: 12, height: 12, fill: SURF, stroke: MUTE, 'stroke-width': 1 })
    ], '0.35;0.35;1;1;0.35', '0;0.75;0.78;0.97;1');
    entry(g, 260, 130);
    svg.appendChild(g);
    card(host, 'INTERCAMBIOS DE FRAMEWORKS', 'casar la abstracción con la forma del problema', svg,
      'Cada framework tiene una abstracción central, y es lo que dibujarías en una pizarra. LangGraph dibuja un grafo de estado, CrewAI un organigrama, AutoGen una conversación, Agno un solo agente con herramientas adjuntas. Elige el cuyo dibujo cases con tu problema; forzar la forma equivocada significa escribir la abstracción faltante tú mismo, dos veces.');
  }

  // ── l5-vlm-recipe-knobs: five faders, data mix rises highest ──
  function vlmRecipe(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    var g = svgEl('g');
    g.appendChild(txt(40, 26, 'impacto en los benchmarks finales', 9, MUTE));
    g.appendChild(svgEl('line', { x1: 40, y1: 192, x2: 480, y2: 192, stroke: MUTE, 'stroke-width': 1 }));
    var bars = [['encoder', 88, false], ['connector', 34, false], ['tamaño del LLM', 60, false], ['mezcla de datos', 126, true], ['resolución', 72, false]];
    var i;
    for (i = 0; i < 5; i++) {
      var bx = 60 + i * 86, h = bars[i][1], s = 0.05 + i * 0.06;
      var attrs = bars[i][2] ? { fill: BP } : { fill: SURF, stroke: MUTE, 'stroke-width': 1 };
      attrs.x = bx; attrs.y = 182; attrs.width = 48; attrs.height = 10;
      var bar = svgEl('rect', attrs);
      var kt = '0;' + s.toFixed(2) + ';' + (s + 0.14).toFixed(2) + ';0.9;1';
      var ks = '0 0 1 1;' + EASE + ';0 0 1 1;0.42 0 1 1';
      bar.appendChild(anim('height', '10;10;' + h + ';' + h + ';10', '5s', { keyTimes: kt, calcMode: 'spline', keySplines: ks }));
      bar.appendChild(anim('y', '182;182;' + (192 - h) + ';' + (192 - h) + ';182', '5s', { keyTimes: kt, calcMode: 'spline', keySplines: ks }));
      g.appendChild(bar);
      g.appendChild(txt(bx + 24, 208, bars[i][0], 9, SOFT, 'middle'));
    }
    var mark = svgEl('g', { opacity: 0 });
    mark.appendChild(txt(60 + 3 * 86 + 24, 44, 'ajusta esto primero', 9, BP, 'middle'));
    mark.appendChild(svgEl('line', { x1: 60 + 3 * 86 + 24, y1: 50, x2: 60 + 3 * 86 + 24, y2: 60, stroke: BP, 'stroke-width': 1.2 }));
    mark.appendChild(anim('opacity', '0;0;1;1;0', '5s', { keyTimes: '0;0.42;0.48;0.9;1' }));
    g.appendChild(mark);
    entry(g, 260, 120);
    svg.appendChild(g);
    card(host, 'PERILLAS DE RECETA VLM', 'el ranking estable entre ablaciones', svg,
      'El ranking que sobrevive a través de las tablas de ablación de MM1, Idefics2, Cambrian-1 y Prismatic. La mezcla de datos mueve los benchmarks más, el encoder de imagen va después, y el connector, la perilla en la que más papers obsesionan, importa menos. Cuando un VLM queda corto, busca primero la perilla más alta.');
  }

  function onevisionBudget(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 230' });
    var g = svgEl('g');
    g.appendChild(txt(60, 66, '0', 8.5, MUTE, 'middle'));
    g.appendChild(txt(460, 66, '~6-9K tokens visuales máx', 8.5, MUTE, 'end'));
    g.appendChild(svgEl('rect', { x: 60, y: 78, width: 400, height: 58, fill: 'none', stroke: INK, 'stroke-width': 1.4 }));
    function pack(rects, label, vals, times) {
      var p = svgEl('g', { opacity: 0 });
      var i;
      for (i = 0; i < rects.length; i++) { p.appendChild(rects[i]); }
      p.appendChild(txt(260, 166, label, 9.5, SOFT, 'middle'));
      p.appendChild(anim('opacity', vals, '6s', { keyTimes: times }));
      g.appendChild(p);
    }
    pack([svgEl('rect', { x: 66, y: 84, width: 310, height: 46, fill: BP, opacity: 0.75 })],
      'imagen única: AnyRes-Max-9, hasta 7290 tok', '0;1;1;0;0', '0;0.05;0.3;0.34;1');
    var multi = [], i;
    for (i = 0; i < 6; i++) { multi.push(svgEl('rect', { x: 66 + i * 64, y: 84, width: 56, height: 46, fill: BP, opacity: 0.55 })); }
    pack(multi, 'multi-imagen: 6 imágenes x 729 tok (tope 12)', '0;0;1;1;0;0', '0;0.333;0.373;0.63;0.67;1');
    var vid = [];
    for (i = 0; i < 12; i++) { vid.push(svgEl('rect', { x: 66 + i * 32, y: 84, width: 26, height: 46, fill: BP, opacity: 0.4 })); }
    pack(vid, 'video: 32 frames x 196 tok, pooled', '0;0;1;1;0', '0;0.667;0.707;0.96;1');
    entry(g, 260, 115);
    svg.appendChild(g);
    card(host, 'PRESUPUESTO DE TOKENS ONEVISION', 'mismo frasco, tres empaques', svg,
      'LLaVA-OneVision mantiene el conteo máximo de tokens visuales por muestra en la misma banda, aproximadamente 6K a 9K, y simplemente lo reempacota: una imagen a resolución AnyRes alta, hasta 12 imágenes a resolución moderada, o 32 frames de video agrupados hasta 196 tokens cada uno. Como cada escenario cuesta casi lo mismo, un modelo entrena en los tres sin que ninguno domine.');
  }

  // ── l5-native-pretrain: bolted-on wall vs interleaved wall ──
  function nativePretrain(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    var g = svgEl('g');
    function brick(x, y, vision, s) {
      var r = svgEl('rect', { x: x, y: y, width: 44, height: 18, fill: vision ? BP : SURF, stroke: vision ? BP : MUTE, 'stroke-width': 1, opacity: 0 });
      r.appendChild(anim('opacity', '0;0;1;1;0', '6s', { keyTimes: '0;' + s.toFixed(3) + ';' + (s + 0.05).toFixed(3) + ';0.93;1' }));
      return r;
    }
    g.appendChild(txt(70, 48, 'post-hoc: texto primero, visión atornillada después', 9.5, SOFT));
    var i;
    for (i = 0; i < 6; i++) { g.appendChild(brick(70 + i * 50, 64, false, 0.03 + i * 0.045)); }
    g.appendChild(brick(70 + 6 * 50, 64, true, 0.38));
    g.appendChild(brick(70 + 7 * 50, 64, true, 0.44));
    var crack = svgEl('path', { d: 'M 367 58 L 362 68 L 371 76 L 364 88', stroke: WARN, 'stroke-width': 2, fill: 'none', opacity: 0 });
    crack.appendChild(anim('opacity', '0;0;1;1;0', '6s', { keyTimes: '0;0.5;0.54;0.93;1' }));
    g.appendChild(crack);
    var clab = txt(367, 108, 'deuda de alineación', 8.5, WARN, 'middle');
    clab.setAttribute('opacity', 0);
    clab.appendChild(anim('opacity', '0;0;1;1;0', '6s', { keyTimes: '0;0.5;0.54;0.93;1' }));
    g.appendChild(clab);
    g.appendChild(txt(70, 148, 'nativo: entrelazado desde el paso uno', 9.5, SOFT));
    var mix = [false, true, false, false, true, false, true, false];
    for (i = 0; i < 8; i++) { g.appendChild(brick(70 + i * 50, 164, mix[i], 0.03 + i * 0.045)); }
    var seam = txt(270, 210, 'sin costura', 8.5, BP, 'middle');
    seam.setAttribute('opacity', 0);
    seam.appendChild(anim('opacity', '0;0;1;1;0', '6s', { keyTimes: '0;0.42;0.48;0.93;1' }));
    g.appendChild(seam);
    entry(g, 260, 125);
    svg.appendChild(g);
    card(host, 'PREENTRENAMIENTO MULTIMODAL NATIVO', 'dos maneras de construir el mismo muro', svg,
      'El entrenamiento post-hoc asienta primero trillones de tokens de texto y pega la visión al final; la costura es deuda de alineación, visible como olvido catastrófico, deriva de respuestas e inconsistencia visual-texto. InternVL3 asienta texto, datos entrelazados, y captions juntos desde el primer paso, así que los tokens visuales son ciudadanos nativos del muro en lugar de una extensión atornillada.');
  }

  // ── l5-emu3-next-token: one cursor writes text, image, and video tokens ──
  function emuNextToken(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 220' });
    var g = svgEl('g');
    g.appendChild(txt(260, 26, 'un decoder, un vocabulario, una pérdida: predice el siguiente token', 9.5, MUTE, 'middle'));
    var i;
    for (i = 0; i < 12; i++) {
      var attrs = { x: 40 + i * 37, y: 104, width: 34, height: 28, rx: 3, opacity: 0 };
      if (i < 3) { attrs.fill = SURF; attrs.stroke = MUTE; attrs['stroke-width'] = 1; }
      else if (i < 8) { attrs.fill = BP; }
      else { attrs.fill = WARN; }
      var cell = svgEl('rect', attrs);
      var f = i * 0.0733 + 0.02;
      cell.appendChild(anim('opacity', '0;0;1;1;0', '5s', { keyTimes: '0;' + f.toFixed(3) + ';' + (f + 0.03).toFixed(3) + ';0.94;1' }));
      g.appendChild(cell);
    }
    var xs = [], ts = [];
    for (i = 0; i < 13; i++) { xs.push(34 + i * 37); ts.push((i * 0.0733).toFixed(3)); }
    ts[12] = '1';
    var cursor = svgEl('rect', { x: 34, y: 96, width: 3, height: 44, fill: INK });
    cursor.appendChild(anim('x', xs.join(';'), '5s', { calcMode: 'discrete', keyTimes: ts.join(';') }));
    g.appendChild(cursor);
    g.appendChild(txt(94, 160, 'texto', 9, SOFT, 'middle'));
    g.appendChild(txt(242, 160, 'tokens de imagen', 9, BP, 'middle'));
    g.appendChild(txt(408, 160, 'tokens de video', 9, WARN, 'middle'));
    entry(g, 260, 110);
    svg.appendChild(g);
    card(host, 'GENERACIÓN NEXT-TOKEN DE EMU3', 'una cabeza, tres modalidades', svg,
      'Emu3 entrena un solo decoder estilo Llama con predicción de siguiente token sobre un vocabulario compartido en el que texto, tokens de imagen VQ y tokens de video 3D son todas solo entradas. Sin schedule de difusión, sin pérdida CLIP, sin segundo objetivo. El mismo barrido de la misma cabeza escribe una oración, una imagen, o un clip de video, y por eso un modelo puede ser Emu3-Chat y Emu3-Gen a la vez.');
  }

  // ── l5-janus-decouple: two front doors, one shared hall ──
  function janusDecouple(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    var g = svgEl('g');
    g.appendChild(box(215, 95, 100, 60, INK, 'none', 1.4));
    g.appendChild(txt(265, 120, 'compartido', 9.5, INK, 'middle'));
    g.appendChild(txt(265, 134, 'transformer', 9.5, INK, 'middle'));
    var top = svgEl('g');
    top.appendChild(txt(28, 32, 'comprender', 9, BP));
    top.appendChild(svgEl('rect', { x: 28, y: 48, width: 30, height: 24, fill: SURF, stroke: SOFT, 'stroke-width': 1 }));
    top.appendChild(txt(43, 86, 'imagen', 8.5, MUTE, 'middle'));
    top.appendChild(box(96, 48, 86, 24, BP));
    top.appendChild(txt(139, 64, 'SigLIP', 9.5, BP, 'middle'));
    top.appendChild(svgEl('line', { x1: 58, y1: 60, x2: 96, y2: 60, stroke: RULE, 'stroke-width': 1.2 }));
    top.appendChild(svgEl('line', { x1: 182, y1: 60, x2: 218, y2: 96, stroke: RULE, 'stroke-width': 1.2 }));
    top.appendChild(svgEl('line', { x1: 312, y1: 96, x2: 352, y2: 62, stroke: RULE, 'stroke-width': 1.2 }));
    top.appendChild(txt(358, 64, 'respuesta de texto', 9.5, SOFT));
    var ud = svgEl('circle', { r: 4, fill: BP, opacity: 0 });
    ud.appendChild(svgEl('animateMotion', { dur: '6s', repeatCount: 'indefinite', path: 'M 34 60 L 139 60 L 250 108 L 356 62', calcMode: 'linear', keyPoints: '0;1;1', keyTimes: '0;0.4;1' }));
    ud.appendChild(anim('opacity', '0;1;1;0;0', '6s', { keyTimes: '0;0.04;0.4;0.46;1' }));
    top.appendChild(ud);
    top.appendChild(anim('opacity', '1;1;0.3;0.3;1', '6s', { keyTimes: '0;0.46;0.5;0.95;1' }));
    g.appendChild(top);
    var bot = svgEl('g');
    bot.appendChild(txt(28, 226, 'generar', 9, WARN));
    bot.appendChild(txt(28, 196, 'prompt', 9, SOFT));
    bot.appendChild(svgEl('line', { x1: 70, y1: 192, x2: 218, y2: 152, stroke: RULE, 'stroke-width': 1.2 }));
    bot.appendChild(svgEl('line', { x1: 312, y1: 152, x2: 346, y2: 188, stroke: RULE, 'stroke-width': 1.2 }));
    bot.appendChild(box(346, 178, 84, 24, WARN));
    bot.appendChild(txt(388, 194, 'decoder VQ', 8.5, WARN, 'middle'));
    bot.appendChild(svgEl('rect', { x: 446, y: 180, width: 10, height: 10, fill: BP, opacity: 0.9 }));
    bot.appendChild(svgEl('rect', { x: 458, y: 180, width: 10, height: 10, fill: BP, opacity: 0.45 }));
    bot.appendChild(svgEl('rect', { x: 446, y: 192, width: 10, height: 10, fill: BP, opacity: 0.3 }));
    bot.appendChild(svgEl('rect', { x: 458, y: 192, width: 10, height: 10, fill: BP, opacity: 0.7 }));
    var gd = svgEl('circle', { r: 4, fill: WARN, opacity: 0 });
    gd.appendChild(svgEl('animateMotion', { dur: '6s', repeatCount: 'indefinite', path: 'M 34 192 L 250 145 L 388 188 L 452 190', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;0.5;0.9;1' }));
    gd.appendChild(anim('opacity', '0;0;1;1;0;0', '6s', { keyTimes: '0;0.5;0.54;0.88;0.94;1' }));
    bot.appendChild(gd);
    bot.appendChild(anim('opacity', '0.3;0.3;1;1;0.3', '6s', { keyTimes: '0;0.46;0.5;0.95;1' }));
    g.appendChild(bot);
    entry(g, 260, 125);
    svg.appendChild(g);
    card(host, 'ENCODERS DESACOPLADOS DE JANUS-PRO', 'dos puertas frontales, un salón', svg,
      'Comprender quiere features semánticos, generar quiere códigos amigables a la reconstrucción, y un encoder no puede servir a ambos. Janus-Pro enruta la comprensión por SigLIP y la generación por un tokenizer VQ mientras ambas tareas comparten el mismo cuerpo transformer. Dos puertas frontales, un salón, y ninguna tarea paga la tasa de calidad de la otra.');
  }

  // ── l5-thinker-talker: speech streams while the text is still writing ──
  function thinkerTalker(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    var g = svgEl('g');
    g.appendChild(txt(20, 79, 'THINKER', 9, BP));
    g.appendChild(txt(20, 91, 'tokens de texto', 7.5, MUTE));
    g.appendChild(txt(20, 139, 'TALKER', 9, WARN));
    g.appendChild(txt(20, 151, 'tokens de voz', 7.5, MUTE));
    function row(y, attrs, off) {
      var i;
      for (i = 0; i < 7; i++) {
        var a = { x: 140 + i * 48, y: y, width: 40, height: 26, rx: 3, opacity: 0 }, k;
        for (k in attrs) { a[k] = attrs[k]; }
        var c = svgEl('rect', a);
        var f = off + i * 0.07;
        c.appendChild(anim('opacity', '0;0;1;1;0', '6s', { keyTimes: '0;' + f.toFixed(3) + ';' + (f + 0.04).toFixed(3) + ';0.94;1' }));
        g.appendChild(c);
      }
    }
    row(62, { fill: 'none', stroke: BP, 'stroke-width': 1.3 }, 0.05);
    row(122, { fill: WARN, 'fill-opacity': 0.8 }, 0.19);
    var mark = svgEl('line', { x1: 160, y1: 44, x2: 160, y2: 168, stroke: WARN, 'stroke-width': 1.2, 'stroke-dasharray': '4 4', opacity: 0 });
    mark.appendChild(anim('opacity', '0;0;1;1;0', '6s', { keyTimes: '0;0.19;0.24;0.94;1' }));
    g.appendChild(mark);
    var mlab = txt(168, 40, 'primer audio ~350 ms', 8.5, WARN);
    mlab.setAttribute('opacity', 0);
    mlab.appendChild(anim('opacity', '0;0;1;1;0', '6s', { keyTimes: '0;0.19;0.24;0.94;1' }));
    g.appendChild(mlab);
    var wave = svgEl('path', { d: 'M 478 135 q 4 -12 8 0 q 4 12 8 0 q 4 -12 8 0', stroke: WARN, 'stroke-width': 1.4, fill: 'none', opacity: 0 });
    wave.appendChild(anim('opacity', '0;0;1;1;0', '6s', { keyTimes: '0;0.24;0.3;0.94;1' }));
    g.appendChild(wave);
    g.appendChild(svgEl('line', { x1: 140, y1: 190, x2: 468, y2: 190, stroke: MUTE, 'stroke-width': 1 }));
    g.appendChild(svgEl('path', { d: 'M 462 186 L 470 190 L 462 194', fill: 'none', stroke: MUTE, 'stroke-width': 1 }));
    g.appendChild(txt(468, 205, 'tiempo', 8.5, MUTE, 'end'));
    g.appendChild(txt(304, 226, 'el talker transmite mientras el thinker aún escribe', 8.5, MUTE, 'middle'));
    entry(g, 260, 120);
    svg.appendChild(g);
    card(host, 'SPLIT THINKER-TALKER', 'los streams paralelos ganan al presupuesto de latencia', svg,
      'Qwen2.5-Omni divide el pipeline de voz: un Thinker grande escribe la respuesta como tokens de texto mientras un Talker pequeño los convierte en tokens de voz en paralelo, quedando solo un par de tokens atrás. El primer audio llega al altavoz mientras la mayoría de la oración aún no está escrita, y así es como el viaje de ida y vuelta se mantiene bajo el umbral conversacional de 500 ms.');
  }

  LF.register({
    'l5-data-pipeline': dataPipeline,
    'l5-spec-decode-eagle': specDecode,
    'l5-prod-app-paths': prodApp,
    'l5-state-graph-ledger': stateGraph,
    'l5-framework-fit': frameworkFit,
    'l5-vlm-recipe-knobs': vlmRecipe,
    'l5-onevision-budget': onevisionBudget,
    'l5-native-pretrain': nativePretrain,
    'l5-emu3-next-token': emuNextToken,
    'l5-janus-decouple': janusDecouple,
    'l5-thinker-talker': thinkerTalker
  });
})();
