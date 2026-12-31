(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  var INK = 'var(--ink,#1a1a1a)', SOFT = 'var(--ink-soft,#555)', MUTE = 'var(--ink-mute,#777)';
  var BP = 'var(--blueprint,#3553ff)', RULE = 'var(--rule-soft,#ddd)', WARN = 'var(--warn,#b8870f)';
  var MONO = 'var(--font-mono,monospace)', BODY = 'var(--font-body,serif)';
  var EASE = '0.23 1 0.32 1', LIN = '0 0 1 1';

  function card(host, label, sub, svg, cap) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [sub])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, [cap])
    ]));
  }
  function txt(x, y, s, attrs) {
    var a = { x: x, y: y, 'font-family': MONO, 'font-size': '12', fill: INK };
    if (attrs) { for (var k in attrs) { a[k] = attrs[k]; } }
    return svgEl('text', a, [document.createTextNode(s)]);
  }
  function anim(attr, vals, dur, extra) {
    var a = { attributeName: attr, values: vals, dur: dur + 's', repeatCount: 'indefinite' };
    if (extra) { for (var k in extra) { a[k] = extra[k]; } }
    return svgEl('animate', a);
  }
  function animT(type, vals, dur, extra) {
    var a = { attributeName: 'transform', type: type, values: vals, dur: dur + 's', repeatCount: 'indefinite' };
    if (extra) { for (var k in extra) { a[k] = extra[k]; } }
    return svgEl('animateTransform', a);
  }
  function tf(x) { return String(Math.round(x * 1000) / 1000); }
  function fadeIn(node, dur, t0, t1) {
    node.appendChild(anim('opacity', '0;0;1;1', dur, { keyTimes: '0;' + tf(t0) + ';' + tf(t1) + ';1' }));
  }
  function fadeRise(node, dur, t0, t1, dy) {
    var kt = '0;' + tf(t0) + ';' + tf(t1) + ';1';
    node.appendChild(anim('opacity', '0;0;1;1', dur, { keyTimes: kt }));
    node.appendChild(animT('translate', '0 ' + dy + ';0 ' + dy + ';0 0;0 0', dur,
      { keyTimes: kt, calcMode: 'spline', keySplines: LIN + ';' + EASE + ';' + LIN }));
  }
  function draw(node, len, dur, t0, t1) {
    node.setAttribute('stroke-dasharray', len);
    node.setAttribute('stroke-dashoffset', len);
    node.appendChild(anim('stroke-dashoffset', len + ';' + len + ';0;0', dur,
      { keyTimes: '0;' + tf(t0) + ';' + tf(t1) + ';1', calcMode: 'spline', keySplines: LIN + ';' + EASE + ';' + LIN }));
  }

  // ── n5-subword-merge: BPE lattice, frequent pairs merge upward ─────────────
  function subwordMerge(host) {
    var D = 6, svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(txt(20, 26, 'cola de fusión: (l,o) (e,r) (lo,w) (low,er)', { fill: SOFT, 'font-size': '11' }));
    var chars = ['l', 'o', 'w', 'e', 'r'], cx = [110, 175, 240, 305, 370];
    chars.forEach(function (c, i) {
      svg.appendChild(svgEl('rect', { x: cx[i] - 17, y: 188, width: 34, height: 26, rx: 3, fill: 'none', stroke: RULE, 'stroke-width': '1.5' }));
      svg.appendChild(txt(cx[i], 206, c, { 'text-anchor': 'middle', 'font-size': '13' }));
    });
    var merges = [
      { a: [110, 188], b: [175, 188], x: 142, y: 156, w: 40, s: 'lo', t: 0.06 },
      { a: [305, 188], b: [370, 188], x: 337, y: 156, w: 40, s: 'er', t: 0.22 },
      { a: [142, 144], b: [240, 188], x: 191, y: 110, w: 48, s: 'low', t: 0.38 },
      { a: [191, 98], b: [337, 144], x: 264, y: 62, w: 60, s: 'lower', t: 0.54 }
    ];
    merges.forEach(function (m) {
      [m.a, m.b].forEach(function (p) {
        var ln = svgEl('line', { x1: p[0], y1: p[1], x2: m.x, y2: m.y + 12, stroke: BP, 'stroke-width': '1.5' });
        draw(ln, 110, D, m.t, m.t + 0.08);
        svg.appendChild(ln);
      });
      var g = svgEl('g', {}, [
        svgEl('rect', { x: m.x - m.w / 2, y: m.y - 12, width: m.w, height: 24, rx: 3, fill: BP }),
        txt(m.x, m.y + 4, m.s, { 'text-anchor': 'middle', fill: 'var(--bg,#fafaf5)', 'font-size': '12' })
      ]);
      fadeRise(g, D, m.t + 0.07, m.t + 0.15, 8);
      svg.appendChild(g);
    });
    card(host, 'TOKENIZACIÓN SUBWORD', 'los pares se funden en tokens', svg,
      'El byte-pair encoding parte de caracteres y repite fusionando el par adyacente más frecuente: (l,o) y (e,r) primero, luego (lo,w), luego (low,er). Las palabras frecuentes terminan como tokens únicos mientras las raras se dividen en piezas familiares, así que ninguna entrada queda fuera de vocabulario.');
  }

  // ── n5-crosslingual-bridge: a task head travels the shared-space bridge ────
  function crosslingualBridge(host) {
    var D = 5, svg = svgEl('svg', { viewBox: '0 0 520 220' });
    svg.appendChild(txt(260, 20, 'cabeza de tarea afinada', { 'text-anchor': 'middle', fill: SOFT, 'font-size': '10' }));
    [[24, 'Inglés · etiquetado', 40, 146, true], [346, 'Urdu · sin etiquetar', 362, 468, false]].forEach(function (side, s) {
      svg.appendChild(svgEl('rect', { x: side[0], y: 56, width: 150, height: 120, rx: 4, fill: 'none', stroke: RULE, 'stroke-width': '1.5' }));
      svg.appendChild(txt(side[0] + 75, 48, side[1], { 'text-anchor': 'middle', fill: SOFT, 'font-size': '10' }));
      [0, 1, 2].forEach(function (i) {
        svg.appendChild(svgEl('rect', { x: side[2], y: 80 + i * 30, width: 86, height: 8, rx: 2, fill: RULE }));
        var ck = txt(side[3], 91 + i * 30, '✓', { fill: BP, 'font-size': '12' });
        if (!side[4]) { fadeIn(ck, D, 0.6 + i * 0.05, 0.66 + i * 0.05); }
        svg.appendChild(ck);
      });
    });
    svg.appendChild(svgEl('circle', { cx: 260, cy: 120, r: 42, fill: 'none', stroke: BP, 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
    svg.appendChild(txt(260, 178, 'espacio compartido', { 'text-anchor': 'middle', fill: SOFT, 'font-size': '10' }));
    var bridge = svgEl('path', { d: 'M 174 78 C 214 26 306 26 346 78', fill: 'none', stroke: BP, 'stroke-width': '1.5' });
    draw(bridge, 200, D, 0.04, 0.14);
    svg.appendChild(bridge);
    var pulse = svgEl('circle', { cx: 0, cy: 0, r: 5, fill: WARN });
    pulse.appendChild(svgEl('animateMotion', { path: 'M 174 78 C 214 26 306 26 346 78', dur: D + 's', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;0.18;0.55;1' }));
    pulse.appendChild(anim('opacity', '0;0;1;1;0;0', D, { keyTimes: '0;0.15;0.2;0.55;0.6;1' }));
    svg.appendChild(pulse);
    svg.appendChild(txt(99, 198, 'fine-tune aquí', { 'text-anchor': 'middle', fill: MUTE, 'font-size': '10' }));
    svg.appendChild(txt(421, 198, 'zero-shot aquí', { 'text-anchor': 'middle', fill: MUTE, 'font-size': '10' }));
    card(host, 'TRANSFERENCIA CROSS-LINGUAL', 'un espacio, muchos idiomas', svg,
      'Un solo encoder preentrenado a través de cien idiomas coloca oraciones con el mismo significado cerca una de otra en un espacio compartido. Fine-tunea una cabeza de tarea con etiquetas inglesas y llévala a través del puente: puntúa texto urdu con cero etiquetas urdu, y unos pocos cientos de ejemplos del idioma objetivo cierran la mayor parte de la brecha restante.');
  }

  // ── n5-chunk-cuts: three cut rules slice the same document bar ─────────────
  function chunkCuts(host) {
    var D = 5.5, svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(txt(20, 24, 'mismo documento, tres maneras de cortar', { fill: SOFT, 'font-size': '11' }));
    var rows = [
      { y: 56, lab: 'fijo 512', note: 'ventanas iguales, los cortes caen a mitad de oración', cuts: [206, 303, 400], t: 0.06 },
      { y: 124, lab: 'recursivo', note: 'prueba \\n\\n primero, luego . , luego espacio', cuts: [220, 350], t: 0.4 },
      { y: 192, lab: 'semántico', note: 'corta donde cae la similitud entre oraciones', cuts: [280, 430], t: 0.72 }
    ];
    rows.forEach(function (r) {
      svg.appendChild(txt(20, r.y + 13, r.lab, { fill: SOFT, 'font-size': '11' }));
      svg.appendChild(svgEl('rect', { x: 110, y: r.y, width: 386, height: 18, fill: 'none', stroke: RULE, 'stroke-width': '1.5' }));
      [170, 220, 280, 350, 430].forEach(function (x) {
        svg.appendChild(svgEl('line', { x1: x, y1: r.y + 4, x2: x, y2: r.y + 14, stroke: RULE, 'stroke-width': '1', 'stroke-dasharray': '2 2' }));
      });
      r.cuts.forEach(function (x, i) {
        var c = svgEl('line', { x1: x, y1: r.y - 4, x2: x, y2: r.y + 22, stroke: BP, 'stroke-width': '2' });
        draw(c, 26, D, r.t + i * 0.06, r.t + i * 0.06 + 0.05);
        svg.appendChild(c);
      });
      svg.appendChild(txt(110, r.y + 33, r.note, { fill: MUTE, 'font-size': '9' }));
    });
    var dot = svgEl('circle', { cx: 303, cy: 48, r: 3, fill: WARN });
    fadeIn(dot, D, 0.26, 0.3);
    svg.appendChild(dot);
    card(host, 'CHUNKING PARA RAG', 'mismo texto, tres reglas de corte', svg,
      'El documento es idéntico en cada fila; solo difieren los puntos de corte. Las ventanas fijas son baratas pero parten a mitad de oración (el corte marcado), el splitting recursivo retrocede de saltos de párrafo a oraciones a espacios, y el splitting semántico corta donde cae la similitud entre oraciones adyacentes. Los chunks recursivos de 512 tokens siguen siendo el default del benchmark.');
  }

  // ── n5-judge-gauge: (query, context, answer) in, needle sweeps to a score ──
  function judgeGauge(host) {
    var D = 5, svg = svgEl('svg', { viewBox: '0 0 520 200' });
    ['consulta', 'contexto', 'respuesta'].forEach(function (s, i) {
      var y = 58 + i * 36, t0 = 0.05 + i * 0.07;
      var g = svgEl('g', {}, [
        svgEl('rect', { x: 24, y: y, width: 92, height: 26, rx: 3, fill: 'none', stroke: RULE, 'stroke-width': '1.5' }),
        txt(70, y + 17, s, { 'text-anchor': 'middle', 'font-size': '11', fill: SOFT })
      ]);
      g.appendChild(animT('translate', '0 0;0 0;46 0;46 0', D,
        { keyTimes: '0;' + tf(t0) + ';' + tf(t0 + 0.12) + ';1', calcMode: 'spline', keySplines: LIN + ';' + EASE + ';' + LIN }));
      svg.appendChild(g);
    });
    svg.appendChild(svgEl('rect', { x: 180, y: 52, width: 120, height: 112, rx: 4, fill: 'none', stroke: BP, 'stroke-width': '1.8' }));
    svg.appendChild(txt(240, 100, 'LLM judge', { 'text-anchor': 'middle' }));
    svg.appendChild(txt(240, 120, 'rúbrica: fidelidad', { 'text-anchor': 'middle', fill: SOFT, 'font-size': '9' }));
    [0, 1, 2].forEach(function (i) {
      var b = 0.34 + i * 0.05;
      var dot = svgEl('circle', { cx: 222 + i * 16, cy: 142, r: 3, fill: BP });
      dot.appendChild(anim('opacity', '0;0;1;1;0;0', D, { keyTimes: '0;' + tf(b) + ';' + tf(b + 0.03) + ';' + tf(b + 0.12) + ';' + tf(b + 0.16) + ';1' }));
      svg.appendChild(dot);
    });
    var ar = svgEl('line', { x1: 300, y1: 108, x2: 336, y2: 108, stroke: BP, 'stroke-width': '1.5' });
    draw(ar, 40, D, 0.52, 0.58);
    svg.appendChild(ar);
    var head = svgEl('path', { d: 'M 342 108 l -7 -4 l 0 8 z', fill: BP });
    fadeIn(head, D, 0.56, 0.6);
    svg.appendChild(head);
    svg.appendChild(svgEl('path', { d: 'M 370 150 A 46 46 0 0 1 462 150', fill: 'none', stroke: RULE, 'stroke-width': '8' }));
    var fill = svgEl('path', { d: 'M 370 150 A 46 46 0 0 1 462 150', fill: 'none', stroke: BP, 'stroke-width': '8' });
    fill.setAttribute('stroke-dasharray', '145');
    fill.appendChild(anim('stroke-dashoffset', '145;145;20;20', D, { keyTimes: '0;0.6;0.85;1', calcMode: 'spline', keySplines: LIN + ';' + EASE + ';' + LIN }));
    svg.appendChild(fill);
    var needle = svgEl('line', { x1: 416, y1: 150, x2: 378, y2: 150, stroke: INK, 'stroke-width': '2' });
    needle.appendChild(animT('rotate', '0 416 150;0 416 150;155 416 150;155 416 150', D, { keyTimes: '0;0.6;0.85;1', calcMode: 'spline', keySplines: LIN + ';' + EASE + ';' + LIN }));
    svg.appendChild(needle);
    svg.appendChild(svgEl('circle', { cx: 416, cy: 150, r: 4, fill: INK }));
    var score = txt(416, 132, '0,86', { 'text-anchor': 'middle', fill: BP, 'font-size': '15' });
    fadeIn(score, D, 0.84, 0.9);
    svg.appendChild(score);
    svg.appendChild(txt(370, 172, '0', { 'text-anchor': 'middle', fill: MUTE, 'font-size': '9' }));
    svg.appendChild(txt(462, 172, '1', { 'text-anchor': 'middle', fill: MUTE, 'font-size': '9' }));
    card(host, 'LLM COMO JUEZ', 'rúbrica entra, score sale', svg,
      'Un modelo juez lee la consulta, el contexto recuperado, y la respuesta, aplica una rúbrica, y regresa un score entre 0 y 1. RAGAS, DeepEval, y G-Eval están construidos sobre este loop; el trabajo de confianza es congelar la versión del juez y auditar su sesgo hacia respuestas largas.');
  }

  // ── n5-slot-tracker: chat turns edit a slot-value dict, corrections included ─
  function slotTracker(host) {
    var D = 6, svg = svgEl('svg', { viewBox: '0 0 520 260' });
    var turns = [
      { y: 64, s: '"lugar barato en el norte"', t: 0.04 },
      { y: 124, s: '"en realidad, hazlo moderado"', t: 0.36 },
      { y: 184, s: '"y agrega italiano"', t: 0.66 }
    ];
    turns.forEach(function (u, i) {
      svg.appendChild(txt(24, u.y - 8, 'turno ' + (i + 1), { fill: MUTE, 'font-size': '9' }));
      var g = svgEl('g', {}, [
        svgEl('rect', { x: 24, y: u.y, width: 206, height: 28, rx: 4, fill: 'none', stroke: RULE, 'stroke-width': '1.5' }),
        txt(34, u.y + 18, u.s, { 'font-family': BODY, 'font-size': '12' })
      ]);
      fadeRise(g, D, u.t, u.t + 0.06, 6);
      svg.appendChild(g);
    });
    svg.appendChild(txt(330, 46, 'estado del diálogo', { fill: SOFT, 'font-size': '10' }));
    svg.appendChild(svgEl('line', { x1: 330, y1: 54, x2: 496, y2: 54, stroke: RULE, 'stroke-width': '1' }));
    [['precio', 86], ['zona', 126], ['cocina', 166]].forEach(function (r) {
      svg.appendChild(txt(330, r[1], r[0], { fill: SOFT, 'font-size': '11' }));
      svg.appendChild(svgEl('rect', { x: 392, y: r[1] - 16, width: 104, height: 24, rx: 3, fill: 'none', stroke: RULE, 'stroke-width': '1.5' }));
    });
    var cheap = txt(444, 86, 'barato', { 'text-anchor': 'middle', fill: BP, 'font-size': '12' });
    cheap.appendChild(anim('opacity', '0;0;1;1;0;0', D, { keyTimes: '0;0.12;0.18;0.44;0.48;1' }));
    svg.appendChild(cheap);
    var mod = txt(444, 86, 'moderado', { 'text-anchor': 'middle', fill: BP, 'font-size': '12' });
    fadeRise(mod, D, 0.48, 0.55, 5);
    svg.appendChild(mod);
    var north = txt(444, 126, 'norte', { 'text-anchor': 'middle', fill: BP, 'font-size': '12' });
    fadeIn(north, D, 0.14, 0.2);
    svg.appendChild(north);
    var ital = txt(444, 166, 'italiana', { 'text-anchor': 'middle', fill: BP, 'font-size': '12' });
    fadeRise(ital, D, 0.7, 0.77, 5);
    svg.appendChild(ital);
    var arc = svgEl('path', { d: 'M 230 138 C 300 130 340 110 388 88', fill: 'none', stroke: WARN, 'stroke-width': '1.5' });
    draw(arc, 190, D, 0.44, 0.52);
    arc.appendChild(anim('opacity', '0;0;1;1;0;0', D, { keyTimes: '0;0.42;0.46;0.62;0.7;1' }));
    svg.appendChild(arc);
    svg.appendChild(txt(24, 240, 'JGA: un turno cuenta solo si cada slot es correcto', { fill: MUTE, 'font-size': '10' }));
    card(host, 'SEGUIMIENTO DE ESTADO DEL DIÁLOGO', 'el estado es un dict', svg,
      'Tres turnos, tres ediciones a un diccionario slot-valor: precio y zona se llenan primero, luego una corrección sobrescribe barato con moderado, luego cocina llega. Joint goal accuracy puntúa un turno solo cuando cada slot coincide, lo que hace que las correcciones a mitad del diálogo sean la parte más difícil del tracking.');
  }

  // ── n5-patch-stream: an image grid unrolls into a token sequence ───────────
  function patchStream(host) {
    var D = 5, svg = svgEl('svg', { viewBox: '0 0 520 260' });
    host.setAttribute('data-static-time', '4');
    svg.appendChild(txt(110, 32, 'imagen, 3 x 3 parches', { 'text-anchor': 'middle', fill: SOFT, 'font-size': '10' }));
    svg.appendChild(svgEl('rect', { x: 56, y: 44, width: 110, height: 110, fill: 'none', stroke: RULE, 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
    var ops = ['0.15', '0.45', '0.25', '0.6', '0.35', '0.2', '0.5', '0.3', '0.55'];
    ops.forEach(function (op, k) {
      var c = k % 3, r = (k - c) / 3;
      var sx = 60 + c * 36, sy = 48 + r * 36;
      var dx = (110 + k * 36) - sx, dy = 204 - sy;
      var p = svgEl('rect', { x: sx, y: sy, width: 30, height: 30, rx: 2, fill: BP, 'fill-opacity': op, stroke: BP, 'stroke-width': '0.75' });
      var t0 = 0.06 + k * 0.05;
      p.appendChild(animT('translate', '0 0;0 0;' + dx + ' ' + dy + ';' + dx + ' ' + dy, D,
        { keyTimes: '0;' + tf(t0) + ';' + tf(t0 + 0.12) + ';1', calcMode: 'spline', keySplines: LIN + ';' + EASE + ';' + LIN }));
      svg.appendChild(p);
      svg.appendChild(txt(125 + k * 36, 248, String(k + 1), { 'text-anchor': 'middle', fill: MUTE, 'font-size': '8' }));
    });
    var cls = svgEl('g', { transform: 'translate(83 219)' });
    var inner = svgEl('g', {}, [
      svgEl('rect', { x: -15, y: -15, width: 30, height: 30, rx: 2, fill: BP, 'fill-opacity': '0.08' }),
      svgEl('rect', { x: -15, y: -15, width: 30, height: 30, rx: 2, fill: 'none', stroke: BP, 'stroke-width': '1.5' }),
      txt(0, 3, '[CLS]', { 'text-anchor': 'middle', fill: BP, 'font-size': '8' })
    ]);
    inner.appendChild(anim('opacity', '0;0;1;1', D, { keyTimes: '0;0.56;0.64;1' }));
    inner.appendChild(animT('scale', '0.95;0.95;1;1', D, { keyTimes: '0;0.56;0.66;1', calcMode: 'spline', keySplines: LIN + ';' + EASE + ';' + LIN }));
    cls.appendChild(inner);
    svg.appendChild(cls);
    svg.appendChild(txt(83, 248, '0', { 'text-anchor': 'middle', fill: MUTE, 'font-size': '8' }));
    svg.appendChild(txt(200, 90, 'aplana + proyecta linealmente,', { fill: SOFT, 'font-size': '10' }));
    svg.appendChild(txt(200, 104, 'agrega embeddings de posición', { fill: SOFT, 'font-size': '10' }));
    card(host, 'PATCHIFY DE ViT', 'una imagen se vuelve una secuencia', svg,
      'Un vision transformer nunca convoluciona: la imagen se corta en parches fijos, cada parche se aplana y se proyecta linealmente, y los parches se encolan como tokens detrás de un token [CLS] aprendido. Los embeddings de posición son el único recuerdo de la cuadrícula original; de ahí en adelante es el encoder transformer estándar.');
  }

  // ── n5-mel-decode: waveform to mel columns to typed transcript ─────────────
  function melDecode(host) {
    var D = 5, svg = svgEl('svg', { viewBox: '0 0 520 240' });
    host.setAttribute('data-static-time', '4.7');
    var pts = [], x;
    for (x = 24; x <= 240; x += 6) {
      var a = 4 + 10 * Math.abs(Math.sin(x * 0.05));
      pts.push(x + ',' + (36 + Math.sin(x * 0.35) * a).toFixed(1));
    }
    svg.appendChild(svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: SOFT, 'stroke-width': '1' }));
    svg.appendChild(txt(250, 40, 'audio · 16 kHz', { fill: MUTE, 'font-size': '9' }));
    var hs = [34, 52, 40, 64, 48, 70, 44, 58, 38];
    hs.forEach(function (h, c) {
      var r = svgEl('rect', { x: 24 + c * 22, y: 140 - h, width: 16, height: h, rx: 1, fill: BP, 'fill-opacity': '0.8' });
      fadeRise(r, D, 0.05 + c * 0.045, 0.13 + c * 0.045, 4);
      svg.appendChild(r);
    });
    svg.appendChild(txt(24, 156, 'espectrograma log-mel · 80 bins', { fill: MUTE, 'font-size': '9' }));
    svg.appendChild(svgEl('line', { x1: 208, y1: 118, x2: 246, y2: 92, stroke: RULE, 'stroke-width': '1.5' }));
    svg.appendChild(svgEl('rect', { x: 250, y: 76, width: 100, height: 26, rx: 3, fill: 'none', stroke: BP, 'stroke-width': '1.5' }));
    svg.appendChild(txt(300, 93, 'encoder', { 'text-anchor': 'middle', 'font-size': '11' }));
    svg.appendChild(svgEl('rect', { x: 250, y: 112, width: 100, height: 26, rx: 3, fill: 'none', stroke: BP, 'stroke-width': '1.5' }));
    svg.appendChild(txt(300, 129, 'decoder', { 'text-anchor': 'middle', 'font-size': '11' }));
    svg.appendChild(svgEl('path', { d: 'M 300 138 C 300 170 120 170 90 200', fill: 'none', stroke: RULE, 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
    svg.appendChild(txt(362, 156, 'salida del decoder,', { fill: MUTE, 'font-size': '9' }));
    svg.appendChild(txt(362, 168, 'un token a la vez', { fill: MUTE, 'font-size': '9' }));
    var toks = [['<|en|>', 24, WARN], ['<|transcribe|>', 78, WARN], ['The', 186, INK], ['sky', 218, INK], ['is', 248, INK], ['clear.', 268, INK]];
    toks.forEach(function (t, i) {
      var e = txt(t[1], 212, t[0], { fill: t[2], 'font-size': '11' });
      fadeIn(e, D, 0.5 + i * 0.07, 0.56 + i * 0.07);
      svg.appendChild(e);
    });
    card(host, 'PIPELINE DE WHISPER', 'espectrograma entra, texto sale', svg,
      'Whisper escucha con sus ojos: la waveform se convierte en un espectrograma log-mel, el encoder lee frames del espectrograma como un ViT lee parches, y el decoder escribe el transcript un token a la vez, guiado por tokens especiales que seleccionan el idioma y la tarea.');
  }

  // ── n5-block-stack: the capstone assembles itself bottom-up ────────────────
  function blockStack(host) {
    var D = 5, svg = svgEl('svg', { viewBox: '0 0 520 260' });
    host.setAttribute('data-static-time', '4.6');
    svg.appendChild(txt(200, 252, 'caracteres entran (B, N)', { 'text-anchor': 'middle', fill: MUTE, 'font-size': '9' }));
    var embed = svgEl('g', {}, [
      svgEl('rect', { x: 100, y: 206, width: 200, height: 28, rx: 3, fill: 'none', stroke: RULE, 'stroke-width': '1.5' }),
      txt(200, 224, 'embed de token + posición', { 'text-anchor': 'middle', 'font-size': '11' })
    ]);
    fadeRise(embed, D, 0.05, 0.13, 10);
    svg.appendChild(embed);
    [[168, 0.18, false], [138, 0.26, true], [108, 0.34, false]].forEach(function (b) {
      var kids = [svgEl('rect', { x: 100, y: b[0], width: 200, height: 26, rx: 3, fill: BP, 'fill-opacity': '0.06' }), svgEl('rect', { x: 100, y: b[0], width: 200, height: 26, rx: 3, fill: 'none', stroke: BP, 'stroke-width': '1.5' })];
      if (b[2]) { kids.push(txt(200, b[0] + 17, 'attn causal + SwiGLU', { 'text-anchor': 'middle', 'font-size': '11', fill: BP })); }
      var g = svgEl('g', {}, kids);
      fadeRise(g, D, b[1], b[1] + 0.08, 10);
      svg.appendChild(g);
    });
    var xl = txt(90, 155, '× L', { 'text-anchor': 'end', fill: BP, 'font-size': '11' });
    fadeIn(xl, D, 0.42, 0.48);
    svg.appendChild(xl);
    var headG = svgEl('g', {}, [
      svgEl('rect', { x: 100, y: 70, width: 200, height: 26, rx: 3, fill: 'none', stroke: RULE, 'stroke-width': '1.5' }),
      txt(200, 87, 'RMSNorm + cabeza LM', { 'text-anchor': 'middle', 'font-size': '11' })
    ]);
    fadeRise(headG, D, 0.44, 0.52, 10);
    svg.appendChild(headG);
    svg.appendChild(txt(316, 224, 'lección 04', { fill: MUTE, 'font-size': '8' }));
    svg.appendChild(txt(316, 155, 'lecciones 03 + 05 + 07', { fill: MUTE, 'font-size': '8' }));
    svg.appendChild(txt(316, 87, 'lección 05', { fill: MUTE, 'font-size': '8' }));
    var up = svgEl('line', { x1: 200, y1: 70, x2: 200, y2: 54, stroke: BP, 'stroke-width': '1.5' });
    draw(up, 18, D, 0.54, 0.6);
    svg.appendChild(up);
    [['ROMEO:', 160, BP], ['O,', 230, INK], ['speak!', 258, INK]].forEach(function (t, i) {
      var e = txt(t[1], 44, t[0], { fill: t[2], 'font-size': '13' });
      fadeIn(e, D, 0.62 + i * 0.07, 0.68 + i * 0.07);
      svg.appendChild(e);
    });
    card(host, 'CAPSTONE TRANSFORMER', 'trece lecciones, un modelo', svg,
      'El capstone apila toda la fase en un solo modelo decoder-only: embeddings en la base, bloques L repetidos de atención causal y un feed-forward SwiGLU, luego una norm final y una cabeza LM que muestrea Shakespeare carácter por carácter. Lo bastante pequeño para una laptop, lo bastante correcto para escalar.');
  }

  LF.register({
    'n5-subword-merge': subwordMerge,
    'n5-crosslingual-bridge': crosslingualBridge,
    'n5-chunk-cuts': chunkCuts,
    'n5-judge-gauge': judgeGauge,
    'n5-slot-tracker': slotTracker,
    'n5-patch-stream': patchStream,
    'n5-mel-decode': melDecode,
    'n5-block-stack': blockStack
  });
})();
