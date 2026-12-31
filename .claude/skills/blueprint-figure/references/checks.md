# Comprobaciones que debe pasar una figura

Cada comprobación de abajo tiene un nombre de regla y un test que un script o un revisor puede ejecutar sobre el archivo SVG. Dentro del repositorio AI Engineering from Scratch, `scripts/audit_manuals.js` las ejecuta todas. Fuera del repositorio, ejecuta las comprobaciones de `templates/figure.mjs` y lee la lista de abajo a mano.

## Raíz y accesibilidad

| Regla | Test |
|---|---|
| viewBox | `viewBox="0 0 640 H"`, con H como máximo 760 |
| role | la raíz tiene `role="img"` |
| labels | la raíz tiene `aria-labelledby="<id>-title <id>-desc"` |
| title | un `<title id="<id>-title">` con texto, como hijo directo de la raíz |
| desc | un `<desc id="<id>-desc">` de al menos 40 caracteres, como hijo directo de la raíz |
| ids | cada `id` empieza por `<id>-`, porque todas las figuras comparten una página |
| font | la raíz tiene el `font-family` mono, y cada texto `m-serif` tiene el `font-family` serif |
| ink | la raíz tiene `fill="var(--m-ink, #1a1a1a)"`, así el texto sin `fill` se ve en una página oscura |

El `desc` lista las partes reales y lo que ocurre entre ellas, en orden de lectura. Quien usa un lector de pantalla obtiene la figura completa a partir de él.

## Marcado permitido

Elementos:

```text
svg title desc defs g rect line path polyline polygon
circle ellipse text tspan marker pattern animate animateTransform animateMotion
```

Atributos:

```text
xmlns viewBox role aria-labelledby font-family id class x
y x1 y1 x2 y2 cx cy r
rx ry width height d points fill stroke
stroke-width stroke-dasharray stroke-linecap stroke-linejoin stroke-opacity fill-opacity opacity transform
font-size font-weight font-style text-anchor letter-spacing marker-start marker-end refX
refY markerWidth markerHeight markerUnits orient patternUnits patternTransform data-beat
attributeName type values keyTimes keySplines keyPoints calcMode dur
begin path
```

Clases: `m-serif`, `m-knock`, `m-packet`. Ninguna otra clase.

No permitido: elementos o atributos `style`, scripts, manejadores de eventos, enlaces, imágenes, `foreignObject`.

## Tamaño y estructura

| Regla | Test |
|---|---|
| figure-size | el archivo mide 40 KB como máximo y tiene 450 elementos dibujados como máximo |
| figure-transform | `transform` solo sobre `<g>`, y solo como `translate(x, y)` |
| figure-tspan | un `<text>` por línea, sin `<tspan>` posicionado (sin x, y, dx, dy, rotate) |
| figure-text | nada más que texto y `<tspan>` simple dentro de `<text>` |
| figure-color | cada `fill` y `stroke` es `none`, `transparent`, `currentColor`, `url(#<id>-...)` o `var(--m-<token>, #hex)` |
| figure-color | el hex de cada `var()` es igual al valor claro de ese token |

## Legibilidad

| Regla | Test |
|---|---|
| figure-font | cada texto tiene un tamaño de fuente de al menos 11 unidades |
| figure-bounds | cada caja de texto queda al menos 1 unidad dentro del viewBox |
| figure-ellipsis | ni `…` ni `...` en ninguna etiqueta |
| figure-spill | un texto dentro de una caja guarda 2 unidades de cada lado y 1 unidad arriba y abajo |
| figure-overlap | dos cajas de texto no se solapan más de 0.5 unidades |
| figure-crossing | ninguna línea o trazado cruza una caja de texto, salvo que un parche de recorte o un rect opaco se dibuje entre la línea y el texto |
| figure-hatch | ningún texto se apoya sobre un relleno rayado |
| figure-lexicon | ninguna palabra figurada ni de relleno de IA en etiquetas, título o desc |

Mide una caja de texto con las métricas de `grammar.md`: mono `0.6 × size` por carácter, serif `0.54 × size`, arriba en `y − 0.78 × size`, abajo en `y + 0.22 × size`. El test de cruce encoge la caja de texto 1.5 unidades de cada lado antes de probar una línea.

Cuando una etiqueta no cabe:

1. Redúcela al nombre real, sin puntos suspensivos.
2. Si sigue siendo demasiado larga, ponla fuera de la caja con una línea guía.
3. Si hay muchas, pon un número en la caja y el texto en una clave numerada.

Nunca reduzcas el tamaño de fuente por debajo de 11 para que quepa una etiqueta.

## Animación (solo cuando la figura tiene compases)

| Regla | Test |
|---|---|
| begin | `begin="indefinite"` |
| fill | `fill="freeze"` |
| dur | un número positivo de segundos, como `0.45s` |
| values | ningún `var()` dentro de `values` |
| keyTimes | empieza en 0, termina en 1, nunca decrece, y tiene una entrada por valor (o por punto de clave) |
| keySplines | una entrada menos que keyTimes, cuatro números de 0 a 1 cada uno, solo con `calcMode="spline"` |
| keyPoints | solo con `calcMode="linear"` |
| beat group | cada `<g data-beat>` contiene un `<animate>` de opacidad |

## Pie de figura

Pon el pie en la página. No lo pongas dentro del SVG.

| Regla | Test |
|---|---|
| figure-claim | el pie empieza con la afirmación en negrita: una frase, de 28 palabras como máximo, que termina en punto |
| reading | la siguiente frase dice cómo se lee la figura |
| source | la última frase nombra el archivo o la captura de origen |

## Fuentes

| Regla | Test |
|---|---|
| figure-drift | cuando un script dibuja la figura, el SVG confirmado coincide con la salida del script |
| figure-orphan | cada archivo SVG de la carpeta figures lo usa alguna página |
