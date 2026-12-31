# El kit LF y dos ejemplos completos

El entorno del curso pone un objeto en la página: `window.LF`. Los módulos de figura lo usan para construir nodos DOM y SVG, para hacer controles y para registrar figuras por nombre. Este archivo lista cada función, la secuencia de montaje y dos módulos completos. La última sección tiene una pequeña página de vista previa para trabajar fuera del sitio del curso.

## Funciones en `window.LF`

| Función | Qué hace |
|---|---|
| `LF.el(tag, attrs, kids)` | Hace un elemento HTML. La clave `class` fija `className`. La clave `html` fija `innerHTML`. Una cadena en `kids` se convierte en un nodo de texto. |
| `LF.svgEl(tag, attrs, kids)` | Hace un elemento SVG. Para un elemento de animación sin `repeatCount`, añade `repeatCount="1"` y `fill="freeze"`. Un bucle que también tiene `fill="freeze"` cambia para reproducirse una vez. Un bucle de `<animate>` sobre un atributo de geometría también cambia para reproducirse una vez. |
| `LF.smil(tag, attrs, kids)` | Lo mismo que `LF.svgEl`. Úsalo para dejar claro que un nodo es una animación. |
| `LF.slider(state, key, label, min, max, step, fmt)` | Hace un campo de rango con etiqueta. Al introducir un valor pone `state[key]` en un número, actualiza el texto del valor y `aria-valuetext`, y llama a `state._render()`. `fmt` da formato al valor mostrado. |
| `LF.select(state, key, label, options)` | Hace un select con etiqueta. `options` es una lista de pares `[text, value]`. Al cambiar pone `state[key]` en el valor de cadena y llama a `state._render()`. |
| `LF.register(map)` | Añade cada par `name: function` al registro. Una llamada posterior con el mismo nombre sustituye a la función anterior. |
| `LF.uid(prefix)` | Devuelve un id nuevo como `lf-3`. Llámalo una vez por figura, fuera de la función de pintado. |
| `LF.clamp(x, lo, hi)` y `LF.lerp(a, b, t)` | Ayudantes numéricos pequeños. |
| `LF.fmtInt(n)` y `LF.fmtSeq(n)` | Dan formato a `12345` como `12,345`, y a `8192` como `8K`. |
| `LF.textWidth(text, size, serif)` | Devuelve el ancho de una etiqueta en unidades del viewBox: 0.6 x size por carácter para mono, 0.54 para serif. Dimensiona una caja como este ancho más 16. |
| `LF.wrapText(text, size, width, serif)` | Devuelve la etiqueta como una lista de líneas. Cada línea cabe en `width`, salvo una sola palabra más ancha que `width`: esa palabra se queda entera en su propia línea, así que ensancha la caja para ella. Dibuja un `<text>` por línea. |
| `LF.hold(node, begin)` | Oculta un elemento móvil hasta que su movimiento empieza en `begin` segundos, y después lo muestra. Úsalo en cada punto, token o paquete cuyo `animateMotion` tenga un `begin` retardado. Sin él, el elemento móvil se queda en el origen del SVG. |
| `LF.motion` | Los valores de movimiento `feedback` 180ms, `enter` 220ms, `press` 160ms y las dos curvas de suavizado. |
| `LF.autoplay`, `LF.raf` | Ayudantes de animación por script para figuras antiguas. No los uses en figuras nuevas. Usa SMIL. |
| `LF.registerDisposer(host, fn)` | Añade una función de limpieza que se ejecuta cuando la lección desmonta el host. |

## La función de figura

Una función de figura tiene la firma `function (host, cfg)`.

- `host` es el elemento `div.lesson-figure`. Añádele una tarjeta `.lf`.
- `cfg` es el objeto JSON que va después del nombre en el cerco. Es `{}` cuando el cerco no tiene JSON o el JSON es malo.
- La función puede devolver una función de liberación. El entorno la llama cuando cambia la lección.
- Para cambiar el tiempo del fotograma estático, pon `host.setAttribute('data-static-time', '3.2')` antes de que se monte el SVG.

## El contrato de pintado del deslizador

`LF.slider` y `LF.select` envuelven `state._render` la primera vez que los llamas. El envoltorio guarda los nodos SVG viejos y copia los atributos nuevos sobre ellos. Así las transiciones CSS corren entre dos pintados. De aquí salen tres reglas.

1. Define `state._render` antes de la primera llamada a un control. Una función de pintado que definas después no queda envuelta, y cada pintado sustituye los nodos.
2. En `state._render`, quita cada hijo SVG y añade hijos nuevos en el mismo orden cada vez. El envoltorio empareja nodos viejos y nuevos por posición y etiqueta.
3. Dale a cada nodo todos sus atributos en cada pintado. El envoltorio quita cualquier atributo que el nodo nuevo no tiene. Esto incluye un id que el entorno añadió.

## Secuencia de montaje

1. El analizador de Markdown convierte un cerco `figure` en `<div class="lesson-figure" data-figure="name {json}">`.
2. La construcción del sitio lee cada nombre de cerco. Busca el nombre entre comillas en cada módulo `figures*.js` y escribe un manifiesto de proveedores. Un nombre que ningún archivo contiene detiene la construcción con `Figure IDs have no provider`.
3. La página de la lección carga los proveedores que necesitan sus figuras, en el orden fijo, uno tras otro.
4. `mountLessonFigures` encuentra cada host que no está montado. Llama a la función de figura dentro de un bloque `try`.
5. Añade las etiquetas de control que faltan, un título y una descripción SVG que falten, y `role="img"`.
6. Si el host contiene un SVG, añade la clase `lf-animated`.
7. Si el SVG tiene elementos de animación, añade el botón Pause. Si alguna animación se reproduce una vez, añade el botón Replay.
8. Vigila el movimiento reducido, la impresión, la visibilidad de la pestaña y la posición en la ventana. Un IntersectionObserver con un umbral de 0.02 pausa las figuras que no están en pantalla.

## Ejemplo 1: widget con deslizador

Este módulo registra `context-budget`. Obedece todas las reglas de widget. Es ES5 y define la función de pintado antes de los deslizadores. Crea los ids una vez, quita y añade hijos en cada pintado, y dibuja las barras por longitud.

````markdown
```figure
context-budget {"windowK": 64}
```
````

```js
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl, slider = LF.slider;
  var INK = 'var(--ink,#1a1a1a)', MUTE = 'var(--ink-mute,#7a7a78)';
  var BP = 'var(--blueprint,#3553ff)', WARN = 'var(--warn,#b8870f)';
  var RULE = 'var(--rule-soft,rgba(26,26,26,0.16))';

  function contextBudget(host, cfg) {
    var WINDOW = (cfg && cfg.windowK) || 128;
    var state = { prompt: 24, reserve: 8 };
    var W = 520, H = 120, X0 = 20, BAR = 480, Y = 56;
    var titleId = LF.uid('lf-context-budget-title');
    var descId = LF.uid('lf-context-budget-desc');
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-labelledby': titleId + ' ' + descId });
    var num = el('span', { class: 'lf-num' });
    var meta = el('div', { class: 'lf-meta' });
    var formula = el('div', { class: 'lf-formula' });

    function bar(from, len, color) {
      var start = Math.min(from, WINDOW);
      var size = Math.max(0, Math.min(len, WINDOW - start));
      var x = X0 + start / WINDOW * BAR;
      var w = size / WINDOW * BAR;
      return svgEl('path', { d: 'M' + x.toFixed(1) + ' ' + Y + 'h' + w.toFixed(1), stroke: color, 'stroke-width': '18', fill: 'none' });
    }
    function label(x, y, s, fill, anchor) {
      return svgEl('text', { x: x, y: y, 'text-anchor': anchor, 'font-family': 'var(--font-mono,monospace)', 'font-size': '14', fill: fill }, [document.createTextNode(s)]);
    }

    state._render = function () {
      var free = WINDOW - state.prompt - state.reserve;
      var over = free < 0;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('title', { id: titleId }, [document.createTextNode('Context window budget')]));
      svg.appendChild(svgEl('desc', { id: descId }, [document.createTextNode('A prompt of ' + state.prompt + 'K tokens and an output reserve of ' + state.reserve + 'K tokens inside a ' + WINDOW + 'K window.')]));
      svg.appendChild(bar(0, WINDOW, RULE));
      svg.appendChild(bar(0, state.prompt, BP));
      svg.appendChild(bar(state.prompt, state.reserve, over ? WARN : MUTE));
      svg.appendChild(label(X0, 34, 'prompt ' + state.prompt + 'K', BP, 'start'));
      svg.appendChild(label(X0 + BAR, 34, 'window ' + WINDOW + 'K', MUTE, 'end'));
      svg.appendChild(label(X0, 94, over ? 'over the window by ' + (-free) + 'K' : free + 'K free for history and tools', over ? WARN : INK, 'start'));
      num.innerHTML = Math.max(0, free) + ' <small>K tokens free</small>';
      meta.textContent = over ? 'the request does not fit: cut the prompt or the reserve' : Math.round(free / WINDOW * 100) + '% of the window is free';
      formula.textContent = 'free = window - prompt - reserve = ' + WINDOW + ' - ' + state.prompt + ' - ' + state.reserve;
    };

    var grid = el('div', { class: 'lf-grid' }, [
      slider(state, 'prompt', 'prompt (K tokens)', 1, 64, 1),
      slider(state, 'reserve', 'output reserve (K tokens)', 1, 32, 1)
    ]);
    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['CONTEXT BUDGET']), el('span', {}, ['drag the prompt size'])]),
      el('div', { class: 'lf-body' }, [grid, el('div', { class: 'lf-out' }, [svg, el('div', { style: 'margin-top:10px' }, [num]), meta, formula])]),
      el('div', { class: 'lf-cap' }, ['Blue is the prompt and grey is the space kept for the answer. The rest of the window holds history and tool results. When the two parts do not fit in the window, the reserve turns amber and the line under the bar gives the overflow.'])
    ]));
    state._render();
  }

  LF.register({ 'context-budget': contextBudget });
})();
```

Qué mirar al probarlo:

- Mueve el deslizador del prompt a 64 y el del reserve a 32. El número muestra 0 y la línea bajo la barra da el desbordamiento.
- Mueve los dos deslizadores a 1. El número muestra 62 con una ventana de 64K.
- Después de cada movimiento, el id del `desc` sigue igual.

## Ejemplo 2: figura animada con SMIL

Este módulo registra `request-path`. Tiene 25 elementos SVG. Las tres cajas entran con un escalón de 0.2 s. Un bucle de 4 s mueve un punto por el trazado y pone azul la caja del medio con una capa superpuesta. En el tiempo estático por defecto de 1.5 s, cada caja es visible y el punto está en el extremo izquierdo del trazado.

````markdown
```figure
request-path
```
````

```js
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) { return; }
  var el = LF.el, svgEl = LF.svgEl;
  var SPL = '0.23 1 0.32 1';
  var INK = 'var(--ink,#1a1a1a)', MUTE = 'var(--ink-mute,#7a7a78)';
  var BP = 'var(--blueprint,#3553ff)', SURF = 'var(--bg-surface,#f3f1e8)';
  var RULE = 'var(--rule-soft,rgba(26,26,26,0.16))';

  function txt(x, y, s, fill) {
    return svgEl('text', { x: x, y: y, 'text-anchor': 'middle', 'font-family': 'var(--font-mono,monospace)', 'font-size': '14', fill: fill || INK }, [document.createTextNode(s)]);
  }
  function enter(node, begin) {
    node.appendChild(svgEl('animate', { attributeName: 'opacity', values: '0;1', keyTimes: '0;1', dur: '0.5s', begin: begin, fill: 'freeze', calcMode: 'spline', keySplines: SPL }));
    node.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'scale', additive: 'sum', values: '0.95;1', keyTimes: '0;1', dur: '0.5s', begin: begin, fill: 'freeze', calcMode: 'spline', keySplines: SPL }));
  }
  function stage(cx, cy, name) {
    var g = svgEl('g', { transform: 'translate(' + cx + ' ' + cy + ')', opacity: '0' });
    g.appendChild(svgEl('rect', { x: -70, y: -26, width: 140, height: 52, rx: 4, fill: SURF, stroke: RULE, 'stroke-width': '1.5' }));
    g.appendChild(txt(0, 5, name));
    return g;
  }

  function requestPath(host) {
    var svg = svgEl('svg', { viewBox: '0 0 520 160' });
    svg.appendChild(svgEl('title', { id: 'lf-request-path-title' }, [document.createTextNode('One request through a tool call')]));
    svg.appendChild(svgEl('desc', { id: 'lf-request-path-desc' }, [document.createTextNode('A request leaves the model, passes through the tool, and reaches the result. The tool box turns blue while the request is inside it.')]));
    svg.appendChild(svgEl('path', { d: 'M160 70 L360 70', stroke: RULE, 'stroke-width': '1.5', 'stroke-dasharray': '4 3', fill: 'none' }));

    var model = stage(90, 70, 'model');
    var tool = stage(260, 70, 'tool');
    var result = stage(430, 70, 'result');
    var lit = svgEl('rect', { x: -70, y: -26, width: 140, height: 52, rx: 4, fill: BP, 'fill-opacity': '0' });
    lit.appendChild(svgEl('animate', { attributeName: 'fill-opacity', values: '0;0;0.18;0.18;0;0', keyTimes: '0;0.2;0.25;0.65;0.7;1', dur: '4s', begin: '1s', repeatCount: 'indefinite' }));
    tool.insertBefore(lit, tool.lastChild);
    enter(model, '0.1s');
    enter(tool, '0.3s');
    enter(result, '0.5s');
    svg.appendChild(model);
    svg.appendChild(tool);
    svg.appendChild(result);

    var dot = svgEl('circle', { r: 6, fill: BP, opacity: '0' });
    dot.appendChild(svgEl('animateMotion', { path: 'M160 70 L360 70', dur: '4s', begin: '1s', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: '0;0.1;0.8;1' }));
    dot.appendChild(svgEl('animate', { attributeName: 'opacity', values: '0;1;1;0', keyTimes: '0;0.1;0.8;1', dur: '4s', begin: '1s', repeatCount: 'indefinite' }));
    svg.appendChild(dot);
    svg.appendChild(txt(260, 136, 'one request, one tool call, one result', MUTE));

    host.appendChild(el('div', { class: 'lf' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['REQUEST PATH']), el('span', {}, ['watch one call'])]),
      el('div', { class: 'lf-body' }, [el('div', { class: 'lf-out' }, [svg])]),
      el('div', { class: 'lf-cap' }, ['The blue dot is one request. It leaves the model, passes through the tool, and reaches the result. The tool box turns blue while the request is inside it. The loop repeats every 4 seconds.'])
    ]));
  }

  LF.register({ 'request-path': requestPath });
})();
```

Puntos que copiar de este módulo:

- Cada grupo de caja se mueve con `translate` y se dibuja alrededor de (0, 0), así la escala 0.95 crece desde su centro.
- El estado azul es un segundo rectángulo con `fill-opacity` animada de 0 a 0.18. El color sigue siendo `var(--blueprint)`.
- El movimiento y la opacidad del punto comparten una lista `keyTimes`, así el punto solo es visible mientras se mueve.
- El bucle empieza en 1 s, después de que las entradas terminan en 1.0 s.

## Vista previa fuera del sitio del curso

El entorno del curso no está disponible fuera del repositorio del curso. Para previsualizar un módulo de figura, usa este pequeño sustituto. Tiene los mismos nombres de función. No conserva nodos entre pintados, no añade botones Pause ni Replay, y no cambia los bucles de geometría. Prueba la figura final en el entorno del curso cuando puedas.

Guarda esto como `lf-shim.js`:

```js
(function () {
  'use strict';
  var FIGS = {};
  var n = 0;
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === 'class') e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function svgEl(tag, attrs, kids) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    var smil = ['animate', 'animateMotion', 'animateTransform'].indexOf(tag) !== -1;
    if (smil && attrs && attrs.repeatCount === undefined) { attrs.repeatCount = '1'; if (attrs.fill === undefined) attrs.fill = 'freeze'; }
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function uid(prefix) { n += 1; return (prefix || 'lf') + '-' + n; }
  function slider(state, key, label, min, max, step, fmt) {
    var id = uid('lf-range');
    var show = function () { return fmt ? fmt(state[key]) : String(state[key]); };
    var val = el('b', {}, [show()]);
    var input = el('input', { id: id, type: 'range', min: min, max: max, step: step, value: state[key] });
    input.addEventListener('input', function () { state[key] = Number(input.value); val.textContent = show(); state._render(); });
    return el('div', { class: 'lf-ctrl' }, [el('div', { class: 'lf-ctrl-head' }, [el('label', { for: id }, [label]), val]), input]);
  }
  function select(state, key, label, options) {
    var id = uid('lf-select');
    var sel = el('select', { id: id });
    options.forEach(function (o) { sel.appendChild(el('option', { value: o[1] }, [o[0]])); });
    sel.value = state[key];
    sel.addEventListener('change', function () { state[key] = sel.value; state._render(); });
    return el('div', { class: 'lf-ctrl' }, [el('label', { for: id }, [label]), sel]);
  }
  function register(obj) { for (var k in obj) FIGS[k] = obj[k]; }
  function mount() {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    Array.prototype.forEach.call(document.querySelectorAll('.lesson-figure[data-figure]'), function (host) {
      var text = host.getAttribute('data-figure').trim();
      var name = text.split(/\s+/)[0];
      var cfg = {};
      try { cfg = JSON.parse(text.slice(name.length).trim() || '{}'); } catch (e) {}
      if (!FIGS[name]) { console.warn('no figure named ' + name); return; }
      FIGS[name](host, cfg);
      if (!reduce) return;
      var t = Number(host.getAttribute('data-static-time') || 1.5);
      Array.prototype.forEach.call(host.querySelectorAll('svg'), function (svg) { svg.setCurrentTime(t); svg.pauseAnimations(); });
    });
  }
  window.LF = {
    el: el, svgEl: svgEl, uid: uid, slider: slider, select: select, register: register,
    clamp: function (x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    mount: mount
  };
})();
```

Guarda esto como `preview.html` junto a `lf-shim.js` y tu módulo, llamado aquí `figures-demo.js`:

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Figure preview</title>
<style>
:root { --bg: #fafaf5; --bg-surface: #f3f1e8; --ink: #1a1a1a; --ink-soft: #4a4a4a; --ink-mute: #7a7a78; --rule-soft: rgba(26, 26, 26, 0.16); --blueprint: #3553ff; --warn: #b8870f; --font-mono: 'JetBrains Mono', ui-monospace, monospace; --font-body: Georgia, serif; }
[data-theme="dark"] { --bg: #0a0d1a; --bg-surface: #131830; --ink: #e8e6dc; --ink-soft: #a8a6a0; --ink-mute: #7a7878; --rule-soft: rgba(232, 230, 220, 0.18); --blueprint: #6b8eff; --warn: #d4a83d; }
body { margin: 0; padding: 16px; background: var(--bg); color: var(--ink); font-family: var(--font-body); }
.lf { max-width: 760px; margin: 28px auto; border: 1px solid var(--rule-soft); }
.lf-head { display: flex; justify-content: space-between; gap: 12px; padding: 12px 16px; border-bottom: 1px solid var(--rule-soft); font: 0.68rem var(--font-mono); letter-spacing: 0.16em; text-transform: uppercase; color: var(--ink-mute); }
.lf-label { color: var(--blueprint); }
.lf-body { padding: 16px; }
.lf-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
@media (max-width: 640px) { .lf-grid { grid-template-columns: 1fr; } }
.lf-ctrl-head { display: flex; justify-content: space-between; font: 0.7rem var(--font-mono); text-transform: uppercase; color: var(--ink-soft); }
.lf-ctrl-head b { color: var(--blueprint); }
.lf-ctrl input[type=range] { width: 100%; accent-color: var(--blueprint); }
.lf-out { margin-top: 18px; padding-top: 14px; border-top: 1px dashed var(--rule-soft); }
.lf-out svg { display: block; width: 100%; height: auto; }
.lf-num { font: 2rem var(--font-mono); color: var(--blueprint); }
.lf-num small { font-size: 0.9rem; color: var(--ink-soft); }
.lf-meta, .lf-formula { font: 0.72rem var(--font-mono); color: var(--ink-mute); margin-top: 6px; }
.lf-cap { padding: 12px 16px; border-top: 1px solid var(--rule-soft); color: var(--ink-soft); line-height: 1.5; }
</style>
</head>
<body>
<button type="button" onclick="var r = document.documentElement; r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark';">Theme</button>
<div class="lesson-figure" data-figure="request-path"></div>
<div class="lesson-figure" data-figure='context-budget {"windowK": 64}'></div>
<script src="lf-shim.js"></script>
<script src="figures-demo.js"></script>
<script>LF.mount();</script>
</body>
</html>
```

Abre `preview.html` en un navegador. Pulsa Theme para comprobar el modo oscuro. Activa el movimiento reducido en los ajustes del sistema para comprobar el fotograma estático.
