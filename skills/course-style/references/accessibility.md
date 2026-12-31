# Accesibilidad y movimiento reducido

Estos valores por defecto aplican a cada página, tarjeta y figura del curso.
Cada uno es un valor o una regla de marcado que puedes comprobar en la salida.

## Arranque del tema

Fija el tema en el elemento raíz antes del primer pintado. Lee primero la
elección guardada, luego el ajuste del sistema y luego usa claro.

```javascript
(function () {
  var root = document.documentElement;
  var stored = '';
  try { stored = localStorage.getItem('theme') || ''; } catch (_) {}
  if (stored === 'light' || stored === 'dark') root.setAttribute('data-theme', stored);
  else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) root.setAttribute('data-theme', 'dark');
  else root.setAttribute('data-theme', 'light');
})();
```

- La clave de almacenamiento es `theme`. Los valores son `light` y `dark`.
- Envuelve cada lectura y escritura de almacenamiento en `try`, para que las
  ventanas privadas sigan renderizando.
- El botón de tema escribe el valor nuevo en la raíz y en el almacenamiento.

## Foco

- Cada enlace, botón, entrada y botón de cambio muestra un anillo de foco
  visible en `:focus-visible`.
- El anillo es `outline: 2px solid var(--blueprint)` con `outline-offset: 2px`.
- El enlace de salto es el primer elemento de `body`. Está oculto hasta el foco
  y luego se muestra con `padding: 12px 18px` y un contorno
  `2px solid var(--ink)`.
- Nunca quites un contorno sin un anillo de reemplazo del mismo tamaño.

## Objetivos

- Las filas de menú, los controles de figura y los botones móviles tienen
  `min-height: 44px`.
- Los botones de cierre y de cambio de modal tienen `min-height: 36px` y un
  ancho mínimo de 78px o más.
- Por debajo de 480px, el texto del cuerpo mide `16px`. No pongas texto de
  lectura más pequeño.

## Color y contraste

- El texto del cuerpo usa `--ink` o `--ink-soft`. Ambos superan 4.5:1 en ambos
  temas.
- `--ink-mute` mide 4.11:1 en claro y 4.41:1 en oscuro. Úsalo solo para texto
  grande o marcas que no son texto.
- Nunca uses solo el color para transmitir un estado. Añade una palabra, un
  estilo de borde o un glifo. Una tarjeta planificada usa borde discontinuo
  además de texto atenuado.
- Revisa la página en ambos temas antes de terminar.

## Marcado de figuras

Figuras SVG estáticas:

- La raíz tiene `role="img"` y `aria-labelledby="<id>-title <id>-desc"`.
- La raíz tiene un `<title>` y un `<desc>` como hijos directos. El `<desc>` tiene
  al menos 40 caracteres y dice qué muestra la figura.
- Una figura del curso sin `<title>` ni `<desc>` tiene un `aria-label` que empieza
  por su etiqueta FIG_.
- Cada `id` de una figura empieza por el id de la figura.
- Sin scripts, manejadores de eventos, enlaces ni atributos `style` dentro de una
  figura de manual.

Widgets interactivos:

- Cada control tiene un `<label>` con un atributo `for` que apunta al id del
  control.
- Cada deslizador muestra su valor actual como texto junto a la etiqueta.
- Un deslizador usa el `<input type="range">` nativo con
  `accent-color: var(--blueprint)`.

## Movimiento reducido

El sitio respeta `prefers-reduced-motion: reduce` en CSS, en figuras de lección y
en animaciones SMIL.

Bloque CSS para páginas:

```css
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .reveal,
  .ascii-rule,
  .toc-row {
    transition: none !important;
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
    clip-path: none !important;
  }
}
```

Reglas:

- Bajo movimiento reducido, muestra el estado final de inmediato. No ocultes
  contenido hasta que termine una transición.
- Mantén los cambios de color y opacidad de 180ms o menos. Quita movimiento,
  escala y cambios de recorte.
- El desplazamiento suave está desactivado bajo movimiento reducido.
- Los botones pulsados no escalan bajo movimiento reducido.

Figuras de lección animadas:

- Una figura animada tiene un botón de cambio con `aria-pressed`. Su texto es
  `Pause animation` o `Play animation`.
- Su `aria-label` es `Pause explanatory animation` o
  `Play explanatory animation`.
- Bajo movimiento reducido el botón lee `Motion reduced`, está deshabilitado y
  tiene la etiqueta
  `Animation disabled because reduced motion is enabled`.
- Bajo movimiento reducido la figura muestra un cuadro estático. El tiempo del
  cuadro sale de `data-static-time` en el host, 1.5 s por defecto.
- Elige ese momento para que el cuadro estático sea una imagen completa y
  legible.
- El botón está oculto en impresión.

Los explicadores interactivos no empiezan a reproducirse solos bajo movimiento
reducido. Dibuja un cuadro completo y deja que el lector inicie la reproducción
con un control.
