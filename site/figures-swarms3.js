/* figures-swarms3.js - animated, theme-aware figures for Phase 16
   (multi-agent and swarms), third module. Loads after lesson-figures.js,
   registers through window.LF. No deps, ES5 only, SMIL animation, theme via
   CSS vars. Authoring: a ```figure block naming one of the widgets below. */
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
  function motion(path, kt, kp, dur, begin) {
    return svgEl('animateMotion', { path: path, keyTimes: kt, keyPoints: kp, dur: dur + 's', begin: (begin || 0) + 's', repeatCount: 'indefinite', calcMode: 'linear' });
  }

  var BP = 'var(--blueprint,#3553ff)';
  var WARN = 'var(--warn,#b8870f)';
  var SOFT = 'var(--rule-soft,#ddd)';
  var SURF = 'var(--bg-surface,#eee)';
  var BG = 'var(--bg,#fafaf5)';
  var MUTE = 'var(--ink-mute,#777)';

  // ── sw-contract-net: a manager announces a task, three bidders flash bids
  //    back, the cheapest bid is awarded (FIPA contract-net) ──────────────────
  function contractNet(host) {
    var W = 520, H = 250, mx = 70, my = 125, period = 8;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var bx = 410, bys = [60, 125, 190], win = 2; // index of winning (cheapest) bidder
    var i;
    for (i = 0; i < 3; i++) {
      svg.appendChild(svgEl('line', { x1: mx, y1: my, x2: bx, y2: bys[i], stroke: SOFT, 'stroke-width': '1.2' }));
    }
    // announce pulse travels out, then bids travel back staggered
    for (i = 0; i < 3; i++) {
      var fwd = 'M' + mx + ',' + my + ' L' + bx + ',' + bys[i];
      var pkt = svgEl('circle', { r: '4', fill: BP });
      pkt.appendChild(anim('opacity', '0;1;1;0;0', '0;0.02;0.2;0.24;1', period));
      pkt.appendChild(motion(fwd, '0;0.2;1', '0;1;1', period));
      svg.appendChild(pkt);
      var back = 'M' + bx + ',' + bys[i] + ' L' + mx + ',' + my;
      var bid = svgEl('circle', { r: '4', fill: (i === win ? WARN : MUTE) });
      bid.appendChild(anim('opacity', '0;0;1;1;0;0', '0;0.3;0.34;0.55;0.6;1', period));
      bid.appendChild(motion(back, '0;0.34;0.6;1', '0;0;1;1', period));
      svg.appendChild(bid);
    }
    var mgr = svgEl('circle', { cx: mx, cy: my, r: '20', stroke: BP, 'stroke-width': '2', fill: SURF });
    svg.appendChild(mgr);
    svg.appendChild(txt(mx, my + 4, 'mgr', '10', BP));
    var labels = ['$9', '$7', '$4'];
    for (i = 0; i < 3; i++) {
      svg.appendChild(svgEl('circle', { cx: bx, cy: bys[i], r: '16', stroke: (i === win ? WARN : MUTE), 'stroke-width': '2', fill: SURF }));
      svg.appendChild(txt(bx, bys[i] + 4, labels[i], '10', (i === win ? WARN : MUTE)));
    }
    var award = svgEl('g', { opacity: '0' }, [
      svgEl('circle', { cx: bx, cy: bys[win], r: '16', stroke: WARN, 'stroke-width': '2', fill: WARN }),
      txt(bx, bys[win] + 4, labels[win], '10', BG)
    ]);
    award.appendChild(anim('opacity', '0;0;1;1;0', '0;0.6;0.66;0.9;1', period));
    svg.appendChild(award);
    svg.appendChild(txt(W / 2, H - 14, 'anuncio  ->  ofertas regresan  ->  la oferta más baja gana el contrato', '10', MUTE));
    shell(host, 'CONTRACT NET', 'anunciar, ofertar, adjudicar', svg,
      'El protocolo contract-net de FIPA convierte la asignación de tareas en una subasta sellada. Un gerente difunde una convocatoria de propuestas, los agentes inactivos responden con ofertas, y el gerente adjudica el contrato a la mejor oferta. Las herramientas tools/call de MCP y los mercados de tareas modernos son reexpresiones JSON-nativas de este mecanismo de 1980.');
  }

  // ── sw-work-stealing: tasks drop into a shared queue; three workers pull
  //    them off asynchronously, no central dispatcher ──────────────────────────
  function workStealing(host) {
    var W = 520, H = 250, qx = 60, qy = 50, qw = 400, period = 6;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    svg.appendChild(svgEl('rect', { x: qx, y: qy, width: qw, height: 30, fill: SURF, stroke: SOFT, 'stroke-width': '1.2', rx: '3' }));
    svg.appendChild(txt(qx + qw + 6, qy + 20, 'cola', '9', MUTE, 'start'));
    var wx = [120, 260, 400], wy = 190, i, j;
    for (i = 0; i < 3; i++) {
      svg.appendChild(svgEl('rect', { x: wx[i] - 26, y: wy - 22, width: 52, height: 44, fill: SURF, stroke: BP, 'stroke-width': '2', rx: '3' }));
      svg.appendChild(txt(wx[i], wy + 4, 'w' + i, '11', BP));
    }
    // six task tokens fall into queue then get pulled down to a worker
    var slots = [90, 150, 210, 270, 330, 390];
    for (j = 0; j < 6; j++) {
      var tgt = j % 3;
      var begin = (j * (period / 6)).toFixed(2);
      var path = 'M' + slots[j] + ',' + (qy + 15) + ' L' + slots[j] + ',' + (qy + 15) + ' L' + wx[tgt] + ',' + (wy - 30);
      var g = svgEl('g', { opacity: '0' });
      var sq = svgEl('rect', { x: -5, y: -5, width: 10, height: 10, fill: BP, rx: '2' });
      g.appendChild(sq);
      g.appendChild(anim('opacity', '0;1;1;1;0;0', '0;0.05;0.4;0.7;0.78;1', period, { begin: begin + 's' }));
      g.appendChild(motion(path, '0;0.35;1', '0;0;1', period, begin));
      svg.appendChild(g);
    }
    svg.appendChild(txt(W / 2, H - 14, 'los trabajadores extraen tareas de la cola compartida  ·  ningún orquestador decide quién hace qué', '10', MUTE));
    shell(host, 'ROBO DE TRABAJO', 'extraer, no empujar', svg,
      'Un enjambre no tiene despachador central. Las tareas aterrizan en una cola compartida y los trabajadores inactivos extraen ellos mismos la siguiente unidad. La coordinación vive en la semántica de la cola, así que el sistema escala hasta que la cola lo hace. El precio es el determinismo: cambias un plan único coherente por throughput.');
  }

  // ── sw-handoff-routing: a conversation token is handed agent-to-agent, each
  //    handoff is a tool call returning the next agent (OpenAI Swarm) ──────────
  function handoffRouting(host) {
    var W = 520, H = 240, period = 9;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var ax = [90, 260, 430], ay = [120, 70, 160], names = ['triage', 'facturación', 'reembolso'];
    // chain triage -> billing -> refund -> triage
    var order = [0, 1, 2, 0];
    var i;
    for (i = 0; i < 3; i++) {
      var nxt = order[i + 1];
      svg.appendChild(svgEl('line', { x1: ax[order[i]], y1: ay[order[i]], x2: ax[nxt], y2: ay[nxt], stroke: SOFT, 'stroke-width': '1.2', 'stroke-dasharray': '4 3' }));
    }
    // moving conversation token follows the chain
    var tok = svgEl('circle', { r: '7', fill: WARN });
    var mpath = 'M' + ax[0] + ',' + ay[0] + ' L' + ax[1] + ',' + ay[1] + ' L' + ax[2] + ',' + ay[2] + ' L' + ax[0] + ',' + ay[0];
    tok.appendChild(motion(mpath, '0;0.33;0.66;1', '0;0.249;0.519;1', period));
    var kts = ['0;0.05;0.28;0.33;1', '0;0.33;0.38;0.61;0.66;1', '0;0.66;0.71;0.94;1'];
    var lights = ['0;1;1;0;0', '0;0;1;1;0;0', '0;0;1;1;0'];
    var swaps = [[0.025, 0.305], [0.355, 0.635], [0.685, 0.97]];
    for (i = 0; i < 3; i++) {
      svg.appendChild(svgEl('circle', { cx: ax[i], cy: ay[i], r: '24', stroke: BP, 'stroke-width': '2', fill: SURF }));
      var baseName = txt(ax[i], ay[i] + 4, names[i], '9', BP);
      baseName.appendChild(anim('opacity', '1;0;1;1', '0;' + swaps[i][0] + ';' + swaps[i][1] + ';1', period, { calcMode: 'discrete' }));
      svg.appendChild(baseName);
      var onName = txt(ax[i], ay[i] + 4, names[i], '9', BG);
      onName.setAttribute('opacity', '0');
      onName.appendChild(anim('opacity', '0;1;0;0', '0;' + swaps[i][0] + ';' + swaps[i][1] + ';1', period, { calcMode: 'discrete' }));
      var c = svgEl('g', { opacity: '0' }, [
        svgEl('circle', { cx: ax[i], cy: ay[i], r: '24', stroke: BP, 'stroke-width': '2', fill: BP }),
        onName
      ]);
      c.appendChild(anim('opacity', lights[i], kts[i], period));
      svg.appendChild(c);
    }
    svg.appendChild(tok);
    svg.appendChild(txt(W / 2, H - 28, 'traspaso = una llamada a herramienta que devuelve el siguiente agente', '10', MUTE));
    svg.appendChild(txt(W / 2, H - 13, 'quien sostiene el token es el orquestador', '10', MUTE));
    shell(host, 'RUTEO DE TRASPASOS', 'pasa la conversación', svg,
      'OpenAI Swarm redujo la orquestación a dos primitivas: rutinas (prompt más herramientas) y traspasos (una herramienta que devuelve el siguiente agente). No hay máquina de estados. El modelo rutea llamando al traspaso correcto, y el agente que sostiene la conversación es el que manda.');
  }

  // ── sw-agent-card-discovery: a client reads an Agent Card, then drives a task
  //    through its lifecycle states (A2A) ──────────────────────────────────────
  function agentCard(host) {
    var W = 520, H = 250, period = 8;
    var INK = 'var(--ink-soft,#555)';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    host.setAttribute('data-static-time', '6.2');
    function box(x, y, w, h, stroke, title, titleFill, sub) {
      svg.appendChild(svgEl('rect', { x: x, y: y, width: w, height: h, fill: SURF, stroke: stroke, 'stroke-width': '2', rx: '4' }));
      svg.appendChild(txt(x + w / 2, y + h / 2 - 3, title, '10', titleFill));
      svg.appendChild(txt(x + w / 2, y + h / 2 + 11, sub, '7', MUTE));
    }
    function edge(d, dashed) {
      var attrs = { d: d, fill: 'none', stroke: SOFT, 'stroke-width': '1.2' };
      if (dashed) attrs['stroke-dasharray'] = '4 3';
      svg.appendChild(svgEl('path', attrs));
    }
    function packet(d, color, from, to) {
      var a = from.toFixed(2), b = (from + 0.01).toFixed(2), c = (to - 0.01).toFixed(2), e = to.toFixed(2);
      var dot = svgEl('circle', { r: '4', fill: color, opacity: '0' });
      dot.appendChild(anim('opacity', '0;0;1;1;0;0', '0;' + a + ';' + b + ';' + c + ';' + e + ';1', period));
      dot.appendChild(motion(d, '0;' + a + ';' + e + ';1', '0;0;1;1', period));
      svg.appendChild(dot);
    }
    var toCard = 'M72 92 L72 37 L300 37', fromCard = 'M300 37 L72 37 L72 92';
    var send = 'M124 112 L300 112', reply = 'M300 130 L124 130';
    edge(toCard, true);
    edge(send, false);
    edge(reply, true);
    edge('M400 148 L400 170', false);
    box(20, 92, 104, 56, BP, 'agente cliente', BP, 'lee la tarjeta primero');
    box(300, 14, 200, 46, MUTE, 'Agent Card', INK, 'skills, interfaces, autenticación');
    box(300, 92, 200, 56, WARN, 'agente remoto', WARN, 'los internos siguen opacos');
    svg.appendChild(txt(186, 31, 'GET /.well-known/agent-card.json', '7', MUTE));
    svg.appendChild(txt(212, 106, 'SendMessage (POST /message:send)', '7', MUTE));
    svg.appendChild(txt(212, 143, 'estado de la tarea + artefacto', '7', MUTE));
    svg.appendChild(txt(296, 188, 'status.state', '7', MUTE, 'end'));
    var states = ['SUBMITTED', 'WORKING', 'COMPLETED'];
    var spans = [[0.35, 0.47], [0.47, 0.66], [0.66, 0.97]];
    for (var i = 0; i < 3; i++) {
      var x = 306 + i * 64, from = spans[i][0], to = spans[i][1];
      var on = (from + 0.02).toFixed(2);
      svg.appendChild(svgEl('rect', { x: x, y: 170, width: 60, height: 28, rx: '4', fill: SURF, stroke: SOFT, 'stroke-width': '1.2' }));
      var lit = svgEl('rect', { x: x, y: 170, width: 60, height: 28, rx: '4', fill: WARN, 'fill-opacity': '0.35', stroke: WARN, 'stroke-width': '1.8', opacity: '0' });
      if (i < 2) {
        lit.appendChild(anim('opacity', '0;0;1;1;0.35;0.35;0', '0;' + from.toFixed(2) + ';' + on + ';' + to.toFixed(2) + ';' + (to + 0.02).toFixed(2) + ';0.97;1', period));
      } else {
        lit.appendChild(anim('opacity', '0;0;1;1;0', '0;' + from.toFixed(2) + ';' + on + ';0.97;1', period));
      }
      svg.appendChild(lit);
      svg.appendChild(txt(x + 30, 180, 'TASK_STATE_', '7', MUTE));
      svg.appendChild(txt(x + 30, 193, states[i], '7.5', INK));
    }
    packet(toCard, BP, 0.02, 0.12);
    packet(fromCard, MUTE, 0.13, 0.23);
    packet(send, BP, 0.25, 0.35);
    packet(reply, WARN, 0.70, 0.86);
    svg.appendChild(txt(W / 2, H - 12, 'descubrir vía Agent Card  ->  SendMessage  ->  el ciclo de vida opaco devuelve artefactos', '9', MUTE));
    shell(host, 'DESCUBRIMIENTO A2A', 'tarjeta y luego tarea', svg,
      'A2A es el protocolo horizontal entre agentes. Un cliente primero obtiene una Agent Card de una URL bien conocida para saber qué puede hacer un agente remoto, luego envía un mensaje que el agente remoto convierte en una tarea. La tarea avanza por un ciclo de vida opaco (TASK_STATE_SUBMITTED, TASK_STATE_WORKING, TASK_STATE_COMPLETED) y devuelve artefactos. Es HTTP más REST, reenmarcado con agentes como pares de primera clase.');
  }

  // ── sw-debate-topology: the same five agents rewire through star, chain,
  //    tree, and graph; edges fade in and out per phase ────────────────────────
  function debateTopology(host) {
    var W = 520, H = 250, period = 12;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var nx = [260, 130, 390, 175, 345], ny = [70, 140, 140, 210, 210];
    // four topologies, each a list of [a,b] edges among 5 nodes
    var topos = [
      [[0, 1], [0, 2], [0, 3], [0, 4]],            // star
      [[0, 1], [1, 3], [3, 4], [4, 2]],            // chain
      [[0, 1], [0, 2], [1, 3], [1, 4]],            // tree
      [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [0, 4]] // graph
    ];
    var labels = ['ESTRELLA', 'CADENA', 'ÁRBOL', 'GRAFO'];
    // each phase occupies a quarter of the period; build per-phase edge groups
    var p, e;
    for (p = 0; p < 4; p++) {
      var lo = (p / 4), hi = ((p + 1) / 4);
      var edges = topos[p];
      for (e = 0; e < edges.length; e++) {
        var a = edges[e][0], b = edges[e][1];
        var ln = svgEl('line', { x1: nx[a], y1: ny[a], x2: nx[b], y2: ny[b], stroke: BP, 'stroke-width': '1.6', opacity: '0' });
        var kt = '0;' + lo.toFixed(3) + ';' + (lo + 0.03).toFixed(3) + ';' + (hi - 0.03).toFixed(3) + ';' + hi.toFixed(3) + ';1';
        ln.appendChild(anim('opacity', '0;0;1;1;0;0', kt, period));
        svg.appendChild(ln);
      }
      // phase label
      var lt = txt(W / 2, H - 30, labels[p], '11', BP);
      lt.setAttribute('opacity', '0');
      var ktl = '0;' + lo.toFixed(3) + ';' + (lo + 0.02).toFixed(3) + ';' + (hi - 0.02).toFixed(3) + ';' + hi.toFixed(3) + ';1';
      lt.appendChild(anim('opacity', '0;0;1;1;0;0', ktl, period));
      svg.appendChild(lt);
    }
    var i;
    for (i = 0; i < 5; i++) {
      svg.appendChild(svgEl('circle', { cx: nx[i], cy: ny[i], r: '15', stroke: BP, 'stroke-width': '2', fill: SURF }));
      svg.appendChild(txt(nx[i], ny[i] + 4, String(i), '11', BP));
    }
    svg.appendChild(txt(W / 2, H - 12, 'los mismos agentes, distinta conexión  ·  el grafo gana para investigación, el costo de coordinación sube pasados ~4', '9', MUTE));
    shell(host, 'TOPOLOGÍA DE DEBATE', 'quién habla con quién', svg,
      'Agregar N agentes no es solo votación mayoritaria; la conexión importa. La estrella rutea todo por un hub, la cadena pasa un relevo, el árbol se rama, el grafo deja discutir a todos. MultiAgentBench encontró que el grafo es mejor para tareas de investigación, con un costo de coordinación que sube una vez que pasas de unos cuatro agentes.');
  }

  // ── sw-theory-of-mind: nested belief bubbles - agent A models what B believes
  //    about C, pulsing to show recursive depth ───────────────────────────────
  function theoryOfMind(host) {
    var W = 520, H = 250, period = 9;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var ax = 130, ay = 130;
    // agent A
    svg.appendChild(svgEl('circle', { cx: ax, cy: ay, r: '26', stroke: BP, 'stroke-width': '2.5', fill: SURF }));
    svg.appendChild(txt(ax, ay + 4, 'A', '13', BP));
    // nested thought bubbles to the right: A's model of B, B's model of C
    var b1x = 300, b1y = 95, b2x = 430, b2y = 130, b3x = 380, b3y = 195;
    // little lead-in bubbles from A's head
    svg.appendChild(svgEl('circle', { cx: ax + 30, cy: ay - 22, r: '3', fill: SOFT }));
    svg.appendChild(svgEl('circle', { cx: ax + 46, cy: ay - 36, r: '4', fill: SOFT }));
    // level 1: A believes B believes...
    var l1 = svgEl('ellipse', { cx: b1x, cy: b1y, rx: '56', ry: '34', stroke: BP, 'stroke-width': '1.8', fill: 'none' });
    l1.appendChild(anim('opacity', '0.25;1;1;0.25;0.25', '0;0.15;0.55;0.7;1', period));
    svg.appendChild(l1);
    svg.appendChild(txt(b1x, b1y - 14, "A piensa", '8', MUTE));
    svg.appendChild(txt(b1x, b1y + 4, 'B', '12', BP));
    // level 2 nested: B believes C
    var l2 = svgEl('ellipse', { cx: b2x, cy: b2y, rx: '40', ry: '26', stroke: WARN, 'stroke-width': '1.8', fill: 'none' });
    l2.appendChild(anim('opacity', '0.15;0.15;1;1;0.15;0.15', '0;0.3;0.45;0.62;0.72;1', period));
    svg.appendChild(l2);
    svg.appendChild(txt(b2x, b2y - 10, 'B piensa', '8', MUTE));
    svg.appendChild(txt(b2x, b2y + 8, 'C', '12', WARN));
    // level 3 deepest: C's goal
    var l3 = svgEl('circle', { cx: b3x, cy: b3y, r: '18', stroke: MUTE, 'stroke-width': '1.6', fill: 'none' });
    l3.appendChild(anim('opacity', '0.1;0.1;0.1;1;1;0.1', '0;0.45;0.55;0.62;0.78;1', period));
    svg.appendChild(l3);
    svg.appendChild(txt(b3x, b3y + 4, 'meta', '8', MUTE));
    svg.appendChild(txt(W / 2, H - 12, 'A razona sobre lo que B cree de C  ·  la ToM de orden superior es condicional al prompt', '9', MUTE));
    shell(host, 'TEORÍA DE LA MENTE', 'creencias sobre creencias', svg,
      'La coordinación real necesita agentes que modelen entre sí. La teoría de la mente de orden superior es razonar sobre lo que un agente cree de un tercero. Riedl 2025 encontró que esto solo produce diferenciación genuina y dirigida a metas bajo un prompt de teoría de la mente; quita el prompt y la coordinación aparente no sobrevive a los controles estadísticos.');
  }

  // ── sw-ctde: centralized critic sees all agents during training, then the
  //    link drops and decentralized actors run on local views (MARL CTDE) ──────
  function ctde(host) {
    var W = 520, H = 250, period = 10;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var ax = [110, 260, 410], ay = 175;
    var crx = 260, cry = 60;
    // critic box (only present/lit during train half)
    var critic = svgEl('rect', { x: crx - 50, y: cry - 22, width: 100, height: 44, fill: SURF, stroke: WARN, 'stroke-width': '2', rx: '4' });
    critic.appendChild(anim('opacity', '1;1;0.15;0.15;1', '0;0.45;0.52;0.95;1', period));
    svg.appendChild(critic);
    var ctxt = txt(crx, cry - 2, 'crítico central', '9', WARN);
    ctxt.appendChild(anim('opacity', '1;1;0.2;0.2;1', '0;0.45;0.52;0.95;1', period));
    svg.appendChild(ctxt);
    var ptxt = txt(crx, cry + 13, 've todo', '7', MUTE);
    ptxt.appendChild(anim('opacity', '1;1;0;0;1', '0;0.45;0.52;0.95;1', period));
    svg.appendChild(ptxt);
    var i;
    for (i = 0; i < 3; i++) {
      // critic-to-actor link, visible only in train half
      var ln = svgEl('line', { x1: crx, y1: cry + 22, x2: ax[i], y2: ay - 22, stroke: WARN, 'stroke-width': '1.4', 'stroke-dasharray': '4 3' });
      ln.appendChild(anim('opacity', '1;1;0;0;1', '0;0.45;0.52;0.95;1', period));
      svg.appendChild(ln);
      // actor
      svg.appendChild(svgEl('rect', { x: ax[i] - 28, y: ay - 22, width: 56, height: 44, fill: SURF, stroke: BP, 'stroke-width': '2', rx: '3' }));
      svg.appendChild(txt(ax[i], ay + 2, 'actor ' + i, '8', BP));
      svg.appendChild(txt(ax[i], ay + 15, 'obs local', '7', MUTE));
    }
    // phase label flips train / execute
    var tl = txt(W / 2, H - 30, 'ENTRENAMIENTO: el crítico ve todo', '10', WARN);
    tl.appendChild(anim('opacity', '1;1;0;0;1', '0;0.45;0.5;0.95;1', period));
    svg.appendChild(tl);
    var el2 = txt(W / 2, H - 30, 'EJECUCIÓN: los actores corren solos', '10', BP);
    el2.setAttribute('opacity', '0');
    el2.appendChild(anim('opacity', '0;0;1;1;0', '0;0.5;0.55;0.92;1', period));
    svg.appendChild(el2);
    svg.appendChild(txt(W / 2, H - 12, 'entrenamiento centralizado, ejecución descentralizada  ·  info global al entrenar, políticas locales al probar', '9', MUTE));
    shell(host, 'CTDE', 'entrenar ancho, correr local', svg,
      'Entrenamiento Centralizado, Ejecución Descentralizada es la espina dorsal del MARL cooperativo. Durante el entrenamiento un crítico ve cada estado y acción de cada agente, lo que arregla la no-estacionariedad que aqueja a los aprendices independientes. Al probar, el crítico desaparece y cada actor corre sobre su propia observación local. MADDPG, QMIX y MAPPO son tres tomas del mismo reparto.');
  }

  // ── sw-checkpoint-replay: a worker advances a task, crashes, the lease is
  //    released, and a fresh worker resumes from the last checkpoint ───────────
  function checkpointReplay(host) {
    var W = 520, H = 250, period = 10;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    // checkpoint log: four steps on a line
    var stx = [110, 210, 310, 410], sty = 80;
    var i;
    svg.appendChild(svgEl('line', { x1: 80, y1: sty, x2: 440, y2: sty, stroke: SOFT, 'stroke-width': '1.4' }));
    for (i = 0; i < 4; i++) {
      var lit = i === 0 ? '0;0.05;1' : i === 1 ? '0;0.2;0.25;1' : i === 2 ? '0;0.35;0.4;1' : '0;0.78;0.83;1';
      svg.appendChild(svgEl('rect', { x: stx[i] - 11, y: sty - 11, width: 22, height: 22, rx: '3', stroke: BP, 'stroke-width': '1.8', fill: SURF }));
      var c = svgEl('rect', { x: stx[i] - 11, y: sty - 11, width: 22, height: 22, rx: '3', stroke: BP, 'stroke-width': '1.8', fill: BP, opacity: '0' });
      c.appendChild(anim('opacity', i === 0 ? '0;1;1' : '0;0;1;1', lit, period));
      svg.appendChild(c);
      svg.appendChild(txt(stx[i], sty + 26, 'ckpt ' + i, '7', MUTE));
    }
    // worker A: runs to ckpt2, then crashes (turns warn, fades)
    var wa = svgEl('g', {});
    wa.appendChild(svgEl('rect', { x: -26, y: -20, width: 52, height: 40, rx: '3', stroke: BP, 'stroke-width': '2', fill: SURF }));
    wa.appendChild(txt(0, 5, 'trabajador A', '8', BP));
    var waPath = 'M' + stx[0] + ',150 L' + stx[2] + ',150 L' + stx[2] + ',150';
    wa.appendChild(svgEl('animateMotion', { path: waPath, keyTimes: '0;0.4;1', keyPoints: '0;1;1', dur: period + 's', repeatCount: 'indefinite', calcMode: 'linear' }));
    wa.appendChild(anim('opacity', '1;1;1;0.15;0.15', '0;0.4;0.45;0.5;1', period));
    svg.appendChild(wa);
    // crash marker at ckpt2
    var crash = txt(stx[2], 135, 'fallo', '9', WARN);
    crash.appendChild(anim('opacity', '0;0;1;1;0;0', '0;0.42;0.46;0.55;0.6;1', period));
    svg.appendChild(crash);
    // worker B: appears, resumes from ckpt2 to ckpt3
    var wb = svgEl('g', {});
    wb.appendChild(svgEl('rect', { x: -26, y: -20, width: 52, height: 40, rx: '3', stroke: WARN, 'stroke-width': '2', fill: SURF }));
    wb.appendChild(txt(0, 5, 'trabajador B', '8', WARN));
    var wbPath = 'M' + stx[2] + ',200 L' + stx[2] + ',200 L' + stx[3] + ',200';
    wb.appendChild(svgEl('animateMotion', { path: wbPath, keyTimes: '0;0.55;1', keyPoints: '0;0;1', dur: period + 's', repeatCount: 'indefinite', calcMode: 'linear' }));
    wb.appendChild(anim('opacity', '0;0;1;1;1', '0;0.5;0.55;0.95;1', period));
    svg.appendChild(wb);
    svg.appendChild(txt(W / 2, H - 12, 'el fallo libera el lease  ·  el trabajador B reanuda desde el último checkpoint durable', '9', MUTE));
    shell(host, 'REANUDACIÓN POR CHECKPOINT', 'fallar y reanudar', svg,
      'La ejecución durable es lo que permite a los sistemas multiagente escalar más allá de una laptop. El runtime escribe un checkpoint después de cada paso, claveado por un thread id. Cuando un trabajador falla a mitad de corrida, su lease se libera, y otro trabajador retoma la tarea y reanuda desde el último checkpoint confirmado en vez de empezar de nuevo.');
  }

  LF.register({
    'sw-contract-net': contractNet,
    'sw-work-stealing': workStealing,
    'sw-handoff-routing': handoffRouting,
    'sw-agent-card-discovery': agentCard,
    'sw-debate-topology': debateTopology,
    'sw-theory-of-mind': theoryOfMind,
    'sw-ctde': ctde,
    'sw-checkpoint-replay': checkpointReplay
  });
})();
