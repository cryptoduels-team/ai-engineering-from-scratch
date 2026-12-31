/* figures-claude-certifications.js: interactive mechanism labs for the Claude
   certification curriculum. Loads after lesson-figures.js and topic figure
   modules, then registers through window.LF. Vanilla ES5, no dependencies. */
(function () {
  'use strict';

  var LF = window.LF;
  if (!LF) return;

  var el = LF.el;
  var svgEl = LF.svgEl;
  var slider = LF.slider;
  var select = LF.select;
  var clamp = LF.clamp;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }
  var INK = 'var(--ink,#1a1a1a)';
  var MUTE = 'var(--ink-mute,#777)';
  var BP = 'var(--blueprint,#3553ff)';
  var BG = 'var(--bg,#fafaf5)';
  var SURF = 'var(--bg-surface,#eee)';
  var RULE = 'var(--rule-soft,#ddd)';
  var WARN = 'var(--warn,#b8870f)';
  var STRONG = { 'text-anchor': 'middle', 'font-weight': 700 };
  var SMALL = { 'font-size': 10 };
  var VALUE = { 'text-anchor': 'end', 'font-weight': 700 };

  function ensureStyles() {
    if (document.getElementById('cert-figure-styles')) return;
    var style = document.createElement('style');
    style.id = 'cert-figure-styles';
    style.textContent = [
      '.cf-status{font-family:var(--font-display,monospace);font-size:clamp(2rem,7vw,3.4rem);line-height:1;color:var(--blueprint,#3553ff)}',
      '.cf-status small{display:block;margin-top:8px;font-family:var(--font-mono,monospace);font-size:.68rem;line-height:1.45;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-soft,#555)}',
      '.cf-lanes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px}',
      '.cf-lane{padding:10px;border:1px solid var(--rule-soft,#ddd);font-family:var(--font-mono,monospace);font-size:.68rem;text-align:center;color:var(--ink-mute,#777)}',
      '.cf-lane.is-active{border-color:var(--blueprint,#3553ff);background:var(--blueprint-tint,rgba(53,83,255,.08));color:var(--blueprint,#3553ff)}',
      '.lesson-figure .lf-out svg.cf-strip{max-width:460px;margin:0 auto 14px}',
      '@media(max-width:640px){.cf .lf-head{flex-direction:column;align-items:flex-start;gap:4px}.cf-lanes{grid-template-columns:1fr}.lesson-figure .lf-out svg.cf-strip{width:calc(100% + 24px);max-width:none;margin:0 -12px 14px}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function shell(host, config, controls, output) {
    ensureStyles();
    host.setAttribute('data-static-time', '3.2');
    host.appendChild(el('div', { class: 'lf cf' }, [
      el('div', { class: 'lf-head' }, [
        el('span', { class: 'lf-label' }, [config.title]),
        el('span', {}, [config.hint])
      ]),
      el('div', { class: 'lf-body' }, [controls, output]),
      el('div', { class: 'lf-cap' }, [config.caption])
    ]));
  }

  function anim(attr, values, dur, extra) {
    var attrs = { attributeName: attr, values: values, dur: dur + 's', repeatCount: 'indefinite' };
    for (var key in extra) attrs[key] = extra[key];
    return svgEl(extra && extra.type ? 'animateTransform' : 'animate', attrs);
  }

  function add(svg, tag, attrs) {
    return svg.appendChild(svgEl(tag, attrs));
  }

  function txt(svg, x, y, s, fill, extra) {
    var attrs = { x: x, y: y, fill: fill || MUTE };
    for (var key in extra) attrs[key] = extra[key];
    return svg.appendChild(svgEl('text', attrs, [document.createTextNode(s)]));
  }

  function packet(svg, d, a, b, dur) {
    var t = '0;' + a + ';' + b + ';1';
    var dot = add(svg, 'circle', { r: 4, fill: BP, stroke: BG, 'stroke-width': 1.5, opacity: '0' });
    dot.appendChild(anim('opacity', '0;1;0;0', dur, { calcMode: 'discrete', keyTimes: t }));
    dot.appendChild(svgEl('animateMotion', { path: d, dur: dur + 's', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: t }));
  }

  function link(svg, d, a, b) {
    add(svg, 'path', { d: d, fill: 'none', stroke: RULE, 'stroke-width': 1.4 });
    packet(svg, d, a, b, 4);
  }

  function flowIn(svg, values, cy) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    values.forEach(function (value, i) {
      var y = cy + (i - (values.length - 1) / 2) * 24;
      add(svg, 'rect', { x: 2, y: y - 10, width: 70, height: 20, rx: 10, fill: SURF, stroke: RULE });
      txt(svg, 37, y + 4, String(value), INK, STRONG);
      link(svg, 'M72 ' + y + 'C96 ' + y + ' 94 ' + cy + ' 118 ' + cy, (0.06 + i * 0.06).toFixed(2), (0.26 + i * 0.06).toFixed(2));
    });
    add(svg, 'circle', { cx: 132, cy: cy, r: 14, fill: BG, stroke: BP, 'stroke-width': 1.6 });
    txt(svg, 132, cy + 4, 'f', BP, STRONG);
  }

  function fill(svg, y, w, h, color, a) {
    add(svg, 'path', { d: 'M160 ' + (y + h / 2) + 'h' + w, stroke: color, 'stroke-width': h, 'stroke-dasharray': w + ' 999' })
      .appendChild(anim('stroke-dashoffset', w + ';' + w + ';0;0;' + w, 4, {
        calcMode: 'spline', keyTimes: '0;' + a + ';' + (a + 0.2).toFixed(2) + ';0.94;1',
        keySplines: '0 0 1 1;0.23 1 0.32 1;0 0 1 1;0.4 0 1 1'
      }));
  }

  function gauge(svg, name, percent, color, marks, zones) {
    var value = clamp(Math.round(percent), 0, 100);
    link(svg, 'M146 36H160', 0.34, 0.4);
    txt(svg, 160, 20, name, MUTE, SMALL);
    txt(svg, 318, 40, value + '%', color, VALUE);
    add(svg, 'rect', { x: 160, y: 28, width: 126, height: 16, fill: RULE, 'fill-opacity': 0.6 });
    (zones || []).forEach(function (zone) {
      add(svg, 'rect', { x: 160 + zone[0] * 1.26, y: 28, width: (zone[1] - zone[0]) * 1.26, height: 16, fill: zone[2], 'fill-opacity': 0.3 });
    });
    fill(svg, 32, value * 1.26, 8, color, 0.42);
    marks.forEach(function (mark) {
      add(svg, 'path', { d: 'M' + (160 + mark * 1.26) + ' 24V48', stroke: INK });
      txt(svg, 160 + mark * 1.26, 62, String(mark), MUTE, { 'text-anchor': 'middle' });
    });
  }

  function stageRail(svg, steps, step) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var gap = 272 / (steps.length - 1);
    var end = 24 + step * gap;
    add(svg, 'path', { d: 'M24 30H296', stroke: RULE, 'stroke-width': 2 });
    add(svg, 'path', { d: 'M24 30H' + end, stroke: BP, 'stroke-width': 2 });
    steps.forEach(function (item, i) {
      var x = 24 + i * gap;
      var edge = i === 0 ? 'start' : i === steps.length - 1 ? 'end' : 'middle';
      add(svg, 'circle', { cx: x, cy: 30, r: 9, fill: i <= step ? BP : SURF, stroke: i <= step ? BP : RULE });
      txt(svg, x, 34, String(i + 1), i <= step ? BG : MUTE, STRONG);
      txt(svg, edge === 'start' ? 6 : edge === 'end' ? 314 : x, i % 2 ? 58 : 12, item.name, i === step ? BP : MUTE, { 'text-anchor': edge, 'font-weight': i === step ? 700 : 400 });
    });
    var ring = svgEl('circle', { r: 11, fill: 'none', stroke: BP, 'stroke-width': 2 });
    ring.appendChild(anim('transform', '1;1.9', 1.8, { type: 'scale' }));
    ring.appendChild(anim('opacity', '0.8;0', 1.8));
    svg.appendChild(svgEl('g', { transform: 'translate(' + end + ' 30)' }, [ring]));
    if (step) packet(svg, 'M24 30H' + end, 0.05, 0.55, 2.4);
  }

  function lab(host, config, state, controls, parts, render, height) {
    var svg = svgEl('svg', { class: 'cf-strip', viewBox: '0 0 320 ' + height, 'font-family': 'var(--font-mono,monospace)', 'font-size': 11 });
    var status = el('div', { class: 'cf-status', 'aria-live': 'polite' });
    var out = {
      meta: el('div', { class: 'lf-meta' }),
      formula: el('div', { class: 'lf-formula' }),
      say: function (main, detail) { status.innerHTML = main + '<small>' + detail + '</small>'; }
    };
    state._render = function () { render(svg, out); };
    shell(host, config,
      el('div', { class: controls.length > 1 ? 'lf-grid' : '' }, controls.map(function (c) { return slider(state, c[0], c[1], c[2], c[3], c[4]); })),
      el('div', { class: 'lf-out' }, [svg, status].concat(parts, [out.meta, out.formula])));
    state._render();
  }

  function makeDecision(config) {
    return function (host) {
      var state = { a: config.a.defaultValue, b: config.b.defaultValue };
      lab(host, config, state, [['a', config.a.label, 0, 100, 1], ['b', config.b.label, 0, 100, 1]], [], function (svg, out) {
        var scores = config.choices.map(function (choice) {
          return clamp(choice.base + choice.a * ((state.a - 50) / 50) + choice.b * ((state.b - 50) / 50), 0, 100);
        });
        var best = scores.indexOf(Math.max.apply(null, scores));
        flowIn(svg, [state.a, state.b], 42);
        link(svg, 'M146 42C154 42 152 ' + (21 + best * 26) + ' 160 ' + (21 + best * 26), 0.34, 0.42);
        config.choices.forEach(function (choice, i) {
          var value = Math.round(scores[i]);
          var color = i === best ? BP : MUTE;
          txt(svg, 160, 13 + i * 26, choice.name, MUTE, SMALL);
          txt(svg, 310, 13 + i * 26, value + '%', color, { 'text-anchor': 'end', 'font-size': 10, 'font-weight': 700 });
          add(svg, 'rect', { x: 160, y: 18 + i * 26, width: 150, height: 6, fill: RULE, 'fill-opacity': 0.6 });
          fill(svg, 18 + i * 26, value * 1.5, 6, color, 0.42 + i * 0.05);
        });
        out.say(config.choices[best].name, config.choices[best].why);
        out.meta.textContent = config.a.label + ' ' + state.a + '  ·  ' + config.b.label + ' ' + state.b + '  ·  ajuste ' + Math.round(scores[best]) + '%';
        out.formula.textContent = config.formula;
      }, 84);
    };
  }

  function makeThreshold(config) {
    return function (host) {
      var state = { signal: config.signal.defaultValue, impact: config.impact.defaultValue, cut: config.cut };
      var lanes = config.decisions.map(function (name) { return el('div', { class: 'cf-lane' }, [name]); });
      lab(host, config, state, [
        ['signal', config.signal.label, 0, 100, 1],
        ['impact', config.impact.label, 0, 100, 1],
        ['cut', config.thresholdLabel, 20, 80, 1]
      ], [el('div', { class: 'cf-lanes' }, lanes)], function (svg, out) {
        var value = Math.round(state.signal * config.signalWeight + state.impact * (1 - config.signalWeight));
        var band = state.cut + config.escalationBand;
        var top = Math.min(100, band);
        var index = value < state.cut ? 0 : value < band ? 1 : 2;
        lanes.forEach(function (lane, laneIndex) { lane.classList.toggle('is-active', laneIndex === index); });
        flowIn(svg, [state.signal, state.impact], 36);
        gauge(svg, config.scoreLabel, value, index === 2 ? WARN : BP, [state.cut, top], [[0, state.cut, RULE], [state.cut, top, BP], [top, 100, WARN]]);
        out.say(config.decisions[index], config.reasons[index]);
        out.meta.textContent = config.signal.label + ' ' + state.signal + '  ·  ' + config.impact.label + ' ' + state.impact + '  ·  puntuación ' + value + '  ·  umbral ' + state.cut;
        out.formula.textContent = config.formula;
      }, 68);
    };
  }

  function makePipeline(config) {
    return function (host) {
      var state = { step: 0 };
      var id = LF.uid('cf-stages');
      lab(host, config, state, [['step', config.controlLabel, 0, config.steps.length - 1, 1]], [], function (svg, out) {
        stageRail(svg, config.steps, state.step);
        add(svg, 'desc', { id: id }).appendChild(document.createTextNode(config.steps.map(function (item, i) {
          return (i + 1) + '. ' + item.name + (i < state.step ? ' (verificado)' : i === state.step ? ' (activo)' : '');
        }).join(', ')));
        out.say(config.steps[state.step].name, config.steps[state.step].detail);
        out.meta.textContent = 'etapa ' + (state.step + 1) + ' de ' + config.steps.length + '  ·  ' + config.formula;
      }, 64);
    };
  }

  function makeEquation(config) {
    return function (host) {
      var state = { a: config.a.defaultValue, b: config.b.defaultValue };
      lab(host, config, state, ['a', 'b'].map(function (key) {
        return [key, config[key].label, config[key].min, config[key].max, config[key].step];
      }), [], function (svg, out) {
        var result = config.calculate(state.a, state.b);
        flowIn(svg, [state.a, state.b], 36);
        gauge(svg, config.meterLabel, result.percent, result.warning ? WARN : BP, []);
        out.say(result.value, result.status);
        out.meta.textContent = result.meta;
        out.formula.textContent = result.formula;
      }, 56);
    };
  }

  function makeReadiness(config) {
    return function (host) {
      var keys = ['knowledge', 'practice', 'evidence'];
      var state = { knowledge: 55, practice: 35, evidence: 25 };
      lab(host, config, state, keys.map(function (key, i) { return [key, config.labels[i], 0, 100, 1]; }), [], function (svg, out) {
        var values = keys.map(function (key) { return state[key]; });
        var value = Math.round(values[0] * config.weights[0] + values[1] * config.weights[1] + values[2] * config.weights[2]);
        flowIn(svg, values, 36);
        gauge(svg, 'preparación de la ruta', value, value < 60 ? WARN : BP, [60, 80]);
        out.say(value + '%', value >= 80 ? config.ready : value >= 60 ? config.near : config.build);
        out.meta.textContent = config.formula + '  ·  dimensión más débil: ' + keys[values.indexOf(Math.min.apply(null, values))];
      }, 72);
    };
  }

  function contextCache(host) {
    var state = { mode: 'prefix' };
    var stage = el('div');
    state._render = function () {
      while (stage.firstChild) stage.removeChild(stage.firstChild);
      var figure = window.LESSON_FIGURES && window.LESSON_FIGURES[state.mode === 'prefix' ? 'prompt-cache-hit' : 'semantic-cache'];
      if (figure) figure(stage, {});
    };
    shell(host, {
      title: 'LABORATORIO DE CACHÉ DE CONTEXTO',
      hint: 'cambia de mecanismo y luego arrastra los controles',
      caption: 'La caché de prefijo evita repetir el cómputo del prompt. La caché semántica reutiliza una respuesta previa para una consulta similar. Una es exacta y del lado del proveedor; la otra es aproximada y del lado de la aplicación, así que su umbral es una decisión de seguridad.'
    }, el('div', { class: 'lf-grid' }, [
      select(state, 'mode', 'mecanismo de caché', [['caché de prefijo del proveedor', 'prefix'], ['caché semántica de la aplicación', 'semantic']])
    ]), el('div', { class: 'lf-out' }, [stage]));
    state._render();
  }

  var decisions = {
    '01-claude-model-fit': {
      title: 'CALCULADORA DE AJUSTE DE MODELO', hint: 'cambia la latencia y la demanda de razonamiento',
      a: { label: 'presión de latencia', defaultValue: 65 }, b: { label: 'complejidad de razonamiento', defaultValue: 55 },
      choices: [
        { name: 'Haiku', base: 60, a: 34, b: -28, why: 'Usa el nivel más rápido cuando la latencia domina y la tarea está acotada.' },
        { name: 'Sonnet', base: 76, a: 4, b: 8, why: 'Usa el nivel equilibrado cuando importan tanto la velocidad como el razonamiento.' },
        { name: 'Opus', base: 58, a: -24, b: 36, why: 'Usa el nivel de razonamiento más fuerte solo cuando la complejidad de la tarea merece el costo.' }
      ],
      formula: 'ajuste = base + coeficiente de latencia + coeficiente de razonamiento',
      caption: 'La selección de modelo es una decisión de carga de trabajo, no del ranking. Mueve las restricciones y observa cómo cambia el mejor ajuste.'
    },
    '16-multi-agent-topology': {
      title: 'TOPOLOGÍA DE ORQUESTACIÓN', hint: 'cambia el acoplamiento y el paralelismo',
      a: { label: 'acoplamiento de tareas', defaultValue: 55 }, b: { label: 'trabajo paralelo', defaultValue: 60 },
      choices: [
        { name: 'Agente único', base: 72, a: 22, b: -30, why: 'Mantén un contexto cuando los pasos dependen mucho entre sí.' },
        { name: 'Supervisor', base: 74, a: 5, b: 10, why: 'Usa un supervisor cuando el trabajo puede dividirse pero las decisiones aún necesitan un solo dueño.' },
        { name: 'Enjambre de pares', base: 55, a: -28, b: 36, why: 'Usa pares solo para trabajo independiente con contratos de fusión explícitos.' }
      ],
      formula: 'el ajuste de topología equilibra el costo de dependencia contra el paralelismo disponible',
      caption: 'Más agentes añaden costo de coordinación. El paralelismo ayuda solo cuando las tareas son lo bastante independientes para fusionarse con seguridad.'
    },
    '18-tool-discovery-contract': {
      title: 'PRESUPUESTO DE DESCUBRIMIENTO DE HERRAMIENTAS', hint: 'cambia el número de herramientas y la ambigüedad',
      a: { label: 'herramientas disponibles', defaultValue: 45 }, b: { label: 'ambigüedad de la solicitud', defaultValue: 50 },
      choices: [
        { name: 'Exponer todo', base: 70, a: -36, b: -12, why: 'Expón todo solo cuando el registro es pequeño y la intención es clara.' },
        { name: 'Descubrimiento progresivo', base: 78, a: 20, b: 16, why: 'Revela un conjunto pequeño y relevante, y expándelo solo cuando sea necesario.' },
        { name: 'Flujo de trabajo fijo', base: 60, a: -8, b: 26, why: 'Usa una secuencia fija cuando la ambigüedad es alta pero el proceso se conoce.' }
      ],
      formula: 'la calidad de selección cae cuando aumentan las herramientas irrelevantes y la intención ambigua',
      caption: 'Un modelo no puede elegir bien a partir de una lista de herramientas ilimitada. El descubrimiento progresivo hace más pequeña la superficie de selección antes de la ejecución.'
    },
    '22-sla-value-tradeoff': {
      title: 'INTERCAMBIO ENTRE VALOR Y SLA', hint: 'cambia el impacto comercial y la demanda de fiabilidad',
      a: { label: 'impacto comercial', defaultValue: 65 }, b: { label: 'demanda de fiabilidad', defaultValue: 70 },
      choices: [
        { name: 'Flujo asistido', base: 74, a: -12, b: -20, why: 'Mantén a una persona en control cuando el valor es moderado o la incertidumbre sigue alta.' },
        { name: 'Automatización vigilada', base: 78, a: 8, b: 12, why: 'Automatiza la ruta común con puertas medibles y respaldo explícito.' },
        { name: 'Servicio determinista', base: 54, a: 20, b: 32, why: 'Mueve los invariantes críticos fuera del modelo cuando domina la fiabilidad.' }
      ],
      formula: 'ajuste de arquitectura = valor comercial capturado menos exposición al fallo',
      caption: 'La mejor arquitectura de IA es la superficie probabilística más pequeña que aún captura el valor deseado.'
    },
    '23-architecture-tradeoff': {
      title: 'ELECCIÓN DE ARQUITECTURA', hint: 'cambia la frescura y la complejidad del flujo de trabajo',
      a: { label: 'frescura del conocimiento', defaultValue: 70 }, b: { label: 'complejidad del flujo de trabajo', defaultValue: 55 },
      choices: [
        { name: 'Solo prompt', base: 70, a: -28, b: -18, why: 'Consérvalo solo en prompt para conocimiento estable y una transformación acotada.' },
        { name: 'Servicio RAG', base: 68, a: 36, b: -5, why: 'Recupera cuando las respuestas dependan de conocimiento cambiante o privado.' },
        { name: 'Flujo de agente', base: 58, a: 4, b: 38, why: 'Añade un agente solo cuando el sistema deba elegir y secuenciar acciones.' }
      ],
      formula: 'empieza con la arquitectura más simple que satisfaga las necesidades de frescura y de acción',
      caption: 'El prompting, la recuperación y los agentes resuelven problemas distintos. La complejidad debe entrar solo cuando el requisito lo exija.'
    }
  };

  var thresholds = {
    '02-responsible-ai-risk': ['RIESGO DE IA RESPONSABLE', 'incertidumbre del modelo', 'impacto en el usuario', ['permitir', 'revisión humana', 'bloquear y escalar'], ['El uso de bajo riesgo se mantiene dentro de la política.', 'Una persona revisora debe resolver la incertidumbre antes del lanzamiento.', 'La incertidumbre de alto impacto cruza el límite de parada.']],
    '06-data-analysis-confidence': ['CONFIANZA DEL ANÁLISIS', 'vacíos de evidencia', 'impacto de la decisión', ['publicar con advertencia', 'verificar la fuente', 'detener el análisis'], ['La evidencia respalda una conclusión acotada.', 'Recalcula o recupera la evidencia faltante.', 'No conviertas evidencia débil en una decisión confiada.']],
    '07-human-review-threshold': ['TRASPASO A UNA PERSONA', 'incertidumbre del modelo', 'costo de reversibilidad', ['completar automáticamente', 'solicitar revisión', 'escalar al propietario'], ['La acción es de bajo riesgo y reversible.', 'Una persona debería confirmar la acción propuesta.', 'El propietario responsable debe decidir.']],
    '11-mcp-permission-boundary': ['LÍMITE DE PERMISOS MCP', 'privilegio solicitado', 'sensibilidad del recurso', ['permitir llamada acotada', 'requiere aprobación', 'denegar la solicitud'], ['La llamada se mantiene dentro del contrato de mínimo privilegio.', 'Una persona debe aprobar el alcance ampliado.', 'La capacidad solicitada excede el límite del servidor.']],
    '13-secrets-threat-model': ['RIESGO DE EXPOSICIÓN DE SECRETOS', 'probabilidad de exposición', 'radio de impacto de las credenciales', ['continuar con seguridad', 'rotar e investigar', 'contener el incidente'], ['Ningún secreto cruza el límite del modelo o del registro.', 'Trata una exposición posible como señal de incidente.', 'Revoca el acceso antes de hacer nada más.']],
    '20-batch-review-confidence': ['PUERTA DE REVISIÓN DE LOTE', 'incertidumbre de extracción', 'criticidad del registro', ['aceptar el lote', 'muestrear y revisar', 'poner el lote en cuarentena'], ['El lote cumple el piso de calidad.', 'Inspecciona una muestra ponderada por riesgo antes del lanzamiento.', 'Detén la propagación hasta entender el modo de fallo.']],
    '21-provenance-escalation': ['PUERTA DE PROCEDENCIA', 'afirmaciones sin respaldo', 'consecuencia de la decisión', ['responder con citas', 'recuperar evidencia', 'escalar la incertidumbre'], ['Cada afirmación material tiene evidencia trazable.', 'El sistema debe recuperar o solicitar el respaldo faltante.', 'La consecuencia es demasiado alta para una respuesta sin respaldo.']],
    '27-governance-approval-flow': ['APROBACIÓN DE GOBERNANZA', 'desviación de la política', 'población afectada', ['lanzamiento estándar', 'aprobación de riesgo', 'parada ejecutiva'], ['Los controles normales cubren este lanzamiento.', 'La desviación necesita una aceptación de riesgo registrada.', 'El cambio excede la autoridad delegada.']]
  };

  var pipelines = {
    '03-prompt-contract': ['CONTRATO DE PROMPT', 'etapa del contrato', ['Intención', 'Entradas', 'Restricciones', 'Salida', 'Pruebas'], ['Define la decisión que el modelo debe respaldar.', 'Nombra el contexto requerido y rechaza campos faltantes.', 'Estado límites, reglas de negativa e invariantes.', 'Declara la forma exacta que consume el código aguas abajo.', 'Ejecuta casos normales, de borde, adversarios y con datos faltantes.']],
    '05-document-vision-pipeline': ['PIPELINE DE DOCUMENTO Y VISIÓN', 'etapa del pipeline', ['Ingesta', 'Segmentar', 'Extraer', 'Validar', 'Enrutar'], ['Preserva la identidad de página e imagen.', 'Divide por límites semánticos y visuales.', 'Devuelve campos con coordenadas de origen.', 'Verifica esquema, totales y consistencia entre páginas.', 'Envía los casos de baja confianza al responsable correcto.']],
    '08-messages-lifecycle': ['CICLO DE VIDA DE LA API DE MENSAJES', 'etapa de la solicitud', ['Componer', 'Enviar', 'Inspeccionar', 'Continuar', 'Registrar'], ['Construye roles ordenados, bloques de contenido y límites.', 'Envía un límite de solicitud explícito.', 'Lee el motivo de parada, el uso y los bloques devueltos.', 'Añade resultados de herramientas o el siguiente turno del usuario.', 'Persiste la traza necesaria para depuración y costo.']],
    '09-structured-output-recovery': ['RECUPERACIÓN DE SALIDA ESTRUCTURADA', 'etapa de recuperación', ['Generar', 'Analizar', 'Validar', 'Reparar', 'Escalar'], ['Pide el esquema declarado.', 'Trata la respuesta como bytes no confiables.', 'Verifica tipos, rangos e invariantes de negocio.', 'Reintenta con el error de validación exacto una vez.', 'Devuelve un fallo tipado en vez de adivinar.']],
    '12-agent-hook-lifecycle': ['CICLO DE VIDA DE HOOKS DEL AGENTE', 'etapa del hook', ['Inicio', 'Pre-herramienta', 'Ejecutar', 'Post-herramienta', 'Parada'], ['Crea contexto de traza y de política.', 'Autoriza argumentos antes de efectos secundarios.', 'Ejecuta la operación acotada.', 'Registra salida, costo y estado cambiado.', 'Cierra recursos y publica el resultado terminal.']],
    '14-eval-observability-loop': ['BUCLE DE EVALUACIÓN Y OBSERVABILIDAD', 'etapa de retroalimentación', ['Conjunto de datos', 'Ejecutar', 'Puntuar', 'Traza', 'Mejorar'], ['Versiona casos representativos y cortes de fallo.', 'Ejecuta la configuración candidata exacta.', 'Mide tarea, seguridad, latencia y costo.', 'Conecta fallos agregados con trazas individuales.', 'Cambia una hipótesis y luego vuelve a ejecutar el mismo conjunto.']],
    '15-team-agent-loop': ['BUCLE DEL AGENTE DE EQUIPO', 'etapa del equipo', ['Planificar', 'Asignar', 'Ejecutar', 'Revisar', 'Fusionar'], ['Escribe criterios de aceptación y propiedad.', 'Da a cada agente una superficie acotada y sin solaparse.', 'Produce trabajo inspeccionable y evidencia de verificación.', 'Verifica corrección, conflictos y alcance faltante.', 'Integra solo después de que todos los contratos coincidan.']],
    '19-memory-rule-precedence': ['PRECEDENCIA DE MEMORIA Y REGLAS', 'etapa de resolución', ['Solicitud actual', 'Reglas del repositorio', 'Código en vivo', 'Memoria del proyecto', 'Valores globales'], ['La instrucción explícita más reciente gana dentro de la autoridad.', 'Aplica el contrato de proyecto mantenido más cercano.', 'Verifica el comportamiento contra la implementación actual.', 'Usa contexto duradero solo después de buscar deriva.', 'Recurre a preferencias generales al final.']],
    '25-identity-permission-path': ['RUTA DE IDENTIDAD Y PERMISOS', 'etapa de autorización', ['Autenticar', 'Resolver actor', 'Autorizar', 'Ejecutar', 'Auditar'], ['Verifica la identidad presentada.', 'Vincula identidad de usuario, inquilino y servicio delegado.', 'Evalúa recurso y acción con mínimo privilegio.', 'Ejecuta solo la operación autorizada.', 'Registra actor, decisión, objetivo y resultado.']],
    '28-adr-lifecycle': ['CICLO DE VIDA DE ADR', 'etapa de decisión', ['Contexto', 'Opciones', 'Decisión', 'Consecuencias', 'Revisitar'], ['Estado la restricción y por qué se necesita una decisión.', 'Compara alternativas viables con los mismos criterios.', 'Nombra la opción elegida y el propietario responsable.', 'Registra beneficios, costos, riesgos y seguimientos.', 'Reabre cuando cambia un supuesto o una métrica.']]
  };

  var figures = {
    '00-certification-route-map': makeReadiness({
      title: 'PREPARACIÓN DE LA RUTA DE CERTIFICACIÓN', hint: 'puntúa evidencia, no confianza', labels: ['conocimiento del examen', 'práctica cronometrada', 'evidencia entregada'], weights: [0.35, 0.3, 0.35],
      ready: 'lista para un simulacro completo cronometrado', near: 'cierra la dimensión más débil y vuelve a probar', build: 'vuelve a las lecciones y produce evidencia',
      formula: '35% conocimiento + 30% práctica cronometrada + 35% artefactos',
      caption: 'La preparación no es qué tan familiar se siente el plano. Es lo que puedes explicar, hacer bajo presión de tiempo y demostrar con un artefacto.'
    }),
    '04-context-cache': contextCache,
    '10-tool-loop-budget': makeEquation({
      title: 'PRESUPUESTO DEL BUCLE DE HERRAMIENTAS', hint: 'cambia el límite de llamadas y la tasa de éxito', meterLabel: 'finalización exitosa',
      a: { label: 'llamadas máximas a herramientas', min: 1, max: 20, step: 1, defaultValue: 8 }, b: { label: 'éxito por llamada (%)', min: 10, max: 95, step: 1, defaultValue: 65 },
      calculate: function (calls, success) { var p = 1 - Math.pow(1 - success / 100, calls); return { value: esNum((p * 100).toFixed(1)) + '%', status: calls > 12 ? 'La finalización sube, pero la exposición a un bucle descontrolado es ahora alta.' : 'Acota el bucle e inspecciona cada motivo de parada.', percent: p * 100, warning: calls > 12, meta: calls + ' llamadas como máximo  ·  ' + success + '% de probabilidades de que cada llamada avance la tarea', formula: 'P(al menos un éxito) = 1 - (1 - p)^calls' }; },
      caption: 'Un bucle de herramientas necesita un presupuesto de llamadas explícito, condiciones terminales y un fallo tipado. Más reintentos pueden subir la finalización mientras suben también la latencia, el costo y el riesgo de efectos secundarios.'
    }),
    '17-session-context-budget': makeEquation({
      title: 'PRESUPUESTO DE CONTEXTO DE SESIÓN', hint: 'cambia el historial y la compactación', meterLabel: 'contexto consumido',
      a: { label: 'tokens crudos del historial', min: 1000, max: 200000, step: 1000, defaultValue: 80000 }, b: { label: 'retenido en compactación (%)', min: 5, max: 100, step: 1, defaultValue: 35 },
      calculate: function (tokens, retained) { var used = Math.round(tokens * retained / 100); var pct = used / 100000 * 100; return { value: used.toLocaleString('en-US') + ' tokens', status: pct > 80 ? 'Compacta de nuevo o recupera bajo demanda antes de continuar.' : 'La sesión preserva las decisiones mientras deja espacio para trabajo nuevo.', percent: pct, warning: pct > 80, meta: tokens.toLocaleString('en-US') + ' tokens crudos  ·  ' + retained + '% retenido tras la compactación', formula: 'contexto activo = tokens del historial × fracción retenida' }; },
      caption: 'La memoria de sesión debería preservar decisiones, restricciones y estado sin resolver, no reproducir cada token. La compactación es un problema de diseño de información.'
    }),
    '24-rag-ranking': makeEquation({
      title: 'UMBRAL DE ORDENAMIENTO RAG', hint: 'cambia la relevancia y la cobertura de evidencia', meterLabel: 'respaldo de la respuesta',
      a: { label: 'relevancia de recuperación (%)', min: 0, max: 100, step: 1, defaultValue: 72 }, b: { label: 'cobertura de evidencia (%)', min: 0, max: 100, step: 1, defaultValue: 68 },
      calculate: function (relevance, coverage) { var support = relevance * 0.55 + coverage * 0.45; return { value: Math.round(support) + '% de respaldo', status: support >= 75 ? 'Genera con citas y preserva la evidencia ordenada.' : support >= 55 ? 'Recupera de nuevo o estrecha la pregunta.' : 'Abstente porque el corpus no respalda la respuesta.', percent: support, warning: support < 55, meta: relevance + '% de relevancia  ·  ' + coverage + '% de cobertura de afirmaciones', formula: 'respaldo = 0.55 × relevancia + 0.45 × cobertura de evidencia' }; },
      caption: 'La calidad de recuperación no es solo similitud de vecino más cercano. La evidencia seleccionada también debe cubrir las afirmaciones que la respuesta pretende hacer.'
    }),
    '26-latency-cost-slo': makeEquation({
      title: 'SLO DE LATENCIA Y COSTO', hint: 'cambia la tasa de aciertos de caché y la latencia del modelo', meterLabel: 'presupuesto de latencia usado',
      a: { label: 'tasa de aciertos de caché (%)', min: 0, max: 100, step: 1, defaultValue: 60 }, b: { label: 'latencia sin caché (ms)', min: 200, max: 6000, step: 100, defaultValue: 2400 },
      calculate: function (hit, latency) { var effective = hit / 100 * 80 + (1 - hit / 100) * latency; var pct = effective / 2000 * 100; return { value: Math.round(effective) + ' ms', status: effective <= 2000 ? 'La ruta combinada cumple el objetivo de 2 segundos.' : 'Reduce el trabajo del modelo, aumenta los aciertos seguros de caché o cambia el SLO.', percent: pct, warning: effective > 2000, meta: hit + '% de aciertos a 80 ms  ·  fallos a ' + latency + ' ms', formula: 'latencia combinada = tasa de aciertos × 80 ms + tasa de fallos × latencia sin caché' }; },
      caption: 'Los promedios ocultan la arquitectura. La latencia del modelo, el comportamiento de la caché y el objetivo de servicio permitido deben medirse como un solo sistema.'
    })
  };

  Object.keys(decisions).forEach(function (id) { figures[id] = makeDecision(decisions[id]); });
  Object.keys(thresholds).forEach(function (id) {
    var item = thresholds[id];
    figures[id] = makeThreshold({
      title: item[0], hint: 'mueve el riesgo y el umbral', signal: { label: item[1], defaultValue: 45 }, impact: { label: item[2], defaultValue: 60 },
      cut: 50, signalWeight: 0.55, escalationBand: 20, decisions: item[3], reasons: item[4],
      scoreLabel: 'puntuación combinada de decisión', thresholdLabel: 'umbral de revisión', formula: 'puntuación = 55% señal + 45% impacto; los umbrales eligen la ruta de control',
      caption: 'Un sistema confiable convierte incertidumbre y consecuencia en una ruta de control explícita. Mover el umbral de revisión cambia la política de automatización, no la verdad del modelo.'
    });
  });
  Object.keys(pipelines).forEach(function (id) {
    var item = pipelines[id];
    figures[id] = makePipeline({
      title: item[0], hint: 'arrastra a través del mecanismo', controlLabel: item[1],
      steps: item[2].map(function (name, index) { return { name: name, short: item[3][index], detail: item[3][index] }; }),
      formula: 'cada etapa verificada se convierte en el contrato de la siguiente etapa',
      caption: 'Avanza por las etapas e inspecciona el contrato en cada límite. La fiabilidad viene de transiciones de estado explícitas, no de esperar que un prompt largo maneje todo el flujo.'
    });
  });

  [
    ['29-associate-capstone-readiness', 'CAPSTONE ASOCIADO', ['decisiones de flujo de trabajo', 'práctica de escenarios', 'evidencia de traspaso'], [0.35, 0.35, 0.3]],
    ['30-developer-capstone-readiness', 'CAPSTONE DE DESARROLLADOR', ['mecánica de API', 'implementación probada', 'paquete de operaciones'], [0.3, 0.4, 0.3]],
    ['31-architect-foundation-readiness', 'CAPSTONE DE FUNDAMENTOS DE ARQUITECTO', ['selección de patrones', 'práctica de compromisos', 'paquete de arquitectura'], [0.35, 0.3, 0.35]],
    ['32-architect-professional-readiness', 'CAPSTONE PROFESIONAL DE ARQUITECTO', ['juicio de sistema', 'ensayo de fallos', 'evidencia de gobernanza'], [0.3, 0.35, 0.35]]
  ].forEach(function (item) {
    figures[item[0]] = makeReadiness({
      title: item[1], hint: 'mide lo que puedes demostrar', labels: item[2], weights: item[3],
      ready: 'la evidencia del capstone está lista para revisión por rúbrica', near: 'repara la evidencia más débil y vuelve a ejecutar el verificador', build: 'completa el artefacto faltante antes de afirmar preparación',
      formula: Math.round(item[3][0] * 100) + '% knowledge + ' + Math.round(item[3][1] * 100) + '% practice + ' + Math.round(item[3][2] * 100) + '% evidence',
      caption: 'Un capstone está completo cuando otra persona ingeniera puede inspeccionar las decisiones, ejecutar el verificador y operar el resultado sin reconstruir tu intención.'
    });
  });

  LF.register(figures);
})();
