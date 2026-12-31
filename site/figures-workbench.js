/* figures-workbench.js - animated lesson figures for the agent workbench
   mini-track and late phase-14 lessons. Loads after lesson-figures.js,
   registers through window.LF. No deps, ES5, theme via CSS vars. SMIL-only
   animation: no JS render loops. Authoring: a ```figure block naming one of
   the widgets below. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  function shell(host, label, sub, svg, cap) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [sub])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, [cap])
    ]));
  }
  function txt(x, y, s, size, fill, anchor) {
    var t = svgEl('text', { x: x, y: y, 'text-anchor': anchor || 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': size || '10', fill: fill || 'var(--ink,#1a1a1a)' });
    t.appendChild(document.createTextNode(s));
    return t;
  }
  function box(x, y, w, h, stroke, fill) {
    return svgEl('rect', { x: x, y: y, width: w, height: h, rx: '4', fill: fill || 'var(--bg-surface,#eee)', stroke: stroke || 'var(--rule-soft,#ddd)', 'stroke-width': '1.5' });
  }
  function sp(n) { var s = [], i; for (i = 0; i < n; i++) { s.push('0.23 1 0.32 1'); } return s.join(';'); }
  function seq(attr, vals, times, dur, splines) {
    var a = { attributeName: attr, values: vals, keyTimes: times, dur: dur, repeatCount: 'indefinite' };
    if (splines) { a.calcMode = 'spline'; a.keySplines = splines; }
    return svgEl('animate', a);
  }
  /* Entry craft: fade in from opacity 0 at ~95% size, hold, exit faster than
     the entry. kids must be drawn centered on (0,0). */
  function popG(x, y, kids, times, dur) {
    var g = svgEl('g', { transform: 'translate(' + x + ' ' + y + ')' }, kids);
    g.appendChild(seq('opacity', '0;0;1;1;0;0', times, dur, sp(5)));
    g.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'scale', additive: 'sum', values: '0.95;0.95;1;1;0.98;0.98', keyTimes: times, dur: dur, repeatCount: 'indefinite' }));
    return g;
  }
  function fly(node, path, dur, kp, kt) {
    node.appendChild(svgEl('animateMotion', { path: path, dur: dur, repeatCount: 'indefinite', keyPoints: kp, keyTimes: kt, calcMode: 'linear' }));
    return node;
  }
  function dot(r, fill) { return svgEl('circle', { cx: '0', cy: '0', r: r || '5', fill: fill || 'var(--blueprint,#3553ff)' }); }

  // ── wb-runtime-spawn: a fresh agent instantiated per request, then gone ────
  function runtimeSpawn(host) {
    var W = 520, H = 230, D = '3.6s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('line', { x1: 30, y1: 90, x2: 205, y2: 90, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
    svg.appendChild(svgEl('line', { x1: 315, y1: 90, x2: 490, y2: 90, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
    svg.appendChild(txt(70, 74, 'solicitud', '9', 'var(--ink-mute,#777)'));
    svg.appendChild(txt(450, 74, 'respuesta', '9', 'var(--ink-mute,#777)'));
    var req = dot('5');
    req.appendChild(seq('opacity', '0;1;1;0;0', '0;0.05;0.26;0.3;1', D));
    svg.appendChild(fly(req, 'M35 90 H205', D, '0;1;1', '0;0.3;1'));
    var agent = popG(260, 90, [
      box(-46, -25, 92, 50, 'var(--blueprint,#3553ff)'),
      txt(0, -3, 'agente', '11'),
      txt(0, 13, 'nuevo, spawn en ~µs', '7.5', 'var(--ink-mute,#777)')
    ], '0;0.3;0.4;0.78;0.84;1', D);
    svg.appendChild(agent);
    var link = svgEl('line', { x1: 260, y1: 115, x2: 260, y2: 152, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' });
    link.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.42;0.47;0.6;0.64;1', D));
    svg.appendChild(link);
    svg.appendChild(box(200, 152, 120, 34, 'var(--rule-soft,#ddd)'));
    svg.appendChild(txt(260, 173, 'almacén de sesiones', '9.5', 'var(--ink-soft,#555)'));
    var res = dot('5');
    res.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.64;0.68;0.86;0.9;1', D));
    svg.appendChild(fly(res, 'M315 90 H485', D, '0;0;1;1', '0;0.64;0.88;1'));
    svg.appendChild(txt(260, 214, 'bucle sin estado: el agente es desechable, la sesión no', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'RUNTIME DE PRODUCCIÓN', 'un agente nuevo por solicitud',
      svg,
      'La forma de producción recomendada por Agno: un backend sin estado y por sesión donde cada solicitud instancia un agente nuevo en microsegundos, el estado de la sesión vive en un almacén, y el agente se destruye después de la respuesta. Mastra apuesta lo mismo en TypeScript con Agents, Tools y Workflows tipados servidos tras adaptadores de servidor estándar.');
  }

  // ── wb-trace-ingest: spans stacking into a waterfall, a judge scores one ───
  function traceIngest(host) {
    var W = 520, H = 250, D = '4.8s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(38, 96, 104, 46, 'var(--blueprint,#3553ff)'));
    svg.appendChild(txt(90, 123, 'ejecución del agente', '10.5'));
    var feed = svgEl('line', { x1: 142, y1: 119, x2: 228, y2: 119, stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.4', 'stroke-dasharray': '5 4' });
    feed.appendChild(seq('stroke-dashoffset', '18;0;18', '0;0.5;1', D));
    svg.appendChild(feed);
    svg.appendChild(svgEl('rect', { x: 228, y: 30, width: 262, height: 192, rx: '5', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5', 'stroke-dasharray': '5 4' }));
    svg.appendChild(txt(359, 48, 'plataforma de observabilidad', '9', 'var(--ink-mute,#777)'));
    var spans = [
      { x: 244, y: 66, w: 196, lb: 'ejecución' },
      { x: 258, y: 92, w: 124, lb: 'plan' },
      { x: 276, y: 118, w: 152, lb: 'llamada a herramienta' },
      { x: 296, y: 144, w: 96, lb: 'llamada al modelo' }
    ];
    var i;
    for (i = 0; i < spans.length; i++) {
      var s = spans[i], t0 = (0.1 + i * 0.11).toFixed(2), t1 = (0.18 + i * 0.11).toFixed(2);
      var g = popG(s.x + s.w / 2, s.y + 7, [
        svgEl('rect', { x: -s.w / 2, y: -7, width: s.w, height: 14, rx: '2', fill: 'var(--blueprint,#3553ff)', opacity: (1 - i * 0.18).toFixed(2) }),
        txt(-s.w / 2 + 4, 3, s.lb, '7.5', 'var(--bg,#fafaf5)', 'start')
      ], '0;' + t0 + ';' + t1 + ';0.86;0.9;1', D);
      svg.appendChild(g);
    }
    var judge = popG(430, 151, [
      svgEl('circle', { cx: 0, cy: 0, r: 13, fill: 'var(--bg,#fafaf5)', stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5' }),
      txt(0, 3, 'eval', '7', 'var(--warn,#b8870f)')
    ], '0;0.6;0.68;0.86;0.9;1', D);
    svg.appendChild(judge);
    var verdict = popG(359, 196, [txt(0, 3, 'llm-judge: fundamentado, sin alucinación', '8.5', 'var(--warn,#b8870f)')],
      '0;0.68;0.75;0.86;0.9;1', D);
    svg.appendChild(verdict);
    svg.appendChild(txt(260, 240, 'llegan los spans, se arma la cascada, un juez puntúa un span', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'OBSERVABILIDAD DE AGENTES', 'spans en una cascada puntuada',
      svg,
      'La capa de plataforma por encima de OTel GenAI: ingiere spans, renderiza la cascada de la traza y ejecuta evaluaciones sobre pasos individuales. Langfuse lo empareja con gestión de prompts y repetición de sesiones, Phoenix con evaluaciones enfocadas en RAG y autoinstrumentación, Opik con optimización de prompts y comprobaciones de alucinación con LLM-judge.');
  }

  // ── wb-runtime-shapes: queue, event, and cron intakes feeding one worker ───
  function runtimeShapes(host) {
    var W = 520, H = 250, D = '4.2s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var i;
    for (i = 0; i < 3; i++) {
      svg.appendChild(svgEl('rect', { x: 34 + i * 20, y: 42, width: 16, height: 16, rx: '2', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.3' }));
    }
    svg.appendChild(txt(64, 78, 'cola', '9', 'var(--ink-mute,#777)'));
    svg.appendChild(svgEl('path', { d: 'M58 104 L50 120 L58 120 L50 136', fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' }));
    svg.appendChild(txt(64, 152, 'evento', '9', 'var(--ink-mute,#777)'));
    svg.appendChild(svgEl('circle', { cx: 56, cy: 192, r: 13, fill: 'none', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.5' }));
    var hand = svgEl('line', { x1: 56, y1: 192, x2: 56, y2: 182, stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.5' });
    hand.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'rotate', from: '0 56 192', to: '360 56 192', dur: D, repeatCount: 'indefinite' }));
    svg.appendChild(hand);
    svg.appendChild(txt(90, 196, 'cron', '9', 'var(--ink-mute,#777)', 'start'));
    svg.appendChild(box(360, 90, 116, 62, 'var(--rule-soft,#ddd)'));
    var flash = svgEl('rect', { x: 362, y: 92, width: 112, height: 58, rx: '3', fill: 'var(--blueprint,#3553ff)', opacity: '0' });
    flash.appendChild(seq('opacity', '0;0.35;0;0.35;0;0.35;0', '0;0.28;0.4;0.6;0.72;0.92;1', D));
    svg.appendChild(flash);
    svg.appendChild(txt(418, 117, 'worker del agente', '10.5'));
    svg.appendChild(txt(418, 133, 'mismo bucle dentro', '7.5', 'var(--ink-mute,#777)'));
    var paths = ['M96 50 L360 108', 'M96 120 L360 121', 'M96 192 L360 136'];
    var fills = ['var(--blueprint,#3553ff)', 'var(--warn,#b8870f)', 'var(--ink-soft,#555)'];
    var wins = [['0;0.04;0.26;0.3;1', '0;1;1', '0;0.28;1'],
      ['0;0.36;0.58;0.62;1', '0;0;1;1', '0;0.32;0.6;1'],
      ['0;0.68;0.9;0.94;1', '0;0;1;1', '0;0.64;0.92;1']];
    for (i = 0; i < 3; i++) {
      var d = dot('5', fills[i]);
      d.appendChild(seq('opacity', i === 0 ? '0;1;1;0;0' : '0;0;1;0;0', wins[i][0], D));
      svg.appendChild(fly(d, paths[i], D, wins[i][1], wins[i][2]));
    }
    svg.appendChild(txt(300, 226, 'elige primero la forma de entrada; el bucle interno apenas cambia', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'FORMAS DE RUNTIME', 'tres entradas, un worker',
      svg,
      'El trabajo en segundo plano por cola, los disparadores por evento y los trabajos cron programados son tres de las seis formas de runtime de producción. Cada entrada entrega trabajo al mismo bucle del agente, pero la forma decide qué fallos son sobrevivibles: una cola puede reintentar, un evento puede reproducirse, un cron debe suponer que la última ejecución murió.');
  }

  // ── wb-seven-surfaces: workbench surfaces docking around a bare model ──────
  function sevenSurfaces(host) {
    var W = 520, H = 270, D = '6s', CX = 260, CY = 122, R = 92;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var ring = svgEl('circle', { cx: CX, cy: CY, r: R, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1', 'stroke-dasharray': '4 4' });
    ring.appendChild(seq('opacity', '0;0;0.55;0.55;0;0', '0;0.66;0.72;0.9;0.94;1', D));
    svg.appendChild(ring);
    svg.appendChild(box(CX - 42, CY - 19, 84, 38, 'var(--rule-soft,#ddd)'));
    var wob = svgEl('rect', { x: CX - 42, y: CY - 19, width: 84, height: 38, rx: '4', fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5' });
    wob.appendChild(seq('opacity', '1;1;0.15;1;0;0', '0;0.05;0.1;0.15;0.24;1', D));
    svg.appendChild(wob);
    var steady = svgEl('rect', { x: CX - 42, y: CY - 19, width: 84, height: 38, rx: '4', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.5' });
    steady.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.66;0.72;0.9;0.94;1', D));
    svg.appendChild(steady);
    svg.appendChild(txt(CX, CY + 4, 'modelo capaz', '10'));
    var names = ['instrucciones', 'estado', 'alcance', 'feedback', 'verificar', 'revisión', 'handoff'];
    var i;
    for (i = 0; i < 7; i++) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / 7;
      var x = CX + R * Math.cos(a), y = CY + R * Math.sin(a);
      var t0 = (0.08 + i * 0.08).toFixed(2), t1 = (0.14 + i * 0.08).toFixed(2);
      svg.appendChild(popG(x, y, [
        box(-35, -11, 70, 22, 'var(--blueprint,#3553ff)', 'var(--bg,#fafaf5)'),
        txt(0, 3, names[i], '8', 'var(--blueprint,#3553ff)')
      ], '0;' + t0 + ';' + t1 + ';0.9;0.94;1', D));
    }
    svg.appendChild(txt(CX, 258, 'el modelo es constante; lo que cambió fueron las superficies', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'EL WORKBENCH', 'siete superficies se acoplan al modelo',
      svg,
      'Un modelo frontera por sí solo parpadea: código plausible, sin definición de hecho, sin registro de lo que asumió. La fiabilidad aparece cuando las siete superficies del workbench se acoplan a él, una por una: instrucciones, estado, alcance, feedback, verificación, revisión y handoff. Quita una y vuelve su modo de fallo.');
  }

  // ── wb-three-files: the read-work-write cycle over three workbench files ───
  function threeFiles(host) {
    var W = 520, H = 250, D = '5s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(50, 98, 110, 54, 'var(--blueprint,#3553ff)'));
    svg.appendChild(txt(105, 122, 'bucle del agente', '10.5'));
    var work = txt(105, 138, 'trabajando...', '7.5', 'var(--ink-mute,#777)');
    work.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.34;0.4;0.56;0.6;1', D));
    svg.appendChild(work);
    var files = [
      { y: 40, lb: 'AGENTS.md', sub: 'router raíz' },
      { y: 108, lb: 'agent_state.json', sub: 'estado duradero' },
      { y: 176, lb: 'task_board.json', sub: 'en curso / bloqueado / siguiente' }
    ];
    var i;
    for (i = 0; i < files.length; i++) {
      svg.appendChild(box(320, files[i].y, 160, 42, 'var(--rule-soft,#ddd)'));
      svg.appendChild(txt(400, files[i].y + 18, files[i].lb, '9'));
      svg.appendChild(txt(400, files[i].y + 32, files[i].sub, '7.5', 'var(--ink-mute,#777)'));
    }
    var reads = [
      ['M160 110 L320 58', '0;0.03;0.15;0.18;1', '0;1;1', '0;0.16;1'],
      ['M160 118 L320 126', '0;0.2;0.3;0.33;1', '0;0;1;1', '0;0.19;0.31;1']
    ];
    for (i = 0; i < reads.length; i++) {
      var rd = dot('4.5');
      rd.appendChild(seq('opacity', i === 0 ? '0;1;1;0;0' : '0;0;1;0;0', reads[i][1], D));
      svg.appendChild(fly(rd, reads[i][0], D, reads[i][2], reads[i][3]));
    }
    var writes = [
      ['M160 128 L320 132', '0;0.62;0.72;0.75;1', '0;0;1;1', '0;0.61;0.73;1', 152],
      ['M160 140 L320 194', '0;0.78;0.88;0.91;1', '0;0;1;1', '0;0.77;0.89;1', 220]
    ];
    for (i = 0; i < writes.length; i++) {
      var wr = dot('4.5', 'var(--warn,#b8870f)');
      wr.appendChild(seq('opacity', '0;0;1;0;0', writes[i][1], D));
      svg.appendChild(fly(wr, writes[i][0], D, writes[i][2], writes[i][3]));
      var mark = svgEl('rect', { x: 466, y: writes[i][4] - 40, width: 8, height: 8, rx: '1', fill: 'var(--warn,#b8870f)' });
      mark.appendChild(seq('opacity', '0;0;1;1;0;0', '0;' + (0.72 + i * 0.16).toFixed(2) + ';' + (0.76 + i * 0.16).toFixed(2) + ';0.94;0.97;1', D));
      svg.appendChild(mark);
    }
    svg.appendChild(txt(260, 236, 'lectura al inicio del turno (azul), escritura al final (ámbar)', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'WORKBENCH MÍNIMO', 'tres archivos, un ciclo',
      svg,
      'El workbench útil más pequeño: un router raíz corto que el agente lee primero, un archivo de estado que lee antes de actuar y escribe después, y un tablero de tareas que dice qué está en curso, bloqueado y siguiente. Las lecturas abren cada turno, las escrituras lo cierran, y ninguna parte del ciclo depende de que el historial del chat sobreviva.');
  }

  // ── wb-rule-checkoff: a rule set scored against a real run ─────────────────
  function ruleCheckoff(host) {
    var W = 520, H = 250, D = '4.4s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('rect', { x: 40, y: 36, width: 280, height: 176, rx: '5', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5' }));
    svg.appendChild(txt(180, 28, 'docs/agent-rules.md', '9', 'var(--ink-mute,#777)'));
    var scan = svgEl('rect', { x: 46, y: 48, width: 268, height: 30, rx: '3', fill: 'var(--bg-surface,#eee)' });
    scan.appendChild(seq('y', '48;48;88;128;168;168', '0;0.08;0.26;0.46;0.66;1', D));
    scan.appendChild(seq('opacity', '0;0.9;0.9;0.9;0.9;0', '0;0.08;0.26;0.46;0.7;1', D));
    svg.appendChild(scan);
    var rules = ['inicio: el init corrió antes de cualquier edición', 'prohibido: sin escrituras fuera del alcance', 'hecho: las pruebas realmente corrieron', 'incertidumbre: preguntó antes de asumir'];
    var pass = [true, false, true, true];
    var i;
    for (i = 0; i < 4; i++) {
      var y = 63 + i * 40;
      svg.appendChild(txt(54, y + 4, rules[i], '8.5', 'var(--ink-soft,#555)', 'start'));
      var t0 = (0.14 + i * 0.2).toFixed(2), t1 = (0.2 + i * 0.2).toFixed(2);
      var mark = pass[i]
        ? svgEl('path', { d: 'M-6 0 L-2 5 L7 -6', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2.5' })
        : svgEl('path', { d: 'M-5 -5 L5 5 M5 -5 L-5 5', fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '2.5' });
      svg.appendChild(popG(300, y, [mark], '0;' + t0 + ';' + t1 + ';0.92;0.96;1', D));
    }
    svg.appendChild(box(360, 60, 130, 56, 'var(--rule-soft,#ddd)'));
    svg.appendChild(txt(425, 84, 'artefactos de la ejecución', '9'));
    svg.appendChild(txt(425, 99, 'diff + registro de feedback', '7.5', 'var(--ink-mute,#777)'));
    svg.appendChild(popG(425, 160, [
      txt(0, -4, 'puntuación 3 / 4', '11', 'var(--warn,#b8870f)'),
      txt(0, 12, 'una violación, nombrada', '7.5', 'var(--ink-mute,#777)')
    ], '0;0.78;0.85;0.92;0.96;1', D));
    svg.appendChild(txt(260, 238, 'cada regla es una comprobación, no un deseo', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'REGLAS COMO RESTRICCIONES', 'una ejecución puntuada contra el conjunto de reglas',
      svg,
      'Las instrucciones en prosa dicen «ten cuidado»; las restricciones dicen qué comprobación falló. El verificador de reglas recorre el conjunto de reglas contra los artefactos de la ejecución y marca cada regla como aprobada o fallida, así una violación es una línea nombrada en un reporte en lugar de una sensación. Las reglas amigables con el diff significan que la revisión ve exactamente qué restricción cambió.');
  }

  // ── wb-state-persist: chat evaporates, the repo file survives the boundary ─
  function statePersist(host) {
    var W = 520, H = 260, D = '5s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(txt(50, 32, 'chat (volátil)', '9', 'var(--ink-mute,#777)', 'start'));
    var bx = [60, 190, 320], i;
    for (i = 0; i < 3; i++) {
      var t0 = (0.04 + i * 0.06).toFixed(2), t1 = (0.09 + i * 0.06).toFixed(2);
      svg.appendChild(popG(bx[i] + 55, 56, [
        svgEl('rect', { x: -55, y: -12, width: 110, height: 24, rx: '11', fill: 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.2' }),
        txt(0, 3, i === 0 ? 'déjame revisar...' : i === 1 ? 'editando utils.py' : 'listo, creo', '8', 'var(--ink-soft,#555)')
      ], '0;' + t0 + ';' + t1 + ';0.42;0.47;1', D));
    }
    var ends = txt(260, 96, 'termina la sesión', '9', 'var(--warn,#b8870f)');
    ends.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.42;0.47;0.58;0.62;1', D));
    svg.appendChild(ends);
    svg.appendChild(svgEl('line', { x1: 40, y1: 108, x2: 480, y2: 108, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '4 4' }));
    svg.appendChild(txt(50, 126, 'repo (duradero)', '9', 'var(--ink-mute,#777)', 'start'));
    var wd = dot('4.5', 'var(--warn,#b8870f)');
    wd.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.16;0.19;0.3;0.33;1', D));
    svg.appendChild(fly(wd, 'M115 68 L150 178 L196 178', D, '0;0;0.7;1;1', '0;0.16;0.26;0.33;1'));
    svg.appendChild(svgEl('path', { d: 'M150 164 L164 178 L150 192 L136 178 Z', fill: 'var(--bg,#fafaf5)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.3' }));
    var dia = svgEl('path', { d: 'M150 164 L164 178 L150 192 L136 178 Z', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.3', opacity: '0' });
    dia.appendChild(seq('opacity', '0;0;1;0;0', '0;0.24;0.28;0.34;1', D));
    svg.appendChild(dia);
    svg.appendChild(txt(150, 206, 'esquema', '7.5', 'var(--ink-mute,#777)'));
    svg.appendChild(box(196, 150, 160, 58, 'var(--blueprint,#3553ff)', 'var(--bg,#fafaf5)'));
    svg.appendChild(txt(276, 172, 'agent_state.json', '9.5', 'var(--blueprint,#3553ff)'));
    var r6 = txt(276, 190, 'rev 6', '8', 'var(--ink-mute,#777)');
    r6.appendChild(seq('opacity', '1;1;0;0;1', '0;0.3;0.36;0.97;1', D));
    svg.appendChild(r6);
    var r7 = txt(276, 190, 'rev 7 · escritura atómica', '8', 'var(--ink-mute,#777)');
    r7.appendChild(seq('opacity', '0;0;1;1;0', '0;0.3;0.36;0.97;1', D));
    svg.appendChild(r7);
    var next = popG(430, 178, [
      txt(0, -4, 'siguiente sesión', '8.5', 'var(--blueprint,#3553ff)'),
      txt(0, 10, 'lee el mismo archivo', '7.5', 'var(--ink-mute,#777)')
    ], '0;0.66;0.74;0.92;0.96;1', D);
    svg.appendChild(next);
    svg.appendChild(txt(260, 244, 'el chat se evapora; el repo recuerda', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'MEMORIA DEL REPO', 'el estado sobrevive al límite de la sesión',
      svg,
      'Las burbujas del chat se disuelven cuando termina la sesión; el archivo de estado no. Una escritura pasa por la comprobación de esquema antes de aterrizar, la revisión avanza de forma atómica, y la siguiente sesión, el siguiente agente y el revisor leen todos el mismo archivo versionado en lugar de re-derivar dónde quedó el trabajo.');
  }

  // ── wb-init-probes: health checks light up before the gate opens ───────────
  function initProbes(host) {
    var W = 520, H = 260, D = '4.6s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var probes = ['runtime', 'dependencias', 'rutas', 'pruebas'];
    var i;
    for (i = 0; i < 4; i++) {
      var y = 52 + i * 44;
      var t0 = (0.08 + i * 0.13).toFixed(2), t1 = (0.14 + i * 0.13).toFixed(2);
      svg.appendChild(svgEl('circle', { cx: 70, cy: y, r: 9, fill: 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5' }));
      var lamp = svgEl('circle', { cx: 70, cy: y, r: 9, fill: 'var(--blueprint,#3553ff)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5', opacity: '0' });
      lamp.appendChild(seq('opacity', '0;0;1;1;0', '0;' + t0 + ';' + t1 + ';0.92;1', D));
      svg.appendChild(lamp);
      svg.appendChild(txt(90, y + 4, probes[i], '9', 'var(--ink-soft,#555)', 'start'));
      var row = svgEl('rect', { x: 196, y: y - 5, width: 96, height: 10, rx: '2', fill: 'var(--blueprint,#3553ff)', opacity: '0' });
      row.appendChild(seq('opacity', '0;0;0.75;0.75;0;0', '0;' + t1 + ';' + (0.2 + i * 0.13).toFixed(2) + ';0.88;0.92;1', D));
      svg.appendChild(row);
    }
    svg.appendChild(svgEl('rect', { x: 186, y: 30, width: 116, height: 186, rx: '5', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5' }));
    svg.appendChild(txt(244, 232, 'init_report.json', '8.5', 'var(--ink-mute,#777)'));
    var gate = svgEl('rect', { x: 366, y: 82, width: 8, height: 84, rx: '2', fill: 'var(--ink-soft,#555)' });
    gate.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'translate', values: '0 0;0 0;0 -84;0 -84;0 0', keyTimes: '0;0.62;0.72;0.94;1', dur: D, repeatCount: 'indefinite', calcMode: 'spline', keySplines: sp(4) }));
    svg.appendChild(gate);
    svg.appendChild(txt(370, 66, 'compuerta', '8', 'var(--ink-mute,#777)'));
    var run = dot('6');
    run.appendChild(seq('opacity', '0;1;1;1;0;0', '0;0.04;0.72;0.88;0.92;1', D));
    svg.appendChild(fly(run, 'M340 124 H478', D, '0;0;1;1', '0;0.72;0.86;1'));
    svg.appendChild(txt(452, 150, 'trabajo', '8.5', 'var(--ink-mute,#777)'));
    svg.appendChild(txt(260, 254, 'sondea una vez, persiste las respuestas, luego empieza', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'SCRIPT DE INICIO', 'comprobaciones de salud antes de la primera edición',
      svg,
      'Un script determinista sondea el runtime, las dependencias, las rutas y el comando de pruebas antes de que el agente haga nada más, y escribe cada respuesta en un reporte de inicio. Solo cuando todas las lámparas se iluminan se levanta la compuerta y empieza el trabajo real; una sesión en frío lee el reporte en lugar de pagar de nuevo el impuesto del descubrimiento.');
  }

  // ── wb-scope-bounce: one diff lands in scope, one bounces off the glob ─────
  function scopeBounce(host) {
    var W = 520, H = 250, D = '4.2s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('rect', { x: 300, y: 36, width: 184, height: 84, rx: '5', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.5', 'stroke-dasharray': '6 4' }));
    svg.appendChild(txt(392, 58, 'permitido', '9', 'var(--blueprint,#3553ff)'));
    svg.appendChild(txt(392, 74, 'src/auth/**', '8.5', 'var(--ink-mute,#777)'));
    svg.appendChild(svgEl('rect', { x: 300, y: 140, width: 184, height: 72, rx: '5', fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5' }));
    svg.appendChild(txt(392, 162, 'prohibido', '9', 'var(--warn,#b8870f)'));
    svg.appendChild(txt(392, 178, 'db/** · release/**', '8.5', 'var(--ink-mute,#777)'));
    var edge = svgEl('line', { x1: 300, y1: 140, x2: 300, y2: 212, stroke: 'var(--warn,#b8870f)', 'stroke-width': '2' });
    edge.appendChild(seq('stroke-width', '2;2;6;2;2', '0;0.58;0.62;0.68;1', D));
    svg.appendChild(edge);
    var chipA = svgEl('g', {}, [
      box(-30, -12, 60, 24, 'var(--blueprint,#3553ff)', 'var(--bg,#fafaf5)'),
      txt(0, 3, 'diff A', '8.5', 'var(--blueprint,#3553ff)')
    ]);
    chipA.appendChild(seq('opacity', '0;1;1;0;0', '0;0.05;0.88;0.93;1', D));
    svg.appendChild(fly(chipA, 'M64 98 H388', D, '0;1;1', '0;0.3;1'));
    var chipB = svgEl('g', {}, [
      box(-30, -12, 60, 24, 'var(--warn,#b8870f)', 'var(--bg,#fafaf5)'),
      txt(0, 3, 'diff B', '8.5', 'var(--warn,#b8870f)')
    ]);
    chipB.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.3;0.34;0.85;0.9;1', D));
    svg.appendChild(fly(chipB, 'M64 176 L264 176 L204 196', D, '0;0;0.77;1;1', '0;0.32;0.58;0.7;1'));
    svg.appendChild(popG(150, 232, [txt(0, 3, 'violación: se tocó db/**, reversado', '8.5', 'var(--warn,#b8870f)')],
      '0;0.66;0.73;0.85;0.9;1', D));
    svg.appendChild(txt(150, 40, 'scope_contract.json', '9', 'var(--ink-mute,#777)'));
    svg.appendChild(txt(150, 56, 'permitido + prohibido + reversión', '8', 'var(--ink-mute,#777)'));
    shell(host, 'CONTRATO DE ALCANCE', 'un diff rebota en el glob prohibido',
      svg,
      'El contrato lista dónde puede escribir la tarea y dónde no. Un diff que aterriza dentro del glob permitido pasa; un diff que se desvía hacia una ruta prohibida choca con el límite del contrato, rebota, y se convierte en una violación nombrada con un plan de reversión, capturada por el verificador en lugar de por un revisor dos días después.');
  }

  // ── wb-feedback-loop: captured exit codes route back into the next turn ────
  function feedbackLoop(host) {
    var W = 520, H = 260, D = '5s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(48, 56, 110, 50, 'var(--blueprint,#3553ff)'));
    svg.appendChild(txt(103, 85, 'turno del agente', '10'));
    svg.appendChild(box(218, 56, 100, 50, 'var(--rule-soft,#ddd)'));
    svg.appendChild(txt(268, 79, 'runner', '10'));
    svg.appendChild(txt(268, 94, 'envuelve el cmd', '7.5', 'var(--ink-mute,#777)'));
    svg.appendChild(box(382, 56, 90, 50, 'var(--rule-soft,#ddd)'));
    svg.appendChild(txt(427, 85, 'shell', '10'));
    svg.appendChild(box(190, 168, 168, 52, 'var(--rule-soft,#ddd)', 'var(--bg,#fafaf5)'));
    svg.appendChild(txt(274, 186, 'feedback_record.jsonl', '8.5', 'var(--ink-soft,#555)'));
    var rec1 = txt(274, 204, 'exit 1 · stderr capturado', '8.5', 'var(--warn,#b8870f)');
    rec1.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.24;0.29;0.6;0.64;1', D));
    svg.appendChild(rec1);
    var rec2 = txt(274, 204, 'exit 0 · 412ms', '8.5', 'var(--blueprint,#3553ff)');
    rec2.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.76;0.81;0.95;0.98;1', D));
    svg.appendChild(rec2);
    svg.appendChild(svgEl('path', { d: 'M427 106 L427 194 L358 194', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
    svg.appendChild(svgEl('path', { d: 'M190 194 L103 194 L103 106', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
    var runs = [
      ['M158 74 L382 74', '0;0.03;0.17;0.2;1', '0;1;1', '0;0.18;1', 'var(--blueprint,#3553ff)', '0;1;1;0;0'],
      ['M427 106 L427 194 L358 194', '0;0.2;0.28;0.31;1', '0;0;1;1', '0;0.2;0.29;1', 'var(--warn,#b8870f)', '0;0;1;0;0'],
      ['M190 194 L103 194 L103 106', '0;0.34;0.46;0.49;1', '0;0;1;1', '0;0.34;0.47;1', 'var(--warn,#b8870f)', '0;0;1;0;0'],
      ['M158 88 L382 88', '0;0.55;0.69;0.72;1', '0;0;1;1', '0;0.55;0.7;1', 'var(--blueprint,#3553ff)', '0;0;1;0;0'],
      ['M427 106 L427 194 L358 194', '0;0.72;0.8;0.83;1', '0;0;1;1', '0;0.72;0.81;1', 'var(--blueprint,#3553ff)', '0;0;1;0;0']
    ];
    var i;
    for (i = 0; i < runs.length; i++) {
      var m = dot('4.5', runs[i][4]);
      m.appendChild(seq('opacity', runs[i][5], runs[i][1], D));
      svg.appendChild(fly(m, runs[i][0], D, runs[i][2], runs[i][3]));
    }
    svg.appendChild(txt(260, 246, 'el error regresa; el reintento reacciona a hechos', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'BUCLE DE FEEDBACK', 'los códigos de salida fluyen de vuelta al turno',
      svg,
      'Cada comando pasa por el runner, que captura stdout, stderr, código de salida y duración en un registro estructurado. La primera ejecución falla con exit 1 y ese registro, no la imaginación del agente sobre la salida, regresa al siguiente turno; el reintento luego se gana su exit 0 sobre el mismo rastro de evidencia que leerá la compuerta.');
  }

  // ── wb-gate-sequence: a diff clears three gates, the fourth blocks it ──────
  function gateSequence(host) {
    var W = 520, H = 240, D = '4.6s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('line', { x1: 40, y1: 120, x2: 480, y2: 120, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
    var gx = [150, 240, 330, 420];
    var names = ['reglas', 'alcance', 'feedback', 'aceptación'];
    var i;
    for (i = 0; i < 4; i++) {
      var bar = svgEl('rect', { x: gx[i] - 4, y: 84, width: 8, height: 72, rx: '2', fill: i < 3 ? 'var(--ink-soft,#555)' : 'var(--warn,#b8870f)' });
      if (i < 3) {
        var tp = (0.12 + i * 0.18).toFixed(2), tq = (0.2 + i * 0.18).toFixed(2), tr = (0.3 + i * 0.18).toFixed(2);
        bar.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'translate', values: '0 0;0 0;0 -46;0 -46;0 0;0 0', keyTimes: '0;' + tp + ';' + tq + ';' + tr + ';' + (0.38 + i * 0.18).toFixed(2) + ';1', dur: D, repeatCount: 'indefinite', calcMode: 'spline', keySplines: sp(5) }));
      } else {
        bar.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'translate', values: '0 0;0 0;3 0;-3 0;0 0;0 0', keyTimes: '0;0.68;0.7;0.72;0.74;1', dur: D, repeatCount: 'indefinite' }));
      }
      svg.appendChild(bar);
      svg.appendChild(txt(gx[i], 174, names[i], '8.5', i < 3 ? 'var(--ink-mute,#777)' : 'var(--warn,#b8870f)'));
    }
    var chip = svgEl('g', {}, [
      box(-26, -12, 52, 24, 'var(--blueprint,#3553ff)', 'var(--bg,#fafaf5)'),
      txt(0, 3, 'diff', '9', 'var(--blueprint,#3553ff)')
    ]);
    chip.appendChild(seq('opacity', '0;1;1;0;0', '0;0.05;0.9;0.95;1', D));
    svg.appendChild(fly(chip, 'M62 120 H388', D, '0;1;1', '0;0.66;1'));
    svg.appendChild(popG(300, 52, [txt(0, 3, 'bloqueado: la aceptación nunca corrió', '9', 'var(--warn,#b8870f)')],
      '0;0.72;0.78;0.9;0.94;1', D));
    svg.appendChild(popG(260, 210, [txt(0, 3, 'verification_report.json · passed: false', '8.5', 'var(--ink-mute,#777)')],
      '0;0.78;0.84;0.92;0.96;1', D));
    shell(host, 'COMPUERTA DE VERIFICACIÓN', 'compuertas ordenadas, un veredicto',
      svg,
      'La compuerta es una función determinista sobre artefactos que el agente ya produjo: el reporte de reglas, el reporte de alcance, los registros de feedback y el diff. El cambio aprueba reglas, alcance y feedback, pero la aceptación no tiene registro de haber corrido, así que la compuerta final se queda baja y done se queda en false, diga lo que diga el chat.');
  }

  // ── wb-builder-marker: artifacts cross the wall to an independent marker ───
  function builderMarker(host) {
    var W = 520, H = 250, D = '4.4s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('line', { x1: 260, y1: 30, x2: 260, y2: 96, stroke: 'var(--ink-soft,#555)', 'stroke-width': '2' }));
    svg.appendChild(svgEl('line', { x1: 260, y1: 128, x2: 260, y2: 200, stroke: 'var(--ink-soft,#555)', 'stroke-width': '2' }));
    svg.appendChild(box(50, 82, 120, 54, 'var(--blueprint,#3553ff)'));
    svg.appendChild(txt(110, 106, 'constructor', '10.5'));
    svg.appendChild(txt(110, 122, 'escribió el cambio', '7.5', 'var(--ink-mute,#777)'));
    svg.appendChild(box(350, 82, 130, 54, 'var(--rule-soft,#ddd)'));
    var rev = svgEl('rect', { x: 352, y: 84, width: 126, height: 50, rx: '3', fill: 'var(--blueprint,#3553ff)', opacity: '0' });
    rev.appendChild(seq('opacity', '0;0;0.3;0;0', '0;0.4;0.47;0.54;1', D));
    svg.appendChild(rev);
    svg.appendChild(txt(415, 106, 'revisor', '10.5'));
    svg.appendChild(txt(415, 122, 'solo lectura, prompt propio', '7.5', 'var(--ink-mute,#777)'));
    var bundle = svgEl('g', {}, [
      svgEl('rect', { x: -24, y: -16, width: 44, height: 24, rx: '3', fill: 'var(--bg-surface,#eee)', stroke: 'none' }),
      svgEl('rect', { x: -18, y: -8, width: 44, height: 24, rx: '3', fill: 'var(--bg,#fafaf5)', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.2' }),
      txt(4, 8, 'artefactos', '7', 'var(--blueprint,#3553ff)')
    ]);
    bundle.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.08;0.14;0.36;0.4;1', D));
    svg.appendChild(fly(bundle, 'M196 110 L318 110', D, '0;0;1;1', '0;0.14;0.34;1'));
    svg.appendChild(popG(415, 190, [
      box(-62, -20, 124, 40, 'var(--rule-soft,#ddd)', 'var(--bg,#fafaf5)'),
      txt(0, -3, 'review_report.json', '8.5', 'var(--ink-soft,#555)'),
      txt(0, 12, 'puntuado por línea de rúbrica', '7.5', 'var(--ink-mute,#777)'),
      svgEl('circle', { cx: 48, cy: -12, r: 10, fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5' })
    ], '0;0.56;0.66;0.9;0.94;1', D));
    svg.appendChild(txt(260, 236, 'los artefactos cruzan el muro; las ediciones nunca cruzan de vuelta', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'AGENTE REVISOR', 'la salida del constructor cruza a un evaluador',
      svg,
      'El constructor no puede calificar su propio trabajo, así que sus artefactos pasan por una ranura en el muro hacia un segundo bucle con un system prompt distinto, una meta distinta y acceso de solo lectura. El revisor califica contra una rúbrica línea por línea y emite un reporte; nada de lo que hace puede modificar lo que produjo el constructor.');
  }

  // ── wb-handoff-packet: state arcs across the gap between sessions ──────────
  function handoffPacket(host) {
    var W = 520, H = 260, D = '5.2s';
    host.setAttribute('data-static-time', '1.04');
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var left = svgEl('g', {}, [
      svgEl('rect', { x: 40, y: 50, width: 172, height: 124, rx: '5', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5' }),
      txt(126, 68, 'sesión n', '9', 'var(--ink-mute,#777)')
    ]);
    left.appendChild(seq('opacity', '1;1;0.3;0.3;1', '0;0.5;0.58;0.96;1', D));
    svg.appendChild(left);
    var chips = [['estado', 70, 96], ['veredicto', 70, 128], ['revisión', 70, 160]];
    var i;
    for (i = 0; i < 3; i++) {
      var c = svgEl('g', {}, [
        svgEl('rect', { x: -26, y: -10, width: 52, height: 20, rx: '3', fill: 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.2' }),
        txt(0, 3, chips[i][0], '7.5', 'var(--ink-soft,#555)')
      ]);
      c.appendChild(seq('opacity', '0;1;1;0;0', '0;' + (0.04 + i * 0.03).toFixed(2) + ';0.3;0.36;1', D));
      svg.appendChild(fly(c, 'M' + (chips[i][1] + 26) + ' ' + chips[i][2] + ' L172 150', D, '0;0;1;1', '0;0.22;0.34;1'));
    }
    var packet = svgEl('g', {}, [
      box(-34, -15, 68, 30, 'var(--blueprint,#3553ff)', 'var(--bg,#fafaf5)'),
      txt(0, 4, 'handoff', '8.5', 'var(--blueprint,#3553ff)')
    ]);
    packet.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.34;0.4;0.62;0.66;1', D));
    packet.appendChild(svgEl('animateMotion', { path: 'M172 150 Q260 76 348 150', dur: D, repeatCount: 'indefinite', keyPoints: '0;0;1;1', keyTimes: '0;0.44;0.6;1', calcMode: 'spline', keySplines: '0.23 1 0.32 1;0.23 1 0.32 1;0.23 1 0.32 1' }));
    svg.appendChild(packet);
    var gap = txt(260, 44, 'límite de sesión', '8.5', 'var(--warn,#b8870f)');
    gap.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.44;0.5;0.62;0.66;1', D));
    svg.appendChild(gap);
    var right = svgEl('g', {}, [
      svgEl('rect', { x: 308, y: 50, width: 172, height: 124, rx: '5', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.5' }),
      txt(394, 68, 'sesión n+1', '9', 'var(--blueprint,#3553ff)')
    ]);
    right.appendChild(seq('opacity', '0.3;0.3;1;1;0.3', '0;0.58;0.66;0.96;1', D));
    svg.appendChild(right);
    svg.appendChild(popG(394, 132, [
      txt(0, -4, 'primera acción:', '8', 'var(--ink-mute,#777)'),
      txt(0, 10, 'reexecuta la prueba fallida', '8.5', 'var(--ink,#1a1a1a)')
    ], '0;0.68;0.76;0.92;0.96;1', D));
    svg.appendChild(txt(260, 244, 'qué cambió, qué falló, qué sigue, qué hacer primero', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'HANDOFF MULTI-SESIÓN', 'un paquete lleva estado a través del vacío',
      svg,
      'Al final de la sesión, el workbench comprime estado, veredicto y revisión en un paquete de handoff y lo lanza a través del límite. La sesión vieja se apaga, la nueva se enciende ya sabiendo su primera acción, así el siguiente agente es productivo en el primer minuto en lugar de gastar treinta redescubriendo los últimos treinta segundos.');
  }

  // ── wb-ab-runs: the same task through both pipelines, five outcomes each ───
  function abRuns(host) {
    var W = 520, H = 260, D = '4.8s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(170, 24, 180, 26, 'var(--blueprint,#3553ff)', 'var(--bg,#fafaf5)'));
    svg.appendChild(txt(260, 41, 'tarea: validar /signup', '9', 'var(--blueprint,#3553ff)'));
    svg.appendChild(svgEl('path', { d: 'M200 50 L130 74', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.4' }));
    svg.appendChild(svgEl('path', { d: 'M320 50 L390 74', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.4' }));
    svg.appendChild(txt(130, 90, 'solo prompt', '9.5', 'var(--warn,#b8870f)'));
    svg.appendChild(txt(390, 90, 'workbench', '9.5', 'var(--blueprint,#3553ff)'));
    var metrics = ['pruebas aprobadas', 'alcance sostenido', 'feedback real', 'handoff usable', 'sin reversiones'];
    var passA = [false, false, true, false, false];
    var i;
    for (i = 0; i < 5; i++) {
      var y = 112 + i * 24;
      svg.appendChild(txt(260, y + 4, metrics[i], '8.5', 'var(--ink-mute,#777)'));
      var tA = (0.14 + i * 0.1).toFixed(2), tA1 = (0.2 + i * 0.1).toFixed(2);
      var tB = (0.19 + i * 0.1).toFixed(2), tB1 = (0.25 + i * 0.1).toFixed(2);
      var mA = passA[i]
        ? svgEl('path', { d: 'M-5 0 L-1 4 L6 -5', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2.2' })
        : svgEl('path', { d: 'M-4 -4 L4 4 M4 -4 L-4 4', fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '2.2' });
      svg.appendChild(popG(130, y, [mA], '0;' + tA + ';' + tA1 + ';0.9;0.94;1', D));
      var mB = svgEl('path', { d: 'M-5 0 L-1 4 L6 -5', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2.2' });
      svg.appendChild(popG(390, y, [mB], '0;' + tB + ';' + tB1 + ';0.9;0.94;1', D));
    }
    svg.appendChild(popG(130, 244, [txt(0, 3, '1 / 5', '11', 'var(--warn,#b8870f)')], '0;0.74;0.8;0.9;0.94;1', D));
    svg.appendChild(popG(390, 244, [txt(0, 3, '5 / 5', '11', 'var(--blueprint,#3553ff)')], '0;0.78;0.84;0.9;0.94;1', D));
    shell(host, 'ANTES / DESPUÉS', 'una tarea, dos pipelines, cinco resultados',
      svg,
      'La misma tarea corre dos veces sobre el mismo repo: una vez solo con prompt, una vez por el workbench completo. Cinco resultados medidos hacen el argumento: pruebas, alcance, registros de feedback, calidad del handoff y reversiones. El modelo es idéntico en ambos carriles; las superficies son la única variable, y el conteo es el caso que le entregas a un escéptico.');
  }

  // ── wb-pack-install: the workbench pack copied into a target repo ──────────
  function packInstall(host) {
    var W = 520, H = 250, D = '4.8s';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('rect', { x: 36, y: 44, width: 158, height: 158, rx: '5', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.5' }));
    svg.appendChild(txt(115, 36, 'agent-workbench-pack/', '8.5', 'var(--blueprint,#3553ff)'));
    svg.appendChild(svgEl('rect', { x: 326, y: 44, width: 158, height: 158, rx: '5', fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.5' }));
    svg.appendChild(txt(405, 36, 'repo destino', '8.5', 'var(--ink-mute,#777)'));
    var rows = ['AGENTS.md', 'schemas/', 'scripts/', 'docs/templates/'];
    var i;
    for (i = 0; i < 4; i++) {
      var y = 66 + i * 34;
      svg.appendChild(svgEl('rect', { x: 48, y: y - 9, width: 134, height: 20, rx: '2', fill: 'var(--bg-surface,#eee)' }));
      svg.appendChild(txt(54, y + 4, rows[i], '8', 'var(--ink-soft,#555)', 'start'));
      var slot = svgEl('rect', { x: 338, y: y - 9, width: 134, height: 20, rx: '2', fill: 'var(--bg-surface,#eee)', 'fill-opacity': '0', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.2', 'stroke-dasharray': '4 3' });
      var ta = (0.22 + i * 0.11).toFixed(2);
      slot.appendChild(seq('fill-opacity', '0;0;1;1;0', '0;' + ta + ';' + (0.26 + i * 0.11).toFixed(2) + ';0.94;1', D));
      slot.appendChild(seq('stroke-dasharray', '4 3;4 3;1 0;1 0;4 3', '0;' + ta + ';' + (0.26 + i * 0.11).toFixed(2) + ';0.94;1', D));
      svg.appendChild(slot);
      var chip = svgEl('rect', { x: -14, y: -6, width: 28, height: 12, rx: '2', fill: 'var(--blueprint,#3553ff)' });
      var g = svgEl('g', {}, [chip]);
      g.appendChild(seq('opacity', '0;0;1;0;0', '0;' + (0.1 + i * 0.11).toFixed(2) + ';' + (0.16 + i * 0.11).toFixed(2) + ';' + ta + ';1', D));
      svg.appendChild(fly(g, 'M182 ' + y + ' L338 ' + y, D, '0;0;1;1', '0;' + (0.1 + i * 0.11).toFixed(2) + ';' + ta + ';1'));
    }
    svg.appendChild(txt(260, 110, 'bin/install.sh', '8.5', 'var(--ink-mute,#777)'));
    var rerun = svgEl('line', { x1: 194, y1: 170, x2: 326, y2: 170, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5', 'stroke-dasharray': '5 4' });
    rerun.appendChild(seq('opacity', '0;0;1;1;0;0', '0;0.72;0.76;0.86;0.9;1', D));
    svg.appendChild(rerun);
    svg.appendChild(popG(260, 190, [txt(0, 3, 'segunda ejecución: ya presente, omitido', '8', 'var(--warn,#b8870f)')],
      '0;0.78;0.84;0.9;0.94;1', D));
    svg.appendChild(txt(260, 234, 'un comando despliega el workbench, de forma idempotente', '9.5', 'var(--ink-mute,#777)'));
    shell(host, 'PACK DE WORKBENCH', 'cp -r y el agente trabaja mañana',
      svg,
      'El capstone comprime once lecciones de superficies en un directorio versionado: el router, los esquemas, los scripts, las plantillas y un único instalador. Cada archivo aterriza en su ranura en el repo destino, y una segunda ejecución detecta lo que ya está presente y lo omite, así que el pack se puede reaplicar para siempre sin riesgo.');
  }

  LF.register({
    'wb-runtime-spawn': runtimeSpawn,
    'wb-trace-ingest': traceIngest,
    'wb-runtime-shapes': runtimeShapes,
    'wb-seven-surfaces': sevenSurfaces,
    'wb-three-files': threeFiles,
    'wb-rule-checkoff': ruleCheckoff,
    'wb-state-persist': statePersist,
    'wb-init-probes': initProbes,
    'wb-scope-bounce': scopeBounce,
    'wb-feedback-loop': feedbackLoop,
    'wb-gate-sequence': gateSequence,
    'wb-builder-marker': builderMarker,
    'wb-handoff-packet': handoffPacket,
    'wb-ab-runs': abRuns,
    'wb-pack-install': packInstall
  });
})();
