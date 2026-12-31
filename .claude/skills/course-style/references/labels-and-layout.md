# Etiquetas y disposición

## Etiquetas FIG_ de las figuras del curso

Las figuras del curso para lecciones, el README y la portada usan un único número
global.

| Forma | Ejemplo | Dónde |
|---|---|---|
| figura | `FIG_005` | arriba a la izquierda de una figura, nombre de archivo, texto alternativo |
| subfigura | `FIG_005.A` | un panel o una tarjeta de un conjunto |
| etiqueta con título | `FIG_001 · FORWARD PASS` | cabeza de figura en una página |
| pie de imagen | `FIG_001 · A` | pie de tarjeta del README en `<sub>` |
| simulación con nombre | `FIG_AGT · An interactive simulation` | explicadores interactivos |
| línea de pie | `© FIG_005 · MULTI-HEAD ATTENTION · MIT` | abajo a la derecha de una figura hero |
| línea meta | `PHASE 07 · LESSON 01 · MULTI-HEAD ATTENTION` | arriba a la derecha de una figura hero |

Reglas:

- El número tiene tres dígitos con ceros a la izquierda. Nunca cambia y nunca se
  reutiliza.
- Los números `001` a `099` pertenecen a figuras tempranas del currículo, fases
  0 a 7. Los números desde `100` van en el orden en que se escriben.
- Una subfigura usa un sufijo de letra MAYSŪSCULA: `.A`, `.B`, `.C`. Una variante
  para pantalla estrecha usa `.M`.
- El separador es un punto medio `·` con un espacio a cada lado. No uses raya de
  guion ni dos puntos como separador.
- La parte del título va en MAYSŪSCULAS. Una simulación con nombre usa MAYSŪSCULA
  inicial tras el punto.
- El pie del README debe coincidir con `FIG_\d{3}\s*·\s*[A-Z]`. Los README
  traducidos lo mantienen byte a byte, con una letra MAYSŪSCULA latina.
- El nombre de archivo es `<NNN>-<slug>.svg`, como
  `005-transformer-attention-heads.svg`. Un archivo de subfigura es
  `<NNN>-<letter>-<slug>.svg`, como `001-a-prompts.svg`.
- El texto raíz `aria-label` o `alt` empieza por la etiqueta, luego dos puntos y
  luego una descripción llana: `FIG_001.A: a prompt, an instruction document sent to a model`.
- Añade una fila por figura a la tabla índice de figuras: número FIG, slug, fase,
  lección, fecha de alta, nota de una línea.

Cabeza de figura hero, a 1200 unidades de ancho:

```svg
<text class="mono bp" x="40" y="44" font-size="11" letter-spacing="2.4">FIG_005</text>
<text class="mono mute" x="1160" y="44" font-size="11" letter-spacing="2.4" text-anchor="end">PHASE 07 · LESSON 01 · MULTI-HEAD ATTENTION</text>
<line x1="40" y1="64" x2="1160" y2="64" stroke="#3553ff" stroke-width="0.6" stroke-opacity="0.35"/>
```

## Etiquetas de figuras de manual

Los manuales numeran las figuras por parte, no por el número global FIG_.

| Elemento | Formato | Ejemplo |
|---|---|---|
| número de figura mostrado | `Fig. <part>.<n>` | `Fig. 4.1` |
| id de figura | `fig-<part>-<n>` | `fig-4-1` |
| figura de front matter | `Fig. 0.<n>` | `Fig. 0.1` enseña la gramática de flechas y colores |
| figura de parte de referencia | `Fig. R.<n>` | `Fig. R.2` |
| figura de portada | `Plate I` | una por manual |
| columna del índice de figuras | `Fig.` | junto a la afirmación que hace cada figura |

La cabeza de figura muestra tres partes en orden: el número, el título en
minúsculas y el tipo. Los nueve tipos son `sequence`, `structure`, `flow`,
`comparison`, `timeline`, `tree`, `state`, `decision` y `layers`.

El pie empieza por la afirmación en negrita. La afirmación es una frase de como
máximo 28 palabras que termina en punto. Después el pie dice cómo leer la figura
y nombra su archivo fuente.

Todo `id` dentro de una figura de manual empieza por el id de la figura, porque
todas las figuras comparten una página.

## Etiquetas de widgets

Un widget interactivo de lección tiene una fila de cabeza con dos partes:

- El nombre, en MAYSŪSCULAS, en `--blueprint`: `KV-CACHE SIZER`, `GRADIENT DESCENT`, `RAG CHUNKING`.
- La acción, en minúsculas, en `--ink-soft`: `drag the learning rate`, `pick a schedule`.

Mantén el nombre en cuatro palabras o menos. Empieza la acción por un verbo.

## Tarjetas

Las tarjetas van en una cuadrícula y usan esquinas rectas.

```css
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
  padding: 14px;
}
.card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 170px;
  padding: 16px;
  border: 1px solid var(--rule-soft);
  background: var(--bg);
  color: var(--ink);
}
.card h3 { margin: 0; font-size: 1.45rem; line-height: 1.05; }
.card p { margin: 0; font-size: 0.92rem; color: var(--ink-soft); }
```

Estados de tarjeta:

| Estado | Borde | Sombra | Texto |
|---|---|---|---|
| default | `1px solid var(--rule-soft)` | ninguno | `--ink`, cuerpo en `--ink-soft` |
| ready (un enlace) | `2px solid var(--blueprint)` | `4px 4px 0 var(--blueprint-tint-strong)` | como default |
| ready en hover | como ready | `6px 6px 0 var(--blueprint)`, con `translate(-2px, -2px)` | como default |
| planned | `1px dashed`, fondo transparente | ninguno | título y cuerpo en `--ink-mute` |

- La fila superior contiene la línea meta y una insignia, con
  `justify-content: space-between` y un espacio de 6px.
- La fila de pie usa `margin-top: auto`, para que quede abajo en todas las
  tarjetas.
- Una barra de progreso en un pie mide 6px de alto sobre
  `--blueprint-tint-strong`.
- Por debajo de 560px la cuadrícula es una columna.
- El cambio en hover usa `--motion-feedback` con `--ease-out`. Quítalo bajo
  movimiento reducido.

## Marcos de figura

Un marco de figura de lección:

| Parte | Valor |
|---|---|
| marco | `1px solid var(--rule-soft)`, fondo `--bg`, margen `28px 0`, sin relleno |
| cabeza | fila flex, `padding: 12px 16px`, borde inferior `1px solid var(--rule-soft)` |
| cuerpo | `padding: 16px` |
| controles | dos columnas con un espacio de `12px 24px`, una columna por debajo de 640px |
| salida | borde superior `1px dashed var(--rule-soft)`, `margin-top: 18px`, `padding-top: 14px` |
| número grande | mono `2rem`, `--blueprint`, números tabulares |
| pie | serif `0.92rem`, `--ink-soft`, `line-height: 1.5`, `padding: 12px 16px`, borde superior |
| SVG animado | ancho máximo 760px |

## Disposición de página

- Contenedor de contenido: `max-width: 1200px`, relleno lateral `32px`.
- Cabecera: fija, 64px de alto, ancho interior hasta 1360px, borde inferior
  `1px solid var(--rule-soft)`.
- Los encabezados anclados esquivan la cabecera con `scroll-padding-top: 96px`.
- Modal: hasta 820px de ancho, borde `1px solid var(--ink)`, `--shadow-hard-lg`.
- Separador de sección: la regla discontinua, una banda de 6px de trazos
  blueprint de 4px sobre una fila de trazos tint.
