/* figures-infra2.js: animated lesson figures for Phase 17 (Infrastructure and
   Production) — serving, routing, caching, autoscaling. Loads after
   lesson-figures.js and registers through window.LF.register. Vanilla ES5, no
   deps, theme via CSS vars. Animation is SMIL only (animate / animateMotion /
   animateTransform). Authoring is the same fenced block:
       ```figure
       cache-aware-router
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, select = LF.select;

  var BP = 'var(--blueprint,#3553ff)';
  var SOFT = 'var(--rule-soft,#ccc)';
  var MUTE = 'var(--ink-mute,#999)';
  var WARN = 'var(--warn,#b8870f)';
  var INK = 'var(--ink,#1a1a1a)';
  var BG = 'var(--bg,#fafaf5)';

  function shell(host, label, sub, svg, cap) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [sub])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, [cap])
    ]));
  }
  function anim(attr, vals, dur, extra) {
    var a = { attributeName: attr, values: vals, dur: dur, repeatCount: 'indefinite' };
    if (extra) for (var k in extra) a[k] = extra[k];
    return svgEl('animate', a);
  }
  function motion(path, dur, begin) {
    return svgEl('animateMotion', { path: path, dur: dur, begin: begin || '0s', repeatCount: 'indefinite' });
  }
  function hold(node, dur, begin, op) {
    node.setAttribute('opacity', 0);
    node.appendChild(anim('opacity', op + ';' + op, dur, { begin: begin || '0s' }));
    return node;
  }
  function box(x, y, w, h, fill, stroke) {
    return svgEl('rect', { x: x, y: y, width: w, height: h, rx: 4, fill: fill || 'none', stroke: stroke || SOFT, 'stroke-width': 1.4 });
  }
  function txt(x, y, s, size, fill, anchor) {
    return svgEl('text', { x: x, y: y, 'font-family': 'var(--font-mono,monospace)', 'font-size': size || 11, fill: fill || MUTE, 'text-anchor': anchor || 'middle' }, [document.createTextNode(s)]);
  }

  // ── cache-aware-router: round-robin scatter vs prefix-hash routing ─────────
  // 11-multi-region-kv-locality
  function cacheAwareRouter(host) {
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var src = { x: 60, y: 120 };
    var reps = [{ x: 430, y: 50 }, { x: 430, y: 120 }, { x: 430, y: 190 }];
    svg.appendChild(box(30, 100, 60, 40, BG, INK));
    svg.appendChild(txt(60, 124, 'router', 10, INK));
    reps.forEach(function (r, i) {
      svg.appendChild(box(r.x - 38, r.y - 18, 76, 36, BG, i === 1 ? BP : SOFT));
      svg.appendChild(txt(r.x, r.y - 2, 'replica ' + (i + 1), 9, i === 1 ? BP : MUTE));
      svg.appendChild(txt(r.x, r.y + 11, i === 1 ? 'caché: P' : 'fría', 8, MUTE));
    });
    // hot path to replica 2 (holds prefix P) — dashed active link
    var hot = svgEl('path', { d: 'M90 120 L392 120', fill: 'none', stroke: BP, 'stroke-width': 2, 'stroke-dasharray': '6 5' });
    hot.appendChild(anim('stroke-dashoffset', '22;0', '0.9s'));
    svg.appendChild(hot);
    svg.appendChild(svgEl('path', { d: 'M90 110 L392 60', fill: 'none', stroke: SOFT, 'stroke-width': 1, 'stroke-dasharray': '3 4' }));
    svg.appendChild(svgEl('path', { d: 'M90 130 L392 188', fill: 'none', stroke: SOFT, 'stroke-width': 1, 'stroke-dasharray': '3 4' }));
    // requests carrying prefix P flow in and get routed to the hot replica
    var i;
    for (i = 0; i < 3; i++) {
      var g = svgEl('g', {}, [
        svgEl('circle', { cx: 0, cy: 0, r: 6, fill: BP }),
        txt(0, 3, 'P', 8, BG)
      ]);
      g.appendChild(motion('M36 120 L60 120 L430 120', '2.4s', (i * 0.8) + 's'));
      svg.appendChild(hold(g, '2.4s', (i * 0.8) + 's', 1));
    }
    svg.appendChild(txt(60, 175, 'enruta por hash de prefijo', 9, MUTE));
    svg.appendChild(txt(430, 225, 'las solicitudes P reutilizan la caché tibia', 9, BP));
    shell(host, 'ENRUTADOR CONCIENTE DE CACHÉ', 'solicitudes enrutadas a la réplica que guarda su prefijo', svg,
      'Round-robin dispersa solicitudes a ciegas, así que la mayoría falla la caché y paga el prefill completo. Un enrutador conciente de caché hashea el prefijo del prompt y envía cada solicitud coincidente a la réplica que ya guarda esos bloques KV: el camino tibio se mantiene tibio y el TTFT colapsa de ligado a prefill a un acierto de caché.');
  }

  // ── cold-start-layers: weights stream NVMe→DRAM→HBM, replica goes warm ─────
  // 10-cold-start-mitigation
  function coldStartLayers(host) {
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var tiers = [
      { x: 30, t: 'NVMe', s: 'pesos en reposo' },
      { x: 180, t: 'DRAM', s: 'pre-cargados' },
      { x: 330, t: 'HBM', s: 'en la GPU' }
    ];
    tiers.forEach(function (ti) {
      svg.appendChild(box(ti.x, 70, 100, 90, BG, MUTE));
      svg.appendChild(txt(ti.x + 50, 60, ti.t, 9, MUTE));
      svg.appendChild(txt(ti.x + 50, 175, ti.s, 8, MUTE));
    });
    // the cold→warm replica on the far right
    svg.appendChild(box(450, 90, 60, 50, BG, SOFT));
    svg.appendChild(svgEl('circle', { cx: 480, cy: 115, r: 9, fill: SOFT }));
    var lamp = svgEl('circle', { cx: 480, cy: 115, r: 9, fill: BP, opacity: 0 });
    lamp.appendChild(anim('opacity', '0;0;1;1', '5s'));
    svg.appendChild(lamp);
    var lampTxt = txt(480, 160, 'fría', 8, MUTE);
    svg.appendChild(lampTxt);
    var warmTxt = txt(480, 75, 'sirviendo', 8, BP);
    warmTxt.appendChild(anim('opacity', '0;0;0;1;1', '5s'));
    svg.appendChild(warmTxt);
    // links between tiers, active dashes
    [[130, 180], [280, 330], [430, 450]].forEach(function (seg) {
      var p = svgEl('path', { d: 'M' + seg[0] + ' 115 L' + seg[1] + ' 115', fill: 'none', stroke: INK, 'stroke-width': 1.4, 'stroke-dasharray': '4 4' });
      p.appendChild(anim('stroke-dashoffset', '16;0', '0.7s'));
      svg.appendChild(p);
    });
    // weight blocks streaming through the tiered pipeline
    var i;
    for (i = 0; i < 4; i++) {
      var blk = svgEl('rect', { x: -9, y: -7, width: 18, height: 14, rx: 2, fill: BP });
      blk.appendChild(motion('M80 115 L130 115 L180 115 L280 115 L330 115 L430 115 L480 115', '5s', (i * 1.0) + 's'));
      svg.appendChild(hold(blk, '5s', (i * 1.0) + 's', 0.85));
    }
    svg.appendChild(txt(255, 215, 'carga por niveles: NVMe → DRAM → HBM, y luego la réplica sirve', 9, MUTE));
    shell(host, 'PIPELINE DE ARRANQUE EN FRÍO', 'los pesos fluyen por niveles hasta que una réplica fría se vuelve tibia', svg,
      'Una réplica escalada a cero no puede responder hasta que sus pesos residan en HBM. El presupuesto de arranque en frío es la suma de provisión del nodo, descarga de pesos, carga en HBM e inicialización del engine: minutos para un modelo 70B contra un SLA de dos segundos. La carga por niveles fluye los pesos NVMe→DRAM→HBM y los pools tibios mantienen min_workers>0, cambiando costo de GPU ociosa por una cola de arranque en frío que desaparece.');
  }

  // ── model-cascade-router: cheap-first, escalate on low confidence ──────────
  // 16-model-routing
  function modelCascadeRouter(host) {
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(30, 90, 56, 56, BG, INK));
    svg.appendChild(txt(58, 104, 'broker', 9, INK));
    svg.appendChild(txt(58, 117, 'conf?', 8, MUTE));
    // cheap model (top, most traffic) and frontier (bottom, escalations)
    svg.appendChild(box(380, 40, 110, 44, BG, BP));
    svg.appendChild(txt(435, 58, 'modelo barato', 9, BP));
    svg.appendChild(txt(435, 72, '70% · $0.25/M', 8, MUTE));
    svg.appendChild(box(380, 150, 110, 44, BG, WARN));
    svg.appendChild(txt(435, 168, 'modelo de frontera', 9, WARN));
    svg.appendChild(txt(435, 182, '30% · $10/M', 8, MUTE));
    svg.appendChild(svgEl('path', { d: 'M86 126 L376 62', fill: 'none', stroke: BP, 'stroke-width': 1.6 }));
    var esc = svgEl('path', { d: 'M86 135.5 L376 172', fill: 'none', stroke: WARN, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' });
    esc.appendChild(anim('stroke-dashoffset', '18;0', '1s'));
    svg.appendChild(esc);
    // 7 requests in, most go cheap (blue), some escalate (warn)
    var i;
    for (i = 0; i < 7; i++) {
      var esc2 = i % 3 === 0;
      var g = svgEl('g', {}, [svgEl('circle', { cx: 0, cy: 0, r: 5, fill: esc2 ? WARN : BP })]);
      var path = esc2 ? 'M34 132 L58 132 L376 172' : 'M34 132 L58 132 L376 62';
      g.appendChild(motion(path, '2.6s', (i * 0.34) + 's'));
      svg.appendChild(hold(g, '2.6s', (i * 0.34) + 's', 1));
    }
    svg.appendChild(txt(260, 220, 'coste mezclada ≈ 0,7·barato + 0,3·frontera', 9, MUTE));
    shell(host, 'ENRUTADOR EN CASCADA DE MODELOS', 'barato primero, escala los difíciles', svg,
      'Un broker puntúa cada solicitud: tipo de tarea, longitud, confianza, y envía la mayoría fácil a un modelo barato. Solo las solicitudes de baja confianza escalan por el carril discontinuo hasta el modelo de frontera. La mayor parte del tráfico cuesta centavos; la factura mezclada baja un 20-60% a iso-calidad. El riesgo es la deriva silenciosa del modelo barato, que solo detecta una puerta de calidad en línea.');
  }

  // ── prefill-decode-split: two pools, KV cache handed off via NIXL ──────────
  // 17-disaggregated-prefill-decode
  function prefillDecodeSplit(host) {
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(60, 50, 130, 130, BG, BP));
    svg.appendChild(txt(125, 40, 'POOL DE PREFILL', 9, BP));
    svg.appendChild(txt(125, 70, 'ligado a cálculo', 8, MUTE));
    svg.appendChild(box(330, 50, 130, 130, BG, WARN));
    svg.appendChild(txt(395, 40, 'POOL DE DECODE', 9, WARN));
    svg.appendChild(txt(395, 70, 'ligado a memoria', 8, MUTE));
    // prefill GPUs grinding (pulsing fill), decode GPUs streaming
    var i, gx, gy;
    for (i = 0; i < 4; i++) {
      gx = 80 + (i % 2) * 55; gy = 95 + Math.floor(i / 2) * 45;
      var pg = svgEl('rect', { x: gx, y: gy, width: 40, height: 30, rx: 3, fill: BP, opacity: 0.25 });
      pg.appendChild(anim('opacity', '0.2;0.7;0.2', '1.3s', { begin: (i * 0.2) + 's' }));
      svg.appendChild(pg);
    }
    for (i = 0; i < 4; i++) {
      gx = 350 + (i % 2) * 55; gy = 95 + Math.floor(i / 2) * 45;
      svg.appendChild(svgEl('rect', { x: gx, y: gy, width: 40, height: 30, rx: 3, fill: WARN, opacity: 0.22 }));
    }
    // KV cache block transfers over NIXL link
    var link = svgEl('path', { d: 'M190 115 L330 115', fill: 'none', stroke: INK, 'stroke-width': 1.4, 'stroke-dasharray': '4 4' });
    link.appendChild(anim('stroke-dashoffset', '16;0', '0.7s'));
    svg.appendChild(link);
    svg.appendChild(txt(260, 108, 'NIXL', 8, INK));
    for (i = 0; i < 3; i++) {
      var kv = svgEl('rect', { x: -10, y: -7, width: 16, height: 14, rx: 2, fill: INK });
      kv.appendChild(motion('M190 115 L330 115', '1.6s', (i * 0.55) + 's'));
      svg.appendChild(hold(kv, '1.6s', (i * 0.55) + 's', 1));
    }
    svg.appendChild(txt(260, 200, 'la caché KV transfiere prefill → decode', 9, INK));
    svg.appendChild(txt(260, 216, 'cada pool dimensionado para su propio cuello de botella', 9, MUTE));
    shell(host, 'SEPARACIÓN PREFILL / DECODE', 'dos pools, la caché KV se traspasa entre ellos', svg,
      'Prefill está ligado a cálculo; decode está ligado a memoria. Colocal ambos en una GPU desperdicia el recurso que la fase actual no está usando. La disagregación ejecuta pools separados dimensionados para cada cuello de botella y envía la caché KV por un enlace NIXL de ancho de banda alto. Rentabiliza en prompts largos; los prompts cortos no justifican el costo de transferencia.');
  }

  // ── batch-lane-triage: workloads sorted into lanes, batch drains overnight ──
  // 15-batch-apis
  function batchLaneTriage(host) {
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var lanes = [
      { y: 45, t: 'interactiva', s: 'sync · precio completo', c: WARN },
      { y: 110, t: 'semi', s: 'cola async', c: MUTE },
      { y: 175, t: 'batch', s: '50% de descuento · ~24h', c: BP }
    ];
    lanes.forEach(function (ln) {
      svg.appendChild(svgEl('line', { x1: 150, y1: ln.y, x2: 470, y2: ln.y, stroke: ln.c, 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.6 }));
      svg.appendChild(txt(95, ln.y - 4, ln.t, 9, ln.c));
      svg.appendChild(txt(95, ln.y + 9, ln.s, 7, MUTE));
    });
    svg.appendChild(box(140, 100, 30, 50, BG, INK));
    svg.appendChild(txt(176, 97, 'triaje', 8, INK, 'start'));
    // jobs enter, most fall into the batch lane (blue), few interactive (warn)
    var spec = [
      { c: WARN, y: 45, b: '0s' }, { c: BP, y: 175, b: '0.5s' }, { c: BP, y: 175, b: '1.0s' },
      { c: MUTE, y: 110, b: '1.5s' }, { c: BP, y: 175, b: '2.0s' }, { c: BP, y: 175, b: '2.6s' }
    ];
    spec.forEach(function (s) {
      var g = svgEl('g', {}, [svgEl('rect', { x: -6, y: -6, width: 12, height: 12, rx: 2, fill: s.c })]);
      g.appendChild(motion('M12 145 L155 145 L155 ' + s.y + ' L460 ' + s.y, '3.4s', s.b));
      svg.appendChild(hold(g, '3.4s', s.b, 1));
    });
    // batch lane drains overnight: a fill bar sweeping right then resetting
    var drain = svgEl('rect', { x: 150, y: 188, width: 0, height: 4, fill: BP, opacity: 0.5 });
    drain.appendChild(anim('width', '0;320;320;0', '5s'));
    svg.appendChild(drain);
    svg.appendChild(txt(310, 215, 'si no es interactiva, pertenece al batch', 9, BP));
    shell(host, 'TRIAJE DE CARRILES DE BATCH', 'cargas ordenadas en carriles; el carril de batch se vacía durante la noche', svg,
      'Toda carga nueva de LLM entra en triaje por tres carriles. La interactiva se queda en sync a precio completo; la semi-interactiva va a una cola async; todo lo tolerante a latencia de 24 horas cae al carril de batch con un 50% de descuento, que con input en caché se acerca al ~10% del costo sync. La mayoría de los jobs que fingen ser tiempo real en realidad solo necesitan una respuesta para la mañana.');
  }

  // ── semantic-cache-hit: similar prompts served from cache vs cold LLM ───────
  // 14-prompt-semantic-caching
  function semanticCacheHit(host) {
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(150, 90, 70, 60, BG, INK));
    svg.appendChild(txt(185, 106, 'caché', 9, INK));
    svg.appendChild(txt(185, 120, 'embeddings', 8, MUTE));
    svg.appendChild(box(390, 40, 100, 40, BG, WARN));
    svg.appendChild(txt(440, 58, 'LLM (frío)', 9, WARN));
    svg.appendChild(txt(440, 72, 'slow · $$$', 8, MUTE));
    svg.appendChild(box(390, 150, 100, 40, BG, BP));
    svg.appendChild(txt(440, 168, 'acierto de caché', 9, BP));
    svg.appendChild(txt(440, 182, 'fast · ~$0', 8, MUTE));
    // hit path (near, fast) vs miss path (far, to LLM)
    var hit = svgEl('path', { d: 'M220 142 L388 170', fill: 'none', stroke: BP, 'stroke-width': 2, 'stroke-dasharray': '6 4' });
    hit.appendChild(anim('stroke-dashoffset', '20;0', '0.6s'));
    svg.appendChild(hit);
    svg.appendChild(svgEl('path', { d: 'M220 123 L388 60', fill: 'none', stroke: SOFT, 'stroke-width': 1.4, 'stroke-dasharray': '4 4' }));
    // queries flow in; similar ones (blue) hit, novel one (warn) misses to LLM
    var spec = [{ c: BP, p: 'M12 136 L185 136 L388 170', b: '0s' }, { c: BP, p: 'M12 136 L185 136 L388 170', b: '0.9s' }, { c: WARN, p: 'M12 136 L185 136 L388 60', b: '1.8s' }, { c: BP, p: 'M12 136 L185 136 L388 170', b: '2.7s' }];
    spec.forEach(function (s) {
      var g = svgEl('g', {}, [svgEl('circle', { cx: 0, cy: 0, r: 5, fill: s.c })]);
      g.appendChild(motion(s.p, '3.6s', s.b));
      svg.appendChild(hold(g, '3.6s', s.b, 1));
    });
    svg.appendChild(txt(260, 215, 'similitud ≥ umbral → sirve desde la caché, salta el LLM', 9, MUTE));
    shell(host, 'CACHÉ SEMÁNTICA', 'prompts similares se sirven desde la caché, los nuevos llegan al LLM', svg,
      'El caching semántico L1 genera embeddings de cada prompt y comprueba la similitud contra entradas pasadas. Una consulta casi duplicada (azul) se sirve directo desde la caché: rápida y casi gratuita. Solo un prompt genuinamente nuevo (naranja) falla hasta el LLM frío. Las tasas de acierto van del 10% en chat abierto al 70% en FAQ estructurado; el texto dinámico en el prefijo las colapsa a casi cero.');
  }

  // ── edge-bandwidth-pipe: tokens through a narrow mobile pipe vs wide HBM ────
  // 12-edge-inference
  function edgeBandwidthPipe(host) {
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    // datacenter: wide pipe, many tokens
    svg.appendChild(txt(120, 36, 'datacenter HBM3 · ~3 TB/s', 9, BP));
    svg.appendChild(svgEl('rect', { x: 40, y: 50, width: 160, height: 44, rx: 4, fill: 'none', stroke: BP, 'stroke-width': 2 }));
    svg.appendChild(txt(245, 75, '→ ~830 tok/s', 9, BP, 'start'));
    var i;
    for (i = 0; i < 8; i++) {
      var d = svgEl('circle', { cx: 0, cy: 0, r: 4, fill: BP });
      d.appendChild(motion('M40 72 L200 72', '0.9s', (i * 0.11) + 's'));
      svg.appendChild(d);
    }
    // edge: narrow pipe, few tokens trickle
    svg.appendChild(txt(120, 130, 'mobile DRAM · ~50-90 GB/s', 9, WARN));
    svg.appendChild(svgEl('rect', { x: 90, y: 150, width: 60, height: 14, rx: 3, fill: 'none', stroke: WARN, 'stroke-width': 2 }));
    svg.appendChild(txt(245, 162, '→ ~14-25 tok/s', 9, WARN, 'start'));
    for (i = 0; i < 3; i++) {
      var s = svgEl('circle', { cx: 0, cy: 0, r: 4, fill: WARN });
      s.appendChild(motion('M90 157 L150 157', '1.6s', (i * 0.6) + 's'));
      svg.appendChild(s);
    }
    svg.appendChild(txt(260, 205, 'decode lee cada peso por token: el ancho de banda pone el techo', 9, MUTE));
    svg.appendChild(txt(260, 221, 'el cálculo es secundario; el ancho de la tubería decide los tok/s', 9, MUTE));
    shell(host, 'TECHO DE ANCHO DE BAND EN EDGE', 'los tokens fluyen por una tubería ancha de datacenter contra una estrecha móvil', svg,
      'Decode lee el conjunto completo de pesos por cada token, así que el ancho de banda de memoria, no el cálculo, es el techo. El HBM3 de datacenter cerca de 3 TB/s vacía los pesos en alrededor de un milisegundo, despejando cientos de tokens por segundo. La DRAM móvil a 50-90 GB/s es una tubería 30-50x más estrecha, así que el mismo modelo gotea a 14-25 tok/s por mucho que quede cálculo de NPU ocioso.');
  }

  // ── load-pattern-waves: steady / ramp / spike / soak request waves ─────────
  // 22-load-testing-llm-apis
  function loadPatternWaves(host) {
    var state = { pat: 'spike' };
    var W = 520, H = 230, PAD = 36;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var dur = 6;
    function shape(pat) {
      // values for bar height (0..1) sampled across the cycle, and a server label
      if (pat === 'steady') return { h: '0.55;0.55;0.55;0.55;0.55', note: 'tasa constante: rendimiento de base' };
      if (pat === 'ramp') return { h: '0.1;0.35;0.6;0.85;1', note: 'carga creciente: encuentra el punto de quiebre' };
      if (pat === 'spike') return { h: '0.2;0.2;1;1;0.2', note: 'subida súbita: prueba la reacción del autoescalado' };
      return { h: '0.6;0.6;0.6;0.6;0.6', note: 'horas sostenidas: saca a la luz fugas de memoria (soak)' };
    }
    var note = txt(260, 215, '', 9, MUTE);
    var PAT_NAMES = { spike: 'PICO', steady: 'ESTABLE', ramp: 'RAMPA', soak: 'SOAK' };
    var bars = svgEl('g', {});
    var sat = txt(260, 36, '', 10, BP);
    function build() {
      while (bars.firstChild) bars.removeChild(bars.firstChild);
      var sp = shape(state.pat);
      var hv = sp.h.split(';');
      var n = 14, i;
      for (i = 0; i < n; i++) {
        var bx = PAD + i * ((W - 2 * PAD) / n) + 3;
        var bw = (W - 2 * PAD) / n - 6;
        // per-bar phase offset so the wave travels left to right
        var off = (i / n) * dur;
        var b = svgEl('rect', { x: bx, y: H - PAD, width: bw, height: 4, fill: i % 2 ? BP : MUTE, opacity: 0.85 });
        // scale heights to pixels (max ~140)
        var hpx = hv.map(function (v) { return (Number(v) * 140).toFixed(0); }).join(';');
        var ypx = hv.map(function (v) { return (H - PAD - Number(v) * 140).toFixed(0); }).join(';');
        b.appendChild(svgEl('animate', { attributeName: 'height', values: hpx, dur: dur + 's', repeatCount: 'indefinite', begin: (-off) + 's' }));
        b.appendChild(svgEl('animate', { attributeName: 'y', values: ypx, dur: dur + 's', repeatCount: 'indefinite', begin: (-off) + 's' }));
        bars.appendChild(b);
      }
      note.textContent = sp.note;
      sat.textContent = PAT_NAMES[state.pat] || state.pat.toUpperCase();
    }
    svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: SOFT, 'stroke-width': 1 }));
    svg.appendChild(bars);
    svg.appendChild(sat);
    svg.appendChild(note);
    state._render = build;
    var ctrl = select(state, 'pat', 'patrón de carga', [['pico', 'spike'], ['estado estable', 'steady'], ['rampa', 'ramp'], ['soak', 'soak']]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PATRONES DE CARGA']), el('span', {}, ['elige un patrón'])]),
      el('div', { class: 'lf-body' }, [el('div', {}, [ctrl]), el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, ['Cuatro formas de carga destapan cuatro fallos. El estado estable mide el rendimiento de base; la rampa sube hasta el punto de quiebre; el pico sube de golpe para probar la velocidad de reacción del autoescalado; el soak mantiene la carga durante horas para sacar a la luz fugas de memoria. Los testeros genéricos también mienten cuando cada solicitud es idéntica: el tráfico real necesita longitud de entrada variable y prefijos diversos.'])
    ]));
    build();
  }

  LF.register({
    'cache-aware-router': cacheAwareRouter,
    'cold-start-pipeline': coldStartLayers,
    'model-cascade-router': modelCascadeRouter,
    'prefill-decode-split': prefillDecodeSplit,
    'batch-lane-triage': batchLaneTriage,
    'semantic-cache-hit': semanticCacheHit,
    'edge-bandwidth-pipe': edgeBandwidthPipe,
    'load-pattern-waves': loadPatternWaves
  });
})();
