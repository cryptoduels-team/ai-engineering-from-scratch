# Contribuir

Lecciones, manuales, hojas de trucos, problemas de práctica, proyectos, traducciones,
correcciones, outputs: todo es bienvenido. Una contribución por pull request mantiene
las revisiones rápidas y hace que los conteos y el crédito de contribuidores funcionen
correctamente.

[AGENTS.md](AGENTS.md) es el manual de operación completo de este repo, para personas
y para agentes de IA. Léelo antes de tu primer pull request. Esta página es el mapa
corto: qué puedes añadir, dónde viven las reglas más profundas y qué comandos
ejecutar antes de hacer push.

## Importante: el README y el ROADMAP alimentan el sitio web

`site/build.js` analiza `README.md`, `ROADMAP.md` y `glossary/terms.md` para
generar `site/data.js`. Estos patrones deben permanecer intactos en cualquier pull
request que toque esos archivos:

- Encabezados de fase, en la forma `### Phase N: Name \`X lessons\`` o en la forma
  `<details><summary><b>Phase N ...</b> ... <code>X lessons</code> ... <em>Description</em></summary>`.
  Copia una línea de encabezado existente cuando añadas una.
- Tablas de lecciones con la forma de columnas `| # | Lesson | Type | Lang |` (o
  `| # | Project | Combines | Lang |` para las tablas de proyecto final). La columna
  `Lang` acepta texto plano (`Python, TypeScript`) o las banderas emoji heredadas
  (`🐍 🟦 🦀 🟣 ⚛️`); ambas son equivalentes para el analizador.
- Las filas de lección enlazan a la carpeta de la lección: `[Title](phases/NN-phase/MM-lesson/)`.
  El sitio toma la URL de la lección de ese enlace.
- Los glifos de estado del ROADMAP (`✅`, `🚧`, `⬚`) en los encabezados de fase y en
  las filas de lección. No los reemplaces por texto. El analizador depende de los
  caracteres exactos.

Ejecuta `node site/build.js` después de editar esos archivos. `git diff site/data.js`
solo debería mostrar el cambio de marca de tiempo si tu edición era estructuralmente
segura. Luego restáuralo con `git checkout -- site/data.js`: la CI lo reconstruye en
cada push a main, así que nunca va en un pull request.

<a id="code-blocks"></a>

## Bloques de código

Todo bloque de código cercado necesita una etiqueta de lenguaje. La etiqueta
determina cómo muestra el sitio el bloque y qué copia su botón Copy:

| Etiqueta | Úsala para | La página muestra |
|---|---|---|
| `bash`, `python`, `json` y otros lenguajes | comandos o código que el lector ejecuta o pega | código resaltado con un botón Copy |
| `console` | una sesión de terminal: cada comando empieza por `$ `, y las líneas de salida no llevan prompt | el prompt, el comando y la salida en distintos colores. Copy copia solo los comandos |
| `text` | salida de programas, logs y texto plano | salida sin botón Copy |
| `ansi` | logs que conservan sus códigos de color ANSI | salida con color y sin botón Copy |

No pongas un prompt `$ ` dentro de un bloque `bash`. Usa `console` para una sesión,
o quita los prompts. Las páginas de práctica, las hojas de trucos y los manuales se
resaltan en tiempo de construcción con `site/lib/code.js`. Las lecciones se resaltan
en el navegador y usan el mismo marcado de bloque.

## Formas de contribuir

### 1. Añadir una lección nueva

Cada lección vive en `phases/NN-phase-name/MM-lesson-name/`:

| Ruta | Qué contiene |
|---|---|
| `docs/en.md` | Documentación de la lección (obligatoria) |
| `code/` | `main.<lang>` para cada lenguaje del campo Languages |
| `code/tests/` | 5 pruebas o más, ejecutadas con el runner de la biblioteca estándar del lenguaje |
| `quiz.json` | 6 preguntas: 1 previa, 3 de control, 2 posteriores |
| `notebook/` | Cuaderno de Jupyter para experimentar (opcional) |
| `outputs/` | Prompts, habilidades o agentes que produce esta lección (si aplica) |

`scripts/scaffold-lesson.sh <phase-dir> <lesson-slug> "<Title>"` crea las carpetas y
un esqueleto de `docs/en.md`. [LESSON_TEMPLATE.md](LESSON_TEMPLATE.md) tiene el orden
de las secciones (The Problem, The Concept, Build It, Use It, Ship It, Exercises). El
[contrato de lecciones](AGENTS.md#lesson-contract) en AGENTS.md tiene el frontmatter
exacto (`**Type:**`, `**Languages:**`, `**Prerequisites:**`, `**Time:**`), el esquema
de `quiz.json` y las reglas para `code/`.

Luego:

- Añade la fila de la lección a `README.md` y su fila de estado a `ROADMAP.md`.
- Añade la lección a un tema en `cheatsheets/topics.yaml`. La comprobación de hojas
  de trucos falla cuando una lección no tiene tema (ver
  [Hojas de trucos](#4-cheat-sheets)).
- Añade un término a `glossary/terms.md` cuando más de una lección lo use.

Cuestionarios: mantén los distractores con una longitud comparable a la opción
correcta y reparte las respuestas correctas entre las posiciones.
`python3 scripts/check_quiz_bias.py --check` y
`python3 scripts/debias_quizzes.py --check` controlan ambas cosas en la CI.

Matemáticas: escribe las fórmulas como LaTeX (`$...$` en línea, `$$...$$` para un
bloque) fuera del código. `python3 scripts/find_plain_math.py --phase NN --list`
informa de las matemáticas en texto plano que podrían ser LaTeX.
`node scripts/check_lesson_math.js --katex <path to katex.min.js> NN` renderiza todas
las fórmulas de una fase con el build de KaTeX fijado en `site/lesson.html`, y
`node --test site/test_lesson_math.js` se ejecuta en la CI.

### 2. Figuras para lecciones

Los diagramas son solo Mermaid o SVG, nunca arte ASCII ni de dibujo de cajas. Una
lección incrusta una figura registrada con un bloque `figure`:

````text
```figure
ctc-collapse
```
````

Los ids de figura se registran con `LF.register` en los archivos `site/figures-*.js`.
Una máquina isométrica que sigue los pasos de Build It es una entrada en `MACHINES`
dentro de `site/figures-iso.js`, incrustada así:

````text
```figure
iso-machine {"machine":"self-attention"}
```
````

`node --test site/test_lesson_walkthrough.js` cubre la sincronización de pasos.
`node scripts/audit_lesson_figures.js` monta cada figura de lección en Chrome a ancho
de escritorio y de teléfono y debe imprimir `TOTAL 0`: ninguna etiqueta solapa otra ni
sale del dibujo, ningún texto se renderiza por debajo de 9 px (con 0,5 px permitidos
por redondeo) y ningún dibujo se desplaza horizontalmente a ancho de escritorio.
Necesita `CHROME_PATH` y `puppeteer-core` en `NODE_PATH`; `--only <name>` comprueba
una sola figura y `--shots <dir>` guarda una captura de cada una que falla. Las
habilidades en `skills/` describen el estilo de la casa: `blueprint-figure` para SVG
estático, `motion-figure` para figuras animadas e interactivas, `isometric-explainer`
para páginas de máquina completas, y `course-style` para los tokens de color y las
reglas de prosa.

### 3. Escribir o extender un manual 101

Un manual bajo `manuals/<id>/` explica un tema en una versión fijada.
[manuals/AUTHORING.md](manuals/AUTHORING.md) es el contrato: la forma del manual y de
las secciones, el subconjunto de markdown, los tipos de figura y los colores, el kit
de captura y los límites de prosa. En resumen:

- Cada listado se corta de un archivo de captura. El kit de captura funciona sin
  conexión con `python3 capture/run.py` y comprueba la deriva con
  `python3 capture/run.py --check`, ambos desde el directorio del manual, según se
  declara en `manual.json`.
- Las figuras se dibujan con el kit de figuras, `manuals/_shared/figkit.js`. Guarda
  la fuente como `figures/src/<figure-id>.js` y ejecuta
  `node manuals/_shared/figkit.js build manuals/<id>`. La auditoría falla cuando un
  SVG versionado difiere de su fuente.
- `status` en `manual.json` es `draft` o `ready`. Un borrador se construye en
  `/manual-<id>.html` con `noindex` y no aparece en la lista. Un manual listo aparece
  en la página de manuales, obtiene un PDF en cada release y necesita
  `manuals/<id>/README.md`.
- La construcción escribe la página del manual, una página por sección bajo
  `/manual-<id>/`, el índice de manuales y `site/manuals-data.js`. Todos ellos se
  generan al desplegar y nunca se versionan.

```bash
node --test site/test_manuals.js
node site/build-manuals.js --drafts
node scripts/audit_manuals.js --manual <id>    # must report TOTAL 0
```

La habilidad `write-manual` en `skills/` recorre el mismo contrato.

<a id="4-cheat-sheets"></a>

### 4. Hojas de referencia

Una hoja de trucos es un tema en `cheatsheets/<id>.md`, con un archivo de evidencia en
`cheatsheets/evidence/<id>.md` y una entrada en `cheatsheets/topics.yaml`.
[cheatsheets/AUTHORING.md](cheatsheets/AUTHORING.md) tiene los tipos de bloque, las
reglas de hechos y la rúbrica de calidad.

```bash
node --test site/test_cheatsheets.js site/test_cheatsheet_topics.js scripts/cheatsheets/test_generate.js
node site/build-cheatsheets.js --check            # coverage, facts, evidence, links, page count
node site/build-cheatsheets.js --check-quality    # quality rubric on every sheet
node site/build-cheatsheets.js --status           # hojas ausentes o desactualizadas
```

La mayoría de las hojas las escribe el generador. El workflow `Cheat sheets generate`
se ejecuta una vez por semana, escribe los temas que faltan y los obsoletos con
`scripts/cheatsheets/generate.js`, ejecuta las compuertas y abre un pull request para
revisión. Tiene protecciones de costo: Haiku por defecto con una sola escalada a
Sonnet, Opus solo en una ejecución manual, como máximo 5 temas y 600 000 tokens por
ejecución en la CI, y ninguna ejecución programada mientras haya otro pull request de
hoja de trucos abierto. Para escribir una hoja localmente, define
`ANTHROPIC_API_KEY`, instala `@anthropic-ai/sdk` y ejecuta
`node scripts/cheatsheets/generate.js <id>`. Pasa `--limit` y `--token-budget` para
limitar una ejecución local.

### 5. Problemas de práctica y proyectos

- Un problema de práctica vive en `practice/<id>/`. Lee
  [practice/AUTHORING.md](practice/AUTHORING.md) y luego ejecuta
  `python3 scripts/practice/validate.py <id> --write` y
  `python3 scripts/practice/validate.py`. El workflow `Practice problems generate`
  redacta problemas a partir de rutas de lecciones en una ejecución manual, con las
  mismas entradas de elección de modelo y presupuesto de tokens que el generador de
  hojas de trucos.
- Un proyecto vive en `projects/<id>/`. Lee
  [projects/AUTHORING.md](projects/AUTHORING.md) y luego ejecuta
  `python3 scripts/project_test.py <id> --all --solution --strict` y
  `node site/build-projects.js --strict`. Las ideas sin construir van en
  `projects/roadmap.json` bajo `planned`.

### 6. Traducciones

El inglés es la fuente canónica. Lee [docs/i18n.md](docs/i18n.md) antes de traducir.

- **Las traducciones de lecciones nunca se versionan en `main`.** Viven en la rama
  `translations` en `i18n/<lang>/phases/<phase>/<lesson>/docs/<lang>.md`. No añadas
  `zh.md` ni otros archivos de idioma junto a `docs/en.md`.
- **Los idiomas automáticos** tienen `ci: true` en `languages.json`. El workflow
  `translate` (`.github/workflows/translate.yml`) traduce sus lecciones con NLLB-200
  dentro del runner después de cada push a main que cambia un `docs/en.md`. No edites
  esos archivos a mano; corrige el inglés en su lugar.
- **Los idiomas mantenidos por contribuidores** tienen `site: true`, como `zh-TW`.
  Envía las traducciones de lecciones revisadas como un pull request contra la rama
  `translations`. El workflow las conserva y no las sobrescribe cuando cambia el
  inglés.
- **La tabla de frescura** de cada resumen de ejecución de translate lista las
  lecciones actuales, obsoletas, faltantes y huérfanas por idioma. Para un idioma
  mantenido por contribuidores, las filas obsoletas son las traducciones que hay que
  actualizar tras una corrección en inglés. Ejecútala localmente con
  `git fetch origin translations:refs/remotes/origin/translations && python3 scripts/translation_freshness.py`.
- **Las traducciones del README** son documentos completos en `main` en
  `i18n/<lang>/README.md`. Cuando cambies el README en inglés, actualiza todos los
  idiomas y ejecuta `python3 scripts/build_readme_i18n.py --check` y
  `python3 scripts/test_audit_readme_locales.py`.
- **Para proponer un idioma nuevo**, abre un pull request que añada su entrada a
  `languages.json` con su código FLORES-200 `nllb`, como describe
  [Add a language](docs/i18n.md#add-a-language). Un idioma nuevo del README debe ser
  una traducción completa y se suma a `FULL_LOCALES` en
  `scripts/audit_readme_locales.py`. Abre primero un issue si no tienes claro si debe
  ser automático o mantenido por contribuidores.

Las lecciones de certificación y los manuales son solo en inglés.

### 7. Añadir un artefacto

Si una lección debe producir un prompt, una habilidad, un agente o un servidor MCP
reutilizables:

1. Créalo en la carpeta `outputs/` de la lección
2. Añade una referencia en el índice de nivel superior `outputs/`

**Formato del prompt:**

```markdown
---
name: prompt-name
description: What this prompt does
phase: 14
lesson: 01
---

[Aquí va el mensaje de sistema o la plantilla]
```

**Formato de la habilidad:**

```markdown
---
name: skill-name
description: What this skill teaches
version: 1.0.0
phase: 14
lesson: 01
tags: [agents, loops]
---

[Aquí va el contenido de la habilidad]
```

### 8. Trabajo en el sitio

El sitio es estático. Constrúyelo y ejecuta sus pruebas antes de hacer push:

```bash
npm install --no-audit --no-fund
node site/build.js
node --test site/test_*.js
```

`npm install` obtiene las herramientas de construcción fijadas desde `package.json`:
Shiki para el resaltado de código y Pagefind para el índice de búsqueda. Sin ellas la
construcción sigue funcionando: los bloques de código vuelven al resaltador de
expresiones regulares y se omite el índice de búsqueda. No versiones
`package-lock.json`. `node site/build-search.js` escribe el índice de búsqueda en
`site/pagefind/` después de la construcción de manuales.

`site/build.js` también empaqueta el Playground con esbuild. Las fuentes en
`site/playground/` pasan a `site/playground/dist/`, con un hash de contenido en cada
nombre de archivo, y `site/playground-map.json` lista los archivos de código de cada
lección, si se ejecuta en el navegador (desde `scripts/playground/compat.json`) y los
nombres de archivo del paquete. La página de una lección lee el mapa y carga el
paquete solo cuando el aprendiz elige Run in browser. Sin esbuild la construcción
omite ambas cosas y las páginas de lección muestran solo los comandos locales.
`node site/build-playground.js --budget-kb=250` construye el Playground por sí solo y
falla cuando su fragmento principal supera el presupuesto de gzip.

Un pull request que cambia código de lección también ejecuta la comprobación del
runtime del Playground en `.github/workflows/playground.yml`. Ejecuta cada lección en
Pyodide sobre Node.js y compara cada resultado con `scripts/playground/compat.json`.
Cuando la comprobación dice que el archivo está obsoleto, ejecuta las lecciones que
cambiaste sobre Node.js 24 o posterior, escribe el resultado nuevo y versiona
`compat.json`:

```bash
npm install --no-audit --no-fund
node scripts/playground/verify.mjs --check --only 'phases/03-deep-learning-core/06-optimizers'
node scripts/playground/verify.mjs --write --only 'phases/03-deep-learning-core/06-optimizers'
```

El verificador descarga los paquetes de Python que importa una lección desde
cdn.jsdelivr.net y los guarda en `~/.cache/pyodide-packages`.

`site/build.js` escribe `site/data.js` y muchos otros archivos generados (sitemaps,
`site/langs.js`, las páginas de agentes, hubs y más; `.gitignore` los lista). Nunca
versionees `site/data.js`; la CI lo reconstruye en cada push a main. Una página
estática nueva necesita una entrada en `PAGES` dentro de `lib/og-cards.js` para su
tarjeta social, como describe [Social cards](AGENTS.md#social-cards).

### 9. Corregir errores o mejorar lecciones existentes

- Corrige código que no se ejecuta
- Mejora las explicaciones
- Añade mejores diagramas
- Actualiza la información desactualizada

## Guías

- **El código debe ejecutarse.** Cada archivo de código debe ejecutarse sin errores
  con las dependencias listadas.
- **Sin comentarios en línea en el código.** El único comentario es la cabecera corta
  que nombra el doc de la lección y sus fuentes de especificación. Usa la
  documentación para explicar.
- **La biblioteca estándar primero.** Usa solo las dependencias de la
  [lista permitida](AGENTS.md#dependencies).
- **El mejor lenguaje para el trabajo.** No fuerces Python donde TypeScript o Rust
  son la mejor opción.
- **Construir desde cero primero.** Implementa siempre el concepto desde primeros
  principios antes de mostrar la versión con framework.
- **Mantenlo práctico.** La teoría sirve a la práctica, no al revés.
- **Nada de relleno de IA.** Escribe como una persona. Sé directo. Corta el relleno.

<a id="checks-before-you-push"></a>

## Comprobaciones antes de enviar los cambios

Ejecuta las comprobaciones de lo que cambiaste. La CI ejecuta las mismas.

```bash
python3 scripts/audit_lessons.py                  # todas las lecciones; añade --phase N para una sola fase
python3 scripts/run_lesson_tests.py --phase NN-phase-name   # each lesson's own tests
python3 scripts/audit_certifications.py           # when certifications/ changes
node --test site/test_manuals.js && node scripts/audit_manuals.js --manual <id>   # manuals
node site/build-cheatsheets.js --check && node site/build-cheatsheets.js --check-quality   # cheat sheets
node site/build.js && node --test site/test_*.js  # site
```

`run_lesson_tests.py` omite las lecciones cuyas pruebas necesitan una dependencia
científica que no hayas instalado, y ejecuta las demás.

## Proceso de pull request

Las propuestas de los colaboradores no pueden modificar los patrocinios mediante una solicitud de incorporación de cambios (pull request).
El responsable del mantenimiento gestiona los nombres, logotipos, enlaces y niveles de patrocinio.
Para consultas sobre patrocinios, consulta [SPONSORS.md](SPONSORS.md).

1. Haz un fork del repositorio
2. Crea una rama de característica (`git checkout -b add-lesson-phase3-gradient-descent`)
3. Haz tus cambios
4. Ejecuta las [comprobaciones](#checks-before-you-push) de lo que cambiaste
5. Envía un pull request con una descripción clara

### Commits

Dimensiona los commits por criterio, no por un conteo fijo. Un arreglo pequeño lleva
**de 1 a 2 commits**. Un cambio grande lleva unos cuantos commits lógicos, cada uno un
paso que quien revisa puede leer por sí solo. Usa asuntos de conventional commit de
72 caracteres o menos, como `feat(phase-NN/MM): <slug>`,
`feat(manual/<id>): <section slug>` o `fix(site): <what>`. El cuerpo explica el porqué.

No hagas force-push a una rama que tenga comentarios de revisión abiertos. Un
force-push los desvincula. Para ponerte al día con main, combínala:
`git fetch origin main && git merge --no-edit origin/main`.

### Bots de revisión

CodeRabbit y Devin revisan cada pull request. Responde a cada hilo que abran: corrige
el hallazgo y di qué cambió, o responde con el motivo por el que no aplica. Luego
marca el hilo como resuelto. Un pull request con hilos de bot sin responder no está
listo para la revisión de un mantenedor.

## Código de conducta

Consulta [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Sé amable, sé útil, sé constructivo.

## Estilo

- Prosa directa. Corta el relleno. Iguala el tono del manual, no el de marketing.
- Sin emojis decorativos en los encabezados. Las banderas emoji de la columna Lang son
  la única excepción y solo porque el analizador las mapea.
- El código se ejecuta tal cual con las dependencias listadas en la lección.
- Construir desde cero primero, framework después.
