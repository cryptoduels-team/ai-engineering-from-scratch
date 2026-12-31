/* figures-autoswarm5.js - animated, theme-aware figures for Phase 15
   (autonomous systems) and Phase 16 (multi-agent and swarms), fifth module.
   Loads after lesson-figures.js, registers through window.LF. No deps,
   ES5 only, SMIL animation, theme via CSS vars. Authoring: a ```figure
   block naming one of the widgets below. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  function shell(host, label, hint, svg, cap) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [hint])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, [cap])
    ]));
  }
  function txt(x, y, s, size, fill, anchor) {
    var t = svgEl('text', { x: x, y: y, 'text-anchor': anchor || 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': size || '10', fill: fill || 'var(--ink-mute,#777)' });
    t.appendChild(document.createTextNode(s));
    return t;
  }
  function anim(attr, vals, kt, dur, opts) {
    var a = { attributeName: attr, values: vals, keyTimes: kt, dur: dur + 's', repeatCount: 'indefinite' };
    if (opts) for (var k in opts) a[k] = opts[k];
    return svgEl('animate', a);
  }
  function motion(path, kp, kt, dur, begin) {
    return svgEl('animateMotion', { path: path, keyPoints: kp, keyTimes: kt, dur: dur + 's', begin: (begin || 0) + 's', repeatCount: 'indefinite', calcMode: 'linear' });
  }
  function f2(x) { return x.toFixed(3); }
  var EASE = '0.23 1 0.32 1';
  var LIN = '0 0 1 1';
  // entry: hidden until lo, spline-eases to full by lo+rise, holds to hi,
  // exits by hi+drop (keep drop < rise so exits read faster than entries)
  function appear(node, lo, rise, hi, drop, period) {
    var kt = '0;' + f2(lo) + ';' + f2(lo + rise) + ';' + f2(hi) + ';' + f2(hi + drop) + ';1';
    node.appendChild(svgEl('animate', {
      attributeName: 'opacity', values: '0;0;1;1;0;0', keyTimes: kt, dur: period + 's',
      repeatCount: 'indefinite', calcMode: 'spline',
      keySplines: LIN + ';' + EASE + ';' + LIN + ';' + LIN + ';' + LIN
    }));
  }
  // scalar attribute grows from -> to inside the loop with the same ease
  function grow(node, attr, from, to, lo, rise, period) {
    var kt = '0;' + f2(lo) + ';' + f2(lo + rise) + ';1';
    node.appendChild(svgEl('animate', {
      attributeName: attr, values: from + ';' + from + ';' + to + ';' + to, keyTimes: kt,
      dur: period + 's', repeatCount: 'indefinite', calcMode: 'spline',
      keySplines: LIN + ';' + EASE + ';' + LIN
    }));
  }

  var BP = 'var(--blueprint,#3553ff)';
  var WARN = 'var(--warn,#b8870f)';
  var SOFT = 'var(--rule-soft,#ddd)';
  var SURF = 'var(--bg-surface,#eee)';
  var MUTE = 'var(--ink-mute,#777)';

  // ── a5-scaffold-delta: one model feeds two scaffolds; the score bars land
  //    16.6 points apart with identical weights ──────────────────────────────
  function scaffoldDelta(host) {
    var W = 520, H = 250, period = 6;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var mx = 62, my = 122, sx = 205, sy = [72, 172], i;
    var names = ['SWE-agent v1', 'Cline autonomous'];
    var pct = ['43,2%', '59,8%'];
    var bw = [78, 108];
    for (i = 0; i < 2; i++) {
      svg.appendChild(svgEl('line', { x1: mx + 24, y1: my, x2: sx - 52, y2: sy[i], stroke: SOFT, 'stroke-width': '1.2' }));
    }
    for (i = 0; i < 2; i++) {
      var pkt = svgEl('circle', { r: '4', fill: BP });
      appear(pkt, 0.02 + i * 0.05, 0.04, 0.2 + i * 0.05, 0.03, period);
      pkt.appendChild(motion('M' + (mx + 24) + ',' + my + ' L' + (sx - 52) + ',' + sy[i], '0;0;1;1', '0;' + f2(0.02 + i * 0.05) + ';' + f2(0.24 + i * 0.05) + ';1', period));
      svg.appendChild(pkt);
    }
    svg.appendChild(svgEl('circle', { cx: mx, cy: my, r: '24', stroke: BP, 'stroke-width': '2', fill: SURF }));
    svg.appendChild(txt(mx, my - 2, 'mismo', '8', BP));
    svg.appendChild(txt(mx, my + 10, 'modelo', '8', BP));
    for (i = 0; i < 2; i++) {
      svg.appendChild(svgEl('rect', { x: sx - 52, y: sy[i] - 18, width: 104, height: 36, fill: SURF, stroke: (i ? WARN : MUTE), 'stroke-width': '2', rx: '3' }));
      svg.appendChild(txt(sx, sy[i] + 3, names[i], '8', i ? WARN : MUTE));
      svg.appendChild(svgEl('rect', { x: 290, y: sy[i] - 6, width: 180, height: 12, fill: SURF, stroke: SOFT, 'stroke-width': '1' }));
      var fill = svgEl('rect', { x: 290, y: sy[i] - 6, width: 0, height: 12, fill: i ? WARN : MUTE });
      grow(fill, 'width', 0, bw[i], 0.3 + i * 0.1, 0.2, period);
      svg.appendChild(fill);
      var lab = txt(290 + bw[i] + 6, sy[i] + 3, pct[i], '9', i ? WARN : MUTE, 'start');
      appear(lab, 0.5 + i * 0.1, 0.08, 0.94, 0.04, period);
      svg.appendChild(lab);
    }
    var delta = txt(380, 126, '+16,6 pts, mismos pesos', '9', BP);
    appear(delta, 0.7, 0.1, 0.93, 0.05, period);
    svg.appendChild(delta);
    svg.appendChild(txt(W / 2, H - 12, 'un modelo, dos andamiajes  ·  el bucle alrededor del modelo sostiene la estructura', '9', MUTE));
    shell(host, 'DELTA DE ANDAMIAJE', 'mismos pesos, bucle distinto', svg,
      'Claude Sonnet 4.5 puntúa 43,2% en SWE-bench Verified dentro de SWE-agent v1 y 59,8% dentro del andamiaje autónomo de Cline. Mismos pesos, 16,6 puntos de distancia. La capa de recuperación, el planificador, el sandbox y el bucle de edición-verificación alrededor del modelo ahora importan tanto como el modelo mismo.');
  }

  // ── a5-guard-sieve: prompts pass an input classifier and responses pass an
  //    output classifier; one attack is caught, an emoji-smuggled one slips ──
  function guardSieve(host) {
    var W = 520, H = 230, period = 7, y = 100;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('line', { x1: 30, y1: y, x2: 490, y2: y, stroke: SOFT, 'stroke-width': '1.2' }));
    svg.appendChild(svgEl('rect', { x: 235, y: y - 24, width: 76, height: 48, fill: SURF, stroke: MUTE, 'stroke-width': '2', rx: '3' }));
    svg.appendChild(txt(273, y + 4, 'modelo', '10', MUTE));
    var gx = [160, 372], glab = ['guardia de entrada', 'guardia de salida'], i;
    for (i = 0; i < 2; i++) {
      var g = svgEl('rect', { x: gx[i] - 9, y: y - 38, width: 18, height: 76, fill: SURF, stroke: BP, 'stroke-width': '2', rx: '3' });
      svg.appendChild(g);
      if (i === 0) {
        var hit = svgEl('rect', { x: gx[i] - 9, y: y - 38, width: 18, height: 76, fill: 'none', stroke: WARN, 'stroke-width': '2', rx: '3', opacity: '0' });
        hit.appendChild(anim('opacity', '0;0;1;1;0;0', '0;0.4;0.43;0.52;0.56;1', period));
        svg.appendChild(hit);
      }
      svg.appendChild(txt(gx[i], y - 46, glab[i], '8', BP));
      svg.appendChild(txt(gx[i], y + 52, 'S1-S14', '7', MUTE));
    }
    var safe = svgEl('circle', { r: '4.5', fill: BP });
    appear(safe, 0.02, 0.04, 0.3, 0.03, period);
    safe.appendChild(motion('M38,' + y + ' L482,' + y, '0;0;1;1', '0;0.02;0.32;1', period));
    svg.appendChild(safe);
    var bad = svgEl('rect', { x: -4.5, y: -4.5, width: 9, height: 9, fill: WARN, rx: '2' });
    var bg = svgEl('g', {});
    bg.appendChild(bad);
    appear(bg, 0.36, 0.03, 0.5, 0.03, period);
    bg.appendChild(motion('M38,' + y + ' L' + gx[0] + ',' + y + ' L' + gx[0] + ',' + (y + 58), '0;0;0.65;1;1', '0;0.36;0.44;0.52;1', period));
    svg.appendChild(bg);
    var blocked = txt(gx[0] + 34, y + 62, 'bloqueado', '8', WARN, 'start');
    appear(blocked, 0.45, 0.05, 0.56, 0.03, period);
    svg.appendChild(blocked);
    var smug = svgEl('circle', { r: '4.5', fill: 'none', stroke: MUTE, 'stroke-width': '1.6', 'stroke-dasharray': '2 2' });
    appear(smug, 0.6, 0.04, 0.93, 0.03, period);
    smug.appendChild(motion('M38,' + y + ' L482,' + y, '0;0;1;1', '0;0.6;0.94;1', period));
    svg.appendChild(smug);
    var slip = txt(440, y - 18, 'contrabandeado', '8', MUTE);
    appear(slip, 0.82, 0.06, 0.93, 0.03, period);
    svg.appendChild(slip);
    svg.appendChild(txt(W / 2, H - 12, 'clasifica la entrada, clasifica la salida  ·  los ataques a nivel de carácter aún pasan', '9', MUTE));
    shell(host, 'CRIBADO DE GUARDAS', 'clasifica en entrada, clasifica en salida', svg,
      'Llama Guard se sienta a ambos lados del modelo, clasificando entradas y salidas contra la taxonomía de peligros S1-S14 de MLCommons. El mal uso obvio se captura barato. Pero Huang et al. 2025 midieron el contrabando de emojis con 100% de éxito de ataque en seis sistemas de guardia: los clasificadores son una capa, no una solución.');
  }

  // ── a5-rsp-ladder: a capability gauge rises toward the AI R&D-4 threshold
  //    while the v3.0 policy splits commitments into two tiers ───────────────
  function rspLadder(host) {
    var W = 520, H = 250, period = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var gx = 100, top = 50, bot = 205;
    svg.appendChild(svgEl('rect', { x: gx - 17, y: top, width: 34, height: bot - top, fill: SURF, stroke: SOFT, 'stroke-width': '1.2' }));
    var fill = svgEl('rect', { x: gx - 17, y: bot, width: 34, height: 0, fill: BP, opacity: '0.55' });
    grow(fill, 'height', 0, 108, 0.05, 0.35, period);
    grow(fill, 'y', bot, bot - 108, 0.05, 0.35, period);
    svg.appendChild(fill);
    var th = svgEl('line', { x1: gx - 26, y1: 74, x2: gx + 26, y2: 74, stroke: WARN, 'stroke-width': '2', 'stroke-dasharray': '5 3' });
    th.appendChild(anim('opacity', '1;1;0.35;1;0.35;1;1', '0;0.45;0.52;0.6;0.68;0.76;1', period));
    svg.appendChild(th);
    svg.appendChild(txt(gx + 32, 78, 'AI R&D-4', '9', WARN, 'start'));
    var mark = txt(gx + 32, 101, 'Opus 4.6 hoy', '8', BP, 'start');
    appear(mark, 0.42, 0.08, 0.95, 0.04, period);
    svg.appendChild(mark);
    svg.appendChild(txt(gx, bot + 16, 'capacidad', '8', MUTE));
    var cx = 330;
    svg.appendChild(svgEl('rect', { x: cx - 80, y: 58, width: 160, height: 52, fill: SURF, stroke: BP, 'stroke-width': '2', rx: '3' }));
    svg.appendChild(txt(cx, 78, 'unilateral', '9', BP));
    svg.appendChild(txt(cx, 94, 'compuertas de entrenamiento + despliegue', '7', MUTE));
    svg.appendChild(svgEl('rect', { x: cx - 80, y: 122, width: 160, height: 52, fill: 'none', stroke: MUTE, 'stroke-width': '1.6', 'stroke-dasharray': '5 3', rx: '3' }));
    svg.appendChild(txt(cx, 142, 'recomendación de la industria', '8', MUTE));
    svg.appendChild(txt(cx, 158, 'RAND SL-4 security', '7', MUTE));
    var pg = svgEl('g', {});
    pg.appendChild(svgEl('rect', { x: cx - 58, y: 186, width: 116, height: 24, fill: SURF, stroke: MUTE, 'stroke-width': '1.4', rx: '3' }));
    pg.appendChild(txt(cx, 202, 'cláusula de pausa (v2)', '8', MUTE));
    pg.appendChild(svgEl('line', { x1: cx - 52, y1: 198, x2: cx + 52, y2: 198, stroke: WARN, 'stroke-width': '1.8' }));
    appear(pg, 0.55, 0.08, 0.82, 0.04, period);
    svg.appendChild(pg);
    var drop = txt(cx, 226, 'eliminada en v3.0', '8', WARN);
    appear(drop, 0.66, 0.06, 0.94, 0.03, period);
    svg.appendChild(drop);
    svg.appendChild(txt(gx, 40, 'medidor', '8', MUTE));
    svg.appendChild(txt(cx, 46, 'compromisos de dos niveles', '8', MUTE));
    shell(host, 'RSP v3.0', 'medidor vs umbral', svg,
      'RSP v3.0 nombra AI R&D-4 como el próximo umbral: un modelo que podría automatizar una fracción sustancial de la investigación de IA a costo competitivo. Claude Opus 4.6 se sitúa por debajo, aunque Anthropic concede que descartarlo con confianza se está volviendo difícil. Los compromisos ahora se dividen en acciones unilaterales y recomendaciones de la industria, y la cláusula de pausa de 2023 desapareció; SaferAI bajó la puntuación de la política de 2,2 a 1,9.');
  }

  // ── a5-tracked-vs-research: two lanes for the same capability; the Tracked
  //    lane passes reports and a review gate, the Research lane is only watched ─
  function trackedVsResearch(host) {
    var W = 520, H = 250, period = 7;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var ty = 82, ry = 178;
    svg.appendChild(svgEl('line', { x1: 40, y1: ty, x2: 480, y2: ty, stroke: SOFT, 'stroke-width': '1.2' }));
    svg.appendChild(svgEl('line', { x1: 40, y1: ry, x2: 480, y2: ry, stroke: SOFT, 'stroke-width': '1.2' }));
    svg.appendChild(txt(42, ty - 30, 'RASTREADO', '9', BP, 'start'));
    svg.appendChild(txt(42, ry - 30, 'INVESTIGACIÓN', '9', MUTE, 'start'));
    svg.appendChild(svgEl('rect', { x: 162, y: ty - 36, width: 92, height: 48, fill: SURF, stroke: BP, 'stroke-width': '2', rx: '3' }));
    svg.appendChild(txt(208, ty - 20, 'capacidad +', '8', BP));
    svg.appendChild(txt(208, ty - 9, 'reportes de salvaguardas', '7', MUTE));
    svg.appendChild(svgEl('rect', { x: 292, y: ty - 36, width: 56, height: 48, fill: SURF, stroke: BP, 'stroke-width': '2', rx: '3' }));
    svg.appendChild(txt(320, ty - 14, 'SAG', '9', BP));
    var gate = svgEl('line', { x1: 388, y1: ty - 18, x2: 388, y2: ty + 18, stroke: WARN, 'stroke-width': '3' });
    gate.appendChild(anim('opacity', '1;1;0;0;1', '0;0.5;0.56;0.94;1', period));
    svg.appendChild(gate);
    var open = txt(388, ty - 26, 'se abre la compuerta', '7', WARN);
    appear(open, 0.52, 0.05, 0.9, 0.04, period);
    svg.appendChild(open);
    var tc = svgEl('circle', { r: '5', fill: BP });
    appear(tc, 0.02, 0.04, 0.9, 0.04, period);
    tc.appendChild(motion('M48,' + ty + ' L472,' + ty, '0;0;0.34;0.34;0.6;0.6;1;1', '0;0.02;0.2;0.32;0.42;0.55;0.88;1', period));
    svg.appendChild(tc);
    svg.appendChild(svgEl('circle', { cx: 300, cy: ry, r: '13', fill: 'none', stroke: MUTE, 'stroke-width': '1.6' }));
    var eye = svgEl('circle', { cx: 300, cy: ry, r: '4', fill: MUTE });
    eye.appendChild(anim('r', '4;4;5.5;4;4', '0;0.5;0.58;0.66;1', period));
    svg.appendChild(eye);
    svg.appendChild(txt(300, ry + 28, 'observado', '7', MUTE));
    var rc = svgEl('circle', { r: '5', fill: MUTE });
    appear(rc, 0.38, 0.04, 0.9, 0.04, period);
    rc.appendChild(motion('M48,' + ry + ' L472,' + ry, '0;0;1;1', '0;0.38;0.88;1', period));
    svg.appendChild(rc);
    var nt = txt(420, ry - 12, 'sin disparador automático', '7', MUTE);
    appear(nt, 0.72, 0.06, 0.92, 0.04, period);
    svg.appendChild(nt);
    svg.appendChild(txt(W / 2, H - 12, 'misma capacidad, dos categorías  ·  el carril en que vive decide si se le pone compuerta o se le observa', '8.5', MUTE));
    shell(host, 'RASTREADO vs INVESTIGACIÓN', 'con compuerta u observado', svg,
      'Preparedness v2 de OpenAI divide las categorías en dos. Las Tracked Categories disparan Capabilities and Safeguards Reports revisados por el Safety Advisory Group antes del despliegue. Las Research Categories, incluida la autonomía de largo alcance y el sandbagging, se monitorean solo con mitigaciones potenciales. DeepMind FSF v3 hace lo mismo al plegar la autonomía dentro de sus dominios de ML R&D y Cyber.');
  }

  // ── a5-horizon-fit: task dots scatter on a log-time axis, a logistic curve
  //    draws through them, and the 50% crossing pins the time horizon ────────
  function horizonFit(host) {
    var W = 520, H = 250, period = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('line', { x1: 70, y1: 195, x2: 470, y2: 195, stroke: MUTE, 'stroke-width': '1.4' }));
    svg.appendChild(svgEl('line', { x1: 70, y1: 195, x2: 70, y2: 40, stroke: MUTE, 'stroke-width': '1.4' }));
    svg.appendChild(txt(70, 212, '1 min', '8', MUTE));
    svg.appendChild(txt(270, 212, '1 h', '8', MUTE));
    svg.appendChild(txt(455, 212, '8 h+', '8', MUTE));
    svg.appendChild(txt(58, 58, '1,0', '8', MUTE, 'end'));
    svg.appendChild(txt(58, 125, '0,5', '8', MUTE, 'end'));
    svg.appendChild(txt(58, 196, '0,0', '8', MUTE, 'end'));
    svg.appendChild(txt(40, 32, 'P(éxito)', '8', MUTE, 'start'));
    var dx = [95, 140, 185, 240, 300, 360, 430];
    var dy = [60, 66, 80, 108, 152, 172, 182];
    var ok = [1, 1, 1, 1, 0, 0, 0], i;
    for (i = 0; i < 7; i++) {
      var d = svgEl('circle', { cx: dx[i], cy: dy[i], r: '4.5', fill: ok[i] ? BP : 'none', stroke: ok[i] ? 'none' : MUTE, 'stroke-width': '1.6' });
      appear(d, 0.03 + i * 0.03, 0.04, 0.95, 0.04, period);
      d.appendChild(anim('r', '4.3;4.3;4.8;4.5;4.5', '0;' + f2(0.03 + i * 0.03) + ';' + f2(0.08 + i * 0.03) + ';' + f2(0.12 + i * 0.03) + ';1', period));
      svg.appendChild(d);
    }
    var curve = svgEl('path', {
      d: 'M80,56 C170,58 210,74 268,120 C320,162 380,180 460,184',
      fill: 'none', stroke: BP, 'stroke-width': '2', pathLength: '100',
      'stroke-dasharray': '100', 'stroke-dashoffset': '100'
    });
    curve.appendChild(svgEl('animate', {
      attributeName: 'stroke-dashoffset', values: '100;100;0;0', keyTimes: '0;0.28;0.55;1',
      dur: period + 's', repeatCount: 'indefinite', calcMode: 'spline',
      keySplines: LIN + ';' + EASE + ';' + LIN
    }));
    svg.appendChild(curve);
    var hl = svgEl('line', { x1: 70, y1: 121, x2: 270, y2: 121, stroke: WARN, 'stroke-width': '1.4', 'stroke-dasharray': '4 3' });
    appear(hl, 0.58, 0.06, 0.95, 0.04, period);
    svg.appendChild(hl);
    var vl = svgEl('line', { x1: 270, y1: 121, x2: 270, y2: 195, stroke: WARN, 'stroke-width': '1.4', 'stroke-dasharray': '4 3' });
    appear(vl, 0.64, 0.06, 0.95, 0.04, period);
    svg.appendChild(vl);
    var hp = svgEl('circle', { cx: 270, cy: 121, r: '5.5', fill: WARN });
    appear(hp, 0.62, 0.05, 0.95, 0.04, period);
    hp.appendChild(anim('r', '5.2;5.2;6;5.5;5.5', '0;0.62;0.68;0.74;1', period));
    svg.appendChild(hp);
    var lab = txt(282, 140, 'horizonte temporal', '9', WARN, 'start');
    appear(lab, 0.7, 0.06, 0.95, 0.04, period);
    svg.appendChild(lab);
    shell(host, 'AJUSTE DE HORIZONTE TEMPORAL', 'logística a través de las tareas', svg,
      'METR ejecuta un modelo a través de tareas HCAST, RE-Bench y SWAA que abarcan de minutos a horas de tiempo experto, luego ajusta una curva logística a la probabilidad de éxito versus el logaritmo del tiempo experto de completación. El cruce del 50% es el horizonte temporal. Es una cota superior idealizada medida sin consecuencias reales, no una predicción de despliegue.');
  }

  // ── a5-four-risks: the CAIS quadrants light in sequence; organizational
  //    risk holds the highlight because it is the one practitioners control ──
  function fourRisks(host) {
    var W = 520, H = 250, period = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var qx = [113, 293], qy = [46, 128], names = ['uso malicioso', 'carreras de IA', 'riesgos organizacionales', 'IAS descontroladas'];
    var i;
    for (i = 0; i < 4; i++) {
      var x = qx[i % 2], y = qy[i < 2 ? 0 : 1];
      svg.appendChild(svgEl('rect', { x: x, y: y, width: 164, height: 70, fill: SURF, stroke: SOFT, 'stroke-width': '1.4', rx: '3' }));
      svg.appendChild(txt(x + 82, y + (i === 2 ? 22 : 40), names[i], '9', i === 2 ? WARN : 'var(--ink-soft,#555)'));
      var hi = svgEl('rect', { x: x, y: y, width: 164, height: 70, fill: 'none', stroke: i === 2 ? WARN : BP, 'stroke-width': '2.5', rx: '3' });
      if (i === 2) appear(hi, 0.28, 0.06, 0.94, 0.04, period);
      else appear(hi, 0.04 + i * 0.12, 0.05, 0.14 + i * 0.12, 0.03, period);
      svg.appendChild(hi);
    }
    var chips = ['cultura de seguridad', 'auditorías rigurosas', 'infosec'];
    for (i = 0; i < 3; i++) {
      var c = txt(qx[0] + 82, qy[1] + 38 + i * 13, chips[i], '7.5', MUTE);
      appear(c, 0.48 + i * 0.05, 0.06, 0.93, 0.04, period);
      svg.appendChild(c);
    }
    svg.appendChild(txt(W / 2, H - 24, 'cuatro clases de riesgo a escala societal  ·  una de ellas está bajo tu control', '9', MUTE));
    shell(host, 'CUATRO RIESGOS', 'la taxonomía CAIS', svg,
      'El marco CAIS agrupa el riesgo catastrófico de la IA en uso malicioso, carreras de IA, riesgos organizacionales y IAS descontroladas. Las categorías se solapan: una IA descontrolada lanzada por un laboratorio que cambió auditorías por velocidad en una carrera es las cuatro a la vez. El riesgo organizacional es el cuadrante sobre el que un profesional puede actuar de verdad, y por eso sostiene el destaque.');
  }

  // ── a5-primitive-radar: agent, handoff, shared state, orchestrator as four
  //    axes; each framework is a different shape on the same radar ───────────
  function primitiveRadar(host) {
    var W = 520, H = 260, period = 9;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var cx = 260, cy = 122;
    svg.appendChild(svgEl('line', { x1: cx, y1: cy - 82, x2: cx, y2: cy + 82, stroke: SOFT, 'stroke-width': '1.2' }));
    svg.appendChild(svgEl('line', { x1: cx - 145, y1: cy, x2: cx + 145, y2: cy, stroke: SOFT, 'stroke-width': '1.2' }));
    svg.appendChild(txt(cx, cy - 90, 'agente', '9', MUTE));
    svg.appendChild(txt(cx + 152, cy + 3, 'handoff', '9', MUTE, 'start'));
    svg.appendChild(txt(cx, cy + 98, 'estado compartido', '9', MUTE));
    svg.appendChild(txt(cx - 152, cy + 3, 'orquestador', '9', MUTE, 'end'));
    function pts(t) {
      return cx + ',' + (cy - 82 * t[0]) + ' ' + (cx + 145 * t[1]) + ',' + cy + ' ' +
        cx + ',' + (cy + 82 * t[2]) + ' ' + (cx - 145 * t[3]) + ',' + cy;
    }
    var shapes = [
      { n: 'OpenAI Swarm', t: [0.9, 0.9, 0.22, 0.18], c: BP },
      { n: 'LangGraph', t: [0.5, 0.6, 0.9, 0.95], c: WARN },
      { n: 'CrewAI', t: [0.85, 0.4, 0.5, 0.75], c: MUTE }
    ];
    var i;
    for (i = 0; i < 3; i++) {
      var poly = svgEl('polygon', { points: pts(shapes[i].t), fill: 'none', stroke: shapes[i].c, 'stroke-width': '2' });
      appear(poly, 0.02 + i * 0.33, 0.06, 0.27 + i * 0.33, 0.03, period);
      svg.appendChild(poly);
      var nm = txt(cx, H - 22, shapes[i].n, '10', shapes[i].c);
      appear(nm, 0.02 + i * 0.33, 0.06, 0.27 + i * 0.33, 0.03, period);
      svg.appendChild(nm);
    }
    svg.appendChild(svgEl('circle', { cx: cx, cy: cy, r: '3.5', fill: 'var(--ink,#1a1a1a)' }));
    shell(host, 'RADAR DE PRIMITIVAS', 'cuatro ejes, todo framework', svg,
      'Agente, handoff, estado compartido, orquestador: cuatro primitivas abarcan todo el espacio de diseño. OpenAI Swarm se apoya en agentes más handoffs y deja el estado al invocador. LangGraph pone peso en el StateGraph y un orquestador de grafo determinista. CrewAI se apoya en agentes con roles pesados y un proceso gerente. Cada nueva versión de framework es otra forma en el mismo radar.');
  }

  // ── a5-og-narrator: an LLM alone closes few deals; splitting a deterministic
  //    offer generator from an LLM narrator triples the deal rate ────────────
  function ogNarrator(host) {
    var W = 520, H = 250, period = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var y1 = 70, y2 = 165;
    svg.appendChild(txt(42, y1 - 44, 'LLM SOLO', '8', MUTE, 'start'));
    svg.appendChild(svgEl('line', { x1: 40, y1: y1, x2: 330, y2: y1, stroke: SOFT, 'stroke-width': '1.2' }));
    svg.appendChild(svgEl('rect', { x: 140, y: y1 - 36, width: 100, height: 48, fill: SURF, stroke: MUTE, 'stroke-width': '2', rx: '3' }));
    svg.appendChild(txt(190, y1 - 20, 'el LLM decide', '8', MUTE));
    svg.appendChild(txt(190, y1 - 9, 'y narra', '7', MUTE));
    var p1 = svgEl('circle', { r: '4.5', fill: MUTE });
    appear(p1, 0.02, 0.04, 0.32, 0.03, period);
    p1.appendChild(motion('M46,' + y1 + ' L324,' + y1, '0;0;1;1', '0;0.02;0.33;1', period));
    svg.appendChild(p1);
    svg.appendChild(txt(42, y2 - 44, 'OG-NARRATOR', '8', BP, 'start'));
    svg.appendChild(svgEl('line', { x1: 40, y1: y2, x2: 330, y2: y2, stroke: SOFT, 'stroke-width': '1.2' }));
    svg.appendChild(svgEl('rect', { x: 96, y: y2 - 36, width: 88, height: 48, fill: SURF, stroke: BP, 'stroke-width': '2', rx: '3' }));
    svg.appendChild(txt(140, y2 - 20, 'generador de ofertas', '7.5', BP));
    svg.appendChild(txt(140, y2 - 9, 'determinista', '7', MUTE));
    svg.appendChild(svgEl('rect', { x: 208, y: y2 - 36, width: 88, height: 48, fill: SURF, stroke: WARN, 'stroke-width': '2', rx: '3' }));
    svg.appendChild(txt(252, y2 - 20, 'narrador LLM', '7.5', WARN));
    svg.appendChild(txt(252, y2 - 9, 'solo palabras', '7', MUTE));
    var p2 = svgEl('circle', { r: '4.5', fill: BP });
    appear(p2, 0.4, 0.04, 0.78, 0.03, period);
    p2.appendChild(motion('M46,' + y2 + ' L324,' + y2, '0;0;0.33;0.33;0.72;0.72;1;1', '0;0.4;0.5;0.55;0.62;0.67;0.76;1', period));
    svg.appendChild(p2);
    svg.appendChild(svgEl('rect', { x: 360, y: y1 - 7, width: 110, height: 14, fill: SURF, stroke: SOFT, 'stroke-width': '1' }));
    var b1 = svgEl('rect', { x: 360, y: y1 - 7, width: 0, height: 14, fill: MUTE });
    grow(b1, 'width', 0, 29, 0.3, 0.14, period);
    svg.appendChild(b1);
    svg.appendChild(txt(415, y1 + 24, '26,7% de acuerdos', '8', MUTE));
    svg.appendChild(svgEl('rect', { x: 360, y: y2 - 7, width: 110, height: 14, fill: SURF, stroke: SOFT, 'stroke-width': '1' }));
    var b2 = svgEl('rect', { x: 360, y: y2 - 7, width: 0, height: 14, fill: BP });
    grow(b2, 'width', 0, 98, 0.76, 0.16, period);
    svg.appendChild(b2);
    svg.appendChild(txt(415, y2 + 24, '88,9% de acuerdos', '8', BP));
    svg.appendChild(txt(W / 2, H - 12, 'decide el número, luego narralo  ·  desacoplar el mecanismo del lenguaje gana', '8.5', MUTE));
    shell(host, 'OG-NARRATOR', 'números, luego palabras', svg,
      'Los LLMs confunden decidir una oferta con narrarla, y cierran solo el 26,7% de las negociaciones fuertemente parametrizadas; la escala no lo arregla. OG-Narrator separa las dos cosas: un generador de ofertas determinista calcula cada movimiento numérico y el LLM solo escribe el mensaje acompañante. La tasa de acuerdos salta a 88,9%, en eco de Contract Net: mantén el mecanismo separado de la capa de comunicación.');
  }

  // ── a5-memory-reflection: observations stack into a stream, a reflection
  //    synthesizes from them and drops back in as a new retrievable memory ────
  function memoryReflection(host) {
    var W = 520, H = 250, period = 9;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var sx = 70, ey = [196, 170, 144, 118, 92], i;
    svg.appendChild(txt(sx + 60, 44, 'flujo de memoria', '8', MUTE));
    for (i = 0; i < 5; i++) {
      var g = svgEl('g', {});
      g.appendChild(svgEl('rect', { x: sx, y: ey[i], width: 120, height: 20, fill: SURF, stroke: SOFT, 'stroke-width': '1.2', rx: '2' }));
      g.appendChild(txt(sx + 60, ey[i] + 13, 'observación', '7.5', 'var(--ink-soft,#555)'));
      appear(g, 0.03 + i * 0.055, 0.05, 0.96, 0.03, period);
      svg.appendChild(g);
    }
    var rx = 350, ry = 105;
    for (i = 2; i < 5; i++) {
      var ln = svgEl('line', { x1: sx + 120, y1: ey[i] + 10, x2: rx - 56, y2: ry, stroke: BP, 'stroke-width': '1.2', 'stroke-dasharray': '3 3' });
      appear(ln, 0.38 + (i - 2) * 0.03, 0.05, 0.62, 0.03, period);
      svg.appendChild(ln);
    }
    var refl = svgEl('g', {});
    var ell = svgEl('ellipse', { cx: rx, cy: ry, rx: '56', ry: '30', fill: SURF, stroke: WARN, 'stroke-width': '2' });
    refl.appendChild(ell);
    refl.appendChild(txt(rx, ry - 2, 'reflexión', '9', WARN));
    refl.appendChild(txt(rx, ry + 12, 'síntesis de orden superior', '6.5', MUTE));
    appear(refl, 0.46, 0.06, 0.96, 0.03, period);
    ell.appendChild(anim('rx', '53;53;57;56;56', '0;0.46;0.52;0.58;1', period));
    svg.appendChild(refl);
    var back = svgEl('path', { d: 'M' + (rx - 50) + ',' + (ry - 22) + ' Q250,40 ' + (sx + 120) + ',62', fill: 'none', stroke: WARN, 'stroke-width': '1.4', 'stroke-dasharray': '4 3' });
    appear(back, 0.6, 0.05, 0.96, 0.03, period);
    svg.appendChild(back);
    var ne = svgEl('g', {});
    ne.appendChild(svgEl('rect', { x: sx, y: 56, width: 120, height: 20, fill: SURF, stroke: WARN, 'stroke-width': '1.6', rx: '2' }));
    ne.appendChild(txt(sx + 60, 69, 'reflexión', '7.5', WARN));
    appear(ne, 0.66, 0.06, 0.96, 0.03, period);
    svg.appendChild(ne);
    var pl = svgEl('g', {});
    pl.appendChild(svgEl('rect', { x: rx - 46, y: 172, width: 92, height: 34, fill: SURF, stroke: BP, 'stroke-width': '2', rx: '3' }));
    pl.appendChild(txt(rx, 186, 'plan', '9', BP));
    pl.appendChild(txt(rx, 199, 'día, hora, acción', '6.5', MUTE));
    appear(pl, 0.78, 0.06, 0.96, 0.03, period);
    svg.appendChild(pl);
    var pln = svgEl('line', { x1: rx, y1: ry + 32, x2: rx, y2: 170, stroke: BP, 'stroke-width': '1.4' });
    appear(pln, 0.74, 0.05, 0.96, 0.03, period);
    svg.appendChild(pln);
    svg.appendChild(txt(W / 2, H - 12, 'observar, reflexionar, planificar  ·  las reflexiones reingresan al flujo y se recuperan como cualquier memoria', '8.5', MUTE));
    shell(host, 'BUCLE DEL AGENTE GENERATIVO', 'flujo, reflexionar, planificar', svg,
      'Los agentes de Smallville mantienen un flujo de memoria de solo adición puntuado por recencia, importancia y relevancia. Periódicamente el agente sintetiza memorias recientes en una reflexión, que vuelve al flujo y alimenta planes de arriba abajo desde el nivel de día hasta el nivel de acción. Elimina cualquiera de las tres y baja la verosimilitud: este bucle es lo que permitió que una idea de fiesta sembrada se propagara por 24 agentes no guionizados.');
  }

  // ── a5-retry-cascade: one payment failure fans out into multiplying retries
  //    downstream until a circuit breaker cuts the storm ─────────────────────
  function retryCascade(host) {
    var W = 520, H = 250, period = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var bx = [90, 250, 410], by = 100, names = ['pagos', 'órdenes', 'inventario'], i;
    svg.appendChild(svgEl('line', { x1: bx[0], y1: by, x2: bx[2], y2: by, stroke: SOFT, 'stroke-width': '1.2' }));
    for (i = 0; i < 3; i++) {
      svg.appendChild(svgEl('rect', { x: bx[i] - 40, y: by - 20, width: 80, height: 40, fill: SURF, stroke: i === 0 ? WARN : BP, 'stroke-width': '2', rx: '3' }));
      svg.appendChild(txt(bx[i], by + 4, names[i], '9', i === 0 ? WARN : BP));
    }
    var fail = txt(bx[0], by - 30, 'falla', '9', WARN);
    appear(fail, 0.03, 0.04, 0.5, 0.03, period);
    svg.appendChild(fail);
    for (i = 0; i < 2; i++) {
      var r1 = svgEl('circle', { r: '4', fill: WARN });
      appear(r1, 0.08 + i * 0.04, 0.03, 0.24 + i * 0.04, 0.03, period);
      r1.appendChild(motion('M' + (bx[0] + 42) + ',' + by + ' L' + (bx[1] - 42) + ',' + by, '0;0;1;1', '0;' + f2(0.08 + i * 0.04) + ';' + f2(0.26 + i * 0.04) + ';1', period));
      svg.appendChild(r1);
    }
    for (i = 0; i < 4; i++) {
      var r2 = svgEl('circle', { r: '4', fill: WARN });
      appear(r2, 0.24 + i * 0.035, 0.03, 0.42 + i * 0.035, 0.03, period);
      r2.appendChild(motion('M' + (bx[1] + 42) + ',' + by + ' L' + (bx[2] - 42) + ',' + by, '0;0;1;1', '0;' + f2(0.24 + i * 0.035) + ';' + f2(0.44 + i * 0.035) + ';1', period));
      svg.appendChild(r2);
    }
    svg.appendChild(svgEl('rect', { x: bx[2] - 40, y: 140, width: 80, height: 10, fill: SURF, stroke: SOFT, 'stroke-width': '1' }));
    var load = svgEl('rect', { x: bx[2] - 40, y: 140, width: 6, height: 10, fill: WARN });
    grow(load, 'width', 6, 80, 0.28, 0.24, period);
    svg.appendChild(load);
    var tenx = txt(bx[2], 168, 'carga 10x', '8', WARN);
    appear(tenx, 0.46, 0.05, 0.94, 0.03, period);
    svg.appendChild(tenx);
    var brk = svgEl('line', { x1: 330, y1: by - 26, x2: 330, y2: by + 26, stroke: WARN, 'stroke-width': '3' });
    appear(brk, 0.56, 0.05, 0.96, 0.03, period);
    svg.appendChild(brk);
    var bl = txt(330, by - 34, 'circuit breaker', '8', WARN);
    appear(bl, 0.6, 0.05, 0.94, 0.03, period);
    svg.appendChild(bl);
    var late = svgEl('circle', { r: '4', fill: MUTE });
    appear(late, 0.68, 0.03, 0.8, 0.02, period);
    late.appendChild(motion('M' + (bx[1] + 42) + ',' + by + ' L326,' + by, '0;0;1;1', '0;0.68;0.8;1', period));
    svg.appendChild(late);
    svg.appendChild(txt(W / 2, H - 12, '1 falla, 2 reintentos, 4 reintentos  ·  los fallos de coordinación son el 36,9% de las trazas MAST', '8.5', MUTE));
    shell(host, 'CASCADA DE REINTENTOS', 'la tormenta y el circuit breaker', svg,
      'MAST sitúa los fallos de coordinación en el 36,94% de 1642 trazas de ejecución multiagente, y la tormenta de reintentos es la cascada canónica: una falla de pago dispara reintentos de órdenes, cada reintento de orden dispara reintentos de inventario, y el servicio de inventario ve carga 10x en segundos. Un circuit breaker entre niveles es la mitigación que convierte una cadena amplificante de vuelta en una sola falla contenida.');
  }

  // ── a5-bench-gap: the same frontier model as two columns, tall on Verified
  //    and short on Pro; the dashed line makes the gap visible ───────────────
  function benchGap(host) {
    var W = 520, H = 260, period = 7;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var base = 200;
    svg.appendChild(svgEl('line', { x1: 90, y1: base, x2: 430, y2: base, stroke: MUTE, 'stroke-width': '1.4' }));
    var vh = 127, ph = 39, vx = 150, px = 320, cw = 70;
    svg.appendChild(svgEl('rect', { x: vx, y: base - vh, width: cw, height: vh, fill: 'none', stroke: SOFT, 'stroke-width': '1' }));
    var vc = svgEl('rect', { x: vx, y: base, width: cw, height: 0, fill: BP });
    grow(vc, 'height', 0, vh, 0.05, 0.22, period);
    grow(vc, 'y', base, base - vh, 0.05, 0.22, period);
    svg.appendChild(vc);
    var vl = txt(vx + cw / 2, base - vh - 10, '70-80%', '10', BP);
    appear(vl, 0.24, 0.06, 0.95, 0.04, period);
    svg.appendChild(vl);
    svg.appendChild(svgEl('rect', { x: px, y: base - ph, width: cw, height: ph, fill: 'none', stroke: SOFT, 'stroke-width': '1' }));
    var pc = svgEl('rect', { x: px, y: base, width: cw, height: 0, fill: WARN });
    grow(pc, 'height', 0, ph, 0.35, 0.18, period);
    grow(pc, 'y', base, base - ph, 0.35, 0.18, period);
    svg.appendChild(pc);
    var pl = txt(px + cw / 2, base - ph - 10, '~23%', '10', WARN);
    appear(pl, 0.5, 0.06, 0.95, 0.04, period);
    svg.appendChild(pl);
    svg.appendChild(txt(vx + cw / 2, base + 16, 'SWE-bench Verified', '8', MUTE));
    svg.appendChild(txt(px + cw / 2, base + 16, 'SWE-bench Pro', '8', MUTE));
    svg.appendChild(txt(px + cw / 2, base + 29, 'tareas de 10+ líneas', '7', MUTE));
    var dash = svgEl('line', { x1: vx + cw, y1: base - vh, x2: px + cw, y2: base - vh, stroke: BP, 'stroke-width': '1.2', 'stroke-dasharray': '4 3' });
    appear(dash, 0.56, 0.06, 0.95, 0.04, period);
    svg.appendChild(dash);
    var gap = svgEl('line', { x1: px + cw + 12, y1: base - vh, x2: px + cw + 12, y2: base - ph, stroke: WARN, 'stroke-width': '1.4' });
    appear(gap, 0.62, 0.06, 0.95, 0.04, period);
    svg.appendChild(gap);
    var gl = txt(px + cw + 20, base - (vh + ph) / 2, 'brecha de generalización', '8', WARN, 'start');
    appear(gl, 0.68, 0.06, 0.95, 0.04, period);
    svg.appendChild(gl);
    svg.appendChild(txt(W / 2, H - 12, 'mismo modelo, dos distribuciones de tareas  ·  aprobar Verified no es evidencia de generalización', '8.5', MUTE));
    shell(host, 'BRECHA DE BENCHMARK', 'Verified vs Pro', svg,
      'Los modelos frontera puntúan 70%+ en SWE-bench Verified y alrededor de 23% en SWE-bench Pro, cuyos 1865 problemas requieren cambios de 10+ líneas en 41 repos. Verified está cerca de la saturación, parcialmente contaminado, y relleno por una cola fácil de tareas de una o dos líneas. Pro es la comprobación de realidad sin contaminación: lee cualquier afirmación de leaderboard contra ambas columnas.');
  }

  // ── a5-orchestrator-scale: a lead agent spawns 1, then 3, then 10+ subagents
  //    as query complexity rises, and the token meter pays for it ────────────
  function orchestratorScale(host) {
    var W = 520, H = 260, period = 9;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var cx = 260, cy = 110, i;
    var win = [[0.02, 0.3], [0.35, 0.63], [0.68, 0.96]];
    var phases = ['consulta simple: 1 subagente', 'media: 3 subagentes', 'investigación compleja: 10+ subagentes'];
    function dot(ang, r, w, stag) {
      var x = cx + r * Math.cos(ang), y = cy + r * Math.sin(ang);
      var d = svgEl('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: '6', fill: SURF, stroke: BP, 'stroke-width': '1.8' });
      appear(d, w[0] + stag, 0.04, w[1], 0.025, period);
      d.appendChild(anim('r', '5.7;5.7;6.3;6;6', '0;' + f2(w[0] + stag) + ';' + f2(w[0] + stag + 0.05) + ';' + f2(w[0] + stag + 0.09) + ';1', period));
      svg.appendChild(d);
    }
    dot(-Math.PI / 2, 55, win[0], 0);
    for (i = 0; i < 3; i++) dot(-Math.PI / 2 + i * 2.09, 68, win[1], i * 0.025);
    for (i = 0; i < 8; i++) dot(i * Math.PI / 4, 88, win[2], i * 0.02);
    svg.appendChild(svgEl('circle', { cx: cx, cy: cy, r: '32', fill: SURF, stroke: BP, 'stroke-width': '2.5' }));
    svg.appendChild(txt(cx, cy - 7, 'líder', '9', BP));
    svg.appendChild(txt(cx, cy + 5, 'planifica +', '7', MUTE));
    svg.appendChild(txt(cx, cy + 15, 'sintetiza', '7', MUTE));
    for (i = 0; i < 3; i++) {
      var pt = txt(cx, 226, phases[i], '9', i === 2 ? WARN : BP);
      appear(pt, win[i][0], 0.05, win[i][1], 0.025, period);
      svg.appendChild(pt);
    }
    svg.appendChild(svgEl('rect', { x: 400, y: 46, width: 80, height: 10, fill: SURF, stroke: SOFT, 'stroke-width': '1' }));
    var tk = svgEl('rect', { x: 400, y: 46, width: 5, height: 10, fill: WARN });
    tk.appendChild(anim('width', '5;5;14;14;32;32;80;80', '0;0.05;0.28;0.38;0.6;0.7;0.94;1', period));
    svg.appendChild(tk);
    svg.appendChild(txt(440, 70, '15x tokens', '8', WARN));
    svg.appendChild(txt(W / 2, H - 12, 'escala el esfuerzo a la complejidad de la consulta  ·  cada subagente compra una ventana de contexto fresca', '8.5', MUTE));
    shell(host, 'ESCALA DEL ORQUESTADOR', 'spawn para igualar la consulta', svg,
      'El sistema Research de Anthropic escala el esfuerzo a la complejidad de la consulta: un agente con unas pocas llamadas a herramientas para búsquedas simples, tres para consultas medias, diez o más subagentes paralelos para investigación compleja. Superó a Opus 4 de agente único por 90,2%, el uso de tokens por sí solo explicó el 80% de la varianza de BrowseComp, y la factura son 15x tokens por consulta más despliegues rainbow para los agentes de larga duración.');
  }

  LF.register({
    'a5-scaffold-delta': scaffoldDelta,
    'a5-guard-sieve': guardSieve,
    'a5-rsp-ladder': rspLadder,
    'a5-tracked-vs-research': trackedVsResearch,
    'a5-horizon-fit': horizonFit,
    'a5-four-risks': fourRisks,
    'a5-primitive-radar': primitiveRadar,
    'a5-og-narrator': ogNarrator,
    'a5-memory-reflection': memoryReflection,
    'a5-retry-cascade': retryCascade,
    'a5-bench-gap': benchGap,
    'a5-orchestrator-scale': orchestratorScale
  });
})();
