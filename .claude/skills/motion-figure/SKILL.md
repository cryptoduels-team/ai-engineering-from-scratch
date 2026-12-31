---
name: motion-figure
version: 1.1.0
description: >
  Construye figuras que se mueven o responden al lector, en tres niveles: animaciones
  SMIL y widgets con deslizador dentro de lecciones, figuras interactivas de mecanismo
  que muestran las partes con nombre de un sistema real con un veredicto calculado, y
  bandas de dither ordenado en la paleta del curso.
  Frases de activación: "animated figure", "add a slider widget", "interactive figure",
  "show how this system works", "make this diagram move", "dither masthead",
  "mechanism figure", "figure fence".
tags: [figures, svg, smil, animation, interactive, dither]
---

# Motion figure

Esta habilidad hace figuras que se mueven o responden a la entrada. Tiene tres niveles. Úsala con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

| Nivel | Qué hace | Dónde va |
|---|---|---|
| 1. Figura de lección | Animación SMIL declarativa, o un widget con deslizador que redibuja un SVG. Los dos se montan desde un cerco ```figure. | Lecciones del curso |
| 2. Figura de mecanismo | Un panel HTML que muestra las partes con nombre de un sistema. El lector mueve un control y lee un veredicto calculado. | Páginas independientes, README, ensayos, el sitio del curso fuera de las lecciones |
| 3. Campo de dither | Una banda WebGL de puntos de dither ordenado en los colores de papel, acento y tinta, con cuatro movimientos sembrados. | Cabeceras de página y separadores de sección |

El nivel 1 tiene más reglas, porque el entorno de las lecciones tiene límites duros. Los niveles 2 y 3 tienen sus propios archivos de referencia.

## Cuándo usarla

- Una lección explica un proceso que cambia con el tiempo: un token que pasa por etapas, una cola que se llena, un bucle que se repite.
- Una lección explica una fórmula donde una entrada cambia la salida: tasa de aprendizaje, temperatura, tamaño de fragmento, tamaño de lote.
- Un autor escribe «animate this figure», «add a slider» o «make the diagram interactive».
- Una página necesita una demostración donde el lector cambia una cosa y ve qué hace el sistema: una caché, una cola, una ventana de contexto, un enrutador. Usa el nivel 2.
- Una página necesita una cabecera de movimiento lento en los colores del curso. Usa el nivel 3.

## Cuándo no usarla

- La idea es una estructura fija sin eje de tiempo y sin entrada. Haz una figura SVG estática. La habilidad hermana `blueprint-figure` cubre las figuras estáticas.
- La página es una página explicativa completa con su propio modelo de estados y geometría de máquina. La habilidad hermana `isometric-explainer` cubre eso.
- Solo necesitas paleta, fuentes o reglas de prosa. La habilidad hermana `course-style` guarda eso. Esta habilidad copia las partes que necesita en `references/tokens.md`.

## Método

1. Escribe una frase que nombre el único cambio que muestra la figura. Si necesitas dos frases, haz dos figuras.
2. Elige el nivel. Dentro de una lección, usa el nivel 1. Para el nivel 2, lee `references/mechanism-figures.md` y empieza por `templates/mechanism.html`. Para el nivel 3, lee `references/dither-fields.md` y copia `templates/dither.js`. Los pasos de abajo son para el nivel 1. En el nivel 1, usa una figura animada cuando el tiempo es la variable. Usa un widget con deslizador cuando un número es la variable.
3. Elige un nombre en kebab case, por ejemplo `request-path` o `context-budget`. Busca primero ese nombre en el registro. Un módulo posterior que registre el mismo nombre sustituye a la figura anterior.
4. Pon el código en un archivo de módulo llamado `figures-<topic>.js`. Envuélvelo en una IIFE, lee `window.LF` y sal temprano si falta.
5. Escribe una función de figura `function (host, cfg)`. Añade una tarjeta `.lf` a `host` y puede devolver una función de liberación.
6. Construye la tarjeta: `.lf-head` con un `.lf-label` en mayúsculas y una pista corta, `.lf-body`, y `.lf-cap` con el pie de figura.
7. Usa `viewBox="0 0 520 H"` para el SVG. La mayoría de las figuras del curso usan un H de 200 a 250. Una sola barra necesita menos.
8. Añade un `<title>` y un `<desc>` con ids que crees una vez, fuera de cualquier función de pintado.
9. Para una figura animada, añade primero las entradas y después un bucle lento. Sigue `references/smil-rules.md` línea por línea.
10. Para un widget con deslizador, define `state._render` antes de llamar a `LF.slider` o `LF.select`. Después llama a `state._render()` una vez al final.
11. Llama a `LF.register({ 'your-name': fn })` al final del módulo.
12. En el Markdown de la lección, añade el cerco. Pon el nombre en la primera línea y la configuración JSON opcional después:

    ````markdown
    ```figure
    context-budget {"windowK": 32}
    ```
    ````

13. Ejecuta las comprobaciones de «Comprueba antes de terminar». Mira la figura en tema claro, tema oscuro, a 375 px de ancho y con movimiento reducido activado.

## Cómo monta la página una figura

- El analizador de Markdown convierte el cerco en `<div class="lesson-figure" data-figure="name {json}">`.
- La construcción del sitio escanea el Markdown de las lecciones buscando nombres de cerco. Encuentra el archivo de módulo que contiene el nombre entre comillas y escribe un manifiesto. Un nombre de cerco sin proveedor detiene la construcción.
- La página carga solo los módulos que necesita la lección, en un orden fijo. Los archivos de módulo nuevos van después de los listados, en orden alfabético.
- La función de montaje lee la primera palabra como nombre y analiza el resto como JSON. Un JSON malo da un `cfg` vacío.
- Si la función de figura lanza un error, el entorno vacía el host y registra un aviso. El resto de la lección se sigue dibujando.
- Después del montaje, el entorno añade un título, una descripción, `role="img"` y etiquetas de control si faltan. Añade un botón Pause cuando la figura tiene animación SMIL, y un botón Replay cuando alguna animación se reproduce una vez.
- El entorno pausa la animación cuando la figura sale de la ventana, cuando la pestaña está oculta y cuando el lector pulsa Pause. Con movimiento reducido o impresión, muestra el fotograma estático.

`references/toolkit.md` describe cada función del entorno y tiene dos módulos de ejemplo completos.

## Reglas

Figuras animadas:

1. Usa solo `<animate>`, `<animateTransform>` y `<animateMotion>`. No uses `setInterval` ni `requestAnimationFrame` en una figura.
2. Mantén cada figura en 55 elementos SVG o menos.
3. Las entradas van de opacidad 0 y escala 0.95 a opacidad 1 y escala 1. Nunca empieces una escala en 0.
4. Las entradas usan `calcMode="spline"` y `keySplines="0.23 1 0.32 1"`. La duración de entrada es de 0.5 a 0.6 s.
5. Escalona los inicios de entrada de 0.05 a 0.4 s. Las salidas son más cortas que las entradas.
6. Los bucles duran de 2.5 a 6 s y usan `repeatCount="indefinite"`. No pongas `fill="freeze"` en un bucle, porque el entorno entonces lo reproduce una vez.
7. Cada lista `keyTimes` tiene tantas entradas como `values`. Empieza en 0, termina en 1 y nunca decrece.
8. Cada lista `keySplines` tiene una entrada menos que `keyTimes`. Úsala solo con `calcMode="spline"`.
9. Un `animateMotion` con `keyPoints` usa `calcMode="linear"`. Su número de keyPoints es igual a su número de keyTimes. No lleva `values`.
10. No pongas `var()` en un valor anidado de `fill` o `stroke`. Anima la opacidad de un segundo elemento que tenga el color de destino.
11. Los bucles animan solo opacidad, transform, `stroke-dashoffset` o movimiento a lo largo de un trazado. El entorno hace que cualquier animación de x, y, x1, y1, x2, y2, width, height, r, cx, cy, rx o ry se reproduzca una vez.
12. El fotograma en el `data-static-time` del host (1.5 s por defecto) está completo y es legible. Fija el atributo en el host cuando un momento posterior muestre el estado completo. En ese fotograma ningún elemento móvil se apoya sobre una etiqueta, y nunca se ven juntos dos estados de una misma etiqueta.
13. Escala un elemento alrededor de su centro. Dibuja el contenido de un grupo alrededor de (0, 0) y mueve el grupo con `translate`. Añade la escala con `additive="sum"`.

Widgets con deslizador:

14. Escribe solo ES5: `var`, expresiones de función, concatenación de cadenas. Sin funciones flecha, `let`, `const` ni plantillas de cadena.
15. Define `state._render` antes de la primera llamada a `LF.slider` o `LF.select`. El deslizador envuelve la función de pintado cuando lo creas.
16. En `state._render`, quita todos los hijos SVG y añádelos otra vez. No edites nodos en su sitio.
17. Crea los ids una vez, fuera de `state._render`. El entorno quita los atributos que los nodos nuevos no tienen, incluidos los ids.
18. Haz crecer las barras por longitud o por `stroke-dasharray` en un trazado. No las hagas crecer con escala, porque los nodos reconciliados escalan desde su centro.
19. Mantén cada etiqueta de deslizador corta y en minúsculas con la unidad entre paréntesis, por ejemplo `chunk size (tokens)`.

Ambos tipos:

20. Toma cada color de una variable CSS con el valor del tema claro como su defecto, por ejemplo `var(--blueprint,#3553ff)`. Usa hex literal solo cuando ninguna variable sirva.
21. Usa como máximo un color de acento (`--blueprint`) para el tema principal y `--warn` para un segundo estado. Usa los tokens de tinta y regla para el resto.
22. Pon el texto SVG a 12 unidades o más, en `var(--font-mono)`. Si las etiquetas deben ser más pequeñas, dale al SVG un ancho mínimo de 500 px y deja que haga scroll lateral. Dimensiona cada caja a partir de su texto con `LF.textWidth`, y ajusta una etiqueta larga con `LF.wrapText`. Dimensiona una celda de matriz por el ancho y el alto, y toma el menor. Ninguna línea ni borde de caja cruza una etiqueta, y ninguna etiqueta es más ancha que la caja que tiene detrás.
23. Mide el tamaño de la etiqueta en un teléfono. En una pantalla de 375 px, un SVG de 520 unidades dentro de la tarjeta se dibujó con 279 px de ancho. Una etiqueta de 12 unidades se dibujó entonces a unos 6.4 px.
24. Escribe el pie de figura en inglés técnico llano. Nombra qué significa cada color. Mantén las frases en 25 palabras o menos.
25. Pon la etiqueta de `.lf-label` en mayúsculas, de dos a cuatro palabras.

Figuras de mecanismo (nivel 2):

26. Muestra nombres reales y números reales: nombres de archivo, claves, recuentos de tokens. Nunca `item 1` ni una barra gris sin nombre.
27. Dale al lector un solo control: paso, deslizador, interruptor, reproducir o detener una parte.
28. Termina con una línea de veredicto en texto, calculada a partir de los números del cuerpo. Nunca escribas un resultado fijo.
29. Ejecuta una vez cuando el 35 por ciento de la figura es visible, añade un botón Replay y nunca hagas bucle.
30. Anima solo `transform` y `opacity`, con `cubic-bezier(0.23, 1, 0.32, 1)`. Pulsación de 120 a 160 ms, revelado de 200 a 300 ms, pliegue de 380 a 500 ms.
31. Escalona las listas de 30 a 70 ms por elemento, solo para los 8 primeros elementos.
32. Mantén cada etiqueta entera en cada fotograma: sin puntos suspensivos, sin solape, sin texto sobre puntos. Texto de 11 px o más, veredicto de 12.5 px o más.
33. A 320 px, apila los paneles en una columna y dale a cada control un área táctil de 40 px.
34. Usa un mecanismo que ninguna otra página del sitio use, y añádelo a la tabla de mecanismos del sitio.

Campos de dither (nivel 3):

35. Lee los colores de `--bg`, `--blueprint` y `--ink`, y redibuja cuando cambie `data-theme`.
36. Dibuja a 30 fotogramas por segundo como máximo, y solo mientras la banda es visible.
37. Con movimiento reducido, dibuja un solo fotograma estático. Sin WebGL, muestra un rayado estático.
38. Marca la banda con `aria-hidden="true"` y no pongas texto sobre los puntos salvo la pastilla de etiqueta.

## Comprueba antes de terminar

- [ ] El nombre del cerco coincide exactamente con el nombre registrado, y ningún otro módulo lo registra.
- [ ] El módulo no tiene `=>`, `let`, `const` ni cadenas con comillas invertidas.
- [ ] El módulo no tiene `setInterval` ni `requestAnimationFrame`.
- [ ] El validador de `references/smil-rules.md` devuelve una lista vacía para el host montado.
- [ ] Cada figura animada tiene 55 elementos SVG o menos.
- [ ] Cada bucle tiene una duración de 2.5 a 6 s.
- [ ] Ningún bucle anima un atributo de geometría de la regla 11.
- [ ] Con movimiento reducido activado, la figura muestra una imagen completa y no falta ningún elemento.
- [ ] En tema oscuro, cada línea y etiqueta se ve.
- [ ] A 375 px de ancho, cada etiqueta se lee y la página no tiene scroll lateral fuera de la figura.
- [ ] Dentro del repositorio del curso, `node scripts/audit_lesson_figures.js --only <name>` imprime `TOTAL 0`. Monta la figura en Chrome a ancho de escritorio y de teléfono, en el fotograma estático y en dos momentos de la animación. Falla ante etiquetas que se solapan, etiquetas o formas cerradas que salen del viewBox, texto de menos de 9 px, un dibujo que necesita scroll lateral a ancho de escritorio, una etiqueta bajo una forma o cruzada por un trazo, una etiqueta más ancha que su caja y cajas con contorno que se solapan. La comprobación de texto admite 0.5 px de redondeo. Lee las imágenes de `--shots <dir>` y vuelve a disponer la región que falla. No muevas una sola etiqueta hasta que baje el recuento. La fuente más pequeña en unidades del viewBox fija las dos últimas: a un dibujo de 728 px de ancho, el texto necesita `9 x viewBox width / 728` unidades o más.
- [ ] Para un widget, mover cada deslizador a su mínimo y a su máximo no da ningún `NaN`, ningún ancho negativo ni errores de consola.
- [ ] El SVG tiene un título y una descripción, y sus ids siguen iguales después de mover un deslizador.
- [ ] El pie de figura nombra cada color que usa la figura.
- [ ] Nivel 2: pasa cada elemento de la lista de comprobación al final de `references/mechanism-figures.md`.
- [ ] Nivel 3: pasa cada elemento de la lista de comprobación al final de `references/dither-fields.md`.

## Archivos

- `references/smil-rules.md`: las doce reglas SMIL completas, qué evita cada regla y un validador que puedes ejecutar en la consola del navegador.
- `references/toolkit.md`: las funciones de `LF` y la secuencia de montaje. También tiene un widget con deslizador completo, una figura SMIL completa y una página de vista previa para usar fuera del sitio del curso.
- `references/tokens.md`: tokens de color para los temas claro y oscuro, fuentes y valores de tiempo del movimiento.
- `references/mechanism-figures.md`: nivel 2. Nombres reales, figuras rechazadas, formas de mecanismo, anatomía, veredicto, presupuesto de movimiento y comprobaciones.
- `references/dither-fields.md`: nivel 3. Cómo dibuja el shader, los cuatro movimientos, el marcado, las reglas, las barras con dither y las comprobaciones.
- `templates/mechanism.html`: una figura de nivel 2 completa, una caché LRU con un control de tamaño, que se abre en cualquier navegador.
- `templates/dither.js`: un script de nivel 3 completo. Cárgalo y añade `<div class="dither" data-seed="...">`.

Dentro del repositorio AI Engineering from Scratch, mira también `site/lesson-figures.js` para el entorno y `site/figures-*.js` para más figuras.
