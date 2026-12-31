# Tokens para figuras de movimiento

Estos valores salen de la hoja de estilos del curso. La habilidad hermana `course-style` guarda el conjunto completo. Este archivo copia solo lo que necesita una figura de movimiento, así esta habilidad funciona sola.

## Tokens de color

El tema claro es el valor por defecto y vive en `:root`. El tema oscuro vive en `[data-theme="dark"]`.

| Token | Claro | Oscuro | Uso en una figura |
|---|---|---|---|
| `--bg` | `#fafaf5` | `#0a0d1a` | fondo de tarjeta y de SVG, contornos de puntos |
| `--bg-surface` | `#f3f1e8` | `#131830` | relleno de caja |
| `--ink` | `#1a1a1a` | `#e8e6dc` | etiquetas principales |
| `--ink-soft` | `#4a4a4a` | `#a8a6a0` | líneas y etiquetas secundarias |
| `--ink-mute` | `#7a7a78` | `#7a7878` | etiquetas de eje, la serie «otra» |
| `--rule-soft` | `rgba(26, 26, 26, 0.16)` | `rgba(232, 230, 220, 0.18)` | trazos de caja, pistas, líneas de rejilla |
| `--blueprint` | `#3553ff` | `#6b8eff` | el único acento: el tema de la figura |
| `--blueprint-tint` | `rgba(53, 83, 255, 0.08)` | `rgba(107, 142, 255, 0.12)` | fondos pulsados o activos |
| `--blueprint-tint-strong` | `rgba(53, 83, 255, 0.18)` | `rgba(107, 142, 255, 0.22)` | celdas fusionadas o seleccionadas |
| `--warn` | `#b8870f` | `#d4a83d` | el segundo estado: sobre presupuesto, fallo, la otra clase |

Escribe cada color como `var(--token,<light value>)`. Ejemplo: `var(--ink-mute,#7a7a78)`.

Estas son las constantes de color que los módulos del curso declaran al principio de un archivo:

```js
var INK = 'var(--ink,#1a1a1a)', SOFT = 'var(--ink-soft,#555)', MUTE = 'var(--ink-mute,#777)';
var BP = 'var(--blueprint,#3553ff)', BG = 'var(--bg,#fafaf5)', SURF = 'var(--bg-surface,#eee)';
var RULE = 'var(--rule-soft,#ddd)', WARN = 'var(--warn,#b8870f)';
```

## Fuentes

| Token | Valor | Uso |
|---|---|---|
| `--font-mono` | `'JetBrains Mono', ui-monospace, 'Consolas', monospace` | todo el texto SVG, etiquetas de control, la fila de cabecera |
| `--font-body` | `'Source Serif 4', 'Source Serif Pro', 'Iowan Old Style', Georgia, serif` | el pie de figura |
| `--font-display` | `'VT323', ui-monospace, 'JetBrains Mono', monospace` | números de estado grandes |

## Tokens de movimiento

| Token | Valor | Uso |
|---|---|---|
| `--motion-press` | `160ms` | escala de pulsación de botón (0.97) |
| `--motion-feedback` | `180ms` | cambio de color y borde al pasar el puntero o al enfocar |
| `--motion-enter` | `220ms` | opacidad y transform de nodos reconciliados |
| `--motion-drawer` | `250ms` | cajones y paneles |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | entradas y respuesta |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | movimiento entre dos puntos de reposo |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | cajones |

El spline SMIL `0.23 1 0.32 1` es la misma curva que `--ease-out`.

## Valores de tiempo SMIL

| Elemento | Valor |
|---|---|
| Duración de entrada | 0.5 a 0.6 s |
| Inicio de entrada | opacidad 0, escala 0.95 |
| Escalón entre entradas | 0.05 a 0.4 s |
| Duración de bucle | 2.5 a 6 s |
| Tiempo del fotograma estático | `data-static-time` en el host, 1.5 s por defecto |
| Presupuesto de elementos | 55 elementos SVG por figura |
| Tamaño mínimo de etiqueta | 12 unidades SVG |

## Clases de tarjeta

| Clase | Parte |
|---|---|
| `.lf` | la tarjeta |
| `.lf-head` | fila de cabecera: mono mayúscula, 0.68 rem, espaciado de letras 0.16 em |
| `.lf-label` | nombre de la figura dentro de la cabecera, en `--blueprint` |
| `.lf-body` | controles y salida, 16 px de relleno |
| `.lf-grid` | dos columnas de control, una columna por debajo de 640 px |
| `.lf-ctrl` | un control: etiqueta, valor, entrada |
| `.lf-out` | área de salida bajo una regla discontinua |
| `.lf-num` | número grande, 2 rem, `--blueprint` |
| `.lf-meta` | una línea corta de texto mono bajo el número |
| `.lf-formula` | la fórmula con los valores actuales |
| `.lf-cap` | pie de figura en la fuente del cuerpo |

## Movimiento reducido

Con `prefers-reduced-motion: reduce`, el entorno muestra el fotograma estático y desactiva el botón Pause con el texto «Motion reduced». Los nodos reconciliados conservan solo las transiciones de opacidad, fill y stroke. Las transiciones de transform se detienen.
