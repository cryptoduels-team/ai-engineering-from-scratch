# Reglas SMIL para figuras animadas de lección

Este archivo guarda las doce reglas completas, después una nota por regla y después un validador. Las reglas son hechos que figuras reales del sitio del curso demostraron. Una figura que rompe una de ellas puede montarse sin error de consola y aun así mostrar el movimiento equivocado.

## Las reglas, completas

```text
Animated lesson figures are declarative SVG. Facts proven on this site:
1. Use SMIL only: `<animate>`, `<animateTransform>`, `<animateMotion>`. No JavaScript animation loops (no setInterval, no requestAnimationFrame) in an animated figure. At most about 55 SVG nodes per figure, so long lesson pages never stall.
2. Motion brief: entries fade and grow from opacity 0 at about 95% scale, never from scale 0. Use `calcMode="spline"` with `keySplines="0.23 1 0.32 1"` (strong ease out). Stagger begins by 0.05 to 0.4 s. Exits are faster than entries. Loops are calm, 2.5 to 6 s, `repeatCount="indefinite"`.
3. `keyTimes`: the count equals the `values` count, the first is 0, the last is 1, and the list never decreases. Browsers silently ignore a wrong list and fall back to even spacing, so a figure can mount with zero console errors while its timing is broken. Check the markup, not only the mount.
4. `keySplines`: the count equals the keyTimes count minus 1, and only with `calcMode="spline"`.
5. `animateMotion` with `keyPoints` needs `calcMode="linear"` and a keyPoints count equal to the keyTimes count. Never leave a stray two-entry `values` on a path motion.
6. SMIL cannot interpolate CSS `var()` inside animated `fill` or `stroke` values. Keep the static attribute as `var()`, put a second element over it filled with the target `var()` colour, and animate that element's `fill-opacity` or `stroke-opacity`. Use literal hex only as a last resort.
7. The site runtime forces any animation of x, y, width, height, r, cx, cy, rx or ry to play once and freeze, and adds a Replay button. For loops, animate only opacity, transform, stroke-dashoffset, or animateMotion.
8. The static frame (reduced motion and previews) reads the host's `data-static-time`, default 1.5 s. Make that moment a complete, readable picture.
9. After a slider re-render the runtime reconciles nodes and strips attributes absent from the new node, including ids set at runtime. Give your own `<desc>` a stable id. Reconciled nodes get `transform-box: fill-box; transform-origin: center`, so scale growth starts from the centre. Grow bars with stroke-dash instead of scale.
10. Width: `.lesson-figure.lf-animated svg` is capped at 760 px. A 560-unit diagram on a 375 px phone renders 11 px labels at about 5 px, so keep labels at 12 units or more or let the figure scroll sideways at a minimum width of 500.
11. Colours come from CSS variables only, so both themes work.
12. Widget code is ES5: var and function expressions, no arrow functions, no let or const, no template literals. viewBox `0 0 520 H`. Redraw in `state._render` by clearing and re-adding SVG children.
```

## Notas sobre cada regla

**Regla 1.** Cuenta elementos, no nodos de texto. El límite de 55 incluye el `<svg>`, los grupos, las formas, los elementos de texto y cada elemento de animación. Una lección larga puede tener diez figuras o más, así que cada figura debe quedarse pequeña.

**Regla 2.** Estos son los valores de entrada que usan los módulos del curso:

```js
var SPL = '0.23 1 0.32 1';
node.appendChild(svgEl('animate', { attributeName: 'opacity', values: '0;1', keyTimes: '0;1', dur: '0.5s', begin: begin, fill: 'freeze', calcMode: 'spline', keySplines: SPL }));
node.appendChild(svgEl('animateTransform', { attributeName: 'transform', type: 'scale', additive: 'sum', values: '0.95;1', keyTimes: '0;1', dur: '0.5s', begin: begin, fill: 'freeze', calcMode: 'spline', keySplines: SPL }));
```

El `additive: 'sum'` conserva el `translate` del grupo. Sin él, la escala sustituye al translate y el grupo salta al origen. Dibuja el contenido del grupo alrededor de (0, 0) para que la escala crezca desde el centro del grupo.

**Regla 3.** El navegador no informa de una lista `keyTimes` mala. Ignora la lista y espacia los valores de forma uniforme. Así la figura se monta, la consola queda vacía y el tiempo es incorrecto. Comprueba el texto del atributo con el validador de abajo.

**Regla 4.** Dos valores dan un spline. Cuatro valores dan tres splines, separados por `;`. Un atributo `keySplines` sin `calcMode="spline"` no tiene efecto, así que oculta un error.

**Regla 5.** Un movimiento con `keyPoints="0;0;1;1"` y `keyTimes="0;0.1;0.8;1"` espera, se mueve y después espera. Si queda un atributo `values` en el elemento, sustituye al trazado y el movimiento es incorrecto.

**Regla 6.** Para cambiar una caja de gris a azul, dibuja la caja gris. Pon encima una caja azul con `fill-opacity="0"`. Anima el `fill-opacity` de la caja azul. Los dos colores quedan como `var()`, así funcionan los dos temas.

**Regla 7.** El entorno incluye también x1, y1, x2 y y2 en la lista de atributos de geometría que se reproducen una vez. Trata esos cuatro también como geometría. Una animación sin `repeatCount` también se reproduce una vez y se congela, porque el entorno añade `repeatCount="1"` y `fill="freeze"`. Un bucle con `fill="freeze"` también cambia para reproducirse una vez.

**Regla 8.** El fotograma estático es un momento de la línea de tiempo. En ese momento, cada entrada debe estar completa y cada etiqueta debe ser visible. Con el tiempo por defecto, todas las entradas deben terminar antes de 1.5 s. Un punto en movimiento puede estar en cualquier punto de su trazado, pero debe ser visible.

**Regla 9.** Esta regla se aplica a los widgets con deslizador. Crea los ids una vez, fuera de la función de pintado, y dáselos a los nodos nuevos en cada pintado. Los nodos reconciliados también reciben una transición de 220 ms en opacidad y transform, y de 180 ms en fill y stroke.

**Regla 10.** El elemento `.lf-out svg` dentro de una tarjeta de widget tiene un tope de 560 px. El tope del host animado es de 760 px.

**Regla 11.** Escribe cada color con un valor por defecto: `var(--blueprint,#3553ff)`. El valor por defecto es el del tema claro. El tema oscuro redefine la variable, así la figura cambia con el tema.

**Regla 12.** El entorno del curso es ES5. Algunos módulos antiguos usan sintaxis ES6. El código nuevo debe usar ES5.

## Validador

Pega esta función en la consola del navegador en una página de lección. Llama a `checkMotionFigure(document.querySelector('[data-figure^="request-path"]'))`. Devuelve una lista de problemas. Una lista vacía significa que el marcado pasa.

```js
function checkMotionFigure(host) {
  var out = [];
  var GEOMETRY = ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'r', 'cx', 'cy', 'rx', 'ry'];
  function list(node, name) {
    var v = node.getAttribute(name);
    return v === null ? null : v.split(';').map(function (s) { return s.trim(); }).filter(function (s) { return s !== ''; });
  }
  function seconds(d) {
    if (!d) return NaN;
    if (/ms$/.test(d)) return parseFloat(d) / 1000;
    return parseFloat(d);
  }
  var svgs = host.querySelectorAll('svg');
  Array.prototype.forEach.call(svgs, function (svg, si) {
    var count = svg.querySelectorAll('*').length + 1;
    if (count > 55) out.push('svg ' + si + ': ' + count + ' elements, limit 55');
    Array.prototype.forEach.call(svg.querySelectorAll('text'), function (t) {
      var size = parseFloat(t.getAttribute('font-size'));
      if (size && size < 12) out.push('text "' + t.textContent.slice(0, 24) + '": font-size ' + size + ' below 12');
    });
  });
  var anims = host.querySelectorAll('animate, animateTransform, animateMotion');
  Array.prototype.forEach.call(anims, function (a, i) {
    var tag = a.tagName;
    var where = tag + ' #' + i + ' (' + (a.getAttribute('attributeName') || 'path') + ')';
    var kt = list(a, 'keyTimes');
    var vals = list(a, 'values');
    var kp = list(a, 'keyPoints');
    var ks = list(a, 'keySplines');
    var mode = a.getAttribute('calcMode') || (tag === 'animateMotion' ? 'paced' : 'linear');
    if (kt) {
      var n = kp ? kp.length : (vals ? vals.length : -1);
      if (n !== -1 && kt.length !== n) out.push(where + ': keyTimes count ' + kt.length + ' differs from ' + n);
      if (Number(kt[0]) !== 0) out.push(where + ': keyTimes does not start at 0');
      if (mode !== 'paced' && mode !== 'discrete' && Number(kt[kt.length - 1]) !== 1) out.push(where + ': keyTimes does not end at 1');
      for (var j = 1; j < kt.length; j++) if (Number(kt[j]) < Number(kt[j - 1])) out.push(where + ': keyTimes decreases at entry ' + j);
    }
    if (ks) {
      if (mode !== 'spline') out.push(where + ': keySplines without calcMode spline');
      if (kt && ks.length !== kt.length - 1) out.push(where + ': keySplines count ' + ks.length + ', need ' + (kt.length - 1));
      if (!kt && vals && ks.length !== vals.length - 1) out.push(where + ': keySplines count ' + ks.length + ', need ' + (vals.length - 1));
    }
    if (tag === 'animateMotion') {
      if (kp && mode !== 'linear') out.push(where + ': keyPoints needs calcMode linear');
      if (kp && !kt) out.push(where + ': keyPoints without keyTimes');
      if (vals) out.push(where + ': values attribute on a path motion');
    }
    var attr = a.getAttribute('attributeName');
    if ((attr === 'fill' || attr === 'stroke') && /var\(/.test(a.getAttribute('values') || a.getAttribute('to') || '')) {
      out.push(where + ': var() inside an animated ' + attr);
    }
    if (a.getAttribute('repeatCount') === 'indefinite') {
      if (GEOMETRY.indexOf(attr) !== -1) out.push(where + ': loop on geometry attribute ' + attr);
      var dur = seconds(a.getAttribute('dur'));
      if (!(dur >= 2.5 && dur <= 6)) out.push(where + ': loop duration ' + a.getAttribute('dur') + ' outside 2.5 to 6 s');
    }
    if (attr === 'transform' && a.getAttribute('type') === 'scale' && vals && Number(vals[0]) === 0) {
      out.push(where + ': scale starts at 0');
    }
  });
  return out;
}
```

El validador comprueba el marcado después del montaje. No comprueba el fotograma estático, el tema oscuro ni el ancho de teléfono. Compruébalos a ojo.
