/* lesson-figures.js — interactive, theme-aware figures embedded in lessons.
   Authoring: a fenced block in docs/en.md
       ```figure
       kv-cache
       ```
   renders <div class="lesson-figure" data-figure="kv-cache">, which this file
   hydrates into a real interactive widget. No deps. Uses the site's CSS vars
   so it follows the blueprint theme in light and dark. */
(function () {
  'use strict';

  // Scoped styles, injected once.
  function ensureStyles() {
    if (document.getElementById('lf-styles')) return;
    var s = document.createElement('style');
    s.id = 'lf-styles';
    s.textContent = [
      '.lf{border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5);margin:28px 0;padding:0;font-family:var(--font-body,serif)}',
      '.lf-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:12px 16px;border-bottom:1px solid var(--rule-soft,#ddd);font-family:var(--font-mono,monospace);font-size:.68rem;letter-spacing:.16em;text-transform:uppercase;color:var(--ink-mute,#777)}',
      '.lf-head .lf-label{color:var(--blueprint,#3553ff)}',
      '.lf-body{padding:16px}',
      '.lf-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 24px}',
      '@media(max-width:640px){.lf-grid{grid-template-columns:1fr}}',
      '.lf-ctrl{display:flex;flex-direction:column;gap:4px}',
      '.lf-ctrl label{font-family:var(--font-mono,monospace);font-size:.7rem;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-soft,#555);display:flex;justify-content:space-between}',
      '.lf-ctrl label b{color:var(--blueprint,#3553ff);font-variant-numeric:tabular-nums}',
      '.lf-ctrl-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}',
      '.lf-ctrl-head label{display:block}',
      '.lf-ctrl-head>b{color:var(--blueprint,#3553ff);font-family:var(--font-mono,monospace);font-size:.7rem;font-variant-numeric:tabular-nums}',
      '.lf-ctrl input[type=range]{width:100%;accent-color:var(--blueprint,#3553ff)}',
      '.lf-ctrl select{font-family:var(--font-mono,monospace);font-size:.82rem;padding:4px 6px;background:var(--bg,#fafaf5);color:var(--ink,#1a1a1a);border:1px solid var(--rule-soft,#ddd)}',
      '.lf-out{margin-top:18px;padding-top:14px;border-top:1px dashed var(--rule-soft,#ddd)}',
      '.lf-num{font-family:var(--font-mono,monospace);font-size:2rem;color:var(--blueprint,#3553ff);font-variant-numeric:tabular-nums;line-height:1}',
      '.lf-num small{font-size:.9rem;color:var(--ink-soft,#555);letter-spacing:.04em}',
      '.lf-bar{position:relative;height:10px;background:var(--rule-soft,#eee);margin-top:12px;overflow:hidden}',
      '.lf-bar i{position:absolute;inset:0 auto 0 0;width:100%;background:var(--blueprint,#3553ff);transform:scaleX(0);transform-origin:left center;transition:transform 120ms var(--ease-out,cubic-bezier(.23,1,.32,1))}',
      '.lf-bar.over i{background:var(--warn,#b8870f)}',
      '.lf-meta{font-family:var(--font-mono,monospace);font-size:.7rem;color:var(--ink-mute,#777);margin-top:8px;letter-spacing:.04em}',
      '.lf-formula{font-family:var(--font-mono,monospace);font-size:.72rem;color:var(--ink-soft,#555);margin-top:6px;word-break:break-word}',
      '.lf-cap{font-family:var(--font-body,serif);font-size:.92rem;color:var(--ink-soft,#555);line-height:1.5;padding:12px 16px;border-top:1px solid var(--rule-soft,#ddd)}',
      '.lesson-figure.lf-animated{border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5);margin:28px 0;padding:14px}',
      '.lesson-figure.lf-animated svg{display:block;width:100%;height:auto;max-width:760px;margin:0 auto;color:var(--blueprint,#3553ff)}',
      '.lf-out svg{display:block;width:100%;height:auto;max-width:560px;margin:4px auto 0}',
      '.lf-tools{display:flex;flex-wrap:wrap;align-items:center;gap:0 4px;margin:0 0 10px;font-family:var(--font-mono,monospace)}',
      '.lesson-figure.lf-has-card{padding:0}',
      '.lesson-figure.lf-has-card>.lf-card-root{border:0;margin:0}',
      '.lesson-figure.lf-has-card>.lf-tools{margin:0;padding:0 6px;border-bottom:1px solid var(--rule-soft,#ddd)}',
      '.lf-motion-toggle{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin:0;padding:6px 10px;border:0;background:none;color:var(--ink-soft,#555);font-family:var(--font-mono,monospace);font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;cursor:pointer;transition:color 180ms var(--ease-out,cubic-bezier(.23,1,.32,1)),opacity 180ms var(--ease-out,cubic-bezier(.23,1,.32,1))}',
      '.lf-motion-toggle:hover,.lf-motion-toggle:focus-visible{color:var(--blueprint,#3553ff)}',
      '.lf-motion-toggle:focus-visible,.lf-scrub input:focus-visible{outline:2px solid var(--blueprint,#3553ff);outline-offset:2px}',
      '.lf-motion-toggle[aria-pressed=true]{color:var(--blueprint,#3553ff)}',
      '.lf-motion-toggle:disabled{cursor:default;opacity:.72}',
      '.lf-motion-toggle:active{transform:scale(.97);transition:transform 160ms var(--ease-out,cubic-bezier(.23,1,.32,1))}',
      '.lf-expand{margin-left:auto}',
      '.lf-scrub{display:inline-flex;align-items:center;gap:8px;flex:1 1 150px;max-width:280px;min-height:44px;padding:0 10px;color:var(--ink-soft,#555);font-size:.68rem;letter-spacing:.1em;text-transform:uppercase}',
      '.lf-scrub input{flex:1;min-width:72px;margin:0;accent-color:var(--blueprint,#3553ff)}',
      '.lesson-figure.lf-expanded{position:fixed;inset:0;z-index:9000;margin:0;padding:16px;border:0;overflow:auto;overscroll-behavior:contain;background:var(--bg,#fafaf5);animation:lf-expand 220ms var(--ease-out,cubic-bezier(.23,1,.32,1)) both}',
      '.lesson-figure.lf-expanded.lf-has-card{padding:0}',
      '.lesson-figure.lf-expanded svg{max-width:min(100%,1280px)}',
      '.lesson-figure.lf-expanded>.lf-tools{position:sticky;top:0;z-index:1;background:var(--bg,#fafaf5)}',
      '@keyframes lf-expand{from{opacity:0;transform:translateY(14px) scale(.985)}}',
      '.lesson-figure svg [data-lf-stable=true]{transition:opacity 220ms var(--ease-out,cubic-bezier(.23,1,.32,1)),transform 220ms var(--ease-out,cubic-bezier(.23,1,.32,1)),fill 180ms var(--ease-out,cubic-bezier(.23,1,.32,1)),stroke 180ms var(--ease-out,cubic-bezier(.23,1,.32,1));transform-box:fill-box;transform-origin:center}',
      '@media(prefers-reduced-motion:reduce){.lf-bar i{transition:none}.lf-motion-toggle{transform:none!important}.lesson-figure.lf-expanded{animation:none}.lesson-figure svg [data-lf-stable=true]{transition:opacity 180ms var(--ease-out,cubic-bezier(.23,1,.32,1)),fill 180ms var(--ease-out,cubic-bezier(.23,1,.32,1)),stroke 180ms var(--ease-out,cubic-bezier(.23,1,.32,1))}}',
      '.lf-scroll{overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;background:linear-gradient(to right,var(--bg,#fafaf5) 30%,transparent) left center/40px 100% no-repeat local,linear-gradient(to left,var(--bg,#fafaf5) 30%,transparent) right center/40px 100% no-repeat local,linear-gradient(to right,color-mix(in srgb,var(--ink,#1a1a1a) 14%,transparent),transparent) left center/12px 100% no-repeat scroll,linear-gradient(to left,color-mix(in srgb,var(--ink,#1a1a1a) 14%,transparent),transparent) right center/12px 100% no-repeat scroll,var(--bg,#fafaf5)}',
      '.lf-scroll:focus-visible{outline:2px solid var(--blueprint,#3553ff);outline-offset:2px}',
      '@media print{.lf-tools{display:none!important}.lf-scroll{overflow:visible;background:none}.lesson-figure svg[data-lf-fit]{min-width:0!important}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  var MIN_TEXT_PX = 9;
  var TEXT_PX_TOLERANCE = 0.5;

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function svgEl(tag, attrs, kids) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    attrs = normalizeSmilAttrs(tag, attrs);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function fmtInt(n) { return n.toLocaleString('en-US'); }
  function fmtSeq(n) { return n >= 1024 ? (n / 1024) + 'K' : String(n); }
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }

  var MOTION = {
    feedback: '180ms',
    enter: '220ms',
    press: '160ms',
    easeOut: 'cubic-bezier(0.23, 1, 0.32, 1)',
    easeInOut: 'cubic-bezier(0.77, 0, 0.175, 1)'
  };
  var uniqueId = 0;
  var reducedMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reducedMotionHosts = [];
  var reducedMotionListening = false;
  var PAINT_BOUND_GEOMETRY = {
    width: true, height: true, x: true, y: true, x1: true, x2: true,
    y1: true, y2: true, cx: true, cy: true, r: true, rx: true, ry: true
  };

  function uid(prefix) {
    uniqueId += 1;
    return (prefix || 'lf') + '-' + uniqueId;
  }

  function normalizeSmilAttrs(tag, attrs) {
    if (!attrs || ['animate', 'animateMotion', 'animateTransform', 'set'].indexOf(tag) === -1) return attrs;
    var normalized = {};
    for (var key in attrs) normalized[key] = attrs[key];
    if (normalized.repeatCount === undefined || normalized.repeatCount === null) {
      normalized.repeatCount = '1';
      if (normalized.fill === undefined || normalized.fill === null) normalized.fill = 'freeze';
    }
    if (normalized.fill === 'freeze' && normalized.repeatCount === 'indefinite') {
      normalized.repeatCount = '1';
      normalized.fill = 'freeze';
    }
    if (tag === 'animate' && PAINT_BOUND_GEOMETRY[normalized.attributeName] && normalized.repeatCount === 'indefinite') {
      normalized.repeatCount = '1';
      normalized.fill = 'freeze';
      normalized['data-lf-finite-geometry'] = 'true';
    }
    return normalized;
  }

  function smil(tag, attrs, kids) {
    return svgEl(tag, attrs, kids);
  }

  function textWidth(text, size, serif) {
    return String(text).length * size * (serif ? 0.54 : 0.6);
  }

  function wrapText(text, size, width, serif) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var next = line ? line + ' ' + words[i] : words[i];
      if (line && textWidth(next, size, serif) > width) {
        lines.push(line);
        line = words[i];
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function hold(node, begin) {
    node.setAttribute('opacity', '0');
    node.appendChild(smil('set', { attributeName: 'opacity', to: '1', begin: begin + 's', fill: 'freeze' }));
    return node;
  }

  function formattedValue(state, key, fmt) {
    // Decimal comma for slider readouts; these strings are display-only.
    return fmt ? fmt(state[key]) : String(state[key]).replace('.', ',');
  }

  function closestFigure(node) {
    while (node) {
      if (node.classList && node.classList.contains('lesson-figure')) return node;
      node = node.parentNode;
    }
    return null;
  }

  function childNodes(node) {
    return node && node.childNodes ? Array.prototype.slice.call(node.childNodes) : [];
  }

  function sameNodeKind(current, next) {
    if (!current || !next) return false;
    if (current.nodeType !== next.nodeType) return false;
    if (current.nodeType === 1) return current.namespaceURI === next.namespaceURI && current.tagName === next.tagName;
    return true;
  }

  function isSvgSemanticNode(node) {
    var tag = String(node && node.tagName || '').toLowerCase();
    return tag === 'title' || tag === 'desc';
  }

  function syncAttributes(current, next) {
    if (!current.attributes || !next.attributes) return;
    var keep = Object.create(null);
    var i;
    for (i = 0; i < next.attributes.length; i++) {
      keep[next.attributes[i].name] = true;
      if (current.getAttribute(next.attributes[i].name) !== next.attributes[i].value) {
        current.setAttribute(next.attributes[i].name, next.attributes[i].value);
      }
    }
    for (i = current.attributes.length - 1; i >= 0; i--) {
      var name = current.attributes[i].name;
      if (!keep[name] && name !== 'data-lf-stable') current.removeAttribute(name);
    }
    var tag = String(current.tagName || '').toLowerCase();
    if (['defs', 'marker', 'title', 'desc', 'animate', 'animatemotion', 'animatetransform', 'set'].indexOf(tag) === -1) {
      current.setAttribute('data-lf-stable', 'true');
    }
  }

  function reconcileNode(current, next) {
    if (current.nodeType !== 1) {
      if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
      return;
    }
    syncAttributes(current, next);
    var nextChildren = childNodes(next);
    var i = 0;
    while (i < nextChildren.length) {
      var currentChild = current.childNodes[i];
      var nextChild = nextChildren[i];
      if (!currentChild) {
        current.appendChild(nextChild);
      } else if (sameNodeKind(currentChild, nextChild)) {
        reconcileNode(currentChild, nextChild);
      } else {
        current.insertBefore(nextChild, currentChild);
        current.removeChild(currentChild);
      }
      i += 1;
    }
    while (current.childNodes.length > nextChildren.length) current.removeChild(current.lastChild);
  }

  function renderPersistentSvg(anchor, render) {
    var host = closestFigure(anchor);
    if (!host || !host.querySelectorAll) return render();
    var svgs = Array.prototype.slice.call(host.querySelectorAll('svg'));
    var retained = svgs.map(function (svg) { return childNodes(svg); });
    var result = render();
    svgs.forEach(function (svg, index) {
      if (!retained[index].length) return;
      var nextChildren = childNodes(svg);
      var nextSemantic = Object.create(null);
      nextChildren.forEach(function (node) {
        if (isSvgSemanticNode(node)) nextSemantic[String(node.tagName).toLowerCase()] = true;
      });
      var preservedSemantic = retained[index].filter(function (node) {
        return isSvgSemanticNode(node) && !nextSemantic[String(node.tagName).toLowerCase()];
      });
      nextChildren = preservedSemantic.concat(nextChildren);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      retained[index].forEach(function (node) { svg.appendChild(node); });
      var i = 0;
      while (i < nextChildren.length) {
        var current = svg.childNodes[i];
        var next = nextChildren[i];
        if (!current) svg.appendChild(next);
        else if (sameNodeKind(current, next)) reconcileNode(current, next);
        else {
          svg.insertBefore(next, current);
          svg.removeChild(current);
        }
        i += 1;
      }
      while (svg.childNodes.length > nextChildren.length) svg.removeChild(svg.lastChild);
    });
    scheduleTextFit(host);
    return result;
  }

  function bindPersistentRenderer(state, anchor) {
    if (!state || typeof state._render !== 'function' || state._lfPersistentRender) return;
    var render = state._render;
    state._render = function () { return renderPersistentSvg(anchor, render); };
    state._lfPersistentRender = true;
  }

  function slider(state, key, label, min, max, step, fmt) {
    var inputId = uid('lf-range');
    var value = formattedValue(state, key, fmt);
    var val = el('b', { 'aria-hidden': 'true' }, [value]);
    var input = el('input', {
      id: inputId,
      type: 'range',
      min: min,
      max: max,
      step: step,
      value: state[key],
      'aria-valuetext': value
    });
    bindPersistentRenderer(state, input);
    input.addEventListener('input', function () {
      state[key] = Number(input.value);
      var nextValue = formattedValue(state, key, fmt);
      val.textContent = nextValue;
      input.setAttribute('aria-valuetext', nextValue);
      state._render();
    });
    return el('div', { class: 'lf-ctrl' }, [
      el('div', { class: 'lf-ctrl-head' }, [el('label', { for: inputId }, [label]), val]),
      input
    ]);
  }

  function select(state, key, label, options) {
    var selectId = uid('lf-select');
    var sel = el('select', { id: selectId });
    options.forEach(function (o) { sel.appendChild(el('option', { value: o[1] }, [o[0]])); });
    sel.value = state[key];
    bindPersistentRenderer(state, sel);
    sel.addEventListener('change', function () { state[key] = sel.value; state._render(); });
    return el('div', { class: 'lf-ctrl' }, [el('label', { for: selectId }, [label]), sel]);
  }

  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function prefersReducedMotion() {
    return !!(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function hostRecord(host) {
    if (!host._aifsFigureRuntime) {
      host._aifsFigureRuntime = {
        controllers: [],
        disposers: [],
        userPaused: false,
        offscreen: false,
        hidden: !!document.hidden,
        printing: false,
        reduced: prefersReducedMotion(),
        control: null,
        tools: null,
        scrubTime: null,
        expanded: false,
        policyInstalled: false
      };
    }
    return host._aifsFigureRuntime;
  }

  function registerDisposer(host, dispose) {
    if (!host || typeof dispose !== 'function') return dispose;
    hostRecord(host).disposers.push(dispose);
    return dispose;
  }

  function onReducedMotionChange(event) {
    for (var i = 0; i < reducedMotionHosts.length; i++) {
      if (!reducedMotionHosts[i] || !reducedMotionHosts[i]._aifsFigureRuntime) continue;
      reducedMotionHosts[i]._aifsFigureRuntime.reduced = !!event.matches;
      updateMotionPolicy(reducedMotionHosts[i]);
    }
  }

  function startReducedMotionListener() {
    if (!reducedMotionQuery || reducedMotionListening) return;
    if (typeof reducedMotionQuery.addEventListener === 'function') reducedMotionQuery.addEventListener('change', onReducedMotionChange);
    else if (typeof reducedMotionQuery.addListener === 'function') reducedMotionQuery.addListener(onReducedMotionChange);
    else return;
    reducedMotionListening = true;
  }

  function stopReducedMotionListener() {
    if (!reducedMotionQuery || !reducedMotionListening || reducedMotionHosts.length) return;
    if (typeof reducedMotionQuery.removeEventListener === 'function') reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    else if (typeof reducedMotionQuery.removeListener === 'function') reducedMotionQuery.removeListener(onReducedMotionChange);
    reducedMotionListening = false;
  }

  function watchReducedMotion(host) {
    if (reducedMotionHosts.indexOf(host) === -1) reducedMotionHosts.push(host);
    startReducedMotionListener();
    registerDisposer(host, function () {
      var index = reducedMotionHosts.indexOf(host);
      if (index !== -1) reducedMotionHosts.splice(index, 1);
      stopReducedMotionListener();
    });
  }

  function updateMotionPolicy(host) {
    var record = hostRecord(host);
    var staticPolicy = record.reduced || record.printing;
    var paused = staticPolicy || record.userPaused || record.offscreen || record.hidden;
    for (var i = 0; i < record.controllers.length; i++) {
      try {
        if (staticPolicy && typeof record.controllers[i].staticFrame === 'function') record.controllers[i].staticFrame();
        else if (paused) record.controllers[i].pause();
        else record.controllers[i].resume();
      } catch (_) {}
    }
    if (!record.control) return;
    if (record.reduced) {
      record.control.textContent = 'Movimiento reducido';
      record.control.disabled = true;
      record.control.setAttribute('aria-label', 'Animación desactivada porque está activada la opción de reducir movimiento');
      record.control.setAttribute('aria-pressed', 'true');
    } else {
      record.control.disabled = false;
      record.control.textContent = record.userPaused ? 'Reproducir animación' : 'Pausar animación';
      record.control.setAttribute('aria-label', record.userPaused ? 'Reproducir la animación explicativa' : 'Pausar la animación explicativa');
      record.control.setAttribute('aria-pressed', record.userPaused ? 'true' : 'false');
    }
  }

  function toolbar(host) {
    var record = hostRecord(host);
    if (record.tools) return record.tools;
    var tools = el('div', { class: 'lf-tools', role: 'group', 'aria-label': 'Controles de la figura' });
    host.insertBefore(tools, host.firstChild || null);
    record.tools = tools;
    registerDisposer(host, function () {
      if (tools.parentNode) tools.parentNode.removeChild(tools);
      record.tools = null;
    });
    return tools;
  }

  function clockSeconds(value) {
    var match = /^\s*(\d*\.?\d+)\s*(ms|s)?\s*$/.exec(value || '');
    if (!match) return 0;
    return match[2] === 'ms' ? Number(match[1]) / 1000 : Number(match[1]);
  }

  function activeSeconds(animation) {
    var repeats = Number(animation.getAttribute('repeatCount'));
    return clockSeconds(animation.getAttribute('dur')) * (repeats > 0 ? repeats : 1);
  }

  function smilSpan(animations) {
    var span = 0;
    for (var i = 0; i < animations.length; i++) {
      var end = clockSeconds(animations[i].getAttribute('begin')) + activeSeconds(animations[i]);
      if (end > span) span = end;
    }
    return clamp(Math.ceil((span || 6) * 20) / 20, 1, 30);
  }

  function loopPeriod(animations) {
    var period = 0;
    for (var i = 0; i < animations.length; i++) {
      if (animations[i].getAttribute('repeatCount') !== 'indefinite') continue;
      var ms = Math.round(clockSeconds(animations[i].getAttribute('dur')) * 1000);
      if (!ms) continue;
      var a = period || ms;
      var b = ms;
      while (b) { var rest = a % b; a = b; b = rest; }
      period = (period || ms) / a * ms;
      if (period > 30000) return 0;
    }
    return period / 1000;
  }

  function loopStart(animations) {
    var start = 0;
    for (var i = 0; i < animations.length; i++) {
      var at = clockSeconds(animations[i].getAttribute('begin'));
      if (animations[i].getAttribute('repeatCount') !== 'indefinite') at += activeSeconds(animations[i]);
      if (at > start) start = at;
    }
    return start;
  }

  function tabStops(host) {
    var nodes = host.querySelectorAll('button,input,select,textarea,a[href],[tabindex]');
    var stops = [];
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].disabled || nodes[i].getAttribute('tabindex') === '-1' || !nodes[i].getClientRects().length) continue;
      stops.push(nodes[i]);
    }
    return stops;
  }

  function installExpand(host) {
    var record = hostRecord(host);
    if (record.expand || !host.querySelector || !host.querySelector('svg')) return;
    var button = el('button', {
      class: 'lf-motion-toggle lf-expand',
      type: 'button',
      'aria-expanded': 'false',
      'aria-label': 'Abre la figura en pantalla completa'
    }, ['Ampliar']);
    var root = document.documentElement;
    var pageOverflow = '';
    var hostLabel = null;
    function onKey(event) {
      if (event.key === 'Escape') { setExpanded(false); return; }
      if (event.key !== 'Tab') return;
      var stops = tabStops(host);
      if (!stops.length) return;
      var first = stops[0];
      var last = stops[stops.length - 1];
      var inside = host.contains(document.activeElement);
      if (event.shiftKey && (!inside || document.activeElement === first)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (!inside || document.activeElement === last)) { event.preventDefault(); first.focus(); }
    }
    function setExpanded(open) {
      if (record.expanded === open) return;
      record.expanded = open;
      host.classList.toggle('lf-expanded', open);
      button.textContent = open ? 'Cerrar' : 'Ampliar';
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
      button.setAttribute('aria-label', open ? 'Cierra la figura en pantalla completa' : 'Abre la figura en pantalla completa');
      if (open) {
        hostLabel = host.getAttribute('aria-label');
        host.setAttribute('role', 'dialog');
        host.setAttribute('aria-modal', 'true');
        if (!hostLabel) host.setAttribute('aria-label', textFrom(host, '.lf-label', 'Figura de la lección'));
        pageOverflow = root.style.overflow;
        root.style.overflow = 'hidden';
        document.addEventListener('keydown', onKey);
      } else {
        host.removeAttribute('role');
        host.removeAttribute('aria-modal');
        if (!hostLabel) host.removeAttribute('aria-label');
        root.style.overflow = pageOverflow;
        document.removeEventListener('keydown', onKey);
      }
      button.focus();
    }
    button.addEventListener('click', function () { setExpanded(!record.expanded); });
    toolbar(host).appendChild(button);
    record.expand = button;
    registerDisposer(host, function () { setExpanded(false); });
  }

  function adoptCard(host) {
    if (!host.classList.contains('lf-animated') || typeof window.getComputedStyle !== 'function') return;
    var card = null;
    for (var i = 0; i < host.children.length; i++) {
      var child = host.children[i];
      if (child.classList.contains('lf-tools')) continue;
      if (card || String(child.tagName).toLowerCase() === 'svg') return;
      card = child;
    }
    if (!card || parseFloat(window.getComputedStyle(card).borderTopWidth) <= 0) return;
    card.classList.add('lf-card-root');
    host.classList.add('lf-has-card');
  }

  function installMotionPolicy(host) {
    var record = hostRecord(host);
    if (record.policyInstalled) return;
    record.policyInstalled = true;

    var control = el('button', {
      class: 'lf-motion-toggle',
      type: 'button',
      'aria-label': 'Pausar la animación explicativa',
      'aria-pressed': 'false'
    }, ['Pausar animación']);
    control.addEventListener('click', function () {
      record.userPaused = !record.userPaused;
      if (!record.userPaused) record.scrubTime = null;
      control.setAttribute('aria-label', record.userPaused ? 'Reproducir la animación explicativa' : 'Pausar la animación explicativa');
      updateMotionPolicy(host);
    });
    toolbar(host).appendChild(control);
    record.control = control;
    watchReducedMotion(host);

    function onVisibility() {
      record.hidden = !!document.hidden;
      updateMotionPolicy(host);
    }
    document.addEventListener('visibilitychange', onVisibility);
    registerDisposer(host, function () { document.removeEventListener('visibilitychange', onVisibility); });

    function onBeforePrint() {
      record.printing = true;
      updateMotionPolicy(host);
    }
    function onAfterPrint() {
      record.printing = false;
      updateMotionPolicy(host);
    }
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    registerDisposer(host, function () {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    });

    if (typeof window.IntersectionObserver === 'function') {
      var observer = new window.IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].target !== host) continue;
          record.offscreen = !entries[i].isIntersecting;
          updateMotionPolicy(host);
        }
      }, { threshold: 0.02 });
      observer.observe(host);
      registerDisposer(host, function () { observer.disconnect(); });
    }
  }

  function addMotionController(host, controller) {
    if (!host || !controller) return;
    var record = hostRecord(host);
    record.controllers.push(controller);
    installMotionPolicy(host);
    updateMotionPolicy(host);
  }

  function autoplay(host, step, period, opts) {
    period = period || 6000;
    opts = opts || {};
    var staticT = opts.staticT === undefined ? 0.62 : opts.staticT;
    var alive = true;
    var running = false;
    var frame = 0;
    var localT = staticT;
    var startedAt = 0;

    function tick(now) {
      if (!alive || !running) return;
      localT = ((now - startedAt) % period) / period;
      step(localT, false);
      frame = window.requestAnimationFrame(tick);
    }
    function pause() {
      if (!running) return;
      running = false;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    }
    function resume() {
      if (!alive || running || !window.requestAnimationFrame) return;
      running = true;
      startedAt = performance.now() - localT * period;
      frame = window.requestAnimationFrame(tick);
    }
    function dispose() {
      alive = false;
      pause();
    }
    function staticFrame() {
      pause();
      localT = staticT;
      step(staticT, true);
    }

    step(staticT, true);
    function seek(t) {
      pause();
      localT = t;
      step(t, false);
    }

    addMotionController(host, { pause: pause, resume: resume, staticFrame: staticFrame, seek: seek });
    registerDisposer(host, dispose);
    return dispose;
  }

  function raf(host, step) {
    if (typeof host === 'function') {
      step = host;
      host = null;
    }
    if (host) return autoplay(host, function (t, still) { step(t * 6, still); }, 6000, { staticT: 0.5 });
    if (prefersReducedMotion() || !window.requestAnimationFrame) { step(0, true); return function () {}; }
    var alive = true, frame = 0, startedAt = null;
    function tick(ts) {
      if (!alive) return;
      if (startedAt === null) startedAt = ts;
      step((ts - startedAt) / 1000, false);
      frame = window.requestAnimationFrame(tick);
    }
    frame = window.requestAnimationFrame(tick);
    return function () { alive = false; if (frame) window.cancelAnimationFrame(frame); };
  }

  function attachSmilController(host) {
    var allAnimated = host.querySelectorAll('svg animate,svg animateMotion,svg animateTransform,svg set');
    var continuous = host.querySelectorAll('svg animate[repeatCount="indefinite"],svg animateMotion[repeatCount="indefinite"],svg animateTransform[repeatCount="indefinite"],svg set[repeatCount="indefinite"]');
    if (!allAnimated.length && !continuous.length) return;
    var svgs = host.querySelectorAll('svg');
    var staticTime = Number(host.getAttribute('data-static-time') || 1.5);
    var smilRecord = hostRecord(host);
    var clock = (allAnimated[0] && allAnimated[0].ownerSVGElement) || svgs[0];
    var hasFinite = false;
    for (var a = 0; a < allAnimated.length; a++) {
      if (allAnimated[a].getAttribute('repeatCount') !== 'indefinite') { hasFinite = true; break; }
    }
    var follow = 0;
    function stopFollow() {
      if (!follow) return;
      window.clearInterval(follow);
      follow = 0;
    }
    function pause() {
      stopFollow();
      for (var i = 0; i < svgs.length; i++) {
        if (typeof svgs[i].pauseAnimations === 'function') svgs[i].pauseAnimations();
      }
    }
    function resume() {
      for (var i = 0; i < svgs.length; i++) {
        if (typeof svgs[i].unpauseAnimations === 'function') svgs[i].unpauseAnimations();
      }
      if (follow || !scrub || typeof window.setInterval !== 'function' || !clock || typeof clock.getCurrentTime !== 'function') return;
      follow = window.setInterval(function () {
        var now = clock.getCurrentTime();
        if (continuous.length && now >= span) {
          now = period ? settled + ((now - settled) % period) : 0;
          for (var i = 0; i < svgs.length; i++) {
            if (typeof svgs[i].setCurrentTime === 'function') svgs[i].setCurrentTime(now);
          }
        }
        scrub.value = String(Math.min(now, span));
      }, 200);
    }
    function staticFrame() {
      stopFollow();
      for (var i = 0; i < svgs.length; i++) {
        try {
          if (typeof svgs[i].setCurrentTime === 'function') svgs[i].setCurrentTime(typeof smilRecord.scrubTime === 'number' ? smilRecord.scrubTime : staticTime);
          if (typeof svgs[i].pauseAnimations === 'function') svgs[i].pauseAnimations();
        } catch (_) {}
      }
    }
    function replay() {
      var record = hostRecord(host);
      if (record.reduced || record.printing) { staticFrame(); return; }
      record.userPaused = false;
      record.scrubTime = null;
      scrub.value = '0';
      for (var i = 0; i < svgs.length; i++) {
        try {
          if (typeof svgs[i].setCurrentTime === 'function') svgs[i].setCurrentTime(0);
          if (typeof svgs[i].unpauseAnimations === 'function') svgs[i].unpauseAnimations();
        } catch (_) {}
      }
      updateMotionPolicy(host);
    }
    if (prefersReducedMotion()) staticFrame();
    addMotionController(host, { pause: pause, resume: resume, staticFrame: staticFrame });
    var period = loopPeriod(allAnimated);
    var settled = loopStart(allAnimated);
    var span = smilSpan(allAnimated);
    if (period) span = Math.ceil((settled + period) * 20) / 20;
    else if (continuous.length) span = 30;
    var scrub = el('input', {
      type: 'range',
      min: '0',
      max: String(span),
      step: '0.05',
      value: String(prefersReducedMotion() ? Math.min(staticTime, span) : 0),
      'aria-label': 'Avanza por la animación, en segundos'
    });
    function onScrub() {
      smilRecord.scrubTime = Number(scrub.value);
      smilRecord.userPaused = true;
      staticFrame();
      updateMotionPolicy(host);
    }
    scrub.addEventListener('input', onScrub);
    toolbar(host).appendChild(el('label', { class: 'lf-scrub' }, [el('span', {}, ['Paso']), scrub]));
    registerDisposer(host, function () { scrub.removeEventListener('input', onScrub); });
    updateMotionPolicy(host);
    if (hasFinite) {
      var replayControl = el('button', {
        class: 'lf-motion-toggle lf-replay',
        type: 'button',
        'aria-label': 'Repite la animación explicativa'
      }, ['Repetir animación']);
      replayControl.addEventListener('click', replay);
      var record = hostRecord(host);
      toolbar(host).insertBefore(replayControl, record.control && record.control.nextSibling ? record.control.nextSibling : null);
      registerDisposer(host, function () {
        replayControl.removeEventListener('click', replay);
        if (replayControl.parentNode) replayControl.parentNode.removeChild(replayControl);
      });
    }
    registerDisposer(host, pause);
  }

  function directSvgChild(svg, tagName) {
    var children = childNodes(svg);
    tagName = tagName.toLowerCase();
    for (var i = 0; i < children.length; i++) {
      if (children[i].nodeType === 1 && String(children[i].tagName).toLowerCase() === tagName) return children[i];
    }
    return null;
  }

  function textFrom(host, selector, fallback) {
    var node = host.querySelector ? host.querySelector(selector) : null;
    var value = node && node.textContent ? node.textContent.replace(/\s+/g, ' ').trim() : '';
    return value || fallback;
  }

  function ensureSvgAccessibility(host) {
    var svgs = host.querySelectorAll ? host.querySelectorAll('svg') : [];
    var figureName = (host.dataset.figure || 'figura de la lección').trim().split(/\s+/)[0].replace(/[-_]+/g, ' ');
    var fallbackTitle = textFrom(host, '.lf-label', figureName);
    var fallbackDesc = textFrom(host, '.lf-cap', 'Explicación interactiva de ' + figureName + '.');
    for (var i = 0; i < svgs.length; i++) {
      var svg = svgs[i];
      var title = directSvgChild(svg, 'title');
      var desc = directSvgChild(svg, 'desc');
      if (!title) {
        title = svgEl('title');
        title.appendChild(document.createTextNode(fallbackTitle));
        svg.insertBefore(title, svg.firstChild || null);
      }
      if (!desc) {
        desc = svgEl('desc');
        desc.appendChild(document.createTextNode(fallbackDesc));
        svg.insertBefore(desc, title.nextSibling || svg.firstChild || null);
      }
      if (!title.id) title.setAttribute('id', uid('lf-svg-title'));
      if (!desc.id) desc.setAttribute('id', uid('lf-svg-desc'));
      if (!svg.getAttribute('role')) svg.setAttribute('role', 'img');
      if (!svg.getAttribute('aria-labelledby')) svg.setAttribute('aria-labelledby', title.id + ' ' + desc.id);
    }
  }

  function scrollsSideways(node, host) {
    for (var current = node.parentNode; current && current.nodeType === 1; current = current.parentNode) {
      var overflow = window.getComputedStyle(current).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') return current;
      if (current === host) break;
    }
    return null;
  }

  function fitSvgText(host) {
    if (!host || !host.querySelectorAll || typeof window.getComputedStyle !== 'function') return;
    var svgs = host.querySelectorAll('svg[viewBox]');
    for (var i = 0; i < svgs.length; i++) {
      var svg = svgs[i];
      if (svg._lfOwnMinWidth === undefined) svg._lfOwnMinWidth = svg.style.minWidth || '';
      svg.style.minWidth = svg._lfOwnMinWidth;
      var frame = svg.getBoundingClientRect();
      if (frame.width < 1) continue;
      var texts = svg.querySelectorAll('text');
      var smallest = Infinity;
      for (var j = 0; j < texts.length; j++) {
        if (!texts[j].textContent || !texts[j].textContent.trim() || typeof texts[j].getScreenCTM !== 'function') continue;
        var matrix = texts[j].getScreenCTM();
        var size = parseFloat(window.getComputedStyle(texts[j]).fontSize) * (matrix ? Math.sqrt(matrix.a * matrix.a + matrix.b * matrix.b) : 1);
        if (size > 0 && size < smallest) smallest = size;
      }
      svg.setAttribute('data-lf-fit', '1');
      var small = smallest < MIN_TEXT_PX - TEXT_PX_TOLERANCE;
      if (small) svg.style.minWidth = Math.ceil(frame.width * MIN_TEXT_PX / smallest) + 'px';
      var scroller = scrollsSideways(svg, host);
      if (!scroller) {
        if (!small) continue;
        scroller = svg.parentNode;
        scroller.classList.add('lf-scroll');
      }
      if (scroller.scrollWidth > scroller.clientWidth + 1 && !scroller.hasAttribute('tabindex')) {
        scroller.setAttribute('tabindex', '0');
        if (!scroller.getAttribute('role')) scroller.setAttribute('role', 'group');
        if (!scroller.getAttribute('aria-label')) scroller.setAttribute('aria-label', 'Figura, se desplaza en horizontal');
      }
    }
  }

  function scheduleTextFit(host) {
    if (!host || host._lfFitQueued) return;
    host._lfFitQueued = true;
    var run = function () {
      host._lfFitQueued = false;
      if (host.isConnected) fitSvgText(host);
    };
    if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(run);
    else setTimeout(run, 16);
  }

  function ensureTextFit(host) {
    fitSvgText(host);
    if (typeof window.ResizeObserver !== 'function') return;
    var width = host.clientWidth;
    var observer = new window.ResizeObserver(function () {
      if (host.clientWidth === width) return;
      width = host.clientWidth;
      scheduleTextFit(host);
    });
    observer.observe(host);
    registerDisposer(host, function () { observer.disconnect(); });
  }

  function closestControl(node) {
    while (node) {
      if (node.classList && node.classList.contains('lf-ctrl')) return node;
      node = node.parentNode;
    }
    return null;
  }

  function ensureControlAccessibility(host) {
    if (!host.querySelectorAll) return;
    var controls = host.querySelectorAll('input[type="range"],select');
    for (var i = 0; i < controls.length; i++) {
      var control = controls[i];
      if (!control.id) control.setAttribute('id', uid(control.tagName.toLowerCase() === 'select' ? 'lf-select' : 'lf-range'));
      var wrapper = closestControl(control);
      var label = wrapper && wrapper.querySelector ? wrapper.querySelector('label') : null;
      if (label && !label.getAttribute('for')) label.setAttribute('for', control.id);
      if (String(control.tagName).toLowerCase() === 'input' && control.getAttribute('type') === 'range' && !control.getAttribute('aria-valuetext')) {
        control.setAttribute('aria-valuetext', control.value);
      }
    }
  }

  function disposeHost(host) {
    if (!host || !host._aifsFigureRuntime) return;
    var record = host._aifsFigureRuntime;
    for (var i = record.disposers.length - 1; i >= 0; i--) {
      try { record.disposers[i](); } catch (_) {}
    }
    if (record.control && record.control.parentNode) record.control.parentNode.removeChild(record.control);
    delete host.dataset.lfMounted;
    host._aifsFigureRuntime = null;
  }

  function disposeRoot(root) {
    if (!root) return;
    var hosts = [];
    if (root.matches && root.matches('.lesson-figure[data-figure]')) hosts.push(root);
    if (root.querySelectorAll) {
      var found = root.querySelectorAll('.lesson-figure[data-figure]');
      for (var i = 0; i < found.length; i++) hosts.push(found[i]);
    }
    for (var j = 0; j < hosts.length; j++) disposeHost(hosts[j]);
  }

  // ── kv-cache: drag the dims, watch the cache size ──────────────────────
  function kvCache(host, cfg) {
    var GiB = Math.pow(1024, 3);
    var REF = (cfg && cfg.refGiB) || 80; // one H100 / A100 80GB
    var state = {
      seq: 8192, batch: 8, layers: (cfg && cfg.layers) || 32,
      kvHeads: (cfg && cfg.kvHeads) || 8, headDim: (cfg && cfg.headDim) || 128, dbytes: 2
    };

    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    state._render = function () {
      var bytes = 2 * state.layers * state.kvHeads * state.headDim * state.seq * state.batch * state.dbytes;
      var gib = bytes / GiB;
      num.innerHTML = gib.toFixed(gib < 10 ? 2 : 1) + ' <small>GiB</small>';
      var pct = Math.min(100, gib / REF * 100);
      bar.style.transform = 'scaleX(' + (pct / 100) + ')';
      barWrap.classList.toggle('over', gib > REF);
      meta.textContent = (gib > REF ? '⚠ excede ' : '') + Math.round(gib / REF * 100) + '% de una GPU de ' + REF + ' GiB';
      formula.textContent = '2 · ' + state.layers + ' capas · ' + state.kvHeads + ' cabezales kv · ' + state.headDim +
        ' dim. de cabezal · ' + fmtInt(state.seq) + ' tokens · lote ' + state.batch + ' · ' + state.dbytes + ' B';
    };

    var dtype = el('select');
    [['fp16 / bf16', 2], ['fp8', 1], ['int8', 1]].forEach(function (o) {
      var op = el('option', { value: o[1] }, [o[0]]); dtype.appendChild(op);
    });
    dtype.addEventListener('change', function () { state.dbytes = Number(dtype.value); state._render(); });

    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'seq', 'longitud de secuencia', 256, 131072, 256, fmtSeq),
      slider(state, 'batch', 'tamaño de lote', 1, 128, 1),
      slider(state, 'layers', 'capas', 1, 128, 1),
      slider(state, 'kvHeads', 'cabezales kv (GQA)', 1, 128, 1),
      slider(state, 'headDim', 'dim. del cabezal', 32, 256, 8),
      el('div', { class: 'lf-ctrl' }, [el('label', {}, ['dtype']), dtype])
    ]);

    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['CALCULADORA DE CACHÉ KV']), el('span', {}, ['arrastra las dimensiones'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La caché guarda una clave y un valor por token, por capa y por cabezal kv. Crece linealmente con la longitud de secuencia y el lote — por eso el contexto largo con lote alto es lo que llena la GPU, no los pesos.'])
    ]));
    state._render();
  }

  // ── gradient-descent: drag the learning rate, watch it converge or blow up ─
  function gradDescent(host) {
    var state = { lr: 0.1, steps: 12, x0: -2.6 };
    var W = 520, H = 220, PAD = 28;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function fx(x) { return x * x; }
    function px(x) { return PAD + (x + 3) / 6 * (W - 2 * PAD); }
    function py(y) { return H - PAD - (y / 9) * (H - 2 * PAD); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var d = '', i;
      for (i = 0; i <= 120; i++) { var x = -3 + 6 * i / 120; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(fx(x)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '2' }));
      svg.appendChild(svgEl('line', { x1: px(0), y1: PAD, x2: px(0), y2: H - PAD, stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      var xc = state.x0, diverged = false, pts = [], t;
      for (t = 0; t <= state.steps; t++) { pts.push(xc); xc = xc - state.lr * (2 * xc); if (Math.abs(xc) > 3.2) { diverged = true; break; } }
      var pd = '';
      pts.forEach(function (xi, idx) { pd += (idx ? 'L' : 'M') + px(xi).toFixed(1) + ' ' + py(fx(xi)).toFixed(1) + ' '; });
      svg.appendChild(svgEl('path', { d: pd, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
      pts.forEach(function (xi, idx) { svg.appendChild(svgEl('circle', { cx: px(xi), cy: py(fx(xi)), r: idx === pts.length - 1 ? '5' : '3', fill: 'var(--blueprint,#3553ff)' })); });
      var last = pts[pts.length - 1];
      var conv = !diverged && Math.abs(last) < 0.05;
      status.innerHTML = diverged ? 'divergió' : (conv ? 'convergió' : 'x = ' + esNum(last.toFixed(3)));
      meta.textContent = diverged ? 'lr demasiado grande: cada paso se pasa del mínimo y la pérdida explota'
        : 'pérdida final f(x) = ' + esNum(fx(last).toFixed(4)) + '  ·  ' + state.steps + ' pasos';
      formula.textContent = 'x ← x − lr · 2x   (pérdida f(x) = x²,  diverge cuando lr > 1)';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'lr', 'tasa de aprendizaje', 0.01, 1.2, 0.01),
      slider(state, 'steps', 'pasos', 1, 40, 1),
      slider(state, 'x0', 'x inicial', -2.9, 2.9, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['DESCENSO DE GRADIENTE']), el('span', {}, ['arrastra la tasa de aprendizaje'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:12px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Cada paso baja por la pendiente siguiendo el gradiente por la tasa de aprendizaje. Muy pequeña arrastra; demasiado grande se pasa y diverge. Entrenar es buscar la tasa intermedia.'])
    ]));
    state._render();
  }

  // ── softmax-temperature: divide the logits, reshape the distribution ───────
  function softmaxTemp(host, cfg) {
    var logits = (cfg && cfg.logits) || [3.1, 2.2, 1.5, 0.8, 0.1];
    var labels = (cfg && cfg.labels) || ['gato', 'perro', 'zorro', 'búho', 'alce'];
    var state = { T: 1.0 };
    var rows = el('div', {});
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var T = Math.max(0.05, state.T);
      var ex = logits.map(function (z) { return Math.exp(z / T); });
      var sum = ex.reduce(function (a, b) { return a + b; }, 0);
      var p = ex.map(function (e) { return e / sum; });
      var ent = -p.reduce(function (a, pi) { return a + (pi > 0 ? pi * Math.log2(pi) : 0); }, 0);
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      p.forEach(function (pi, i) {
        var bar = el('i'); bar.style.transform = 'scaleX(' + pi.toFixed(3) + ')';
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [
          el('label', {}, [labels[i], el('b', {}, [(pi * 100).toFixed(1) + '%'])]),
          el('div', { class: 'lf-bar' }, [bar])
        ]));
      });
      meta.textContent = 'entropía ' + ent.toFixed(2) + ' bits  ·  ' + (T < 0.6 ? 'afilada / confiada' : T > 1.6 ? 'plana / aleatoria' : 'balanceada');
      formula.textContent = 'softmax(zᵢ / T),  T = ' + T.toFixed(2) + '   ·   logits [' + logits.join(', ') + ']';
    };
    var grid = el('div', {}, [slider(state, 'T', 'temperatura', 0.1, 3.0, 0.05)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['TEMPERATURA DEL SOFTMAX']), el('span', {}, ['arrastra T'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [rows, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La temperatura divide los logits antes de la exponencial. Por debajo de 1 afila la distribución hacia el token superior; por encima de 1 la aplana hacia la uniforme. Con T→0 es argmax; con T→∞ es una moneda al aire.'])
    ]));
    state._render();
  }

  // ── bias-variance: slide model complexity across the U-shaped test error ───
  function biasVariance(host) {
    var state = { d: 6 };
    var W = 520, H = 230, PAD = 34, DMAX = 15;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    function train(d) { return 0.35 + 6.5 / (d + 0.6); }
    function test(d) { return 8.5 / (d + 0.6) + 0.16 * d + 0.35; }
    var best = 1, bv = 1e9, dd;
    for (dd = 1; dd <= DMAX; dd++) { if (test(dd) < bv) { bv = test(dd); best = dd; } }
    var YMAX = Math.max(test(1), train(1), test(DMAX)) + 0.5;
    function px(d) { return PAD + (d - 1) / (DMAX - 1) * (W - 2 * PAD); }
    function py(y) { return H - PAD - (y / YMAX) * (H - 2 * PAD); }
    function curve(fn, stroke) { var d = '', i; for (i = 0; i <= 80; i++) { var x = 1 + (DMAX - 1) * i / 80; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(fn(x)).toFixed(1) + ' '; } return svgEl('path', { d: d, fill: 'none', stroke: stroke, 'stroke-width': '2' }); }
    state._render = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: px(best), y1: PAD, x2: px(best), y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      svg.appendChild(curve(train, 'var(--ink-mute,#999)'));
      svg.appendChild(curve(test, 'var(--blueprint,#3553ff)'));
      svg.appendChild(svgEl('circle', { cx: px(state.d), cy: py(test(state.d)), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      svg.appendChild(svgEl('circle', { cx: px(state.d), cy: py(train(state.d)), r: '4', fill: 'var(--ink-mute,#999)' }));
      var region = state.d < best - 1 ? 'subajuste · sesgo alto' : state.d > best + 1 ? 'sobreajuste · varianza alta' : 'punto óptimo';
      status.innerHTML = region + ' <small>· grado ' + state.d + '</small>';
      meta.textContent = 'error de entrenamiento ' + train(state.d).toFixed(2) + '  ·  error de prueba ' + test(state.d).toFixed(2) + '  ·  mínimo de prueba en grado ' + best;
    };
    var grid = el('div', {}, [slider(state, 'd', 'complejidad del modelo (grado del polinomio)', 1, DMAX, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['SESGO – VARIANZA']), el('span', {}, ['arrastra la complejidad'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta])]),
      el('div', { class: 'lf-cap' }, ['Gris es el error de entrenamiento, azul el error de prueba. Los modelos simples pierden la señal (sesgo alto); los complejos ajustan el ruido (varianza alta). El error de prueba es su suma, mínimo donde las dos presiones se equilibran.'])
    ]));
    state._render();
  }

  // ── l2-regularization: raise lambda, watch every weight shrink ─────────────
  function regL2(host) {
    var base = [1.0, -0.8, 0.65, -0.5, 0.4, -0.3];
    var norm0 = Math.sqrt(base.reduce(function (a, x) { return a + x * x; }, 0));
    var state = { lam: 0 };
    var rows = el('div', { class: 'lf-grid' });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var lam = state.lam;
      var w = base.map(function (b) { return b / (1 + lam); });
      var norm = Math.sqrt(w.reduce(function (a, x) { return a + x * x; }, 0));
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      w.forEach(function (wi, i) {
        var bar = el('i'); bar.style.transform = 'scaleX(' + Math.abs(wi).toFixed(3) + ')';
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [
          el('label', {}, ['w' + (i + 1), el('b', {}, [wi.toFixed(2)])]),
          el('div', { class: 'lf-bar' }, [bar])
        ]));
      });
      var shrink = Math.round((1 - norm / norm0) * 100);
      status.innerHTML = '‖w‖ = ' + norm.toFixed(2) + ' <small>· ' + shrink + '% más pequeño</small>';
      meta.textContent = lam < 0.05 ? 'λ ≈ 0: pesos a plena fuerza, riesgo de sobreajuste'
        : lam > 5 ? 'λ grande: pesos aplastados hacia 0, el modelo se subajusta'
          : 'λ reduce cada peso hacia cero, cambiando ajuste por suavidad';
      formula.textContent = 'J(w) + λ‖w‖²   →   wᵢ ≈ wᵢ⁰ / (1 + λ),  λ = ' + lam.toFixed(2);
    };
    var grid = el('div', {}, [slider(state, 'lam', 'λ  (fuerza de regularización)', 0, 10, 0.1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['REGULARIZACIÓN L2']), el('span', {}, ['arrastra λ'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [rows, el('div', { style: 'margin-top:12px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['L2 suma la norma al cuadrado de los pesos a la pérdida. Subir λ jala cada coeficiente hacia cero y suaviza el modelo. Poco y se sobreajusta; mucho y olvida la señal.'])
    ]));
    state._render();
  }

  // ── lr-schedule: compare warmup, cosine, step, and exponential decay ───────
  function lrSchedule(host) {
    var N = 1000;
    var state = { sched: 'warmup-cosine', peak: 50, warmup: 10 };
    var W = 520, H = 210, PAD = 30;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function lrAt(step, peak) {
      var ws = state.warmup / 100 * N;
      if (state.sched === 'constant') return peak;
      if (state.sched === 'step') return peak * Math.pow(0.5, Math.floor(step / (N / 3)));
      if (state.sched === 'exponential') return peak * Math.exp(-3 * step / N);
      if (state.sched === 'cosine') return peak * 0.5 * (1 + Math.cos(Math.PI * step / N));
      if (step < ws) return peak * (step / Math.max(1, ws));
      var t = (step - ws) / (N - ws); return peak * 0.5 * (1 + Math.cos(Math.PI * t));
    }
    function px(s) { return PAD + s / N * (W - 2 * PAD); }
    function py(v, peak) { return H - PAD - (v / peak) * (H - 2 * PAD); }
    state._render = function () {
      var peak = state.peak / 100;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var d = '', i;
      for (i = 0; i <= 160; i++) { var s = N * i / 160; d += (i ? 'L' : 'M') + px(s).toFixed(1) + ' ' + py(lrAt(s, peak), peak).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      if (state.sched === 'warmup-cosine') { var wx = px(state.warmup / 100 * N); svg.appendChild(svgEl('line', { x1: wx, y1: PAD, x2: wx, y2: H - PAD, stroke: 'var(--rule-soft,#ddd)', 'stroke-width': '1', 'stroke-dasharray': '3 3' })); }
      meta.textContent = 'lr pico ' + peak.toFixed(3) + (state.sched === 'warmup-cosine' ? '  ·  warmup ' + state.warmup + '% de los pasos' : '') + '  ·  ' + N + ' pasos';
      formula.textContent = { constant: 'lr = peak', step: 'lr = peak · 0.5^⌊step / (N/3)⌋', exponential: 'lr = peak · e^(−3·step/N)', cosine: 'lr = peak · ½(1 + cos(π·step/N))', 'warmup-cosine': 'warmup lineal → decaimiento cosenoidal a 0' }[state.sched];
    };
    var sel = el('select');
    [['warmup + coseno', 'warmup-cosine'], ['coseno', 'cosine'], ['decaimiento por pasos', 'step'], ['exponencial', 'exponential'], ['constante', 'constant']].forEach(function (o) { sel.appendChild(el('option', { value: o[1] }, [o[0]])); });
    sel.value = state.sched;
    sel.addEventListener('change', function () { state.sched = sel.value; state._render(); });
    var grid = el('div', { class: 'lf-grid' }, [
      el('div', { class: 'lf-ctrl' }, [el('label', {}, ['esquema']), sel]),
      slider(state, 'peak', 'lr pico (×10⁻²)', 1, 100, 1),
      slider(state, 'warmup', 'warmup (% de pasos)', 0, 30, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['ESQUEMA DE LR']), el('span', {}, ['elige un esquema'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La tasa de aprendizaje rara vez se mantiene fija. Un warmup corto evita inestabilidades tempranas; luego el decaimiento cosenoidal o por pasos templla la tasa hacia cero para que el entrenamiento final se asiente en un buen mínimo.'])
    ]));
    state._render();
  }

  // ── sampling-decoder: temperature, then top-k, then top-p, over the logits ─
  function samplingDecoder(host, cfg) {
    var logits = (cfg && cfg.logits) || [4.2, 3.6, 3.1, 2.5, 2.0, 1.4, 0.9, 0.4, -0.2, -0.9];
    var labels = (cfg && cfg.labels) || ['el', 'la', 'un', 'este', 'ese', 'uno', 'algunos', 'mi', 'nuestro', 'su'];
    var state = { T: 0.8, k: 5, p: 0.9 };
    var rows = el('div', {});
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    state._render = function () {
      var T = Math.max(0.05, state.T);
      var ex = logits.map(function (z) { return Math.exp(z / T); });
      var sum = ex.reduce(function (a, b) { return a + b; }, 0);
      var probs = ex.map(function (e) { return e / sum; });
      var idx = probs.map(function (p, i) { return i; }).sort(function (a, b) { return probs[b] - probs[a]; });
      var keep = {};
      var kLim = state.k === 0 ? probs.length : state.k;
      var cum = 0, kept = 0;
      idx.forEach(function (i, rank) {
        if (rank < kLim && (cum < state.p || kept === 0)) { keep[i] = true; cum += probs[i]; kept++; }
      });
      var kSum = idx.reduce(function (a, i) { return a + (keep[i] ? probs[i] : 0); }, 0);
      while (rows.firstChild) rows.removeChild(rows.firstChild);
      idx.forEach(function (i) {
        var on = !!keep[i];
        var renorm = on ? probs[i] / kSum : 0;
        var bar = el('i'); bar.style.transform = 'scaleX(' + renorm.toFixed(3) + ')';
        if (!on) bar.style.background = 'var(--rule-soft,#ccc)';
        var lab = el('label', {}, [labels[i] + (on ? '' : ' ·'), el('b', {}, [on ? (renorm * 100).toFixed(1) + '%' : 'cortado'])]);
        if (!on) lab.style.opacity = '0.45';
        rows.appendChild(el('div', { class: 'lf-ctrl' }, [lab, el('div', { class: 'lf-bar' }, [bar])]));
      });
      meta.textContent = kept + ' de ' + probs.length + ' tokens sobreviven  ·  ' + (T < 0.5 ? 'T baja: casi greedy' : T > 1.2 ? 'T alta: salvaje' : 'balanceado');
      formula.textContent = 'softmax(z / T) → conserva el top-' + (state.k === 0 ? '∞' : state.k) + ' → conserva el conjunto más pequeño con acumulado ≥ ' + state.p.toFixed(2) + ' → renormaliza';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'T', 'temperatura', 0.1, 2.0, 0.05),
      slider(state, 'k', 'top-k (0 = desactivado)', 0, 10, 1),
      slider(state, 'p', 'top-p (núcleo)', 0.1, 1.0, 0.05)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['DECODIFICADOR DE MUESTREO']), el('span', {}, ['temperatura → top-k → top-p'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [rows, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La decodificación corre tres filtros en orden. La temperatura remodela la distribución, el top-k limita el número de candidatos y el top-p conserva el conjunto más pequeño que cubre la probabilidad p. Lo que sobrevive se renormaliza y se muestrea.'])
    ]));
    state._render();
  }

  // ── scaling-laws: Chinchilla loss and the 20-tokens-per-parameter rule ─────
  function scalingLaws(host) {
    var state = { logN: 9, logD: 10.3 };
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M', 'B', 'T', 'P']; var i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return x.toFixed(x < 10 ? 1 : 0) + u[i]; }
    state._render = function () {
      var N = Math.pow(10, state.logN), D = Math.pow(10, state.logD);
      var L = 1.69 + 406.4 / Math.pow(N, 0.34) + 410.7 / Math.pow(D, 0.28);
      var C = 6 * N * D;
      var ratio = D / N;
      num.innerHTML = L.toFixed(3) + ' <small>pérdida</small>';
      var pct = Math.max(2, Math.min(100, (ratio / 20) * 50));
      bar.style.transform = 'scaleX(' + (pct / 100) + ')';
      barWrap.classList.toggle('over', ratio > 30 || ratio < 12);
      meta.textContent = human(ratio) + ' tokens/parámetro  ·  ' + (ratio < 12 ? 'subentrenado: demasiados pocos tokens' : ratio > 30 ? 'sobreentrenado: gástalos en parámetros' : 'cerca de lo óptimo para Chinchilla (~20)');
      formula.textContent = 'N = ' + human(N) + ' parámetros · D = ' + human(D) + ' tokens · cómputo 6ND ≈ ' + human(C) + ' FLOPs';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'logN', 'parámetros (10^x)', 7, 12, 0.1),
      slider(state, 'logD', 'tokens (10^x)', 9, 13, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['LEYES DE ESCALADO']), el('span', {}, ['arrastra parámetros y tokens'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['El ajuste de Chinchilla predice la pérdida a partir de parámetros y tokens. Con un presupuesto de cómputo fijo, la pérdida es mínima cerca de 20 tokens por parámetro. La mayoría de los primeros modelos grandes estaban mal entrenados: demasiados parámetros, demasiados pocos tokens.'])
    ]));
    state._render();
  }

  // ── quantization: bits per weight against model size and precision ─────────
  function quantization(host) {
    var state = { logN: 9.85, bits: 16 };
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var GB = 1e9;
    function human(x) { var u = ['', 'K', 'M', 'B', 'T']; var i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return x.toFixed(x < 10 ? 1 : 0) + u[i]; }
    state._render = function () {
      var N = Math.pow(10, state.logN);
      var bytesFp32 = N * 4;
      var bytes = N * state.bits / 8;
      var gb = bytes / GB;
      num.innerHTML = gb.toFixed(gb < 10 ? 2 : 1) + ' <small>GB</small>';
      bar.style.transform = 'scaleX(' + Math.min(1, state.bits / 32) + ')';
      var levels = Math.pow(2, state.bits);
      var err = state.bits >= 16 ? 'insignificante' : state.bits >= 8 ? '< 1% de caída de perplejidad' : state.bits >= 4 ? 'pequeño con buenos esquemas (GPTQ/AWQ)' : 'grande: exige cuidado';
      meta.textContent = Math.round((1 - bytes / bytesFp32) * 100) + '% más pequeño que fp32  ·  error de cuantización: ' + err;
      formula.textContent = human(N) + ' parámetros · ' + state.bits + ' bits = ' + (state.bits >= 16 ? '2^' + state.bits : human(levels)) + ' niveles por peso';
    };
    var sel = el('select');
    [['fp32 (32-bit)', 32], ['fp16 / bf16 (16-bit)', 16], ['int8 (8-bit)', 8], ['int4 (4-bit)', 4], ['int2 (2-bit)', 2]].forEach(function (o) { sel.appendChild(el('option', { value: o[1] }, [o[0]])); });
    sel.value = state.bits;
    sel.addEventListener('change', function () { state.bits = Number(sel.value); state._render(); });
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'logN', 'parámetros (10^x)', 8, 12, 0.05),
      el('div', { class: 'lf-ctrl' }, [el('label', {}, ['precisión']), sel])
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['CUANTIZACIÓN']), el('span', {}, ['elige la precisión'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Cada peso cuesta su cantidad de bits en almacenamiento. Reducir los bits a la mitad reduce a la mitad la memoria y casi duplica el rendimiento, mientras crece la precisión perdida. 8 bits es casi gratis; 4 bits exige esquemas cuidados; por debajo, la exactitud cae.'])
    ]));
    state._render();
  }

  // ── rope-explorer: rotary frequencies across position and dimension ────────
  function ropeExplorer(host) {
    var state = { pos: 16, logBase: 4 };
    var W = 520, H = 220, PAD = 28, D = 64, SEQ = 64;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    var dims = [0, 8, 24, 56];
    function px(s) { return PAD + s / SEQ * (W - 2 * PAD); }
    function py(v) { return H - PAD - (v + 1) / 2 * (H - 2 * PAD); }
    state._render = function () {
      var base = Math.pow(10, state.logBase);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('line', { x1: PAD, y1: py(0), x2: W - PAD, y2: py(0), stroke: 'var(--rule-soft,#eee)', 'stroke-width': '1' }));
      dims.forEach(function (di, j) {
        var freq = 1 / Math.pow(base, di / D);
        var d = '', i;
        for (i = 0; i <= 160; i++) { var s = SEQ * i / 160; d += (i ? 'L' : 'M') + px(s).toFixed(1) + ' ' + py(Math.sin(s * freq)).toFixed(1) + ' '; }
        var op = (1 - j * 0.2).toFixed(2);
        svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '1.6', opacity: op }));
      });
      var mx = px(state.pos);
      svg.appendChild(svgEl('line', { x1: mx, y1: PAD, x2: mx, y2: H - PAD, stroke: 'var(--ink-mute,#999)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
      meta.textContent = 'posición ' + state.pos + '  ·  base ' + Math.round(base).toLocaleString('en-US') + '  ·  4 de ' + D + ' pares de dimensiones mostrados (oscuro = dim. baja, rápida)';
      formula.textContent = 'θ(pos, i) = pos / base^(2i/d)   ·   las dimensiones bajas rotan rápido, las altas lento';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'pos', 'posición del token', 0, SEQ, 1),
      slider(state, 'logBase', 'base (10^x)', 2, 5, 0.1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['POSICIÓN ROTARIA']), el('span', {}, ['arrastra posición y base'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['RoPE rota cada par de dimensiones por un ángulo que crece con la posición. Las dimensiones bajas usan frecuencias altas (rotan rápido, codifican el orden cercano); las altas usan frecuencias bajas (rotan lento, codifican distancias largas). Subir la base estira todos los longitudes de onda y extiende el contexto útil.'])
    ]));
    state._render();
  }

  // ── lora-params: rank against trainable fraction of a weight matrix ────────
  function loraParams(host) {
    var state = { d: 4096, r: 8, layers: 32 };
    var num = el('span', { class: 'lf-num' });
    var bar = el('i');
    var barWrap = el('div', { class: 'lf-bar' }, [bar]);
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M', 'B']; var i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return x.toFixed(x < 10 ? 2 : 1) + u[i]; }
    state._render = function () {
      var mats = 2 * state.layers; // q and v projections per layer
      var full = mats * state.d * state.d;
      var lora = mats * 2 * state.d * state.r;
      var frac = lora / full * 100;
      num.innerHTML = frac.toFixed(frac < 1 ? 3 : 2) + ' <small>% entrenables</small>';
      bar.style.transform = 'scaleX(' + Math.min(1, frac * 0.08) + ')';
      meta.textContent = human(lora) + ' entrenables de ' + human(full) + ' congelados  ·  ' + Math.round(full / lora) + '× menos gradientes que almacenar';
      formula.textContent = 'ΔW = B·A,  A∈ℝ^{r×d}, B∈ℝ^{d×r}  →  2·d·r per matrix vs d²  =  2r/d = ' + (2 * state.r / state.d * 100).toFixed(3) + '%';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'd', 'dim. del modelo d', 512, 8192, 128),
      slider(state, 'r', 'rango LoRA r', 1, 128, 1),
      slider(state, 'layers', 'capas (q y v)', 1, 96, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['RANGO LORA']), el('span', {}, ['arrastra el rango'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, barWrap, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['LoRA congela la matriz de pesos d×d y entrena una actualización de bajo rango B·A con solo 2·d·r parámetros. La fracción entrenable es 2r/d, así que un rango de 8 en un modelo de 4096 dimensiones entrena menos del uno por ciento de los pesos conservando la mayor parte de la calidad.'])
    ]));
    state._render();
  }

  // ── precision-recall-threshold: slide the cutoff, watch P, R, F1 trade ─────
  function precisionRecall(host) {
    var state = { thr: 0.5 };
    var muP = 0.64, muN = 0.36, sd = 0.13, Npos = 100, Nneg = 100;
    var W = 520, H = 210, PAD = 28;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var status = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function erf(x) { var s = x < 0 ? -1 : 1; x = Math.abs(x); var t = 1 / (1 + 0.3275911 * x); var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
    function cdf(x, mu) { return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2))); }
    function gauss(x, mu) { return Math.exp(-0.5 * Math.pow((x - mu) / sd, 2)); }
    function px(x) { return PAD + x * (W - 2 * PAD); }
    function py(v) { return H - PAD - v * (H - 2 * PAD); }
    state._render = function () {
      var tp = Npos * (1 - cdf(state.thr, muP));
      var fp = Nneg * (1 - cdf(state.thr, muN));
      var fn = Npos - tp;
      var prec = tp / (tp + fp || 1), rec = tp / (tp + fn || 1);
      var f1 = 2 * prec * rec / ((prec + rec) || 1);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      [{ mu: muN, st: 'var(--ink-mute,#999)' }, { mu: muP, st: 'var(--blueprint,#3553ff)' }].forEach(function (g) {
        var d = '', i; for (i = 0; i <= 120; i++) { var x = i / 120; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(gauss(x, g.mu)).toFixed(1) + ' '; }
        svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: g.st, 'stroke-width': '2' }));
      });
      var tx = px(state.thr);
      svg.appendChild(svgEl('line', { x1: tx, y1: PAD, x2: tx, y2: H - PAD, stroke: 'var(--warn,#b8870f)', 'stroke-width': '1.5' }));
      status.innerHTML = 'F1 = ' + f1.toFixed(3);
      meta.textContent = 'precisión ' + prec.toFixed(2) + '  ·  recall ' + rec.toFixed(2) + '  ·  TP ' + Math.round(tp) + ' · FP ' + Math.round(fp) + ' · FN ' + Math.round(fn);
      formula.textContent = 'predice positivo cuando la puntuación ≥ ' + state.thr.toFixed(2) + '   ·   súbela para ganar precisión, bájala para ganar recall';
    };
    var grid = el('div', {}, [slider(state, 'thr', 'umbral de decisión', 0.02, 0.98, 0.01)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PRECISIÓN / RECALL']), el('span', {}, ['arrastra el umbral'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [status]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Gris es la clase negativa, azul la positiva; la línea naranja es el umbral. Muévelo a la derecha y predecirás positivo con menos frecuencia: la precisión sube, el recall baja. F1 es su media armónica, máxima donde las dos curvas se cruzan.'])
    ]));
    state._render();
  }

  // ── cross-entropy-loss: the price of being confident and wrong ─────────────
  function crossEntropy(host) {
    var state = { p: 0.5 };
    var W = 520, H = 200, PAD = 30, LMAX = 5;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function px(p) { return PAD + p * (W - 2 * PAD); }
    function py(l) { return H - PAD - Math.min(l, LMAX) / LMAX * (H - 2 * PAD); }
    state._render = function () {
      var p = Math.max(0.001, state.p);
      var loss = -Math.log(p);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var d = '', i; for (i = 0; i <= 140; i++) { var x = 0.007 + (1 - 0.007) * i / 140; d += (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(-Math.log(x)).toFixed(1) + ' '; }
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--blueprint,#3553ff)', 'stroke-width': '2' }));
      svg.appendChild(svgEl('circle', { cx: px(p), cy: py(loss), r: '5', fill: 'var(--blueprint,#3553ff)' }));
      num.innerHTML = loss.toFixed(3) + ' <small>nats</small>';
      meta.textContent = p > 0.9 ? 'confiado y correcto: pérdida cercana a cero' : p < 0.1 ? 'confiado y equivocado: la pérdida explota' : 'incierto: pérdida moderada';
      formula.textContent = 'pérdida = −log(p_true),  p = ' + p.toFixed(3) + '   ·   p→1 da 0, p→0 da ∞';
    };
    var grid = el('div', {}, [slider(state, 'p', 'probabilidad en la clase verdadera', 0.01, 1.0, 0.01)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['PÉRDIDA DE ENTROPÍA CRUZADA']), el('span', {}, ['arrastra la probabilidad'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['La entropía cruzada cobra el −log de la probabilidad que el modelo puso en la respuesta correcta. Acertar con confianza no cuesta casi nada; equivocarse con confianza cuesta una fortuna. Esa asimetría es la que empuja al modelo a estar calibrado, no solo a acertar.'])
    ]));
    state._render();
  }

  // ── cosine-similarity: the angle is the similarity ─────────────────────────
  function cosineSim(host) {
    var state = { deg: 40 };
    var W = 300, H = 240, CX = 60, CY = 150, R = 110;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    function vec(x2, y2, st) { return svgEl('line', { x1: CX, y1: CY, x2: x2, y2: y2, stroke: st, 'stroke-width': '2.5' }); }
    state._render = function () {
      var rad = state.deg * Math.PI / 180;
      var cos = Math.cos(rad);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('path', { d: 'M ' + (CX + 30) + ' ' + CY + ' A 30 30 0 0 0 ' + (CX + 30 * cos) + ' ' + (CY - 30 * Math.sin(rad)), fill: 'none', stroke: 'var(--rule-soft,#ccc)', 'stroke-width': '1.5' }));
      svg.appendChild(vec(CX + R, CY, 'var(--ink-mute,#999)'));
      svg.appendChild(vec(CX + R * cos, CY - R * Math.sin(rad), 'var(--blueprint,#3553ff)'));
      num.innerHTML = cos.toFixed(3) + ' <small>cos θ</small>';
      meta.textContent = state.deg + '°  ·  ' + (cos > 0.7 ? 'similares' : cos > 0.1 ? 'poco relacionados' : cos > -0.1 ? 'no relacionados (ortogonales)' : 'opuestos');
    };
    var grid = el('div', {}, [slider(state, 'deg', 'ángulo entre vectores', 0, 180, 1)]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['SIMILITUD COSENO']), el('span', {}, ['arrastra el ángulo'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta])]),
      el('div', { class: 'lf-cap' }, ['Los embeddings se comparan por ángulo, no por distancia. El coseno es 1 cuando dos vectores apuntan igual, 0 cuando son ortogonales (no relacionados) y negativo cuando se oponen. La magnitud desaparece, así que un documento largo y una consulta corta pueden coincidir.'])
    ]));
    state._render();
  }

  // ── tokenizer-tradeoff: vocabulary size against tokens and table cost ──────
  function tokenizerTradeoff(host) {
    var state = { logV: 15, dim: 768 };
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M', 'B']; var i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return x.toFixed(x < 10 ? 1 : 0) + u[i]; }
    state._render = function () {
      var vocab = Math.pow(2, state.logV);
      var tpw = Math.max(1.0, 1 + 6 / (state.logV - 5));
      var docWords = 1000;
      var seq = Math.round(docWords * tpw);
      var emb = vocab * state.dim;
      num.innerHTML = human(emb) + ' <small>params de embeddings</small>';
      meta.textContent = tpw.toFixed(2) + ' tokens/palabra  ·  un documento de ' + docWords + ' palabras ≈ ' + seq + ' tokens';
      formula.textContent = 'vocab ' + human(vocab) + ' × dim ' + state.dim + ' = tabla de embeddings  ·  vocabulario más grande → menos tokens, tabla más grande';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'logV', 'vocabulario (2^x)', 8, 18, 1),
      slider(state, 'dim', 'dim. de embeddings', 128, 4096, 128)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['COMPROMISO DEL TOKENIZADOR']), el('span', {}, ['arrastra el tamaño del vocabulario'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Un vocabulario más grande divide el texto en menos tokens, así que las secuencias son más cortas y más baratas de atender. Pero las tablas de embeddings y de salida crecen con el tamaño del vocabulario, así que la ganancia se paga en parámetros. Los tokenizadores reales se ubican donde las dos presiones se equilibran, entre 32K y 128K.'])
    ]));
    state._render();
  }

  // ── rag-chunking: chunk size and overlap against count and context ─────────
  function ragChunking(host) {
    var state = { chunk: 512, overlap: 64, topk: 5 };
    var corpus = 100000;
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });
    function human(x) { var u = ['', 'K', 'M']; var i = 0; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; } return x.toFixed(x < 10 ? 1 : 0) + u[i]; }
    state._render = function () {
      var ov = Math.min(state.overlap, state.chunk - 16);
      var stride = state.chunk - ov;
      var nChunks = Math.ceil((corpus - ov) / stride);
      var ctx = state.topk * state.chunk;
      num.innerHTML = fmtInt(nChunks) + ' <small>fragmentos</small>';
      meta.textContent = 'la recuperación top-' + state.topk + ' alimenta ' + fmtInt(ctx) + ' tokens al prompt  ·  ' + human(nChunks) + ' vectores por almacenar';
      formula.textContent = 'fragmentos = ⌈(corpus − solapamiento) / (fragmento − solapamiento)⌉  ·  corpus = ' + human(corpus) + ' tokens';
    };
    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'chunk', 'tamaño de fragmento (tokens)', 64, 2048, 32),
      slider(state, 'overlap', 'solapamiento (tokens)', 0, 256, 8),
      slider(state, 'topk', 'top-k recuperados', 1, 20, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['FRAGMENTACIÓN RAG']), el('span', {}, ['arrastra fragmento y k'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [num, meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Los fragmentos pequeños señalan con precisión el pasaje relevante, pero fragmentan el contexto y multiplican los vectores a indexar. Los grandes mantienen el contexto entero pero diluyen cada coincidencia y disparan los tokens que entran al prompt. El solapamiento suaviza las fronteras a costa de más fragmentos.'])
    ]));
    state._render();
  }

  // Interactive widgets defined here. Animated figures live in figures.js and
  // are reached through window.AIFS_FIGURES (same fenced-block syntax).
  var FIGS = {
    'kv-cache-sizer': kvCache,
    'gradient-descent': gradDescent,
    'softmax-temperature': softmaxTemp,
    'bias-variance': biasVariance,
    'l2-regularization': regL2,
    'lr-schedule': lrSchedule,
    'sampling-decoder': samplingDecoder,
    'scaling-laws': scalingLaws,
    'quantization': quantization,
    'rope-explorer': ropeExplorer,
    'lora-params': loraParams,
    'precision-recall-threshold': precisionRecall,
    'cross-entropy-loss': crossEntropy,
    'cosine-similarity': cosineSim,
    'tokenizer-tradeoff': tokenizerTradeoff,
    'rag-chunking': ragChunking
  };

  function mountLessonFigures(root) {
    ensureStyles();
    (root || document).querySelectorAll('.lesson-figure[data-figure]').forEach(function (host) {
      if (host.dataset.lfMounted) return;
      var parts = (host.dataset.figure || '').trim().split(/\s+/);
      var name = parts[0];
      var cfg = {};
      var rest = host.dataset.figure.trim().slice(name.length).trim();
      if (rest) { try { cfg = JSON.parse(rest); } catch (e) {} }

      var figure = FIGS[name];
      try {
        if (!figure) {
          host.setAttribute('data-figure-missing', 'true');
          return; // unknown figure; leave the empty host out
        }
        host.removeAttribute('data-figure-missing');
        host.setAttribute('aria-busy', 'true');
        var dispose = figure(host, cfg);
        if (typeof dispose === 'function') registerDisposer(host, dispose);
        ensureControlAccessibility(host);
        ensureSvgAccessibility(host);
        if (host.querySelector('svg')) host.classList.add('lf-animated');
        attachSmilController(host);
        installExpand(host);
        adoptCard(host);
        ensureTextFit(host);
        host.dataset.lfMounted = '1';
        host.removeAttribute('aria-busy');
      } catch (e) {
        disposeHost(host);
        while (host.firstChild) host.removeChild(host.firstChild);
        host.removeAttribute('aria-busy');
        console.warn('lesson figure "' + name + '" failed:', e);
      }
    });
  }

  // Register more widgets from external module files (figures-<topic>.js).
  // Modules load after this file and call LF.register({ 'name': fn, ... }).
  function register(obj) { for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) FIGS[k] = obj[k]; }

  var providerPromises = Object.create(null);

  function requiredProviders(root) {
    var needed = Object.create(null);
    var map = window.AIFS_FIGURE_PROVIDERS || {};
    var order = window.AIFS_FIGURE_PROVIDER_ORDER || [];
    var hosts = (root || document).querySelectorAll('.lesson-figure[data-figure]');
    for (var i = 0; i < hosts.length; i++) {
      var name = (hosts[i].dataset.figure || '').trim().split(/\s+/)[0];
      var providers = map[name] || [];
      for (var j = 0; j < providers.length; j++) needed[providers[j]] = true;
    }
    return order.filter(function (provider) { return !!needed[provider]; });
  }

  function loadProvider(provider) {
    if (providerPromises[provider]) return providerPromises[provider];
    providerPromises[provider] = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      var versions = window.AIFS_FIGURE_PROVIDER_VERSIONS || {};
      var version = versions[provider] || '';
      script.src = provider + (version ? '?v=' + encodeURIComponent(version) : '');
      script.async = false;
      script.setAttribute('data-figure-provider', provider);
      script.onload = function () { resolve(provider); };
      script.onerror = function () {
        delete providerPromises[provider];
        reject(new Error('Figure provider failed to load: ' + provider));
      };
      document.head.appendChild(script);
    });
    return providerPromises[provider];
  }

  function loadFigureProviders(root) {
    var providers = requiredProviders(root);
    return providers.reduce(function (chain, provider) {
      return chain.then(function () {
        return loadProvider(provider).catch(function (error) {
          console.warn(error.message);
          return null;
        });
      });
    }, Promise.resolve()).then(function () { return providers; });
  }

  window.mountLessonFigures = mountLessonFigures;
  window.LESSON_FIGURES = FIGS;
  window.AIFS_loadFigureProviders = loadFigureProviders;
  window.AIFSFigureRuntime = {
    autoplay: autoplay,
    registerDisposer: registerDisposer,
    addMotionController: addMotionController,
    disposeHost: disposeHost,
    disposeRoot: disposeRoot,
    requiredProviders: requiredProviders
  };
  // Shared toolkit for figure module files. Vanilla, no deps, theme via CSS vars.
  window.LF = {
    el: el, svgEl: svgEl, slider: slider, select: select,
    fmtInt: fmtInt, fmtSeq: fmtSeq, clamp: clamp, lerp: lerp, raf: raf,
    uid: uid, motion: MOTION, smil: smil,
    textWidth: textWidth, wrapText: wrapText, hold: hold,
    autoplay: autoplay, registerDisposer: registerDisposer, addMotionController: addMotionController,
    register: register
  };
})();
