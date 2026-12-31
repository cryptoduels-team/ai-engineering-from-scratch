/* figures-tools3.js - animated lesson figures for Phase 13 tools and
   protocols, batch three. Loads after lesson-figures.js and registers
   through window.LF. No deps, ES5 only, theme via CSS vars, SMIL only.
   Authoring: a ```figure block naming one of the t3- widgets below. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;
  var EASE = '0.23 1 0.32 1';

  function out(svg) { return el('div', { class: 'lf-out' }, [svg]); }
  function cap(text) { return el('div', { class: 'lf-cap' }, [text]); }
  function head(label, hint) {
    return el('div', { class: 'lf-head' }, [
      el('span', { class: 'lf-label' }, [label]),
      el('span', {}, [hint])
    ]);
  }
  function txt(x, y, s, size, fill, anchor) {
    var t = svgEl('text', {
      x: x, y: y, 'text-anchor': anchor || 'middle',
      'font-family': 'var(--font-mono,monospace)', 'font-size': size || '11',
      fill: fill || 'var(--ink-soft,#555)'
    });
    t.appendChild(document.createTextNode(s));
    return t;
  }
  function box(x, y, w, h, stroke) {
    return svgEl('rect', {
      x: x, y: y, width: w, height: h, rx: '4',
      fill: 'var(--bg-surface,#eee)',
      stroke: stroke || 'var(--rule-soft,#ddd)', 'stroke-width': '1.4'
    });
  }
  function anim(attr, vals, keyTimes, dur, extra) {
    var a = { attributeName: attr, values: vals, keyTimes: keyTimes, dur: dur, repeatCount: 'indefinite' };
    if (extra) { for (var k in extra) { a[k] = extra[k]; } }
    return svgEl('animate', a);
  }
  // packet: group moving along a path, parked at the ends via keyPoints,
  // visible only during its keyTimes window so loops stay in sync
  function packet(kids, path, dur, moveTimes, opVals, opTimes) {
    var g = svgEl('g', { opacity: '0' }, kids);
    g.appendChild(svgEl('animateMotion', {
      path: path, dur: dur, repeatCount: 'indefinite', calcMode: 'linear',
      keyPoints: '0;0;1;1', keyTimes: moveTimes
    }));
    g.appendChild(anim('opacity', opVals, opTimes, dur));
    return g;
  }
  // entry: fade in from opacity 0 at 95 percent size, eased, frozen once done
  function enter(x, y, begin, kids) {
    var inner = svgEl('g', { opacity: '0' }, kids);
    inner.appendChild(svgEl('animate', {
      attributeName: 'opacity', values: '0;1', keyTimes: '0;1', dur: '0.55s',
      begin: begin, fill: 'freeze', calcMode: 'spline', keySplines: EASE
    }));
    inner.appendChild(svgEl('animateTransform', {
      attributeName: 'transform', type: 'scale', values: '0.95;1', keyTimes: '0;1',
      dur: '0.55s', begin: begin, fill: 'freeze', calcMode: 'spline', keySplines: EASE
    }));
    return svgEl('g', { transform: 'translate(' + x + ' ' + y + ')' }, [inner]);
  }
  function chip(w, label) {
    return [
      svgEl('rect', { x: -w / 2, y: -10, width: w, height: 20, rx: '3', fill: 'var(--blueprint,#3553ff)' }),
      txt(0, 4, label, '9', 'var(--bg,#fafaf5)')
    ];
  }

  // t3-dispatch-loop: JSON-RPC lines in on stdin, matched responses on stdout
  function dispatchLoop(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(svgEl('line', { x1: 20, y1: 80, x2: 188, y2: 80, stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.4' }));
    svg.appendChild(svgEl('line', { x1: 332, y1: 80, x2: 500, y2: 80, stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.4' }));
    svg.appendChild(svgEl('line', { x1: 20, y1: 180, x2: 188, y2: 180, stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.4' }));
    svg.appendChild(svgEl('line', { x1: 332, y1: 180, x2: 500, y2: 180, stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.4', 'stroke-dasharray': '3 5' }));
    svg.appendChild(txt(20, 66, 'stdin', '9', 'var(--ink-mute,#777)', 'start'));
    svg.appendChild(txt(500, 66, 'stdout', '9', 'var(--ink-mute,#777)', 'end'));
    svg.appendChild(txt(500, 168, 'nada escrito', '8', 'var(--ink-mute,#777)', 'end'));
    svg.appendChild(enter(260, 130, '0.1s', [
      box(-72, -60, 144, 120),
      txt(0, -34, 'despacho', '11', 'var(--ink,#1a1a1a)'),
      txt(0, -16, 'con id: responder', '8', 'var(--ink-mute,#777)'),
      txt(0, 0, 'sin id: consumir', '8', 'var(--ink-mute,#777)'),
      txt(0, 42, 'registra a stderr', '8', 'var(--warn,#b8870f)')
    ]));
    svg.appendChild(packet(chip(66, 'req id:7'), 'M46 80 L186 80', '6s',
      '0;0.04;0.3;1', '0;1;1;0;0', '0;0.05;0.28;0.33;1'));
    svg.appendChild(packet(chip(70, 'resp id:7'), 'M336 80 L474 80', '6s',
      '0;0.42;0.62;1', '0;0;1;1;0;0', '0;0.42;0.44;0.6;0.64;1'));
    svg.appendChild(packet(chip(84, 'notification'), 'M48 180 L230 180', '6s',
      '0;0.55;0.8;1', '0;0;1;1;0;0', '0;0.55;0.57;0.8;0.88;1'));
    host.appendChild(el('div', { class: 'lf' }, [
      head('BUCLE DE DESPACHO', 'una línea JSON entra, una línea emparejada sale'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('El servidor lee un objeto JSON por línea desde stdin. Un mensaje con id es una petición y debe producir exactamente una respuesta con el mismo id en stdout. Una notificación no tiene id y no produce nada. Cualquier otra cosa impresa en stdout corrompe el cable, y por eso la salida de depuración va a stderr.')
    ]));
  }

  // t3-primitive-sort: a capability routes to tool, resource, or prompt
  function primitiveSort(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    svg.appendChild(txt(260, 20, 'capacidad', '9', 'var(--ink-mute,#777)'));
    svg.appendChild(enter(260, 110, '0.1s', [
      svgEl('polygon', { points: '0,-28 46,0 0,28 -46,0', fill: 'var(--bg-surface,#eee)', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1.4' }),
      txt(0, 4, '¿unidad?', '10', 'var(--ink,#1a1a1a)')
    ]));
    var bins = [
      { x: 90, t: 'tool', s: 'mutar o buscar', d: '0.2s' },
      { x: 260, t: 'resource', s: 'adjuntar como contexto', d: '0.32s' },
      { x: 430, t: 'prompt', s: 're-ejecutar workflow', d: '0.44s' }
    ];
    var i;
    for (i = 0; i < 3; i++) {
      svg.appendChild(enter(bins[i].x, 208, bins[i].d, [
        box(-62, -24, 124, 48),
        txt(0, -3, bins[i].t, '11', 'var(--blueprint,#3553ff)'),
        txt(0, 13, bins[i].s, '8', 'var(--ink-mute,#777)')
      ]));
    }
    svg.appendChild(packet(chip(94, 'notes_search'), 'M260 34 L260 100 C260 152 90 140 90 178', '6s',
      '0;0.03;0.29;1', '0;1;1;0;0', '0;0.04;0.28;0.32;1'));
    svg.appendChild(packet(chip(78, 'notes://42'), 'M260 34 L260 178', '6s',
      '0;0.36;0.62;1', '0;0;1;1;0;0', '0;0.36;0.38;0.61;0.65;1'));
    svg.appendChild(packet(chip(94, '/review_note'), 'M260 34 L260 100 C260 152 430 140 430 178', '6s',
      '0;0.69;0.95;1', '0;0;1;1;0;0', '0;0.69;0.71;0.94;0.98;1'));
    host.appendChild(el('div', { class: 'lf' }, [
      head('CLASIFICACIÓN DE PRIMITIVAS', 'tool, resource o prompt'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('No todo es una tool. Si el modelo debe decidir llamarla por consulta, es una tool. Si el usuario la adjunta como contexto, es un resource. Si la unidad reutilizable es un workflow completo, es un prompt. Ordenar un servidor de notas así elimina idas y vueltas al modelo para lecturas simples y le da a cada capacidad la superficie UX que los hosts ya construyen para ella.')
    ]));
  }

  // t3-sampling-flip: deprecated Sampling expressed through current MRTR
  function samplingFlip(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 230' });
    svg.appendChild(enter(105, 115, '0.1s', [
      box(-80, -55, 160, 110),
      txt(0, -32, 'cliente', '11', 'var(--ink,#1a1a1a)'),
      txt(0, -16, 'LLM + facturación', '8', 'var(--ink-mute,#777)'),
      txt(12, 38, 'clave de API', '8', 'var(--warn,#b8870f)', 'start')
    ]));
    svg.appendChild(enter(415, 115, '0.25s', [
      box(-80, -55, 160, 110),
      txt(0, -32, 'servidor', '11', 'var(--ink,#1a1a1a)'),
      txt(0, -16, 'dueño del bucle', '8', 'var(--ink-mute,#777)'),
      txt(0, 38, 'sin credenciales', '8', 'var(--ink-mute,#777)')
    ]));
    var key = svgEl('circle', { cx: 98, cy: 150, r: 5, fill: 'var(--warn,#b8870f)' });
    key.appendChild(anim('opacity', '0.45;1;0.45', '0;0.5;1', '3s'));
    svg.appendChild(key);
    svg.appendChild(txt(260, 74, 'tools/call + request meta', '8', 'var(--ink-mute,#777)'));
    svg.appendChild(txt(260, 116, 'input_required + sampling inputRequest', '8', 'var(--ink-mute,#777)'));
    svg.appendChild(txt(260, 158, 'retry + inputResponses', '8', 'var(--ink-mute,#777)'));
    svg.appendChild(packet(chip(46, 'llamar'), 'M187 86 L333 86', '5.5s',
      '0;0.02;0.24;1', '0;1;1;0;0', '0;0.03;0.23;0.27;1'));
    svg.appendChild(packet(chip(46, 'pedir'), 'M333 128 L187 128', '5.5s',
      '0;0.34;0.56;1', '0;0;1;1;0;0', '0;0.34;0.36;0.55;0.59;1'));
    svg.appendChild(packet(chip(56, 'responder'), 'M187 170 L333 170', '5.5s',
      '0;0.66;0.88;1', '0;0;1;1;0;0', '0;0.66;0.68;0.87;0.92;1'));
    host.appendChild(el('div', { class: 'lf' }, [
      head('SAMPLING OBSOLETO VÍA MRTR', 'sin petición inversa no solicitada'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('Sampling está obsoleto para diseños nuevos de MCP; llama directamente a un proveedor de modelos en su lugar. Un servidor de compatibilidad no envía una petición inversa en el protocolo actual. Devuelve resultType input_required con un sampling inputRequest, el cliente obtiene la finalización bajo su propia política, y luego reintenta el método original con inputResponses y el requestState exacto.')
    ]));
  }

  // t3-roots-boundary: explicit resource scope replaces Roots in new designs
  function rootsBoundary(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(enter(80, 108, '0.1s', [
      box(-58, -30, 116, 60),
      txt(0, -4, 'servidor de notas', '10', 'var(--ink,#1a1a1a)'),
      txt(0, 13, 'valida el scope', '8', 'var(--ink-mute,#777)')
    ]));
    svg.appendChild(enter(375, 92, '0.25s', [
      svgEl('rect', { x: -125, y: -66, width: 250, height: 132, rx: '5', fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6', 'stroke-dasharray': '6 5' }),
      txt(0, -50, 'arg de tool: scope=file:///project/Notes', '9', 'var(--blueprint,#3553ff)'),
      box(-52, -16, 104, 34),
      txt(0, 5, 'meeting.md', '9', 'var(--ink,#1a1a1a)')
    ]));
    svg.appendChild(enter(375, 210, '0.4s', [
      txt(0, 0, '~/.ssh/id_rsa', '9', 'var(--ink-mute,#777)')
    ]));
    svg.appendChild(packet(chip(46, 'leer'), 'M140 96 C220 96 240 93 318 93', '5s',
      '0;0.04;0.3;1', '0;1;1;0;0', '0;0.05;0.29;0.34;1'));
    var ok = svgEl('circle', { cx: 322, cy: 93, r: 6, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6', opacity: '0' });
    ok.appendChild(anim('r', '6;16;6', '0;0.5;1', '5s'));
    ok.appendChild(anim('opacity', '0;0;0.9;0;0', '0;0.3;0.36;0.44;1', '5s'));
    svg.appendChild(ok);
    svg.appendChild(packet(chip(46, 'leer'), 'M140 124 C220 160 240 200 302 207', '5s',
      '0;0.52;0.78;1', '0;0;1;1;0;0', '0;0.52;0.54;0.78;0.86;1'));
    var rej = txt(375, 232, 'fuera de la raíz: rechazado', '9', 'var(--warn,#b8870f)');
    rej.setAttribute('opacity', '0');
    rej.appendChild(anim('opacity', '0;0;1;1;0', '0;0.78;0.82;0.94;1', '5s'));
    svg.appendChild(rej);
    host.appendChild(el('div', { class: 'lf' }, [
      head('SCOPE DE RECURSOS EXPLÍCITO', 'Roots está obsoleto para diseños nuevos'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('Pasa el directorio autorizado o la URI de recurso como un argumento explícito de tool, una referencia de recurso, o una configuración del servidor. El servidor resuelve y contiene cada ruta antes del acceso, así que la lectura interior tiene éxito y la ruta exterior se rechaza. MCP Roots sigue disponible solo durante su ventana de obsolescencia y nunca reemplaza la autorización ni un sandbox del SO.')
    ]));
  }

  // t3-ui-sandbox: a ui:// payload renders in an iframe, postMessage hops out
  function uiSandbox(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    svg.appendChild(enter(85, 125, '0.1s', [
      box(-60, -34, 120, 68),
      txt(0, -8, 'servidor MCP', '10', 'var(--ink,#1a1a1a)'),
      txt(0, 10, 'ui://notes/timeline', '8', 'var(--blueprint,#3553ff)')
    ]));
    svg.appendChild(enter(370, 125, '0.25s', [
      box(-125, -95, 250, 190),
      txt(0, -78, 'ventana del host', '9', 'var(--ink-mute,#777)'),
      txt(0, 82, 'sin red salvo que se conceda', '8', 'var(--ink-mute,#777)')
    ]));
    svg.appendChild(enter(370, 115, '0.9s', [
      svgEl('rect', { x: -100, y: -55, width: 200, height: 110, rx: '4', fill: 'var(--bg,#fafaf5)', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6' }),
      txt(0, -38, 'iframe en sandbox', '9', 'var(--blueprint,#3553ff)'),
      svgEl('rect', { x: -80, y: -22, width: 160, height: 12, rx: '2', fill: 'var(--bg-surface,#eee)' }),
      svgEl('rect', { x: -80, y: -2, width: 118, height: 12, rx: '2', fill: 'var(--bg-surface,#eee)' }),
      svgEl('rect', { x: -80, y: 18, width: 140, height: 12, rx: '2', fill: 'var(--bg-surface,#eee)' }),
      txt(0, 47, 'CSP blindada', '8', 'var(--warn,#b8870f)')
    ]));
    svg.appendChild(packet(chip(46, 'html'), 'M147 125 L266 125', '5s',
      '0;0.03;0.27;1', '0;1;1;0;0', '0;0.04;0.26;0.31;1'));
    var hop1 = svgEl('circle', { r: 4, fill: 'var(--blueprint,#3553ff)', opacity: '0' }, []);
    hop1.appendChild(svgEl('animateMotion', { path: 'M340 170 C340 196 340 196 340 212', dur: '5s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;0.45;0.6;1' }));
    hop1.appendChild(anim('opacity', '0;0;1;1;0;0', '0;0.45;0.47;0.58;0.62;1', '5s'));
    svg.appendChild(hop1);
    var hop2 = svgEl('circle', { r: 4, fill: 'var(--ink-soft,#555)', opacity: '0' }, []);
    hop2.appendChild(svgEl('animateMotion', { path: 'M400 212 C400 196 400 196 400 170', dur: '5s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;0.68;0.83;1' }));
    hop2.appendChild(anim('opacity', '0;0;1;1;0;0', '0;0.68;0.7;0.81;0.85;1', '5s'));
    svg.appendChild(hop2);
    svg.appendChild(txt(485, 196, 'postMessage', '8', 'var(--ink-mute,#777)', 'end'));
    host.appendChild(el('div', { class: 'lf' }, [
      head('SANDBOX DE APPS MCP', 'ui:// dentro de un iframe, mensajes por encima del muro'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('Un resultado de tool nombra un recurso ui:// cuyo HTML el host renderiza dentro de un iframe en sandbox. El frame recibe una CSP blindada y sin red salvo que los metadatos la concedan, así que la única entrada o salida es el diminuto dialecto JSON-RPC de postMessage saltando el muro del sandbox. Un solo bundle HTML se renderiza igual en todo cliente compatible.')
    ]));
  }

  // t3-scope-stepup: 403 with WWW-Authenticate, consent, retry with more scope
  function scopeStepup(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    svg.appendChild(enter(70, 90, '0.1s', [
      box(-50, -30, 100, 60),
      txt(0, 5, 'client', '11', 'var(--ink,#1a1a1a)')
    ]));
    svg.appendChild(enter(450, 90, '0.25s', [
      box(-50, -30, 100, 60),
      txt(0, -3, 'server', '11', 'var(--ink,#1a1a1a)'),
      txt(0, 14, 'necesita escritura', '8', 'var(--ink-mute,#777)')
    ]));
    svg.appendChild(enter(260, 208, '0.4s', [
      box(-70, -24, 140, 48),
      txt(0, -2, 'consentimiento del usuario', '10', 'var(--ink,#1a1a1a)'),
      txt(0, 14, '¿conceder notes:write?', '8', 'var(--ink-mute,#777)')
    ]));
    svg.appendChild(packet(chip(84, 'notes:read'), 'M122 72 L398 72', '6s',
      '0;0.02;0.2;1', '0;1;1;0;0', '0;0.03;0.19;0.23;1'));
    var deny = svgEl('g', { opacity: '0' }, chip(102, '403 step-up'));
    deny.appendChild(svgEl('animateMotion', { path: 'M398 108 L122 108', dur: '6s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;0.24;0.42;1' }));
    deny.appendChild(anim('opacity', '0;0;1;1;0;0', '0;0.24;0.26;0.41;0.45;1', '6s'));
    deny.firstChild.setAttribute('fill', 'var(--warn,#b8870f)');
    svg.appendChild(deny);
    svg.appendChild(txt(260, 128, 'WWW-Authenticate: scope=notes:write', '8', 'var(--warn,#b8870f)'));
    svg.appendChild(packet(chip(46, 'pedir'), 'M84 120 C84 184 130 202 186 206', '6s',
      '0;0.46;0.6;1', '0;0;1;1;0;0', '0;0.46;0.48;0.59;0.63;1'));
    svg.appendChild(packet(chip(52, 'conceder'), 'M334 206 C390 202 436 184 436 120', '6s',
      '0;0.62;0.76;1', '0;0;1;1;0;0', '0;0.62;0.64;0.75;0.79;1'));
    var retry = svgEl('g', { opacity: '0' }, chip(140, 'notes:read+write'));
    retry.appendChild(svgEl('animateMotion', { path: 'M122 40 L398 40', dur: '6s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;0.8;0.96;1' }));
    retry.appendChild(anim('opacity', '0;0;1;1;0', '0;0.8;0.82;0.97;1', '6s'));
    svg.appendChild(retry);
    host.appendChild(el('div', { class: 'lf' }, [
      head('STEP-UP DE SCOPE', 'escala un solo scope, no todo el flujo'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('Un token con scope notes:read choca con una acción que necesita notes:write. En vez de fallar o re-ejecutar todo el baile OAuth, el servidor responde 403 con una cabecera WWW-Authenticate que nombra el scope faltante. El cliente pide al usuario consentir solo ese incremento, y luego reintenta con el token mejorado. El mínimo privilegio sigue siendo el default porque escalar es tan barato.')
    ]));
  }

  // t3-gateway-funnel: many developers, one policy point, many backends
  function gatewayFunnel(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    var dy = [45, 125, 205], i;
    for (i = 0; i < 3; i++) {
      svg.appendChild(enter(58, dy[i], (0.1 + i * 0.12) + 's', [
        box(-38, -18, 76, 36),
        txt(0, 4, 'dev ' + (i + 1), '10', 'var(--ink,#1a1a1a)')
      ]));
      svg.appendChild(enter(462, dy[i], (0.5 + i * 0.12) + 's', [
        box(-38, -18, 76, 36),
        txt(0, 4, ['notes', 'github', 'postgres'][i], '9', 'var(--ink,#1a1a1a)')
      ]));
      svg.appendChild(svgEl('path', { d: 'M96 ' + dy[i] + ' C160 ' + dy[i] + ' 160 125 200 125', fill: 'none', stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.3' }));
      svg.appendChild(svgEl('path', { d: 'M320 125 C360 125 360 ' + dy[i] + ' 424 ' + dy[i], fill: 'none', stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.3' }));
    }
    svg.appendChild(enter(260, 125, '0.35s', [
      box(-60, -62, 120, 124, 'var(--blueprint,#3553ff)'),
      txt(0, -42, 'gateway', '11', 'var(--blueprint,#3553ff)'),
      txt(0, -22, 'auth', '8', 'var(--ink-soft,#555)'),
      txt(0, -7, 'rbac', '8', 'var(--ink-soft,#555)'),
      txt(0, 8, 'control de tasa', '8', 'var(--ink-soft,#555)'),
      txt(0, 23, 'hashes fijados', '8', 'var(--ink-soft,#555)'),
      txt(0, 38, 'registro de auditoría', '8', 'var(--ink-soft,#555)')
    ]));
    var starts = [0.02, 0.35, 0.68];
    for (i = 0; i < 3; i++) {
      var s = starts[i];
      var d1 = svgEl('circle', { r: 5, fill: 'var(--blueprint,#3553ff)', opacity: '0' }, []);
      d1.appendChild(svgEl('animateMotion', { path: 'M96 ' + dy[i] + ' C160 ' + dy[i] + ' 160 125 200 125', dur: '6s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;' + s + ';' + (s + 0.12) + ';1' }));
      d1.appendChild(anim('opacity', '0;0;1;1;0;0', '0;' + s + ';' + (s + 0.01) + ';' + (s + 0.11) + ';' + (s + 0.13) + ';1', '6s'));
      svg.appendChild(d1);
      var d2 = svgEl('circle', { r: 5, fill: 'var(--blueprint,#3553ff)', opacity: '0' }, []);
      d2.appendChild(svgEl('animateMotion', { path: 'M320 125 C360 125 360 ' + dy[i] + ' 424 ' + dy[i], dur: '6s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;' + (s + 0.16) + ';' + (s + 0.28) + ';1' }));
      d2.appendChild(anim('opacity', '0;0;1;1;0;0', '0;' + (s + 0.16) + ';' + (s + 0.17) + ';' + (s + 0.27) + ';' + (s + 0.29) + ';1', '6s'));
      svg.appendChild(d2);
    }
    host.appendChild(el('div', { class: 'lf' }, [
      head('EMBUDO DE GATEWAY', 'un endpoint, cinco responsabilidades'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('Para cada desarrollador, el gateway parece un solo servidor MCP. Por dentro, cada llamada se autentica, se comprueba contra el RBAC por usuario, se limita su tasa, se compara con el manifiesto de hashes de tools fijados, y se escribe en el registro de auditoría antes de enrutar al backend dueño de la tool. La política vive en un lugar en vez de cinco mil configs de IDE.')
    ]));
  }

  // t3-jwks-rotate: keys roll on the auth server, the cache refreshes first
  function jwksRotate(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(enter(105, 70, '0.1s', [
      box(-80, -42, 160, 84),
      txt(0, -22, 'servidor de autorización', '9', 'var(--ink,#1a1a1a)'),
      txt(0, 26, '/.well-known/jwks.json', '8', 'var(--ink-mute,#777)')
    ]));
    var kidA = txt(105, 72, 'clave de firma kid:A', '10', 'var(--blueprint,#3553ff)');
    kidA.appendChild(anim('opacity', '1;1;0;0;1', '0;0.42;0.5;0.92;1', '6s'));
    svg.appendChild(kidA);
    var kidB = txt(105, 72, 'clave de firma kid:B', '10', 'var(--warn,#b8870f)');
    kidB.setAttribute('opacity', '0');
    kidB.appendChild(anim('opacity', '0;0;1;1;0', '0;0.42;0.5;0.92;1', '6s'));
    svg.appendChild(kidB);
    svg.appendChild(enter(415, 70, '0.25s', [
      box(-80, -42, 160, 84),
      txt(0, -22, 'servidor de recursos MCP', '9', 'var(--ink,#1a1a1a)'),
      txt(0, 26, 'refresca antes de expirar', '8', 'var(--ink-mute,#777)')
    ]));
    var cacheA = txt(415, 72, 'caché JWKS: A', '10', 'var(--blueprint,#3553ff)');
    cacheA.appendChild(anim('opacity', '1;1;0;0;1', '0;0.6;0.68;0.92;1', '6s'));
    svg.appendChild(cacheA);
    var cacheB = txt(415, 72, 'caché JWKS: A+B', '10', 'var(--warn,#b8870f)');
    cacheB.setAttribute('opacity', '0');
    cacheB.appendChild(anim('opacity', '0;0;1;1;0', '0;0.6;0.68;0.92;1', '6s'));
    svg.appendChild(cacheB);
    svg.appendChild(packet(chip(62, 'obtener'), 'M187 90 L333 90', '6s',
      '0;0.5;0.62;1', '0;0;1;1;0;0', '0;0.5;0.52;0.6;0.64;1'));
    svg.appendChild(packet(chip(84, 'token kid:A'), 'M260 210 C300 210 340 180 400 120', '6s',
      '0;0.06;0.26;1', '0;1;1;0;0', '0;0.07;0.25;0.3;1'));
    svg.appendChild(packet(chip(84, 'token kid:B'), 'M260 210 C300 210 340 180 400 120', '6s',
      '0;0.72;0.9;1', '0;0;1;1;0;0', '0;0.72;0.74;0.89;0.94;1'));
    svg.appendChild(txt(180, 214, 'peticiones del cliente', '8', 'var(--ink-mute,#777)', 'end'));
    var ok = txt(475, 122, 'válido', '9', 'var(--blueprint,#3553ff)');
    ok.setAttribute('opacity', '0');
    ok.appendChild(anim('opacity', '0;0;1;0;0;1;0', '0;0.26;0.31;0.4;0.9;0.95;1', '6s'));
    svg.appendChild(ok);
    host.appendChild(el('div', { class: 'lf' }, [
      head('ROTACIÓN JWKS', 'el refresco aterriza antes de que expiren las claves'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('El servidor de autorización rota su clave de firma del kid A al kid B según una programación. Un servidor de recursos que obtuvo el JWKS una vez al arranque empieza a rechazar cada token en ese momento. La forma de producción es un conjunto de claves en caché con un trabajo de refresco que sobreescribe la caché antes de que expiren las claves viejas, más una obtención de respaldo al fallar la caché, así un token firmado por la clave nueva valida a las 3 de la mañana sin reinicio.')
    ]));
  }

  // t3-span-waterfall: one trace, nested spans grow in as a waterfall
  function spanWaterfall(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 260' });
    svg.appendChild(txt(20, 26, 'un trace id', '9', 'var(--blueprint,#3553ff)', 'start'));
    svg.appendChild(txt(500, 26, 'tiempo', '9', 'var(--ink-mute,#777)', 'end'));
    svg.appendChild(svgEl('line', { x1: 20, y1: 34, x2: 500, y2: 34, stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1' }));
    var rows = [
      { label: 'invoke_agent', ind: 0, x0: 40, w: 440, t0: 0.04, t1: 0.86 },
      { label: 'llm.chat', ind: 1, x0: 60, w: 120, t0: 0.1, t1: 0.3 },
      { label: 'tool.execute', ind: 1, x0: 195, w: 150, t0: 0.34, t1: 0.58 },
      { label: 'mcp.call', ind: 2, x0: 215, w: 110, t0: 0.38, t1: 0.54 },
      { label: 'llm.chat', ind: 1, x0: 360, w: 110, t0: 0.62, t1: 0.8 }
    ];
    var i;
    for (i = 0; i < rows.length; i++) {
      var r = rows[i], y = 52 + i * 40;
      var fill = r.ind === 2 ? 'var(--warn,#b8870f)' : (r.ind === 0 ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)');
      var bar = svgEl('rect', { x: r.x0, y: y, width: 0, height: 16, rx: '2', fill: fill, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': r.ind === 1 ? '1.2' : '0' });
      bar.appendChild(svgEl('animate', {
        attributeName: 'width', values: '0;0;' + r.w + ';' + r.w + ';0',
        keyTimes: '0;' + r.t0 + ';' + r.t1 + ';0.92;1', dur: '6s',
        repeatCount: 'indefinite', calcMode: 'spline',
        keySplines: EASE + ';' + EASE + ';' + EASE + ';' + EASE
      }));
      svg.appendChild(bar);
      var lbl = txt(r.x0 + 6, y + 12, r.label, '9', r.ind === 0 ? 'var(--bg,#fafaf5)' : 'var(--ink-soft,#555)', 'start');
      lbl.setAttribute('opacity', '0');
      lbl.appendChild(anim('opacity', '0;0;1;1;0', '0;' + (r.t0 + 0.03) + ';' + (r.t0 + 0.08) + ';0.92;1', '6s'));
      svg.appendChild(lbl);
    }
    svg.appendChild(txt(20, 252, 'gen_ai.operation.name en cada span enlaza los niveles', '8', 'var(--ink-mute,#777)', 'start'));
    host.appendChild(el('div', { class: 'lf' }, [
      head('CATARATA DE SPANS', 'agent, LLM, tool y MCP en un trace'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('Un trace id cubre todo el turno. El span del agent abre primero y cierra último; dentro de él, una llamada LLM, una ejecución de tool y el dispatch MCP que envuelven cada uno recibe su propio span con atributos gen_ai. Cuando un backend arranca en frío, la barra mcp.call es la que se estira, y esa es exactamente la pregunta que los logs por sí solos no pueden responder.')
    ]));
  }

  // t3-skill-layers: three context layers, one bundle, any agent
  function skillLayers(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 250' });
    var layers = [
      { y: 60, t: 'AGENTS.md', s: 'convenciones del proyecto, se leen al inicio', d: '0.1s' },
      { y: 125, t: 'SKILL.md', s: 'saber hacer de la tarea, se carga bajo demanda', d: '0.28s' },
      { y: 190, t: 'MCP', s: 'las tools que invoca la skill', d: '0.46s' }
    ];
    var i;
    for (i = 0; i < 3; i++) {
      svg.appendChild(enter(140, layers[i].y, layers[i].d, [
        box(-115, -26, 230, 52, i === 1 ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ddd)'),
        txt(0, -4, layers[i].t, '11', i === 1 ? 'var(--blueprint,#3553ff)' : 'var(--ink,#1a1a1a)'),
        txt(0, 13, layers[i].s, '8', 'var(--ink-mute,#777)')
      ]));
    }
    var agents = [
      { y: 55, t: 'Claude Code' },
      { y: 125, t: 'Cursor' },
      { y: 195, t: 'Codex' }
    ];
    for (i = 0; i < 3; i++) {
      svg.appendChild(enter(445, agents[i].y, (0.64 + i * 0.12) + 's', [
        box(-55, -20, 110, 40),
        txt(0, 5, agents[i].t, '10', 'var(--ink,#1a1a1a)')
      ]));
      svg.appendChild(svgEl('path', { d: 'M258 125 C330 125 330 ' + agents[i].y + ' 388 ' + agents[i].y, fill: 'none', stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.3' }));
      var s = 0.08 + i * 0.3;
      var dot = svgEl('g', { opacity: '0' }, chip(66, 'bundle'));
      dot.appendChild(svgEl('animateMotion', { path: 'M258 125 C330 125 330 ' + agents[i].y + ' 388 ' + agents[i].y, dur: '5.5s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;' + s + ';' + (s + 0.2) + ';1' }));
      dot.appendChild(anim('opacity', '0;0;1;1;0;0', '0;' + s + ';' + (s + 0.02) + ';' + (s + 0.18) + ';' + (s + 0.22) + ';1', '5.5s'));
      svg.appendChild(dot);
    }
    host.appendChild(el('div', { class: 'lf' }, [
      head('TRES CAPAS', 'contexto, saber hacer, tools'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('AGENTS.md le dice a cualquier agent cómo funciona el proyecto. SKILL.md empaqueta un workflow como frontmatter más un cuerpo que el runtime divulga progresivamente. MCP suministra las tools que llama la skill. Como cada capa es un archivo plano con formato abierto, el mismo bundle entra en Claude Code, Cursor y Codex en vez de copiarse tres veces y desviarse.')
    ]));
  }

  // t3-capstone-chain: one request crosses every Phase 13 piece
  function capstoneChain(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 270' });
    var stops = [
      { x: 55, y: 60, w: 80, t: 'usuario', s: 'pregunta', d: '0.1s' },
      { x: 195, y: 60, w: 96, t: 'gateway', s: 'OAuth + RBAC', d: '0.22s' },
      { x: 350, y: 60, w: 120, t: 'servidor MCP', s: 'descubrir + tools + ext de tarea', d: '0.34s' },
      { x: 350, y: 165, w: 120, t: 'agente escritor', s: 'A2A, opaco', d: '0.46s' }
    ];
    var i;
    for (i = 0; i < 4; i++) {
      var st = stops[i];
      svg.appendChild(enter(st.x, st.y, st.d, [
        box(-st.w / 2, -28, st.w, 56),
        txt(0, -6, st.t, '10', 'var(--ink,#1a1a1a)'),
        txt(0, 11, st.s, '8', 'var(--ink-mute,#777)')
      ]));
    }
    svg.appendChild(enter(120, 165, '0.58s', [
      box(-70, -24, 140, 48),
      txt(0, -2, 'reporte ui://', '10', 'var(--blueprint,#3553ff)'),
      txt(0, 14, 'renderizado en línea', '8', 'var(--ink-mute,#777)')
    ]));
    svg.appendChild(svgEl('line', { x1: 30, y1: 236, x2: 490, y2: 236, stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1' }));
    svg.appendChild(txt(30, 226, 'trace OTel', '8', 'var(--ink-mute,#777)', 'start'));
    var hops = [
      { p: 'M95 52 L147 52', s: 0.02, tick: 120 },
      { p: 'M243 52 L290 52', s: 0.18, tick: 265 },
      { p: 'M350 88 L350 137', s: 0.34, tick: 350 },
      { p: 'M290 175 C230 180 210 180 190 172', s: 0.52, tick: 420 },
      { p: 'M60 88 C60 120 80 132 100 140', s: 0.72, tick: 470 }
    ];
    for (i = 0; i < hops.length; i++) {
      var h = hops[i];
      var dot = svgEl('circle', { r: 5, fill: 'var(--blueprint,#3553ff)', opacity: '0' }, []);
      dot.appendChild(svgEl('animateMotion', { path: h.p, dur: '6s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;' + h.s + ';' + (h.s + 0.14) + ';1' }));
      dot.appendChild(anim('opacity', '0;0;1;1;0;0', '0;' + h.s + ';' + (h.s + 0.01) + ';' + (h.s + 0.13) + ';' + (h.s + 0.15) + ';1', '6s'));
      svg.appendChild(dot);
      var tick = svgEl('rect', { x: h.tick, y: 231, width: 3, height: 10, fill: 'var(--warn,#b8870f)', opacity: '0' });
      tick.appendChild(anim('opacity', '0;0;1;1;0', '0;' + (h.s + 0.12) + ';' + (h.s + 0.16) + ';0.94;1', '6s'));
      svg.appendChild(tick);
    }
    svg.appendChild(txt(255, 152, 'A2A SendMessage', '8', 'var(--ink-mute,#777)'));
    host.appendChild(el('div', { class: 'lf' }, [
      head('CADENA CAPSTONE', 'cada pieza de la Fase 13, una petición'),
      el('div', { class: 'lf-body' }, [out(svg)]),
      cap('Cada petición MCP stateless lleva versión y capacidades. El gateway autentica y aplica la política, el servidor puede devolver un handle oficial de task-extension que el cliente sondea con tasks/get, y el trabajo separado delega vía A2A SendMessage. El reporte ui:// final y cada span de frontera permanecen enlazados sin depender de una sesión de protocolo.')
    ]));
  }

  LF.register({
    't3-dispatch-loop': dispatchLoop,
    't3-primitive-sort': primitiveSort,
    't3-sampling-flip': samplingFlip,
    't3-roots-boundary': rootsBoundary,
    't3-ui-sandbox': uiSandbox,
    't3-scope-stepup': scopeStepup,
    't3-gateway-funnel': gatewayFunnel,
    't3-jwks-rotate': jwksRotate,
    't3-span-waterfall': spanWaterfall,
    't3-skill-layers': skillLayers,
    't3-capstone-chain': capstoneChain
  });
})();
