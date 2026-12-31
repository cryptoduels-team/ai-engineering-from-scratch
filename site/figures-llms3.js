/* figures-llms3.js: SMIL-animated lesson figures for Phase 07 (transformers
   deep dive) and Phase 10 (LLMs from scratch). Loads after lesson-figures.js
   and registers through window.LF.register. Vanilla ES5, no deps, theme via
   CSS vars. Each figure is a self-driving animated SVG (SMIL only — no JS
   loops, never hangs). Authoring is the same fenced block:
       ```figure
       bert-mlm
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  var BP = 'var(--blueprint,#3553ff)';
  var INK = 'var(--ink,#1a1a1a)';
  var MUTE = 'var(--ink-mute,#999)';
  var SOFT = 'var(--rule-soft,#ddd)';
  var WARN = 'var(--warn,#b8870f)';

  function anim(attr, vals, dur, extra) {
    var a = { attributeName: attr, values: vals, dur: dur, repeatCount: 'indefinite' };
    if (extra) for (var k in extra) a[k] = extra[k];
    return svgEl('animate', a);
  }
  function card(host, label, sub, svg, cap) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [sub])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, [cap])
    ]));
  }

  // ── expert-routing: each token routes to top-k of E experts, the rest idle ──
  function expertRouting(host) {
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var toks = ['the', 'cat', 'sat', 'down'];
    var tx0 = 30, tw = 56, tg = 10, ty = 30;
    var E = 4, ex0 = 320, ew = 150, eh = 34, eg = 16, eyTop = 24;
    // the router in the middle
    var routerX = 180;
    svg.appendChild(svgEl('rect', { x: routerX, y: 90, width: 70, height: 56, rx: 5, fill: 'none', stroke: BP, 'stroke-width': 1.6 }));
    svg.appendChild(svgEl('text', { x: routerX + 35, y: 122, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': 11, fill: BP }, [document.createTextNode('router')]));
    // experts on the right
    for (var e = 0; e < E; e++) {
      var ey = eyTop + e * (eh + eg);
      svg.appendChild(svgEl('rect', { x: ex0, y: ey, width: ew, height: eh, rx: 4, fill: SOFT, stroke: MUTE, 'stroke-width': 1 }));
      // pulse the expert when it is selected (each token picks 2 of 4, cycling)
      var lit = svgEl('rect', { x: ex0, y: ey, width: ew, height: eh, rx: 4, fill: BP, opacity: 0 });
      var phase = (e * 0.22).toFixed(2);
      lit.appendChild(anim('opacity', '0;0.7;0;0', '4.4s', { keyTimes: '0;' + phase + ';' + (Number(phase) + 0.2).toFixed(2) + ';1' }));
      svg.appendChild(lit);
      svg.appendChild(svgEl('text', { x: ex0 + 10, y: ey + 22, 'font-family': 'var(--font-mono,monospace)', 'font-size': 11, fill: INK }, [document.createTextNode('experto ' + (e + 1))]));
    }
    // tokens on the left, each shooting a routing beam to its 2 experts
    var pick = [[0, 2], [1, 3], [0, 3], [1, 2]];
    toks.forEach(function (t, i) {
      var x = tx0 + i * (tw + tg);
      svg.appendChild(svgEl('rect', { x: x, y: ty, width: tw, height: 28, rx: 4, fill: SOFT, stroke: MUTE, 'stroke-width': 1 }));
      svg.appendChild(svgEl('text', { x: x + tw / 2, y: ty + 19, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': 11, fill: INK }, [document.createTextNode(t)]));
      // a routing token travels token → router → expert
      pick[i].forEach(function (e, j) {
        var ey = eyTop + e * (eh + eg) + eh / 2;
        var d = 'M ' + (x + tw / 2) + ' ' + (ty + 28) + ' Q ' + (x + tw / 2) + ' 82 ' + (routerX + 35) + ' 90 M ' + (routerX + 70) + ' 118 Q ' + (routerX + 105) + ' 118 ' + ex0 + ' ' + ey;
        var beam = svgEl('path', { d: d, fill: 'none', stroke: BP, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', opacity: 0.18 });
        beam.appendChild(anim('opacity', '0.12;0.8;0.12', '4.4s', { begin: (i * 0.22 + j * 0.05) + 's' }));
        beam.appendChild(anim('stroke-dashoffset', '20;0', '0.9s'));
        svg.appendChild(beam);
      });
    });
    svg.appendChild(svgEl('text', { x: W / 2, y: 224, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': 10, fill: MUTE }, [document.createTextNode('cada token activa top-k de E expertos; el resto permanece inactivo')]));
    card(host, 'MIXTURE DE EXPERTS', 'envía cada token a unos pocos expertos',
      svg, 'Un bloque denso ejecuta una FFN por cada token. Un bloque MoE intercambia eso por muchas FFN expertas y un router que envía cada token solo a las top-k de ellas. Los parámetros totales escalan con el número de expertos, pero el cómputo por token escala solo con k; así el modelo se hace más grande sin volverse más lento.');
  }

  // ── encoder-decoder: source encodes once, decoder cross-attends step by step ─
  function encoderDecoder(host) {
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var encX = 70, decX = 360, n = 4, by = 40, bh = 34, bg = 10;
    // encoder stack (left) — fills in once, stays lit
    for (var i = 0; i < n; i++) {
      var ey = by + i * (bh + bg);
      var er = svgEl('rect', { x: encX, y: ey, width: 90, height: bh, rx: 4, fill: SOFT, stroke: MUTE, 'stroke-width': 1 });
      er.appendChild(anim('fill-opacity', '0;1;1', '4s', { keyTimes: '0;0.2;1', fill: 'freeze', repeatCount: '1' }));
      svg.appendChild(er);
    }
    svg.appendChild(svgEl('text', { x: encX + 45, y: 28, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
      'font-size': 11, fill: MUTE }, [document.createTextNode('ENCODER')]));
    svg.appendChild(svgEl('text', { x: decX + 45, y: 28, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
      'font-size': 11, fill: BP }, [document.createTextNode('DECODER')]));
    // decoder stack (right)
    for (i = 0; i < n; i++) {
      var dy = by + i * (bh + bg);
      svg.appendChild(svgEl('rect', { x: decX, y: dy, width: 90, height: bh, rx: 4, fill: 'none', stroke: BP, 'stroke-width': 1.4 }));
      // cross-attention link from encoder to this decoder layer, lighting in turn
      var link = svgEl('line', { x1: encX + 90, y1: dy + bh / 2, x2: decX, y2: dy + bh / 2,
        stroke: BP, 'stroke-width': 1.6, 'stroke-dasharray': '5 4', opacity: 0.2 });
      link.appendChild(anim('opacity', '0.15;0.9;0.15', '4s', { begin: (1.4 + i * 0.3) + 's' }));
      link.appendChild(anim('stroke-dashoffset', '18;0', '0.9s'));
      svg.appendChild(link);
    }
    // generated tokens emerging below the decoder, one at a time
    var outs = ['le', 'chat', 'dort'];
    outs.forEach(function (t, j) {
      var ox = decX + j * 34;
      var oc = svgEl('rect', { x: ox, y: 200, width: 30, height: 24, rx: 3, fill: BP, opacity: 0 });
      oc.appendChild(anim('opacity', '0;0;1;1', '4s', { keyTimes: '0;' + (0.55 + j * 0.12).toFixed(2) + ';' + (0.62 + j * 0.12).toFixed(2) + ';1' }));
      svg.appendChild(oc);
    });
    svg.appendChild(svgEl('text', { x: encX + 45, y: 218, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
      'font-size': 11, fill: MUTE }, [document.createTextNode('the cat sleeps')]));
    card(host, 'ENCODER / DECODER', 'se ilumina la atención cruzada',
      svg, 'El encoder lee la fuente completa una vez y congela una representación densa. El decoder luego genera la salida token por token, con atención cruzada hacia esa representación en cada capa. Traducción, resumen y transcripción son la misma forma de entrada a salida.');
  }

  // ── rnn-vs-parallel: serial hidden state crawling vs all-at-once attention ──
  function rnnVsParallel(host) {
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var n = 6, bw = 54, gap = 10, x0 = 40;
    function row(y, label, color) {
      svg.appendChild(svgEl('text', { x: 8, y: y - 14, 'font-family': 'var(--font-mono,monospace)', 'font-size': 10, fill: color }, [document.createTextNode(label)]));
      for (var i = 0; i < n; i++) {
        var x = x0 + i * (bw + gap);
        svg.appendChild(svgEl('rect', { x: x, y: y, width: bw, height: 28, rx: 3, fill: SOFT, stroke: MUTE, 'stroke-width': 1 }));
      }
    }
    row(50, 'RNN · serial', MUTE);
    row(160, 'TRANSFORMER · paralelo', BP);
    // RNN: a hidden state token walks left to right, slowly
    var hs = svgEl('circle', { cx: x0 + bw / 2, cy: 64, r: 9, fill: WARN });
    var path = 'M ' + (x0 + bw / 2) + ' 64 L ' + (x0 + (n - 1) * (bw + gap) + bw / 2) + ' 64';
    var mo = svgEl('animateMotion', { dur: '4s', repeatCount: 'indefinite', path: 'M 0 0 L ' + ((n - 1) * (bw + gap)) + ' 0', keyPoints: '0;1', keyTimes: '0;1', calcMode: 'linear' });
    hs.appendChild(mo);
    svg.appendChild(hs);
    // parallel: every block lights at once, repeatedly
    for (var i = 0; i < n; i++) {
      var x = x0 + i * (bw + gap);
      var fl = svgEl('rect', { x: x, y: 160, width: bw, height: 28, rx: 3, fill: BP, opacity: 0 });
      fl.appendChild(anim('opacity', '0;0.85;0;0', '4s', { keyTimes: '0;0.1;0.4;1' }));
      svg.appendChild(fl);
    }
    // the cross-attention web for the parallel row, drawn faintly and flowing
    for (i = 0; i < n; i++) {
      for (var j = i + 1; j < n; j++) {
        var ax = x0 + i * (bw + gap) + bw / 2, bx = x0 + j * (bw + gap) + bw / 2;
        if (j - i > 2) continue;
        var web = svgEl('path', { d: 'M ' + ax + ' 160 Q ' + (ax + bx) / 2 + ' 130 ' + bx + ' 160',
          fill: 'none', stroke: BP, 'stroke-width': 1, opacity: 0.18 });
        web.appendChild(anim('opacity', '0;0.5;0;0', '4s', { keyTimes: '0;0.12;0.45;1' }));
        svg.appendChild(web);
      }
    }
    svg.appendChild(svgEl('text', { x: W / 2, y: 214, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
      'font-size': 11, fill: MUTE }, [document.createTextNode('serial: t+1 espera a t   vs   paralelo: un matmul')]));
    card(host, 'POR QUÉ TRANSFORMERS', 'estado serial vs atención paralela',
      svg, 'Una RNN arrastra un único estado oculto a través de la secuencia paso a paso, así que una entrada de 1.000 tokens son 1.000 pasos seriales. Un transformer deja que cada posición atienda a todas las demás en una sola multiplicación de matrices en paralelo. Esa única apuesta, eliminar la recurrencia, es lo que permitió que las curvas siguieran escalando después de 2017.');
  }

  // ── draft-verify-tokens: cheap drafter proposes, verifier accepts or rejects ─
  function draftVerifyTokens(host) {
    var W = 520, H = 220;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var n = 5, bw = 64, gap = 12, x0 = 60, dy = 50, vy = 140;
    svg.appendChild(svgEl('text', { x: 8, y: dy + 17, 'font-family': 'var(--font-mono,monospace)', 'font-size': 9, fill: MUTE }, [document.createTextNode('BORRADOR')]));
    svg.appendChild(svgEl('text', { x: 8, y: vy + 17, 'font-family': 'var(--font-mono,monospace)', 'font-size': 9, fill: BP }, [document.createTextNode('VERIFICAR')]));
    var accepted = [1, 1, 1, 0, 0]; // last two rejected
    for (var i = 0; i < n; i++) {
      var x = x0 + i * (bw + gap);
      // drafted token appears quickly, left to right
      var d = svgEl('rect', { x: x, y: dy, width: bw, height: 30, rx: 4, fill: SOFT, stroke: MUTE, 'stroke-width': 1, opacity: 0 });
      d.appendChild(anim('opacity', '0;1;1;1', '5s', { keyTimes: '0;' + (0.05 + i * 0.04).toFixed(2) + ';0.95;1' }));
      svg.appendChild(d);
      // verifier pass: one sweep checks all, then marks accept (blue) / reject (warn)
      var ok = accepted[i];
      var v = svgEl('rect', { x: x, y: vy, width: bw, height: 30, rx: 4,
        fill: 'none', stroke: ok ? BP : WARN, 'stroke-width': 1.6, opacity: 0 });
      v.appendChild(anim('opacity', '0;0;1;1', '5s', { keyTimes: '0;0.55;0.62;1' }));
      svg.appendChild(v);
      var vfill = svgEl('rect', { x: x, y: vy, width: bw, height: 30, rx: 4, fill: ok ? BP : WARN, opacity: 0 });
      vfill.appendChild(anim('opacity', '0;0;' + (ok ? '0.8' : '0.25') + ';' + (ok ? '0.8' : '0.25'), '5s', { keyTimes: '0;0.62;0.7;1' }));
      svg.appendChild(vfill);
      svg.appendChild(svgEl('text', { x: x + bw / 2, y: vy + 47, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
        'font-size': 10, fill: ok ? BP : WARN }, [document.createTextNode(ok ? 'aceptar' : 'rechazar')]));
    }
    // a single verifier sweep bar moving across to show "one forward pass"
    var sweep = svgEl('rect', { x: x0 - 6, y: vy - 6, width: 6, height: 42, fill: BP, opacity: 0.6 });
    sweep.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'translate',
      values: '0 0;' + ((n - 1) * (bw + gap) + bw) + ' 0', dur: '5s', repeatCount: 'indefinite', keyTimes: '0;1' }));
    sweep.appendChild(anim('opacity', '0;0.6;0.6;0;0', '5s', { keyTimes: '0;0.5;0.6;0.65;1' }));
    svg.appendChild(sweep);
    card(host, 'DECODIFICACIÓN ESPECULATIVA', 'borrador → verificar → conservar el prefijo',
      svg, 'Un borrador barato propone varios tokens en pasadas pequeñas y rápidas. El modelo grande luego verifica todos en una sola pasada hacia adelante, aceptando el prefijo más largo que coincide con su propia distribución y rechazando el resto. Cuando el borrador es bueno obtienes muchos tokens al precio de un paso grande, sin cambio en la distribución de salida.');
  }

  // ── multi-token-predict: one hidden state supervised on several future tokens ─
  function multiTokenPredict(host) {
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var hx = 90, hy = 150, hw = 80, hh = 40;
    // the shared hidden state
    var h = svgEl('rect', { x: hx, y: hy, width: hw, height: hh, rx: 5, fill: BP, opacity: 0.85 });
    svg.appendChild(h);
    svg.appendChild(svgEl('text', { x: hx + hw / 2, y: hy + 25, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
      'font-size': 11, fill: 'var(--bg,#fafaf5)' }, [document.createTextNode('h_t')]));
    // three depth heads chained: t+1, t+2, t+3, each refining and emitting
    var depths = ['t+1', 't+2', 't+3'];
    var px = hx + hw + 60;
    depths.forEach(function (lab, k) {
      var y = 40 + k * 56;
      var box = svgEl('rect', { x: px, y: y, width: 70, height: 36, rx: 4, fill: 'none', stroke: BP, 'stroke-width': 1.4 });
      svg.appendChild(box);
      svg.appendChild(svgEl('text', { x: px + 35, y: y + 23, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
        'font-size': 11, fill: BP }, [document.createTextNode('MTP ' + lab)]));
      // flow from hidden state into this head, staggered (sequential refinement)
      var ln = svgEl('path', { d: 'M ' + (hx + hw) + ' ' + (hy + hh / 2) + ' C ' + (px - 30) + ' ' + (hy + hh / 2) + ' ' + (px - 30) + ' ' + (y + 18) + ' ' + px + ' ' + (y + 18),
        fill: 'none', stroke: BP, 'stroke-width': 1.5, 'stroke-dasharray': '5 4', opacity: 0.25 });
      ln.appendChild(anim('opacity', '0.2;0.9;0.2', '3.6s', { begin: (k * 0.5) + 's' }));
      ln.appendChild(anim('stroke-dashoffset', '18;0', '0.8s'));
      svg.appendChild(ln);
      // predicted token pops out to the right
      var tok = svgEl('rect', { x: px + 100, y: y + 4, width: 30, height: 28, rx: 3, fill: BP, opacity: 0 });
      tok.appendChild(anim('opacity', '0;1;1;0.3', '3.6s', { keyTimes: '0;' + (0.15 + k * 0.15).toFixed(2) + ';0.85;1', begin: (k * 0.5) + 's' }));
      svg.appendChild(tok);
    });
    svg.appendChild(svgEl('text', { x: hx + hw / 2, y: hy + hh + 22, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
      'font-size': 10, fill: MUTE }, [document.createTextNode('un estado oculto')]));
    card(host, 'PREDICCIÓN MULTI-TOKEN', 'un estado, varios futuros',
      svg, 'El entrenamiento estándar supervisa cada estado oculto para predecir exactamente un siguiente token; una señal débil. MTP añade cabezas de profundidad que predicen un token más adelante cada una, encadenadas para que sobreviva el orden causal. La señal más rica afina el backbone, y las cabezas entrenadas también sirven de borrador especulativo en inferencia.');
  }

  // ── self-critique-loop: a draft answer cycles through critique then revision ─
  function selfCritiqueLoop(host) {
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var cx = 260, cy = 120, r = 78;
    var stages = [
      { a: -90, t: 'borrador' },
      { a: 30, t: 'crítica' },
      { a: 150, t: 'revisar' }
    ];
    // the cycle ring
    svg.appendChild(svgEl('circle', { cx: cx, cy: cy, r: r, fill: 'none', stroke: SOFT, 'stroke-width': 2 }));
    // a token of activity travelling around the ring
    var dot = svgEl('circle', { cx: cx + r, cy: cy, r: 7, fill: BP });
    dot.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'rotate',
      values: '0 ' + cx + ' ' + cy + ';360 ' + cx + ' ' + cy, dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(dot);
    stages.forEach(function (s, i) {
      var rad = s.a * Math.PI / 180;
      var nx = cx + r * Math.cos(rad), ny = cy + r * Math.sin(rad);
      svg.appendChild(svgEl('circle', { cx: nx, cy: ny, r: 11, fill: 'var(--bg,#fafaf5)', stroke: BP, 'stroke-width': 1.6 }));
      var node = svgEl('circle', { cx: nx, cy: ny, r: 11, fill: BP, stroke: BP, 'stroke-width': 1.6, opacity: 0 });
      node.appendChild(anim('opacity', '0;1;0;0', '6s', { keyTimes: '0;' + (0.04 + i * 0.333).toFixed(3) + ';' + (0.2 + i * 0.333).toFixed(3) + ';1' }));
      svg.appendChild(node);
      var lx = nx + (s.a === 30 ? 18 : s.a === 150 ? -18 : 0);
      svg.appendChild(svgEl('text', { x: lx, y: ny + (s.a === -90 ? -18 : 30), 'text-anchor': 'middle',
        'font-family': 'var(--font-mono,monospace)', 'font-size': 11, fill: BP }, [document.createTextNode(s.t)]));
    });
    // the written constitution feeding the critique node
    svg.appendChild(svgEl('rect', { x: 30, y: 80, width: 96, height: 70, rx: 4, fill: 'none', stroke: MUTE, 'stroke-width': 1 }));
    svg.appendChild(svgEl('text', { x: 78, y: 72, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': 10, fill: MUTE }, [document.createTextNode('constitución')]));
    [0, 1, 2].forEach(function (k) {
      svg.appendChild(svgEl('line', { x1: 42, y1: 100 + k * 16, x2: 114, y2: 100 + k * 16, stroke: MUTE, 'stroke-width': 1, opacity: 0.6 }));
    });
    var feed = svgEl('line', { x1: 126, y1: 115, x2: cx + r * Math.cos(30 * Math.PI / 180) - 12, y2: cy + r * Math.sin(30 * Math.PI / 180),
      stroke: WARN, 'stroke-width': 1.4, 'stroke-dasharray': '4 4', opacity: 0.4 });
    feed.appendChild(anim('stroke-dashoffset', '16;0', '1s'));
    feed.appendChild(anim('opacity', '0.2;0.8;0.2', '6s', { begin: '2s' }));
    svg.appendChild(feed);
    card(host, 'IA CONSTITUCIONAL', 'criticar y revisar, sin humano',
      svg, 'En lugar de pagar a humanos por etiquetas de preferencia, el modelo se califica a sí mismo. Redacta una respuesta, critica ese borrador contra una constitución escrita de principios, y lo revisa. Los pares revisados se vuelven la señal de entrenamiento, así que la mayor parte del trabajo de alineación da vueltas por el modelo mismo.');
  }

  // ── loss-masking: assistant tokens contribute loss, prompt tokens are masked ─
  function lossMasking(host) {
    var W = 520, H = 200;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var seq = [
      { t: 'system', m: 0 }, { t: 'You', m: 0 }, { t: 'are', m: 0 }, { t: 'helpful', m: 0 },
      { t: 'user', m: 0 }, { t: 'capital?', m: 0 },
      { t: 'assistant', m: 1 }, { t: 'Paris', m: 1 }, { t: '.', m: 1 }
    ];
    var x0 = 14, bw = 52, gap = 6, ty = 70;
    seq.forEach(function (s, i) {
      var x = x0 + i * (bw + gap);
      var on = s.m === 1;
      svg.appendChild(svgEl('rect', { x: x, y: ty, width: bw, height: 34, rx: 4,
        fill: on ? 'var(--bg,#fafaf5)' : SOFT, stroke: on ? BP : MUTE, 'stroke-width': on ? 1.6 : 1 }));
      svg.appendChild(svgEl('text', { x: x + bw / 2, y: ty + 22, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
        'font-size': 9, fill: on ? BP : MUTE }, [document.createTextNode(s.t)]));
      // loss contribution column above each token
      var lossH = on ? 30 : 0;
      var bar = svgEl('rect', { x: x + 14, y: ty - 6, width: bw - 28, height: 4, rx: 2, fill: on ? BP : SOFT });
      if (on) {
        bar.setAttribute('y', String(ty - lossH));
        bar.setAttribute('height', '0');
        bar.appendChild(anim('height', '0;' + lossH + ';' + lossH + ';0', '3.5s', { keyTimes: '0;0.25;0.85;1', begin: (0.6 + (i - 6) * 0.18) + 's' }));
        bar.appendChild(anim('y', (ty) + ';' + (ty - lossH) + ';' + (ty - lossH) + ';' + ty, '3.5s', { keyTimes: '0;0.25;0.85;1', begin: (0.6 + (i - 6) * 0.18) + 's' }));
      }
      svg.appendChild(bar);
    });
    svg.appendChild(svgEl('text', { x: 14, y: 30, 'font-family': 'var(--font-mono,monospace)', 'font-size': 10, fill: BP }, [document.createTextNode('pérdida ↑ solo en tokens del asistente')]));
    svg.appendChild(svgEl('text', { x: 14, y: ty + 56, 'font-family': 'var(--font-mono,monospace)', 'font-size': 10, fill: MUTE }, [document.createTextNode('tokens del prompt enmascarados; gradiente = 0')]));
    card(host, 'MÁSCARA DE PÉRDIDA SFT', 'aprende la respuesta, no el prompt',
      svg, 'Un ejemplo de chat contiene turnos de system, user y assistant, pero el modelo solo debe entrenarse para producir el turno del assistant. La máscara de pérdida pone el gradiente a cero en cada token del prompt para que el modelo aprenda a responder en lugar de memorizar y repetir la pregunta.');
  }

  // ── activation-recompute: store a few checkpoints, recompute the rest ────────
  function activationRecompute(host) {
    var W = 520, H = 220;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var n = 8, bw = 46, gap = 10, x0 = 50, fy = 60, by = 140;
    svg.appendChild(svgEl('text', { x: 8, y: fy + 18, 'font-family': 'var(--font-mono,monospace)', 'font-size': 9, fill: MUTE }, [document.createTextNode('FWD')]));
    svg.appendChild(svgEl('text', { x: 8, y: by + 18, 'font-family': 'var(--font-mono,monospace)', 'font-size': 9, fill: BP }, [document.createTextNode('BWD')]));
    var ckpt = { 0: 1, 3: 1, 6: 1 }; // layers whose activations are kept
    for (var i = 0; i < n; i++) {
      var x = x0 + i * (bw + gap);
      var kept = ckpt[i];
      // forward pass: every layer computed, only checkpoints stay solid
      var f = svgEl('rect', { x: x, y: fy, width: bw, height: 30, rx: 3,
        fill: kept ? BP : SOFT, stroke: kept ? BP : MUTE, 'stroke-width': 1, opacity: kept ? 0.85 : 1 });
      if (!kept) {
        // non-checkpoint activations fade away (dropped to save memory)
        f.appendChild(anim('opacity', '1;1;0.12;0.12', '5s', { keyTimes: '0;0.28;0.36;1' }));
      }
      svg.appendChild(f);
      if (kept) svg.appendChild(svgEl('text', { x: x + bw / 2, y: fy - 6, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': 8, fill: BP }, [document.createTextNode('guardar')]));
      // backward pass slot
      svg.appendChild(svgEl('rect', { x: x, y: by, width: bw, height: 30, rx: 3, fill: 'none', stroke: SOFT, 'stroke-width': 1 }));
    }
    // backward sweep: recompute dropped layers from the nearest checkpoint, right to left
    var rc = svgEl('rect', { x: 0, y: by, width: bw, height: 30, rx: 3, fill: WARN, opacity: 0.5 });
    rc.appendChild(anim('x', (x0 + (n - 1) * (bw + gap)) + ';' + x0, '5s', { keyTimes: '0;1', begin: '0s', calcMode: 'linear' }));
    rc.appendChild(anim('opacity', '0;0;0.55;0.55;0', '5s', { keyTimes: '0;0.45;0.5;0.95;1' }));
    svg.appendChild(rc);
    svg.appendChild(svgEl('text', { x: W / 2, y: by + 52, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)',
      'font-size': 10, fill: MUTE }, [document.createTextNode('recalcula las activaciones descartadas durante el backward')]));
    card(host, 'CHECKPOINTING DE GRADIENTES', 'intercambia FLOPs por memoria',
      svg, 'El backward necesita las activaciones de la pasada hacia adelante, pero conservarlas todas excede el presupuesto de memoria. El checkpointing guarda solo unas pocas capas (sólidas) y descarta el resto. Durante el backward, cada segmento descartado se recalcula desde el checkpoint más cercano; un poco de cómputo extra compra una gran caída en la memoria pico.');
  }

  LF.register({
    'expert-routing': expertRouting,
    'encoder-decoder': encoderDecoder,
    'rnn-vs-parallel': rnnVsParallel,
    'draft-verify-tokens': draftVerifyTokens,
    'multi-token-predict': multiTokenPredict,
    'self-critique-loop': selfCritiqueLoop,
    'loss-masking': lossMasking,
    'activation-recompute': activationRecompute
  });
})();
