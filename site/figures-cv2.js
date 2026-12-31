/* figures-cv2.js — animated SVG lesson figures for Phase 4 (computer vision).
   Loads after lesson-figures.js and registers widgets through window.LF.
   Every figure is a self-running SMIL animation of one CV concept: no JS
   timers, no compute loops. Vanilla ES5, no deps, theme via CSS vars.
   Authoring is the same fenced block in docs/en.md:
       ```figure
       object-detection-nms
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  function shell(label, hint, svg, caption) {
    return el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [hint])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, [caption])
    ]);
  }
  function anim(attr, vals, dur, extra) {
    var a = { attributeName: attr, values: vals, dur: dur, repeatCount: 'indefinite' };
    if (extra) for (var k in extra) a[k] = extra[k];
    return svgEl('animate', a);
  }
  function animT(type, vals, dur, extra) {
    var a = { attributeName: 'transform', type: type, values: vals, dur: dur, repeatCount: 'indefinite' };
    if (extra) for (var k in extra) a[k] = extra[k];
    return svgEl('animateTransform', a);
  }
  function txt(x, y, s, size, anchor) {
    return svgEl('text', { x: x, y: y, fill: 'var(--ink-mute,#777)', 'font-size': size || 10, 'font-family': 'monospace', 'text-anchor': anchor || 'start' }, [document.createTextNode(s)]);
  }
  var BLUE = 'var(--blueprint,#3553ff)', INK = 'var(--ink,#1a1a1a)', SOFT = 'var(--rule-soft,#ddd)', WARN = 'var(--warn,#b8870f)', MUTE = 'var(--ink-mute,#777)';

  // ── object-detection-nms (06): candidate boxes pop in, NMS prunes overlaps ──
  function objectDetectionNms(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(svgEl('rect', { x: 14, y: 24, width: 240, height: 200, fill: 'var(--bg-surface,#eee)', stroke: SOFT }));
    svg.appendChild(txt(14, 18, 'escena · todas las cajas candidatas'));
    // the "object" silhouette
    svg.appendChild(svgEl('ellipse', { cx: 130, cy: 130, rx: 58, ry: 70, fill: BLUE, opacity: '0.16' }));
    // overlapping raw candidates (drawn with dash to look proposed)
    var raw = [[80, 70, 100, 120], [92, 80, 96, 116], [70, 64, 118, 132], [104, 92, 88, 104]];
    raw.forEach(function (b, i) {
      var r = svgEl('path', { d: 'M' + b[0] + ' ' + b[1] + ' h' + b[2] + ' v' + b[3] + ' h' + (-b[2]) + ' Z', fill: 'none', stroke: WARN, 'stroke-width': '1.4', 'stroke-dasharray': '4 3', opacity: '0' });
      r.appendChild(anim('opacity', '0;0.9;0.9;0.15;0.15', '5s', { begin: (i * 0.12) + 's', keyTimes: '0;0.18;0.5;0.62;1' }));
      svg.appendChild(r);
    });
    // the survivor box, drawn last, solid
    var win = svgEl('path', { d: 'M78 66 h104 v126 h-104 Z', fill: 'none', stroke: BLUE, 'stroke-width': '2.6', opacity: '0' });
    win.appendChild(anim('opacity', '0;0;1;1', '5s', { keyTimes: '0;0.55;0.72;1' }));
    svg.appendChild(win);
    var lab = svgEl('rect', { x: 78, y: 52, width: 56, height: 13, fill: BLUE, opacity: '0' });
    lab.appendChild(anim('opacity', '0;0;1;1', '5s', { keyTimes: '0;0.6;0.78;1' }));
    svg.appendChild(lab);
    var lt = svgEl('text', { x: 82, y: 62, fill: 'var(--bg,#fafaf5)', 'font-size': '9', 'font-family': 'monospace', opacity: '0' }, [document.createTextNode('perro 0,94')]);
    lt.appendChild(anim('opacity', '0;0;1;1', '5s', { keyTimes: '0;0.6;0.78;1' }));
    svg.appendChild(lt);
    // right column: the NMS step labels lighting up in sequence
    var steps = ['1 · cuadrícula densa de cajas', '2 · puntúa cada caja', '3 · ordena por objectness', '4 · descarta superposiciones de IoU alto', '5 · una caja por objeto'];
    steps.forEach(function (s, i) {
      var y = 56 + i * 34;
      svg.appendChild(svgEl('circle', { cx: 296, cy: y - 4, r: '5', fill: SOFT }));
      var dot = svgEl('circle', { cx: 296, cy: y - 4, r: '5', fill: BLUE, opacity: '0' });
      dot.appendChild(anim('opacity', '0;0;1;1', '5s', { keyTimes: '0;' + (0.12 + i * 0.16).toFixed(2) + ';' + (0.2 + i * 0.16).toFixed(2) + ';1' }));
      svg.appendChild(dot);
      svg.appendChild(txt(310, y, s, 11));
    });
    host.appendChild(shell('DETECCIÓN DE OBJETOS · NMS', 'las cajas aparecen, las superposiciones se podan', svg,
      'Una cabeza YOLO predice una caja en cada celda de la cuadrícula, así que un objeto genera muchas candidatas superpuestas (discontinuas). La supresión de máximos no locales las ordena por confianza, conserva la más fuerte y elimina toda caja que se superponga demasiado con ella. Lo que sobrevive es una caja ajustada por objeto.'));
  }

  // ── segmentation-flood (07): encoder→bottleneck→decoder, regions flood-fill ──
  function segmentationFlood(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 230' });
    svg.appendChild(txt(14, 16, 'imagen de entrada'));
    svg.appendChild(txt(330, 16, 'máscara por píxel'));
    // a 6x6 region map: assign each cell a class id, flood-fill in waves
    var N = 6, cell = 26, gx = 14, gy = 26, gx2 = 330;
    var classOf = [
      [0, 0, 0, 1, 1, 1], [0, 0, 1, 1, 1, 1], [0, 2, 2, 1, 1, 1],
      [2, 2, 2, 2, 1, 1], [2, 2, 2, 2, 2, 1], [2, 2, 2, 2, 2, 2]
    ];
    var classFill = [BLUE, WARN, INK];
    var r, c;
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      // left: greyscale input
      svg.appendChild(svgEl('rect', { x: gx + c * cell, y: gy + r * cell, width: cell - 1.5, height: cell - 1.5, fill: BLUE, opacity: (0.1 + 0.5 * ((r * 3 + c * 2) % 5) / 5).toFixed(3) }));
      // right: class mask flooding in by distance from top-left
      var dist = (r + c) / 10;
      var cl = classOf[r][c];
      var m = svgEl('rect', { x: gx2 + c * cell, y: gy + r * cell, width: cell - 1.5, height: cell - 1.5, fill: classFill[cl], opacity: '0' });
      var dcl = Math.min(0.85, dist);
      m.appendChild(anim('opacity', '0;0;0.8;0.8', '4s', { keyTimes: '0;' + dcl.toFixed(2) + ';' + (dcl + 0.12).toFixed(2) + ';1' }));
      svg.appendChild(m);
    }
    // skip-connection arc bridging encoder side to decoder side
    var arc = svgEl('path', { d: 'M 175 70 C 240 30, 300 30, 330 70', fill: 'none', stroke: BLUE, 'stroke-width': '1.8', 'stroke-dasharray': '6 4', opacity: '0.7' });
    var arcLen = '170';
    arc.setAttribute('stroke-dasharray', arcLen);
    arc.setAttribute('stroke-dashoffset', arcLen);
    arc.appendChild(anim('stroke-dashoffset', arcLen + ';0;0;' + arcLen, '4s'));
    svg.appendChild(arc);
    svg.appendChild(txt(210, 28, 'conexión de salto', 9));
    // a pixel travelling the skip arc
    var dot = svgEl('circle', { r: '4', fill: WARN });
    var mp = svgEl('animateMotion', { dur: '4s', repeatCount: 'indefinite', path: 'M 175 70 C 240 30, 300 30, 330 70', keyPoints: '0;1;1', keyTimes: '0;0.5;1' });
    dot.appendChild(mp);
    svg.appendChild(dot);
    host.appendChild(shell('SEGMENTACIÓN SEMÁNTICA', 'cada píxel etiquetado, las regiones inundan', svg,
      'La segmentación es clasificación en cada píxel. El encoder comprime la imagen para obtener contexto, el decoder re-muestrea a resolución completa, y una conexión de salto lleva el detalle espacial fino para que los bordes queden nítidos. Observa cómo cada píxel reclama su clase mientras la máscara inunde hacia afuera.'));
  }

  // ── gan-minimax (09): G turns noise into an image, D's verdict oscillates ───
  function ganMinimax(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 230' });
    svg.appendChild(txt(14, 16, 'ruido z'));
    svg.appendChild(txt(150, 16, 'generador G'));
    svg.appendChild(txt(300, 16, 'imagen falsa'));
    svg.appendChild(txt(430, 16, 'crítico D'));
    // noise dots (left), flickering
    var i;
    for (i = 0; i < 9; i++) {
      var nx = 18 + (i % 3) * 18, ny = 40 + Math.floor(i / 3) * 18;
      var n = svgEl('circle', { cx: nx, cy: ny, r: '4', fill: MUTE });
      n.appendChild(anim('opacity', '0.3;1;0.3', '0.9s', { begin: (i * 0.1) + 's' }));
      svg.appendChild(n);
    }
    // arrow into G
    svg.appendChild(svgEl('path', { d: 'M 86 70 L 138 70', stroke: SOFT, 'stroke-width': '2', 'marker-end': '' }));
    // G block
    svg.appendChild(svgEl('rect', { x: 138, y: 40, width: 70, height: 60, fill: BLUE, opacity: '0.16', stroke: BLUE }));
    // fake image: 4x4 grid that sharpens from noise to a coherent pattern over the loop
    var gx = 290, gy = 40, cs = 18, r, c;
    for (r = 0; r < 4; r++) for (c = 0; c < 4; c++) {
      var target = ((r < 2) === (c < 2)) ? 0.85 : 0.18; // a 2x2 "face" block pattern
      var rect = svgEl('rect', { x: gx + c * cs, y: gy + r * cs, width: cs - 1.5, height: cs - 1.5, fill: BLUE });
      var noisy = (0.2 + 0.6 * ((r * 7 + c * 5) % 4) / 4).toFixed(2);
      rect.appendChild(anim('opacity', noisy + ';' + target + ';' + target, '4.5s', { keyTimes: '0;0.7;1' }));
      svg.appendChild(rect);
    }
    // arrow to D
    svg.appendChild(svgEl('path', { d: 'M 364 70 L 414 70', stroke: SOFT, 'stroke-width': '2' }));
    // D's P(real) gauge bar
    svg.appendChild(svgEl('rect', { x: 430, y: 50, width: 70, height: 12, fill: 'var(--bg-surface,#eee)' }));
    var swing = { calcMode: 'spline', keySplines: '.4 0 .6 1;.4 0 .6 1;.4 0 .6 1;.4 0 .6 1', keyTimes: '0;0.3;0.55;0.8;1' };
    var gauge = svgEl('rect', { x: 430, y: 50, width: 18, height: 12, fill: WARN });
    gauge.appendChild(anim('width', '12;30;20;46;38', '4.5s', swing));
    svg.appendChild(gauge);
    var real = svgEl('rect', { x: 430, y: 50, width: 18, height: 12, fill: BLUE, opacity: '0' });
    real.appendChild(anim('width', '12;30;20;46;38', '4.5s', swing));
    real.appendChild(anim('opacity', '0;0;1', '4.5s', { keyTimes: '0;0.6;1' }));
    svg.appendChild(real);
    svg.appendChild(txt(430, 80, 'P(real) →', 9));
    // tug-of-war loss bars at the bottom
    svg.appendChild(txt(14, 150, 'minimax: G empuja la puntuación hacia arriba, D la empuja hacia abajo', 11));
    var seesaw = svgEl('line', { x1: 60, y1: 190, x2: 460, y2: 190, stroke: INK, 'stroke-width': '2.5' });
    seesaw.appendChild(animT('rotate', '-7 260 190;7 260 190;-7 260 190', '4.5s'));
    svg.appendChild(seesaw);
    svg.appendChild(svgEl('circle', { cx: 260, cy: 196, r: '4', fill: BLUE }));
    var gL = svgEl('text', { x: 70, y: 178, fill: BLUE, 'font-size': '10', 'font-family': 'monospace' }, [document.createTextNode('G')]);
    var dL = svgEl('text', { x: 446, y: 178, fill: WARN, 'font-size': '10', 'font-family': 'monospace' }, [document.createTextNode('D')]);
    svg.appendChild(gL); svg.appendChild(dL);
    host.appendChild(shell('GAN · EL JUEGO MINIMAX', 'uno genera, otro critica', svg,
      'El generador convierte un vector de ruido en una imagen; el crítico puntúa lo real que parece. Se entrenan el uno contra el otro: el generador empuja hacia arriba el P(real) del crítico, el crítico lo empuja hacia abajo. A medida que el balancín se asienta hacia el equilibrio, la imagen falsa se afila desde el ruido hasta la estructura.'));
  }

  // ── diffusion-denoise (10): a noisy grid walks back to a clean image ────────
  function diffusionDenoise(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 264' });
    svg.appendChild(txt(14, 16, 'x_T  ruido puro'));
    svg.appendChild(txt(360, 16, 'x_0  muestra'));
    // a 6x6 grid: each cell animates from random noise opacity to a target image
    var N = 6, cell = 28, gx = 150, gy = 30;
    var target = [
      [0.1, 0.1, 0.7, 0.7, 0.1, 0.1], [0.1, 0.7, 0.9, 0.9, 0.7, 0.1],
      [0.7, 0.9, 0.3, 0.3, 0.9, 0.7], [0.7, 0.9, 0.3, 0.3, 0.9, 0.7],
      [0.1, 0.7, 0.9, 0.9, 0.7, 0.1], [0.1, 0.1, 0.7, 0.7, 0.1, 0.1]
    ];
    var r, c;
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      var rect = svgEl('rect', { x: gx + c * cell, y: gy + r * cell, width: cell - 2, height: cell - 2, fill: BLUE });
      // five denoise steps: noise opacity wanders, then converges to target
      var v = ((r * 11 + c * 7) % 5) / 5;
      var v2 = ((r * 5 + c * 13) % 5) / 5;
      var t = target[r][c];
      rect.appendChild(anim('opacity', v.toFixed(2) + ';' + v2.toFixed(2) + ';' + ((v2 + t) / 2).toFixed(2) + ';' + t.toFixed(2) + ';' + t.toFixed(2), '5s', { keyTimes: '0;0.3;0.6;0.85;1' }));
      svg.appendChild(rect);
    }
    // a step counter walking T → 0
    var counter = svgEl('text', { x: 260, y: 254, fill: BLUE, 'font-size': '13', 'font-family': 'monospace', 'text-anchor': 'middle' }, [document.createTextNode('t = 1000')]);
    var ct = svgEl('animate', { attributeName: 'opacity', values: '1;1', dur: '5s', repeatCount: 'indefinite' });
    counter.appendChild(ct);
    // simulate countdown with discrete text via <set>-style chained values is hard; use a sweeping arrow instead
    svg.appendChild(counter);
    // denoise arrow sweeping right with a moving marker
    svg.appendChild(svgEl('line', { x1: 150, y1: 214, x2: 318, y2: 214, stroke: SOFT, 'stroke-width': '2' }));
    var head = svgEl('polygon', { points: '0,-4 8,0 0,4', fill: WARN });
    var mp = svgEl('animateMotion', { dur: '5s', repeatCount: 'indefinite', path: 'M 150 214 L 318 214' });
    head.appendChild(mp);
    svg.appendChild(head);
    svg.appendChild(txt(150, 232, 'proceso inverso: predecir y restar ruido, paso a paso', 9));
    host.appendChild(shell('DIFUSIÓN · DENOSING', 'desde ruido puro hasta una muestra', svg,
      'Un modelo de difusión aprende a quitar un poco de ruido a la vez. El muestreo parte de una cuadrícula de ruido gaussiano puro y camina hacia atrás: cada paso predice el ruido y lo resta, así que la estructura emerge gradualmente. Repite el pequeño paso de denoising suficientes veces y una imagen coherente se condensa desde la estática.'));
  }

  // ── nerf-rays (13): a camera casts rays through a volume, samples accumulate ─
  function nerfRays(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 230' });
    svg.appendChild(txt(14, 16, 'cámara'));
    svg.appendChild(txt(300, 16, 'volumen (campo de densidad · color)'));
    // camera origin
    var ox = 40, oy = 120;
    svg.appendChild(svgEl('circle', { cx: ox, cy: oy, r: '6', fill: INK }));
    svg.appendChild(svgEl('rect', { x: ox - 4, y: oy - 12, width: 8, height: 24, fill: 'none', stroke: INK, 'stroke-width': '1.5' }));
    // the implicit object: a soft blob in the volume
    svg.appendChild(svgEl('ellipse', { cx: 380, cy: 120, rx: 64, ry: 78, fill: BLUE, opacity: '0.14' }));
    svg.appendChild(svgEl('ellipse', { cx: 380, cy: 120, rx: 34, ry: 44, fill: BLUE, opacity: '0.2' }));
    // three rays fanning out, drawn progressively with dashoffset
    var rays = [[ox, oy, 470, 60], [ox, oy, 480, 120], [ox, oy, 470, 180]];
    rays.forEach(function (rr, i) {
      var len = 460;
      var line = svgEl('line', { x1: rr[0], y1: rr[1], x2: rr[2], y2: rr[3], stroke: SOFT, 'stroke-width': '1.4', 'stroke-dasharray': len, 'stroke-dashoffset': len });
      line.appendChild(anim('stroke-dashoffset', len + ';0;0', '4s', { begin: (i * 0.25) + 's', keyTimes: '0;0.6;1' }));
      svg.appendChild(line);
      // sample points marching along each ray, brightening inside the blob
      var s;
      for (s = 0; s < 8; s++) {
        var t = s / 7;
        var sx = rr[0] + (rr[2] - rr[0]) * t;
        var sy = rr[1] + (rr[3] - rr[1]) * t;
        var inside = sx > 320 && sx < 444;
        var pt = svgEl('circle', { cx: sx, cy: sy, r: inside ? '3.2' : '2', fill: inside ? BLUE : MUTE, opacity: '0' });
        pt.appendChild(anim('opacity', '0;0;' + (inside ? '1' : '0.5') + ';' + (inside ? '1' : '0.5'), '4s', { begin: (i * 0.25 + s * 0.05) + 's', keyTimes: '0;' + (0.1 + t * 0.5).toFixed(2) + ';' + (0.2 + t * 0.5).toFixed(2) + ';1' }));
        svg.appendChild(pt);
      }
    });
    // accumulated pixel swatches on the right edge
    var i2;
    for (i2 = 0; i2 < 3; i2++) {
      var px = svgEl('rect', { x: 488, y: 50 + i2 * 60, width: 18, height: 40, fill: BLUE, opacity: '0' });
      px.appendChild(anim('opacity', '0;0;0.85;0.85', '4s', { begin: (i2 * 0.25) + 's', keyTimes: '0;0.7;0.9;1' }));
      svg.appendChild(px);
    }
    svg.appendChild(txt(14, 215, 'avanza a lo largo de cada rayo, consulta la MLP por densidad + color, integra → un píxel', 9));
    host.appendChild(shell('NeRF · RENDERIZADO DE VOLUMEN', 'los rayos muestrean el campo, los colores integran', svg,
      'Un NeRF almacena una escena como una función: dale un punto 3D y una dirección de vista, y devuelve densidad y color. Para renderizar un píxel, lanza un rayo desde la cámara, muestrea puntos a lo largo de él, consulta la MLP en cada uno e integra el color ponderado por densidad de adelante hacia atrás. Cada rayo colapsa una línea a través del espacio en un píxel.'));
  }

  // ── clip-contrastive (18): NxN similarity matrix, diagonal lights up ────────
  function clipContrastive(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(txt(86, 18, 'embeddings de texto →'));
    var N = 5, cell = 30, gx = 86, gy = 30;
    // row = image, col = caption; build the matrix
    var r, c;
    for (r = 0; r < N; r++) {
      svg.appendChild(txt(gx - 8, gy + r * cell + 20, 'img', 9, 'end'));
      for (c = 0; c < N; c++) {
        var diag = r === c;
        var rect = svgEl('rect', { x: gx + c * cell, y: gy + r * cell, width: cell - 2, height: cell - 2, fill: diag ? BLUE : MUTE, 'stroke': SOFT, 'stroke-width': '0.5' });
        if (diag) {
          rect.appendChild(anim('opacity', '0.2;0.2;1;1', '4s', { keyTimes: '0;0.3;0.6;1' }));
        } else {
          rect.appendChild(anim('opacity', '0.5;0.5;0.12;0.12', '4s', { keyTimes: '0;0.3;0.6;1' }));
        }
        svg.appendChild(rect);
      }
    }
    // sweeping highlight that travels down the diagonal
    var hl = svgEl('rect', { x: gx, y: gy, width: cell - 2, height: cell - 2, fill: 'none', stroke: WARN, 'stroke-width': '2.5' });
    var pts = [];
    for (r = 0; r < N; r++) pts.push((gx + r * cell) + ',' + (gy + r * cell));
    var mp = svgEl('animateMotion', { dur: '4s', repeatCount: 'indefinite', path: 'M 0 0' });
    // build a path along the diagonal cells
    var pd = 'M 0 0';
    for (r = 1; r < N; r++) pd += ' L ' + (r * cell) + ' ' + (r * cell);
    mp.setAttribute('path', pd);
    mp.setAttribute('begin', '0.4s');
    hl.appendChild(mp);
    svg.appendChild(hl);
    // legend
    svg.appendChild(svgEl('rect', { x: 300, y: 50, width: 14, height: 14, fill: BLUE }));
    svg.appendChild(txt(320, 61, 'coincidencia (imagen, descripción)', 11));
    svg.appendChild(txt(320, 77, 'acerca', 11));
    svg.appendChild(svgEl('rect', { x: 300, y: 96, width: 14, height: 14, fill: MUTE, opacity: '0.5' }));
    svg.appendChild(txt(320, 107, 'pares no coincidentes', 11));
    svg.appendChild(txt(320, 123, 'aparta', 11));
    svg.appendChild(txt(300, 156, 'softmax sobre cada fila y columna', 10));
    svg.appendChild(txt(300, 172, 'eleva la diagonal', 10));
    host.appendChild(shell('CLIP · MATRIZ CONTRASTIVA', 'los pares coincidentes caen en la diagonal', svg,
      'CLIP proyecta imágenes y descripciones a un espacio compartido. Para un lote de N pares construye una matriz de similitud NxN y entrena para que la diagonal (pares verdaderos) puntúe alto y todo lo que está fuera de la diagonal puntúe bajo. Observa cómo la diagonal se ilumina mientras los pares coincidentes se acercan y los no coincidentes se apartan.'));
  }

  // ── metric-embedding (20): points cluster by class, a query finds neighbours ─
  function metricEmbedding(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(txt(14, 16, 'espacio de embeddings: el aprendizaje métrico acerca los de la misma clase'));
    // three clusters: scattered start positions and tight end positions
    var clusters = [
      { cx: 130, cy: 150, fill: BLUE, start: [[60, 60], [200, 90], [90, 200], [180, 190], [50, 130]] },
      { cx: 300, cy: 90, fill: WARN, start: [[360, 180], [240, 200], [330, 200], [380, 60], [260, 50]] },
      { cx: 400, cy: 170, fill: INK, start: [[330, 70], [460, 70], [450, 200], [340, 210], [410, 60]] }
    ];
    clusters.forEach(function (cl) {
      cl.start.forEach(function (s, i) {
        var ang = i / cl.start.length * 6.28;
        var ex = cl.cx + Math.cos(ang) * 22;
        var ey = cl.cy + Math.sin(ang) * 22;
        var dot = svgEl('circle', { cx: s[0], cy: s[1], r: '5', fill: cl.fill, opacity: '0.85' });
        dot.appendChild(anim('cx', s[0] + ';' + ex.toFixed(0) + ';' + ex.toFixed(0) + ';' + s[0], '6s', { calcMode: 'spline', keySplines: '.4 0 .2 1;0 0 1 1;.4 0 .2 1', keyTimes: '0;0.4;0.7;1' }));
        dot.appendChild(anim('cy', s[1] + ';' + ey.toFixed(0) + ';' + ey.toFixed(0) + ';' + s[1], '6s', { calcMode: 'spline', keySplines: '.4 0 .2 1;0 0 1 1;.4 0 .2 1', keyTimes: '0;0.4;0.7;1' }));
        svg.appendChild(dot);
      });
    });
    // query point + a top-k ring expanding once clusters are tight
    var q = svgEl('circle', { cx: 130, cy: 150, r: '6', fill: 'none', stroke: WARN, 'stroke-width': '2.5' });
    svg.appendChild(q);
    var ring = svgEl('circle', { cx: 130, cy: 150, r: '5', fill: 'none', stroke: WARN, 'stroke-width': '1.5', opacity: '0' });
    ring.appendChild(anim('r', '5;5;48;48', '6s', { keyTimes: '0;0.45;0.65;1' }));
    ring.appendChild(anim('opacity', '0;0;0.9;0', '6s', { keyTimes: '0;0.45;0.65;1' }));
    svg.appendChild(ring);
    svg.appendChild(txt(14, 232, 'consulta → vecinos más cercanos por distancia de coseno = misma clase', 10));
    host.appendChild(shell('APRENDIZAJE MÉTRICO · RECUPERACIÓN', 'los puntos de la misma clase se agrupan, la consulta marca sus vecinos', svg,
      'La recuperación clasifica candidatas por distancia en un espacio de embeddings. El aprendizaje métrico moldea ese espacio: una pérdida de triplete o contrastiva acerca los puntos de la misma clase y aparta las otras clases. Una vez que los grupos quedan ajustados, los vecinos más cercanos de una consulta por distancia de coseno son de forma confiable las respuestas correctas.'));
  }

  // ── depth-rays (26): RGB grid → depth gradient, a scan sweep colours by range ─
  function depthSweep(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 248' });
    svg.appendChild(txt(14, 16, 'fotograma RGB'));
    svg.appendChild(txt(300, 16, 'profundidad predicha (cerca → lejos)'));
    var N = 6, cell = 28, gx = 14, gy = 28, gx2 = 300;
    // depth value per cell: a scene receding to the top-right (sky far, floor near)
    var depthOf = function (r, c) { return (c * 0.6 + (5 - r) * 0.7) / 6.6; };
    var r, c;
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      // left: flat-ish RGB texture
      svg.appendChild(svgEl('rect', { x: gx + c * cell, y: gy + r * cell, width: cell - 1.5, height: cell - 1.5, fill: BLUE, opacity: (0.2 + 0.35 * ((r * 3 + c) % 4) / 4).toFixed(3) }));
      // right: depth cell, revealed as a vertical scan sweeps across
      var d = depthOf(r, c);
      var col = d < 0.4 ? WARN : (d < 0.7 ? BLUE : INK);
      var op = (0.25 + 0.6 * (1 - d)).toFixed(3); // near = brighter
      var dep = svgEl('rect', { x: gx2 + c * cell, y: gy + r * cell, width: cell - 1.5, height: cell - 1.5, fill: col, opacity: '0' });
      var reveal = Math.min(0.85, c / N);
      dep.appendChild(anim('opacity', '0;0;' + op + ';' + op, '4s', { keyTimes: '0;' + reveal.toFixed(2) + ';' + (reveal + 0.12).toFixed(2) + ';1' }));
      svg.appendChild(dep);
    }
    // the scan line sweeping left→right across the depth map
    var scan = svgEl('line', { x1: gx2, y1: gy, x2: gx2, y2: gy + N * cell, stroke: WARN, 'stroke-width': '2.5' });
    scan.appendChild(anim('x1', gx2 + ';' + (gx2 + N * cell), '4s'));
    scan.appendChild(anim('x2', gx2 + ';' + (gx2 + N * cell), '4s'));
    svg.appendChild(scan);
    // depth legend bar
    svg.appendChild(svgEl('rect', { x: 14, y: 206, width: 20, height: 10, fill: WARN }));
    svg.appendChild(txt(38, 215, 'cerca', 9));
    svg.appendChild(svgEl('rect', { x: 78, y: 206, width: 20, height: 10, fill: BLUE }));
    svg.appendChild(txt(102, 215, 'media', 9));
    svg.appendChild(svgEl('rect', { x: 138, y: 206, width: 20, height: 10, fill: INK }));
    svg.appendChild(txt(162, 215, 'lejos', 9));
    svg.appendChild(txt(14, 236, 'un fotograma RGB → una distancia por píxel, sin estéreo ni LiDAR', 9));
    host.appendChild(shell('PROFUNDIDAD MONOCULAR', 'un fotograma entra, una distancia por píxel sale', svg,
      'Un modelo de profundidad monocular mapea un único fotograma RGB a una distancia para cada píxel. Un encoder ViT congelado lee la perspectiva, la textura y los prior de escena aprendidos; un decoder ligero los re-muestrea en un mapa de profundidad denso. Las superficies cercanas brillan, las lejanas se apartan, todo desde una imagen, sin rig estéreo ni sensor de profundidad.'));
  }

  LF.register({
    'object-detection-nms': objectDetectionNms,
    'segmentation-flood': segmentationFlood,
    'cv-gan-image': ganMinimax,
    'cv-diffusion-image': diffusionDenoise,
    'nerf-rays': nerfRays,
    'clip-contrastive': clipContrastive,
    'metric-embedding': metricEmbedding,
    'depth-sweep': depthSweep
  });
})();
