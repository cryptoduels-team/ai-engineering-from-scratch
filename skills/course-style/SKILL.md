---
name: course-style
version: 1.0.0
description: >
  La referencia visual y de redacción compartida para las páginas, figuras y
  manuales de AI Engineering from Scratch.
  Úsala para los tokens de color en claro y oscuro, las pilas de fuentes,
  formatos de etiqueta FIG_ y disposición de tarjetas.
  Úsala para las reglas de inglés técnico sencillo y los valores por defecto de
  accesibilidad y movimiento reducido.
  Frases activadoras: "course style", "blueprint palette", "course tokens", "FIG label",
  "plain technical English", "check my prose", "course fonts", "dark mode tokens"
tags: [design-system, tokens, typography, writing, accessibility]
---

# Course style

Esta skill es la capa de referencia para el aspecto y la voz de AI Engineering
from Scratch. Otras skills de oficio apuntan aquí para valores exactos:
blueprint-figure, motion-figure, isometric-explainer y write-manual. Úsala con
Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md. No
tiene un método de dibujo propio. Te dice qué color, fuente, etiqueta, espaciado
y palabra usar, y cómo comprobar cada uno.

## Cuándo usarla

- Escribes o revisas una página, una tarjeta, una figura o un manual del curso.
- Necesitas un valor de token para el modo claro u oscuro.
- Necesitas el formato de etiqueta de una figura, una subfigura o un widget.
- Necesitas contrastar la prosa con las reglas de inglés técnico sencillo.
- Añades movimiento y necesitas la temporización, el easing y el comportamiento
  de movimiento reducido.

## Cuándo no usarla

- Dibujas una figura SVG estática. Usa blueprint-figure, que cita esta skill.
- Construyes una figura animada o con deslizador. Usa motion-figure.
- Construyes un explicador de máquina isométrica. Usa isometric-explainer.
- Escribes un manual completo. Usa write-manual para la estructura y la
  auditoría.
- La página pertenece a otro producto con su propia marca.

## Método

1. Fija el tema. Pon los tokens claros en `:root` y los oscuros en
   `[data-theme="dark"]`. Cópialos de `references/tokens.md`.
2. Elige el conjunto de tokens. Las páginas usan los tokens del sitio. Las
   figuras de manual usan los tokens `--m-`.
3. Carga las tres fuentes con el enlace exacto de `references/typography.md`.
   Usa las pilas tal como se dan.
4. Da a cada figura una etiqueta con el formato de
   `references/labels-and-layout.md`.
5. Construye tarjetas y marcos de figura con las medidas de
   `references/labels-and-layout.md`.
6. Añade movimiento solo con los tokens de movimiento. Añade el bloque de
   movimiento reducido de `references/accessibility.md`.
7. Escribe la prosa. Después comprueba cada línea contra
   `references/plain-english.md`.
8. Ejecuta la lista de comprobación de abajo. Corrige cada fallo antes de
   terminar.

## Reglas

### Color

- Usa un acento por página: `--blueprint` (`#3553ff` en claro, `#6b8eff` en
  oscuro). Los tokens de estado y los tonos de figura de manual son los únicos
  otros colores.
- Escribe cada color como variable CSS. Un valor hex está permitido solo como
  valor por defecto dentro de `var()`.
- Define cada token en ambos temas. Un token sin valor oscuro es un defecto.
- Pon el texto del cuerpo solo en `--ink` o `--ink-soft`.
- No uses `--ink-mute` ni `--warn` para texto del cuerpo. Su contraste sobre el
  papel está por debajo de 4.5:1.
- Mantén los cuatro tonos fijos de figura: rose para fallo, grey para lo
  externo, amber para ciclo de vida, teal para estado durable.
- No uses degradados, salvo la cuadrícula de puntos del papel y la regla
  discontinua. No uses esquinas redondeadas en tarjetas ni marcos.

### Tipografía

- Los encabezados usan la fuente display, peso 400, MAYSŪSCULAS, interletraje
  0.02em, color `--blueprint`.
- El texto del cuerpo usa la serif a 18px con altura de línea 1.62.
- Las etiquetas, las líneas meta y el código usan la mono, en MAYSŪSCULAS las
  etiquetas, con interletraje de 0.06em a 0.16em.
- El texto de figura mide al menos 11 unidades a un ancho de 640 unidades.

### Etiquetas

- El número de una figura del curso es `FIG_` más tres dígitos, como `FIG_005`.
  Los números nunca se reutilizan.
- Una subfigura añade un punto y una letra MAYSŪSCULA: `FIG_005.A`.
- Separa las partes de la etiqueta con un punto medio y un espacio a cada lado:
  `FIG_001 · FORWARD PASS`.
- Una figura de manual es `Fig. <part>.<n>`, como `Fig. 4.1`. Su id es
  `fig-4-1`.

### Prosa

- Las frases tienen como máximo 25 palabras. Las instrucciones tienen como
  máximo 20 palabras y van en imperativo.
- Un párrafo tiene un tema y como máximo seis frases.
- No uses rayas de guion, ni guiones de cierre, ni punto y coma, ni
  contracciones.
- Nunca escribas `may`. Escribe «can», o enuncia la condición.
- No uses ninguna de las palabras prohibidas de `references/plain-english.md`.
- Los spans de código, el código cercado, las citas y las referencias están
  exentos.

### Movimiento y acceso

- Usa solo las cuatro duraciones: 160, 180, 220 y 250 ms.
- Las apariciones de página empiezan a 8px de distancia con opacidad 0 y usan
  `--ease-out`. Los modales empiezan 14px más abajo a escala 0.985.
- Los botones pulsados escalan a 0.97.
- Bajo `prefers-reduced-motion: reduce`, quita transiciones y animaciones y
  muestra el estado final.
- Cada control enfocable muestra un contorno `2px solid --blueprint` con un
  desplazamiento de 2px.
- Los objetivos táctiles en menús y controles de figura miden al menos 44px de
  alto.

## Revisa antes de terminar

- [ ] Cada color es un `var(--token)`, y cada token tiene valor claro y oscuro.
- [ ] La página usa un solo color de acento.
- [ ] Ningún texto del cuerpo usa `--ink-mute` ni `--warn`.
- [ ] Las fuentes se cargan desde el único enlace de Google Fonts, y las pilas coinciden con `references/typography.md`.
- [ ] Cada figura tiene una etiqueta con un formato de `references/labels-and-layout.md`.
- [ ] Ninguna etiqueta usa una raya de guion como separador.
- [ ] Cada transición usa un token de movimiento, y existe un bloque de movimiento reducido.
- [ ] Cada control tiene un contorno de foco visible. Las filas de menú y los controles de figura miden 44px de alto o más.
- [ ] La comprobación de prosa en `references/plain-english.md` informa de cero coincidencias.
- [ ] Cambiaste el tema a oscuro y leíste la página otra vez.

## Archivos

- `references/tokens.md`: tokens del sitio y de figura para claro y oscuro, significados de tono, tokens de movimiento, contraste medido.
- `references/typography.md`: pilas de fuentes, el enlace de fuentes, escala tipográfica y estilos de etiqueta.
- `references/labels-and-layout.md`: formatos FIG_, nombres de archivo, disposición de tarjetas y marcos de figura.
- `references/plain-english.md`: la lista completa de reglas de prosa, las palabras prohibidas y un verificador.
- `references/accessibility.md`: foco, objetivos, marcado de figuras, arranque del tema y movimiento reducido.

Dentro del repositorio de AI Engineering from Scratch, los valores fuente viven en `site/style.css`, `manuals/_shared/tokens.css` y `scripts/audit_manuals.js`.
