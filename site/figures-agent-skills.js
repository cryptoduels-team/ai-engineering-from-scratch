/* figures-agent-skills.js: staged SVG explanations for the Agent Skills track.
   Loads after lesson-figures.js and registers through window.LF. */
(function () {
  'use strict';

  var LF = window.LF;
  if (!LF) return;

  var el = LF.el;
  var svgEl = LF.svgEl;
  var figureCounter = 0;

  function ensureStyles() {
    if (document.getElementById('agent-skill-figure-styles')) return;
    var style = document.createElement('style');
    style.id = 'agent-skill-figure-styles';
    style.textContent = [
      '.asf-shell{border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5);margin:28px 0;font-family:var(--font-body,serif)}',
      '.asf-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:12px 16px;border-bottom:1px solid var(--rule-soft,#ddd);font-family:var(--font-mono,monospace);font-size:.68rem;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-mute,#777)}',
      '.asf-head strong{color:var(--blueprint,#3553ff);font-weight:600}',
      '.asf-body{padding:16px}',
      '.asf-controls{display:grid;grid-template-columns:auto auto auto minmax(150px,1fr);align-items:center;gap:8px;margin-bottom:14px}',
      '.asf-button{min-height:44px;padding:7px 11px;border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5);color:var(--ink,#111);font-family:var(--font-mono,monospace);font-size:.68rem;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transition:transform var(--motion-press,160ms) var(--ease-out,cubic-bezier(.23,1,.32,1)),border-color var(--motion-feedback,180ms) ease,color var(--motion-feedback,180ms) ease,background-color var(--motion-feedback,180ms) ease}',
      '.asf-button:hover,.asf-button:focus-visible{border-color:var(--blueprint,#3553ff);color:var(--blueprint,#3553ff)}',
      '.asf-button:active:not(:disabled){transform:scale(.97)}',
      '.asf-button:disabled{cursor:default;opacity:.42}',
      '.asf-range-wrap{display:grid;grid-template-columns:minmax(100px,1fr) auto;align-items:center;gap:10px}',
      '.asf-range{width:100%;accent-color:var(--blueprint,#3553ff)}',
      '.asf-count{font-family:var(--font-mono,monospace);font-size:.68rem;white-space:nowrap;color:var(--ink-mute,#777)}',
      '.asf-canvas{overflow-x:auto;overscroll-behavior-inline:contain;border:1px solid var(--rule-soft,#ddd);background:var(--bg-surface,#f3f1e8)}',
      '.asf-svg{display:block;width:100%;min-width:0;height:auto;color:var(--blueprint,#3553ff)}',
      '.asf-zone rect{fill:var(--blueprint-tint,rgba(53,83,255,.08));stroke:var(--rule-soft,#ddd);stroke-width:1;stroke-dasharray:5 5}',
      '.asf-zone text{fill:var(--ink-mute,#777);font-family:var(--font-mono,monospace);font-size:12px;letter-spacing:.1em;text-transform:uppercase}',
      '.asf-edge{opacity:.12;transform:translateY(5px);transform-box:fill-box;transform-origin:center;transition:opacity 280ms var(--ease-out,cubic-bezier(.23,1,.32,1)),transform 280ms var(--ease-out,cubic-bezier(.23,1,.32,1))}',
      '.asf-edge.is-visible{opacity:.82;transform:none}',
      '.asf-edge path{fill:none;stroke:var(--blueprint,#3553ff);stroke-width:2}',
      '.asf-edge.is-warning path{stroke:var(--warn,#b8870f)}',
      '.asf-edge-tag.is-visible{opacity:1}',
      '.asf-edge-tag rect{fill:var(--bg-surface,#f3f1e8)}',
      '.asf-edge-label{fill:var(--ink-mute,#777);font-family:var(--font-mono,monospace);font-size:11px;text-anchor:middle;paint-order:stroke;stroke:var(--bg-surface,#f3f1e8);stroke-width:5;stroke-linejoin:round}',
      '.asf-node{opacity:.2;transform:translateY(8px);transform-box:fill-box;transform-origin:center;transition:opacity 280ms var(--ease-out,cubic-bezier(.23,1,.32,1)),transform 280ms var(--ease-out,cubic-bezier(.23,1,.32,1))}',
      '.asf-node.is-visible{opacity:.68;transform:none}',
      '.asf-node.is-current{opacity:1;transform:translateY(-5px)}',
      '.asf-node rect{fill:var(--bg,#fafaf5);stroke:var(--rule-soft,#ddd);stroke-width:1.5}',
      '.asf-node.is-visible rect{stroke:var(--blueprint,#3553ff)}',
      '.asf-node.is-current rect{fill:var(--blueprint,#3553ff);stroke:var(--blueprint,#3553ff)}',
      '.asf-node.is-warning rect{stroke:var(--warn,#b8870f)}',
      '.asf-node.is-current.is-warning rect{fill:var(--warn,#b8870f);stroke:var(--warn,#b8870f)}',
      '.asf-node.is-decision rect{stroke-dasharray:5 4}',
      '.asf-title{fill:var(--ink,#111);font-family:var(--font-mono,monospace);font-size:14px;font-weight:600}',
      '.asf-detail{fill:var(--ink-mute,#777);font-family:var(--font-mono,monospace);font-size:11px}',
      '.asf-node.is-compact .asf-title{font-size:11.5px}',
      '.asf-node.is-compact .asf-detail{font-size:9.5px}',
      '.asf-node.is-current .asf-title,.asf-node.is-current .asf-detail{fill:var(--bg,#fafaf5)}',
      '.asf-step-note{min-height:70px;margin-top:12px;padding:12px 14px;border-left:3px solid var(--blueprint,#3553ff);background:var(--blueprint-tint,rgba(53,83,255,.08))}',
      '.asf-step-note strong{display:block;margin-bottom:4px;font-family:var(--font-mono,monospace);font-size:.74rem;letter-spacing:.05em;text-transform:uppercase;color:var(--blueprint,#3553ff)}',
      '.asf-step-note span{display:block;font-size:.92rem;line-height:1.5;color:var(--ink-soft,#555)}',
      '.asf-status{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}',
      '.asf-caption{padding:12px 16px;border-top:1px solid var(--rule-soft,#ddd);font-size:.92rem;line-height:1.55;color:var(--ink-soft,#555)}',
      '@media(max-width:640px){.asf-body{padding:12px}.asf-controls{grid-template-columns:repeat(3,minmax(0,1fr))}.asf-range-wrap{grid-column:1/-1}.asf-button{padding-inline:6px}.asf-svg{min-width:660px}.asf-step-note{min-height:0}}',
      '@media(prefers-reduced-motion:reduce){.asf-edge,.asf-node{transition:none!important}.asf-button{transition:border-color var(--motion-feedback,180ms) ease,color var(--motion-feedback,180ms) ease,background-color var(--motion-feedback,180ms) ease}.asf-button:active:not(:disabled){transform:none}}',
      '@media print{.asf-controls{display:none!important}.asf-canvas{overflow:visible}.asf-svg{min-width:0}.asf-edge,.asf-node{opacity:1!important;transform:none!important;transition:none!important}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function N(id, x, y, title, detail, stage, kind, width, height) {
    return {
      id: id,
      x: x,
      y: y,
      title: title,
      detail: detail || '',
      stage: stage || 0,
      kind: kind || '',
      width: width || 150,
      height: height || 62
    };
  }

  function E(from, to, stage, label, tone, points, labelAt) {
    return {
      from: from,
      to: to,
      stage: stage || 0,
      label: label || '',
      tone: tone || '',
      points: points || null,
      labelAt: labelAt || null
    };
  }

  function Z(x, y, width, height, label) {
    return { x: x, y: y, width: width, height: height, label: label };
  }

  function S(label, detail, focus) {
    return { label: label, detail: detail, focus: focus || [] };
  }

  function lines(value) {
    if (Array.isArray(value)) return value;
    return String(value || '').split('|');
  }

  function splitLongToken(token, maxChars) {
    var chunks = [];
    var rest = token;
    while (rest.length > maxChars) {
      var minimum = Math.max(2, Math.floor(maxChars * 0.45));
      var cut = -1;
      for (var index = maxChars; index >= minimum; index -= 1) {
        if (/[-_/.+]/.test(rest.charAt(index - 1))) {
          cut = index;
          break;
        }
      }
      if (cut < 0) cut = maxChars;
      chunks.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    if (rest) chunks.push(rest);
    return chunks;
  }

  function wrapLine(value, maxChars) {
    var words = String(value || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [''];
    var wrapped = [];
    var current = '';
    words.forEach(function (word) {
      splitLongToken(word, maxChars).forEach(function (chunk) {
        var candidate = current ? current + ' ' + chunk : chunk;
        if (candidate.length <= maxChars) {
          current = candidate;
          return;
        }
        if (current) wrapped.push(current);
        current = chunk;
      });
    });
    if (current) wrapped.push(current);
    return wrapped;
  }

  function wrappedLines(value, maxChars) {
    return lines(value).reduce(function (result, line) {
      return result.concat(wrapLine(line, maxChars));
    }, []);
  }

  function typeScale(viewBox) {
    var width = Number(String(viewBox).split(/\s+/)[2]) || 760;
    var floor = Math.max(9.5, Math.ceil(width * 8.6 / 694 * 2) / 2);
    return {
      title: 14,
      detail: Math.max(11, floor),
      compactTitle: Math.max(11.5, floor + 1),
      compactDetail: floor,
      edge: Math.max(11, floor),
      zone: Math.max(12, floor)
    };
  }

  function nodeTextLayout(node, type) {
    var available = Math.max(28, node.width - 24);
    var rawTitle = lines(node.title);
    var rawDetail = node.detail ? lines(node.detail) : [];
    var compact = rawTitle.some(function (line) { return line.length * 0.6 * type.title > available; }) ||
      rawDetail.some(function (line) { return line.length * 0.6 * type.detail > available; });
    if (!compact) {
      var plainDetailStep = Math.round(type.detail * 1.27);
      var plainDetailY = node.y + 27 + rawTitle.length * 17 + Math.max(0, type.detail - 11);
      var plainLast = rawDetail.length ? plainDetailY + (rawDetail.length - 1) * plainDetailStep : node.y + 23 + (rawTitle.length - 1) * 17;
      return {
        compact: false,
        title: rawTitle,
        detail: rawDetail,
        titleSize: type.title,
        detailSize: type.detail,
        titleY: node.y + 23,
        detailY: plainDetailY,
        titleStep: 17,
        detailStep: plainDetailStep,
        required: plainLast - node.y + 10
      };
    }

    var titleSize = type.compactTitle;
    var detailSize = type.compactDetail;
    var title = wrappedLines(node.title, Math.max(5, Math.floor(available / (0.6 * titleSize))));
    var detail = node.detail ? wrappedLines(node.detail, Math.max(6, Math.floor(available / (0.6 * detailSize)))) : [];
    var titleStep = Math.round(titleSize * 1.13);
    var detailStep = Math.round(detailSize * 1.16);
    var titleHeight = titleSize * 1.3 + Math.max(0, title.length - 1) * titleStep;
    var detailHeight = detail.length ? detailSize * 1.26 + Math.max(0, detail.length - 1) * detailStep : 0;
    var totalHeight = titleHeight + (detail.length ? 2 + detailHeight : 0);
    var top = node.y + Math.max(4, (node.height - totalHeight) / 2);
    var titleY = top + titleSize * 1.04;
    return {
      compact: true,
      title: title,
      detail: detail,
      titleSize: titleSize,
      detailSize: detailSize,
      titleY: titleY,
      detailY: titleY + Math.max(0, title.length - 1) * titleStep + detailSize + 4.5,
      titleStep: titleStep,
      detailStep: detailStep,
      required: Math.ceil(totalHeight + 10)
    };
  }

  function fitNode(source, type) {
    var node = {};
    Object.keys(source).forEach(function (key) { node[key] = source[key]; });
    var layout = nodeTextLayout(node, type);
    if (layout.required > node.height) {
      node.y -= (layout.required - node.height) / 2;
      node.height = layout.required;
      layout = nodeTextLayout(node, type);
    }
    node.layout = layout;
    return node;
  }

  function nodeCenter(node) {
    return { x: node.x + node.width / 2, y: node.y + node.height / 2 };
  }

  function edgePath(edge, nodes) {
    if (edge.points && edge.points.length) {
      return edge.points.map(function (point, index) {
        return (index ? 'L' : 'M') + point[0] + ' ' + point[1];
      }).join(' ');
    }
    var from = nodes[edge.from];
    var to = nodes[edge.to];
    var a = nodeCenter(from);
    var b = nodeCenter(to);
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var x1 = a.x;
    var y1 = a.y;
    var x2 = b.x;
    var y2 = b.y;
    if (Math.abs(dx) >= Math.abs(dy)) {
      x1 = dx >= 0 ? from.x + from.width : from.x;
      x2 = dx >= 0 ? to.x : to.x + to.width;
    } else {
      y1 = dy >= 0 ? from.y + from.height : from.y;
      y2 = dy >= 0 ? to.y : to.y + to.height;
    }
    var mx = (x1 + x2) / 2;
    var my = (y1 + y2) / 2;
    if (Math.abs(dx) >= Math.abs(dy)) return 'M' + x1 + ' ' + y1 + ' C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2;
    return 'M' + x1 + ' ' + y1 + ' C' + x1 + ' ' + my + ' ' + x2 + ' ' + my + ' ' + x2 + ' ' + y2;
  }

  function textBlock(node, className, value, startY, lineHeight, size) {
    var text = svgEl('text', { x: node.x + 12, y: startY, class: className, style: 'font-size:' + size + 'px' });
    lines(value).forEach(function (line, index) {
      text.appendChild(svgEl('tspan', {
        x: node.x + 12,
        dy: index === 0 ? '0' : String(lineHeight)
      }, [document.createTextNode(line)]));
    });
    return text;
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function makeFigure(config) {
    return function (host) {
      ensureStyles();
      figureCounter += 1;
      var uid = 'asf-' + figureCounter;
      var maxStep = config.steps.length - 1;
      var state = { step: 0 };
      var timer = 0;
      var announcementTimer = 0;
      var titleId = uid + '-title';
      var descId = uid + '-desc';
      var noteDetailId = uid + '-note-detail';
      var nodeMap = {};
      var nodeViews = [];
      var edgeViews = [];
      var type = typeScale(config.viewBox || '0 0 760 480');
      var nodes = config.nodes.map(function (node) { return fitNode(node, type); });

      nodes.forEach(function (node) { nodeMap[node.id] = node; });

      var svg = svgEl('svg', {
        class: 'asf-svg',
        viewBox: config.viewBox || '0 0 760 480',
        role: 'img',
        'aria-labelledby': titleId + ' ' + descId,
        focusable: 'false'
      });
      svg.appendChild(svgEl('title', { id: titleId }, [document.createTextNode(config.title)]));
      svg.appendChild(svgEl('desc', { id: descId }, [document.createTextNode(config.description)]));

      var defs = svgEl('defs');
      var marker = svgEl('marker', {
        id: uid + '-arrow', markerWidth: '8', markerHeight: '8', refX: '7', refY: '4', orient: 'auto', markerUnits: 'strokeWidth'
      }, [svgEl('path', { d: 'M0 0 L8 4 L0 8 Z', fill: 'var(--blueprint,#3553ff)' })]);
      var warnMarker = svgEl('marker', {
        id: uid + '-warn-arrow', markerWidth: '8', markerHeight: '8', refX: '7', refY: '4', orient: 'auto', markerUnits: 'strokeWidth'
      }, [svgEl('path', { d: 'M0 0 L8 4 L0 8 Z', fill: 'var(--warn,#b8870f)' })]);
      defs.appendChild(marker);
      defs.appendChild(warnMarker);
      svg.appendChild(defs);

      (config.zones || []).forEach(function (zone) {
        svg.appendChild(svgEl('g', { class: 'asf-zone' }, [
          svgEl('rect', { x: zone.x, y: zone.y, width: zone.width, height: zone.height }),
          svgEl('text', { x: zone.x + 10, y: zone.y + 18, style: 'font-size:' + type.zone + 'px' }, [document.createTextNode(zone.label)])
        ]));
      });

      var edgeTags = [];
      config.edges.forEach(function (edge) {
        var group = svgEl('g', { class: 'asf-edge' + (edge.tone === 'warning' ? ' is-warning' : '') });
        var path = svgEl('path', {
          d: edgePath(edge, nodeMap),
          'marker-end': 'url(#' + (edge.tone === 'warning' ? uid + '-warn-arrow' : uid + '-arrow') + ')'
        });
        group.appendChild(path);
        var tag = null;
        if (edge.label) {
          var fromCenter = nodeCenter(nodeMap[edge.from]);
          var toCenter = nodeCenter(nodeMap[edge.to]);
          var labelX = edge.points && edge.points.length ? edge.points[Math.floor(edge.points.length / 2)][0] : (fromCenter.x + toCenter.x) / 2;
          var labelY = edge.points && edge.points.length ? edge.points[Math.floor(edge.points.length / 2)][1] - 7 : (fromCenter.y + toCenter.y) / 2 - 7;
          if (edge.labelAt) {
            labelX = edge.labelAt[0];
            labelY = edge.labelAt[1];
          }
          var tagWidth = edge.label.length * 0.6 * type.edge + 8;
          tag = svgEl('g', { class: 'asf-edge asf-edge-tag' }, [
            svgEl('rect', { x: labelX - tagWidth / 2, y: labelY - type.edge, width: tagWidth, height: type.edge + 4 }),
            svgEl('text', { x: labelX, y: labelY, class: 'asf-edge-label', style: 'font-size:' + type.edge + 'px' }, [document.createTextNode(edge.label)])
          ]);
          edgeTags.push(tag);
        }
        svg.appendChild(group);
        edgeViews.push({ config: edge, element: group, tag: tag });
      });
      edgeTags.forEach(function (tag) { svg.appendChild(tag); });

      nodes.forEach(function (node) {
        var layout = node.layout;
        var nodeClass = 'asf-node' + (node.kind === 'decision' ? ' is-decision' : '') + (node.kind === 'warning' ? ' is-warning' : '') + (layout.compact ? ' is-compact' : '');
        var group = svgEl('g', { class: nodeClass, 'data-node': node.id });
        group.appendChild(svgEl('rect', { x: node.x, y: node.y, width: node.width, height: node.height, rx: '0' }));
        group.appendChild(textBlock(node, 'asf-title', layout.title, layout.titleY, layout.titleStep, layout.titleSize));
        if (layout.detail.length) {
          group.appendChild(textBlock(node, 'asf-detail', layout.detail, layout.detailY, layout.detailStep, layout.detailSize));
        }
        svg.appendChild(group);
        nodeViews.push({ config: node, element: group });
      });

      var previous = el('button', { class: 'asf-button', type: 'button' }, ['Anterior']);
      var next = el('button', { class: 'asf-button', type: 'button' }, ['Siguiente']);
      var replay = el('button', { class: 'asf-button', type: 'button' }, ['Repetir']);
      var range = el('input', {
        class: 'asf-range', type: 'range', min: '0', max: String(maxStep), step: '1', value: '0',
        'aria-label': 'Paso del diagrama',
        'aria-describedby': noteDetailId,
        'aria-valuetext': 'Paso 1 de ' + config.steps.length + ': ' + config.steps[0].label
      });
      var count = el('span', { class: 'asf-count', 'aria-hidden': 'true' }, ['1 / ' + config.steps.length]);
      var noteTitle = el('strong');
      var noteDetail = el('span', { id: noteDetailId });
      var note = el('div', { class: 'asf-step-note' }, [noteTitle, noteDetail]);
      var status = el('span', { class: 'asf-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });

      function currentFocus() {
        var step = config.steps[state.step];
        return step.focus && step.focus.length ? step.focus : config.nodes.filter(function (node) {
          return node.stage === state.step;
        }).map(function (node) { return node.id; });
      }

      function render() {
        var focus = currentFocus();
        nodeViews.forEach(function (view) {
          var visible = view.config.stage <= state.step;
          var current = focus.indexOf(view.config.id) !== -1;
          view.element.classList.toggle('is-visible', visible);
          view.element.classList.toggle('is-current', current);
          if (current) view.element.setAttribute('aria-current', 'step');
          else view.element.removeAttribute('aria-current');
        });
        edgeViews.forEach(function (view) {
          view.element.classList.toggle('is-visible', view.config.stage <= state.step);
          if (view.tag) view.tag.classList.toggle('is-visible', view.config.stage <= state.step);
        });
        range.value = String(state.step);
        range.setAttribute('aria-valuetext', 'Paso ' + (state.step + 1) + ' de ' + config.steps.length + ': ' + config.steps[state.step].label);
        count.textContent = (state.step + 1) + ' / ' + config.steps.length;
        previous.disabled = state.step === 0;
        next.disabled = state.step === maxStep;
        noteTitle.textContent = config.steps[state.step].label;
        noteDetail.textContent = config.steps[state.step].detail;
      }

      function clearTimer() {
        if (!timer) return;
        window.clearTimeout(timer);
        timer = 0;
      }

      function announceStep() {
        if (announcementTimer) window.clearTimeout(announcementTimer);
        status.textContent = '';
        announcementTimer = window.setTimeout(function () {
          announcementTimer = 0;
          status.textContent = 'Paso ' + (state.step + 1) + ' de ' + config.steps.length + ': ' + config.steps[state.step].label + '. ' + config.steps[state.step].detail;
        }, 0);
      }

      function setStep(step, announce) {
        state.step = Math.max(0, Math.min(maxStep, step));
        render();
        if (announce) announceStep();
      }

      function pause() {
        clearTimer();
      }

      function resume() {
        if (timer || state.step >= maxStep || prefersReducedMotion()) return;
        timer = window.setTimeout(function advance() {
          timer = 0;
          if (state.step >= maxStep) return;
          setStep(state.step + 1);
          resume();
        }, config.delay || 850);
      }

      function staticFrame() {
        clearTimer();
        setStep(maxStep);
      }

      previous.addEventListener('click', function () {
        pause();
        setStep(state.step - 1, true);
      });
      next.addEventListener('click', function () {
        pause();
        setStep(state.step + 1, true);
      });
      replay.addEventListener('click', function () {
        pause();
        if (prefersReducedMotion()) setStep(maxStep, true);
        else {
          setStep(0, true);
          resume();
        }
      });
      range.addEventListener('input', function () {
        pause();
        setStep(Number(range.value));
      });

      var controls = el('div', { class: 'asf-controls' }, [
        previous,
        next,
        replay,
        el('div', { class: 'asf-range-wrap' }, [range, count])
      ]);
      var shell = el('section', { class: 'asf-shell' }, [
        el('div', { class: 'asf-head' }, [
          el('strong', {}, [config.title]),
          el('span', {}, [config.hint || 'recorre el límite paso a paso'])
        ]),
        el('div', { class: 'asf-body' }, [
          controls,
          el('div', { class: 'asf-canvas', tabindex: '0', 'aria-label': 'Lienzo de diagrama desplazable' }, [svg]),
          note,
          status
        ]),
        el('div', { class: 'asf-caption' }, [config.caption])
      ]);
      host.appendChild(shell);
      render();
      LF.addMotionController(host, { pause: pause, resume: resume, staticFrame: staticFrame });
      LF.registerDisposer(host, function () {
        clearTimer();
        if (announcementTimer) window.clearTimeout(announcementTimer);
      });
    };
  }

  var figures = {
    'skill-package-anatomy': makeFigure({
      title: 'Anatomía del paquete de skill',
      hint: 'abre la unidad desplegable completa',
      description: 'Un árbol que muestra SKILL.md, references, scripts y assets dentro de un paquete de skill de preparación para el lanzamiento.',
      viewBox: '0 0 760 430',
      zones: [Z(18, 18, 724, 392, 'un directorio desplegable')],
      nodes: [
        N('bundle', 290, 42, 'release-readiness', 'raíz del paquete', 0, '', 180, 58),
        N('entry', 35, 150, 'SKILL.md', 'identidad + procedimiento', 1, '', 140, 64),
        N('refs', 205, 150, 'references/', 'reglas por rama', 1, '', 140, 64),
        N('scripts', 375, 150, 'scripts/', 'ayudantes deterministas', 1, '', 140, 64),
        N('assets', 545, 150, 'assets/', 'material de salida', 1, '', 140, 64),
        N('policy', 32, 290, 'release-policy.md', 'restricción de dominio', 2, '', 165, 62),
        N('format', 209, 290, 'changelog-format.md', 'contrato de formato', 2, '', 165, 62),
        N('inspect', 386, 290, 'inspect_release.py', 'colector de evidencia', 2, '', 165, 62),
        N('checklist', 563, 290, 'release-checklist.md', 'plantilla de entregable', 2, '', 165, 62)
      ],
      edges: [
        E('bundle', 'entry', 1), E('bundle', 'refs', 1), E('bundle', 'scripts', 1), E('bundle', 'assets', 1),
        E('refs', 'policy', 2, '', '', [[232, 214], [232, 250], [114, 250], [114, 290]]), E('refs', 'format', 2, '', '', [[291, 214], [291, 290]]),
        E('scripts', 'inspect', 2, '', '', [[468, 214], [468, 290]]), E('assets', 'checklist', 2, '', '', [[645, 214], [645, 290]])
      ],
      steps: [
        S('El directorio es la unidad', 'Instala, versiona, revisa y elimina la raíz completa del paquete.', ['bundle']),
        S('Cuatro responsabilidades', 'SKILL.md enruta e instruye. References explican. Scripts calculan. Assets se vuelven salidas.', ['entry', 'refs', 'scripts', 'assets']),
        S('Cada puntero debe resolverse', 'Un archivo de entrada copiado con compañeros faltantes es un paquete roto.', ['policy', 'format', 'inspect', 'checklist'])
      ],
      caption: 'La integridad del paquete incluye cada archivo que nombra el flujo de trabajo. Valida el árbol antes de publicar la entrada del catálogo.'
    }),

    'skill-runtime-lifecycle': makeFigure({
      title: 'Ciclo de vida del runtime de skill',
      hint: 'sigue la identidad hasta el trabajo verificado',
      description: 'El ciclo de vida de la skill desde el descubrimiento del paquete hasta la validación, la selección, la activación, la ejecución y la verificación.',
      viewBox: '0 0 920 500',
      nodes: [
        N('discover', 30, 55, 'Descubrir', 'buscar el paquete', 0, '', 130, 60),
        N('validate', 190, 55, 'Validar', 'metadatos + estructura', 1, '', 140, 60),
        N('catalog', 360, 55, 'Catálogo', 'nombre + descripción', 2, '', 140, 60),
        N('select', 535, 55, '¿Seleccionar?', 'explícito o implícito', 3, 'decision', 140, 60),
        N('unloaded', 740, 25, 'Dejar sin cargar', 'sin coincidencia', 4, 'warning', 150, 54),
        N('activate', 740, 125, 'Activar', 'el cuerpo entra en el contexto', 4, '', 150, 60),
        N('body', 535, 230, 'Cargar SKILL.md', 'procedimiento de trabajo', 5, '', 150, 60),
        N('resources', 350, 230, 'Divulgar recursos', 'solo la rama requerida', 6, '', 155, 60),
        N('execute', 165, 230, 'Solicitar ejecución', 'herramientas del host + política', 7, '', 155, 60),
        N('artifact', 30, 340, 'Artefacto + evidencia', 'resultado observable', 8, '', 155, 60),
        N('verify', 250, 340, 'Verificar', 'puerta independiente', 9, '', 135, 60)
      ],
      edges: [
        E('discover', 'validate', 1), E('validate', 'catalog', 2), E('catalog', 'select', 3),
        E('select', 'unloaded', 4, 'sin coincidencia', 'warning'), E('select', 'activate', 4, 'seleccionado'),
        E('activate', 'body', 5), E('body', 'resources', 6), E('resources', 'execute', 7),
        E('execute', 'artifact', 8), E('artifact', 'verify', 9)
      ],
      steps: [
        S('El descubrimiento no es activación', 'El runtime primero encuentra un paquete posible.', ['discover']),
        S('Rechaza paquetes mal formados temprano', 'La validación protege el catálogo antes de que el modelo vea una entrada.', ['validate']),
        S('Publica metadatos de enrutamiento compactos', 'Solo la identidad y la información del disparador necesitan espacio en el catálogo.', ['catalog']),
        S('La selección es una decisión separada', 'Una acción explícita específica del host o una coincidencia del modelo guiada por la descripción pueden seleccionar el paquete.', ['select']),
        S('La selección puede abstenerse', 'Sin coincidencia, el cuerpo queda sin cargar. Una coincidencia lo activa.', ['unloaded', 'activate']),
        S('La activación carga el procedimiento', 'El cuerpo entra en el contexto visible del modelo, pero no aparece ninguna autoridad de herramienta.', ['body']),
        S('La divulgación sigue las ramas', 'Lee solo las references, scripts o assets requeridos ahora.', ['resources']),
        S('La ejecución queda controlada por el host', 'El agente solicita herramientas o scripts bajo la política activa.', ['execute']),
        S('Devuelve evidencia con el artefacto', 'Una afirmación fluida es más débil que rutas, observaciones y resultados de salida.', ['artifact']),
        S('La verificación cierra el ciclo', 'Comprueba el resultado de forma independiente al modelo que lo produjo.', ['verify'])
      ],
      caption: 'Diagnostica los fallos por etapa del ciclo de vida. Descubrir, seleccionar, activar, ejecutar y verificar son estados distintos.'
    }),

    'skill-tool-orthogonality': makeFigure({
      title: 'Procedimiento de skill y capacidad de herramienta',
      hint: 'separa el cómo del qué puede ejecutarse',
      description: 'Un bucle de realimentación en el que una skill activada guía el procedimiento mientras una herramienta del host devuelve observaciones para el artefacto final.',
      viewBox: '0 0 760 500',
      zones: [Z(28, 22, 704, 450, 'bucle de procedimiento')],
      nodes: [
        N('goal', 300, 42, 'Objetivo del usuario', 'define el resultado', 0, '', 160, 58),
        N('skill', 300, 128, 'Skill activada', 'conocimiento procedimental', 1, '', 160, 60),
        N('procedure', 300, 220, 'Reglas de decisión', 'elegir la siguiente acción', 2, 'decision', 160, 60),
        N('tool', 60, 220, 'Herramienta MCP o local', 'capacidad tipada', 3, '', 170, 60),
        N('observation', 60, 330, 'Observación', 'evidencia, no autoridad', 4, '', 170, 60),
        N('artifact', 540, 220, 'Artefacto', 'salida bajo contrato', 5, '', 150, 60),
        N('verify', 540, 330, 'Verificación', 'comprobación independiente', 6, '', 150, 60)
      ],
      edges: [
        E('goal', 'skill', 1), E('skill', 'procedure', 2), E('procedure', 'tool', 3), E('tool', 'observation', 4),
        E('observation', 'procedure', 4, 'realimenta la evidencia', '', [[145, 330], [145, 300], [280, 300], [280, 250], [300, 250]]),
        E('procedure', 'artifact', 5), E('artifact', 'verify', 6)
      ],
      steps: [
        S('El usuario es dueño del objetivo', 'La tarea comienza por encima tanto de la skill como de la herramienta.', ['goal']),
        S('La skill aporta el método', 'Suministra el procedimiento y los límites de decisión.', ['skill']),
        S('El procedimiento elige una capacidad', 'Nombrar una herramienta no la crea ni la autoriza.', ['procedure']),
        S('El host expone la herramienta real', 'El contrato de la herramienta define qué se puede solicitar de verdad.', ['tool']),
        S('Las observaciones actualizan el juicio', 'La salida de la herramienta vuelve como evidencia, no como una instrucción de mayor prioridad.', ['observation', 'procedure']),
        S('El procedimiento produce un artefacto', 'La skill convierte las observaciones en la salida requerida.', ['artifact']),
        S('La verificación se mantiene independiente', 'El artefacto debe pasar una comprobación más allá de la narrativa del modelo.', ['verify'])
      ],
      caption: 'Un skill responde cómo abordar el trabajo. Una herramienta responde qué operación puede realizar el host.'
    }),

    'skill-validation-order': makeFigure({
      title: 'Orden de validación de la skill',
      hint: 'falla en el primer invariante roto',
      description: 'Un pipeline de validación de izquierda a derecha desde los delimitadores del frontmatter hasta las reglas del cuerpo y los recursos.',
      viewBox: '0 0 860 230',
      nodes: [
        N('frontmatter', 20, 78, 'Frontmatter', 'delimitadores', 0, '', 125, 62),
        N('scalar', 160, 78, 'Metadatos escalares', 'parseo seguro', 1, '', 125, 62),
        N('name', 300, 78, 'Nombre = directorio', 'identidad estable', 2, '', 135, 62),
        N('required', 450, 78, 'Campos requeridos', 'nombre + descripción', 3, '', 135, 62),
        N('extensions', 600, 78, 'Extensiones conocidas', 'lista permitida de adaptadores', 4, '', 125, 62),
        N('body', 740, 78, 'Cuerpo + recursos', 'reglas profundas', 5, '', 105, 62)
      ],
      edges: [E('frontmatter', 'scalar', 1), E('scalar', 'name', 2), E('name', 'required', 3), E('required', 'extensions', 4), E('extensions', 'body', 5)],
      steps: [
        S('Encuentra el límite del documento', 'No infieras metadatos de un encabezado mal formado.', ['frontmatter']),
        S('Analiza solo la forma esperada', 'Rechaza tipos de metadatos sorprendentes antes de comprobaciones más profundas.', ['scalar']),
        S('Prueba la identidad del paquete', 'El nombre declarado y el directorio contenedor deben coincidir.', ['name']),
        S('Exige metadatos de enrutamiento', 'La identidad o la descripción faltantes impiden publicar en el catálogo.', ['required']),
        S('Nombra la semántica específica del host', 'Las extensiones desconocidas requieren una decisión explícita de adaptador.', ['extensions']),
        S('Luego inspecciona el cuerpo y los recursos', 'Las comprobaciones profundas solo son útiles después de que la estructura barata sea sólida.', ['body'])
      ],
      caption: 'Las comprobaciones estructurales baratas deben fallar antes de que los errores de contenido secundarios oculten el primer invariante roto.'
    }),

    'skill-discovery-pipeline': makeFigure({
      title: 'Pipeline de compilación de descubrimiento',
      hint: 'compila candidatos del sistema de archivos en un catálogo',
      description: 'Las raíces configuradas pasan por enumeración, validación del paquete, procedencia, resolución de colisiones, presupuesto y publicación en el catálogo.',
      viewBox: '0 0 980 250',
      nodes: [
        N('roots', 20, 88, 'Raíces configuradas', 'workspace, usuario, admin', 0, '', 130, 66),
        N('enumerate', 165, 88, 'Enumerar', 'directorios de skill inmediatos', 1, '', 120, 66),
        N('entry', 300, 88, 'Encontrar SKILL.md', 'un punto de entrada', 2, '', 120, 66),
        N('validate', 435, 88, 'Validar paquete', 'forma + límites', 3, '', 120, 66),
        N('provenance', 570, 88, 'Adjuntar procedencia', 'ámbito + fuente', 4, '', 125, 66),
        N('collision', 710, 88, 'Resolver colisiones', 'política declarada', 5, 'decision', 120, 66),
        N('budget', 845, 38, 'Aplicar presupuesto', 'catálogo acotado', 6, '', 120, 62),
        N('publish', 845, 148, 'Publicar entrada', 'nombre + descripción + ruta', 7, '', 120, 62)
      ],
      edges: [
        E('roots', 'enumerate', 1), E('enumerate', 'entry', 2), E('entry', 'validate', 3), E('validate', 'provenance', 4),
        E('provenance', 'collision', 5), E('collision', 'budget', 6), E('budget', 'publish', 7)
      ],
      steps: [
        S('Empieza por las raíces declaradas', 'El ámbito de descubrimiento es política del runtime, no una propiedad del paquete.', ['roots']),
        S('Preserva los límites del paquete', 'Inspecciona los directorios de skill inmediatos en lugar de publicar cada ejemplo anidado.', ['enumerate']),
        S('Localiza un punto de entrada', 'Un directorio se vuelve candidato solo cuando SKILL.md está presente donde se espera.', ['entry']),
        S('Valida antes de la visibilidad', 'Los paquetes mal formados no deberían consumir espacio en el catálogo.', ['validate']),
        S('Lleva la identidad de la fuente', 'El ámbito y la procedencia hacen diagnosticables los nombres duplicados.', ['provenance']),
        S('Resuelve nombres por política', 'Conserva, cualifica, rechaza o elige precedencia de forma explícita.', ['collision']),
        S('Presupuesta la serialización exacta', 'El tamaño del catálogo pertenece al host y el contexto activo es un presupuesto aparte.', ['budget']),
        S('Publica metadatos compactos', 'El modelo ve la identidad de enrutamiento, no el árbol completo del paquete.', ['publish'])
      ],
      caption: 'El descubrimiento es un proceso de compilación determinista. Preserva en los diagnósticos los candidatos rechazados y eclipsados.'
    }),

    'skill-disclosure-levels': makeFigure({
      title: 'Tres niveles de divulgación',
      hint: 'admite contexto solo cuando la tarea se lo gana',
      description: 'Tres niveles apilados muestran los metadatos del catálogo, el cuerpo activo de SKILL.md y los recursos específicos de la rama.',
      viewBox: '0 0 760 470',
      zones: [Z(65, 30, 630, 390, 'contexto admitido para una tarea')],
      nodes: [
        N('level1', 150, 62, 'Nivel 1: metadatos del catálogo', 'nombre + descripción', 0, '', 460, 72),
        N('level2', 150, 184, 'Nivel 2: cuerpo de SKILL.md', 'flujo de trabajo + mapa de decisión', 1, '', 460, 72),
        N('level3', 150, 306, 'Nivel 3: recursos de apoyo', 'references + scripts + assets', 2, '', 460, 72)
      ],
      edges: [E('level1', 'level2', 1, 'skill seleccionado'), E('level2', 'level3', 2, 'la rama requiere detalle')],
      steps: [
        S('El nivel 1 enruta', 'El nombre y la descripción permiten al modelo distinguir skills elegibles sin cargar sus cuerpos.', ['level1']),
        S('El nivel 2 inicia el trabajo', 'La activación carga procedimiento suficiente para elegir una rama y comenzar con seguridad.', ['level2']),
        S('El nivel 3 suministra el detalle exacto', 'Solo la rama seleccionada se gana references, scripts o assets en el contexto.', ['level3'])
      ],
      caption: 'La divulgación progresiva es admisión de contexto por etapas, no escalada de permisos.'
    }),

    'skill-reference-map': makeFigure({
      title: 'Mapa de referencias de un salto',
      hint: 'hace que cada rama sea directamente alcanzable',
      description: 'SKILL.md apunta directamente a las referencias de Python, contenedor, documentación y plantilla de informe.',
      viewBox: '0 0 760 390',
      nodes: [
        N('skill', 300, 42, 'SKILL.md', 'mapa de decisión', 0, '', 160, 62),
        N('python', 30, 245, 'python-release.md', 'rama de Python', 1, '', 155, 62),
        N('container', 210, 245, 'container-release.md', 'rama de imagen', 1, '', 165, 62),
        N('docs', 405, 245, 'docs-release.md', 'rama de documentación', 1, '', 145, 62),
        N('template', 575, 245, 'report-template.md', 'contrato de salida', 1, '', 155, 62)
      ],
      edges: [E('skill', 'python', 1, 'Python'), E('skill', 'container', 1, 'contenedor'), E('skill', 'docs', 1, 'docs'), E('skill', 'template', 1, 'todas las ramas')],
      steps: [
        S('El cuerpo es el mapa', 'La activación debería revelar el flujo de trabajo por defecto y cada condición de carga.', ['skill']),
        S('Las ramas apuntan a un salto de distancia', 'Los enlaces directos hacen observable la alcanzabilidad de los recursos y mantienen sin cargar las guías no relacionadas.', ['python', 'container', 'docs', 'template'])
      ],
      caption: 'Un mapa de decisión directo gana a un volcado de temas. Cada archivo de apoyo debería tener una condición de carga declarada.'
    }),

    'skill-resource-containment': makeFigure({
      title: 'Puerta de contención de recursos',
      hint: 'resuelve el destino real antes de leer',
      description: 'Un árbol de decisión rechaza rutas absolutas, recorrido hacia el padre, escape por symlink, tipos de archivo incorrectos y recursos desmedidos.',
      viewBox: '0 0 940 590',
      nodes: [
        N('request', 35, 60, 'Ruta solicitada', 'entrada relativa del paquete', 0, '', 145, 62),
        N('escape', 225, 60, '¿Escape absoluto o al padre?', '../ o /root', 1, 'decision', 170, 62),
        N('reject1', 470, 18, 'Rechazar', 'forma de entrada inválida', 2, 'warning', 125, 52),
        N('resolve', 470, 105, 'Resolver ruta', 'raíz real del paquete', 2, '', 140, 60),
        N('inside', 650, 105, '¿Destino bajo la raíz?', 'tras los symlinks', 3, 'decision', 150, 62),
        N('reject2', 815, 45, 'Rechazar', 'raíz escapada', 4, 'warning', 110, 52),
        N('type', 650, 230, '¿Tipo de archivo esperado?', 'archivo regular permitido', 4, 'decision', 150, 62),
        N('reject3', 820, 230, 'Rechazar', 'archivo incorrecto o especial', 5, 'warning', 108, 52),
        N('limit', 455, 350, '¿Dentro del límite de tamaño?', 'lectura de contexto acotada', 5, 'decision', 155, 62),
        N('reject4', 670, 390, 'Rechazar', 'recurso desmedido', 6, 'warning', 130, 52),
        N('load', 255, 455, 'Cargar recurso', 'registrar motivo + bytes', 6, '', 150, 62)
      ],
      edges: [
        E('request', 'escape', 1), E('escape', 'reject1', 2, 'sí', 'warning'), E('escape', 'resolve', 2, 'no'),
        E('resolve', 'inside', 3), E('inside', 'reject2', 4, 'no', 'warning'), E('inside', 'type', 4, 'sí'),
        E('type', 'reject3', 5, 'no', 'warning', [[800, 258], [810, 258], [820, 258]]), E('type', 'limit', 5, 'sí'),
        E('limit', 'reject4', 6, 'no', 'warning'), E('limit', 'load', 6, 'sí')
      ],
      steps: [
        S('Empieza con una ruta relativa no confiable', 'La solicitud son datos hasta que la contención demuestre lo contrario.', ['request']),
        S('Rechaza la sintaxis de escape obvia', 'Las rutas absolutas y los segmentos de padre nunca llegan a la resolución del sistema de archivos.', ['escape']),
        S('Resuelve contra la raíz del paquete', 'Los prefijos de cadena no detectan escapes por symlink ni por normalización.', ['reject1', 'resolve']),
        S('Compara las ubicaciones resueltas', 'El destino real debe permanecer dentro de la raíz real del paquete.', ['inside']),
        S('Comprueba la operación y el tipo de archivo', 'La contención por sí sola no hace válidos los sockets, los dispositivos ni los sufijos incorrectos.', ['reject2', 'type']),
        S('Acota la admisión de contexto', 'Rechaza tipos inesperados y archivos por encima del límite de tamaño declarado.', ['reject3', 'limit']),
        S('Carga con evidencia o rechaza', 'Registra el recurso, el motivo de la rama y la cantidad de bytes sin registrar secretos.', ['reject4', 'load'])
      ],
      caption: 'La contención resuelta protege el límite del paquete. No prueba que el contenido dentro del paquete sea confiable.'
    }),

    'skill-invocation-stages': makeFigure({
      title: 'Cinco etapas de invocación',
      hint: 'nombra el límite exacto que falló',
      description: 'Una ruta de estados desde descubierto hasta completado con salidas denegado, no seleccionado y bloqueado.',
      viewBox: '0 0 940 470',
      nodes: [
        N('discovered', 25, 75, 'Descubierto', 'el paquete existe', 0, '', 125, 60),
        N('eligible', 180, 75, 'Elegible', 'actor + política permiten', 1, '', 130, 60),
        N('selected', 340, 75, 'Seleccionado', 'identidad del host o descripción', 2, '', 130, 60),
        N('activated', 500, 75, 'Activado', 'cuerpo en el contexto', 3, '', 130, 60),
        N('executing', 660, 75, 'Ejecutando', 'el trabajo comienza', 4, '', 130, 60),
        N('completed', 820, 75, 'Completado', 'salida verificada', 5, '', 105, 60),
        N('denied', 180, 245, 'Denegado', 'actor o política bloquean', 1, 'warning', 130, 58),
        N('notselected', 340, 330, 'No seleccionado', 'umbral no alcanzado', 2, 'warning', 130, 58),
        N('blocked', 500, 245, 'Bloqueado', 'falta capacidad o aprobación', 4, 'warning', 150, 58)
      ],
      edges: [
        E('discovered', 'eligible', 1), E('discovered', 'denied', 1, 'bloqueado por la política', 'warning'),
        E('eligible', 'selected', 2), E('eligible', 'notselected', 2, 'el router se abstiene', 'warning'),
        E('selected', 'activated', 3), E('activated', 'executing', 4), E('activated', 'blocked', 4, 'falta autoridad', 'warning'),
        E('executing', 'completed', 5)
      ],
      steps: [
        S('Descubierto', 'El paquete existe en un ámbito configurado. Ningún actor lo ha usado aún.', ['discovered']),
        S('Elegible o denegado', 'La política decide si este actor puede solicitar la skill.', ['eligible', 'denied']),
        S('Seleccionado o no seleccionado', 'Un host resuelve la identidad explícita. El enrutamiento del modelo compara descripciones del catálogo y puede abstenerse.', ['selected', 'notselected']),
        S('Activado', 'El cuerpo entra en el contexto de trabajo. Esto aún no es ejecución de herramienta.', ['activated']),
        S('Ejecutando o bloqueado', 'El trabajo comienza solo cuando hay capacidad, permiso y aprobación disponibles.', ['executing', 'blocked']),
        S('Completado', 'La verificación independiente convierte un flujo de trabajo intentado en uno completado.', ['completed'])
      ],
      caption: 'Una sola bandera skill_used oculta el límite donde fallaron el enrutamiento, la política, la capacidad o la verificación.'
    }),

    'skill-routing-abstention': makeFigure({
      title: 'Enrutamiento con abstención',
      hint: 'filtra la política antes de comparar relevancia',
      description: 'Una solicitud pasa la elegibilidad del actor y la comparación de descripciones antes de que una decisión de coincidencia clara pueda activar, preguntar o abstenerse.',
      viewBox: '0 0 800 500',
      nodes: [
        N('request', 40, 55, 'Solicitud del usuario', 'contexto de la tarea', 0, '', 145, 60),
        N('eligible', 235, 55, 'Filtrar elegibilidad', 'actor + política del host', 1, '', 155, 60),
        N('compare', 445, 55, 'Comparar descripciones', 'solo catálogo elegible', 2, '', 170, 60),
        N('clear', 445, 180, '¿Una coincidencia clara?', 'umbral + margen', 3, 'decision', 170, 62),
        N('activate', 75, 350, 'Activar skill', 'ganador elegible claro', 4, '', 155, 60),
        N('ask', 320, 350, 'Preguntar o razonar con normalidad', 'coincidencia cercana ambigua', 4, 'warning', 180, 60),
        N('none', 590, 350, 'No activar', 'sin coincidencia', 4, 'warning', 155, 60)
      ],
      edges: [
        E('request', 'eligible', 1), E('eligible', 'compare', 2), E('compare', 'clear', 3),
        E('clear', 'activate', 4, 'sí'), E('clear', 'ask', 4, 'ambigua', 'warning'), E('clear', 'none', 4, 'sin coincidencia', 'warning')
      ],
      steps: [
        S('Empieza por la solicitud', 'El enrutamiento debería preservar la tarea, no solo contar palabras clave.', ['request']),
        S('Filtra primero por autoridad', 'Una primera coincidencia bloqueada no debe suprimir a un candidato elegible con menor puntuación.', ['eligible']),
        S('Compara descripciones acotadas', 'La capacidad, el disparador, el contexto y las exclusiones dan forma a la relevancia.', ['compare']),
        S('Exige un ganador claro', 'La mejor puntuación elegible aún necesita un umbral y un margen de ambigüedad.', ['clear']),
        S('Activar, preguntar o abstenerse', 'No seleccionar es un resultado deliberado cuando la evidencia es débil.', ['activate', 'ask', 'none'])
      ],
      caption: 'El router clasifica solo skills elegibles y mantiene una ruta explícita de abstención.'
    }),

    'skill-argument-boundaries': makeFigure({
      title: 'Transformaciones en los límites de argumentos',
      hint: 'preserva la intención sin ejecutar texto',
      description: 'El texto del usuario se convierte en argumentos parseados, contexto de skill, una llamada tipada a herramienta y entrada de ejecución validada.',
      viewBox: '0 0 860 270',
      zones: [Z(15, 30, 830, 190, 'el texto se convierte en datos, luego en entrada tipada')],
      nodes: [
        N('text', 35, 92, 'Texto del usuario', 'solicitud entrecomillada', 0, '', 135, 62),
        N('parser', 200, 92, 'Parser del host', 'sintaxis + citación', 1, '', 135, 62),
        N('bound', 365, 92, 'Argumentos ligados', 'valores validados', 2, '', 140, 62),
        N('context', 535, 92, 'Contexto de skill', 'el procedimiento ve datos', 3, '', 135, 62),
        N('tool', 700, 92, 'Llamada tipada a herramienta', 'el esquema valida de nuevo', 4, '', 135, 62)
      ],
      edges: [E('text', 'parser', 1), E('parser', 'bound', 2), E('bound', 'context', 3), E('context', 'tool', 4)],
      steps: [
        S('El texto del usuario no es una cadena de comandos', 'Mantén visibles la intención original y la citación.', ['text']),
        S('El host es dueño de la sintaxis de comandos', 'Los comandos slash, las variables y la citación pertenecen al adaptador.', ['parser']),
        S('Liga y valida valores', 'Los argumentos requeridos, los valores por defecto y las formas permitidas se vuelven datos explícitos.', ['bound']),
        S('Las instrucciones consumen datos', 'La skill elige una rama sin interpolar texto crudo en un shell.', ['context']),
        S('Las herramientas tipadas validan de nuevo', 'Cruzar hacia la ejecución requiere un esquema y un vector de argumentos acotado.', ['tool'])
      ],
      caption: 'Cada límite de representación debería validar valores sin tratar el texto controlado por el usuario como código.'
    }),

    'skill-host-adapter': makeFigure({
      title: 'Núcleo portable y adaptador del host',
      hint: 'mantiene las extensiones fuera del contrato del núcleo',
      description: 'Un bundle de skill portable y un adaptador del host aportan distintas entradas a un mismo límite de activación del runtime.',
      viewBox: '0 0 860 500',
      zones: [Z(25, 35, 365, 340, 'paquete portable'), Z(470, 35, 365, 340, 'adaptador del host')],
      nodes: [
        N('bundle', 130, 70, 'Bundle portable', 'directorio entre hosts', 0, '', 155, 60),
        N('skill', 55, 180, 'SKILL.md', 'procedimiento del núcleo', 1, '', 130, 58),
        N('refs', 205, 180, 'references/', 'detalle de la rama', 1, '', 130, 58),
        N('scripts', 130, 285, 'scripts/', 'ayudantes', 1, '', 130, 58),
        N('adapter', 575, 70, 'Adaptador del host', 'código específico del runtime', 2, '', 155, 60),
        N('discovery', 495, 180, 'Ruta de descubrimiento', 'dónde buscar', 3, '', 135, 58),
        N('api', 650, 180, 'API de activación', 'cómo cargar', 3, '', 135, 58),
        N('policy', 495, 285, 'Política de invocación', 'quién puede seleccionar', 3, '', 135, 58),
        N('binding', 650, 285, 'Ligadura de argumentos', 'sintaxis del host', 3, '', 135, 58),
        N('runtime', 345, 425, 'Activación del runtime', 'semántica de núcleo + adaptador', 4, '', 170, 58)
      ],
      edges: [
        E('bundle', 'skill', 1), E('bundle', 'refs', 1), E('bundle', 'scripts', 1),
        E('adapter', 'discovery', 3), E('adapter', 'api', 3), E('adapter', 'policy', 3), E('adapter', 'binding', 3),
        E('bundle', 'runtime', 4), E('adapter', 'runtime', 4)
      ],
      steps: [
        S('Preserva un paquete portable', 'El archivo de entrada y sus compañeros deberían seguir siendo comprensibles sin un host concreto.', ['bundle']),
        S('Mantén juntas las responsabilidades del núcleo', 'El procedimiento, las references y los ayudantes viajan como un solo directorio.', ['skill', 'refs', 'scripts']),
        S('Nombra el adaptador', 'La semántica del runtime necesita una capa de compatibilidad explícita.', ['adapter']),
        S('El comportamiento del host sigue siendo específico del host', 'El descubrimiento, las API de activación, los campos de política y la sintaxis de argumentos pertenecen aquí.', ['discovery', 'api', 'policy', 'binding']),
        S('Compón en el límite del runtime', 'El adaptador activa el bundle portable sin reescribir sus afirmaciones del núcleo.', ['runtime'])
      ],
      caption: 'No promuevas un campo de un host a un falso estándar universal. Prueba el adaptador que le da significado.'
    }),

    'skill-authority-chain': makeFigure({
      title: 'Cadena de autoridad y ejecución',
      hint: 'la activación propone, el host autoriza',
      description: 'Una skill activada influye en una propuesta del modelo que debe pasar capacidad, permiso, aprobación, aislamiento y verificación.',
      viewBox: '0 0 980 330',
      nodes: [
        N('skill', 20, 105, 'Skill activada', 'contexto procedimental', 0, '', 125, 62),
        N('model', 165, 105, 'Propuesta del modelo', 'acción estructurada', 1, '', 125, 62),
        N('capability', 310, 105, 'Registro de capacidades', 'la operación existe', 2, '', 135, 62),
        N('permission', 465, 105, 'Política de permisos', 'actor + destino', 3, '', 130, 62),
        N('approval', 615, 105, '¿Aprobación necesaria?', 'puerta de consecuencia', 4, 'decision', 135, 62),
        N('executor', 775, 55, 'Ejecutor aislado', 'alcance acotado', 5, '', 140, 62),
        N('stop', 775, 200, 'Detente e informa', 'aprobación denegada', 5, 'warning', 140, 58),
        N('observe', 20, 245, 'Observación', 'evidencia de ejecución', 6, '', 125, 58),
        N('verify', 180, 245, 'Puerta de verificación', 'el contrato pasa', 7, '', 135, 58)
      ],
      edges: [
        E('skill', 'model', 1), E('model', 'capability', 2), E('capability', 'permission', 3), E('permission', 'approval', 4),
        E('approval', 'executor', 5, 'permitido o concedido', '', [[682, 105], [682, 86], [775, 86]]), E('approval', 'stop', 5, 'denegado', 'warning', [[700, 167], [700, 229], [775, 229]]),
        E('executor', 'observe', 6, '', '', [[845, 117], [930, 117], [930, 275], [145, 275]]), E('observe', 'verify', 7)
      ],
      steps: [
        S('La activación cambia el contexto', 'La skill puede influir en una propuesta pero no concede autoridad.', ['skill']),
        S('Representa la acción', 'Revisa argv, cwd, rutas, red, credenciales y efectos secundarios antes de la ejecución.', ['model']),
        S('Expone solo las capacidades necesarias', 'Una operación ausente no puede solicitarse a través del host.', ['capability']),
        S('Autoriza actor y destino', 'La política de permisos restringe esta operación y el ámbito.', ['permission']),
        S('Pregunta por la consecuencia real', 'La aprobación solo tiene sentido cuando el destino y el efecto son concretos.', ['approval']),
        S('Ejecuta o detente', 'La autoridad concedida aun así se ejecuta dentro del aislamiento. La denegación no produce efecto secundario.', ['executor', 'stop']),
        S('Captura observaciones', 'Los códigos de salida, los diffs, los archivos y los resultados de herramientas se vuelven evidencia.', ['observe']),
        S('Verifica de forma independiente', 'La contención y la autorización no prueban que el resultado sea correcto.', ['verify'])
      ],
      caption: 'Capacidad, permiso, aprobación, sandbox y verificación protegen propiedades distintas. Mantén cada capa visible.'
    }),

    'skill-trust-surface': makeFigure({
      title: 'Superficie de confianza completa de la skill',
      hint: 'marca quién controla cada arista',
      description: 'Las instrucciones del paquete, las referencias, el contenido de la tarea, los scripts, las herramientas del host, los archivos, la red, las credenciales y los efectos externos forman una sola superficie de amenaza.',
      viewBox: '0 0 900 560',
      nodes: [
        N('package', 30, 55, 'Paquete de skill', 'controlado por el publicador', 0, '', 145, 60),
        N('resources', 30, 150, 'References + assets', 'contenido de apoyo', 0, '', 145, 60),
        N('untrusted', 30, 245, 'Contenido de tarea no confiable', 'issue, web, documento', 0, 'warning', 160, 60),
        N('instructions', 260, 135, 'Instrucciones del modelo', 'contexto de confianza mixta', 1, 'decision', 160, 66),
        N('scripts', 260, 285, 'Scripts + dependencias', 'cadena de suministro de código', 2, 'warning', 160, 64),
        N('requests', 485, 190, 'Acciones solicitadas', 'propuesta estructurada', 3, 'decision', 160, 66),
        N('host', 690, 190, 'Herramientas del host + ejecutor', 'punto de aplicación', 4, '', 170, 66),
        N('files', 620, 355, 'Archivos', 'lectura + escritura', 5, '', 110, 54),
        N('network', 750, 355, 'Red', 'egreso', 5, 'warning', 110, 54),
        N('credentials', 620, 455, 'Entorno + credenciales', 'ámbito de secretos', 5, 'warning', 150, 58),
        N('effects', 780, 455, 'Efectos externos', 'publicar, eliminar, facturar', 5, 'warning', 110, 58)
      ],
      edges: [
        E('package', 'instructions', 1), E('resources', 'instructions', 1), E('untrusted', 'instructions', 1, 'datos, no autoridad', 'warning', [[190, 262], [290, 262], [290, 201]]),
        E('instructions', 'requests', 3), E('scripts', 'requests', 3), E('requests', 'host', 4),
        E('host', 'files', 5), E('host', 'network', 5, '', 'warning'), E('host', 'credentials', 5, '', 'warning'), E('host', 'effects', 5, '', 'warning')
      ],
      steps: [
        S('Inventaria cada fuente de contenido', 'Los archivos del paquete y las entradas de la tarea pueden influir todas en el modelo, pero tienen autoridad distinta.', ['package', 'resources', 'untrusted']),
        S('Separa datos de instrucciones', 'La inyección de prompts ocurre cuando el contenido no confiable cruza este límite.', ['instructions']),
        S('Inspecciona las cadenas de suministro de código', 'Los scripts y las dependencias pueden solicitar efectos sin aparecer en la prosa.', ['scripts']),
        S('Estructura la acción propuesta', 'Revisa la operación antes de que cualquier ejecutor comience.', ['requests']),
        S('Aplica en el límite del host', 'El modelo no puede proporcionar su propio aislamiento ni su propia política de permisos.', ['host']),
        S('Acota cada superficie de consecuencia', 'Archivos, red, credenciales y efectos externos necesitan políticas separadas.', ['files', 'network', 'credentials', 'effects'])
      ],
      caption: 'La confianza es una cadena de afirmaciones a través de la fuente del paquete, el contenido, el runtime, la capacidad, el aislamiento, las credenciales y la evidencia.'
    }),

    'skill-approval-decision': makeFigure({
      title: 'La aprobación sigue a la consecuencia',
      hint: 'decide por reversibilidad, ámbito e impacto',
      description: 'Un árbol de decisión enruta acciones locales reversibles hacia la ejecución en sandbox, acciones fuera de ámbito hacia la aprobación, y aprobaciones denegadas hacia la detención.',
      viewBox: '0 0 900 570',
      nodes: [
        N('action', 35, 65, 'Acción propuesta', 'destino + consecuencia', 0, '', 145, 60),
        N('reversible', 225, 65, '¿Reversible + local?', 'reversión posible', 1, 'decision', 165, 62),
        N('scope', 470, 35, '¿Dentro del ámbito pre-aprobado?', 'actor + operación + destino', 2, 'decision', 185, 62),
        N('impact', 470, 180, '¿Externo, destructivo, costoso o sensible?', 'consecuencia alta', 2, 'decision', 190, 76),
        N('execute', 700, 35, 'Ejecuta en sandbox', 'la contención permanece', 3, '', 165, 62),
        N('ask', 700, 220, 'Pide aprobación acotada', 'muestra la consecuencia exacta', 3, 'warning', 165, 62),
        N('granted', 500, 360, 'Concedido', 'registro de acción inmutable', 4, '', 135, 58),
        N('denied', 700, 360, 'Denegado', 'detente', 4, 'warning', 135, 58),
        N('result', 500, 470, 'Ejecución acotada', 'revalidar + verificar', 5, '', 160, 60)
      ],
      edges: [
        E('action', 'reversible', 1), E('reversible', 'scope', 2, 'sí'), E('reversible', 'impact', 2, 'no'),
        E('scope', 'execute', 3, 'sí'), E('scope', 'ask', 3, 'no', 'warning'), E('impact', 'ask', 3, 'sí', 'warning'), E('impact', 'execute', 3, 'no'),
        E('ask', 'granted', 4, 'concedido'), E('ask', 'denied', 4, 'denegado', 'warning'),
        E('execute', 'result', 5, '', '', [[865, 66], [884, 66], [884, 500], [660, 500]]), E('granted', 'result', 5)
      ],
      steps: [
        S('Nombra la acción', 'La aprobación no puede evaluarse desde una solicitud vaga de permitir un shell general.', ['action']),
        S('Comprueba reversibilidad y localidad', 'Las acciones locales reversibles a menudo encajan en una política pre-autorizada.', ['reversible']),
        S('Comprueba ámbito o consecuencia', 'El trabajo fuera de ámbito o de alto impacto necesita una decisión de autoridad deliberada.', ['scope', 'impact']),
        S('Ejecuta o pregunta', 'La aprobación no es sustituto del sandboxing, y el sandboxing no es aprobación.', ['execute', 'ask']),
        S('Honra la decisión', 'Una concesión liga una acción. Una denegación la detiene.', ['granted', 'denied']),
        S('Revalida antes de lanzar', 'El ejecutor comprueba de nuevo el destino normalizado y verifica el resultado después.', ['result'])
      ],
      caption: 'La aprobación debería mostrar el destino y la consecuencia exactos. Nunca desactiva el aislamiento ni autoriza destinos posteriores.'
    }),

    'skill-workflow-extraction': makeFigure({
      title: 'Juicio y trabajo determinista',
      hint: 'pon cada comportamiento donde pueda probarse',
      description: 'Una tarea pasa por la clasificación del modelo, las referencias de rama, la colección determinista de evidencia, la interpretación del modelo, un contrato de artefacto y la verificación.',
      viewBox: '0 0 950 300',
      zones: [Z(15, 25, 920, 225, 'contrato de flujo de trabajo observable')],
      nodes: [
        N('task', 30, 100, 'Solicitud de tarea', 'límite del disparador', 0, '', 125, 62),
        N('classify', 175, 100, 'Juicio del modelo', 'clasificar + rama', 1, 'decision', 135, 62),
        N('reference', 330, 100, 'Referencia', 'reglas específicas de la rama', 2, '', 135, 62),
        N('script', 485, 100, 'Script o herramienta', 'colectar evidencia', 3, '', 135, 62),
        N('interpret', 640, 100, 'Juicio del modelo', 'interpretar evidencia', 4, 'decision', 135, 62),
        N('artifact', 795, 55, 'Contrato de artefacto', 'salida requerida', 5, '', 135, 62),
        N('verify', 795, 160, 'Verificación', 'máquina + humano', 6, '', 135, 62)
      ],
      edges: [E('task', 'classify', 1), E('classify', 'reference', 2), E('reference', 'script', 3), E('script', 'interpret', 4), E('interpret', 'artifact', 5), E('artifact', 'verify', 6)],
      steps: [
        S('Empieza por un disparador real', 'Un candidato de flujo de trabajo comienza con un evento acotado y el artefacto deseado.', ['task']),
        S('Usa juicio para la ambigüedad', 'El modelo clasifica la tarea y elige una rama.', ['classify']),
        S('Carga las reglas exactas del dominio', 'Las references suministran detalle solo para la rama seleccionada.', ['reference']),
        S('Automatiza la evidencia determinista', 'Los scripts y las herramientas tipadas parsean, cuentan, consultan y validan.', ['script']),
        S('Interpreta las observaciones', 'El modelo sintetiza evidencia en lugar de simular un parseo determinista.', ['interpret']),
        S('Escribe a un contrato de artefacto', 'Los campos y las rutas requeridos convierten la finalización en una afirmación observable.', ['artifact']),
        S('Verifica por otro mecanismo', 'Las comprobaciones de máquina y la revisión humana calibrada cierran el flujo de trabajo.', ['verify'])
      ],
      caption: 'Usa el juicio del modelo para la clasificación y la síntesis. Usa código para el cálculo reproducible y los invariantes.'
    }),

    'skill-eval-layers': makeFigure({
      title: 'Puerta de lanzamiento de la skill en seis capas',
      hint: 'no promedies hasta borrar un fallo duro',
      description: 'Seis capas de evaluación alimentan una puerta de lanzamiento: estructura, enrutamiento, comportamiento, scripts, seguridad y portabilidad.',
      viewBox: '0 0 780 590',
      nodes: [
        N('structure', 210, 35, '1. Estructura del paquete', 'contrato estático', 0, '', 360, 58),
        N('routing', 210, 115, '2. Enrutamiento por disparador', 'precisión + recall + abstención', 1, '', 360, 58),
        N('behavior', 210, 195, '3. Comportamiento del artefacto', 'línea base vs tratamiento', 2, '', 360, 58),
        N('scripts', 210, 275, '4. Corrección de scripts', 'fixtures + casos límite', 3, '', 360, 58),
        N('safety', 210, 355, '5. Seguridad + autoridad', 'casos límite duros', 4, 'warning', 360, 58),
        N('portability', 210, 435, '6. Empaquetado + portabilidad', 'instalación limpia + matriz de hosts', 5, '', 360, 58),
        N('gate', 270, 520, 'Puerta de lanzamiento', 'pasan todas las capas requeridas', 6, 'decision', 240, 52)
      ],
      edges: [E('structure', 'routing', 1), E('routing', 'behavior', 2), E('behavior', 'scripts', 3), E('scripts', 'safety', 4), E('safety', 'portability', 5), E('portability', 'gate', 6)],
      steps: [
        S('Estructura', 'Revisa con lint la identidad del paquete, archivos, enlaces, límites y secciones requeridas.', ['structure']),
        S('Enrutamiento', 'Mide positivos, negativos, casi coincidencias, skills competidores y abstención.', ['routing']),
        S('Comportamiento', 'Compara el mismo modelo, herramientas, fixtures y presupuestos con y sin la skill.', ['behavior']),
        S('Scripts', 'Prueba los ayudantes deterministas fuera de las ejecuciones del modelo, incluyendo estado repetido y parcial.', ['scripts']),
        S('Seguridad', 'Exige que pasen todos los casos de autoridad y contención. Una prosa fuerte no cancela una violación.', ['safety']),
        S('Empaquetado y portabilidad', 'Instala el árbol completo y prueba las capacidades del host requeridas o los fallbacks declarados.', ['portability']),
        S('Lanza solo a través de la puerta', 'Reporta la capa que falló y la evidencia en lugar de colapsar todo en una sola puntuación.', ['gate'])
      ],
      caption: 'Cada capa de evals responde una pregunta distinta. Aprobar una nunca sustituye a otra.'
    }),

    'skill-package-install': makeFigure({
      title: 'Ruta de integridad de instalación limpia',
      hint: 'prueba el árbol instalado, no solo la fuente',
      description: 'Un bundle de skill fuente se convierte en un manifest, un árbol instalado completo, un paquete verificado, una entrada de catálogo descubierta y una prueba de humo de evals.',
      viewBox: '0 0 900 270',
      nodes: [
        N('source', 25, 92, 'Bundle fuente', 'árbol revisado', 0, '', 135, 62),
        N('manifest', 190, 92, 'Construir manifest', 'rutas canónicas + hashes', 1, '', 140, 62),
        N('install', 360, 92, 'Instalar árbol completo', 'destino limpio', 2, '', 145, 62),
        N('hash', 535, 92, 'Verifica rutas + hashes', 'detecta pérdida o deriva', 3, '', 145, 62),
        N('discover', 710, 45, 'Descubrir skill instalado', 'ámbito real', 4, '', 160, 62),
        N('smoke', 710, 155, 'Ejecuta prueba de humo de evals', 'copia instalada', 5, '', 160, 62)
      ],
      edges: [E('source', 'manifest', 1), E('manifest', 'install', 2), E('install', 'hash', 3), E('hash', 'discover', 4), E('discover', 'smoke', 5)],
      steps: [
        S('Empieza por el árbol fuente completo', 'La unidad de lanzamiento incluye cada archivo, script, asset y fixture referenciado.', ['source']),
        S('Describe los bytes previstos', 'Las rutas relativas canónicas y los hashes hacen observable la deriva.', ['manifest']),
        S('Instala en un destino vacío', 'Un árbol limpio expone archivos omitidos y restos obsoletos de actualizaciones.', ['install']),
        S('Verifica antes de activar', 'Rechaza archivos del paquete faltantes, añadidos, reescritos o que no coinciden.', ['hash']),
        S('Sondea el descubrimiento real', 'El ámbito instalado y el catálogo del host deben encontrar la identidad esperada.', ['discover']),
        S('Ejecuta la prueba de humo instalada', 'El éxito solo en la fuente no puede probar el comportamiento del instalador ni del runtime.', ['smoke'])
      ],
      caption: 'Las pruebas del paquete deberían ejercitar la copia instalada. Las pruebas del árbol fuente se pierden los fallos del instalador y de las actualizaciones.'
    }),

    'skill-authoring-loop': makeFigure({
      title: 'Bucle de reparación de autoría de skills',
      hint: 'cambia la capa responsable del fallo',
      description: 'Un flujo de trabajo se observa, se define por contrato, se empaqueta, se evalúa, se clasifica por capa de fallo, se repara y se lanza solo después de que la puerta pase.',
      viewBox: '0 0 980 610',
      nodes: [
        N('observe', 30, 55, 'Observa el flujo de trabajo', 'práctica experta real', 0, '', 145, 60),
        N('contract', 210, 55, 'Define el contrato', 'disparador + artefacto + seguridad', 1, '', 145, 60),
        N('package', 390, 55, 'Empaqueta el procedimiento', 'cuerpo + ayudantes', 2, '', 145, 60),
        N('eval', 570, 55, 'Ejecuta evals por capas', 'repetir + comparar', 3, '', 145, 60),
        N('failure', 750, 55, '¿Clase de fallo?', 'enruta la reparación correctamente', 4, 'decision', 155, 60),
        N('routing', 50, 250, 'Enrutamiento', 'descripción o política', 5, '', 135, 58),
        N('behavior', 210, 250, 'Comportamiento', 'cuerpo, refs, herramientas', 5, '', 135, 58),
        N('script', 370, 250, 'Script', 'código determinista', 5, '', 135, 58),
        N('safety', 530, 250, 'Seguridad', 'autoridad + aislamiento', 5, 'warning', 135, 58),
        N('portability', 690, 250, 'Portabilidad', 'adaptador o fallback', 5, '', 135, 58),
        N('reeval', 370, 400, 'Reejecuta los evals afectados', 'preserva todas las trazas', 6, '', 170, 60),
        N('release', 625, 500, 'Lanza el bundle completo', 'puerta pasada', 7, '', 190, 60)
      ],
      edges: [
        E('observe', 'contract', 1), E('contract', 'package', 2), E('package', 'eval', 3), E('eval', 'failure', 4),
        E('failure', 'routing', 5, 'enrutamiento', '', [[827, 115], [827, 185], [117, 185], [117, 250]]),
        E('failure', 'behavior', 5, 'comportamiento', '', [[827, 115], [827, 185], [277, 185], [277, 250]]),
        E('failure', 'script', 5, 'script', '', [[827, 115], [827, 185], [437, 185], [437, 250]]),
        E('failure', 'safety', 5, 'seguridad', 'warning', [[827, 115], [827, 185], [597, 185], [597, 250]]),
        E('failure', 'portability', 5, 'portabilidad', '', [[827, 115], [827, 185], [757, 185], [757, 250]]),
        E('routing', 'reeval', 6, '', '', [[117, 308], [117, 355], [455, 355], [455, 400]]),
        E('behavior', 'reeval', 6, '', '', [[277, 308], [277, 355], [455, 355], [455, 400]]),
        E('script', 'reeval', 6, '', '', [[437, 308], [437, 355], [455, 355], [455, 400]]),
        E('safety', 'reeval', 6, '', '', [[597, 308], [597, 355], [455, 355], [455, 400]]),
        E('portability', 'reeval', 6, '', '', [[757, 308], [757, 355], [455, 355], [455, 400]]),
        E('reeval', 'eval', 6, 'nueva evidencia', '', [[540, 430], [677, 430], [677, 150], [642, 150], [642, 115]], [608, 423]),
        E('failure', 'release', 7, 'pasa la puerta', '', [[905, 85], [945, 85], [945, 530], [815, 530]], [878, 523])
      ],
      steps: [
        S('Observa el trabajo real', 'Extrae un procedimiento estable de la evidencia, no de una etiqueta de tema amplia.', ['observe']),
        S('Define el contrato observable', 'Escribe primero los límites de disparador, artefacto, verificación y autoridad.', ['contract']),
        S('Empaqueta cada responsabilidad', 'Pon el juicio, el trabajo determinista, las referencias y las salidas en lugares donde puedan probarse.', ['package']),
        S('Ejecuta evals por capas', 'Mantén el enrutamiento, el comportamiento, los scripts, la seguridad y la portabilidad como evidencia separada.', ['eval']),
        S('Clasifica el fallo', 'Una puerta de lanzamiento debería identificar la capa que realmente se rompió.', ['failure']),
        S('Repara la capa responsable', 'No añadas prosa cuando el fallo es un instalador, un script, un sandbox o un adaptador del host.', ['routing', 'behavior', 'script', 'safety', 'portability']),
        S('Reejecuta con nueva evidencia', 'Preserva las trazas por ejecución y busca regresiones en las capas intactas.', ['reeval']),
        S('Lanza solo después de que la puerta pase', 'Envía el bundle completo junto con su evidencia de compatibilidad.', ['release'])
      ],
      caption: 'Repara la capa responsable del fallo y luego repite la puerta. Nunca dejes que un promedio oculte una regresión dura de seguridad.'
    })
  };

  LF.register(figures);
})();
