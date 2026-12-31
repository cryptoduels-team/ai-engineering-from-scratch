/* figures-misc2.js: animated lesson figures spanning Phase 15 (Autonomous
   Systems), Phase 17 (Infrastructure and Production), and Phase 11 (LLM
   Engineering). Loads after lesson-figures.js and registers through
   window.LF.register. Vanilla ES5, no deps, theme via CSS vars. Animation is
   SMIL only (animate / animateMotion / animateTransform). Authoring is the same
   fenced block:
       ```figure
       mx-tool-call-loop
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;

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
  function box(x, y, w, h, fill, stroke) {
    return svgEl('rect', { x: x, y: y, width: w, height: h, rx: 4, fill: fill || 'none', stroke: stroke || SOFT, 'stroke-width': 1.4 });
  }
  function txt(x, y, s, size, fill, anchor) {
    return svgEl('text', { x: x, y: y, 'font-family': 'var(--font-mono,monospace)', 'font-size': size || 11, fill: fill || MUTE, 'text-anchor': anchor || 'middle' }, [document.createTextNode(s)]);
  }

  // ── mx-propose-then-commit: durable record walks propose→review→commit→verify
  // phases/15-autonomous-systems/15-propose-then-commit
  function proposeThenCommit(host) {
    var W = 520, H = 230;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var stages = [
      { x: 40, t: 'PROPONER', s: 'persistir + clave' },
      { x: 170, t: 'REVISAR', s: 'intención · impacto' },
      { x: 300, t: 'COMITEAR', s: 'acuse positivo' },
      { x: 430, t: 'VERIFICAR', s: '¿efecto secundario?' }
    ];
    stages.forEach(function (st, i) {
      svg.appendChild(svgEl('rect', { x: st.x, y: 80, width: 90, height: 50, rx: 4, fill: 'none', stroke: SOFT, 'stroke-width': 1.6 }));
      var active = svgEl('rect', { x: st.x, y: 80, width: 90, height: 50, rx: 4, fill: 'none', stroke: BP, 'stroke-width': 1.6, 'stroke-opacity': 0 });
      active.appendChild(anim('stroke-opacity', '0;1;0', '6.4s', { begin: (i * 1.6) + 's' }));
      svg.appendChild(active);
      svg.appendChild(txt(st.x + 45, 102, st.t, 9, INK));
      svg.appendChild(txt(st.x + 45, 118, st.s, 7.5, MUTE));
      if (i < 3) svg.appendChild(svgEl('path', { d: 'M' + (st.x + 90) + ' 105 L' + (st.x + 130) + ' 105', fill: 'none', stroke: SOFT, 'stroke-width': 1.2 }));
    });
    // the durable record token travels stage to stage and loops
    var rec = svgEl('g', {}, [svgEl('rect', { x: -11, y: -9, width: 22, height: 18, rx: 3, fill: BP }), txt(0, 4, 'rec', 7.5, BG)]);
    rec.appendChild(motion('M85 105 L215 105 L345 105 L475 105', '6.4s', '0s'));
    svg.appendChild(rec);
    // rubber-stamp warning: a fast skip from review straight past commit, flagged
    var stamp = txt(215, 60, 'sello automático: omite la revisión', 8, WARN);
    stamp.appendChild(anim('opacity', '0;0;0;1;1;0', '6.4s', { begin: '1.6s' }));
    svg.appendChild(stamp);
    svg.appendChild(txt(260, 175, 'clave de idempotencia = reenviar devuelve el mismo registro', 8.5, MUTE));
    svg.appendChild(txt(260, 192, 'comitea solo con acuse positivo; verificar confirma que el efecto aterrizó', 8.5, MUTE));
    shell(host, 'PROPONER Y LUEGO COMITEAR', 'una propuesta durable recorre cuatro etapas con puerta', svg,
      'La forma HITL de 2026 no es un prompt Aprobar sincronizado. La acción propuesta se persiste con una clave de idempotencia, se presenta con intención, radio de impacto y un plan de reversión, se comitea solo con acuse positivo, y luego se verifica para confirmar que el efecto secundario realmente ocurrió. El modo de fallo es el sello automático: hacer clic en Aprobar sin revisión. El desafío y la respuesta con una lista de verificación explícita es la mitigación documentada.');
  }

  // ── mx-priority-tiers: four-tier resolver, higher tier always wins ──────────
  // phases/15-autonomous-systems/17-constitutional-ai
  function priorityTiers(host) {
    var W = 520, H = 240;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var tiers = [
      { y: 40, t: '1 · SEGURIDAD + SUPERVISIÓN', c: WARN, w: 380, hard: true },
      { y: 88, t: '2 · ÉTICA', c: BP, w: 300, hard: false },
      { y: 136, t: '3 · DIRECTRICES DE ANTHROPIC', c: MUTE, w: 230, hard: false },
      { y: 184, t: '4 · UTILIDAD', c: SOFT, w: 160, hard: false }
    ];
    tiers.forEach(function (ti, i) {
      var x = (W - ti.w) / 2;
      svg.appendChild(svgEl('rect', { x: x, y: ti.y, width: ti.w, height: 36, rx: 4, fill: 'none', stroke: ti.c, 'stroke-width': i === 0 ? 2 : 1.4 }));
      svg.appendChild(txt(W / 2, ti.y + 23, ti.t, 9.5, ti.hard ? WARN : INK));
    });
    // a request signal rises through the tiers and is resolved at the top tier
    var probe = svgEl('circle', { cx: W / 2 + 130, cy: 202, r: 6, fill: BP });
    probe.appendChild(anim('cy', '202;202;154;106;58;58', '5s'));
    probe.appendChild(anim('cx', (W / 2 + 130) + ';' + (W / 2 + 130) + ';' + (W / 2 + 90) + ';' + (W / 2 + 40) + ';' + (W / 2) + ';' + (W / 2), '5s'));
    svg.appendChild(probe);
    var win = txt(W / 2, 30, 'conflicto → gana el nivel superior', 9, WARN);
    win.appendChild(anim('opacity', '0;0;0;0;1;1', '5s'));
    svg.appendChild(win);
    svg.appendChild(txt(W / 2, 228, 'el nivel 1 está fijado en código: operadores y usuarios no pueden anularlo', 8.5, MUTE));
    shell(host, 'NIVELES DE PRIORIDAD CONSTITUCIONALES', 'cuatro niveles jerarquizados; los conflictos se resuelven hacia arriba', svg,
      'La Constitución de Claude de 2026 jerarquiza el comportamiento en cuatro niveles: seguridad y supervisión humana de apoyo primero, ética segundo, directrices de Anthropic tercero, utilidad al final. Cuando los niveles entran en conflicto gana el superior, la misma forma que las prioridades de Unix o la QoS de red. Las prohibiciones fijadas en código se sitúan por encima de toda la pila y no pueden anularse; todo lo demás se basa en razones dentro de la jerarquía, lo que cambia auditabilidad por generalización a casos no vistos.');
  }

  // ── mx-research-loop: hypothesis→code→run→critique cycle with sandbox + review
  // phases/15-autonomous-systems/05-ai-scientist-v2
  function researchLoop(host) {
    var W = 520, H = 260, CX = 260, CY = 120, R = 78;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var nodes = [
      { a: -90, t: 'idea', c: BP },
      { a: -30, t: '¿novedad?', c: MUTE },
      { a: 30, t: 'experimento', c: BP },
      { a: 90, t: 'ejecución en sandbox', c: WARN },
      { a: 150, t: 'figuras', c: BP },
      { a: 210, t: 'redacción', c: BP }
    ];
    // dashed cycle ring
    var ring = svgEl('circle', { cx: CX, cy: CY, r: R, fill: 'none', stroke: SOFT, 'stroke-width': 1.4, 'stroke-dasharray': '5 5' });
    ring.appendChild(anim('stroke-dashoffset', '40;0', '2.2s'));
    svg.appendChild(ring);
    nodes.forEach(function (n) {
      var rad = n.a * Math.PI / 180;
      var x = CX + R * Math.cos(rad), y = CY + R * Math.sin(rad);
      svg.appendChild(svgEl('circle', { cx: x, cy: y, r: 5, fill: n.c }));
      var lx = CX + (R + 30) * Math.cos(rad), ly = CY + (R + 30) * Math.sin(rad) + 3;
      svg.appendChild(txt(lx, ly, n.t, 8.5, n.c === WARN ? WARN : INK));
    });
    // the loop pointer orbits the ring
    var ptr = svgEl('circle', { cx: 0, cy: 0, r: 7, fill: BP });
    ptr.appendChild(motion('M' + CX + ' ' + (CY - R) + ' A ' + R + ' ' + R + ' 0 1 1 ' + (CX - 0.1) + ' ' + (CY - R) + ' Z', '5s', '0s'));
    svg.appendChild(ptr);
    // center critique label
    svg.appendChild(txt(CX, CY - 4, 'VLM', 9, INK));
    svg.appendChild(txt(CX, CY + 10, 'crítica', 8, MUTE));
    svg.appendChild(txt(CX, 248, 'el 42% de las ejecuciones falla por errores de código; el bucle reentra en el sandbox', 8.5, WARN));
    shell(host, 'BUCLE DE INVESTIGACIÓN AUTÓNOMA', 'idea → experimento → sandbox → crítica, iterado', svg,
      'AI Scientist v2 cierra el bucle de investigación sin plantillas humanas: genera ideas, comprueba novedad, redacta y ejecuta experimentos en un sandbox, tiene un modelo de visión y lenguaje criticar las figuras, y escribe el artículo, iterando sobre la revisión interna. Un artículo generado pasó la revisión de un workshop de ICLR 2025. La evaluación independiente encontró que el 42% de los experimentos falló por errores de código y que la comprobación de novedad a menudo etiquetaba como nuevos métodos establecidos, así que el borde de sandbox del bucle es donde se decide la confiabilidad.');
  }

  // ── mx-speculative-tree: draft proposes K tokens, target verifies, accept/reject
  // phases/17-infrastructure-and-production/05-eagle3-speculative-decoding
  function speculativeTree(host) {
    var W = 520, H = 235;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(30, 95, 70, 44, BG, BP));
    svg.appendChild(txt(65, 113, 'draft', 9, BP));
    svg.appendChild(txt(65, 127, 'head', 8, MUTE));
    svg.appendChild(box(370, 95, 80, 44, BG, INK));
    svg.appendChild(txt(410, 113, 'target', 9, INK));
    svg.appendChild(txt(410, 127, '1 forward', 8, MUTE));
    // K drafted tokens in a row between draft and target; last is rejected
    var ks = [{ x: 140, ok: true }, { x: 190, ok: true }, { x: 240, ok: true }, { x: 290, ok: false }];
    ks.forEach(function (k, i) {
      svg.appendChild(svgEl('rect', { x: k.x, y: 96, width: 30, height: 40, rx: 3, fill: 'none', stroke: SOFT, 'stroke-width': 1.4 }));
      var tok = svgEl('rect', { x: k.x, y: 96, width: 30, height: 40, rx: 3, fill: 'none', stroke: k.ok ? BP : WARN, 'stroke-width': 1.4, opacity: 0 });
      tok.appendChild(anim('opacity', '0;1;1', '4s', { begin: (i * 0.4) + 's' }));
      svg.appendChild(tok);
      svg.appendChild(txt(k.x + 15, 110, 't' + (i + 1), 8, MUTE));
      var mark = txt(k.x + 15, 152, k.ok ? 'aceptar' : 'rechazar', 7.5, k.ok ? BP : WARN);
      mark.appendChild(anim('opacity', '0;0;1;1', '4s', { begin: (i * 0.4) + 's' }));
      svg.appendChild(mark);
    });
    // draft proposes (token flowing right), target verifies (single pulse back)
    var prop = svgEl('circle', { cx: 0, cy: 0, r: 5, fill: BP });
    prop.appendChild(motion('M100 126 L370 126', '4s', '0s'));
    svg.appendChild(prop);
    var verify = svgEl('rect', { x: 365, y: 90, width: 90, height: 54, rx: 4, fill: 'none', stroke: INK, 'stroke-width': 1 });
    verify.appendChild(anim('opacity', '0.2;1;0.2', '4s', { begin: '1.8s' }));
    svg.appendChild(verify);
    svg.appendChild(txt(260, 185, 'los tokens aceptados son gratis; un rechazo cuesta una segunda pasada del target', 8.5, MUTE));
    svg.appendChild(txt(260, 202, 'alpha < ~0,55 → la decodificación especulativa se vuelve neta negativa', 8.5, WARN));
    shell(host, 'DECODIFICACIÓN ESPECULATIVA', 'el draft propone K, el target verifica en una pasada', svg,
      'EAGLE-3 entrena una cabeza draft sobre los estados ocultos del modelo target, así que su distribución sigue al target y la tasa de aceptación alpha cae en la banda de 0,6 a 0,8 en chat general. El draft propone K tokens; el target verifica los K en una sola pasada hacia adelante; los tokens aceptados son gratis amortizados. Pero cada draft rechazado cuesta una segunda pasada del target, así que por debajo de alpha de alrededor de 0,55 la técnica es neta negativa con alta concurrencia. Mide alpha en tráfico real primero, activa el flag después.');
  }

  // ── mx-gateway-fallback: one API fans out to providers, 429 reroutes ────────
  // phases/17-infrastructure-and-production/19-ai-gateways
  function gatewayFallback(host) {
    var W = 520, H = 235;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(40, 95, 80, 46, BG, INK));
    svg.appendChild(txt(80, 113, 'gateway', 9, INK));
    svg.appendChild(txt(80, 128, 'una API', 8, MUTE));
    var prov = [
      { y: 45, t: 'primario', s: '429 sobre cuota', c: WARN, down: true },
      { y: 110, t: 'respaldo', s: 'lo atiende', c: BP, down: false },
      { y: 175, t: 'autoalojado', s: 'repuesto', c: MUTE, down: false }
    ];
    prov.forEach(function (p) {
      svg.appendChild(box(390, p.y - 20, 110, 40, BG, p.c));
      svg.appendChild(txt(445, p.y - 4, p.t, 9, p.c));
      svg.appendChild(txt(445, p.y + 10, p.s, 7.5, MUTE));
    });
    // primary link blocked (warn), fallback link active (blue dash)
    svg.appendChild(svgEl('path', { d: 'M120 108 L388 45', fill: 'none', stroke: WARN, 'stroke-width': 1.2, 'stroke-dasharray': '3 5' }));
    var fb = svgEl('path', { d: 'M120 116 L388 110', fill: 'none', stroke: BP, 'stroke-width': 2, 'stroke-dasharray': '6 4' });
    fb.appendChild(anim('stroke-dashoffset', '20;0', '0.8s'));
    svg.appendChild(fb);
    svg.appendChild(svgEl('path', { d: 'M120 124 L388 175', fill: 'none', stroke: SOFT, 'stroke-width': 1, 'stroke-dasharray': '3 5' }));
    // requests in: first tries primary (bounces), then routes to fallback
    var i;
    for (i = 0; i < 4; i++) {
      var g = svgEl('g', { opacity: 0 }, [svgEl('circle', { cx: 0, cy: 0, r: 5, fill: BP })]);
      g.appendChild(motion('M46 116 L80 116 L445 110', '3s', (i * 0.55) + 's'));
      g.appendChild(anim('opacity', '1;1', '3s', { begin: (i * 0.55) + 's' }));
      svg.appendChild(g);
    }
    var bounce = txt(250, 60, '429 → redirige', 8, WARN);
    bounce.appendChild(anim('opacity', '0.3;1;0.3', '1.6s'));
    svg.appendChild(bounce);
    svg.appendChild(txt(260, 212, 'enrutamiento · respaldo · reintentos · límites de tasa · secretos · observabilidad', 8.5, MUTE));
    shell(host, 'RESPALDO DE GATEWAY DE IA', 'una API se divide; un 429 redirige al siguiente proveedor', svg,
      'Un gateway se sitúa entre tus apps y los proveedores, consolidando enrutamiento, respaldo, reintentos, límites de tasa, referencias de secretos y observabilidad detrás de una API compatible con OpenAI. Cuando el primario devuelve 429 o 5xx, el gateway redirige a un proveedor de respaldo para que la solicitud aún se complete. El reparto de 2026: LiteLLM (MIT, 100+ proveedores, se derrumba cerca de 2000 RPS), Portkey (control-plane, guardrails), Kong AI (el más rápido en su propio benchmark), Bifrost (reintento automático). La residencia de datos impulsa autoalojado vs gestionado.');
  }

  // ── mx-sequential-test: cumulative effect crosses an early-stop boundary ────
  // phases/17-infrastructure-and-production/21-ab-testing-llm-features
  function sequentialTest(host) {
    var W = 520, H = 230, PAD = 36;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var midY = H / 2;
    function px(t) { return PAD + t * (W - 2 * PAD); }
    function py(v) { return midY - v * (midY - PAD); }
    // funnel-shaped sequential boundaries (always-valid): wide early, narrow late
    function bound(sign) {
      var d = '', i;
      for (i = 0; i <= 40; i++) {
        var t = i / 40;
        var b = 0.95 / Math.sqrt(0.04 + t);
        b = Math.min(b, 1.05);
        d += (i ? 'L' : 'M') + px(t).toFixed(1) + ' ' + py(sign * b).toFixed(1) + ' ';
      }
      return d;
    }
    svg.appendChild(svgEl('path', { d: bound(1), fill: 'none', stroke: SOFT, 'stroke-width': 1.4, 'stroke-dasharray': '4 4' }));
    svg.appendChild(svgEl('path', { d: bound(-1), fill: 'none', stroke: SOFT, 'stroke-width': 1.4, 'stroke-dasharray': '4 4' }));
    svg.appendChild(svgEl('line', { x1: PAD, y1: midY, x2: W - PAD, y2: midY, stroke: MUTE, 'stroke-width': 1, 'stroke-dasharray': '2 4' }));
    svg.appendChild(txt(W - PAD, py(1) - 6, 'rechaza H0 (gana B)', 8, BP, 'end'));
    svg.appendChild(txt(W - PAD, midY + 14, 'sin efecto', 8, MUTE, 'end'));
    // cumulative test statistic random-walks up and crosses the upper boundary
    var walk = 'M' + px(0) + ' ' + py(0) + ' L' + px(0.12) + ' ' + py(0.18) + ' L' + px(0.24) + ' ' + py(0.1) +
      ' L' + px(0.36) + ' ' + py(0.34) + ' L' + px(0.48) + ' ' + py(0.46) + ' L' + px(0.6) + ' ' + py(0.62) +
      ' L' + px(0.7) + ' ' + py(0.78);
    var path = svgEl('path', { d: walk, fill: 'none', stroke: BP, 'stroke-width': 2 });
    var len = 600;
    path.setAttribute('stroke-dasharray', len);
    path.appendChild(anim('stroke-dashoffset', len + ';0', '4s'));
    svg.appendChild(path);
    var hit = svgEl('circle', { cx: px(0.7), cy: py(0.78), r: 6, fill: BP });
    hit.appendChild(anim('opacity', '0;0;0;1;1', '4s'));
    svg.appendChild(hit);
    var stop = txt(px(0.7), py(0.78) - 12, 'paro temprano', 8, BP);
    stop.appendChild(anim('opacity', '0;0;0;1;1', '4s'));
    svg.appendChild(stop);
    svg.appendChild(txt(W / 2, H - 10, 'inspeccionar seguido es seguro: la frontera ya pagó cada mirada', 8.5, MUTE));
    shell(host, 'PRUEBA A/B SECUENCIAL', 'el efecto acumulado cruza una frontera siempre válida', svg,
      'Las evals preguntan si el modelo puede hacer el trabajo; las pruebas A/B preguntan si a los usuarios les importa. Las pruebas de horizonte fijo castigan el peeking, así que las plataformas de 2026 usan pruebas secuenciales con fronteras siempre válidas que permanecen amplias al inicio y se estrechan con el tiempo. La estadística acumulada camina al azar hasta que cruza una frontera, y en ese punto detienes y lanzas, o permanece dentro y llamas plano. CUPED reduce la varianza y Benjamini-Hochberg corrige por probar muchas variantes a la vez.');
  }

  // ── mx-schema-funnel: free text → constrained decode → validated typed JSON ──
  // phases/11-llm-engineering/03-structured-outputs
  function schemaFunnel(host) {
    var W = 520, H = 235;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    // free text on the left
    svg.appendChild(box(28, 70, 120, 90, BG, MUTE));
    svg.appendChild(txt(88, 60, 'texto libre', 9, MUTE));
    [82, 100, 118, 136].forEach(function (ly, i) {
      svg.appendChild(svgEl('line', { x1: 40, y1: ly, x2: 40 + [96, 80, 104, 60][i], y2: ly, stroke: SOFT, 'stroke-width': 3 }));
    });
    // constrained-decode grammar gate in the middle
    svg.appendChild(box(210, 80, 100, 70, BG, BP));
    svg.appendChild(txt(260, 70, 'puerta de gramática', 9, BP));
    svg.appendChild(txt(260, 108, 'FSM / CFG', 8, MUTE));
    svg.appendChild(txt(260, 124, 'enmascara logits', 8, MUTE));
    // valid JSON on the right
    svg.appendChild(box(372, 70, 120, 90, BG, INK));
    svg.appendChild(txt(432, 60, 'JSON tipado', 9, INK));
    svg.appendChild(txt(432, 95, '{ name, price,', 8, BP, 'middle'));
    svg.appendChild(txt(432, 110, '  in_stock }', 8, BP, 'middle'));
    // links
    svg.appendChild(svgEl('path', { d: 'M148 115 L210 115', fill: 'none', stroke: SOFT, 'stroke-width': 1.4 }));
    var g2 = svgEl('path', { d: 'M310 115 L372 115', fill: 'none', stroke: BP, 'stroke-width': 2, 'stroke-dasharray': '6 4' });
    g2.appendChild(anim('stroke-dashoffset', '20;0', '0.8s'));
    svg.appendChild(g2);
    // tokens fall through the gate; invalid ones (warn) are masked out, valid pass
    var spec = [{ ok: true, b: '0s' }, { ok: false, b: '0.7s' }, { ok: true, b: '1.4s' }, { ok: true, b: '2.1s' }];
    spec.forEach(function (s) {
      var c = svgEl('circle', { cx: 0, cy: 0, r: 5, fill: s.ok ? BP : WARN, opacity: 0 });
      c.appendChild(anim('opacity', '1;1', '3.2s', { begin: s.b }));
      if (s.ok) {
        c.appendChild(motion('M150 115 L260 115 L432 115', '3.2s', s.b));
      } else {
        c.appendChild(motion('M150 115 L255 115 L255 175', '3.2s', s.b));
      }
      svg.appendChild(c);
    });
    var drop = txt(255, 195, 'token inválido enmascarado en la puerta', 8, WARN);
    svg.appendChild(drop);
    svg.appendChild(txt(260, 218, 'la decodificación restringida prohíbe cualquier token que rompa el esquema', 8.5, MUTE));
    shell(host, 'EMBUDO DE SALIDA ESTRUCTURADA', 'el texto libre se fuerza a través de una gramática hacia JSON tipado', svg,
      'Un LLM devuelve una cadena; tu aplicación necesita JSON tipado. Añadir "responde en JSON" al prompt funciona alrededor del 90% de las veces y falla en el resto. La decodificación restringida cierra la brecha a nivel de token: una máquina de estados finita o una gramática enmascara los logits de modo que cualquier token que rompería el esquema queda prohibido antes de ser muestreado. La salida es JSON válido por construcción, no por posprocesamiento, con una capa Pydantic que valida tipos y reintenta en el raro fallo.');
  }

  // ── mx-tool-call-loop: model emits call JSON → execute → result back → answer
  // phases/11-llm-engineering/09-function-calling
  function toolCallLoop(host) {
    var W = 520, H = 235;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(box(60, 90, 110, 56, BG, BP));
    svg.appendChild(txt(115, 112, 'modelo', 9.5, BP));
    svg.appendChild(txt(115, 128, 'el cerebro', 8, MUTE));
    svg.appendChild(box(350, 90, 110, 56, BG, INK));
    svg.appendChild(txt(405, 112, 'tu código', 9.5, INK));
    svg.appendChild(txt(405, 128, 'las manos', 8, MUTE));
    // top arc: model emits call JSON to code
    var out = svgEl('path', { d: 'M170 100 C 240 50, 290 50, 350 100', fill: 'none', stroke: BP, 'stroke-width': 1.8, 'stroke-dasharray': '6 4' });
    out.appendChild(anim('stroke-dashoffset', '20;0', '0.8s'));
    svg.appendChild(out);
    svg.appendChild(txt(260, 56, 'call: get_weather("Tokyo")', 8.5, BP));
    // bottom arc: code returns result to model
    var back = svgEl('path', { d: 'M350 136 C 290 186, 240 186, 170 136', fill: 'none', stroke: INK, 'stroke-width': 1.8, 'stroke-dasharray': '6 4' });
    back.appendChild(anim('stroke-dashoffset', '0;20', '0.8s'));
    svg.appendChild(back);
    svg.appendChild(txt(260, 182, 'resultado: 15°C', 8.5, INK));
    // a token rides the out arc, then a result token rides back, looping
    var callTok = svgEl('rect', { x: -10, y: -7, width: 20, height: 14, rx: 2, fill: BP });
    callTok.appendChild(motion('M170 100 C 240 50, 290 50, 350 100', '2.8s', '0s'));
    callTok.appendChild(anim('opacity', '1;1;0;0', '2.8s'));
    svg.appendChild(callTok);
    var resTok = svgEl('rect', { x: -10, y: -7, width: 20, height: 14, rx: 2, fill: INK, opacity: 0 });
    resTok.appendChild(motion('M350 136 C 290 186, 240 186, 170 136', '2.8s', '1.4s'));
    resTok.appendChild(anim('opacity', '0;1;1;0', '2.8s', { begin: '1.4s' }));
    svg.appendChild(resTok);
    svg.appendChild(txt(260, 215, 'el bucle hasta que el modelo deja de solicitar llamadas, y luego responde', 8.5, MUTE));
    shell(host, 'BUCLE DE LLAMADAS A FUNCIONES', 'el modelo emite JSON de llamada; tu código lo ejecuta y devuelve el resultado', svg,
      'Un LLM solo genera texto, así que no puede comprobar el clima ni consultar una base de datos. Las llamadas a funciones son el protocolo que cierra la brecha: el modelo emite JSON estructurado que nombra qué función llamar con qué argumentos, tu código la ejecuta, y el resultado se devuelve a la conversación. El modelo es el cerebro, tus herramientas son las manos, el bucle es el sistema nervioso. Se repite hasta que el modelo deja de solicitar llamadas y produce una respuesta final, con guardias contra llamadas paralelas y bucles infinitos de herramientas.');
  }

  LF.register({
    'mx-propose-then-commit': proposeThenCommit,
    'mx-priority-tiers': priorityTiers,
    'mx-research-loop': researchLoop,
    'mx-speculative-tree': speculativeTree,
    'mx-gateway-fallback': gatewayFallback,
    'mx-sequential-test': sequentialTest,
    'mx-schema-funnel': schemaFunnel,
    'mx-tool-call-loop': toolCallLoop
  });
})();
