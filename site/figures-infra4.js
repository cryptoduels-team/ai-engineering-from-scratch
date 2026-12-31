/* figures-infra4.js - animated lesson figures for Phase 17 (Infrastructure and
   Production): managed platforms, observability wiring, canary rollout,
   AI SRE, chaos guardrails, secrets rotation, compliance mapping, FinOps.
   Loads after lesson-figures.js, registers through window.LF. SMIL motion
   only - no JS loops, no rAF. ES5, no deps, theme via CSS vars. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

  var BP = 'var(--blueprint,#3553ff)';
  var SOFT = 'var(--rule-soft,#ddd)';
  var MUTE = 'var(--ink-mute,#777)';
  var INKS = 'var(--ink-soft,#555)';
  var WARN = 'var(--warn,#b8870f)';
  var INK = 'var(--ink,#1a1a1a)';
  var BG = 'var(--bg,#fafaf5)';
  var SURF = 'var(--bg-surface,#eee)';
  var EASE = '0.23 1 0.32 1';
  var SPL4 = '0 0 1 1;' + EASE + ';0 0 1 1;0.4 0 1 1';

  function svg(h) { return svgEl('svg', { viewBox: '0 0 520 ' + h }); }
  function shell(host, label, sub, node, cap) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [sub])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [node])]),
      el('div', { class: 'lf-cap' }, [cap])
    ]));
  }
  function txt(x, y, s, size, fill, anchor) {
    var t = svgEl('text', { x: x, y: y, 'text-anchor': anchor || 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': size || '10', fill: fill || INK });
    t.appendChild(document.createTextNode(s));
    return t;
  }
  function rect(x, y, w, h, fill, stroke) {
    return svgEl('rect', { x: x, y: y, width: w, height: h, rx: '4', fill: fill || BG, stroke: stroke || SOFT, 'stroke-width': '1.4' });
  }
  function anim(attr, vals, dur, extra) {
    var a = { attributeName: attr, values: vals, dur: dur, repeatCount: 'indefinite' };
    if (extra) { for (var k in extra) { a[k] = extra[k]; } }
    return svgEl('animate', a);
  }
  function motion(path, dur, begin) {
    return svgEl('animateMotion', { path: path, dur: dur, begin: begin || '0s', repeatCount: 'indefinite' });
  }
  // fade+grow entry: opacity 0 and 95% size in over the a..b phase window,
  // faster exit at 0.94..1. Contents draw relative to (cx, cy).
  function entry(cx, cy, dur, begin, a, b) {
    a = a || 0.02; b = b || 0.12;
    var kt = '0;' + a + ';' + b + ';0.94;1';
    var g = svgEl('g', { transform: 'translate(' + cx + ' ' + cy + ')', opacity: '0' });
    g.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'scale', additive: 'sum', values: '0.95;0.95;1;1;0.97', keyTimes: kt, calcMode: 'spline', keySplines: SPL4, dur: dur, begin: begin || '0s', repeatCount: 'indefinite' }));
    g.appendChild(svgEl('animate', { attributeName: 'opacity', values: '0;0;1;1;0', keyTimes: kt, calcMode: 'spline', keySplines: SPL4, dur: dur, begin: begin || '0s', repeatCount: 'indefinite' }));
    return g;
  }

  // ── i4-platform-lanes: PTU reserved lane vs shared on-demand lane ──────────
  // 01-managed-llm-platforms
  function platformLanes(host) {
    var s = svg(230);
    s.appendChild(txt(40, 40, 'carril reservado de PTU', '9', BP, 'start'));
    s.appendChild(svgEl('rect', { x: 40, y: 50, width: 330, height: 34, rx: '4', fill: 'none', stroke: BP, 'stroke-width': '1.6' }));
    s.appendChild(rect(390, 44, 100, 46, BG, BP));
    s.appendChild(txt(440, 63, 'dedicado', '9', BP));
    s.appendChild(txt(440, 77, '~50 ms de mediana', '8', MUTE));
    var i;
    for (i = 0; i < 4; i++) {
      var d = svgEl('circle', { cx: 0, cy: 0, r: 5, fill: BP, opacity: '0' });
      d.appendChild(motion('M20 67 L440 67', '1.6s', (i * 0.4) + 's'));
      d.appendChild(anim('opacity', '1;1', '1.6s', { begin: (i * 0.4) + 's' }));
      s.appendChild(d);
    }
    s.appendChild(txt(40, 128, 'carril compartido bajo demanda', '9', WARN, 'start'));
    s.appendChild(svgEl('rect', { x: 40, y: 138, width: 330, height: 34, rx: '4', fill: 'none', stroke: WARN, 'stroke-width': '1.6' }));
    s.appendChild(rect(390, 132, 100, 46, BG, WARN));
    s.appendChild(txt(440, 151, 'pool compartido', '9', WARN));
    s.appendChild(txt(440, 165, '~75 ms de mediana', '8', MUTE));
    // shared lane: other tenants' grey traffic crowds the pipe, ours waits
    for (i = 0; i < 3; i++) {
      var o = svgEl('rect', { x: -5, y: -5, width: 10, height: 10, rx: '2', fill: MUTE, opacity: '0' });
      o.appendChild(motion('M60 155 L440 155', '2.6s', (i * 0.85) + 's'));
      o.appendChild(anim('opacity', '0.5;0.5', '2.6s', { begin: (i * 0.85) + 's' }));
      s.appendChild(o);
    }
    for (i = 0; i < 2; i++) {
      var m = svgEl('circle', { cx: 0, cy: 0, r: 5, fill: WARN, opacity: '0' });
      m.appendChild(motion('M20 155 L120 155 L120 155 L440 155', '3.2s', (i * 1.6) + 's'));
      m.appendChild(anim('opacity', '1;1', '3.2s', { begin: (i * 1.6) + 's' }));
      s.appendChild(m);
    }
    var q = entry(150, 155, '3.2s', '0.3s', 0.05, 0.2);
    q.appendChild(txt(0, 31, 'en cola detrás de los vecinos', '8', MUTE));
    s.appendChild(q);
    s.appendChild(txt(260, 208, 'mismo modelo, distinto contrato de capacidad: lo reservado gana a lo compartido por ~25 ms', '9', MUTE));
    shell(host, 'CARRILES DE PLATAFORMA', 'capacidad PTU reservada vs compartido bajo demanda', s,
      'La brecha de latencia entre hyperscalers es una historia de capacidad, no de modelo. Las PTU de Azure reservan throughput, así que las solicitudes viajan por un carril dedicado a ~50 ms de mediana. Bedrock bajo demanda comparte un pool con todos los demás tenants, y el modelo de la misma escala lee ~75 ms porque tus tokens hacen cola detrás de los suyos. Elige la plataforma por su catálogo y su superficie FinOps, y luego decide qué workloads merecen el carril reservado.');
  }

  // ── i4-otel-glue: gateway spans fan out through OTel to two backends ───────
  // 13-llm-observability
  function otelGlue(host) {
    var s = svg(240);
    s.appendChild(rect(30, 96, 74, 44, BG, INK));
    s.appendChild(txt(67, 114, 'app', '10', INK));
    s.appendChild(txt(67, 128, 'llamadas LLM', '8', MUTE));
    s.appendChild(rect(170, 96, 84, 44, BG, INKS));
    s.appendChild(txt(212, 114, 'gateway', '10', INKS));
    s.appendChild(txt(212, 128, 'Helicone', '8', MUTE));
    s.appendChild(rect(300, 96, 70, 44, SURF, BP));
    s.appendChild(txt(335, 114, 'OTel', '10', BP));
    s.appendChild(txt(335, 128, 'colector', '8', MUTE));
    s.appendChild(rect(410, 34, 96, 44, BG, BP));
    s.appendChild(txt(458, 52, 'telemetría', '9', BP));
    s.appendChild(txt(458, 66, 'traces + costo', '8', MUTE));
    s.appendChild(rect(410, 158, 96, 44, BG, WARN));
    s.appendChild(txt(458, 176, 'plataforma de eval', '9', WARN));
    s.appendChild(txt(458, 190, 'drift + RAG', '8', MUTE));
    s.appendChild(svgEl('path', { d: 'M104 118 L170 118', fill: 'none', stroke: SOFT, 'stroke-width': '1.2' }));
    s.appendChild(svgEl('path', { d: 'M254 118 L300 118', fill: 'none', stroke: SOFT, 'stroke-width': '1.2' }));
    var up = svgEl('path', { d: 'M370 108 L408 62', fill: 'none', stroke: BP, 'stroke-width': '1.4', 'stroke-dasharray': '4 4' });
    up.appendChild(anim('stroke-dashoffset', '16;0', '0.8s'));
    s.appendChild(up);
    var dn = svgEl('path', { d: 'M370 128 L408 174', fill: 'none', stroke: WARN, 'stroke-width': '1.4', 'stroke-dasharray': '4 4' });
    dn.appendChild(anim('stroke-dashoffset', '16;0', '0.8s'));
    s.appendChild(dn);
    // one request becomes a span; the collector clones it to both sinks
    var i;
    for (i = 0; i < 3; i++) {
      var b = (i * 1.4) + 's';
      var c = svgEl('circle', { cx: 0, cy: 0, r: 5, fill: INKS, opacity: '0' });
      c.appendChild(motion('M36 118 L67 118 L212 118 L335 118', '4.2s', b));
      c.appendChild(anim('opacity', '1;1;0;0', '4.2s', { keyTimes: '0;0.6;0.62;1', begin: b }));
      s.appendChild(c);
      var t1 = svgEl('rect', { x: -5, y: -4, width: 10, height: 8, rx: '2', fill: BP, opacity: '0' });
      t1.appendChild(motion('M335 118 L335 118 L458 56', '4.2s', b));
      t1.appendChild(anim('opacity', '0;0;1;1;0', '4.2s', { keyTimes: '0;0.6;0.66;0.9;1', begin: b }));
      s.appendChild(t1);
      var t2 = svgEl('rect', { x: -5, y: -4, width: 10, height: 8, rx: '2', fill: WARN, opacity: '0' });
      t2.appendChild(motion('M335 118 L335 118 L458 180', '4.2s', b));
      t2.appendChild(anim('opacity', '0;0;1;1;0', '4.2s', { keyTimes: '0;0.6;0.66;0.9;1', begin: b }));
      s.appendChild(t2);
    }
    s.appendChild(txt(260, 228, 'un span, dos sumideros: ninguna herramienta tiene que hacer los dos trabajos', '9', MUTE));
    shell(host, 'PATRÓN DE PEGAMENTO OTel', 'telemetría del gateway clonada a un sumidero de métricas y uno de eval', s,
      'Ninguna herramienta de observabilidad gana los dos trabajos sola, así que el patrón de producción los divide. El gateway captura cada llamada LLM como un span de OpenTelemetry; el colector clona cada span a dos sumideros: un backend de telemetría para traces, latencia y costo, y una plataforma de eval para drift y calidad de RAG. Cambiar cualquiera de los dos lados después es un cambio de config, no una re-instrumentación.');
  }

  // ── i4-canary-ramp: shadow mirror first, then gated traffic steps ──────────
  // 20-shadow-canary-progressive
  function canaryRamp(host) {
    var s = svg(250);
    s.appendChild(rect(30, 24, 70, 56, BG, INK));
    s.appendChild(txt(65, 40, 'tráfico', '9', INK));
    s.appendChild(txt(65, 53, 'divisor', '8', MUTE));
    s.appendChild(rect(150, 20, 90, 36, BG, INKS));
    s.appendChild(txt(195, 35, 'modelo de prod', '9', INKS));
    s.appendChild(txt(195, 48, 'atiende usuarios', '7.5', MUTE));
    s.appendChild(rect(150, 74, 90, 36, BG, BP));
    s.appendChild(txt(195, 89, 'candidato', '9', BP));
    s.appendChild(txt(195, 102, 'shadow: solo log', '7.5', MUTE));
    s.appendChild(svgEl('path', { d: 'M100 64 L150 38', fill: 'none', stroke: SOFT, 'stroke-width': '1.2' }));
    var mir = svgEl('path', { d: 'M100 72 L150 88', fill: 'none', stroke: BP, 'stroke-width': '1.2', 'stroke-dasharray': '3 4' });
    mir.appendChild(anim('stroke-dashoffset', '14;0', '0.9s'));
    s.appendChild(mir);
    var i;
    for (i = 0; i < 3; i++) {
      var r1 = svgEl('circle', { cx: 0, cy: 0, r: 4, fill: INKS });
      r1.appendChild(motion('M10 68 L100 68 L150 38', '2s', (i * 0.7) + 's'));
      s.appendChild(r1);
      var r2 = svgEl('circle', { cx: 0, cy: 0, r: 4, fill: BP, opacity: '0.55' });
      r2.appendChild(motion('M10 68 L100 68 L150 88', '2s', (i * 0.7) + 's'));
      s.appendChild(r2);
    }
    s.appendChild(txt(30, 128, 'la copia espejo se descarta, nunca se devuelve', '8', MUTE, 'start'));
    // canary share meter: steps 10 -> 25 -> 50 -> 100 with gates between
    var mx = 300, mw = 190, my = 40, mh = 130;
    s.appendChild(txt(mx + mw / 2, 28, 'participación canary del tráfico vivo', '9', INKS));
    s.appendChild(svgEl('rect', { x: mx, y: my, width: mw, height: mh, rx: '3', fill: 'none', stroke: SOFT, 'stroke-width': '1.2' }));
    var fill = svgEl('rect', { x: mx, y: my + mh, width: mw, height: 0, fill: BP, opacity: '0.3' });
    fill.appendChild(anim('height', '13;13;33;33;65;65;130;130;13', '6s', { keyTimes: '0;0.16;0.24;0.4;0.48;0.64;0.72;0.94;1', calcMode: 'spline', keySplines: '0 0 1 1;' + EASE + ';0 0 1 1;' + EASE + ';0 0 1 1;' + EASE + ';0 0 1 1;0.4 0 1 1' }));
    fill.appendChild(anim('y', (my + mh - 13) + ';' + (my + mh - 13) + ';' + (my + mh - 33) + ';' + (my + mh - 33) + ';' + (my + mh - 65) + ';' + (my + mh - 65) + ';' + (my + mh - 130) + ';' + (my + mh - 130) + ';' + (my + mh - 13), '6s', { keyTimes: '0;0.16;0.24;0.4;0.48;0.64;0.72;0.94;1', calcMode: 'spline', keySplines: '0 0 1 1;' + EASE + ';0 0 1 1;' + EASE + ';0 0 1 1;' + EASE + ';0 0 1 1;0.4 0 1 1' }));
    s.appendChild(fill);
    var steps = [[13, '10%'], [33, '25%'], [65, '50%'], [130, '100%']];
    for (i = 0; i < steps.length; i++) {
      s.appendChild(svgEl('line', { x1: mx, y1: my + mh - steps[i][0], x2: mx + mw, y2: my + mh - steps[i][0], stroke: SOFT, 'stroke-width': '0.7', 'stroke-dasharray': '2 3' }));
      s.appendChild(txt(mx + mw + 6, my + mh - steps[i][0] + 3, steps[i][1], '8', MUTE, 'start'));
    }
    var gate = entry(mx + mw / 2, my + mh + 20, '6s', '0s', 0.16, 0.22);
    gate.appendChild(txt(0, 3, 'compuerta: latencia, costo, rechazos, longitud, feedback', '8', WARN));
    s.appendChild(gate);
    s.appendChild(txt(260, 238, 'cada paso se sostiene hasta que pasa la compuerta de métrica; el rollback es un cambio de política', '9', MUTE));
    shell(host, 'SHADOW Y LUEGO CANARY', 'primero espejo, luego haz subir el tráfico vivo por compuertas de métrica', s,
      'El modo shadow duplica las solicitudes de producción al candidato y descarta sus respuestas, detectando picos de costo y cambios de distribución con riesgo cero para el usuario. Solo entonces empieza la rampa canary: 10, 25, 50, 100 por ciento, cada paso condicionado a percentiles de latencia, costo por solicitud, tasa de rechazo, distribución de longitud de salida y feedback de usuarios. El rollback es un cambio de política medido en segundos, nunca un redeploy.');
  }

  // ── i4-incident-agents: supervisor fans out to agents, human gate acts ─────
  // 23-sre-for-ai
  function incidentAgents(host) {
    var s = svg(250);
    var agents = [[52, 'de logs'], [118, 'de métricas'], [184, 'de runbooks']];
    s.appendChild(rect(30, 96, 80, 44, BG, INK));
    s.appendChild(txt(70, 114, 'supervisor', '9', INK));
    s.appendChild(txt(70, 128, 'triage', '8', MUTE));
    var alert = svgEl('g', {}, [svgEl('circle', { cx: 0, cy: 0, r: 6, fill: WARN }), txt(0, 3, '!', '9', BG)]);
    alert.appendChild(motion('M-20 118 L30 118', '5.4s', '0s'));
    alert.appendChild(anim('opacity', '1;1;0;0', '5.4s', { keyTimes: '0;0.09;0.11;1' }));
    s.appendChild(alert);
    var i;
    for (i = 0; i < agents.length; i++) {
      var ax = 220, ay = agents[i][0];
      s.appendChild(rect(ax, ay - 16, 86, 34, BG, BP));
      s.appendChild(txt(ax + 43, ay + 4, 'agente ' + agents[i][1], '8.5', BP));
      s.appendChild(svgEl('path', { d: 'M110 112 L' + ax + ' ' + ay, fill: 'none', stroke: SOFT, 'stroke-width': '1', 'stroke-dasharray': '3 4' }));
      // query out, evidence back
      var qd = svgEl('circle', { cx: 0, cy: 0, r: 4, fill: BP });
      qd.appendChild(motion('M70 118 L' + (ax + 43) + ' ' + ay + ' L70 118', '5.4s', (0.6 + i * 0.25) + 's'));
      qd.appendChild(anim('opacity', '0;1;1;0;0', '5.4s', { keyTimes: '0;0.12;0.5;0.55;1', begin: (0.6 + i * 0.25) + 's' }));
      s.appendChild(qd);
    }
    var hyp = entry(70, 178, '5.4s', '0s', 0.55, 0.64);
    hyp.appendChild(svgEl('rect', { x: -55, y: -14, width: 110, height: 28, rx: '4', fill: SURF, stroke: BP, 'stroke-width': '1.2' }));
    hyp.appendChild(txt(0, -1, 'hypothesis:', '8', BP));
    hyp.appendChild(txt(0, 10, 'vLLM OOM, pico de KV', '8', INKS));
    s.appendChild(hyp);
    s.appendChild(rect(350, 96, 66, 44, BG, WARN));
    s.appendChild(txt(383, 114, 'humano', '9', WARN));
    s.appendChild(txt(383, 128, '¿aprobar?', '8', MUTE));
    s.appendChild(rect(440, 96, 66, 44, BG, INKS));
    s.appendChild(txt(473, 114, 'acción', '9', INKS));
    s.appendChild(txt(473, 128, 'reiniciar pod', '7.5', MUTE));
    var toGate = svgEl('circle', { cx: 0, cy: 0, r: 4.5, fill: BP });
    toGate.appendChild(motion('M125 178 L383 178 L383 118 L383 118 L473 118', '5.4s', '0s'));
    toGate.appendChild(anim('opacity', '0;0;1;1;1;0', '5.4s', { keyTimes: '0;0.66;0.7;0.82;0.95;1' }));
    s.appendChild(toGate);
    var ok = entry(383, 78, '5.4s', '0s', 0.8, 0.86);
    ok.appendChild(txt(0, 3, 'aprobado', '8', WARN));
    s.appendChild(ok);
    s.appendChild(txt(260, 238, 'los agentes reúnen evidencia en paralelo; el juicio sigue siendo humano', '9', MUTE));
    shell(host, 'TRIAGE AI SRE', 'el supervisor expande, la evidencia converge, un humano aprueba el arreglo', s,
      'La alerta aterriza en un agente supervisor que expande consultas a especialistas: uno revisa logs, uno correlaciona métricas con deploys, uno empareja runbooks. Su evidencia converge en una hipótesis antes de que alguien abra un dashboard. La remediación aún cruza una compuerta de aprobación humana, y el conjunto autónomo se mantiene estrecho: reiniciar un pod, revertir un deploy, nada que re-arquitecte el servicio a las 3 a.m.');
  }

  // ── i4-chaos-guard: fault injections land until the burn-rate guard aborts ─
  // 24-chaos-engineering-llm
  function chaosGuard(host) {
    var s = svg(240);
    s.appendChild(rect(40, 40, 110, 44, BG, INKS));
    s.appendChild(txt(95, 58, 'plano de control', '9', INKS));
    s.appendChild(txt(95, 72, 'scheduler', '8', MUTE));
    s.appendChild(rect(230, 90, 130, 60, BG, INK));
    s.appendChild(txt(295, 112, 'objetivo: servicio LLM', '9', INK));
    s.appendChild(txt(295, 128, 'caché KV, gateway', '8', MUTE));
    // three faults fire into the target: two land, the third gets aborted
    var faults = [['tormenta 429', '0s', BP], ['evicción KV', '1.8s', BP], ['pérdida de red', '3.6s', WARN]];
    var i;
    for (i = 0; i < faults.length; i++) {
      var g = svgEl('g', { opacity: '0' }, [
        svgEl('rect', { x: -26, y: -9, width: 52, height: 18, rx: '3', fill: BG, stroke: faults[i][2], 'stroke-width': '1.2' }),
        txt(0, 3, faults[i][0], '7.5', faults[i][2])
      ]);
      var land = i < 2;
      g.appendChild(motion(land ? 'M95 84 L95 120 L226 120' : 'M95 84 L95 120 L180 120 L180 120', '5.4s', faults[i][1]));
      g.appendChild(anim('opacity', land ? '0;1;1;0;0' : '0;1;1;1;0;0', '5.4s',
        { keyTimes: land ? '0;0.05;0.3;0.34;1' : '0;0.05;0.28;0.32;0.36;1', begin: faults[i][1] }));
      s.appendChild(g);
    }
    // safety plane: error-budget burn meter fills, crosses 2x, abort drops
    var bx = 410, by = 40, bh = 110;
    s.appendChild(txt(bx + 20, 30, 'quema de presupuesto', '8.5', INKS));
    s.appendChild(svgEl('rect', { x: bx, y: by, width: 40, height: bh, rx: '3', fill: 'none', stroke: SOFT, 'stroke-width': '1.2' }));
    s.appendChild(svgEl('line', { x1: bx - 4, y1: by + 36, x2: bx + 44, y2: by + 36, stroke: WARN, 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
    s.appendChild(txt(bx + 58, by + 39, '2x', '8', WARN, 'start'));
    var burn = svgEl('g', { opacity: '0.45' });
    var calm = svgEl('rect', { x: bx + 3, y: by + bh - 3, width: 34, height: 0, fill: BP });
    var hot = svgEl('rect', { x: bx + 3, y: by + bh - 3, width: 34, height: 0, fill: WARN, opacity: '0' });
    var burnSpline = { keyTimes: '0;0.2;0.45;0.68;0.94;1', calcMode: 'spline', keySplines: EASE + ';' + EASE + ';' + EASE + ';0 0 1 1;0.4 0 1 1' };
    [calm, hot].forEach(function (bar) {
      bar.appendChild(anim('height', '0;20;44;80;80;0', '5.4s', burnSpline));
      bar.appendChild(anim('y', (by + bh - 3) + ';' + (by + bh - 23) + ';' + (by + bh - 47) + ';' + (by + bh - 83) + ';' + (by + bh - 83) + ';' + (by + bh - 3), '5.4s', burnSpline));
      burn.appendChild(bar);
    });
    hot.appendChild(anim('opacity', '0;0;0;1;1;0', '5.4s', { keyTimes: '0;0.2;0.45;0.68;0.94;1' }));
    s.appendChild(burn);
    var abort = entry(260, 190, '5.4s', '0s', 0.66, 0.72);
    abort.appendChild(svgEl('rect', { x: -92, y: -13, width: 184, height: 26, rx: '4', fill: SURF, stroke: WARN, 'stroke-width': '1.4' }));
    abort.appendChild(txt(0, 4, 'compuerta: quema > 2x, experimento en pausa', '8.5', WARN));
    s.appendChild(abort);
    s.appendChild(txt(260, 228, 'las fallas se programan, nunca sueltas: el plano de seguridad siempre puede abortar', '9', MUTE));
    shell(host, 'CAOS CON CORREA', 'las fallas inyectadas corren hasta que la compuerta de burn-rate desconecta', s,
      'El plano de control programa fallas contra el objetivo: una tormenta 429, una evicción de caché KV, una caída de red. El plano de seguridad vigila todo el tiempo el medidor de quema del presupuesto de errores. Cuando la quema diaria cruza el doble de la tasa esperada, la compuerta aborta el experimento en pleno vuelo y la última falla nunca aterriza. El caos sin esa correa es solo un outage que contrataste.');
  }

  // ── i4-vault-rotation: key rotates in the vault, gateway picks it up live ──
  // 25-security-secrets-audit
  function vaultRotation(host) {
    var s = svg(240);
    s.appendChild(rect(40, 80, 90, 70, BG, INK));
    s.appendChild(txt(85, 72, 'vault', '9', INK));
    // the stored key chip: old key fades out, new key grows in, in place
    var oldKey = svgEl('g', { transform: 'translate(85 115)' }, [
      svgEl('rect', { x: -30, y: -10, width: 60, height: 20, rx: '3', fill: WARN, opacity: '0.8' }),
      txt(0, 4, 'key v1', '8.5', BG)
    ]);
    oldKey.appendChild(anim('opacity', '1;1;0;0;1', '5.6s', { keyTimes: '0;0.3;0.36;0.96;1' }));
    s.appendChild(oldKey);
    var newKey = entry(85, 115, '5.6s', '0s', 0.36, 0.46);
    newKey.appendChild(svgEl('rect', { x: -30, y: -10, width: 60, height: 20, rx: '3', fill: BP }));
    newKey.appendChild(txt(0, 4, 'key v2', '8.5', BG));
    s.appendChild(newKey);
    var rot = entry(85, 166, '5.6s', '0s', 0.3, 0.38);
    rot.appendChild(txt(0, 3, 'rotada, <=90 días', '8', MUTE));
    s.appendChild(rot);
    s.appendChild(rect(220, 85, 100, 60, BG, INKS));
    s.appendChild(txt(270, 107, 'gateway de IA', '9', INKS));
    s.appendChild(txt(270, 122, 'toma en runtime', '7.5', MUTE));
    var pull = svgEl('path', { d: 'M130 115 L220 115', fill: 'none', stroke: BP, 'stroke-width': '1.4', 'stroke-dasharray': '4 4' });
    pull.appendChild(anim('stroke-dashoffset', '16;0', '0.8s'));
    s.appendChild(pull);
    // key material travels vault -> gateway only; color flips after rotation
    var kd = svgEl('g', {}, [svgEl('rect', { x: -7, y: -5, width: 14, height: 10, rx: '2', fill: WARN })]);
    var kdNew = svgEl('rect', { x: -7, y: -5, width: 14, height: 10, rx: '2', fill: BP, opacity: '0' });
    kdNew.appendChild(anim('opacity', '0;0;1;1', '5.6s', { keyTimes: '0;0.35;0.44;1' }));
    kd.appendChild(kdNew);
    kd.appendChild(motion('M115 115 L215 115', '2.8s', '0s'));
    s.appendChild(kd);
    // apps call through the gateway and never hold a credential
    var apps = [[55, 'app A'], [115, 'app B'], [175, 'app C']];
    var i;
    for (i = 0; i < apps.length; i++) {
      s.appendChild(rect(400, apps[i][0] - 14, 76, 30, BG, SOFT));
      s.appendChild(txt(438, apps[i][0] + 5, apps[i][1], '8.5', MUTE));
      s.appendChild(svgEl('path', { d: 'M400 ' + apps[i][0] + ' L324 ' + (100 + i * 12), fill: 'none', stroke: SOFT, 'stroke-width': '1' }));
      var rq = svgEl('circle', { cx: 0, cy: 0, r: 3.5, fill: INKS });
      rq.appendChild(motion('M438 ' + (apps[i][0] + 12) + ' L270 130', '2.2s', (i * 0.7) + 's'));
      s.appendChild(rq);
    }
    s.appendChild(txt(438, 206, 'sin llaves en archivos de env ni VCS', '8', MUTE));
    s.appendChild(txt(260, 228, 'rota una vez en el vault; toda app queda al día en minutos, cero redeploys', '9', MUTE));
    shell(host, 'ROTACIÓN RESPALDADA POR VAULT', 'la llave cambia en un solo lugar y el gateway la toma en vivo', s,
      'Las credenciales viven en el vault y en ninguna otra parte. Las apps llaman al gateway de IA, que toma la llave actual en runtime, así que ningún servicio sostiene nunca un secreto estático. Cuando la llave v1 rota a v2, el cambio ocurre en un solo lugar y cada llamador queda al día en minutos: sin redeploys, sin 40 archivos de config, sin mensaje preguntando quién tiene la nueva llave. La política de rotación de 90 días deja de ser una migración y se vuelve un no-evento.');
  }

  // ── i4-control-matrix: one control lights its cells across framework rows ──
  // 26-compliance-frameworks
  function controlMatrix(host) {
    var s = svg(250);
    var rows = [['SOC 2 II', 1], ['GDPR', 1], ['HIPAA', 1], ['EU AI Act', 0], ['ISO 42001', 0]];
    var cols = [['control de acceso', 140], ['redacción de PII', 250], ['log de auditoría', 360]];
    // which controls satisfy which frameworks (1 = cell lights up)
    var map = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [0, 1, 1], [1, 0, 1]];
    var i, j;
    for (j = 0; j < cols.length; j++) { s.appendChild(txt(cols[j][1] + 40, 43, cols[j][0], '8.5', INKS)); }
    for (i = 0; i < rows.length; i++) {
      var ry = 54 + i * 34;
      s.appendChild(txt(126, ry + 15, rows[i][0], '8.5', MUTE, 'end'));
      for (j = 0; j < cols.length; j++) {
        s.appendChild(svgEl('rect', { x: cols[j][1], y: ry, width: 80, height: 24, rx: '2', fill: 'none', stroke: SOFT, 'stroke-width': '1' }));
        if (map[i][j]) {
          var c = svgEl('rect', { x: cols[j][1] + 2, y: ry + 2, width: 76, height: 20, rx: '2', fill: BP, opacity: '0' });
          c.appendChild(anim('opacity', '0;0;0.35;0.35;0', '5.2s', { keyTimes: '0;' + (0.1 + j * 0.22).toFixed(2) + ';' + (0.16 + j * 0.22).toFixed(2) + ';0.94;1', calcMode: 'spline', keySplines: SPL4, begin: (i * 0.05).toFixed(2) + 's' }));
          s.appendChild(c);
        }
      }
    }
    // one implemented control sweeps its column, lighting every row it maps to
    var chip = svgEl('g', {}, [
      svgEl('rect', { x: -38, y: -10, width: 76, height: 20, rx: '3', fill: BG, stroke: BP, 'stroke-width': '1.4' }),
      txt(0, 4, 'construido una vez', '8', BP)
    ]);
    chip.appendChild(motion('M180 18 L180 18 L290 18 L290 18 L400 18 L400 18', '5.2s', '0s'));
    s.appendChild(chip);
    s.appendChild(txt(260, 238, 'un control, muchas celdas: la matriz se llena más rápido de lo que crece el conteo de frameworks', '9', MUTE));
    shell(host, 'MAPEO CRUZADO DE CONTROLES', 'cada control enciende cada celda de framework que satisface', s,
      'Compras quiere una matriz con una fila por framework, y la forma de sobrevivirla es el mapeo cruzado. Una implementación de control de acceso enciende celdas en SOC 2, GDPR Artículo 32, HIPAA 164.312(a) e ISO por igual; la redacción de PII y el log de auditoría barren sus propias columnas. Construyes cada control una vez y lo reclamas muchas veces, así que cinco frameworks cuestan mucho menos que cinco auditorías, y los huecos que quedan son visiblemente específicos de un framework, no universales.');
  }

  // ── i4-spend-ladder: tenant meters fill, one trips the cap and kill switch ─
  // 27-finops-llms
  function spendLadder(host) {
    var s = svg(250);
    s.appendChild(txt(40, 34, 'tokens entran, tenant_id sellado en el sitio de la llamada', '9', INKS, 'start'));
    var tens = [
      { x: 70, name: 'tenant A', fills: '0;44;56;62;62;0', ok: true },
      { x: 220, name: 'tenant B', fills: '0;30;38;44;44;0', ok: true },
      { x: 370, name: 'tenant C', fills: '0;60;104;118;118;0', ok: false }
    ];
    var by = 60, bh = 120, i;
    for (i = 0; i < tens.length; i++) {
      var t = tens[i];
      s.appendChild(svgEl('rect', { x: t.x, y: by, width: 56, height: bh, rx: '3', fill: 'none', stroke: t.ok ? SOFT : WARN, 'stroke-width': '1.2' }));
      s.appendChild(svgEl('line', { x1: t.x - 4, y1: by + 24, x2: t.x + 60, y2: by + 24, stroke: WARN, 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      s.appendChild(txt(t.x + 28, by + bh + 16, t.name, '8.5', t.ok ? MUTE : WARN));
      var kt = '0;0.25;0.5;0.72;0.94;1';
      var f = svgEl('rect', { x: t.x + 3, y: by + bh - 3, width: 50, height: 0, fill: t.ok ? BP : WARN, opacity: '0.45' });
      f.appendChild(anim('height', t.fills, '5.6s', { keyTimes: kt, calcMode: 'spline', keySplines: EASE + ';' + EASE + ';' + EASE + ';0 0 1 1;0.4 0 1 1' }));
      f.appendChild(anim('y', t.fills.split(';').map(function (v) { return by + bh - 3 - Number(v); }).join(';'), '5.6s', { keyTimes: kt, calcMode: 'spline', keySplines: EASE + ';' + EASE + ';' + EASE + ';0 0 1 1;0.4 0 1 1' }));
      s.appendChild(f);
      // token drops feeding each meter
      var d = svgEl('circle', { cx: 0, cy: 0, r: 3.5, fill: t.ok ? BP : WARN });
      d.appendChild(motion('M' + (t.x + 28) + ' 40 L' + (t.x + 28) + ' ' + (by + 20), '1.1s', (i * 0.3) + 's'));
      s.appendChild(d);
    }
    s.appendChild(txt(36, by + 27, 'cap', '8', WARN, 'start'));
    // tenant C crosses the daily cap: kill switch trips, feed gets cut
    var kill = entry(398, 44, '5.6s', '0s', 0.52, 0.6);
    kill.appendChild(svgEl('rect', { x: -62, y: -12, width: 124, height: 24, rx: '4', fill: SURF, stroke: WARN, 'stroke-width': '1.4' }));
    kill.appendChild(txt(0, 4, 'z > 4: kill switch, 429', '8', WARN));
    s.appendChild(kill);
    s.appendChild(txt(260, 238, 'rate limit, luego tope de gasto, luego kill switch: A y B nunca notan a C', '9', MUTE));
    shell(host, 'MEDIDORES DE GASTO POR TENANT', 'los medidores por tenant se llenan hasta que uno activa la escalera de aplicación', s,
      'Cada llamada se sella con tenant_id en su creación, así que el gasto cae en el medidor correcto a medida que ocurre, no en una pasada de etiquetado retroactiva. Los tenants A y B se llenan normalmente bajo sus topes diarios. El tenant C dispara por encima de la línea del tope, su z-score de gasto cruza 4, y el kill switch responde con 429 mientras se pagina al de turno. La escalera corre rate limit, tope de gasto, kill switch, y el radio de impacto se queda dentro de un solo medidor.');
  }

  LF.register({
    'i4-platform-lanes': platformLanes,
    'i4-otel-glue': otelGlue,
    'i4-canary-ramp': canaryRamp,
    'i4-incident-agents': incidentAgents,
    'i4-chaos-guard': chaosGuard,
    'i4-vault-rotation': vaultRotation,
    'i4-control-matrix': controlMatrix,
    'i4-spend-ladder': spendLadder
  });
})();
