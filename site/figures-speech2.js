/* figures-speech2.js — animated lesson figures for Phase 6 (speech & audio).
   Loads after lesson-figures.js and registers widgets through window.LF.
   Vanilla ES5, no deps, theme via CSS vars. SMIL-animated SVG, no JS loops.
   Authoring is the same fenced block in docs/en.md:
       ```figure
       sp-ctc-alignment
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
  function tx(t) { return document.createTextNode(t); }
  function anim(attrs) { return svgEl('animate', attrs); }
  function label(x, y, t, anchor) {
    return svgEl('text', { x: x, y: y, fill: 'var(--ink-mute,#777)', 'font-size': '10', 'font-family': 'monospace', 'text-anchor': anchor || 'start' }, [tx(t)]);
  }

  // ── sp-asr-attention: decoder cross-attends over encoder audio frames ──────
  function asrAttention(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 230' });
    // encoder audio frames along the top, decoder tokens emitted below,
    // each new token lights a soft diagonal band of cross-attention weights.
    var frames = 12, fw = 38, x0 = 22, ftop = 44, fh = 26;
    svg.appendChild(label(x0, 28, 'encoder: frames log-mel de 30 s'));
    var i;
    for (i = 0; i < frames; i++) {
      var energy = (0.35 + 0.5 * Math.abs(Math.sin(i * 0.7))).toFixed(2);
      svg.appendChild(svgEl('rect', { x: x0 + i * fw, y: ftop, width: fw - 5, height: fh, fill: 'var(--blueprint,#3553ff)', opacity: energy, rx: '2' }));
    }
    // decoder tokens emitted left to right
    var toks = ['<sot>', 'the', 'cat', 'sat'];
    var dy = 168;
    svg.appendChild(label(x0, 150, 'decoder: cross-attention, emite un token a la vez'));
    toks.forEach(function (t, k) {
      var tcx = x0 + k * 70;
      var g = svgEl('text', { x: tcx, y: dy, fill: 'var(--blueprint,#3553ff)', 'font-size': '13', 'font-family': 'monospace', opacity: '0' }, [tx(t)]);
      g.appendChild(anim({ attributeName: 'opacity', values: '0;0;1;1', keyTimes: ['0', (0.12 + k * 0.2).toFixed(2), (0.2 + k * 0.2).toFixed(2), '1'].join(';'), dur: '6s', repeatCount: 'indefinite' }));
      svg.appendChild(g);
      // a soft attention band over the frames it focuses on (monotonic drift)
      var focus = Math.round(k / (toks.length - 1) * (frames - 3)) + 1;
      var band = svgEl('rect', { x: x0 + focus * fw - 3, y: ftop - 4, width: fw * 2.4, height: fh + 8, fill: 'var(--warn,#b8870f)', opacity: '0', rx: '3' });
      var bandVals = ['0', '0', '0.28', '0.28', '0'];
      var bandTimes = ['0', (0.12 + k * 0.2).toFixed(2), (0.22 + k * 0.2).toFixed(2), (0.3 + k * 0.2).toFixed(2), (0.4 + k * 0.2).toFixed(2)];
      if (0.4 + k * 0.2 < 1) { bandVals.push('0'); bandTimes.push('1'); }
      band.appendChild(anim({ attributeName: 'opacity', values: bandVals.join(';'), keyTimes: bandTimes.join(';'), dur: '6s', repeatCount: 'indefinite' }));
      svg.appendChild(band);
    });
    svg.appendChild(label(x0, 208, 'la atención deriva de izquierda a derecha: una alineación blanda aprendida (sin token blank)'));
    host.appendChild(shell('CROSS-ATTENTION ASR', 'el decoder atiende sobre el audio',
      svg,
      'Whisper es un encoder-decoder. El encoder convierte la ventana log-mel de 30 segundos en una fila de frames de audio, y el decoder emite tokens uno a uno, con cross-attention sobre esos frames en cada paso. La banda resaltada muestra la atención derivando de izquierda a derecha a medida que avanza la transcripción: una alineación blanda aprendida, en lugar de las etiquetas fijas por frame que usa un modelo CTC.'));
  }

  // ── sp-eer-crossover: FAR and FRR curves crossing at the EER threshold ─────
  function eerCrossover(host) {
    var W = 520, H = 230, PAD = 34;
    host.setAttribute('data-static-time', '5');
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    function px(t) { return PAD + t * (W - 2 * PAD); }
    function py(v) { return H - PAD - v * (H - 2 * PAD); }
    // FRR rises with threshold, FAR falls; they cross near t=0.5 -> EER.
    function far(t) { return Math.exp(-3.2 * t); }
    function frr(t) { return Math.exp(-3.2 * (1 - t)); }
    function path(fn) { var d = '', i; for (i = 0; i <= 60; i++) { var t = i / 60; d += (i ? 'L' : 'M') + px(t).toFixed(1) + ' ' + py(fn(t)).toFixed(1) + ' '; } return d; }
    svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
    svg.appendChild(label(PAD, 22, 'tasa de error frente al umbral de decisión'));
    svg.appendChild(svgEl('path', { d: path(far), fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '2' }));
    svg.appendChild(svgEl('path', { d: path(frr), fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
    svg.appendChild(label(px(0.06), py(far(0.06)) - 6, 'FAR'));
    svg.appendChild(label(px(0.82) - 10, py(frr(0.82)) - 5, 'FRR', 'end'));
    // sliding threshold line
    var thr = svgEl('line', { x1: px(0.2), y1: PAD, x2: px(0.2), y2: H - PAD, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5' });
    thr.appendChild(anim({ attributeName: 'x1', values: [px(0.15), px(0.85), px(0.5), px(0.5)].join(';'), keyTimes: '0;0.45;0.75;1', dur: '6s', repeatCount: 'indefinite' }));
    thr.appendChild(anim({ attributeName: 'x2', values: [px(0.15), px(0.85), px(0.5), px(0.5)].join(';'), keyTimes: '0;0.45;0.75;1', dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(thr);
    // EER crossover marker, pulses when threshold settles there
    var cy = py(far(0.5));
    var dot = svgEl('circle', { cx: px(0.5), cy: cy, r: '5', fill: 'var(--warn,#b8870f)', opacity: '0' });
    dot.appendChild(anim({ attributeName: 'opacity', values: '0;0;1;1', keyTimes: '0;0.7;0.78;1', dur: '6s', repeatCount: 'indefinite' }));
    dot.appendChild(anim({ attributeName: 'r', values: '5;5;7;5', keyTimes: '0;0.78;0.88;1', dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(dot);
    svg.appendChild(label(px(0.5) + 8, cy - 38, 'EER: FAR = FRR'));
    host.appendChild(shell('CRUCE EER', 'desliza el umbral',
      svg,
      'Sube el umbral y rechazas más hablantes genuinos (sube la tasa de falso rechazo); bájalo y aceptas más impostores (sube la tasa de falso aceptación). La línea naranja barre el umbral y se fija donde se cruzan las dos curvas. Ese único punto de cruce es la Equal Error Rate, el único número que cita cada leaderboard de verificación de hablantes.'));
  }

  // ── sp-tts-stack: text -> mel spectrogram -> waveform, three stages ────────
  function ttsStack(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    // stage 1: text tokens
    svg.appendChild(label(18, 22, 'texto -> tokens'));
    ['hel', 'lo', 'wor', 'ld'].forEach(function (t, i) {
      var bx = 18 + i * 36;
      svg.appendChild(svgEl('rect', { x: bx, y: 32, width: 32, height: 22, fill: 'var(--blueprint,#3553ff)', opacity: '0.25', rx: '2' }));
      svg.appendChild(svgEl('text', { x: bx + 16, y: 47, fill: 'var(--ink,#222)', 'font-size': '10', 'font-family': 'monospace', 'text-anchor': 'middle' }, [tx(t)]));
    });
    // stage 2: mel grid, cells fade in
    svg.appendChild(label(18, 90, 'modelo acústico -> espectrograma mel'));
    var cols = 7, rows = 3, cw = 40, ch = 14, gx = 18, gy = 100;
    var r, c;
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
      var energy = (Math.sin(c * 0.6 + r * 0.9) * 0.4 + 0.5) * (1 - r / rows * 0.5);
      var cell = svgEl('rect', { x: gx + c * cw, y: gy + r * ch, width: cw - 1, height: ch - 1, fill: 'var(--blueprint,#3553ff)', opacity: '0' });
      cell.appendChild(anim({ attributeName: 'opacity', values: ['0', '0', energy.toFixed(2), energy.toFixed(2)].join(';'), keyTimes: ['0', (0.15 + c / cols * 0.35).toFixed(2), (0.25 + c / cols * 0.35).toFixed(2), '1'].join(';'), dur: '5s', repeatCount: 'indefinite' }));
      svg.appendChild(cell);
    }
    // stage 3: vocoder -> waveform morph
    svg.appendChild(label(18, 178, 'vocoder -> forma de onda'));
    var wy = 205, wx0 = 18, wlen = 484;
    function wavePath(amp, freq) { var d = '', i; for (i = 0; i <= 80; i++) { var x = wx0 + wlen * i / 80; var y = wy + amp * Math.sin(i * freq) * (0.4 + 0.6 * Math.sin(i * 0.15)); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' '; } return d; }
    var flat = ''; var k; for (k = 0; k <= 80; k++) { flat += (k ? 'L' : 'M') + (wx0 + wlen * k / 80).toFixed(1) + ' ' + wy + ' '; }
    var wave = svgEl('path', { d: flat, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6' });
    wave.appendChild(anim({ attributeName: 'd', values: [flat, flat, wavePath(16, 0.9), wavePath(13, 1.3)].join(';'), keyTimes: '0;0.55;0.8;1', dur: '5s', repeatCount: 'indefinite' }));
    svg.appendChild(wave);
    host.appendChild(shell('PILA TTS', 'de texto a mel a forma de onda',
      svg,
      'El texto-a-voz moderno corre en tres etapas. El frontend convierte la cadena en tokens, el modelo acústico pinta un espectrograma mel columna a columna, y el vocoder convierte ese mel en una forma de onda audible. Los modelos end-to-end de flow-matching difuminan las dos últimas etapas, pero esta imagen de tres partes sigue siendo cómo razonar y depurar una voz sintetizada.'));
  }

  // ── sp-codec-tokens: RVQ codebook stack feeds an autoregressive decoder ────
  function codecTokens(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    svg.appendChild(label(18, 22, 'cuantización vectorial residual: 4 codebooks por frame'));
    var rows = 4, steps = 5, x0 = 30, y0 = 36, cw = 48, ch = 26, gap = 12;
    // codebook level labels
    var lv;
    for (lv = 0; lv < rows; lv++) {
      svg.appendChild(label(0, y0 + lv * (ch + gap) + 17, 'q' + lv, 'start'));
    }
    var r, c;
    for (r = 0; r < rows; r++) for (c = 0; c < steps; c++) {
      var bx = x0 + c * (cw + gap), by = y0 + r * (ch + gap);
      var fill = r === 0 ? 'var(--warn,#b8870f)' : 'var(--blueprint,#3553ff)';
      var rect = svgEl('rect', { x: bx, y: by, width: cw, height: ch, fill: fill, opacity: '0', rx: '2' });
      var t = 0.1 + c / steps * 0.6 + r * 0.02;
      rect.appendChild(anim({ attributeName: 'opacity', values: ['0', '0', (r === 0 ? 0.85 : 0.55).toFixed(2), (r === 0 ? 0.85 : 0.55).toFixed(2)].join(';'), keyTimes: ['0', t.toFixed(2), (t + 0.06).toFixed(2), '1'].join(';'), dur: '5s', repeatCount: 'indefinite' }));
      svg.appendChild(rect);
    }
    svg.appendChild(label(x0, y0 + rows * (ch + gap) + 6, 'q0 = semántico (contenido lingüístico)   q1..q3 = detalle acústico'));
    // sum -> waveform out
    svg.appendChild(label(18, 210, 'el decoder suma los códigos ->'));
    var wy = 222, wx0 = 150, wlen = 350;
    function wavePath(amp) { var d = '', i; for (i = 0; i <= 70; i++) { var x = wx0 + wlen * i / 70; var y = wy + amp * Math.sin(i * 1.1) * (0.5 + 0.5 * Math.cos(i * 0.2)); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' '; } return d; }
    var flat = ''; var k; for (k = 0; k <= 70; k++) { flat += (k ? 'L' : 'M') + (wx0 + wlen * k / 70).toFixed(1) + ' ' + wy + ' '; }
    var wave = svgEl('path', { d: flat, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6' });
    wave.appendChild(anim({ attributeName: 'd', values: [flat, flat, wavePath(14), wavePath(11)].join(';'), keyTimes: '0;0.7;0.88;1', dur: '5s', repeatCount: 'indefinite' }));
    svg.appendChild(wave);
    host.appendChild(shell('TOKENS DE CODEC NEURONAL', 'de codebooks RVQ a forma de onda',
      svg,
      'Un codec de audio neuronal discretiza el sonido con cuantización vectorial residual: el primer codebook captura la señal, y cada siguiente cuantiza el residual sobrante. Separar el primer codebook como semántico (el contenido lingüístico, dorado) del resto acústico permite a un transformer predecir tokens de voz como predice palabras. El decoder suma los códigos elegidos por frame de nuevo en una forma de onda.'));
  }

  // ── sp-vad-cascade: waveform gated by speech/silence with hangover timer ───
  function vadCascade(host) {
    var W = 520, H = 230, PAD = 18;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var wy = 70, wlen = W - 2 * PAD;
    svg.appendChild(label(PAD, 28, '¿este frame de 20 ms es voz? Silero VAD por frame'));
    // segments: silence, speech, brief pause, speech, long silence (turn end)
    var segs = [[0, 0.12, 0], [0.12, 0.42, 1], [0.42, 0.5, 0], [0.5, 0.74, 1], [0.74, 1, 0]];
    segs.forEach(function (s) {
      var sx = PAD + s[0] * wlen, ex = PAD + s[1] * wlen;
      var d = '', i, npts = Math.max(2, Math.round((s[1] - s[0]) * 90));
      for (i = 0; i <= npts; i++) { var x = sx + (ex - sx) * i / npts; var amp = s[2] ? 22 * Math.sin(i * 1.4) * (0.6 + 0.4 * Math.sin(i * 0.3)) : 1.5 * Math.sin(i * 2.0); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + (wy + amp).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: s[2] ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#bbb)', 'stroke-width': s[2] ? '1.6' : '1' }));
    });
    // VAD decision lane
    svg.appendChild(label(PAD, 128, 'decisión VAD'));
    segs.forEach(function (s) {
      var sx = PAD + s[0] * wlen;
      svg.appendChild(svgEl('rect', { x: sx, y: 136, width: (s[1] - s[0]) * wlen - 2, height: 16, fill: s[2] ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#eee)', opacity: s[2] ? '0.8' : '0.6' }));
    });
    // hangover timer filling during final silence, then turn-end fires
    svg.appendChild(label(PAD, 178, 'retardo de silencio -> se dispara el fin de turno'));
    var hbX = PAD + 0.74 * wlen, hbW = 0.26 * wlen - 4;
    svg.appendChild(svgEl('rect', { x: hbX, y: 186, width: hbW, height: 14, fill: 'none', stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1' }));
    var fill = svgEl('rect', { x: hbX, y: 186, width: '0', height: 14, fill: 'var(--warn,#b8870f)', opacity: '0.7' });
    fill.appendChild(anim({ attributeName: 'width', values: ['0', '0', hbW.toFixed(0), hbW.toFixed(0)].join(';'), keyTimes: '0;0.74;0.95;1', dur: '5s', repeatCount: 'indefinite' }));
    svg.appendChild(fill);
    var fire = svgEl('circle', { cx: hbX + hbW + 8, cy: 193, r: '5', fill: 'var(--warn,#b8870f)', opacity: '0' });
    fire.appendChild(anim({ attributeName: 'opacity', values: '0;0;1;0', keyTimes: '0;0.94;0.96;1', dur: '5s', repeatCount: 'indefinite' }));
    svg.appendChild(fire);
    host.appendChild(shell('VAD + TOMO DE TURNO', 'voz, pausa, retardo, fin de turno',
      svg,
      'El detector etiqueta cada frame de 20 ms como voz o silencio. Una pausa breve a mitad de frase no debe terminar el turno, así que un temporizador de retardo de silencio tiene que llenarse por completo antes de que se dispare el end-pointing. Si ajustas el retardo demasiado corto, cortas a los usuarios; demasiado largo y el asistente nunca deja de esperar. El turno termina solo cuando un silencio sostenido sobrevive al temporizador.'));
  }

  // ── sp-fullduplex: two parallel audio streams + inner-monologue text ───────
  function fullDuplex(host) {
    var W = 520, H = 230, PAD = 18;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var wlen = W - 2 * PAD;
    function wavePath(yc, amp, freq, phase) { var d = '', i; for (i = 0; i <= 90; i++) { var x = PAD + wlen * i / 90; var y = yc + amp * Math.sin(i * freq + phase) * (0.55 + 0.45 * Math.sin(i * 0.12 + phase)); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' '; } return d; }
    // user input stream (always arriving)
    svg.appendChild(label(PAD, 26, 'audio de entrada del usuario (tokens Mimi, llegando constantemente)'));
    var inW = svgEl('path', { d: wavePath(54, 16, 1.0, 0), fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '1.6' });
    inW.appendChild(anim({ attributeName: 'd', values: [wavePath(54, 16, 1.0, 0), wavePath(54, 16, 1.0, 1.6), wavePath(54, 16, 1.0, 3.2)].join(';'), keyTimes: '0;0.5;1', dur: '4s', repeatCount: 'indefinite' }));
    svg.appendChild(inW);
    // inner monologue text lane (the intermediate)
    svg.appendChild(label(PAD, 110, 'texto de monólogo interno (intermedio, no una etapa aparte)'));
    ['the', 'weather', 'is', 'sunny', 'today'].forEach(function (w, i) {
      var bx = PAD + i * 96;
      var g = svgEl('text', { x: bx, y: 134, fill: 'var(--blueprint,#3553ff)', 'font-size': '13', 'font-family': 'monospace', opacity: '0' }, [tx(w)]);
      g.appendChild(anim({ attributeName: 'opacity', values: '0;0;1;1', keyTimes: ['0', (0.1 + i * 0.13).toFixed(2), (0.2 + i * 0.13).toFixed(2), '1'].join(';'), dur: '4s', repeatCount: 'indefinite' }));
      svg.appendChild(g);
    });
    // model's own output stream, generated simultaneously
    svg.appendChild(label(PAD, 176, "audio de salida del modelo (generado al mismo tiempo, full-duplex)"));
    var outW = svgEl('path', { d: wavePath(202, 0, 1.3, 0), fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6' });
    outW.appendChild(anim({ attributeName: 'd', values: [wavePath(202, 0, 1.3, 0), wavePath(202, 0, 1.3, 0), wavePath(202, 18, 1.3, 1.2), wavePath(202, 14, 1.3, 2.4)].join(';'), keyTimes: '0;0.3;0.65;1', dur: '4s', repeatCount: 'indefinite' }));
    svg.appendChild(outW);
    host.appendChild(shell('VOZ FULL-DUPLEX', 'escuchar y hablar a la vez',
      svg,
      'Un agente de voz por pipeline tiene un suelo de latencia porque cada etapa espera a la anterior. Un modelo full-duplex colapsa el pipeline: consume el flujo entrante del usuario y emite su propio flujo de audio simultáneamente, con un monólogo interno de texto como intermedio en lugar de una etapa obligatoria. Escuchar y hablar se solapan, y así es posible una latencia de respuesta de 200 ms.'));
  }

  // ── sp-wer-align: edit-distance alignment of reference vs hypothesis ───────
  function werAlign(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 232' });
    // ref vs hyp with one substitution, one deletion, one insertion
    var cols = [
      { ref: 'turn', hyp: 'turn', op: 'ok' },
      { ref: 'on', hyp: 'on', op: 'ok' },
      { ref: 'the', hyp: '', op: 'del' },
      { ref: 'kitchen', hyp: 'chicken', op: 'sub' },
      { ref: '', hyp: 'now', op: 'ins' },
      { ref: 'lights', hyp: 'lights', op: 'ok' }
    ];
    var n = cols.length, cw = 80, x0 = 14;
    svg.appendChild(label(x0, 26, 'referencia'));
    svg.appendChild(label(x0, 204, 'hipótesis (salida ASR)'));
    var colors = { ok: 'var(--blueprint,#3553ff)', sub: 'var(--warn,#b8870f)', del: 'var(--ink-mute,#999)', ins: 'var(--warn,#b8870f)' };
    cols.forEach(function (c, i) {
      var cx = x0 + i * cw;
      if (c.ref) {
        svg.appendChild(svgEl('rect', { x: cx, y: 36, width: cw - 8, height: 26, fill: 'var(--rule-soft,#eee)', rx: '2' }));
        svg.appendChild(svgEl('text', { x: cx + (cw - 8) / 2, y: 54, fill: 'var(--ink,#222)', 'font-size': '11', 'font-family': 'monospace', 'text-anchor': 'middle' }, [tx(c.ref)]));
      }
      if (c.hyp) {
        svg.appendChild(svgEl('rect', { x: cx, y: 160, width: cw - 8, height: 26, fill: c.op === 'ok' ? 'var(--rule-soft,#eee)' : 'rgba(184,135,15,0.18)', rx: '2' }));
        svg.appendChild(svgEl('text', { x: cx + (cw - 8) / 2, y: 178, fill: 'var(--ink,#222)', 'font-size': '11', 'font-family': 'monospace', 'text-anchor': 'middle' }, [tx(c.hyp)]));
      }
      // alignment link, drawn in sequence
      var lk = svgEl('line', { x1: cx + (cw - 8) / 2, y1: 64, x2: cx + (cw - 8) / 2, y2: 158, stroke: colors[c.op], 'stroke-width': c.op === 'ok' ? '1.5' : '2', 'stroke-dasharray': c.op === 'ok' ? '0' : '4 3', opacity: '0' });
      lk.appendChild(anim({ attributeName: 'opacity', values: '0;0;1;1', keyTimes: ['0', (0.1 + i * 0.12).toFixed(2), (0.2 + i * 0.12).toFixed(2), '1'].join(';'), dur: '5s', repeatCount: 'indefinite' }));
      svg.appendChild(lk);
      if (c.op !== 'ok') {
        var tag = svgEl('text', { x: cx + (cw - 8) / 2, y: 116, fill: colors[c.op], 'font-size': '9', 'font-family': 'monospace', 'text-anchor': 'middle', opacity: '0' }, [tx(c.op.toUpperCase())]);
        tag.appendChild(anim({ attributeName: 'opacity', values: '0;0;1;1', keyTimes: ['0', (0.2 + i * 0.12).toFixed(2), (0.3 + i * 0.12).toFixed(2), '1'].join(';'), dur: '5s', repeatCount: 'indefinite' }));
        svg.appendChild(tag);
      }
    });
    svg.appendChild(label(x0, 222, 'WER = (S + D + I) / N = (1 + 1 + 1) / 5 = 60%'));
    host.appendChild(shell('TASA DE ERROR DE PALABRAS', 'alinea la referencia con la hipótesis',
      svg,
      'La tasa de error de palabras es una distancia de edición. La transcripción se alinea con la referencia palabra por palabra, y cada discrepancia se cuenta como sustitución, eliminación o inserción. Su suma dividida entre el número de palabras de referencia es el WER. Aquí una sustitución (kitchen a chicken), una eliminación (the) y una inserción (now) sobre cinco palabras de referencia dan sesenta por ciento.'));
  }

  // ── sp-voice-factorize: split content + speaker, swap speaker, recombine ───
  function voiceFactorize(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 240' });
    var wlen = 150;
    function wavePath(x0, yc, amp, freq, phase) { var d = '', i; for (i = 0; i <= 50; i++) { var x = x0 + wlen * i / 50; var y = yc + amp * Math.sin(i * freq + phase) * (0.5 + 0.5 * Math.sin(i * 0.18)); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' '; } return d; }
    // source clip on the left
    svg.appendChild(label(18, 24, 'fuente: la persona A dice "hello"'));
    svg.appendChild(svgEl('path', { d: wavePath(18, 56, 16, 1.1, 0), fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '1.6' }));
    // factorize into content token + speaker A embedding
    svg.appendChild(label(210, 24, 'factorizar'));
    var cTok = svgEl('rect', { x: 210, y: 40, width: 92, height: 22, fill: 'var(--blueprint,#3553ff)', opacity: '0', rx: '2' });
    cTok.appendChild(anim({ attributeName: 'opacity', values: '0;0;0.7;0.7', keyTimes: '0;0.18;0.3;1', dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(cTok);
    var cLab = svgEl('text', { x: 256, y: 55, fill: 'var(--bg,#fff)', 'font-size': '10', 'font-family': 'monospace', 'text-anchor': 'middle', opacity: '0' }, [tx('contenido')]);
    cLab.appendChild(anim({ attributeName: 'opacity', values: '0;0;1;1', keyTimes: '0;0.18;0.3;1', dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(cLab);
    var spkA = svgEl('circle', { cx: 256, cy: 92, r: '14', fill: 'var(--ink-mute,#999)', opacity: '0' });
    spkA.appendChild(anim({ attributeName: 'opacity', values: '0;0;0.8;0.8;0.25;0.25', keyTimes: '0;0.18;0.3;0.45;0.55;1', dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(spkA);
    svg.appendChild(label(238, 120, 'spk A (descartado)'));
    // reference speaker B embedding swapped in
    svg.appendChild(label(18, 150, 'referencia: 5 s de la persona B'));
    var spkB = svgEl('circle', { cx: 256, cy: 92, r: '14', fill: 'var(--warn,#b8870f)', opacity: '0' });
    spkB.appendChild(anim({ attributeName: 'opacity', values: '0;0;0;0.85;0.85', keyTimes: '0;0.45;0.5;0.6;1', dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(spkB);
    var swap = svgEl('path', { d: 'M 110 168 Q 200 150 244 100', fill: 'none', stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3', opacity: '0' });
    swap.appendChild(anim({ attributeName: 'opacity', values: '0;0;0.9;0.9;0;0', keyTimes: '0;0.45;0.55;0.7;0.8;1', dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(swap);
    // recombine -> output waveform in B's voice
    svg.appendChild(label(330, 24, 'recombinar -> B dice "hello"'));
    var out = svgEl('path', { d: wavePath(338, 92, 0, 1.4, 0), fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6' });
    out.appendChild(anim({ attributeName: 'd', values: [wavePath(338, 92, 0, 1.4, 0), wavePath(338, 92, 0, 1.4, 0), wavePath(338, 92, 17, 1.4, 0.5)].join(';'), keyTimes: '0;0.65;1', dur: '6s', repeatCount: 'indefinite' }));
    svg.appendChild(out);
    svg.appendChild(label(18, 220, 'mismo contenido, identidad del hablante intercambiada; se requiere una marca de agua inaudible'));
    host.appendChild(shell('FACTORIZACIÓN DE VOZ', 'divide, intercambia de hablante, recompone',
      svg,
      'El clonado y la conversión se apoyan en una descomposición: separar lo que se dijo de quién lo dijo. El clip fuente se factoriza en una representación de contenido y un embedding de hablante; se descarta al hablante fuente y se intercambia por un embedding de referencia de un clip de cinco segundos de la persona B. Recombinar el contenido con el nuevo hablante produce a B diciendo las mismas palabras, y por eso una puerta de consentimiento y una marca de agua son obligatorias.'));
  }

  LF.register({
    'sp-asr-attention': asrAttention,
    'sp-eer-crossover': eerCrossover,
    'sp-tts-stack': ttsStack,
    'sp-codec-tokens': codecTokens,
    'sp-vad-cascade': vadCascade,
    'sp-fullduplex': fullDuplex,
    'sp-wer-align': werAlign,
    'sp-voice-factorize': voiceFactorize
  });
})();
