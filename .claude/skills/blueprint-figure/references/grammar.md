# Gramática de figuras: tokens, tonos, flechas, tamaños

Este archivo guarda los valores exactos que usa una figura. La habilidad hermana `course-style` guarda los tokens completos del curso. Los valores de abajo se copian aquí para que esta habilidad funcione sola.

## Tokens neutros

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--m-paper` | `#fafaf5` | `#0a0d1a` | página, relleno del círculo de paso, relleno de fila de tabla |
| `--m-panel` | `#f3f1e8` | `#121729` | fondo de figura, parche de recorte de etiqueta |
| `--m-panel-edge` | `#e4e1d4` | `#232a45` | borde de fila de tabla, marco de figura |
| `--m-ink` | `#1a1a1a` | `#e8e6dc` | texto por defecto, flechas de llamada y respuesta |
| `--m-ink-soft` | `#4a4a4a` | `#b4b2aa` | líneas secundarias, notas, nombres de campo |
| `--m-ink-mute` | `#6f6f6a` | `#8a8882` | rótulos, líneas de vida, aristas de árbol, rayado |
| `--m-accent` | `#3553ff` | `#6b8eff` | acento de plano técnico, fuera del cuerpo de la figura |

## Tokens de tono

Cada tono tiene una tinta (trazos, líneas de flecha, texto de color) y un relleno (fondo de caja).

| Tono | Tinta clara | Relleno claro | Tinta oscura | Relleno oscuro |
|---|---|---|---|---|
| `grey` | `#5e5e59` | `#ecebe3` | `#b9b7ae` | `rgba(232, 230, 220, 0.08)` |
| `blue` | `#2f5d9a` | `#e6edf6` | `#8fb3e8` | `rgba(110, 150, 220, 0.16)` |
| `teal` | `#18696a` | `#e1efee` | `#6cc4c2` | `rgba(80, 180, 175, 0.15)` |
| `violet` | `#5b4fa3` | `#ebe8f5` | `#b3a8ec` | `rgba(150, 135, 230, 0.16)` |
| `green` | `#336b40` | `#e5f0e4` | `#8fcf98` | `rgba(110, 190, 120, 0.15)` |
| `amber` | `#85590c` | `#f5ecd9` | `#e0b45c` | `rgba(220, 170, 70, 0.15)` |
| `plum` | `#8a3d72` | `#f4e6ef` | `#e29ccb` | `rgba(220, 130, 190, 0.15)` |
| `olive` | `#515f26` | `#eef0dc` | `#c3cf7e` | `rgba(180, 190, 100, 0.15)` |
| `indigo` | `#4b4f9e` | `#e9e9f6` | `#a9adf0` | `rgba(140, 145, 235, 0.16)` |
| `rose` | `#b0344d` | `#f7e4e7` | `#f08aa0` | `rgba(235, 110, 135, 0.16)` |

Escribe todos los colores del SVG como `var(--m-<token>, <light hex>)`. Ejemplo: `fill="var(--m-teal-fill, #e1efee)"`. La página anfitriona fija los valores oscuros en `[data-theme="dark"]`. Un archivo que se muestra sin la hoja de estilos del anfitrión, como una imagen de README, usa el hex claro.

Para añadir modo oscuro a una página anfitriona, copia la columna `Dark` en una regla `[data-theme="dark"] { ... }` con los mismos nombres `--m-`.

## Significados de tono fijos

Cuatro tonos significan lo mismo en todos los conjuntos de figuras:

| Tono | Significado |
|---|---|
| `rose` | fallo: errores, caídas, abortos, trabajo perdido |
| `grey` | fuera del tema: el host, el operador, fuera de alcance |
| `amber` | ciclo de vida: tareas, fases, máquinas de estados |
| `teal` | estado duradero: almacenamiento y registros confirmados |

Asigna `blue`, `violet`, `green`, `plum`, `olive` e `indigo` una vez por conjunto de figuras. Escribe la tabla (tono y significado) antes de dibujar la primera figura. Una tabla de ejemplo de un manual sobre un protocolo de agentes:

| Tono | Significado |
|---|---|
| `violet` | el agente cliente y lo que envía |
| `blue` | los agentes remotos, sus tarjetas y los mensajes que devuelven |
| `green` | partes y artefactos: el contenido que produce una tarea |
| `indigo` | flujos, suscripciones y notificaciones push |
| `plum` | el modelo o la lógica dentro de un agente |
| `olive` | herramientas y sistemas que un agente llama por sí solo |

## Estilos de flecha

Ocho estilos. No uses otros.

| Clave de estilo | Línea | Significa |
|---|---|---|
| `call` | tinta sólida | una llamada o petición |
| `reply` | tinta discontinua | una respuesta |
| `write` | teal sólido | una escritura duradera |
| `state` | ámbar discontinuo | un cambio de estado |
| `model` | ciruela sólido | una llamada al modelo o cómputo |
| `effect` | oliva discontinuo | un efecto fuera del sistema |
| `event` | índigo punteado | un flujo o un evento |
| `fail` | rosa discontinuo | un fallo |

Valores de trazo:

- Ancho de línea `1.2`.
- Discontinua: `stroke-dasharray="5 4"`.
- Punteada: `stroke-dasharray="1.5 3.5"` con `stroke-linecap="round"`.
- Trazados: `fill="none"` y `stroke-linejoin="round"`.
- Aristas de un árbol: estilo `call` con tono `ink-mute` y sin punta de flecha.

Marcador de punta de flecha, uno por tono, con el id `<figure-id>-head-<hue>`:

```xml
<marker id="fig-1-1-head-teal" viewBox="0 0 10 10" refX="9" refY="5"
  markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse"
  orient="auto-start-reverse">
  <path d="M0 1 L10 5 L0 9 z" fill="var(--m-teal-ink, #18696a)"/>
</marker>
```

Termina una flecha 1 unidad antes del borde de destino: `x2 = target.x - 1` para una caja a la derecha, `target.x + target.w + 1` para una caja a la izquierda. Así la punta del marcador toca el borde.

En la primera figura de un conjunto (figura 0.1), muestra cada estilo de flecha que use el conjunto. Etiqueta cada uno con su significado, por ejemplo `a durable write · solid teal`.

## Bordes

| Borde | Significa |
|---|---|
| sólido, tinta del tono | una parte o un estado normal |
| discontinuo (`5 4`) | interrumpido, opcional o ausente |
| doble (segundo rect insertado 3 unidades) | estado terminal |
| relleno rayado | tiempo de espera sobre una barra de línea de tiempo, nunca bajo texto |

## Tamaños de texto y métricas

| Elemento | Tamaño | Peso y tipo | Color |
|---|---|---|---|
| título de caja | 12.5 | 700, mono | ink |
| línea secundaria de caja | 11 | serif (`class="m-serif"` y `font-family`) | ink-soft |
| rótulo (encabezado de columna o grupo) | 11, mayúsculas, `letter-spacing="1.2"` | mono | ink-mute |
| etiqueta de flecha | 11.5 | mono | el tono de la flecha, o ink para llamada y respuesta |
| nota de flecha | 11, 15 unidades debajo de la flecha | serif | ink-soft |
| número de paso | 11 en un círculo de r 9 | mono | ink |
| texto de celda de tabla | 12 | mono | ink o ink-soft |

Cada elemento de texto lleva su propia fuente y su propio color. Así la figura se ve igual insertada en una página, en una imagen de README y en un manual:

- La raíz fija `font-family="JetBrains Mono, ui-monospace, monospace"` y `fill="var(--m-ink, #1a1a1a)"`. El texto sin `fill` toma el color de tinta de la raíz.
- Cada línea serif fija `class="m-serif"` y `font-family="Source Serif 4, Georgia, serif"`.
- Mantén el `fill` explícito en cada forma y en cada texto que use otro tono.

Mide el ancho del texto con estos factores:

- mono: `characters × size × 0.6`
- serif: `characters × size × 0.54`
- el espaciado de letras suma `(characters − 1) × spacing`
- la caja de texto va de `y − 0.78 × size` a `y + 0.22 × size`

Sin el atributo `font-family`, una línea serif se dibuja en mono en una página que no tiene la regla `.m-serif`. Entonces las líneas largas se salen de sus cajas.

## Formas

| Forma | Valores |
|---|---|
| línea de vida | `ink-mute`, ancho 1, `stroke-dasharray="2 3"` |
| círculo de paso | r 9, relleno paper, trazo ink de ancho 1, número en `y + 4` |
| punto | r 2.5 |
| regla | ancho 1, ink-mute salvo que la regla lleve significado |
| parche de recorte | `class="m-knock"`, relleno panel, 3 unidades más ancho de cada lado, 2 por encima del texto, altura size + 4 |
| patrón de rayado | 6 × 6 unidades de usuario, `patternTransform="rotate(45)"`, línea ink-mute con opacidad 0.4, rect con trazo ink-mute y opacidad 0.35 |

## Compases (animación opcional)

Una figura puede revelar sus partes en compases numerados. La figura sigue completa y legible cuando no se reproduce nada. Cada compás es un `<g data-beat="n">` (n de 1 a 40) que contiene:

- un `<animate attributeName="opacity" values="0;0;1">`
- un `<animateTransform type="translate" values="0 4;0 4;0 0">`
- `begin="indefinite"`, `fill="freeze"`, `calcMode="spline"`, `keySplines="0 0 1 1;0.23 1 0.32 1"`

El compás n empieza en `(n − 1) × 0.6` s y aparece con un fundido de 0.45 s. El script de la página anfitriona inicia las animaciones. Para animación dentro de lecciones, usa la habilidad hermana `motion-figure`.
