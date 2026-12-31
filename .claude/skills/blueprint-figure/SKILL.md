---
name: blueprint-figure
version: 1.0.0
description: >
  Dibuja figuras SVG estáticas para lecciones, README y manuales con el aire de AI
  Engineering from Scratch: panel de papel, acento de plano técnico, nueve tipos de
  figura, significados de tono fijos, ocho estilos de flecha y comprobaciones de
  legibilidad y marcado.
  Frases de activación: "draw a figure", "blueprint figure", "sequence figure",
  "state machine figure", "figure for this lesson", "add a diagram to the manual".
tags: [svg, figures, diagrams, accessibility, documentation]
---

# Blueprint Figure

Esta habilidad dibuja una figura SVG estática que explica un mecanismo de un sistema real. La figura usa los nombres reales del sistema: identificadores, nombres de campo, nombres de método, códigos de estado y números de secuencia. Se apoya en un panel de papel claro y usa un conjunto pequeño de tonos con significados fijos. Se mantiene legible a 640 unidades de ancho en pantalla y en impresión. Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md puede usarla. La habilidad hermana `course-style` guarda los tokens completos del curso. Esta habilidad copia los tokens que necesita, así que funciona sola.

## Cuándo usarla

- Una lección, un README o un manual necesita una imagen de cómo se hablan las partes de un sistema, almacenan datos o cambian de estado.
- Tienes una captura, un registro, una especificación o código fuente que da los nombres reales.
- La afirmación encaja en uno de los nueve tipos de abajo.

## Cuándo no usarla

- La figura debe moverse o responder a un deslizador. Usa la habilidad hermana `motion-figure`.
- El tema es la explicación de una máquina física con profundidad y controles. Usa la habilidad hermana `isometric-explainer`.
- Los datos son un gráfico de números a lo largo de muchos puntos. Usa una herramienta de gráficos.
- No tienes nombres reales para las partes. Consigue primero una captura o una fuente.

## Método

1. Escribe primero la afirmación. Una sola frase, de 28 palabras como máximo, que la figura demuestra.
2. Elige un tipo de la tabla de abajo. Si encajan dos tipos, dibuja dos figuras.
3. Reúne los nombres reales de la fuente: partes, campos, métodos, códigos, números de secuencia.
4. Escribe la tabla de tonos del conjunto de figuras antes de dibujar (ver «Color»).
5. Esboza la disposición sobre la rejilla de 640 unidades. Mantén el contenido entre x 20 y x 620.
6. Dibuja la figura con un script. Empieza por `templates/figure.mjs`. No edites el SVG a mano.
7. Ejecuta el script. Se detiene ante una etiqueta demasiado pequeña, demasiado ancha o fuera de la figura.
8. Ejecuta las comprobaciones de `references/checks.md`. Corrige cada hallazgo.
9. Convierte el SVG a PNG y míralo al 100 % y al 50 % de ancho.
10. Escribe el pie: la afirmación en negrita, cómo se lee la figura y después la fuente.

## Los nueve tipos

| Tipo | Úsalo para |
|---|---|
| `sequence` | partes sobre líneas de vida, el tiempo corre hacia abajo, intercambios numerados |
| `structure` | la anatomía de un registro, objeto o esquema |
| `flow` | etapas por las que pasan los datos, con quién escribe y quién lee |
| `comparison` | dos respuestas a una misma pregunta, en paralelo |
| `timeline` | pistas sobre un eje numerado, como la secuencia de commits o el tiempo |
| `tree` | propiedad, contención o delegación |
| `state` | una máquina de estados con sus transiciones |
| `decision` | dónde falla algo y qué significa cada resultado |
| `layers` | una pila de capas con las partes que posee cada una |

Los números de disposición de cada tipo están en `references/kinds.md`.

## Qué muestra una figura

- Muestra el sistema real con nombres reales. Nunca dibujes cajas genéricas como «Component A».
- Nunca dibujes tarjetas de métricas, barras de progreso ni iconos decorativos.
- Una afirmación por figura.
- Compara dos comportamientos del tema. Nunca compares con una versión anterior de tu propio proyecto.
- Numera los intercambios de una secuencia en el orden en que ocurren en la captura.

## Color

Diez tonos: `grey`, `blue`, `teal`, `violet`, `green`, `amber`, `plum`, `olive`, `indigo`, `rose`. Cada tono tiene un token de tinta y otro de relleno. Un tono significa lo mismo en todas las figuras de un conjunto.

Cuatro significados son fijos:

| Tono | Significado fijo |
|---|---|
| `rose` | fallo: errores, caídas, abortos, trabajo perdido |
| `grey` | fuera del tema: el host, el operador, fuera de alcance |
| `amber` | ciclo de vida: tareas, fases, máquinas de estados |
| `teal` | estado duradero: almacenamiento y registros confirmados |

Asigna los otros seis tonos una vez por conjunto y escribe la tabla en la página o en el front matter del manual.

Escribe todos los colores como `var(--m-<token>, <light hex>)`, por ejemplo `var(--m-rose-ink, #b0344d)`. La página anfitriona aporta los valores oscuros. Un README muestra el hex claro. Todos los valores claros y oscuros están en `references/grammar.md`.

## Flechas

| Estilo | Significa |
|---|---|
| tinta sólida | una llamada o petición |
| tinta discontinua | una respuesta |
| teal sólido | una escritura duradera |
| ámbar discontinuo | un cambio de estado |
| ciruela sólido | una llamada al modelo o cómputo |
| oliva discontinuo | un efecto fuera del sistema |
| índigo punteado | un flujo o un evento |
| rosa discontinuo | un fallo |

- El ancho de línea es 1.2. Discontinua es `5 4`. Punteada es `1.5 3.5` con extremos redondeados.
- Usa un marcador de punta de flecha por tono, con el id `<figure-id>-head-<hue>`.
- Termina cada flecha 1 unidad antes del borde de destino.
- La figura 0.1, la primera de un conjunto, muestra cada estilo de flecha que usa el conjunto.

## Bordes

- Borde sólido en la tinta del tono: una parte o un estado normal.
- Borde discontinuo: interrumpido, opcional o ausente.
- Borde doble (un segundo rect insertado 3 unidades): un estado terminal.
- Relleno rayado: tiempo de espera sobre una barra de línea de tiempo. Nunca pongas texto encima.

## Reglas de legibilidad

- El texto mide al menos 11 unidades a 640 de ancho. Son 11 píxeles en pantalla y unos 8 puntos en impresión.
- Los títulos de caja son mono en 12.5 negrita. Las líneas secundarias son serif en 11. Las etiquetas de flecha son 11.5. Las notas son serif en 11.
- Cada línea serif lleva su propia fuente: `class="m-serif"` y `font-family="Source Serif 4, Georgia, serif"`. Así la figura se ve igual insertada en cualquier página, en una imagen de README y en un manual.
- Los rótulos (kickers) son 11, mayúsculas, espaciado de letras 1.2, en ink-mute.
- Sin puntos suspensivos en las etiquetas. Sin texto sobre texto. Sin texto sobre relleno rayado. Sin línea que cruce texto.
- Una etiqueta que no cabe sale fuera con una línea guía o va a una clave numerada. Nunca reduzcas el tamaño de fuente.
- Pon cada etiqueta de flecha sobre un parche de recorte en el color del panel, con `class="m-knock"`.
- Dibuja el parche de recorte después de la línea y antes de la etiqueta.
- Un parche de recorte tapa una línea. Nunca cuenta como la caja en la que debe caber una etiqueta.
- Mide el texto antes de colocarlo: el ancho mono es `characters × size × 0.6`, el ancho serif es `characters × size × 0.54`.

## Reglas técnicas

- Raíz: `viewBox="0 0 640 H"` con H como máximo 760, `role="img"`, `aria-labelledby="<id>-title <id>-desc"`.
- Fuente y tinta de la raíz: `font-family="JetBrains Mono, ui-monospace, monospace"` y `fill="var(--m-ink, #1a1a1a)"`. Las líneas serif fijan su propio `font-family` como arriba.
- Un `<title>` y un `<desc>` de al menos 40 caracteres, como hijos directos de la raíz.
- El `desc` nombra cada parte y cada intercambio en orden de lectura.
- Cada `id` empieza por el id de la figura, como `fig-4-1-head-amber`.
- Los ids de figura son palabras en minúscula y dígitos unidos por guiones, como `fig-4-1`.
- Usa solo los elementos y atributos listados en `references/checks.md`.
- Sin `style`, sin scripts, sin manejadores de eventos, sin enlaces, sin imágenes.
- `transform` solo como `translate()` sobre `<g>`.
- Un elemento `<text>` por línea de texto.
- El archivo mide 40 KB como máximo y tiene 450 elementos dibujados como máximo.

## El pie de figura

Pon el pie en la página alrededor del SVG. No lo pongas dentro del SVG.

1. Empieza con la afirmación en negrita: una frase, de 28 palabras como máximo, que termina en punto.
2. Di cómo se lee la figura, por ejemplo «Lee de arriba abajo».
3. Nombra la fuente, por ejemplo el archivo de captura.

En un manual, declara la figura en un bloque cercado:

````text
```figure
id: fig-4-1
kind: state
title: the task lifecycle
claim: A task ends in one of four terminal states and never leaves one.
caption: Read left to right. Dashed borders are interrupted states. From capture/out/task-states.txt.
```
````

En una lección o en un README, pon el SVG en una etiqueta de imagen o en línea y después el pie como párrafo debajo.

## Mantén juntos la fuente y la salida

- Guarda el script de la figura junto al SVG, como `figures/src/fig-4-1.js` y `figures/fig-4-1.svg`.
- Construye el SVG desde el script cada vez. Nunca edites el SVG a mano después de construirlo.
- Antes de confirmar, construye otra vez y comprueba que el SVG confirmado coincide con la salida del script.

## Comprueba antes de terminar

- [ ] La afirmación es una frase de 28 palabras como máximo.
- [ ] Cada etiqueta es un nombre real de la fuente. Ningún «Component A».
- [ ] La figura usa uno de los nueve tipos.
- [ ] Rosa significa fallo, gris significa fuera, ámbar significa ciclo de vida, teal significa estado duradero.
- [ ] Cada flecha usa uno de los ocho estilos y significa lo que dice la tabla.
- [ ] El ancho del `viewBox` es 640 y la altura es 760 como máximo.
- [ ] Están presentes `role="img"`, `aria-labelledby`, `<title>` y un `<desc>` de 40 caracteres o más.
- [ ] Cada `id` empieza por el id de la figura.
- [ ] Cada color es `var(--m-<token>, <light hex>)` con el hex correcto.
- [ ] Ningún texto baja de 11 unidades, sale del viewBox, queda sobre otro texto ni lo cruza una línea.
- [ ] Ninguna etiqueta lleva puntos suspensivos.
- [ ] Cada línea serif tiene un atributo `font-family` y la raíz tiene el `fill` de tinta, así la figura no necesita hoja de estilos del host.
- [ ] Ningún `style`, script, enlace, imagen ni transform distinto de `translate()` sobre `<g>`.
- [ ] El archivo mide 40 KB como máximo.
- [ ] El render PNG se lee al 50 % de ancho.
- [ ] El pie tiene la afirmación en negrita, el orden de lectura y la fuente.
- [ ] El SVG confirmado coincide con la salida del script.

## Archivos

- `references/kinds.md`: números de disposición de cada uno de los nueve tipos, y la figura 0.1.
- `references/grammar.md`: tokens claros y oscuros, significados de tono, trazos de flecha, marcadores, tamaños y métricas de texto, formas, compases opcionales.
- `references/checks.md`: cada comprobación con su test, los elementos y atributos permitidos, y las reglas del pie.
- `templates/figure.mjs`: un script de Node autocontenido con un kit de figuras pequeño y una figura `sequence`. Ejecuta `node templates/figure.mjs out.svg` para escribir el SVG, u omite la ruta para imprimirlo.

Dentro del repositorio AI Engineering from Scratch, mira también `manuals/_shared/figkit.js` (el kit completo), `manuals/_shared/templates/` (un script por tipo) y `scripts/audit_manuals.js` (el lint de figuras).
