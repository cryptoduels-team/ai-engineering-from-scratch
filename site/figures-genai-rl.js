/* figures-genai-rl.js — interactive lesson figures for Phase 8 (generative AI)
   and Phase 9 (reinforcement learning). Loads after lesson-figures.js and
   registers through window.LF. No deps, ES5 only, theme via CSS vars. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider, select = LF.select;
  var clamp = LF.clamp;
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  function frame(host, label, hint, grid, outKids, caption) {
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [label]), el('span', {}, [hint])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, outKids)]),
      el('div', { class: 'lf-cap' }, [caption])
    ]));
  }

  // ── diffusion-denoise: a 1D signal emerging as noise is stripped away ──────
  function diffusionDenoise(host) {
    var W = 520, H = 240, PAD = 30, N = 96, T = 50;
    var state = { t: 35 };
    // fixed clean signal x0 and a fixed noise sample, so render is deterministic
    var x0 = [], noise = [], i, seed = 12345;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; }
    for (i = 0; i < N; i++) {
      var u = i / (N - 1);
      x0.push(0.6 * Math.sin(u * Math.PI * 2) + 0.25 * Math.sin(u * Math.PI * 6));
      noise.push(rnd());
    }
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(j) { return PAD + j / (N - 1) * (W - 2 * PAD); }
    function py(v) { return H / 2 - v / 1.6 * (H / 2 - PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: H / 2, x2: W - PAD, y2: H / 2, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      // alpha_bar runs 1 (clean, t=0) down to ~0 (pure noise, t=T)
      var ab = Math.pow(Math.cos((state.t / T) * Math.PI / 2), 2);
      var sA = Math.sqrt(ab), sN = Math.sqrt(1 - ab), d = '', j;
      for (j = 0; j < N; j++) {
        var xt = sA * x0[j] + sN * noise[j];
        d += (j ? 'L' : 'M') + px(j).toFixed(1) + ' ' + py(xt).toFixed(1) + ' ';
      }
      // faint ghost of the clean target
      var dc = '';
      for (j = 0; j < N; j++) { dc += (j ? 'L' : 'M') + px(j).toFixed(1) + ' ' + py(x0[j]).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: dc, fill: 'none', stroke: 'var(--ink-mute,#999)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3', opacity: '0.5' }));
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.8' }));
      meta.textContent = 't = ' + state.t + ' de ' + T + '  ·  señal ' + Math.round(sA * 100) + '%  ·  ruido ' + Math.round(sN * 100) + '%  ·  ' + (state.t < 8 ? 'casi limpia' : state.t > 42 ? 'casi ruido puro' : 'denosificando');
      formula.textContent = 'x_t = sqrt(alpha_bar_t) x_0 + sqrt(1 - alpha_bar_t) noise   ·   alpha_bar_t = cos^2((t/T)·pi/2)';
    };
    var grid = el('div', {}, [slider(state, 't', 'paso de tiempo t (0 = limpia, T = ruido)', 0, T, 1)]);
    frame(host, 'DENOSIFICACIÓN DE DIFUSIÓN', 'arrastra el paso de tiempo',
      grid, [svg, meta, formula],
      'Un modelo de difusión aprende a invertir un proceso de ruidización. En t = T la señal es ruido puro; a medida que t baja hacia 0 el modelo elimina ruido paso a paso y la señal subyacente (guiones grises) emerge de nuevo. Cada x_t es una mezcla fija de la señal limpia y el mismo ruido, ponderada por la programación.');
    state._render();
  }

  // ── noise-schedule: linear vs cosine alpha_bar across diffusion steps ──────
  function noiseSchedule(host) {
    var W = 520, H = 220, PAD = 32, T = 1000;
    var state = { sched: 'cosine', t: 500 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function ab(t) { return state.sched === 'cosine' ? Math.pow(Math.cos((t / T) * Math.PI / 2), 2) : Math.pow(1 - t / T, 2.2); }
    function px(t) { return PAD + t / T * (W - 2 * PAD); }
    function py(v) { return H - PAD - v * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var d = '', i, t;
      for (i = 0; i <= 160; i++) { t = T * i / 160; d += (i ? 'L' : 'M') + px(t).toFixed(1) + ' ' + py(ab(t)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      var mx = px(state.t), v = ab(state.t);
      svg.appendChild(svgEl('line', { x1: mx, y1: PAD, x2: mx, y2: H - PAD, stroke: 'var(--ink-mute,#999)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(svgEl('circle', { cx: mx, cy: py(v), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      var snr = v / Math.max(1e-6, 1 - v);
      meta.textContent = 'alpha_bar = ' + esNum(v.toFixed(3)) + '  ·  SNR = ' + esNum(snr.toFixed(2)) + '  ·  ' + (state.sched === 'cosine' ? 'el coseno conserva la señal más tiempo en los pasos medios' : 'lo lineal destruye la señal temprano');
      formula.textContent = state.sched === 'cosine'
        ? 'alpha_bar_t = cos^2((t/T)·pi/2)   ·   SNR(t) = alpha_bar_t / (1 - alpha_bar_t)'
        : 'alpha_bar_t = (1 - t/T)^2.2   ·   SNR(t) = alpha_bar_t / (1 - alpha_bar_t)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      select(state, 'sched', 'programación', [['coseno', 'cosine'], ['lineal', 'linear']]),
      slider(state, 't', 'paso de difusión t', 0, T, 10)
    ]);
    frame(host, 'PROGRAMACIÓN DE RUIDO', 'elige una programación',
      grid, [svg, meta, formula],
      'alpha_bar es la fracción de señal que sobrevive en el paso t, y su razón con el ruido restante es la relación señal a ruido. Una programación lineal borra la señal rápido en los pasos iniciales; la programación coseno decae con más suavidad en el medio, dejando señal útil por más tiempo y dando al modelo objetivos intermedios más informativos.');
    state._render();
  }

  // ── vae-latent-grid: walk a 2D latent space, watch the decoded shape morph ─
  function vaeLatentGrid(host) {
    var W = 520, H = 240, CX = 380, CY = 120, R = 78;
    var state = { z1: 0, z2: 0 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // left: latent plane with a moving dot; right: a parametric shape decoded from (z1,z2)
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var planeX = 40, planeY = 40, planeW = 160, planeH = 160;
      svg.appendChild(svgEl('rect', { x: planeX, y: planeY, width: planeW, height: planeH, fill: 'none', stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('line', { x1: planeX, y1: planeY + planeH / 2, x2: planeX + planeW, y2: planeY + planeH / 2, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('line', { x1: planeX + planeW / 2, y1: planeY, x2: planeX + planeW / 2, y2: planeY + planeH, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var dx = planeX + planeW / 2 + state.z1 / 3 * (planeW / 2);
      var dy = planeY + planeH / 2 - state.z2 / 3 * (planeH / 2);
      svg.appendChild(svgEl('circle', { cx: dx, cy: dy, r: '5', fill: 'var(--blueprint,#3553ff)' }));
      // decode: z1 controls number of lobes / pointiness, z2 controls roundness vs star
      var pts = 80, k, dpath = '';
      var lobes = 3 + Math.round((state.z1 + 3) / 6 * 5); // 3..8
      var spike = (state.z2 + 3) / 6; // 0..1
      for (k = 0; k <= pts; k++) {
        var ang = k / pts * Math.PI * 2;
        var rad = R * (1 - spike * 0.55 * Math.abs(Math.cos(lobes * ang / 2)));
        var x = CX + rad * Math.cos(ang), y = CY + rad * Math.sin(ang);
        dpath += (k ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
      }
      dpath += 'Z';
      svg.appendChild(svgEl('path', { d: dpath, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      meta.textContent = 'latente (z1, z2) = (' + esNum(state.z1.toFixed(1)) + ', ' + esNum(state.z2.toFixed(1)) + ')  ·  decodifica ' + lobes + ' lóbulos  ·  ' + (spike < 0.25 ? 'redonda' : spike > 0.7 ? 'pinchuda' : 'mixta');
      formula.textContent = 'x = decoder(z),  z ~ N(0, I)   ·   z cercanos se decodifican a formas similares (espacio latente suave)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'z1', 'latente z1', -3, 3, 0.1),
      slider(state, 'z2', 'latente z2', -3, 3, 0.1)
    ]);
    frame(host, 'CUADRÍCULA LATENTE VAE', 'arrastra z1 y z2',
      grid, [svg, meta, formula],
      'Un VAE mapea entradas a un espacio latente suave y decodifica puntos de vuelta a salidas. El cuadrado de la izquierda es una porción de ese espacio; el punto es tu código latente. Moverlo transforma la forma decodificada de la derecha de forma continua, porque el decoder se entrena para que códigos cercanos produzcan salidas cercanas.');
    state._render();
  }

  // ── gan-minimax: generator vs discriminator balance and failure modes ──────
  function ganMinimax(host) {
    var W = 520, H = 220, PAD = 34;
    // bal: -1 = generator far ahead, 0 = equilibrium, +1 = discriminator far ahead
    var state = { bal: 0 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(b) { return PAD + (b + 1) / 2 * (W - 2 * PAD); }
    function py(v) { return H - PAD - clamp(v, 0, 3) / 3 * (H - 2 * PAD); }
    // D accuracy on fakes rises with bal; gradient to G vanishes when D is certain
    function dLoss(b) { return 0.4 + 0.9 * (1 - Math.abs(b)); } // lowest losses at extremes for the winner
    function gLoss(b) { return 0.5 + 1.4 * (b + 1) / 2; } // generator suffers as D gets stronger
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      // equilibrium marker at bal = 0
      var ex = px(0);
      svg.appendChild(svgEl('line', { x1: ex, y1: PAD, x2: ex, y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      function curve(fn, st) { var d = '', i, b; for (i = 0; i <= 100; i++) { b = -1 + 2 * i / 100; d += (i ? 'L' : 'M') + px(b).toFixed(1) + ' ' + py(fn(b)).toFixed(1) + ' '; } svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: st, 'stroke-width': '2' })); }
      curve(dLoss, 'var(--ink-mute,#999)');
      curve(gLoss, 'var(--blueprint,#3553ff)');
      var b = state.bal;
      svg.appendChild(svgEl('circle', { cx: px(b), cy: py(gLoss(b)), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      svg.appendChild(svgEl('circle', { cx: px(b), cy: py(dLoss(b)), r: '4', fill: 'var(--ink-mute,#999)' }));
      var mode;
      if (b > 0.55) mode = 'discriminador demasiado fuerte: gradiente que se desvanece';
      else if (b < -0.55) mode = 'el generador domina: riesgo de colapso de modo';
      else mode = 'cerca del equilibrio: fluyen gradientes útiles';
      status.innerHTML = mode;
      meta.textContent = 'pérdida del generador ' + esNum(gLoss(b).toFixed(2)) + '  ·  pérdida del discriminador ' + esNum(dLoss(b).toFixed(2)) + '  ·  gradiente hacia G ' + ((1 - Math.abs(b)) * 100).toFixed(0) + '%';
      formula.textContent = 'min_G max_D  E[log D(x)] + E[log(1 - D(G(z)))]   ·   el equilibrio mantiene el juego informativo';
    };
    var grid = el('div', {}, [slider(state, 'bal', 'balance (-1 = G va adelante, +1 = D va adelante)', -1, 1, 0.05)]);
    frame(host, 'MINIMAX DE GAN', 'arrastra el balance',
      grid, [svg, el('div', { style: 'margin-top:12px' }, [status]), meta, formula],
      'Una GAN es un juego de dos jugadores: el generador (azul) intenta engañar al discriminador (gris), que intenta distinguir lo real de lo falso. Ambos deben mejorar juntos. Si el discriminador gana de forma decisiva, su gradiente hacia el generador se desvanece; si el generador se adelanta, puede colapsar sobre unas pocas salidas. Un entrenamiento sano se mantiene cerca del equilibrio de guiones.');
    state._render();
  }

  // ── qlearning-gridworld: 4x4 grid, value snapshots over training episodes ──
  function qlearningGridworld(host) {
    var W = 520, H = 240, GRID = 4, CELL = 52, OX = 40, OY = 18;
    var GOAL = 3, PIT = 9; // index = row*4 + col; goal at (0,3), pit at (2,1)
    var state = { ep: 200 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // converged values via value iteration on a deterministic 4x4 (gamma 0.9, step -0.04)
    var GAMMA = 0.9, STEP = -0.04, Rgoal = 1, Rpit = -1;
    function neighbors(s) {
      var r = Math.floor(s / GRID), c = s % GRID, out = [];
      if (r > 0) out.push(s - GRID); if (r < GRID - 1) out.push(s + GRID);
      if (c > 0) out.push(s - 1); if (c < GRID - 1) out.push(s + 1);
      return out;
    }
    var Vstar = []; var i;
    for (i = 0; i < GRID * GRID; i++) Vstar.push(0);
    Vstar[GOAL] = Rgoal; Vstar[PIT] = Rpit;
    (function () { var it, s, nb, best, k; for (it = 0; it < 200; it++) { for (s = 0; s < GRID * GRID; s++) { if (s === GOAL || s === PIT) continue; nb = neighbors(s); best = -1e9; for (k = 0; k < nb.length; k++) best = Math.max(best, Vstar[nb[k]]); Vstar[s] = STEP + GAMMA * best; } } })();
    function valueAt(s, ep) { if (s === GOAL) return Rgoal; if (s === PIT) return Rpit; return Vstar[s] * clamp(ep / 300, 0, 1); }
    function shade(v) {
      // map v in [-1,1] to opacity of blueprint (positive) or warn (negative)
      if (v >= 0) return { fill: 'var(--blueprint,#3553ff)', op: (0.08 + 0.6 * Math.min(1, v)).toFixed(2) };
      return { fill: 'var(--warn,#b8870f)', op: (0.08 + 0.6 * Math.min(1, -v)).toFixed(2) };
    }
    function bestDir(s, ep) {
      var nb = neighbors(s), best = -1e9, dir = null, k;
      for (k = 0; k < nb.length; k++) { var vv = valueAt(nb[k], ep); if (vv > best) { best = vv; dir = nb[k]; } }
      return dir;
    }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var s, r, c;
      for (s = 0; s < GRID * GRID; s++) {
        r = Math.floor(s / GRID); c = s % GRID;
        var x = OX + c * CELL, y = OY + r * CELL;
        var v = valueAt(s, state.ep), sh = shade(v);
        svg.appendChild(svgEl('rect', { x: x, y: y, width: CELL, height: CELL, fill: sh.fill, opacity: sh.op, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
        var cx = x + CELL / 2, cy = y + CELL / 2;
        if (s === GOAL) { svg.appendChild(svgEl('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', 'font-size': '12', fill: 'var(--ink,#1a1a1a)', 'font-family': 'monospace' }, [document.createTextNode('META')])); }
        else if (s === PIT) { svg.appendChild(svgEl('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', 'font-size': '13', fill: 'var(--ink,#1a1a1a)', 'font-family': 'monospace' }, [document.createTextNode('POZO')])); }
        else {
          svg.appendChild(svgEl('text', { x: cx, y: y + CELL - 6, 'text-anchor': 'middle', 'font-size': '9', fill: 'var(--ink-mute,#777)', 'font-family': 'monospace' }, [document.createTextNode(esNum(v.toFixed(2)))]));
          if (state.ep > 20) {
            var dir = bestDir(s, state.ep);
            if (dir != null) {
              var dr = Math.floor(dir / GRID) - r, dc = (dir % GRID) - c;
              var ax = cx + dc * 14, ay = (cy - 4) + dr * 14;
              svg.appendChild(svgEl('line', { x1: cx, y1: cy - 4, x2: ax, y2: ay, stroke: 'var(--ink,#1a1a1a)', 'stroke-width': '1.6' }));
              svg.appendChild(svgEl('circle', { cx: ax, cy: ay, r: '2.4', fill: 'var(--ink,#1a1a1a)' }));
            }
          }
        }
      }
      meta.textContent = 'episodio ' + state.ep + ' de 300  ·  ' + (state.ep < 30 ? 'los valores aún cerca de cero' : state.ep < 200 ? 'el valor se propaga desde la meta' : 'política convergida');
      formula.textContent = 'Q(s,a) <- Q(s,a) + alpha [ r + gamma max_a\' Q(s\',a\') - Q(s,a) ]   ·   gamma = 0.9';
    };
    var grid = el('div', {}, [slider(state, 'ep', 'episodios de entrenamiento', 0, 300, 10)]);
    frame(host, 'Q-LEARNING GRIDWORLD', 'arrastra los episodios',
      grid, [svg, meta, formula],
      'El agente aprende a llegar a la meta y evitar el pozo. El sombreado de las celdas es el valor de estado aprendido (azul bueno, ámbar malo) y las flechas son la política codiciosa. Al principio los valores se quedan cerca de cero; con el entrenamiento, el valor se propaga hacia afuera desde la meta y las flechas se alinean en un camino que rodea el pozo.');
    state._render();
  }

  // ── value-iteration-gamma: value propagating along a 1D chain toward a goal ─
  function valueIterationGamma(host) {
    var W = 520, H = 200, N = 10, CELL = 44, OX = 36, OY = 70;
    var state = { gamma: 0.9 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // goal at the rightmost cell, reward 1; each step costs nothing; V(s) = gamma^(dist)
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var g = state.gamma, i, vals = [];
      for (i = 0; i < N; i++) vals.push(Math.pow(g, (N - 1 - i)));
      for (i = 0; i < N; i++) {
        var x = OX + i * CELL, y = OY, v = vals[i];
        var op = (0.08 + 0.7 * v).toFixed(2);
        svg.appendChild(svgEl('rect', { x: x, y: y, width: CELL - 4, height: CELL - 4, fill: 'var(--blueprint,#3553ff)', opacity: op, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1' }));
        var cx = x + (CELL - 4) / 2;
        svg.appendChild(svgEl('text', { x: cx, y: y + (CELL - 4) / 2 + 4, 'text-anchor': 'middle', 'font-size': '9', fill: 'var(--ink,#1a1a1a)', 'font-family': 'monospace' }, [document.createTextNode(esNum(v.toFixed(2)))]));
        if (i === N - 1) svg.appendChild(svgEl('text', { x: cx, y: y - 8, 'text-anchor': 'middle', 'font-size': '10', fill: 'var(--ink-mute,#777)', 'font-family': 'monospace' }, [document.createTextNode('META')]));
        if (i < N - 1) { svg.appendChild(svgEl('line', { x1: x + CELL - 6, y1: y + (CELL - 4) / 2, x2: x + CELL + 2, y2: y + (CELL - 4) / 2, stroke: 'var(--ink-mute,#999)', 'stroke-width': '1.2' })); }
      }
      var reach = vals[0];
      meta.textContent = 'gamma = ' + esNum(g.toFixed(2)) + '  ·  valor a 9 pasos de la meta = ' + esNum(reach.toFixed(3)) + '  ·  ' + (g < 0.6 ? 'corto plazo: la recompensa distante se desvanece' : g > 0.95 ? 'largo plazo: el valor atraviesa la cadena' : 'horizonte moderado');
      formula.textContent = 'V(s) = gamma^(distancia a la meta)   ·   un gamma más alto propaga el valor más lejos de la meta';
    };
    var grid = el('div', {}, [slider(state, 'gamma', 'gamma de descuento', 0.1, 0.99, 0.01)]);
    frame(host, 'ITERACIÓN DE VALOR', 'arrastra gamma',
      grid, [svg, meta, formula],
      'La iteración de propaga la recompensa hacia arriba desde la meta paso a paso. En esta cadena la única recompensa está en la celda más a la derecha, así que cada estado vale gamma elevado a su distancia de la meta. Un gamma pequeño vuelve casi inútil la recompensa distante (corto plazo); un gamma cerca de 1 lleva un valor fuerte de vuelta a lo largo de toda la cadena.');
    state._render();
  }

  // ── epsilon-greedy: explore/exploit split and cumulative regret ────────────
  function epsilonGreedy(host) {
    var W = 520, H = 210, PAD = 32, N = 500;
    var state = { eps: 0.1, decay: 1 }; // decay 1 = fixed, 0 = decaying schedule
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function epsAt(t) { return state.decay > 0.5 ? state.eps : state.eps / (1 + t / 60); }
    function px(t) { return PAD + t / N * (W - 2 * PAD); }
    function py(v, vmax) { return H - PAD - clamp(v / vmax, 0, 1) * (H - 2 * PAD); }
    var GAP = 0.4; // regret cost per exploratory pull (suboptimal arm)
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var t, regret = 0, pts = [], vmax = 1e-6;
      for (t = 0; t <= N; t++) { regret += epsAt(t) * GAP; pts.push(regret); }
      vmax = pts[N];
      var d = '';
      for (t = 0; t <= N; t += 5) { d += (t ? 'L' : 'M') + px(t).toFixed(1) + ' ' + py(pts[t], vmax).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      var e0 = epsAt(0), eEnd = epsAt(N);
      bar.style.width = (e0 * 100).toFixed(0) + '%';
      meta.textContent = 'exploración inicial ' + Math.round(e0 * 100) + '% / explotación ' + Math.round((1 - e0) * 100) + '%  ·  exploración final ' + Math.round(eEnd * 100) + '%  ·  regret total ' + esNum(vmax.toFixed(1));
      formula.textContent = state.decay > 0.5
        ? 'epsilon fijo: el regret crece linealmente para siempre  ·  P(explorar) = ' + esNum(state.eps.toFixed(2))
        : 'epsilon con decaimiento epsilon_t = epsilon_0 / (1 + t/60)  ·  el regret se aplana a medida que se apaga la exploración';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'eps', 'epsilon (tasa de exploración)', 0, 0.5, 0.01),
      select(state, 'decay', 'programación', [['fijo', '1'], ['con decaimiento', '0']])
    ]);
    frame(host, 'EPSILON-GREEDY', 'arrastra epsilon',
      grid, [el('div', { class: 'lf-meta' }, ['porción de exploración de las acciones']), barWrap, svg, meta, formula],
      'Con probabilidad epsilon el agente explora una acción aleatoria; en caso contrario explota su mejor estimación actual. La barra muestra la partición exploración/explotación y la curva es el regret acumulado, la recompensa cedida por no elegir siempre el mejor brazo. Un epsilon fijo acumula regret para siempre; una programación con decaimiento explora temprano y luego explota, así el regret se aplana.');
    state._render();
  }

  // ── discount-horizon: effective horizon and geometric weight decay ─────────
  function discountHorizon(host) {
    var W = 520, H = 210, PAD = 32, TMAX = 40;
    var state = { gamma: 0.9 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(t) { return PAD + t / TMAX * (W - 2 * PAD); }
    function py(w) { return H - PAD - w * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: H - PAD, x2: W - PAD, y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      var g = state.gamma, t;
      for (t = 0; t <= TMAX; t++) {
        var w = Math.pow(g, t);
        svg.appendChild(svgEl('rect', { x: px(t) - 3, y: py(w), width: 6, height: (H - PAD) - py(w), fill: 'var(--blueprint,#3553ff)', opacity: '0.85' }));
      }
      var hor = 1 / (1 - g);
      // mark the effective horizon
      var hx = px(Math.min(TMAX, hor));
      svg.appendChild(svgEl('line', { x1: hx, y1: PAD, x2: hx, y2: H - PAD, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
      num.innerHTML = esNum(hor.toFixed(1)) + ' <small>horizonte en pasos</small>';
      meta.textContent = 'gamma = ' + esNum(g.toFixed(2)) + '  ·  peso en el horizonte = ' + esNum(Math.pow(g, hor).toFixed(2)) + ' (aproximadamente 1/e)  ·  la recompensa a 20 pasos pesa ' + esNum(Math.pow(g, 20).toFixed(3));
      formula.textContent = 'retorno = sum_t gamma^t r_t   ·   horizonte efectivo = 1/(1 - gamma)   ·   los pesos decaen geométricamente';
    };
    var grid = el('div', {}, [slider(state, 'gamma', 'gamma de descuento', 0.5, 0.99, 0.01)]);
    frame(host, 'HORIZONTE DE DESCUENTO', 'arrastra gamma',
      grid, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula],
      'Una recompensa futura a t pasos se pondera por gamma^t, así que los pesos caen geométricamente (las barras). La línea de guiones marca el horizonte efectivo 1/(1 - gamma), donde el peso ha caído a aproximadamente 1/e. Subir gamma estira ese horizonte, haciendo que al agente le importe la recompensa mucho más lejos en el futuro.');
    state._render();
  }

  // ── policy-gradient-landscape: gradient ascent climbing a reward peak ──────
  function policyGradientLandscape(host) {
    var W = 520, H = 230, PAD = 30;
    var state = { lr: 0.15, steps: 14, theta0: -2.4 };
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    // reward J(theta): a smooth peaked landscape with the maximum near theta = 1.2
    function J(t) { return 3 * Math.exp(-0.35 * (t - 1.2) * (t - 1.2)) + 0.4 * Math.exp(-0.8 * (t + 2) * (t + 2)); }
    function grad(t) { var h = 1e-3; return (J(t + h) - J(t - h)) / (2 * h); }
    function px(t) { return PAD + (t + 3.5) / 7 * (W - 2 * PAD); }
    function py(v) { return H - PAD - v / 3.4 * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var d = '', i, x;
      for (i = 0; i <= 140; i++) { x = -3.5 + 7 * i / 140; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(J(x)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '2' }));
      var th = state.theta0, pts = [], t;
      for (t = 0; t <= state.steps; t++) { pts.push(th); th = th + state.lr * grad(th); th = clamp(th, -3.4, 3.4); }
      var pd = '';
      pts.forEach(function (p, idx) { pd += (idx ? 'L' : 'M') + px(p).toFixed(1) + ' ' + py(J(p)).toFixed(1) + ' '; });
      svg.appendChild(svgEl('path', { d: pd, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
      pts.forEach(function (p, idx) { svg.appendChild(svgEl('circle', { cx: px(p), cy: py(J(p)), r: idx === pts.length - 1 ? '5' : '3', fill: 'var(--blueprint,#3553ff)' })); });
      var last = pts[pts.length - 1];
      var atPeak = Math.abs(last - 1.2) < 0.2;
      status.innerHTML = atPeak ? 'alcanzó el pico' : 'J(theta) = ' + esNum(J(last).toFixed(2));
      meta.textContent = 'theta = ' + esNum(last.toFixed(2)) + '  ·  recompensa ' + esNum(J(last).toFixed(3)) + ' de ' + esNum(J(1.2).toFixed(2)) + ' máximos  ·  ' + (state.lr > 0.6 ? 'lr grande: puede pasarse el pico' : 'escalando');
      formula.textContent = 'theta <- theta + lr · grad_theta J(theta)   ·   el ascenso se mueve hacia una recompensa esperada mayor';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'lr', 'tasa de aprendizaje', 0.02, 1.0, 0.02),
      slider(state, 'steps', 'pasos', 1, 40, 1),
      slider(state, 'theta0', 'theta inicial', -3.2, 3.2, 0.1)
    ]);
    frame(host, 'GRADIENTE DE POLÍTICA', 'arrastra la tasa de aprendizaje',
      grid, [svg, el('div', { style: 'margin-top:12px' }, [status]), meta, formula],
      'Los métodos de gradiente de política ajustan el parámetro de política theta en la dirección que eleva la recompensa esperada. Aquí la curva gris es el paisaje de recompensa y los puntos son pasos de ascenso que suben hacia el pico. Una tasa pequeña avanza lento; una tasa demasiado grande se pasa; un bump local a la izquierda puede atrapar el ascenso si empieza ahí.');
    state._render();
  }

  LF.register({
    'diffusion-denoise': diffusionDenoise,
    'noise-schedule': noiseSchedule,
    'vae-latent-grid': vaeLatentGrid,
    'gan-minimax': ganMinimax,
    'qlearning-gridworld': qlearningGridworld,
    'value-iteration-gamma': valueIterationGamma,
    'epsilon-greedy': epsilonGreedy,
    'discount-horizon': discountHorizon,
    'policy-gradient-landscape': policyGradientLandscape
  });
})();
