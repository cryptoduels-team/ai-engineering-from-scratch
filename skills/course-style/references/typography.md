# Tipografía

El curso usa tres familias. La fuente de display es una fuente de píxeles para
encabezados. La serif lleva el texto de lectura. La mono lleva etiquetas, líneas
meta, texto de figura y código.

## Pilas de fuentes

Copia estas pilas exactamente. El sitio y los tokens de figura usan las mismas
listas.

```css
--font-display: 'VT323', ui-monospace, 'JetBrains Mono', monospace;
--font-body: 'Source Serif 4', 'Source Serif Pro', 'Iowan Old Style', Georgia, serif;
--font-mono: 'JetBrains Mono', ui-monospace, 'Consolas', monospace;
--font-heading: var(--font-display);
```

Dentro de una figura, usa los nombres `--m-`: `--m-font-display`,
`--m-font-body`, `--m-font-mono`. Contienen las mismas listas.

## Carga

Carga las tres familias con una sola petición en el head del documento:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
```

Usa solo los pesos 400, 500 y 700 de la mono. Usa pesos serif de 400 a 700.
VT323 tiene un solo peso, así que los encabezados usan `font-weight: 400`.

Un SVG mostrado con `<img>` no puede usar las fuentes web de la página. Dale la
pila completa, para que el navegador elija una fuente local.

## Escala tipográfica

| Elemento | Familia | Tamaño | Otros |
|---|---|---|---|
| `body` | body | `18px` | `line-height: 1.62`, `hyphens: none` |
| `p` | body | `1rem` | `line-height: 1.62` |
| `h1` | display | `clamp(min(2.4rem, 12vw), 6vw, 4.4rem)` | todos los encabezados de abajo |
| `h2` | display | `clamp(min(1.8rem, 9vw), 4vw, 2.6rem)` | |
| `h3` | display | `clamp(min(1.2rem, 6vw), 2.6vw, 1.6rem)` | |
| `h4` | display | `1.1rem` | |
| drop cap | display | `4.2rem` | `line-height: 0.85`, color `--blueprint` |
| logo | display | `1.6rem` | MAYSŪSCULAS, `letter-spacing: 0.04em` |
| code, kbd, samp | mono | hereda | |

Todos los encabezados `h1` a `h4` comparten estos valores:

```css
font-family: var(--font-display);
font-weight: 400;
line-height: 1;
letter-spacing: 0.02em;
text-transform: uppercase;
color: var(--blueprint);
overflow-wrap: break-word;
```

## Estilos de etiqueta

Las etiquetas son mono, en MAYSŪSCULAS y con tracking. Usa una de estas clases y
no inventes un tamaño nuevo.

| Clase | Tamaño | Peso | Interletraje | Color |
|---|---|---|---|---|
| `.label` | `0.72rem` | 500 | `0.12em` | `--ink-soft` |
| `.fig-label` | `0.7rem` | 500 | `0.16em` | `--blueprint` |
| widget head (`.lf-head`) | `0.68rem` | hereda | `0.16em` | `--ink-soft`, con el nombre en `--blueprint` |
| widget control label | `0.7rem` | hereda | `0.08em` | `--ink-soft`, con el valor en `--blueprint` |
| card meta | `0.64rem` | hereda | `0.1em` | `--ink-mute` |
| card foot | `0.68rem` | hereda | `0.08em` | `--blueprint` |
| footer text and links | `0.78rem` | hereda | `0.06em` | `--ink-mute` o `--ink-soft` |
| part number in a modal | `0.78rem` | 500 | `0.16em` | `--blueprint` |

Los números que cambian, como recuentos, valores y porcentajes, usan
`font-variant-numeric: tabular-nums`.

## Texto de figura

- El texto de figura es mono, o serif con la clase `m-serif`. El mínimo es de
  11 unidades en un viewBox de 640 unidades de ancho. En pantalla son 11px. En
  impresión son unos 8pt.
- Las figuras hero anchas de 1200 unidades usan 11 unidades para la etiqueta
  FIG_ y 10 unidades para la línea de pie.
- Usa un elemento `<text>` por línea. No posiciones hijos `<tspan>`.
- Acorta una etiqueta que no quepa, o muévela fuera con una línea guía. Nunca
  la encojas por debajo del mínimo ni añadas puntos suspensivos.
