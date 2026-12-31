/* figures-llms-systems.js: interactive lesson figures for Phase 10 (LLMs from
   scratch), Phase 12 (multimodal), and Phase 13 (tools & protocols). Loads after
   lesson-figures.js and registers through window.LF.register. Vanilla ES5, no
   deps, theme via CSS vars. Authoring is the same fenced block:
       ```figure
       beam-search
       ``` */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  // ── beam-search: keep the top-B cumulative-logprob sequences each step ─────
  function beamSearch(host) {
    var state = { B: 3, steps: 4 };
    var W = 520, H = 240, PAD = 26;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // deterministic per-step log-probs for the candidate children of any node
    var STEP_LP = [-0.22, -0.51, -0.92, -1.39, -1.90];
    function px(s) { return PAD + s / state.steps * (W - 2 * PAD); }
    function py(rank, rows) { return PAD + (rank + 0.5) / rows * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var B = state.B, rows = B;
      // each surviving beam is a cumulative log-prob; root is one beam at 0
      var beams = [{ lp: 0, y: py(0, 1), x: px(0) }];
      var s, kept = 1;
      for (s = 1; s <= state.steps; s++) {
        var cands = [];
        beams.forEach(function (b) {
          for (var c = 0; c < B; c++) { cands.push({ lp: b.lp + STEP_LP[c], from: b }); }
        });
        cands.sort(function (a, z) { return z.lp - a.lp; });
        var survivors = cands.slice(0, B);
        survivors.forEach(function (c, r) {
          c.x = px(s); c.y = py(r, B);
          svg.appendChild(svgEl('line', { x1: c.from.x, y1: c.from.y, x2: c.x, y2: c.y,
            stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.4', opacity: '0.55' }));
        });
        // dropped candidates fade
        cands.slice(B).forEach(function (c, r) {
          var dy = py(B + r, B + cands.length - B);
          svg.appendChild(svgEl('line', { x1: c.from.x, y1: c.from.y, x2: px(s), y2: dy,
            stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1', 'stroke-dasharray': '3 3', opacity: '0.5' }));
        });
        beams = survivors; kept = survivors.length;
      }
      // draw the kept nodes on top
      beams.forEach(function (b) {
        svg.appendChild(svgEl('circle', { cx: b.x, cy: b.y, r: '4', fill: 'var(--blueprint,#3553ff)' }));
      });
      svg.appendChild(svgEl('circle', { cx: px(0), cy: py(0, 1), r: '5', fill: 'var(--ink,#1a1a1a)' }));
      var best = beams[0].lp;
      meta.textContent = (B === 1 ? 'B = 1 es decodificación codiciosa' : 'B = ' + B + ' haces conservados por paso')
        + '  ·  log-prob de la mejor secuencia ' + esNum(best.toFixed(2));
      formula.textContent = 'expande cada haz en B hijos, puntúa por Σ log p, conserva los ' + B + ' mejores  ·  ' + state.steps + ' pasos';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'B', 'ancho de haz B', 1, 5, 1),
      slider(state, 'steps', 'pasos de decodificación', 1, 5, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['BÚSQUEDA EN HAZ']), el('span', {}, ['arrastra el ancho de haz'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Cada paso expande cada haz superviviente en B continuaciones candidatas, las puntúa por log-probabilidad acumulada y conserva solo las B mejores. La decodificación codiciosa es el caso especial en que B vale 1: un camino, sin retroceso. Hazes más anchos exploran más pero cuestan proporcionalmente más cómputo.'])
    ]));
    state._render();
  }

  // ── speculative-decoding: draft length, acceptance rate, resulting speedup ─
  function speculativeDecoding(host) {
    var state = { gamma: 4, accept: 0.7 };
    var rows = el('div', {});
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var g = state.gamma, a = state.accept;
      // expected accepted prefix length before first rejection (verifier still
      // emits one correction token), capped at g; plus the bonus token if all g pass
      var expAcc = 0, prob = 1, i;
      for (i = 1; i <= g; i++) { expAcc += prob * a; prob *= a; }
      var allPass = Math.pow(a, g);
      // tokens produced per verify pass: accepted run + 1 (correction or bonus)
      var tokensPerPass = expAcc + 1;
      // one verify pass replaces tokensPerPass sequential target steps
      var speedup = tokensPerPass;
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      // visual row of g draft tokens: accepted (blue) up to floor(expAcc), then one verify token
      var acceptedShown = Math.min(g, Math.round(expAcc));
      var strip = el('div', { class: 'lf-grid' });
      for (i = 0; i < g; i++) {
        var on = i < acceptedShown;
        var b = el('i'); b.style.width = '100%';
        if (!on) b.style.background = 'var(--rule-soft,#ccc)';
        var lab = el('label', {}, ['borrador ' + (i + 1), el('b', {}, [on ? 'aceptado' : 'rechazado'])]);
        if (!on) lab.style.opacity = '0.45';
        strip.appendChild(el('div', { class: 'lf-ctrl' }, [lab, el('div', { class: 'lf-bar' }, [b])]));
      }
      rows.appendChild(strip);
      num.innerHTML = esNum(speedup.toFixed(2)) + ' <small>x tokens / pasada de verificación</small>';
      meta.textContent = 'esperados ' + esNum(expAcc.toFixed(2)) + ' de ' + g + ' borradores aceptados  ·  probabilidad de pasar los ' + g
        + ' seguidos ' + (allPass * 100).toFixed(0) + '%  ·  + 1 token del objetivo en cada pasada';
      formula.textContent = 'γ de borrador = ' + g + ' tokens, verificación en una pasada del objetivo, tasa de aceptación α = ' + esNum(a.toFixed(2))
        + '  →  ~' + esNum(speedup.toFixed(2)) + ' tokens por llamada al objetivo';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'gamma', 'longitud del borrador γ', 1, 8, 1),
      slider(state, 'accept', 'tasa de aceptación α', 0.1, 0.99, 0.01)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['DECODIFICACIÓN ESPECULATIVA']), el('span', {}, ['arrastra borrador y tasa de aceptación'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [rows, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un pequeño modelo borrador propone γ tokens baratamente; el gran modelo objetivo los verifica todos en una sola pasada paralela y acepta el prefijo correcto más largo, luego emite él mismo un token más. Cuanto mayor es la tasa de acuerdo, más largo es el tramo aceptado y más llamadas al objetivo reemplaza cada pasada.'])
    ]));
    state._render();
  }

  // ── moe-routing: tokens to top-k experts, active vs total params, balance ──
  function moeRouting(host) {
    var state = { experts: 8, topk: 2 };
    var W = 520, H = 200, PAD = 24;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var TOKENS = 6;
    // deterministic routing: token t prefers experts starting at (t*3) mod E
    function routeOf(t, E, k) {
      var picks = [], j;
      for (j = 0; j < k; j++) { picks.push((t * 3 + j) % E); }
      return picks;
    }
    state._render = function () {
      var E = state.experts, k = Math.min(state.topk, E);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var tokX = PAD, expX = W - PAD - 8;
      var load = [], e;
      for (e = 0; e < E; e++) { load.push(0); }
      var t;
      for (t = 0; t < TOKENS; t++) {
        var ty = PAD + (t + 0.5) / TOKENS * (H - 2 * PAD);
        svg.appendChild(svgEl('circle', { cx: tokX, cy: ty, r: '4', fill: 'var(--ink,#1a1a1a)' }));
        var picks = routeOf(t, E, k);
        picks.forEach(function (pe) {
          load[pe]++;
          var ey = PAD + (pe + 0.5) / E * (H - 2 * PAD);
          svg.appendChild(svgEl('line', { x1: tokX + 4, y1: ty, x2: expX, y2: ey,
            stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1', opacity: '0.5' }));
        });
      }
      for (e = 0; e < E; e++) {
        var ey = PAD + (e + 0.5) / E * (H - 2 * PAD);
        var busy = load[e] > 0;
        svg.appendChild(svgEl('rect', { x: expX, y: ey - 5, width: '8', height: '10',
          fill: busy ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ccc)' }));
      }
      var activeFrac = k / E;
      num.innerHTML = (activeFrac * 100).toFixed(0) + ' <small>% de parámetros de expertos activos</small>';
      bar.style.width = (activeFrac * 100).toFixed(0) + '%';
      // load balance: ideal is TOKENS*k/E per expert; report max/avg imbalance
      var avg = TOKENS * k / E;
      var mx = Math.max.apply(null, load);
      var imbal = avg > 0 ? mx / avg : 1;
      barWrap.classList.toggle('over', imbal > 1.6);
      meta.textContent = 'top-' + k + ' de ' + E + ' expertos por token  ·  desequilibrio de carga (máx/prom) ' + esNum(imbal.toFixed(2))
        + (imbal > 1.6 ? '  ·  necesita pérdida de balanceo' : '  ·  razonablemente balanceado');
      formula.textContent = 'fracción activa = k / E = ' + k + ' / ' + E + ' = ' + (activeFrac * 100).toFixed(0)
        + '%  ·  los parámetros totales no cambian, el cómputo escala con k';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'experts', 'expertos E', 2, 12, 1),
      slider(state, 'topk', 'top-k enrutado', 1, 4, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['MEZCLA DE EXPERTOS']), el('span', {}, ['arrastra expertos y k'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un router envía cada token a sus top-k expertos de E. Solo k de E bloques de expertos se ejecutan por token, así que el cómputo activo es la fracción k sobre E, aunque cada parámetro siga viviendo en memoria. Un enrutamiento desigual sobrecarga a unos pocos expertos, y por eso el entrenamiento de MoE agrega una pérdida de balanceo de carga.'])
    ]));
    state._render();
  }

  // ── context-window-slide: tokens beyond a fixed window get dropped ─────────
  function contextWindowSlide(host) {
    var state = { seq: 14, window: 8 };
    var W = 520, H = 130, PAD = 20;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var MAX = 24;
    state._render = function () {
      var n = state.seq, win = state.window;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var firstKept = Math.max(0, n - win);
      var cw = (W - 2 * PAD) / MAX;
      var bw = cw * 0.82, gap = cw * 0.18;
      var y = PAD + 18;
      var i;
      for (i = 0; i < n; i++) {
        var x = PAD + i * cw + gap / 2;
        var inWin = i >= firstKept;
        svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: y, width: bw.toFixed(1), height: '28', rx: '2',
          fill: inWin ? 'var(--blueprint,#3553ff)' : 'var(--rule-soft,#ccc)',
          opacity: inWin ? '1' : '0.6' }));
      }
      // window bracket
      var wx0 = PAD + firstKept * cw, wx1 = PAD + n * cw;
      svg.appendChild(svgEl('rect', { x: wx0.toFixed(1), y: (y - 8).toFixed(1),
        width: (wx1 - wx0).toFixed(1), height: '44', fill: 'none',
        stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5' }));
      var dropped = Math.max(0, n - win);
      num.innerHTML = dropped + ' <small>tokens descartados</small>';
      meta.textContent = 'secuencia de ' + n + ' tokens · ventana ' + win + '  ·  '
        + (dropped > 0 ? 'los ' + dropped + ' más antiguos quedan fuera del contexto rodante' : 'todo aún cabe');
      formula.textContent = 'la atención solo ve las últimas ' + win + ' posiciones; los tokens antes del índice '
        + firstKept + ' ya no reciben atención';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'seq', 'longitud de la secuencia', 1, MAX, 1),
      slider(state, 'window', 'ventana de contexto', 1, 16, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['VENTANA DE CONTEXTO']), el('span', {}, ['arrastra la longitud más allá de la ventana'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un modelo solo puede atender sobre una ventana fija. A medida que la secuencia crece más allá de ella, los tokens más antiguos se escurren del marco naranja y dejan de ser visibles para la atención. Este es el contexto rodante: los tokens recientes se quedan, los tempranos se olvidan salvo que se resumen o se recuperen de nuevo.'])
    ]));
    state._render();
  }

  // ── perplexity-loss: perplexity = e^loss, random over V is V ───────────────
  function perplexityLoss(host) {
    var state = { loss: 2.0, logV: 4.7 };
    var W = 520, H = 200, PAD = 32, LMAX = 7;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M']; var i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return x.toFixed(x < 10 ? 1 : 0) + u[i]; }
    function px(l) { return PAD + l / LMAX * (W - 2 * PAD); }
    var PPMAX = Math.exp(LMAX);
    function py(pp) { return H - PAD - Math.log(pp) / Math.log(PPMAX) * (H - 2 * PAD); }
    state._render = function () {
      var loss = state.loss, V = Math.pow(10, state.logV);
      var pp = Math.exp(loss);
      var randomLoss = Math.log(V);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var d = '', i;
      for (i = 0; i <= 120; i++) { var l = LMAX * i / 120; d += (i ? 'L' : 'M') + px(l).toFixed(1) + ' ' + py(Math.exp(l)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      // random baseline: vertical at loss = ln V
      var rx = px(Math.min(LMAX, randomLoss));
      svg.appendChild(svgEl('line', { x1: rx, y1: PAD, x2: rx, y2: H - PAD,
        stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
      svg.appendChild(svgEl('circle', { cx: px(Math.min(LMAX, loss)), cy: py(pp), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      num.innerHTML = esNum(pp < 1000 ? pp.toFixed(pp < 10 ? 2 : 0) : human(pp)) + ' <small>perplejidad</small>';
      meta.textContent = 'entropía cruzada ' + esNum(loss.toFixed(2)) + ' nats  ·  una distribución uniforme sobre V = ' + esNum(human(V))
        + ' tiene pérdida ln V = ' + esNum(randomLoss.toFixed(2)) + ', perplejidad ' + esNum(human(V));
      formula.textContent = 'perplejidad = e^pérdida   ·   una adivinanza uniforme sobre V tokens obtiene pérdida ln V y perplejidad exactamente V';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'loss', 'pérdida de entropía cruzada (nats)', 0.1, 7.0, 0.05),
      slider(state, 'logV', 'vocabulario V (10^x)', 2, 5.5, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PERPLEJIDAD']), el('span', {}, ['arrastra la pérdida'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La perplejidad es la exponencial de la pérdida de entropía cruzada, leída como el número efectivo de opciones equiprobables entre las que decide el modelo por token. Un modelo que adivinara uniformemente sobre un vocabulario de tamaño V obtendría perplejidad exactamente V (la línea naranja), así que cualquier modelo útil debe quedar muy por debajo.'])
    ]));
    state._render();
  }

  // ── continuous-batching: static vs continuous fill of GPU slots ────────────
  function continuousBatching(host) {
    var state = { mode: 'continuous', slots: 4 };
    var W = 520, H = 200, PAD = 26;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // request lengths (in steps) arriving for the slots, deterministic
    var LENS = [3, 7, 2, 9, 4, 6, 5, 8, 3, 7];
    var STEPS = 12;
    state._render = function () {
      var S = state.slots;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var rowH = (H - 2 * PAD) / S, cw = (W - 2 * PAD) / STEPS;
      var busy = 0, total = S * STEPS;
      var queue = LENS.slice(S); // remaining requests after the first S
      var qi = 0;
      var r;
      for (r = 0; r < S; r++) {
        var y = PAD + r * rowH + 2;
        var t = 0;
        var curLen = LENS[r];
        var start = 0;
        while (t < STEPS) {
          // run current request for curLen steps from start
          var runEnd = Math.min(STEPS, start + curLen);
          var x = PAD + start * cw;
          svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1),
            width: ((runEnd - start) * cw - 2).toFixed(1), height: (rowH - 4).toFixed(1), rx: '2',
            fill: 'var(--blueprint,#3553ff)', opacity: '0.85' }));
          busy += (runEnd - start);
          t = runEnd;
          if (state.mode === 'continuous' && qi < queue.length) {
            // immediately refill the freed slot with the next queued request
            start = t; curLen = queue[qi++];
          } else {
            // static: slot idles until the whole batch finishes at max length
            break;
          }
        }
      }
      var util;
      if (state.mode === 'static') {
        // static batch runs until the longest request in the first batch ends
        var maxLen = Math.max.apply(null, LENS.slice(0, S));
        var work = 0, k;
        for (k = 0; k < S; k++) { work += Math.min(STEPS, LENS[k]); }
        util = work / (S * Math.min(STEPS, maxLen));
        // draw idle tails (grey) for static
        for (r = 0; r < S; r++) {
          var ll = Math.min(STEPS, LENS[r]);
          var maxl = Math.min(STEPS, maxLen);
          if (ll < maxl) {
            var yy = PAD + r * rowH + 2;
            svg.appendChild(svgEl('rect', { x: (PAD + ll * cw).toFixed(1), y: yy.toFixed(1),
              width: ((maxl - ll) * cw - 2).toFixed(1), height: (rowH - 4).toFixed(1), rx: '2',
              fill: 'var(--rule-soft,#ccc)', opacity: '0.7' }));
          }
        }
      } else {
        util = busy / total;
      }
      var pct = Math.round(util * 100);
      num.innerHTML = pct + ' <small>% de uso de la GPU</small>';
      bar.style.width = pct + '%';
      barWrap.classList.toggle('over', pct < 60);
      meta.textContent = state.mode === 'continuous'
        ? 'los slots terminados se rellenan de inmediato desde la cola, así el lote se mantiene lleno'
        : 'cada slot espera a la solicitud más larga del lote antes de que empiece una nueva';
      formula.textContent = 'uso = slot-pasos ocupados / slot-pasos totales  ·  ' + S + ' slots en ' + STEPS + ' pasos';
    };
    var sel = LF.select(state, 'mode', 'loteo', [['continuo', 'continuous'], ['estático', 'static']]);
    var grid = el('div', { class: 'lf-grid' }, [
      sel,
      slider(state, 'slots', 'slots de GPU', 2, 6, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['LOTEO CONTINUO']), el('span', {}, ['alterna estático vs continuo'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Las solicitudes de un lote terminan en momentos distintos porque generan cantidades distintas de tokens. El loteo estático sostiene cada slot hasta que termina la solicitud más larga, dejando tiempo gris de inactividad. El loteo continuo rellena cada slot liberado desde la cola en cuanto se abre, mantiene la GPU llena y eleva el uso.'])
    ]));
    state._render();
  }

  // ── image-patch-tokens: split an image into (size/patch)^2 patch tokens ────
  function imagePatchTokens(host) {
    var state = { size: 224, patch: 16 };
    var W = 520, H = 240, PAD = 16, BOX = 200;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var size = state.size, patch = state.patch;
      var perSide = Math.max(1, Math.ceil(size / patch));
      var n = perSide * perSide;
      var padded = perSide * patch;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var ox = PAD, oy = (H - BOX) / 2, cell = BOX / perSide;
      svg.appendChild(svgEl('rect', { x: ox, y: oy.toFixed(1), width: BOX, height: BOX,
        fill: 'var(--bg-surface,#eee)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.5' }));
      var i;
      for (i = 1; i < perSide; i++) {
        var g = ox + i * cell;
        svg.appendChild(svgEl('line', { x1: g.toFixed(1), y1: oy.toFixed(1), x2: g.toFixed(1), y2: (oy + BOX).toFixed(1),
          stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '0.8', opacity: '0.7' }));
        var gy = oy + i * cell;
        svg.appendChild(svgEl('line', { x1: ox, y1: gy.toFixed(1), x2: (ox + BOX), y2: gy.toFixed(1),
          stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '0.8', opacity: '0.7' }));
      }
      // a strip of token squares to the right, capped for legibility
      var tx = ox + BOX + 28, ty = oy, ts = 12, cols = 6;
      var shown = Math.min(n, 36);
      for (i = 0; i < shown; i++) {
        var cx = tx + (i % cols) * (ts + 3);
        var cy = ty + Math.floor(i / cols) * (ts + 3);
        svg.appendChild(svgEl('rect', { x: cx.toFixed(1), y: cy.toFixed(1), width: ts, height: ts, rx: '2',
          fill: 'var(--blueprint,#3553ff)', opacity: '0.8' }));
      }
      num.innerHTML = LF.fmtInt(n) + ' <small>tokens de parche</small>';
      meta.textContent = perSide + ' x ' + perSide + ' cuadrícula  ·  cada parche de ' + patch + ' x ' + patch
        + ' px se convierte en un token' + (padded !== size ? ' · imagen rellenada a ' + padded + 'px' : '') + ' (más un token CLS en ViT)';
      formula.textContent = 'tokens = ⌈tamaño / parche⌉² = ⌈' + size + ' / ' + patch + '⌉² = ' + perSide + '² = ' + n;
    };
    var grid = el('div', { class: 'lf-grid' }, [
      LF.select(state, 'size', 'tamaño de la imagen (px)', [['224', 224], ['256', 256], ['336', 336], ['384', 384], ['448', 448]]),
      LF.select(state, 'patch', 'tamaño del parche (px)', [['8', 8], ['14', 14], ['16', 16], ['32', 32]])
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['TOKENS DE PARCHE DE IMAGEN']), el('span', {}, ['elige tamaño de imagen y parche'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un Vision Transformer corta la imagen en una cuadrícula de parches de tamaño fijo y trata cada parche como un token, exactamente como una palabra en el texto. El número de tokens es el cuadrado de tamaño sobre parche, así que reducir a la mitad el tamaño del parche cuadruplica la secuencia y el costo de atención.'])
    ]));
    state._render();
  }

  // ── multimodal-fusion: two encoders into a shared space, early vs late ─────
  function multimodalFusion(host) {
    var state = { mode: 'late' };
    var W = 520, H = 230, PAD = 20;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function box(x, y, w, h, label, fill) {
      var g = svgEl('g', {}, []);
      g.appendChild(svgEl('rect', { x: x, y: y, width: w, height: h, rx: '3',
        fill: fill || 'var(--bg-surface,#eee)', stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }));
      var t = svgEl('text', { x: (x + w / 2).toFixed(1), y: (y + h / 2 + 4).toFixed(1),
        'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': '11', fill: 'var(--ink,#1a1a1a)' });
      t.appendChild(document.createTextNode(label));
      g.appendChild(t);
      return g;
    }
    function arrow(x1, y1, x2, y2) {
      return svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2,
        stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6' });
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var imgY = 36, txtY = 150, colW = 92, colH = 36, h2 = 18;
      // inputs
      svg.appendChild(box(PAD, imgY, colW, colH, 'imagen', 'var(--bg,#fafaf5)'));
      svg.appendChild(box(PAD, txtY, colW, colH, 'texto', 'var(--bg,#fafaf5)'));
      // encoders
      var encX = PAD + colW + 40;
      svg.appendChild(box(encX, imgY, colW, colH, 'cod img'));
      svg.appendChild(box(encX, txtY, colW, colH, 'cod txt'));
      svg.appendChild(arrow(PAD + colW, imgY + h2, encX, imgY + h2));
      svg.appendChild(arrow(PAD + colW, txtY + h2, encX, txtY + h2));
      // projection into shared space
      var projX = encX + colW + 40;
      if (state.mode === 'late') {
        // each projects independently; fusion is comparing the two vectors at the end
        svg.appendChild(box(projX, imgY, colW, colH, 'proy'));
        svg.appendChild(box(projX, txtY, colW, colH, 'proy'));
        svg.appendChild(arrow(encX + colW, imgY + h2, projX, imgY + h2));
        svg.appendChild(arrow(encX + colW, txtY + h2, projX, txtY + h2));
        var sx = projX + colW + 30, sy = (imgY + txtY) / 2;
        svg.appendChild(box(sx, sy, 70, colH, 'compartido', 'var(--bg-surface,#eee)'));
        svg.appendChild(arrow(projX + colW, imgY + h2, sx, sy + 6));
        svg.appendChild(arrow(projX + colW, txtY + h2, sx, sy + colH - 6));
      } else {
        // early fusion: tokens concatenated into one stream, jointly modeled
        var fy = (imgY + txtY) / 2;
        svg.appendChild(box(projX, fy, 80, colH, 'concat', 'var(--bg-surface,#eee)'));
        svg.appendChild(arrow(encX + colW, imgY + h2, projX, fy + 8));
        svg.appendChild(arrow(encX + colW, txtY + h2, projX, fy + colH - 8));
        var jx = projX + 80 + 30;
        svg.appendChild(box(jx, fy, 78, colH, 'xfmr común'));
        svg.appendChild(arrow(projX + 80, fy + h2, jx, fy + h2));
      }
      meta.textContent = state.mode === 'late'
        ? 'fusión tardía: codifica cada modalidad por separado, proyecta a un espacio, compara al final (estilo CLIP)'
        : 'fusión temprana: intercala tokens de imagen y texto en una secuencia y los modela conjuntamente';
      formula.textContent = state.mode === 'late'
        ? 'sim = cos( proy(cod img(imagen)), proy(cod txt(texto)) )'
        : 'joint = transformer( [ img tokens ; text tokens ] )';
    };
    var grid = el('div', {}, [LF.select(state, 'mode', 'punto de fusión', [['fusión tardía', 'late'], ['fusión temprana', 'early']])]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['FUSIÓN MULTIMODAL']), el('span', {}, ['alterna temprana vs tardía'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un codificador de imagen y un codificador de texto mapean su entrada a vectores. La fusión tardía proyecta ambos a un espacio de embeddings compartido y los compara solo al final, que es como modelos contrastivos como CLIP alinean imágenes y descripciones. La fusión temprana concatena los flujos de tokens y los modela conjuntamente desde el inicio, dejando que las dos modalidades se atiendan entre sí durante todo el proceso.'])
    ]));
    state._render();
  }

  // ── mcp-tool-call: client to server JSON-RPC round trip, result into context ─
  function mcpToolCall(host) {
    var state = { step: 2 };
    var W = 520, H = 250, PAD = 18;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var code = el('div', { class: 'lf-formula' });
    var meta = el('div', { class: 'lf-meta' });
    var STEPS = [
      'tools/list: el cliente pregunta al servidor qué funciones existen',
      'el servidor devuelve el registro de las funciones disponibles y sus esquemas',
      'tools/call: el cliente invoca get_weather con argumentos',
      'el servidor ejecuta la función y devuelve el resultado',
      'el resultado se añade al contexto y el modelo continúa'
    ];
    var CODE = [
      '--> { "jsonrpc": "2.0", "id": 1, "method": "tools/list" }',
      '<-- { "result": { "tools": [ { "name": "get_weather", ... } ] } }',
      '--> { "jsonrpc": "2.0", "id": 2, "method": "tools/call",\n      "params": { "name": "get_weather", "arguments": { "city": "Pune" } } }',
      '<-- { "id": 2, "result": { "content": [ { "type": "text", "text": "31 C, clear" } ] } }',
      'context += resultado de la herramienta  ->  el modelo escribe la respuesta final'
    ];
    function box(x, y, w, h, label, active) {
      var g = svgEl('g', {});
      g.appendChild(svgEl('rect', { x: x, y: y, width: w, height: h, rx: '4',
        fill: active ? 'var(--blueprint,#3553ff)' : 'var(--bg-surface,#eee)',
        stroke: 'var(--ink-soft,#555)', 'stroke-width': '1.2' }));
      var t = svgEl('text', { x: (x + w / 2).toFixed(1), y: (y + h / 2 + 4).toFixed(1),
        'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': '11',
        fill: active ? 'var(--bg,#fafaf5)' : 'var(--ink,#1a1a1a)' });
      t.appendChild(document.createTextNode(label));
      g.appendChild(t);
      return g;
    }
    state._render = function () {
      var s = state.step;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var bw = 120, bh = 38;
      var clientX = PAD, serverX = W - PAD - bw, midY = 30;
      var clientActive = (s === 0 || s === 2 || s === 4);
      var serverActive = (s === 1 || s === 3);
      svg.appendChild(box(clientX, midY, bw, bh, 'cliente / host', clientActive));
      svg.appendChild(box(serverX, midY, bw, bh, 'servidor MCP', serverActive));
      // registry under server
      svg.appendChild(box(serverX, midY + bh + 16, bw, 30, 'registro de funcs', s === 1));
      // context under client
      svg.appendChild(box(clientX, midY + bh + 16, bw, 30, 'contexto del modelo', s === 4));
      // message arrow between them
      var ay = midY + bh + 92;
      var goingRight = (s === 0 || s === 2);
      var x1 = clientX + bw, x2 = serverX;
      if (goingRight) {
        svg.appendChild(svgEl('line', { x1: x1, y1: ay, x2: x2, y2: ay, stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
        svg.appendChild(svgEl('polygon', { points: (x2) + ',' + ay + ' ' + (x2 - 9) + ',' + (ay - 5) + ' ' + (x2 - 9) + ',' + (ay + 5), fill: 'var(--blueprint,#3553ff)' }));
      } else if (s === 1 || s === 3) {
        svg.appendChild(svgEl('line', { x1: x2, y1: ay, x2: x1, y2: ay, stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
        svg.appendChild(svgEl('polygon', { points: (x1) + ',' + ay + ' ' + (x1 + 9) + ',' + (ay - 5) + ' ' + (x1 + 9) + ',' + (ay + 5), fill: 'var(--blueprint,#3553ff)' }));
      }
      var dir = svgEl('text', { x: (W / 2).toFixed(1), y: (ay - 10).toFixed(1), 'text-anchor': 'middle',
        'font-family': 'monospace', 'font-size': '10', fill: 'var(--ink-mute,#777)' });
      dir.appendChild(document.createTextNode(goingRight ? 'solicitud -->' : (s === 4 ? 'el resultado vuelve' : '<-- respuesta')));
      svg.appendChild(dir);
      // step label
      var lbl = svgEl('text', { x: (W / 2).toFixed(1), y: (H - 14).toFixed(1), 'text-anchor': 'middle',
        'font-family': 'monospace', 'font-size': '10.5', fill: 'var(--ink-soft,#555)' });
      lbl.appendChild(document.createTextNode((s + 1) + ' / ' + STEPS.length + '  ' + STEPS[s]));
      svg.appendChild(lbl);
      code.textContent = CODE[s];
      meta.textContent = 'JSON-RPC 2.0 sobre el transporte  ·  el resultado se convierte en un mensaje de contexto que el modelo lee después';
    };
    var grid = el('div', {}, [slider(state, 'step', 'paso de ida y vuelta', 0, 4, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['LLAMADA A HERRAMIENTA MCP']), el('span', {}, ['arrastra por el viaje de ida y vuelta'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, code, meta])]),
      el('div', { class: 'lf-cap' }, ['El Model Context Protocol habla JSON-RPC entre un cliente y un servidor. El cliente primero lista las funciones que expone el servidor, luego llama a una por nombre con argumentos. El servidor la ejecuta y devuelve un resultado estructurado, que el cliente añade al contexto del modelo para que el siguiente paso de generación pueda usarlo.'])
    ]));
    state._render();
  }

  LF.register({
    'beam-search': beamSearch,
    'speculative-decoding': speculativeDecoding,
    'moe-routing': moeRouting,
    'context-window-slide': contextWindowSlide,
    'perplexity-loss': perplexityLoss,
    'continuous-batching': continuousBatching,
    'image-patch-tokens': imagePatchTokens,
    'multimodal-fusion': multimodalFusion,
    'mcp-tool-call': mcpToolCall
  });
})();
