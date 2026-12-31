/* figures-mcpa-certifications.js: mechanism figures for the MCPA certification
   curriculum. Loads after lesson-figures.js and registers through window.LF.
   Vanilla ES5, no dependencies. */
(function () {
  'use strict';

  var LF = window.LF;
  if (!LF) return;

  var el = LF.el;
  var svgEl = LF.svgEl;
  var INK = 'var(--ink,#1a1a1a)';
  var SOFT = 'var(--ink-soft,#555)';
  var MUTE = 'var(--ink-mute,#777)';
  var BP = 'var(--blueprint,#3553ff)';
  var BG = 'var(--bg,#fafaf5)';
  var SURF = 'var(--bg-surface,#eee)';
  var RULE = 'var(--rule-soft,#ddd)';
  var ERR = '#c94a34';
  var EASE = '0.23 1 0.32 1';
  var WIN = '0 0 1 1;' + EASE + ';0 0 1 1;0.4 0 1 1';
  var MID = { 'text-anchor': 'middle' };
  var BOLD = { 'font-weight': 700 };
  var DASH = { 'stroke-dasharray': '4 3' };

  function num(v) { return String(Math.round(v * 1000) / 1000); }
  function extend(target, extra) {
    for (var key in extra) target[key] = extra[key];
    return target;
  }
  function times(a, b, c) { return '0;' + num(a) + ';' + num(b) + ';' + num(c) + ';1'; }

  function anim(attr, values, D, extra) {
    return svgEl('animate', extend({ attributeName: attr, values: values, dur: D + 's', repeatCount: 'indefinite' }, extra));
  }
  function stage(w, h) {
    return svgEl('svg', { viewBox: '0 0 ' + w + ' ' + h, 'font-family': 'var(--font-mono,monospace)', 'font-size': 11 });
  }
  function grp(kids, attrs) { return svgEl('g', attrs || {}, kids); }
  function txt(x, y, s, fill, attrs) {
    return svgEl('text', extend({ x: x, y: y, fill: fill || INK }, attrs), [document.createTextNode(s)]);
  }
  function rct(x, y, w, h, stroke, fill, attrs) {
    return svgEl('rect', extend({ x: x, y: y, width: w, height: h, rx: 4, fill: fill || SURF, stroke: stroke || RULE }, attrs));
  }
  function box(x, y, w, h, title, sub, stroke, fill) {
    var g = grp([rct(x, y, w, h, stroke, fill)]);
    if (sub) {
      g.appendChild(txt(x + 10, y + h / 2 - 3, title));
      g.appendChild(txt(x + 10, y + h / 2 + 12, sub, MUTE));
    } else {
      g.appendChild(txt(x + 10, y + h / 2 + 4, title));
    }
    return g;
  }
  function ln(x1, y1, x2, y2, stroke, attrs) {
    return svgEl('line', extend({ x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke || MUTE, 'stroke-width': 1.4 }, attrs));
  }
  function pth(d, stroke, attrs) {
    return svgEl('path', extend({ d: d, fill: 'none', stroke: stroke || MUTE, 'stroke-width': 1.4 }, attrs));
  }
  function head(x, y, deg, fill) {
    return svgEl('path', { d: 'M0 0L-8 -4L-8 4Z', fill: fill || BP, transform: 'translate(' + num(x) + ' ' + num(y) + ') rotate(' + num(deg) + ')' });
  }
  function arrow(points, color, attrs) {
    var last = points[points.length - 1];
    var prev = points[points.length - 2];
    var dx = last[0] - prev[0];
    var dy = last[1] - prev[1];
    var len = Math.sqrt(dx * dx + dy * dy);
    var d = '';
    var total = 0;
    for (var i = 0; i < points.length; i++) {
      var p = i === points.length - 1 ? [last[0] - dx / len * 6, last[1] - dy / len * 6] : points[i];
      d += (i ? 'L' : 'M') + num(p[0]) + ' ' + num(p[1]);
      if (i) total += Math.sqrt(Math.pow(p[0] - points[i - 1][0], 2) + Math.pow(p[1] - points[i - 1][1], 2));
    }
    var g = grp([]);
    g.line = g.appendChild(pth(d, color || BP, attrs));
    g.tip = g.appendChild(head(last[0], last[1], Math.atan2(dy, dx) * 180 / Math.PI, color || BP));
    g.len = total;
    return g;
  }

  function show(node, D, a, b, c) {
    node.setAttribute('opacity', '0');
    node.appendChild(anim('opacity', '0;0;1;1;0', D, { calcMode: 'spline', keyTimes: times(a, b || a + 0.06, c || 0.94), keySplines: WIN }));
    return node;
  }
  function pop(kids, x, y, D, a, b, c) {
    b = b || a + 0.07;
    c = c || 0.94;
    var mid = grp([grp(kids, { transform: 'translate(' + -x + ' ' + -y + ')' })]);
    mid.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'scale', values: '0.95;0.95;1;1;0.95', dur: D + 's', repeatCount: 'indefinite', calcMode: 'spline', keyTimes: times(a, b, c), keySplines: WIN }));
    return show(grp([mid], { transform: 'translate(' + x + ' ' + y + ')' }), D, a, b, c);
  }
  function grow(kids, x, y, D, a, b, c, sideways) {
    b = b || a + 0.08;
    c = c || 0.94;
    var from = sideways ? '0.001 1' : '1 0.001';
    var mid = grp([grp(kids, { transform: 'translate(' + -x + ' ' + -y + ')' })]);
    mid.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'scale', values: from + ';' + from + ';1 1;1 1;' + from, dur: D + 's', repeatCount: 'indefinite', calcMode: 'spline', keyTimes: times(a, b, c), keySplines: WIN }));
    return grp([mid], { transform: 'translate(' + x + ' ' + y + ')' });
  }
  function slide(node, dx, dy, D, a, b) {
    node.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'translate', values: '0 0;0 0;' + dx + ' ' + dy + ';' + dx + ' ' + dy, dur: D + 's', repeatCount: 'indefinite', keyTimes: '0;' + num(a) + ';' + num(b) + ';1' }));
    return node;
  }
  function draw(node, len, D, a, b, c) {
    node.setAttribute('stroke-dasharray', num(len));
    node.appendChild(anim('stroke-dashoffset', num(len) + ';' + num(len) + ';0;0;' + num(len), D, { calcMode: 'spline', keyTimes: times(a, b, c || 0.94), keySplines: '0 0 1 1;0 0 1 1;0 0 1 1;0.4 0 1 1' }));
    return node;
  }
  function route(points) {
    var d = '';
    for (var i = 0; i < points.length; i++) d += (i ? 'L' : 'M') + num(points[i][0]) + ' ' + num(points[i][1]);
    return d;
  }
  function packet(d, D, a, b, color, label) {
    var kids;
    if (label) {
      var w = label.length * 6.6 + 14;
      kids = [rct(-w / 2, -8, w, 16, color || BP, BG, { rx: 8 }), txt(0, 4, label, color || BP, MID)];
    } else {
      kids = [svgEl('circle', { r: 4.5, fill: color || BP, stroke: BG, 'stroke-width': 1.5 })];
    }
    var t = '0;' + num(a) + ';' + num(b) + ';1';
    var g = grp(kids, { opacity: '0' });
    g.appendChild(anim('opacity', '0;1;0;0', D, { calcMode: 'discrete', keyTimes: t }));
    g.appendChild(svgEl('animateMotion', { path: d, dur: D + 's', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: t }));
    return g;
  }
  function send(points, D, a, b, color, attrs, cargo) {
    var g = arrow(points, color, attrs);
    if (attrs && attrs['stroke-dasharray']) show(g.line, D, a, a + 0.04);
    else draw(g.line, g.len, D, a, b);
    show(g.tip, D, b - 0.02, b);
    if (cargo !== null) g.appendChild(packet(route(points), D, a, b, color, cargo));
    return g;
  }
  function spot(x, y, w, h, D, a, b, color, attrs) {
    var r = rct(x, y, w, h, color || BP, color || BP, extend({ 'fill-opacity': 0.1, 'stroke-width': 2, opacity: '0' }, attrs));
    r.appendChild(anim('opacity', '0;0;1;1;0;0', D, { keyTimes: '0;' + num(a) + ';' + num(a + 0.03) + ';' + num(b) + ';' + num(b + 0.05) + ';1' }));
    return r;
  }
  function card(host, D, svg, label, hint, desc, caption) {
    if (!document.getElementById('mf-styles')) {
      document.head.appendChild(el('style', { id: 'mf-styles' }, ['@media(max-width:640px){.mf .lf-head{flex-direction:column;align-items:flex-start;gap:4px}.mf .lf-body{overflow-x:auto;padding:12px 8px;background:linear-gradient(90deg,var(--bg,#fafaf5) 40%,transparent) 0 0/28px 100% no-repeat local,linear-gradient(270deg,var(--bg,#fafaf5) 40%,transparent) 100% 0/28px 100% no-repeat local,linear-gradient(90deg,rgba(127,127,127,.28),transparent) 0 0/12px 100% no-repeat scroll,linear-gradient(270deg,rgba(127,127,127,.28),transparent) 100% 0/12px 100% no-repeat scroll}.mf .lf-body svg{min-width:500px}}']));
    }
    host.setAttribute('data-static-time', num(D * 0.9));
    svg.insertBefore(svgEl('desc', {}, [document.createTextNode(desc)]), svg.firstChild);
    host.appendChild(el('div', { class: 'lf mf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [hint])]),
      el('div', { class: 'lf-body' }, [svg]),
      el('div', { class: 'lf-cap' }, [caption])
    ]));
  }

  function blueprintWeightsFigure(host) {
    var D = 7;
    var domains = [
      ['Fundamentos', 16],
      ['Arquitectura', 14],
      ['Interacciones', 26],
      ['Seguridad', 24],
      ['Casos de uso', 20]
    ];
    var baseline = 210;
    var barWidth = 70;
    var step = 100;
    var startX = 45;
    var pxPerPercent = 5;
    var svg = stage(560, 250);
    svg.appendChild(ln(30, baseline, 530, baseline, RULE, { 'stroke-width': 1 }));
    var i, x, centerX, barHeight, barY, valueY, a;
    var spots = [];
    for (i = 0; i < domains.length; i++) {
      x = startX + i * step;
      centerX = x + barWidth / 2;
      barHeight = domains[i][1] * pxPerPercent;
      barY = baseline - barHeight;
      valueY = barY - 8;
      a = 0.05 + i * 0.09;
      svg.appendChild(grow([rct(x, barY, barWidth, barHeight, 'none', BP, { opacity: 0.85 })], centerX, baseline, D, a));
      svg.appendChild(pop([txt(centerX, valueY, domains[i][1] + '%', INK, MID)], centerX, valueY, D, a + 0.08));
      svg.appendChild(txt(centerX, baseline + 18, domains[i][0], MUTE, MID));
      if (i === 2 || i === 3) spots.push([x, barY, barWidth, barHeight]);
    }
    for (i = 0; i < spots.length; i++) {
      svg.appendChild(spot(spots[i][0], spots[i][1], spots[i][2], spots[i][3], D, 0.6, 0.78, BP));
    }
    card(host, D, svg, 'Blueprint MCPA', 'cinco dominios ponderados por porcentaje del contenido del examen',
      'Gráfica de barras de los cinco pesos de dominio MCPA: Fundamentos de MCP 16 por ciento, Arquitectura y Componentes 14 por ciento, Interacciones y Ejecución 26 por ciento, Seguridad y Gobernanza 24 por ciento, Casos de Uso y Ecosistema 20 por ciento',
      'Interacciones y Ejecución más Seguridad y Gobernanza juntos cargan la mitad del blueprint. Las horas de estudio repartidas por igual entre cinco dominios pasarían hambre a las dos barras más altas.');
  }

  function specMapFigure(host) {
    var D = 9;
    var must = ['Protocolo base', 'Versionado', 'Patrones de mensajes'];
    var may = ['Autorización', 'Features servidor', 'Features cliente', 'Utilidades'];
    var mustW = 150, mustGap = 10, mustStartX = 45, mustY = 66, mustH = 26;
    var mayW = 125, mayGap = 8, mayStartX = 18, mayY = 138, mayH = 26;
    var rootX = 200, rootY = 12, rootW = 160, rootH = 32;
    var rootCx = rootX + rootW / 2;
    var rootBy = rootY + rootH;
    var svg = stage(560, 300);
    svg.appendChild(pop([
      rct(rootX, rootY, rootW, rootH, BP, SURF, { 'stroke-width': 1.4 }),
      txt(rootCx, rootY + 14, 'Especificación', INK, MID),
      txt(rootCx, rootY + 27, '2026-07-28, Current', INK, MID)
    ], rootCx, rootY + rootH / 2, D, 0.03, 0.09));
    svg.appendChild(show(txt(mustStartX, mustY - 6, 'MUST (obligatorio)', MUTE), D, 0.11));
    var i, x, cx, a;
    for (i = 0; i < must.length; i++) {
      x = mustStartX + i * (mustW + mustGap);
      cx = x + mustW / 2;
      a = 0.14 + i * 0.06;
      svg.appendChild(draw(ln(rootCx, rootBy, cx, mustY, MUTE, { 'stroke-width': 0.7, opacity: 0.65 }), Math.sqrt(Math.pow(cx - rootCx, 2) + Math.pow(mustY - rootBy, 2)), D, a, a + 0.05));
      svg.appendChild(pop([rct(x, mustY, mustW, mustH, BP, BP, { 'fill-opacity': 0.14, 'stroke-width': 1.2 }), txt(cx, mustY + 17, must[i], INK, MID)], cx, mustY + mustH / 2, D, a, a + 0.06));
    }
    var busX = 550, busY = 118, firstCx = mayStartX + mayW / 2;
    svg.appendChild(show(txt(mayStartX, busY - 10, 'MAY (opcional)', MUTE), D, 0.35));
    svg.appendChild(draw(pth(route([[rootX + rootW, rootY + rootH / 2], [busX, rootY + rootH / 2], [busX, busY], [firstCx, busY]]), MUTE, { 'stroke-width': 0.7, opacity: 0.65 }), (busX - rootX - rootW) + (busY - rootY - rootH / 2) + (busX - firstCx), D, 0.36, 0.4));
    for (i = 0; i < may.length; i++) {
      x = mayStartX + i * (mayW + mayGap);
      cx = x + mayW / 2;
      a = 0.38 + i * 0.045;
      svg.appendChild(draw(ln(cx, busY, cx, mayY, MUTE, { 'stroke-width': 0.7, opacity: 0.65 }), mayY - busY, D, a, a + 0.04));
      svg.appendChild(pop([rct(x, mayY, mayW, mayH, RULE, SURF), txt(cx, mayY + 17, may[i], MUTE, MID)], cx, mayY + mayH / 2, D, a, a + 0.05));
    }
    var chips = ['Activa', 'Deprecada', 'Removida'];
    var chipW = 110, chipGap = 40, chipStartX = 75, chipY = 210, chipH = 26, chipCy = chipY + chipH / 2;
    var chipT = [[0.6, 0.655], [0.695, 0.745], [0.78, 0.83]];
    for (i = 0; i < chips.length; i++) {
      x = chipStartX + i * (chipW + chipGap);
      cx = x + chipW / 2;
      svg.appendChild(pop([rct(x, chipY, chipW, chipH, SOFT, SURF, { rx: 13 }), txt(cx, chipY + 17, chips[i], INK, MID)], cx, chipCy, D, chipT[i][0], chipT[i][1]));
      if (i > 0) svg.appendChild(send([[x - chipGap, chipCy], [x - 4, chipCy]], D, chipT[i - 1][1], chipT[i][0], BP));
    }
    svg.appendChild(show(txt(chipStartX, chipY + chipH + 18, 'ciclo de vida de la feature, independiente del estado de la revisión', MUTE), D, 0.835, 0.875));
    card(host, D, svg, 'Leyendo la Especificación', 'qué debe soportar toda implementación MUST, qué puede agregar MAY, y cómo envejece una feature',
      'Un mapa de la especificación MCP: un nodo raíz para la revisión vigente 2026-07-28 ramifica a tres componentes de soporte MUST, protocolo base, versionado, y patrones de mensajes, y cuatro componentes MAY, autorización, features del servidor, features del cliente, y utilidades. Abajo, tres chips muestran una feature moviéndose de Activa a Deprecada a Removida, un ciclo de vida independiente de la revisión.',
      'Toda implementación MUST soporta el protocolo base, el versionado, y los patrones de mensajes. Autorización, features del servidor, features del cliente, y utilidades se agregan según se necesiten. Una feature también lleva su propio estado Activa, Deprecada, o Removida, rastreado aparte de si el documento en sí está en Draft, Current, o Final.');
  }

  function nByMFigure(host) {
    var D = 8;
    var apps = ['chat', 'editor', 'agente', 'portal'];
    var systems = ['archivos', 'tickets', 'crm', 'docs', 'db', 'ci'];
    var svg = stage(560, 230);
    var i, j, mesh, a;
    for (i = 0; i < apps.length; i++) {
      svg.appendChild(rct(16, 34 + i * 44, 76, 24));
      svg.appendChild(txt(24, 50 + i * 44, apps[i]));
      svg.appendChild(rct(300, 34 + i * 44, 76, 24));
      svg.appendChild(txt(308, 50 + i * 44, apps[i]));
    }
    for (j = 0; j < systems.length; j++) {
      svg.appendChild(rct(208, 18 + j * 30, 60, 22));
      svg.appendChild(txt(214, 33 + j * 30, systems[j]));
      svg.appendChild(rct(486, 18 + j * 30, 60, 22));
      svg.appendChild(txt(492, 33 + j * 30, systems[j]));
    }
    for (i = 0; i < apps.length; i++) {
      mesh = [];
      for (j = 0; j < systems.length; j++) {
        mesh.push(ln(92, 46 + i * 44, 208, 30 + j * 30, MUTE, { 'stroke-width': 0.6, opacity: 0.7 }));
      }
      svg.appendChild(show(grp(mesh), D, 0.05 + i * 0.06));
    }
    svg.appendChild(show(txt(96, 222, 'N x M = 24 integraciones', MUTE), D, 0.31));
    svg.appendChild(pop([rct(420, 100, 20, 40, 'none', BP, { rx: 3 })], 430, 120, D, 0.4));
    for (i = 0; i < apps.length; i++) {
      svg.appendChild(draw(ln(376, 46 + i * 44, 420, 120, BP), Math.sqrt(Math.pow(376 - 420, 2) + Math.pow(46 + i * 44 - 120, 2)), D, 0.49, 0.55));
    }
    for (j = 0; j < systems.length; j++) {
      svg.appendChild(draw(ln(440, 120, 486, 29 + j * 30, BP), Math.sqrt(Math.pow(440 - 486, 2) + Math.pow(120 - (29 + j * 30), 2)), D, 0.57, 0.63));
    }
    var routes = [
      [[376, 46], [420, 120], [440, 120], [486, 29]],
      [[376, 90], [420, 120], [440, 120], [486, 89]],
      [[376, 134], [420, 120], [440, 120], [486, 179]]
    ];
    for (i = 0; i < routes.length; i++) {
      a = 0.65 + i * 0.04;
      svg.appendChild(packet(route(routes[i]), D, a, a + 0.08, BP));
    }
    svg.appendChild(show(txt(358, 222, 'N + M = 10 implementaciones', MUTE), D, 0.82, 0.86));
    card(host, D, svg, 'El Problema de Integración', '24 enlaces a medida versus 10 implementaciones de protocolo',
      'Izquierda: cuatro aplicaciones conectadas a seis sistemas con veinticuatro enlaces. Derecha: las mismas aplicaciones y sistemas se conectan una vez cada una a un protocolo compartido, diez conexiones.',
      'El pegamento a medida crece con cada par aplicación-sistema. Con un protocolo, cada aplicación implementa un cliente una vez y cada sistema implementa un servidor una vez, y cualquier cliente puede descubrir cualquier servidor en runtime.');
  }

  function envelopeFigure(host) {
    var D = 8;
    var shapes = [
      ['solicitud', 'id requerido', 'no nulo'],
      ['notificación', 'sin campo id', 'sin respuesta enviada'],
      ['resultado', 'id coincide con la llamada', 'tiene resultType'],
      ['error', 'id si es legible', 'code + message']
    ];
    var cardW = 120, gap = 12, startX = 18;
    var svg = stage(560, 220);
    svg.appendChild(txt(18, 14, 'cuatro formas de mensaje comparten un envelope', INK, BOLD));
    var i, x, a;
    for (i = 0; i < shapes.length; i++) {
      x = startX + i * (cardW + gap);
      a = 0.04 + i * 0.08;
      svg.appendChild(pop([
        rct(x, 22, cardW, 70),
        txt(x + 8, 40, shapes[i][0], INK, BOLD),
        txt(x + 8, 60, shapes[i][1], MUTE),
        txt(x + 8, 80, shapes[i][2], MUTE)
      ], x + cardW / 2, 57, D, a));
    }
    svg.appendChild(txt(18, 112, '¿es una llave _meta reservada para MCP?', INK, BOLD));
    var keyRow = function (parts, y, mark, markAttrs, a, markA) {
      var kids = [];
      var x = 12;
      var w;
      var markX = 0;
      var markW = 0;
      for (var k = 0; k < parts.length; k++) {
        w = parts[k].length * 7.2 + 12;
        if (k === 1) { markX = x; markW = w; }
        kids.push(txt(x + 6, y, parts[k], k === 1 ? INK : SOFT, k === 1 ? { 'font-size': 12, 'font-weight': 700 } : { 'font-size': 12 }));
        x += w;
      }
      svg.appendChild(pop([rct(markX, y - 12, markW, 16, 'none', mark, markAttrs)], markX + markW / 2, y - 4, D, markA, markA + 0.07));
      svg.appendChild(show(grp(kids), D, a, a + 0.06));
    };
    keyRow(['io.', 'modelcontextprotocol', '/protocolVersion'], 136, BP, { 'fill-opacity': 0.22 }, 0.4, 0.47);
    svg.appendChild(show(txt(18, 154, 'la segunda etiqueta es modelcontextprotocol: reservada', MUTE), D, 0.55, 0.61));
    keyRow(['com.', 'example', '.mcp/scanId'], 182, RULE, { 'fill-opacity': 0.6 }, 0.65, 0.72);
    svg.appendChild(show(txt(18, 200, 'la segunda etiqueta es example, no mcp: no reservada', MUTE), D, 0.8, 0.86));
    card(host, D, svg, 'El Envelope JSON-RPC', 'cuatro formas de mensaje y la anatomía de la llave _meta',
      'Fila superior: cuatro tarjetas de formas de mensaje, solicitud, notificación, resultado, y error, cada una con el campo que la define. Abajo: dos llaves _meta divididas en etiquetas de prefijo y un nombre, con la segunda etiqueta resaltada. io punto modelcontextprotocol está reservada porque su segunda etiqueta es modelcontextprotocol. com punto example punto mcp no está reservada porque su segunda etiqueta es example.',
      'Una solicitud siempre lleva un id no nulo, una notificación nunca lleva uno, y un resultado o error refleja el id al que responde. Una llave _meta está reservada para MCP solo cuando su segunda etiqueta separada por puntos es modelcontextprotocol o mcp, donde sea que mcp mismo también pueda aparecer.');
  }

  function statelessRequestsFigure(host) {
    var D = 9;
    var svg = stage(560, 230);
    svg.appendChild(rct(14, 26, 76, 26));
    svg.appendChild(txt(22, 43, 'alice'));
    svg.appendChild(rct(14, 140, 76, 26));
    svg.appendChild(txt(22, 157, 'bob'));
    svg.appendChild(rct(150, 80, 100, 40));
    svg.appendChild(txt(158, 97, 'router'));
    svg.appendChild(txt(158, 112, 'round robin'));
    svg.appendChild(rct(300, 14, 100, 30));
    svg.appendChild(txt(308, 33, 'replica A'));
    svg.appendChild(rct(300, 156, 100, 30));
    svg.appendChild(txt(308, 175, 'replica B'));
    svg.appendChild(rct(452, 60, 96, 80, BP, BG, DASH));
    svg.appendChild(txt(460, 95, 'compartido'));
    svg.appendChild(txt(460, 113, 'almacén'));
    var links = [
      [[90, 39], [148, 90]],
      [[90, 153], [148, 110]],
      [[250, 90], [298, 29]],
      [[250, 110], [298, 171]],
      [[400, 29], [450, 80]],
      [[400, 171], [450, 120]]
    ];
    var i;
    for (i = 0; i < links.length; i++) svg.appendChild(arrow(links[i], i < 2 ? SOFT : BP, i < 2 ? { 'stroke-width': 1 } : undefined));
    var flows = [
      [links[0], links[2], links[4]],
      [links[1], links[3], links[5]],
      [links[0], links[3], links[5]]
    ];
    var t;
    for (i = 0; i < flows.length; i++) {
      t = 0.05 + i * 0.22;
      svg.appendChild(packet(route(flows[i][0]), D, t, t + 0.05, BP));
      svg.appendChild(spot(150, 80, 100, 40, D, t + 0.04, t + 0.09, BP));
      svg.appendChild(packet(route(flows[i][1]), D, t + 0.07, t + 0.12, BP));
      svg.appendChild(packet(route(flows[i][2]), D, t + 0.13, t + 0.18, BP));
      svg.appendChild(spot(452, 60, 96, 80, D, t + 0.16, t + 0.2, BP));
    }
    svg.appendChild(show(grp([
      txt(14, 222, 'mismo handle, cualquiera de las dos réplicas', MUTE),
      txt(300, 222, 'el estado vive en el store', MUTE)
    ]), D, 0.74, 0.8));
    card(host, D, svg, 'El Núcleo Stateless', 'cualquier réplica responde, porque el estado vive fuera del proceso',
      'Dos clientes, alice y bob, envían solicitudes por un router round robin a dos réplicas de servidor intercambiables, A y B. Ambas réplicas leen y escriben el mismo store compartido de handles, así que la réplica que reciba la siguiente solicitud la responde correctamente.',
      'Las solicitudes de alice y bob se rotean round robin, sin pegajosidad a ninguna réplica. Ninguna réplica guarda el estado de la cesta en memoria; ambas leen y escriben el mismo store compartido llaveado por el handle opaco que regresó una llamada a herramienta, así que la réplica que responda la siguiente solicitud la responde correctamente.');
  }

  function eraMatrixFigure(host) {
    var D = 8;
    var mid = [['DiscoverResult', 95], ['-32022 (reconocido)', 280], ['otro error / timeout', 465]];
    var out = [['Moderno: úsalo', 95], ['Moderno: reintenta versión', 280], ['Legacy: usa initialize', 465]];
    var svg = stage(560, 210);
    svg.appendChild(pop([rct(190, 10, 180, 30), txt(207, 29, 'server/discover probe')], 280, 25, D, 0.03, 0.1));
    var i, cx, t;
    for (i = 0; i < mid.length; i++) {
      cx = mid[i][1];
      t = 0.12 + i * 0.21;
      svg.appendChild(send([[280, 40], [cx, 78]], D, t, t + 0.05, MUTE, { 'stroke-width': 1 }));
      svg.appendChild(pop([rct(cx - 85, 80, 170, 28), txt(cx - 77, 98, mid[i][0])], cx, 94, D, t + 0.04, t + 0.09));
      svg.appendChild(send([[cx, 108], [cx, 148]], D, t + 0.1, t + 0.14, MUTE, { 'stroke-width': 1 }, null));
      svg.appendChild(pop([rct(cx - 85, 150, 170, 28, BP, SURF, { 'stroke-width': 1.2 }), txt(cx - 77, 168, out[i][0])], cx, 164, D, t + 0.14, t + 0.19));
    }
    svg.appendChild(show(grp([
      txt(18, 193, 'La era es una propiedad del servidor: cachea la decisión por', SOFT),
      txt(18, 206, 'proceso (stdio) u origen (HTTP).', SOFT)
    ]), D, 0.76, 0.82));
    card(host, D, svg, 'Sonda de Era de Protocolo', 'una sonda server/discover, tres resultados, sin handshake necesario para preguntar',
      'Una sonda server/discover ramifica a tres resultados: un DiscoverResult significa que el servidor es moderno, un error -32022 UnsupportedProtocolVersion reconocido significa moderno con una versión diferente a reintentar, y cualquier otro error o un timeout significa legacy, cayendo al handshake de initialize.',
      'La misma sonda clasifica cada servidor stdio en moderno, moderno con una versión diferente, o legacy. Un error moderno reconocido nunca cae al fallback; solo un error no reconocido o un timeout sí.');
  }

  function topologyFigure(host) {
    var D = 9;
    var rows = [
      ['cliente: files', 'servidor: files', 'local . stdio . tools', 'reporta: "primary"', 32],
      ['cliente: notes', 'servidor: notes', 'local . stdio . tools', 'reporta: "primary"', 104],
      ['cliente: metrics', 'servidor: metrics', 'remoto . http . resources', 'reporta: "metrics-svc"', 176]
    ];
    var svg = stage(560, 330);
    svg.appendChild(rct(6, 6, 190, 248));
    svg.appendChild(txt(16, 22, 'proceso host', MUTE, { style: 'text-transform:uppercase;letter-spacing:.06em' }));
    var i, r, y, cy, t;
    for (i = 0; i < rows.length; i++) {
      r = rows[i];
      y = r[4];
      cy = y + 27;
      t = 0.04 + i * 0.21;
      svg.appendChild(pop([rct(22, y, 160, 54, RULE, BG), txt(32, y + 32, r[0])], 102, cy, D, t, t + 0.07));
      svg.appendChild(send([[182, cy], [350, cy]], D, t + 0.06, t + 0.12, BP));
      svg.appendChild(pop([
        rct(350, y, 200, 54, RULE, BG),
        txt(360, y + 18, r[1]),
        txt(360, y + 32, r[2], MUTE),
        txt(360, y + 46, r[3], MUTE)
      ], 450, cy, D, t + 0.12, t + 0.19));
    }
    var regs = [
      'las llaves del registry son ids asignados por el host, nunca serverInfo.name',
      'search -> files (el primero en declarar el nombre se lo queda)',
      'notes/search -> notes (la colisión recibe un prefijo de server-id)'
    ];
    for (i = 0; i < regs.length; i++) {
      svg.appendChild(show(txt(20, 282 + i * 18, regs[i], SOFT), D, 0.68 + i * 0.06, 0.74 + i * 0.06));
    }
    svg.appendChild(spot(14, 304, 414, 18, D, 0.83, 0.89, BP));
    card(host, D, svg, 'Hosts, Clients, y Servers', 'un cliente por servidor, un registry detrás del host',
      'Un host incrusta tres clientes, cada uno ligado a un servidor. Files y notes corren localmente por stdio y ambos autorreportan el nombre primary. Metrics corre remotamente por Streamable HTTP. El registry conserva search para files y prefija la herramienta en colisión de notes como notes barra search.',
      'El host incrusta un cliente por servidor. Files y notes son subprocessos stdio locales que ambos autorreportan el nombre "primary", así que el host llavea su registry por el id de conexión que asignó, files y notes, nunca por ese nombre autorreportado. Metrics es un servidor Streamable HTTP remoto sin capability de tools, así que sus herramientas nunca se listan. Tanto files como notes declaran una herramienta llamada search; el agregador conserva la primera como nombre canónico y expone la segunda como notes/search.');
  }

  function discoverCapabilityFigure(host) {
    var D = 8;
    var svg = stage(560, 210);
    svg.appendChild(txt(16, 24, 'discover: opcional, una vez', INK, { 'font-size': 12, 'font-weight': 700 }));
    svg.appendChild(txt(16, 100, 'cada tools/call: declara capabilities de nuevo', INK, { 'font-size': 12, 'font-weight': 700 }));
    [
      [46, 'server/discover', 'supportedVersions + capabilities + ttlMs', BP, null, SOFT, 0.03],
      [124, 'clientCapabilities: {}', '-32021 falta elicitation', MUTE, DASH, ERR, 0.28],
      [172, 'clientCapabilities: {elicitation:{form:{}}}', 'result: complete', BP, null, BP, 0.53]
    ].forEach(function (lane) {
      var y = lane[0];
      var a = lane[6];
      svg.appendChild(box(16, y - 12, 84, 24, 'cliente'));
      svg.appendChild(box(460, y - 12, 84, 24, 'servidor'));
      if (lane[5] !== SOFT) svg.appendChild(spot(458, y - 14, 88, 28, D, a + 0.09, a + 0.19, lane[5]));
      svg.appendChild(show(txt(280, y - 8, lane[1], SOFT, MID), D, a));
      svg.appendChild(send([[100, y], [460, y]], D, a, a + 0.09, lane[3], lane[4]));
      svg.appendChild(show(txt(280, y + 14, lane[2], lane[5], MID), D, a + 0.1));
      svg.appendChild(packet(route([[460, y], [100, y]]), D, a + 0.1, a + 0.19, lane[5] === SOFT ? BP : lane[5]));
    });
    card(host, D, svg, 'Descubrimiento y Negociación de Capabilities', 'descubre una vez; declara capabilities en cada llamada',
      'Carril superior: un cliente llama server/discover una vez, opcionalmente, y recibe versiones soportadas, capabilities, instrucciones, y cache hints. Carril inferior: cada tools/call aún declara sus propias client capabilities en esa solicitud; sin elicitation declarada el servidor regresa -32021, y con ella declarada la llamada completa.',
      'server/discover es opcional y cacheable, un resumen de una sola vez de lo que un servidor puede hacer. Cada tools/call aún lleva sus propias clientCapabilities en _meta, revisadas fresco: la elicitation faltante recibe -32021 nombrándola, declararla deja que la llamada complete.');
  }

  function schemaContractFigure(host) {
    var D = 8;
    var svg = stage(560, 260);
    svg.appendChild(rct(16, 14, 190, 64));
    svg.appendChild(txt(24, 30, 'tool: lookup_product'));
    svg.appendChild(txt(24, 44, 'inputSchema: sku requerido', MUTE));
    svg.appendChild(txt(24, 58, 'outputSchema: 4 campos', MUTE));
    svg.appendChild(txt(24, 72, 'propiedades extra: rechazadas', MUTE));
    svg.appendChild(arrow([[111, 78], [111, 90]], MUTE));
    svg.appendChild(arrow([[111, 124], [111, 148]], MUTE));
    svg.appendChild(box(51, 150, 120, 32, 'validate()', undefined, BP));
    svg.appendChild(arrow([[436, 60], [436, 74]], MUTE));
    svg.appendChild(pop([box(16, 92, 190, 32, 'arguments: {"sku": "X"}')], 111, 108, D, 0.03));
    svg.appendChild(packet(route([[111, 124], [111, 148]]), D, 0.1, 0.17, BP));
    svg.appendChild(spot(51, 150, 120, 32, D, 0.16, 0.25, BP));
    svg.appendChild(send([[81, 182], [81, 196]], D, 0.23, 0.29, MUTE, DASH));
    svg.appendChild(pop([rct(14, 198, 192, 30, MUTE, SURF, DASH), txt(22, 218, 'result isError: true')], 110, 213, D, 0.29));
    svg.appendChild(send([[171, 166], [328, 166]], D, 0.36, 0.42, BP));
    svg.appendChild(pop([box(330, 150, 212, 32, 'handler(arguments)', undefined, BP)], 436, 166, D, 0.42));
    svg.appendChild(send([[436, 182], [436, 196]], D, 0.49, 0.55, BP));
    svg.appendChild(pop([box(330, 198, 212, 48, 'structuredContent: {...}', 'content[0].text: el mismo JSON', BP)], 436, 222, D, 0.55));
    svg.appendChild(pop([box(330, 14, 212, 46, 'name: "delete_catalog"', 'no está en tools/list')], 436, 37, D, 0.62));
    svg.appendChild(packet(route([[436, 60], [436, 74]]), D, 0.69, 0.75, MUTE));
    svg.appendChild(pop([rct(330, 76, 212, 32, MUTE, SURF, DASH), txt(344, 97, 'error -32602 Invalid params')], 436, 92, D, 0.75));
    card(host, D, svg, 'El Contrato de Schema', 'una compuerta, dos salidas',
      'Una definición de herramienta con inputSchema y outputSchema. Los argumentos entran a una compuerta de validate. Un fallo de schema regresa un resultado con isError true. Un pase ejecuta el handler y regresa structuredContent más un espejo de texto conforme a outputSchema. Un nombre de herramienta que el servidor nunca anunciara toma un camino separado a un error de protocolo, -32602, a un lado de la compuerta.',
      'Un fallo de schema dentro de una herramienta conocida regresa como un resultado normal con isError true, contenido que el modelo puede leer y corregir. Un nombre de herramienta que el servidor nunca anunciara regresa en cambio como un error de protocolo JSON-RPC, en un camino separado que nunca llega al handler.');
  }

  function manifestAnatomyFigure(host) {
    var D = 8;
    var svg = stage(560, 200);
    var panels = [
      { t: 'server/discover', x: 8, rows: [['capabilities', 0], ['instructions', 1], ['cacheScope, ttlMs', 0]] },
      { t: 'tools/list', x: 196, rows: [['annotations: ninguna', 1], ['x-mcp-header', 1], ['cacheScope: public', 1]] },
      { t: 'server.json', x: 384, rows: [['name: acme-tools', 1], ['packages: npm', 0], ['remotes: http', 0]] }
    ];
    var bodyHeight = 138;
    var i, j, panel, row, rowY, kids, flags, a;
    flags = [];
    for (i = 0; i < panels.length; i++) {
      panel = panels[i];
      kids = [rct(panel.x, 30, 168, bodyHeight), rct(panel.x, 30, 168, 26, RULE, 'none'), txt(panel.x + 9, 47, panel.t, INK, BOLD)];
      for (j = 0; j < panel.rows.length; j++) {
        row = panel.rows[j];
        rowY = 70 + j * 34;
        kids.push(svgEl('circle', { cx: panel.x + 13, cy: rowY, r: 6, fill: row[1] ? ERR : BP }));
        if (row[1]) {
          kids.push(txt(panel.x + 13, rowY + 4, '!', '#fff', { 'text-anchor': 'middle', 'font-weight': 700, 'font-size': 9 }));
          flags.push([panel.x + 13, rowY]);
        }
        kids.push(txt(panel.x + 26, rowY + 4, row[0], MUTE));
      }
      svg.appendChild(pop(kids, panel.x + 84, 99, D, 0.04 + i * 0.1));
    }
    for (i = 0; i < flags.length; i++) {
      a = 0.33 + i * 0.08;
      svg.appendChild(spot(flags[i][0] - 10, flags[i][1] - 10, 20, 20, D, a, a + 0.08, ERR));
    }
    svg.appendChild(show(txt(8, 188, 'el círculo marca un campo; el signo de exclamación es uno que un revisor no debe saltarse', SOFT), D, 0.78));
    card(host, D, svg, 'Anatomía del Manifest', 'tres documentos, leídos antes de la primera llamada',
      'Tres paneles: un resultado server/discover con capabilities e instrucciones, un resultado tools/list con las annotations de una herramienta y x-mcp-header, y un server.json de registry con su nombre con namespace. Los campos marcados señalan lo que un revisor verifica primero: instrucciones de steering, una herramienta sin annotations, un header exponiendo un parámetro con pinta de secreto, y un nombre sin namespace.',
      'Un manifest son tres documentos: lo que un servidor afirma soportar, lo que actualmente ofrece, y cómo lo nombra el registry. Los campos marcados, instrucciones de steering, una herramienta sin annotations, un header exponiendo un parámetro con pinta de secreto, y un nombre sin namespace, son los que un revisor verifica antes de la primera llamada real.');
  }

  function modelInteractionFlowFigure(host) {
    var D = 9;
    var svg = stage(560, 296);
    svg.appendChild(box(6, 26, 90, 44, 'el usuario pregunta'));
    svg.appendChild(box(104, 26, 116, 44, 'host: contexto'));
    svg.appendChild(box(228, 26, 112, 44, 'el modelo selecciona'));
    svg.appendChild(box(348, 26, 104, 44, 'compuerta de confirmación', undefined, BP));
    svg.appendChild(box(460, 26, 94, 44, 'servidor'));
    svg.appendChild(arrow([[96, 48], [104, 48]], BP));
    svg.appendChild(arrow([[220, 48], [228, 48]], BP));
    svg.appendChild(arrow([[340, 48], [348, 48]], BP));
    svg.appendChild(arrow([[452, 48], [460, 48]], BP));
    svg.appendChild(txt(410, 18, 'aprobado', MUTE));
    svg.appendChild(rct(20, 110, 140, 40, MUTE, 'none', DASH));
    svg.appendChild(txt(28, 134, 'retenido (denegado)'));
    svg.appendChild(arrow([[507, 70], [75, 180]], BP));
    svg.appendChild(arrow([[507, 70], [230, 180]], BP));
    svg.appendChild(arrow([[507, 70], [415, 180]], BP));
    svg.appendChild(arrow([[75, 224], [85, 250]], BP));
    svg.appendChild(packet(route([[96, 48], [460, 48]]), D, 0.03, 0.17, BP));
    svg.appendChild(spot(348, 26, 104, 44, D, 0.13, 0.17, BP));
    svg.appendChild(send([[402, 70], [90, 110]], D, 0.19, 0.24, MUTE));
    svg.appendChild(show(txt(20, 160, 'denegado, nunca enviado', MUTE), D, 0.2));
    svg.appendChild(packet(route([[507, 70], [75, 180]]), D, 0.26, 0.31, BP));
    svg.appendChild(pop([box(20, 180, 110, 44, 'complete')], 75, 202, D, 0.31, 0.37));
    svg.appendChild(packet(route([[507, 70], [230, 180]]), D, 0.37, 0.42, BP));
    svg.appendChild(pop([box(160, 180, 140, 44, 'isError: true')], 230, 202, D, 0.42, 0.48));
    svg.appendChild(packet(route([[507, 70], [415, 180]]), D, 0.48, 0.53, BP));
    svg.appendChild(pop([box(330, 180, 170, 44, 'input_required')], 415, 202, D, 0.53, 0.59));
    svg.appendChild(send([[230, 180], [230, 80], [284, 80], [284, 70]], D, 0.59, 0.64, MUTE, DASH));
    svg.appendChild(show(txt(166, 240, 'reintento, args corregidos', MUTE), D, 0.6));
    svg.appendChild(send([[415, 180], [415, 86], [300, 86], [300, 70]], D, 0.63, 0.68, MUTE, DASH));
    svg.appendChild(show(txt(330, 240, 'reintento, nuevo id, requestState reflejado', MUTE), D, 0.64));
    svg.appendChild(packet(route([[75, 224], [85, 250]]), D, 0.68, 0.73, BP));
    svg.appendChild(pop([box(10, 250, 150, 36, 'respuesta al usuario')], 85, 268, D, 0.73, 0.79));
    card(host, D, svg, 'Flujo de Interacción del Modelo', 'contexto, selección, confirmación, llamada, y de vuelta',
      'Una solicitud del usuario fluye por un host que construye el contexto del modelo, un modelo que selecciona una herramienta y redacta argumentos, y una compuerta de confirmación. Una llamada aprobada llega al servidor; una denegada se retiene y nunca se envía. El servidor puede regresar un resultado complete que se vuelve la respuesta, un error de ejecución de herramienta que regresa al modelo a corregir sus argumentos, o un resultado input_required que envía al host a reunir una respuesta y reintentar con un nuevo id y el mismo requestState.',
      'El loop tiene una rama que el wire nunca ve: una confirmación denegada se detiene antes de que el cliente envíe algo. De las ramas que llegan al servidor, un error de ejecución de herramienta y un resultado input_required devuelven el control al modelo, pero solo la rama input_required es un reintento con un nuevo id y un requestState reflejado; un error de protocolo también devuelve el control al modelo, sin nada que corregir, así que el loop no lo vuelve a enviar.');
  }

  function toolCallFigure(host) {
    var D = 7;
    var svg = stage(560, 230);
    svg.appendChild(rct(16, 36, 110, 40));
    svg.appendChild(txt(71, 60, 'Cliente', INK, MID));
    svg.appendChild(rct(434, 36, 110, 40));
    svg.appendChild(txt(489, 60, 'Servidor', INK, MID));
    svg.appendChild(send([[126, 48], [434, 48]], D, 0.04, 0.11, BP));
    svg.appendChild(show(txt(280, 40, 'tools/call', MUTE, MID), D, 0.04));
    svg.appendChild(send([[434, 70], [126, 70]], D, 0.14, 0.21, BP));
    svg.appendChild(show(txt(280, 86, 'CallToolResult', MUTE, MID), D, 0.14));
    svg.appendChild(show(txt(8, 112, 'content puede contener:', MUTE), D, 0.26));
    var chipLabels = ['text', 'image', 'audio', 'resource_link', 'resource'];
    var chipX = [8, 120, 232, 344, 456];
    var chipW = [104, 104, 104, 104, 96];
    var i;
    for (i = 0; i < chipLabels.length; i++) {
      svg.appendChild(pop([rct(chipX[i], 122, chipW[i], 26), txt(chipX[i] + chipW[i] / 2, 139, chipLabels[i], INK, MID)], chipX[i] + chipW[i] / 2, 135, D, 0.3 + i * 0.06));
    }
    svg.appendChild(show(txt(8, 172, 'y reporta:', MUTE), D, 0.62));
    svg.appendChild(pop([rct(8, 182, 140, 26), txt(78, 199, 'isError omitido', INK, MID)], 78, 195, D, 0.66));
    svg.appendChild(pop([rct(170, 182, 140, 26), txt(240, 199, 'isError: true', INK, MID)], 240, 195, D, 0.72));
    card(host, D, svg, 'La Primitiva Tools', 'una llamada, cinco tipos de contenido, dos canales de error',
      'Un cliente envía tools/call a un servidor y recibe un CallToolResult. La lista de contenido del resultado puede contener bloques text, image, audio, resource_link, o resource. El mismo resultado también reporta isError, omitido o false en éxito, true cuando la herramienta misma falló.',
      'Una solicitud tools/call nombra una herramienta y sus argumentos; el CallToolResult que regresa lleva una lista de contenido construida de cualquier mezcla de los cinco tipos de bloque, un valor structuredContent opcional, e isError. Omitido o false significa que la llamada tuvo éxito; true significa que la herramienta encontró un problema que el modelo puede leer y corregir.');
  }

  function resourceReadFigure(host) {
    var D = 7;
    var svg = stage(560, 232);
    svg.appendChild(rct(224, 76, 150, 64));
    svg.appendChild(txt(234, 96, 'resources/read', INK, BOLD));
    svg.appendChild(txt(234, 112, 'sanitiza contra la raíz', MUTE));
    svg.appendChild(txt(234, 128, 'luego busca el uri', MUTE));
    svg.appendChild(arrow([[180, 108], [224, 108]], BP));
    svg.appendChild(txt(182, 100, 'expande', MUTE));
    svg.appendChild(pop([rct(8, 76, 172, 64), txt(18, 96, 'plantilla', INK, BOLD), txt(18, 112, 'file:///project/{+path}', MUTE), txt(18, 128, 'path = src/app.py', MUTE)], 94, 108, D, 0.04));
    svg.appendChild(packet(route([[180, 108], [224, 108]]), D, 0.14, 0.2, BP));
    svg.appendChild(spot(224, 76, 150, 64, D, 0.19, 0.27, BP));
    svg.appendChild(send([[374, 92], [400, 40]], D, 0.3, 0.37, BP));
    svg.appendChild(show(txt(330, 60, 'encontrado', MUTE), D, 0.3));
    svg.appendChild(pop([rct(400, 10, 156, 66), txt(408, 30, 'complete', INK, BOLD), txt(408, 46, 'contents[]', MUTE), txt(408, 62, 'ttlMs + cacheScope', MUTE)], 478, 43, D, 0.37));
    svg.appendChild(send([[374, 124], [400, 176]], D, 0.47, 0.54, ERR));
    svg.appendChild(show(txt(320, 164, 'faltante', MUTE), D, 0.47));
    svg.appendChild(pop([rct(400, 146, 156, 66), txt(408, 166, '-32602', ERR, BOLD), txt(408, 182, 'data.uri', MUTE), txt(408, 198, 'nunca contents[] vacío', MUTE)], 478, 179, D, 0.54));
    svg.appendChild(show(txt(8, 222, 'sanitiza antes de buscar: un segmento de ruta nunca puede resolverse fuera de la raíz del proyecto', SOFT), D, 0.63));
    card(host, D, svg, 'Leyendo un Resource', 'un URI, dos resultados legales',
      'Una plantilla de URI, file dos puntos barra barra barra project barra más path, se expande a un URI concreto, que resources/read resuelve contra la raíz del proyecto. Un resource que existe regresa un resultado complete llevando contents, ttlMs, y cacheScope. Un resource faltante, o una ruta que intenta trepar fuera de la raíz, regresa el error JSON-RPC -32602 nombrando el URI solicitado en data.uri, nunca un resultado con un array contents vacío.',
      'Una plantilla de URI se expande a un URI concreto, y resources/read lo sanitiza contra la raíz del servidor antes de cualquier búsqueda. Un resource que existe regresa un resultado complete llevando contents, ttlMs, y cacheScope. Un resource que no existe, o una ruta que intenta trepar fuera de la raíz, regresa el error JSON-RPC -32602 nombrando el URI solicitado en data.uri, nunca un resultado exitoso con un array contents vacío.');
  }

  function promptTemplateFigure(host) {
    var D = 7;
    var svg = stage(560, 204);
    svg.appendChild(txt(14, 18, 'prompts/get renderiza una plantilla', MUTE));
    svg.appendChild(arrow([[131, 70], [131, 84]], BP));
    svg.appendChild(arrow([[131, 130], [131, 144]], BP));
    svg.appendChild(txt(312, 18, 'completion se estrecha con contexto', MUTE));
    svg.appendChild(pop([rct(14, 26, 234, 44), txt(22, 42, 'text: fragmento {language},'), txt(22, 58, 'sigue el estilo {framework}')], 131, 48, D, 0.04));
    svg.appendChild(packet(route([[131, 70], [131, 84]]), D, 0.13, 0.19, BP));
    svg.appendChild(pop([rct(14, 86, 234, 44), txt(22, 102, 'language: python'), txt(22, 118, 'framework: flask')], 131, 108, D, 0.19));
    svg.appendChild(packet(route([[131, 130], [131, 144]]), D, 0.28, 0.34, BP));
    svg.appendChild(pop([rct(14, 146, 234, 44, BP), txt(22, 162, 'renderizado: fragmento python,'), txt(22, 178, 'sigue el estilo flask')], 131, 168, D, 0.34));
    svg.appendChild(pop([rct(312, 26, 234, 44), txt(320, 42, 'framework "fa", sin contexto:'), txt(320, 58, 'falcon, fastapi, fastify')], 429, 48, D, 0.44));
    svg.appendChild(send([[429, 70], [429, 84]], D, 0.54, 0.6, BP));
    svg.appendChild(show(txt(366, 80, '+ contexto', MUTE), D, 0.54));
    svg.appendChild(pop([rct(312, 86, 234, 44, BP), txt(320, 102, 'language: python'), txt(320, 118, 'se estrecha a: falcon, fastapi')], 429, 108, D, 0.6));
    svg.appendChild(show(txt(312, 146, '3 coincidencias se estrechan a 2', MUTE), D, 0.72));
    card(host, D, svg, 'Plantilla de Prompt y Completion', 'los argumentos llenan una plantilla; el contexto estrecha sugerencias',
      'Izquierda: una plantilla de prompt code_review llena los placeholders language y framework para renderizar su texto. Derecha: completion para el argumento framework regresa tres coincidencias sin contexto, estrechándose a dos una vez que context.arguments suministra el lenguaje elegido.',
      'Un argumento de prompt llena su placeholder para renderizar contenido PromptMessage. completion/complete ordena sugerencias para un argumento, y las estrecha más una vez que context.arguments lleva una respuesta ya dada, como el lenguaje elegido.');
  }

  function mrtrFigure(host) {
    var D = 8;
    var svg = stage(560, 290);
    [100, 460].forEach(function (x, i) {
      svg.appendChild(ln(x, 40, x, 272, RULE, { 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
      svg.appendChild(rct(x - 36, 16, 72, 22));
      svg.appendChild(txt(x, 31, i ? 'Servidor' : 'Cliente', INK, { 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700 }));
    });
    svg.appendChild(pop([rct(188, 229, 184, 18, BP, BP, { 'fill-opacity': 0.1, rx: 9 })], 280, 238, D, 0.78));
    [
      [70, 100, 460, 'tools/call (id 1): deploy_release', 0.04, undefined],
      [118, 460, 100, 'input_required: confirmar + requestState', 0.2, null],
      [206, 100, 460, 'tools/call (id 2): nuevo id, inputResponses', 0.5, null],
      [254, 460, 100, 'complete: deployed = true', 0.66, undefined]
    ].forEach(function (row) {
      svg.appendChild(show(txt(280, row[0] - 13, row[3], INK, MID), D, row[4]));
      svg.appendChild(send([[row[1], row[0]], [row[2], row[0]]], D, row[4], row[4] + 0.12, BP, null, row[5]));
    });
    svg.appendChild(show(txt(296, 160, 'el cliente reúne la confirmación del usuario', MUTE, { 'text-anchor': 'middle', 'font-style': 'italic' }), D, 0.34));
    var token = grp([rct(-47, -9, 94, 18, BP, BG, { rx: 9 }), txt(0, 4, 'requestState', BP, MID)], { opacity: '0' });
    token.appendChild(anim('opacity', '0;1;0;0', D, { calcMode: 'discrete', keyTimes: '0;0.2;0.62;1' }));
    token.appendChild(svgEl('animateMotion', { path: 'M460 118L100 118L100 206L460 206', dur: D + 's', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;0.446;0.554;1;1', keyTimes: '0;0.2;0.32;0.48;0.62;1' }));
    svg.appendChild(token);
    card(host, D, svg, 'Solicitudes Multi Ida y Vuelta', 'una llamada, una pausa input_required, un reintento fresco que refleja requestState',
      'Un cliente envía tools/call con id 1. El servidor termina esa solicitud con un resultado input_required llevando inputRequests y requestState en lugar de mantener un stream abierto. El cliente reúne la confirmación del usuario, luego envía un tools/call independiente con un nuevo id 2 que lleva inputResponses y refleja requestState exactamente. El servidor responde complete.',
      'El servidor nunca empuja una solicitud al cliente. Termina la primera llamada con input_required, y el cliente inicia una segunda llamada independiente, con un nuevo id JSON-RPC, que refleja requestState byte a byte y suministra inputResponses.');
  }

  function deprecationTimelineFigure(host) {
    var D = 8;
    var svg = stage(560, 256);
    var depX = 150;
    var remX = 360;
    var endX = 524;
    var lns = [
      { label: 'Roots', y: 84 },
      { label: 'Sampling', y: 112 },
      { label: 'Logging', y: 140 }
    ];
    var svalid = [
      'roots/list (solicitud de input MRTR)',
      'sampling/createMessage (MRTR)',
      'logLevel + notifications/message'
    ];
    var rmv = [
      'logging/setLevel',
      'notifications/roots/list_changed'
    ];
    var i;
    var y;
    svg.appendChild(ln(depX, 40, endX, 40, MUTE));
    svg.appendChild(ln(18, 160, 542, 160, RULE));
    for (i = 0; i < lns.length; i++) svg.appendChild(txt(18, lns[i].y + 4, lns[i].label));
    svg.appendChild(txt(18, 176, 'Deprecado, aún en el wire', INK, BOLD));
    svg.appendChild(txt(300, 176, 'Completamente removido', INK, BOLD));
    svg.appendChild(pop([
      svgEl('circle', { cx: depX, cy: 40, r: 4, fill: BP }),
      txt(depX, 24, 'Deprecado', INK, MID),
      txt(depX, 56, '2026-07-28', MUTE, MID)
    ], depX, 40, D, 0.03));
    svg.appendChild(pop([
      svgEl('circle', { cx: remX, cy: 40, r: 4, fill: BP }),
      txt(remX, 24, 'Candidate a remoción', INK, MID),
      txt(remX, 56, '2027-07-28+', MUTE, MID)
    ], remX, 40, D, 0.35));
    for (i = 0; i < lns.length; i++) svg.appendChild(svgEl('circle', { cx: depX, cy: lns[i].y, r: 3, fill: BP }));
    var skids = [];
    for (i = 0; i < lns.length; i++) skids.push(ln(depX, lns[i].y, remX, lns[i].y, BP, { 'stroke-width': 5 }));
    svg.appendChild(grow(skids, depX, 0, D, 0.12, 0.35, undefined, true));
    var cursor = spot(depX, 30, 1, 122, D, 0.12, 0.52, BP);
    svg.appendChild(slide(cursor, endX - depX, 0, D, 0.12, 0.52));
    var dkids = [];
    for (i = 0; i < lns.length; i++) dkids.push(ln(remX, lns[i].y, endX, lns[i].y, SOFT, { 'stroke-width': 5, 'stroke-dasharray': '6 4' }));
    svg.appendChild(show(grp(dkids), D, 0.39));
    for (i = 0; i < svalid.length; i++) {
      y = 196 + i * 20;
      svg.appendChild(show(box(18, y - 8, 6, 6, svalid[i], 0, 'none', BP), D, 0.56 + i * 0.055));
    }
    for (i = 0; i < rmv.length; i++) {
      y = 196 + i * 20;
      svg.appendChild(show(box(300, y - 8, 6, 6, rmv[i], 0, 'none', MUTE), D, 0.56 + (svalid.length + i) * 0.055));
    }
    card(host, D, svg, 'Deprecado, No Removido', 'roots, sampling, y logging siguen respondiendo a través de la ventana de remoción',
      'Línea de tiempo desde la deprecación del 2026-07-28 de roots, sampling, y logging hasta su remoción mínima posible el o después de 2027-07-28, cada carril sólido luego punteado para mostrar que la feature sigue funcionando pasado el marcador. Abajo, una columna lista roots/list, sampling/createMessage, y logLevel por solicitud con notifications/message como aún válidos en el wire, y una segunda columna lista logging/setLevel y notifications/roots/list_changed como ya removidos.',
      'Deprecado en 2026-07-28 inicia un reloj de doce meses, no una deletación: roots, sampling, y logging conservan su forma exacta de wire pasado el marcador de remoción mínima, mientras que logging/setLevel y notifications/roots/list_changed ya se fueron, reemplazados por solicitudes de input MRTR y una llave logLevel por solicitud.');
  }

  function subscriptionStreamFigure(host) {
    var D = 9;
    var svg = stage(560, 330);
    var cX = 61;
    var sX = 499;
    var beats = [
      [cX, sX, 'ok', 'listen id=1: toolsListChanged, config.json'],
      [sX, cX, 'ok', 'ack: _meta.subscriptionId=1'],
      [cX, sX, 'ok', 'listen id=2: resourcesListChanged'],
      [sX, cX, 'ok', 'ack: _meta.subscriptionId=2'],
      [sX, cX, 'ok', 'resources/updated, subscriptionId=1'],
      [sX, cX, 'ok', 'resources/list_changed, subscriptionId=2'],
      [cX, sX, 'ok', 'tools/call id=3, _meta.progressToken=job-42'],
      [sX, cX, 'prog', 'progress 0.2, 0.6, 1.0: no subscriptionId'],
      [sX, cX, 'ok', 'result id=3: resultType complete'],
      [cX, sX, 'no', 'notifications/cancelled requestId=2'],
      [sX, cX, 'drop', 'actualización tardía para sub=2: descartada en local']
    ];
    var top = 46;
    var step = 26;
    var lfB = top + (beats.length - 1) * step + 14;
    var i;
    var cls;
    var label;
    var y;
    var x1;
    var x2;
    var a;
    var midX;
    svg.appendChild(box(16, 6, 90, 22, 'cliente'));
    svg.appendChild(box(454, 6, 90, 22, 'servidor'));
    svg.appendChild(ln(cX, 28, cX, lfB, RULE, { 'stroke-dasharray': '2 3' }));
    svg.appendChild(ln(sX, 28, sX, lfB, RULE, { 'stroke-dasharray': '2 3' }));
    for (i = 0; i < beats.length; i++) {
      x1 = beats[i][0];
      x2 = beats[i][1];
      cls = beats[i][2];
      label = beats[i][3];
      y = top + i * step;
      a = 0.03 + i * 0.07;
      svg.appendChild(show(txt(280, y - 6, label, SOFT, MID), D, a));
      if (cls === 'prog') {
        svg.appendChild(send([[x1, y], [x2, y]], D, a, a + 0.07, INK, { 'stroke-dasharray': '1 3', 'stroke-linecap': 'round' }, null));
        svg.appendChild(packet(route([[x1, y], [x2, y]]), D, a, a + 0.025, INK));
        svg.appendChild(packet(route([[x1, y], [x2, y]]), D, a + 0.035, a + 0.06, INK));
        svg.appendChild(packet(route([[x1, y], [x2, y]]), D, a + 0.07, a + 0.095, INK));
      } else if (cls === 'drop') {
        midX = (x1 + x2) / 2;
        svg.appendChild(show(ln(x1, y, midX, y, MUTE, DASH), D, a, a + 0.03));
        svg.appendChild(packet(route([[x1, y], [midX, y]]), D, a + 0.01, a + 0.07, MUTE));
      } else {
        svg.appendChild(send([[x1, y], [x2, y]], D, a, a + 0.09, cls === 'no' ? MUTE : BP, cls === 'no' ? DASH : null));
      }
    }
    card(host, D, svg, 'Streams de Notificaciones, Progress, y Cancelación', 'el stream de listen etiqueta cada mensaje con un subscriptionId; el progress de una solicitud propia nunca lo hace',
      'Secuencia entre un cliente y un servidor. El cliente abre dos solicitudes subscriptions/listen, id 1 e id 2; cada una es reconocida primero con el subscriptionId coincidente en _meta, luego llegan notificaciones resources/updated y list_changed etiquetadas con ese mismo id para que el cliente pueda distinguirlas. Una solicitud tools/call separada corre en su propio canal de respuesta: sus notificaciones de progress llevan solo un progressToken, nunca un subscriptionId, y su resultado llega en esa misma solicitud, no en el stream de listen. El cliente luego cancela la suscripción 2 con notifications/cancelled, y una actualización suelta para la suscripción 2 que llega después se descarta en lugar de entregarse.',
      'Dos suscripciones comparten un canal y se distinguen solo por el subscriptionId que cada reconocimiento y notificación lleva en _meta, haciendo juego con el id de la solicitud subscriptions/listen que la abrió. El progress y el resultado final de una llamada ordinaria viajan en la respuesta propia de esa llamada, nunca en el stream de listen, así que nunca llevan un subscriptionId. Cancelar una suscripción detiene mensajes nuevos para ella; un mensaje ya en vuelo cuando la cancelación aterriza aún llega y debe descartarse, no entregarse.');
  }

  function toolLifecycleFigure(host) {
    var D = 9;
    var svg = stage(560, 384);
    var stg = [
      'DISCOVER: server/discover',
      'LIST: tools/list, cacheado',
      'SELECT: el modelo elige una herramienta',
      'CONFIRM: compuerta de aprobación del host',
      'CALL: tools/call enviado',
      'VALIDATE: ¿la herramienta es conocida?',
      'EXECUTE: validar args, correr',
      'RESULT: resultType'
    ];
    var barX = 16;
    var barW = 234;
    var barH = 26;
    var step = 40;
    var midX = barX + barW / 2;
    var i;
    var y;
    var t;
    var ys = [];
    for (i = 0; i < stg.length; i++) {
      y = 14 + i * step;
      ys.push(y);
      t = 0.04 + i * 0.075;
      svg.appendChild(box(barX, y, barW, barH, stg[i], 0, INK));
      svg.appendChild(spot(barX, y, barW, barH, D, t, t + 0.05));
      if (i) svg.appendChild(send([[midX, ys[i - 1] + barH], [midX, y]], D, t - 0.075, t, BP, null, null));
    }
    var yCall = ys[4];
    var rX = 340;
    var rW = 204;
    var rE = barX + barW;
    svg.appendChild(show(grp([ln(rE, ys[5] + 13, rX, ys[5] + 13, MUTE, DASH), box(rX, ys[5], rW, barH, 'herramienta desconocida: -32602', 0, MUTE)]), D, 0.465));
    svg.appendChild(show(grp([ln(rE, ys[6] + 13, rX, ys[6] + 13, MUTE, DASH), box(rX, ys[6], rW, barH, 'isError (accionable)', 0, MUTE)]), D, 0.54));
    svg.appendChild(show(grp([
      ln(rE, ys[7] + 13, rX, ys[7] + 13, BP, DASH),
      rct(rX, ys[7], rW, barH, BP, SURF, { 'stroke-width': 1.6 }),
      txt(rX + 10, ys[7] + 17, 'complete: final')
    ]), D, 0.615));
    var yRetry = ys[7] + step;
    var eX = rE + 30;
    var cY = yRetry + 8;
    svg.appendChild(show(grp([pth(route([[rE, ys[7] + 13], [eX, ys[7] + 13], [eX, cY], [rX, cY]]), MUTE, DASH), box(rX, yRetry, rW, barH, 'input_required: reintento', 0, MUTE)]), D, 0.675));
    var lX = rE + 18;
    var lY = yRetry + 18;
    svg.appendChild(send([[rX, lY], [lX, lY], [lX, yCall + 13], [rE + 2, yCall + 13]], D, 0.75, 0.82));
    card(host, D, svg, 'El Ciclo de Vida de la Llamada a Herramienta', 'ocho checkpoints, dos canales de error, un loop de vuelta para input_required',
      'Una cadena vertical de ocho checkpoints: discover, list, select, confirm, call, validate, execute, result. Validate ramifica a la derecha a un error de protocolo -32602 de herramienta desconocida. Execute ramifica a la derecha a un resultado de ejecución de herramienta isError. Result ramifica a la derecha a dos resultados: complete, que es final, e input_required, que hace loop de vuelta a call con un nuevo id de solicitud.',
      'Validate solo pregunta si la herramienta existe; fallar ahí siempre es un error de protocolo, -32602, sin etapa de execute ni result después. Todo lo descubierto una vez que execute ha comenzado, un mal argumento o una regla de negocio, regresa isError dentro de un resultado complete normal para que el modelo pueda leerlo y reintentar. Un resultado de input_required no es el final: el cliente lo responde y llama de nuevo con un nuevo id, corriendo validate, execute, y result una segunda vez.');
  }

  function errorTaxonomyFigure(host) {
    var D = 7;
    var svg = stage(560, 300);
    var pCodes = [
      ['-32601', 'Method not found'],
      ['-32602', 'Invalid params (unknown tool)'],
      ['-32020', 'HeaderMismatch'],
      ['-32021', 'MissingRequiredClientCapability'],
      ['-32022', 'UnsupportedProtocolVersion']
    ];
    var rh = 32;
    var gap = 6;
    var sY = 40;
    var i;
    var y;
    svg.appendChild(txt(16, 14, 'dos canales responden una solicitud fallida; solo uno de ellos es contenido que el modelo lee', SOFT, BOLD));
    svg.appendChild(txt(16, 30, 'protocol error -> JSON-RPC error', SOFT, BOLD));
    svg.appendChild(txt(296, 30, 'tool problem -> isError: true', SOFT, BOLD));
    svg.appendChild(ln(282, 36, 282, 224, RULE));
    for (i = 0; i < pCodes.length; i++) {
      y = sY + i * (rh + gap);
      svg.appendChild(pop([
        rct(16, y, 250, rh),
        txt(24, y + 13, pCodes[i][0], INK, { 'font-size': 12, 'font-weight': 700 }),
        txt(24, y + 26, pCodes[i][1], MUTE)
      ], 141, y + 16, D, 0.04 + i * 0.07));
    }
    svg.appendChild(pop([
      rct(296, 40, 248, 184),
      txt(304, 58, 'isError: true', INK, { 'font-size': 12, 'font-weight': 700 })
    ], 420, 132, D, 0.40));
    svg.appendChild(show(grp([
      txt(304, 76, 'fallos de API', MUTE),
      txt(304, 92, 'errores de validación de input', MUTE),
      txt(304, 108, 'rechazos de lógica de negocio', MUTE),
      txt(304, 124, 'handles caducados acuñados por el servidor', MUTE)
    ]), D, 0.48));
    svg.appendChild(show(grp([
      ln(304, 138, 536, 138, RULE),
      txt(304, 158, 'contenido que el modelo lee,', MUTE),
      txt(304, 176, 'luego reintenta con un arreglo', MUTE)
    ]), D, 0.60));
    svg.appendChild(pop([
      rct(16, 240, 528, 48, MUTE, 'none', { 'stroke-dasharray': '4 3' }),
      txt(28, 260, 'prohibido: -32000 a -32019 legacy, -32002 y -32042 retirados', INK, BOLD),
      txt(28, 278, 'un servidor 2026-07-28 debe negarse a poner ninguno de estos en el wire', MUTE)
    ], 280, 264, D, 0.73));
    svg.appendChild(spot(16, 240, 528, 48, D, 0.75, 0.80, ERR));
    card(host, D, svg, 'Dos Maneras de Fallar una Solicitud', 'un error de protocolo viaja como un objeto de error JSON-RPC; un problema de herramienta viaja como un resultado normal con isError true',
      'Columna izquierda: cinco códigos de error de protocolo JSON-RPC, -32601 method not found, -32602 invalid params, -32020 header mismatch, -32021 missing required client capability, -32022 unsupported protocol version. Columna derecha: una tarjeta de problema de herramienta mostrando fallos de API, errores de validación de input, rechazos de lógica de negocio, y handles caducados reportados todos como un resultado con isError true, que es contenido que el modelo lee y luego reintenta con un arreglo. Banda inferior: la zona prohibida, -32000 a -32019 legacy y -32002 y -32042 retirados, etiquetada como códigos que un servidor 2026-07-28 debe negarse a poner en el wire.',
      'Un error de protocolo es un objeto de error JSON-RPC que el cliente maneja por sí mismo. Un problema de herramienta es un resultado normal con isError true, contenido que el modelo puede leer y actuar sobre él. Ambos son canales legítimos; un código de la banda prohibida de abajo nunca es legítimo, por cualquier canal que lo llevara.');
  }

  function transportsFigure(host) {
    var D = 7;
    var svg = stage(560, 232);
    var i;
    svg.appendChild(txt(8, 16, 'STDIO (SUBPROCESS)', MUTE));
    svg.appendChild(box(8, 24, 254, 28, 'proceso cliente'));
    svg.appendChild(box(8, 118, 254, 28, 'servidor (proceso hijo)'));
    svg.appendChild(txt(296, 16, 'STREAMABLE HTTP (POST /mcp)', MUTE));
    svg.appendChild(box(296, 24, 256, 28, 'cliente (cualquier peer HTTP)'));
    svg.appendChild(box(296, 118, 256, 28, 'servidor (validate + dispatch)'));
    svg.appendChild(show(txt(68, 80, 'stdin', MUTE), D, 0.05));
    svg.appendChild(send([[60, 52], [60, 116]], D, 0.05, 0.16));
    svg.appendChild(show(txt(358, 80, 'POST /mcp', MUTE), D, 0.05));
    svg.appendChild(send([[350, 52], [350, 116]], D, 0.05, 0.16));
    svg.appendChild(show(txt(158, 80, 'stdout', MUTE), D, 0.22));
    svg.appendChild(send([[150, 116], [150, 52]], D, 0.22, 0.33));
    svg.appendChild(show(txt(498, 80, 'respuesta', MUTE), D, 0.40));
    svg.appendChild(send([[490, 116], [490, 52]], D, 0.40, 0.51));
    svg.appendChild(show(txt(226, 100, 'stderr', MUTE), D, 0.40));
    svg.appendChild(send([[220, 116], [220, 52]], D, 0.40, 0.51, MUTE, DASH));
    svg.appendChild(pop([
      svgEl('circle', { cx: 372, cy: 100, r: 7, fill: ERR }),
      txt(372, 104, '!', '#fff', { 'font-size': 9, 'font-weight': 700, 'text-anchor': 'middle' }),
      txt(384, 97, 'mismatch:', MUTE),
      txt(384, 111, '400 + -32020', MUTE)
    ], 420, 100, D, 0.22));
    svg.appendChild(spot(343, 90, 14, 20, D, 0.22, 0.30, ERR));
    var fnotes = [
      'la semántica de protocolo es idéntica en cada transporte; solo difiere el binding',
      'stdio no tiene capa de headers: versión y capabilities viajan solo en _meta',
      'HTTP espeja method, name, y params x-mcp-header; un mismatch es 400 + -32020'
    ];
    for (i = 0; i < fnotes.length; i++) {
      svg.appendChild(show(txt(8, 178 + i * 16, fnotes[i], SOFT), D, 0.58 + i * 0.08));
    }
    card(host, D, svg, 'Transportes y Headers', 'el mismo mensaje, dos bindings',
      'Izquierda: transporte stdio entre un cliente y un proceso hijo de servidor, conectado por una línea stdin hacia abajo, una línea stdout hacia arriba, y una línea stderr punteada hacia arriba, sin capa de headers en absoluto. Derecha: Streamable HTTP, donde un cliente hace post al servidor y el servidor hace post de vuelta una respuesta; un checkpoint en la flecha de solicitud marca dónde los headers que no cuadran se rechazan con HTTP 400 y código de error -32020.',
      'stdio lleva cada mensaje inline por stdin y stdout, con logs en una línea stderr separada y sin capa de headers en absoluto. Streamable HTTP espeja el method, el nombre de la herramienta o resource, y cualquier argumento x-mcp-header hacia headers para que un gateway pueda rotear sin parsear el body, pero el body sigue siendo la fuente de verdad: un header que discrepa de él se rechaza con HTTP 400 y un error HeaderMismatch (-32020) antes de que la herramienta llegue a correr.');
  }

  function cacheFreshnessFigure(host) {
    var D = 7;
    var svg = stage(560, 208);
    svg.appendChild(txt(70, 16, 'A. TTL solo: fresco hasta t_received + ttlMs', INK, { 'font-size': 12 }));
    svg.appendChild(ln(70, 54, 500, 54, RULE));
    svg.appendChild(ln(70, 54, 70, 60, RULE));
    svg.appendChild(ln(310, 54, 310, 60, RULE));
    svg.appendChild(txt(70, 72, 't_received', MUTE));
    svg.appendChild(txt(70, 100, 'B. Notificación durante la ventana: stálido de inmediato', INK, { 'font-size': 12 }));
    svg.appendChild(ln(70, 178, 500, 178, RULE));
    svg.appendChild(ln(70, 178, 70, 184, RULE));
    svg.appendChild(ln(310, 178, 310, 184, RULE));
    svg.appendChild(txt(70, 196, 't_received', MUTE));
    svg.appendChild(grow([rct(70, 30, 240, 24, 'none', BP, { 'fill-opacity': 0.2 })], 70, 30, D, 0.05, 0.38, undefined, true));
    svg.appendChild(show(txt(190, 46, 'fresco', INK, { 'font-size': 12, 'text-anchor': 'middle' }), D, 0.38));
    svg.appendChild(show(grp([
      rct(310, 30, 190, 24, 'none', MUTE, { 'fill-opacity': 0.16 }),
      txt(405, 46, 'stálido', INK, { 'font-size': 12, 'text-anchor': 'middle' }),
      txt(310, 72, 't_received + ttlMs', MUTE, MID)
    ]), D, 0.44));
    svg.appendChild(grow([rct(70, 154, 160, 24, 'none', BP, { 'fill-opacity': 0.2 })], 70, 154, D, 0.05, 0.28, undefined, true));
    svg.appendChild(show(txt(230, 124, 'notificación list_changed', MUTE, MID), D, 0.20));
    svg.appendChild(send([[230, 130], [230, 148]], D, 0.22, 0.28));
    svg.appendChild(show(txt(150, 170, 'fresco', INK, { 'font-size': 12, 'text-anchor': 'middle' }), D, 0.28));
    svg.appendChild(show(grp([rct(230, 154, 270, 24, 'none', MUTE, { 'fill-opacity': 0.16 }), txt(365, 170, 'stálido', INK, { 'font-size': 12, 'text-anchor': 'middle' })]), D, 0.28));
    svg.appendChild(show(grp([ln(310, 150, 310, 178, SOFT, DASH), txt(310, 196, 'el ttl terminaría aquí', MUTE, MID)]), D, 0.34));
    card(host, D, svg, 'Frescura de Caché', 'una ventana TTL termina con el reloj, a menos que una notificación la termine primero',
      'Dos líneas de tiempo que comparten el mismo t_received. En el escenario A la respuesta cacheada se mantiene fresca hasta t_received más ttlMs, luego se vuelve stálida. En el escenario B una notificación list_changed llega antes de que el TTL habría expirado, y la respuesta se vuelve stálida de inmediato en la notificación, dejando el TTL restante sin usar.',
      'Una respuesta cacheada se mantiene fresca hasta que se agota su ttlMs, pero una notificación list_changed relevante la invalida de inmediato al llegar, incluso con tiempo restante en el reloj. TTL y notificaciones son complementarias, no competidoras.');
  }

  function taskStateLifecycleFigure(host) {
    var D = 8;
    var svg = stage(560, 260);
    var boxes = [
      [30, 24, 150, 44, 'input_required', false],
      [30, 188, 150, 44, 'working', false],
      [380, 20, 150, 40, 'completed', true],
      [380, 110, 150, 40, 'cancelled', true],
      [380, 200, 150, 40, 'failed', true]
    ];
    var i;
    var b;
    var cx;
    var cy;
    var e;
    for (i = 0; i < boxes.length; i++) {
      b = boxes[i];
      cx = b[0] + b[2] / 2;
      cy = b[1] + b[3] / 2;
      svg.appendChild(rct(b[0], b[1], b[2], b[3], SOFT, SURF, b[5] ? { 'stroke-dasharray': '4 2' } : null));
      svg.appendChild(txt(cx, cy + 4, b[4], INK, { 'font-size': 12, 'text-anchor': 'middle' }));
    }
    svg.appendChild(spot(boxes[1][0], boxes[1][1], boxes[1][2], boxes[1][3], D, 0.04, 0.10));
    var edges = [
      [6, 105, 'necesita input', [[95, 185], [95, 71]], BP, 0.10, 0.20, 0],
      [132, 155, 'tasks/update', [[118, 71], [118, 185]], BP, 0.26, 0.36, 1],
      [262, 34, 'el trabajo termina', [[183, 196], [230, 196], [230, 40], [377, 40]], BP, 0.42, 0.54, 2],
      [262, 124, 'tasks/cancel', [[183, 210], [250, 210], [250, 130], [377, 130]], MUTE, 0.64, 0.72, -1],
      [262, 216, 'error de protocolo', [[183, 222], [377, 222]], MUTE, 0.70, 0.78, -1]
    ];
    for (i = 0; i < edges.length; i++) {
      e = edges[i];
      svg.appendChild(show(txt(e[0], e[1], e[2], MUTE), D, e[5]));
      svg.appendChild(send(e[3], D, e[5], e[6], e[4]));
      if (e[7] >= 0) svg.appendChild(spot(boxes[e[7]][0], boxes[e[7]][1], boxes[e[7]][2], boxes[e[7]][3], D, e[6], e[6] + 0.06));
    }
    card(host, D, svg, 'Ciclo de Vida del Estado de Tarea', 'working se pausa en input_required hasta que tasks/update lo reanuda, luego termina en un estado terminal',
      'Diagrama de estados de una tarea MCP. Working se mueve a input_required cuando el servidor necesita input del cliente, y de vuelta a working después de una llamada tasks/update. Working se mueve a completed cuando el trabajo termina, a cancelled después de tasks/cancel, o a failed en un error de protocolo. Completed, cancelled, y failed son terminales y se muestran con borde punteado.',
      'Cada poll tasks/get repite un snapshot de working hasta que llega un estado terminal; ese self-loop no se dibuja. Una cancelación o un error de protocolo también pueden terminar una tarea directamente desde input_required. SEP-2663 inlinea el resultado completed y el error failed en esta misma respuesta tasks/get; no hay una llamada tasks/result separada.');
  }

  function trustZonesFigure(host) {
    var D = 7;
    var svg = stage(560, 230);
    svg.appendChild(txt(91, 18, 'zona de confianza', MUTE, MID));
    svg.appendChild(txt(380, 18, 'zona no confiable', MUTE, MID));
    svg.appendChild(pth('M8 26L174 26L174 206L8 206Z', RULE, DASH));
    svg.appendChild(ln(190, 26, 190, 206, RULE, DASH));
    svg.appendChild(txt(196, 34, 'frontera de confianza', MUTE));
    svg.appendChild(box(20, 40, 140, 36, 'host', 'la app del usuario'));
    svg.appendChild(box(20, 88, 140, 36, 'cliente', 'uno por servidor'));
    svg.appendChild(box(230, 94, 110, 36, 'servidor', 'tercero'));
    svg.appendChild(box(390, 94, 140, 36, 'sistemas upstream', 'una vez removido'));
    svg.appendChild(box(20, 156, 140, 40, 'modelo', 've datos etiquetados'));
    svg.appendChild(pth('M190 90L206 108L190 126L174 108Z', BP, { fill: SURF, 'stroke-width': 2 }));
    svg.appendChild(txt(195, 142, 'filtro de confianza', MUTE, MID));
    svg.appendChild(send([[90, 76], [90, 88]], D, 0.03, 0.13, BP));
    svg.appendChild(send([[160, 98], [230, 98]], D, 0.15, 0.25, BP));
    svg.appendChild(send([[340, 112], [390, 112]], D, 0.31, 0.41, MUTE, DASH));
    svg.appendChild(send([[230, 118], [160, 118]], D, 0.47, 0.75, MUTE, DASH, null));
    svg.appendChild(packet(route([[230, 118], [190, 118]]), D, 0.47, 0.59, MUTE));
    svg.appendChild(spot(174, 90, 32, 36, D, 0.59, 0.65, BP));
    svg.appendChild(packet(route([[190, 118], [160, 118]]), D, 0.63, 0.75, BP));
    svg.appendChild(send([[90, 124], [90, 156]], D, 0.77, 0.85, BP));
    svg.appendChild(spot(20, 156, 140, 40, D, 0.85, 0.89, BP));
    card(host, D, svg, 'Zonas de Confianza en un Intercambio MCP', 'host y cliente confiables, servidor y upstream no confiables, el modelo lee solo contenido etiquetado',
      'Host, cliente, y modelo se sitúan dentro de una zona de confianza a la izquierda, conectados por flechas cortas. Una frontera de confianza punteada los separa de la zona del servidor a la derecha. Una solicitud cruza la frontera hacia el servidor. El contenido que regresa del servidor cruza de vuelta por un filtro de confianza marcado no confiable antes de que el modelo lo lea. El servidor se conecta más allá a sistemas upstream que el cliente nunca ve directamente.',
      'El host y el cliente que posee se sitúan con el modelo dentro de un dominio de confianza. Una solicitud cruza la frontera punteada para llegar al servidor; lo que el servidor regresa cruza de vuelta por el filtro de confianza, marcado no confiable, antes de que el modelo lo lea. El servidor puede alcanzar más sistemas upstream que el cliente nunca observa directamente.');
  }

  function oauthFlowFigure(host) {
    var D = 8;
    var svg = stage(560, 228);
    [
      [46, '1. tools/call sin token', 'servidor mcp', 'tools/call, sin header Authorization', MUTE, DASH, '401 + WWW-Authenticate: resource_metadata=...', ERR, false, 0.04],
      [122, '2. discover, PKCE, authorize', 'servidor de auth', 'PRM + metadata del AS + challenge S256 + resource + state', BP, null, 'code + iss verificado contra el issuer registrado', BP, false, 0.32],
      [198, '3. reintento con un bearer token', 'servidor mcp', 'tools/call, Authorization: Bearer <token>', BP, null, '200, resultType complete (audience validada)', BP, true, 0.58]
    ].forEach(function (lane) {
      var y = lane[0];
      var a = lane[9];
      svg.appendChild(txt(16, y - 22, lane[1], INK, { 'font-size': 12, 'font-weight': 700 }));
      svg.appendChild(box(16, y - 12, 84, 24, 'cliente'));
      svg.appendChild(box(460, y - 12, 84, 24, lane[2]));
      svg.appendChild(show(txt(280, y - 8, lane[3], SOFT, MID), D, a));
      svg.appendChild(send([[100, y], [460, y]], D, a, a + 0.09, lane[4], lane[5]));
      svg.appendChild(show(txt(280, y + 14, lane[6], lane[7], MID), D, a + 0.11));
      svg.appendChild(packet(route([[460, y], [100, y]]), D, a + 0.11, a + 0.2, lane[7]));
      if (lane[8]) svg.appendChild(spot(458, y - 14, 88, 28, D, a + 0.2, a + 0.26, BP));
    });
    card(host, D, svg, 'Autorizando una Solicitud MCP', 'un 401, una ida y vuelta al servidor de autorización, luego un reintento autenticado con bearer',
      'Tres carriles. Arriba: el cliente llama tools/call sin token y el servidor responde HTTP 401 con un header WWW-Authenticate nombrando la URL de Protected Resource Metadata, sin body JSON-RPC. Medio: el cliente descubre Protected Resource Metadata y metadata del servidor de autorización, genera un par PKCE S256, y el servidor de autorización regresa un code y un valor iss que el cliente verifica contra lo que registró. Abajo: el cliente reintenta el mismo tools/call con un header Authorization Bearer y el servidor regresa un resultado complete después de validar la audience del token.',
      'El rechazo ocurre en la capa HTTP sin body JSON-RPC. El carril medio se resuelve completamente fuera del wire MCP: Protected Resource Metadata, metadata del servidor de autorización, PKCE, y una verificación iss que el cliente aplica por sí mismo. Solo el tools/call reintentado, ahora llevando un bearer token cuya audience coincide con este servidor, llega a la herramienta.');
  }

  function registrationPathsFigure(host) {
    var D = 8;
    var svg = stage(560, 300);
    var steps = [
      ['1', 'Credenciales pre-registradas', 'client id ya en archivo', false],
      ['2', 'Client ID Metadata Document', 'el AS anuncia soporte CIMD', false],
      ['3', 'Dynamic Client Registration', 'fallback deprecado vía DCR', true],
      ['4', 'Preguntar al usuario', 'ningún camino automatizado disponible', false]
    ];
    var rowH = 54, gapY = 16, top = 18, colX = 8, colW = 300, midX = colX + colW / 2;
    var seq = [0.04, 0.2, 0.36, 0.52];
    steps.forEach(function (step, i) {
      var y = top + i * (rowH + gapY);
      svg.appendChild(rct(colX, y, colW, rowH, step[3] ? MUTE : BP, SURF, step[3] ? DASH : { 'stroke-width': 1.4 }));
      svg.appendChild(txt(colX + 12, y + 22, step[0], BP, { 'font-size': 13, 'font-weight': 700 }));
      svg.appendChild(txt(colX + 30, y + 22, step[1], INK, BOLD));
      svg.appendChild(txt(colX + 30, y + 39, step[2], MUTE));
      svg.appendChild(spot(colX, y, colW, rowH, D, seq[i], seq[i] + 0.07, step[3] ? MUTE : BP));
      if (i < 3) {
        var y1 = y + rowH;
        var y2 = y1 + gapY - 4;
        var a = seq[i] + 0.08;
        svg.appendChild(send([[midX, y1], [midX, y2]], D, a, seq[i + 1] - 0.02, MUTE));
        svg.appendChild(show(txt(midX + 10, y1 + gapY / 2 + 4, 'si no está disponible', SOFT), D, a));
      }
    });
    var panelX = colX + colW + 18;
    var panelW = 560 - panelX - 8;
    var panelH = steps.length * (rowH + gapY) - gapY;
    svg.appendChild(rct(panelX, top, panelW, panelH, RULE, SURF));
    svg.appendChild(txt(panelX + 12, top + 22, 'un CIMD verificado así', INK, BOLD));
    var checklist = ['client_id iguala la URL', 'esquema https con un path', 'redirect_uris validados', 'conservado llaveado por issuer'];
    checklist.forEach(function (item, i) {
      var cy = top + 46 + i * 46;
      var a = 0.6 + i * 0.06;
      svg.appendChild(pop([svgEl('circle', { cx: panelX + 18, cy: cy, r: 5, fill: BP }), txt(panelX + 32, cy + 4, item, MUTE)], panelX + 18, cy, D, a));
    });
    card(host, D, svg, 'Caminos de Registro de Cliente', 'orden de prioridad para un cliente que un servidor de autorización nunca ha conocido',
      'Una escalera de prioridad de cuatro pasos: credenciales pre-registradas, Client ID Metadata Document, Dynamic Client Registration marcado deprecado, y preguntar al usuario, cada uno intentado en orden cuando el de arriba no está disponible. A su lado, una lista de verificación de lo que un servidor de autorización verifica en un Client ID Metadata Document y por qué las credenciales se conservan por issuer.',
      'Un cliente intenta cada camino en orden y se detiene en el primero disponible: credenciales pre-registradas, luego un Client ID Metadata Document si el servidor de autorización lo anuncia, luego Dynamic Client Registration como fallback deprecado, luego preguntar al usuario. Las credenciales de cualquier camino se conservan llaveadas por el servidor de autorización emisor y nunca se reusan contra uno diferente.');
  }

  function consentGatesFigure(host) {
    var D = 7;
    var svg = stage(560, 210);
    var loop1 = 'M172 80 C150 132 245 132 222 80';
    var loop2 = 'M334 80 C310 132 410 132 386 80';
    svg.appendChild(grp([rct(8, 40, 96, 40), txt(14, 57, 'tools/call'), txt(14, 72, 'el cliente envía', MUTE)]));
    svg.appendChild(box(140, 40, 112, 40, 'revisión de scope', '403 si es corto'));
    svg.appendChild(box(304, 40, 112, 40, 'revisión de consent', 'input_required'));
    svg.appendChild(pth(loop1, MUTE, DASH));
    svg.appendChild(pth(loop2, MUTE, DASH));
    svg.appendChild(send([[104, 60], [138, 60]], D, 0.03, 0.11, BP));
    svg.appendChild(spot(140, 40, 112, 40, D, 0.13, 0.2, BP));
    svg.appendChild(show(txt(137, 150, '403: unión + reintento', SOFT), D, 0.22));
    svg.appendChild(packet(loop1, D, 0.22, 0.34, MUTE));
    svg.appendChild(send([[252, 60], [302, 60]], D, 0.37, 0.45, BP));
    svg.appendChild(show(txt(278, 32, 'scope ok', SOFT, { 'text-anchor': 'middle' }), D, 0.37));
    svg.appendChild(spot(304, 40, 112, 40, D, 0.47, 0.54, BP));
    svg.appendChild(show(txt(273, 150, 'sin consent: elicitar, reintento', SOFT), D, 0.57));
    svg.appendChild(packet(loop2, D, 0.57, 0.69, MUTE));
    svg.appendChild(send([[416, 60], [438, 60]], D, 0.71, 0.79, BP));
    svg.appendChild(show(txt(428, 32, 'consent ok', SOFT, { 'text-anchor': 'middle' }), D, 0.71));
    svg.appendChild(pop([box(440, 40, 104, 40, 'la herramienta corre', 'isError: false')], 492, 60, D, 0.8));
    card(host, D, svg, 'Consent y Mínimo Privilegio', 'una tools/call, dos compuertas independientes antes de que corra',
      'Una tools/call del cliente primero encuentra una revisión de scope. Un scope insuficiente regresa HTTP 403 y el cliente reintenta con la unión de sus scopes viejos y desafiados. Una vez que el scope es suficiente la llamada encuentra una revisión de consent. Si se requiere consent el servidor regresa input_required y el cliente reintenta después de una ida y vuelta de elicitation. Solo entonces corre la herramienta.',
      'Una tools/call encuentra primero la compuerta de scope: un scope insuficiente regresa como HTTP 403, y el cliente reintenta con la unión de sus scopes viejos y recién desafiados, limitado a unos cuantos intentos. Solo una vez que el scope despeja encuentra la llamada la compuerta de consent: una herramienta que necesita aprobación regresa input_required, y el cliente reintenta después de una ida y vuelta de elicitation. Cualquiera de las dos compuertas puede desechar una llamada por su cuenta.');
  }

  function attackSurfaceFigure(host) {
    var D = 8;
    var svg = stage(560, 300);
    var threats = ['description envenenada', 'rug pull', 'tool shadowing', 'token passthrough', 'tamper de requestState', 'network $ref (SSRF)', 'DNS rebinding', 'deriva de supply chain'];
    var cx = 280, cy = 150, r = 128;
    var spokes = threats.map(function (label, i) {
      var angle = (Math.PI * 2 * i) / threats.length - Math.PI / 2;
      var p = [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
      svg.appendChild(ln(cx, cy, p[0], p[1], MUTE, { 'stroke-width': 1 }));
      return p;
    });
    var ring = svgEl('circle', { cx: cx, cy: cy, r: 62, fill: 'none', stroke: BP, 'stroke-width': 2 });
    ring.appendChild(anim('opacity', '0.15;0.45;0.15', D));
    svg.appendChild(ring);
    svg.appendChild(svgEl('circle', { cx: cx, cy: cy, r: 56, fill: BG, stroke: BP, 'stroke-width': 1.6 }));
    svg.appendChild(txt(cx, cy - 4, 'gateway', INK, { 'text-anchor': 'middle', 'font-weight': 600 }));
    svg.appendChild(txt(cx, cy + 12, 'ancla . escaneo . límite', SOFT, { 'text-anchor': 'middle', 'font-size': 10 }));
    threats.forEach(function (label, i) {
      var p = spokes[i];
      var a = 0.04 + i * 0.075;
      svg.appendChild(packet(route([p, [cx + 56 * (p[0] - cx) / r, cy + 56 * (p[1] - cy) / r]]), D, a + 0.05, a + 0.13, MUTE));
      svg.appendChild(pop([rct(p[0] - 70, p[1] - 12, 140, 24, RULE, SURF, { rx: 3 }), txt(p[0] - 60, p[1] + 4, label, INK, { 'font-size': 10 })], p[0], p[1], D, a));
    });
    svg.appendChild(spot(cx - 64, cy - 64, 128, 128, D, 0.68, 0.78, BP, { rx: 64 }));
    card(host, D, svg, 'Superficie de Ataque Alrededor de una Llamada', 'ocho amenazas que un gateway aún enfrenta después de que consent y OAuth están ambos correctos',
      'Un nodo gateway central rodeado por ocho amenazas etiquetadas: description envenenada, rug pull, tool shadowing, token passthrough, tamper de requestState, network dollar-ref SSRF, DNS rebinding, y deriva de supply chain, cada una conectada al gateway por un spoke.',
      'Cada spoke nombra una amenaza que esta lección cubre. El gateway en el centro mantiene los controles que las responden: anclaje de definición y cuarentena para rug pulls, un escáner de inyección para descriptions envenenadas, nombres calificados por servidor contra shadowing, validación de audience contra passthrough, estado protegido por integridad, una negativa a auto-dereferenciar referencias de red, y anclaje de admisión contra deriva de supply chain, así que ningún control único tiene que atrapar todo solo.');
  }

  function tracePropagationFigure(host) {
    var D = 7;
    var svg = stage(560, 170);
    [[8, 'client'], [234, 'ops-desk'], [460, 'cred-vault']].forEach(function (b) {
      svg.appendChild(grp([rct(b[0], 20, 92, 34), txt(b[0] + 46, 41, b[1], INK, MID)]));
    });
    svg.appendChild(txt(280, 104, 'log de auditoría propio', MUTE, MID));
    svg.appendChild(txt(506, 104, 'log de auditoría propio', MUTE, MID));
    svg.appendChild(send([[100, 37], [234, 37]], D, 0.03, 0.12, BP));
    svg.appendChild(show(txt(167, 64, 'trace a1e4c9d0', MUTE, MID), D, 0.14));
    svg.appendChild(show(txt(167, 78, 'span 5f2b8e13', MUTE, MID), D, 0.14));
    svg.appendChild(send([[326, 37], [460, 37]], D, 0.24, 0.33, BP));
    svg.appendChild(show(txt(393, 64, 'trace a1e4c9d0', MUTE, MID), D, 0.35));
    svg.appendChild(show(txt(393, 78, 'span d40a7c66', MUTE, MID), D, 0.35));
    var chainX = [[245, 471], [273, 499], [301, 527]];
    chainX.forEach(function (pair, k) {
      var a = 0.48 + k * 0.08;
      svg.appendChild(pop([rct(pair[0], 112, 14, 14, BP, SURF, { rx: 2 })], pair[0] + 7, 119, D, a));
      svg.appendChild(pop([rct(pair[1], 112, 14, 14, BP, SURF, { rx: 2 })], pair[1] + 7, 119, D, a));
      if (k > 0) {
        svg.appendChild(show(ln(chainX[k - 1][0] + 14, 119, pair[0], 119, BP), D, a));
        svg.appendChild(show(ln(chainX[k - 1][1] + 14, 119, pair[1], 119, BP), D, a));
      }
    });
    svg.appendChild(show(txt(393, 152, 'mismo trace id arriba, su propia cadena hash abajo', MUTE, MID), D, 0.74));
    card(host, D, svg, 'Propagación de Trace y la Cadena de Auditoría', 'un trace id, tres programas, dos logs independientes',
      'Un cliente llama a ops-desk, que llama a credential-vault. Ambas flechas llevan el mismo trace id y un span id diferente por salto. Debajo de ops-desk y credential-vault, dos cadenas hash separadas de tres entradas representan cada servidor conservando su propio log de auditoría independiente.',
      'El trace id se mantiene constante a través de ambos saltos mientras cada flecha acuña su propio span id. ops-desk y credential-vault conservan cada uno un log de auditoría independiente con cadena hash: ningún log lee o escribe las entradas del otro, así que lo único que ata la entrada de un servidor a la del otro es un trace id compartido, nunca un request id compartido.');
  }

  function rolesMapFigure(host) {
    var D = 7;
    var svg = stage(560, 200);
    var panels = [
      ['stdio', 8, [['autor: discover', false], ['operador: creds de env', true], ['usuario: puede negar la llamada', false]]],
      ['http, sin gateway', 196, [['autor: PRM, origin', true], ['client: RFC 8707', false], ['gobernanza: tokens', false]]],
      ['gateway-fronted', 384, [['operador: origin', true], ['autor: conserva PRM', false], ['gobernanza: tokens', false]]]
    ];
    var pw = 168, hh = 26, rh = 34, top = 30, bh = hh + 3 * rh + 10;
    var pulses = [];
    panels.forEach(function (panel, i) {
      var x = panel[1];
      var kids = [rct(x, top, pw, bh), rct(x, top, pw, hh, RULE, 'none'), txt(x + 9, top + 17, panel[0], INK, BOLD)];
      panel[2].forEach(function (row, j) {
        var ry = top + hh + 14 + j * rh;
        var col = row[1] ? ERR : BP;
        kids.push(svgEl('circle', { cx: x + 13, cy: ry, r: 6, fill: col }));
        if (row[1]) kids.push(txt(x + 13, ry + 4, '!', '#fff', { 'font-size': 9, 'font-weight': 700, 'text-anchor': 'middle' }));
        kids.push(txt(x + 26, ry + 4, row[0], MUTE));
        if (row[1] && i > 0) pulses.push([x + 4, ry - 14, pw - 8, 28]);
      });
      svg.appendChild(pop(kids, x + pw / 2, top + bh / 2, D, 0.04 + i * 0.12));
    });
    pulses.forEach(function (p, i) {
      svg.appendChild(spot(p[0], p[1], p[2], p[3], D, 0.4 + i * 0.14, 0.5 + i * 0.14, ERR));
    });
    svg.appendChild(show(txt(8, 188, 'el círculo marca al dueño; la fila marcada es el requisito que cambia de dueño', SOFT), D, 0.76));
    card(host, D, svg, 'Mapa de Roles', 'el mismo MUST, tres despliegues, dos dueños diferentes',
      'Tres paneles: stdio, HTTP plano sin gateway, y un despliegue gateway-fronted. Cada panel nombra qué rol posee una muestra de los requisitos MUST y SHOULD de esa forma. El requisito de validación de origin está marcado en ambos paneles HTTP: el autor del servidor lo posee bajo HTTP plano, pero la propiedad se mueve a la plataforma u operador del gateway una vez que un gateway se sienta frente al servidor.',
      'La adopción cambia quién se inscribe para un MUST, no si aún aplica. La validación de origin es un MUST del servidor en todo despliegue alcanzable por HTTP; HTTP plano lo deja con el autor del servidor, y un despliegue gateway-fronted lo mueve a la plataforma u operador del gateway que termina la conexión primero.');
  }

  function useCaseMatrixFigure(host) {
    var D = 7;
    var svg = stage(560, 254);
    var header = ['caso de uso', 'primitiva', 'transporte', 'extensión'];
    var rows = [
      ['developer tools', 'tool', 'stdio', 'none'],
      ['acceso a datos', 'resource', 'http', 'none'],
      ['trabajo largo', 'tool', 'http', 'tasks'],
      ['UI interactiva', 'tool', 'http', 'ui'],
      ['flujo reutilizable', 'prompt', 'http', 'skills'],
      ['sync M2M', 'tool', 'http', 'auth-cc']
    ];
    var colX = [8, 168, 296, 424];
    var rowH = 28, headerH = 28, top = 20;
    var gridH = headerH + rows.length * rowH;
    svg.appendChild(rct(8, top, 544, gridH));
    svg.appendChild(rct(8, top, 544, headerH, 'none', BP, { 'fill-opacity': 0.12 }));
    header.forEach(function (h, c) { svg.appendChild(txt(colX[c] + 8, top + 18, h, INK, BOLD)); });
    colX.forEach(function (x, c) { if (c) svg.appendChild(ln(x, top, x, top + gridH, RULE)); });
    rows.forEach(function (row, i) {
      var rowY = top + headerH + i * rowH;
      var a = 0.06 + i * 0.12;
      svg.appendChild(spot(8, rowY, 544, rowH, D, a, a + 0.1));
      var kids = [];
      if (i % 2 === 1) kids.push(rct(8, rowY, 544, rowH, 'none', SOFT, { 'fill-opacity': 0.06 }));
      row.forEach(function (cell, c) { kids.push(txt(colX[c] + 8, rowY + 19, cell, c === 0 ? INK : MUTE)); });
      svg.appendChild(show(grp(kids), D, a));
    });
    svg.appendChild(show(grp([txt(8, 234, 'http significa streamable-http;', SOFT), txt(8, 248, 'auth-cc significa la extensión OAuth client credentials', SOFT)]), D, 0.82));
    card(host, D, svg, 'Matriz de Casos de Uso Operativos', 'seis escenarios, cuatro preguntas cada uno',
      'Una tabla de seis casos de uso operativos (developer tools, acceso a datos, trabajo largo, UI interactiva, flujo reutilizable, sync máquina a máquina) contra la primitiva MCP, transporte, y extensión que cada uno recomienda. Developer tools toma una herramienta por stdio sin extensión. Acceso a datos toma un resource por HTTP. Un trabajo largo toma una herramienta con la extensión tasks. Una UI interactiva toma una herramienta con la extensión ui de MCP Apps. Un flujo reutilizable toma un prompt con la extensión skills. Sync máquina a máquina toma una herramienta con la extensión OAuth client credentials.',
      'Cuatro preguntas, quién inicia la llamada, qué tan sensible es el dato, cuánto corre, y necesita una superficie interactiva, eligen la primitiva, el transporte, el camino de auth, y la extensión para cada caso de uso en el catálogo de esta lección.');
  }

  function extensionNegotiationFigure(host) {
    var D = 8;
    var svg = stage(560, 248);
    svg.appendChild(txt(16, 26, 'el _meta del cliente declara', INK, { 'font-size': 12, 'font-weight': 700 }));
    svg.appendChild(txt(304, 26, 'server capabilities declara', INK, { 'font-size': 12, 'font-weight': 700 }));
    svg.appendChild(rct(16, 34, 240, 70, RULE, 'none'));
    svg.appendChild(rct(304, 34, 240, 70, RULE, 'none'));
    var chips = [
      [26, 44, 'io.modelcontextprotocol/ui'],
      [26, 70, 'com.example/priority-routing'],
      [314, 44, 'com.example/priority-routing'],
      [314, 70, 'io.modelcontextprotocol/tasks']
    ];
    chips.forEach(function (ch, i) {
      var kids = [rct(ch[0], ch[1], 220, 20, RULE, SURF, { rx: 3 }), txt(ch[0] + 6, ch[1] + 14, ch[2])];
      svg.appendChild(pop(kids, ch[0] + 110, ch[1] + 10, D, 0.03 + i * 0.045));
    });
    svg.appendChild(spot(24, 68, 224, 24, D, 0.24, 0.34));
    svg.appendChild(spot(312, 42, 224, 24, D, 0.27, 0.37));
    svg.appendChild(send([[136, 104], [270, 132]], D, 0.4, 0.5));
    svg.appendChild(send([[424, 104], [290, 132]], D, 0.44, 0.54));
    svg.appendChild(pop([rct(150, 132, 260, 28, BP, SURF, { 'stroke-width': 1.4 }), txt(160, 150, 'activa: com.example/priority-routing')], 280, 146, D, 0.56));
    svg.appendChild(send([[26, 54], [10, 54], [10, 118]], D, 0.65, 0.69, MUTE, DASH, null));
    svg.appendChild(send([[424, 90], [464, 118]], D, 0.68, 0.72, MUTE, DASH, null));
    var legend = [
      [BP, 'none', null, 176, 'ambos lados declaran una extensión opcional: se activa, la respuesta se mejora'],
      [SURF, MUTE, DASH, 198, 'solo un lado la declara: la llamada cae al comportamiento core'],
      [INK, 'none', null, 220, 'requerida pero no mutuamente activa: la llamada se rechaza, -32021']
    ];
    legend.forEach(function (le, i) {
      var sw = rct(16, le[3], 12, 12, le[1], le[0], le[2]);
      svg.appendChild(show(grp([sw, txt(36, le[3] + 10, le[4], SOFT)]), D, 0.73 + i * 0.03));
    });
    card(host, D, svg, 'El Framework de Extensiones', 'negociación por solicitud, luego activar, caer al fallback, o rechazar',
      'Dos cajas muestran lo que el cliente declara en su clientCapabilities.extensions por solicitud y lo que el servidor declara en sus capabilities.extensions de server/discover. Una línea sólida converge el identificador presente en ambos hacia una caja activa; líneas punteadas muestran identificadores que solo un lado declaró. Abajo, tres resultados: ambos lados declarando una extensión opcional da una respuesta mejorada, solo un lado declarándola da un fallback core, y una extensión requerida que no está mutuamente activa se rechaza con -32021.',
      'El cliente declara extensiones en _meta[\'io.modelcontextprotocol/clientCapabilities\'].extensions en cada solicitud; el servidor declara las suyas en server/discover capabilities.extensions. Solo un identificador que ambos lados nombran se vuelve activo. Una extensión opcional sin par se cae al comportamiento core; una extensión obligatoria sin par recibe MissingRequiredClientCapability, -32021, nombrando lo que se necesitó.');
  }

  function appSandboxFigure(host) {
    var D = 9;
    var svg = stage(560, 260);
    svg.appendChild(txt(10, 16, 'negocia la extensión ui por solicitud, luego revisa antes de renderizar', MUTE));
    svg.appendChild(box(8, 92, 84, 56, 'servidor', 'herramienta + ui'));
    svg.appendChild(box(126, 92, 104, 56, 'revisión', 'mime + csp'));
    svg.appendChild(box(426, 92, 110, 56, 'consent', 'llamada a herramienta'));
    svg.appendChild(send([[92, 120], [126, 120]], D, 0.03, 0.11));
    svg.appendChild(show(txt(40, 84, 'resources/read', MUTE), D, 0.03));
    svg.appendChild(spot(124, 90, 108, 60, D, 0.11, 0.18));
    svg.appendChild(send([[230, 120], [270, 120]], D, 0.2, 0.28));
    svg.appendChild(show(txt(200, 84, 'la revisión pasa', MUTE), D, 0.2));
    svg.appendChild(pop([box(270, 92, 120, 56, 'vista de app', 'en sandbox')], 330, 120, D, 0.28));
    svg.appendChild(send([[390, 120], [426, 120]], D, 0.37, 0.45));
    svg.appendChild(show(txt(355, 84, 'la app solicita llamada', MUTE), D, 0.37));
    svg.appendChild(spot(424, 90, 114, 60, D, 0.45, 0.52));
    svg.appendChild(send([[481, 148], [481, 240], [50, 240], [50, 148]], D, 0.55, 0.66));
    svg.appendChild(show(txt(250, 232, 'tools/call, nuevo id', MUTE), D, 0.55));
    svg.appendChild(send([[178, 148], [178, 190]], D, 0.69, 0.76, MUTE));
    svg.appendChild(show(txt(186, 172, 'rechazo', MUTE), D, 0.69));
    svg.appendChild(pop([rct(128, 190, 100, 38, BP, SURF, DASH), txt(136, 206, 'fallback'), txt(136, 220, 'sin ext ui', MUTE)], 178, 209, D, 0.76));
    card(host, D, svg, 'Renderizando una Interfaz Interactiva', 'negocia, revisa, luego renderiza o cae al fallback',
      'El resource ui de una herramienta fluye del servidor por una revisión del host de su tipo mime y sus origins CSP, ya sea renderizando dentro de un iframe sandboxed que solicita más llamadas a herramienta por una compuerta de consent de vuelta al servidor, o cayendo a texto plano cuando la extensión no está declarada o la revisión falla.',
      'El resource ui:// de una herramienta solo se vuelve una app sandboxed después de que el host verifica su tipo mime y sus origins CSP contra su propia allowlist; fallar cualquiera de las dos verificaciones, o nunca declarar la extensión en absoluto, rutea al mismo fallback de texto que toda herramienta ya regresa. Una llamada a herramienta iniciada por la app aún cruza la compuerta de consent del host antes de llegar al servidor como una tools/call ordinaria.');
  }

  function registryGatewayFigure(host) {
    var D = 8;
    var svg = stage(560, 320);
    function stat(b) { svg.appendChild(box(b[0], b[1], b[2], b[3], b[4], b[5], BP, SURF)); }
    [[30, 20, 120, 44, 'Publisher', 'prueba al dueño'], [200, 20, 150, 44, 'Registry', 'server.json'], [420, 20, 120, 44, 'Aggregator', 'hace poll cada hora'],
      [30, 104, 110, 44, 'Cliente', 'el que llama'], [190, 104, 170, 44, 'Gateway', '¿header = body?'], [410, 104, 120, 44, 'Backend', 'Tier 1 SDK']].forEach(stat);
    svg.appendChild(txt(30, 78, 'listados públicos solamente; el registry es una vista previa', SOFT));
    svg.appendChild(txt(30, 246, 'tiers de conformidad de SDK, verificados continuamente', SOFT));
    svg.appendChild(send([[150, 42], [200, 42]], D, 0.03, 0.09, MUTE));
    svg.appendChild(show(txt(148, 14, 'verificado', SOFT), D, 0.03));
    svg.appendChild(send([[350, 42], [420, 42]], D, 0.11, 0.17, MUTE));
    svg.appendChild(show(txt(358, 14, 'poll-eado', SOFT), D, 0.11));
    svg.appendChild(send([[140, 126], [190, 126]], D, 0.22, 0.28, MUTE));
    svg.appendChild(spot(188, 102, 174, 48, D, 0.28, 0.34));
    svg.appendChild(send([[360, 126], [410, 126]], D, 0.36, 0.42));
    svg.appendChild(show(txt(370, 118, 'match', SOFT), D, 0.36));
    svg.appendChild(send([[140, 126], [190, 126]], D, 0.47, 0.53, MUTE));
    svg.appendChild(send([[275, 148], [275, 180]], D, 0.55, 0.61, ERR));
    svg.appendChild(show(txt(283, 172, 'mismatch', SOFT), D, 0.55));
    svg.appendChild(pop([rct(190, 180, 170, 40, MUTE, SURF, DASH), txt(200, 198, '-32020', INK, BOLD), txt(200, 214, 'header != body', MUTE)], 275, 200, D, 0.61));
    [[30, 'Tier 1', '100% conformidad'], [210, 'Tier 2', '80% conformidad'], [390, 'Tier 3', 'experimental']].forEach(function (t, i) {
      svg.appendChild(pop([rct(t[0], 256, 160, 46), txt(t[0] + 10, 274, t[1], BP, BOLD), txt(t[0] + 10, 290, t[2], MUTE)], t[0] + 80, 279, D, 0.68 + i * 0.05));
    });
    card(host, D, svg, 'Encontrar, Ruteo a, y Confianza en un Servidor', 'admisión del registry, revisiones de header del gateway, y tiers de SDK como tres compuertas separadas',
      'Un publisher prueba la propiedad del namespace antes de que el registry admita una entrada server.json, la cual un aggregator hace poll en su propio horario. Separadamente, una solicitud de cliente a un gateway se rutea solo después de que sus headers Mcp-Method y Mcp-Name se verifican contra el body de la solicitud: un match llega a un backend Tier 1, un mismatch se rechaza como error -32020 antes de que se toque cualquier backend. Abajo, tres insignias de tiers de conformidad de SDK muestran la tasa de pase que cada tier requiere, verificada continuamente en lugar de una vez.',
      'Un namespace verificado mete un server.json al registry, donde solo un aggregator lo lee en su propio horario. Eso no está relacionado con si alguna solicitud llega después a un backend: un gateway verifica Mcp-Method y Mcp-Name contra el body de la solicitud primero, rutea un match al backend, y rechaza un mismatch como -32020 antes de que vaya más lejos. Una insignia de tier de SDK es un tercer hecho independiente, re-medido continuamente en lugar de otorgado una vez.');
  }

  function capstoneFlowFigure(host) {
    var D = 8;
    var svg = stage(560, 176);
    var stages = [[4, 84, 'discover'], [96, 108, 'revisión de schema'], [212, 116, 'consent MRTR'], [336, 92, 'poll de tarea'], [436, 120, 'resultado auditado']];
    svg.appendChild(txt(4, 84, 'traceparent: un trace id de punta a punta', MUTE));
    svg.appendChild(pth('M4 90L556 90', MUTE, DASH));
    svg.appendChild(packet(route([[4, 50], [556, 50]]), D, 0.03, 0.4));
    var arrivals = [0.058, 0.128, 0.208, 0.283, 0.36];
    stages.forEach(function (s, i) {
      svg.appendChild(rct(s[0], 28, s[1], 44));
      svg.appendChild(txt(s[0] + 8, 54, s[2]));
      if (i) svg.appendChild(arrow([[stages[i - 1][0] + stages[i - 1][1], 50], [s[0], 50]]));
      var cx = s[0] + s[1] / 2;
      svg.appendChild(spot(s[0] - 2, 26, s[1] + 4, 48, D, arrivals[i], arrivals[i] + 0.06));
      svg.appendChild(pop([svgEl('circle', { cx: cx, cy: 90, r: 3, fill: BP })], cx, 90, D, arrivals[i]));
    });
    svg.appendChild(txt(4, 153, 'log de auditoría:', MUTE));
    var entries = [76, 118, 160, 202];
    entries.forEach(function (e, i) {
      if (i) svg.appendChild(show(arrow([[entries[i - 1] + 30, 149], [e, 149]]), D, 0.44 + i * 0.07));
      svg.appendChild(pop([rct(e, 134, 30, 30, BP, SURF, { rx: 3 }), txt(e + 8, 153, 'e' + (i + 1))], e + 15, 149, D, 0.44 + i * 0.07, 0.44 + i * 0.07 + 0.06));
    });
    svg.appendChild(show(txt(240, 153, 'verify: ok', MUTE), D, 0.72));
    svg.appendChild(pop([rct(330, 134, 226, 30, MUTE, 'none', DASH), txt(338, 153, 'OAuth: audience verificada')], 443, 149, D, 0.78));
    card(host, D, svg, 'Intercambio Capstone', 'descubrimiento hasta consent, una tarea, y un resultado auditado',
      'Un intercambio capstone: el discover del servidor alimenta una revisión de schema, una ida y vuelta de consent MRTR, una tarea que se hace poll hasta completarse, y un resultado auditado. Una línea punteada debajo del pipeline muestra un trace id propagado a través de cada etapa. Debajo de eso, un log de auditoría con cadena hash de cuatro entradas verifica, y una revisión separada de audience OAuth gatea una llamada HTTP.',
      'Un intercambio de respuesta a incidentes toca todos los dominios a la vez: descubrimiento con cache hints, una revisión de schema que regresa isError antes de pedir consent, una ida y vuelta MRTR protegida por un requestState firmado con HMAC, una tarea hecha poll hasta completarse, y un resultado. El mismo trace id hilvana cada salto, una verificación de audience OAuth gatea la única llamada HTTP, y un log de auditoría con cadena hash registra el resultado de cada paso y aún verifica al final.');
  }

  LF.register({
    'mcpa-00-blueprint-weights': blueprintWeightsFigure,
    'mcpa-01-spec-map': specMapFigure,
    'mcpa-02-n-by-m': nByMFigure,
    'mcpa-03-envelope': envelopeFigure,
    'mcpa-04-stateless-requests': statelessRequestsFigure,
    'mcpa-05-era-matrix': eraMatrixFigure,
    'mcpa-06-topology': topologyFigure,
    'mcpa-07-discover': discoverCapabilityFigure,
    'mcpa-08-schema-contract': schemaContractFigure,
    'mcpa-09-manifest-anatomy': manifestAnatomyFigure,
    'mcpa-10-interaction-flow': modelInteractionFlowFigure,
    'mcpa-11-tool-call': toolCallFigure,
    'mcpa-12-resource-read': resourceReadFigure,
    'mcpa-13-prompt-template': promptTemplateFigure,
    'mcpa-14-mrtr': mrtrFigure,
    'mcpa-15-deprecation-timeline': deprecationTimelineFigure,
    'mcpa-16-subscription-stream': subscriptionStreamFigure,
    'mcpa-17-lifecycle': toolLifecycleFigure,
    'mcpa-18-error-taxonomy': errorTaxonomyFigure,
    'mcpa-19-transports': transportsFigure,
    'mcpa-20-cache-freshness': cacheFreshnessFigure,
    'mcpa-21-task-states': taskStateLifecycleFigure,
    'mcpa-22-trust-zones': trustZonesFigure,
    'mcpa-23-oauth-flow': oauthFlowFigure,
    'mcpa-24-registration-paths': registrationPathsFigure,
    'mcpa-25-consent-gates': consentGatesFigure,
    'mcpa-26-attack-surface': attackSurfaceFigure,
    'mcpa-27-trace-propagation': tracePropagationFigure,
    'mcpa-28-roles-map': rolesMapFigure,
    'mcpa-29-use-case-matrix': useCaseMatrixFigure,
    'mcpa-30-extension-negotiation': extensionNegotiationFigure,
    'mcpa-31-app-sandbox': appSandboxFigure,
    'mcpa-32-registry-flow': registryGatewayFigure,
    'mcpa-33-capstone-flow': capstoneFlowFigure
  });
})();
