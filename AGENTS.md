# AGENTS.md

Manual de operación para contribuidores y agentes de IA que tocan este repo. Léelo antes de abrir un PR.

El repo es un plan de estudios, no una app SaaS. Las lecciones son el producto. Cada regla de abajo mantiene 542 lecciones coherentes a lo largo del tiempo.

---

## Filosofía

542 lecciones. 20 fases. Cada algoritmo construido desde matemáticas puras antes de importar un solo framework. Escribes a mano la retropropagación, el tokenizador, el mecanismo de atención y el bucle del agente en Python, TypeScript, Rust o Julia. Después ejecutas la misma operación con la biblioteca de producción para que el framework deje de ser una caja negra. La separación «Build It / Use It» es la columna vertebral. Cada lección entrega un artefacto reutilizable que puedes integrar en tu flujo de trabajo diario.

---

## Estructura del repo

```
phases/
  NN-phase-slug/
    NN-lesson-slug/
      docs/en.md              # lesson explainer
      code/                   # implementation + tests
      quiz.json               # 6 questions
      outputs/                # reusable artifact (skill / prompt / agent / MCP server)
README.md                     # public face; lesson counts auto-synced
ROADMAP.md                    # phase/lesson status
glossary/terms.md             # canonical term definitions
site/
  build.js                    # parses README + ROADMAP + glossary -> data.js
  data.js                     # generated; rebuilt by CI on main push
certifications/claude/
  program.json                # program metadata, source policy, official links
  tracks/*.json               # exam blueprint, ordered route, study plans
  lessons/NN-slug/            # shared certification lesson contract
  assessments/<exam-code>/    # original diagnostics and full mocks
manuals/
  AUTHORING.md                # manual contract: shape, figures, capture kit, prose limits
  <id>/manual.json            # pinned subject, palette, parts and sections
  <id>/sections/*.md          # one file per section
  <id>/figures/*.svg          # static figures; figure kit sources in figures/src/
  <id>/capture/               # offline capture kit and the records it wrote
scripts/                      # automation
.github/workflows/
  curriculum.yml              # invariant + auto-sync workflow
```

---

## Reglas estrictas

1. **Dimensiona los commits por criterio.** El número de commits es una decisión de criterio, no un commit por lección. Un arreglo pequeño lleva de 1 a 2 commits. Un cambio grande lleva unos cuantos commits lógicos, cada uno un paso que quien revisa puede leer por sí solo.
2. **Asuntos de conventional commit** de ≤72 caracteres: `feat(phase-NN/MM): <slug>`. El cuerpo explica el porqué, no el qué.
3. **Solo Mermaid o SVG** para diagramas. Nada de caracteres ASCII / Unicode de cajas.
4. **Todo bloque de código cercado necesita una etiqueta de lenguaje.** Usa `text`, `json`, `python`, `typescript`, `rust`, `julia`, `bash`, `console`, `mermaid`, `yaml` según corresponda. `bash` contiene comandos, `console` contiene una sesión con prompts `$ ` (Copy toma solo los comandos), `text` contiene salida (sin Copy) y `ansi` contiene logs con color. Ver [Bloques de código](CONTRIBUTING.md#code-blocks).
5. **Implementaciones originales únicamente.** No cites repos de planes de estudios externos en docs, comentarios de código ni texto de commits. Cita RFCs, specs oficiales y papers académicos cuando sean la fuente canónica.
6. **Lista permitida de dependencias** (ver `Dependencias` más abajo). Stdlib primero.
7. **Nunca commitees archivos generados**: `catalog.json` está en gitignore, `site/data.js` lo reconstruye la CI y `package-lock.json` nunca se rastrea.
8. **Responde todos los hilos de los bots de revisión.** CodeRabbit y Devin revisan cada PR. Corrige el hallazgo o responde con el motivo por el que no aplica, y luego resuelve el hilo.

---

## Dependencias

| Lenguaje   | Permitido                                                                  |
|------------|--------------------------------------------------------------------------|
| Python     | `numpy`, `torch`, `h5py`, `zstandard`, `safetensors`, stdlib              |
| TypeScript | `hono`, `zod`, `ws` (solo cuando se necesiten WebSockets), `@hono/node-server`, stdlib de Node 20+ |
| Rust       | solo stdlib (un solo archivo con `rustc --edition 2021`)                          |
| Julia      | `Random`, `Statistics`, `LinearAlgebra`, `Printf` (stdlib de Julia)          |

Si un hallazgo sugiere una dependencia prohibida, omítelo con el motivo "stays stdlib-first for educational clarity."

---

## Contrato de lecciones

### Frontmatter de docs/en.md

```markdown
# <Title>

> <One-line hook>

**Type:** <Learn | Build | Reference>
**Languages:** <comma-list matching the main.* files in code/>
**Prerequisites:** <comma-list of upstream lessons, or "None">
**Time:** ~<estimate in minutes>

## Learning Objectives
- <4-6 bullet points starting with a verb>
```

El campo `**Languages:**` debe coincidir con los lenguajes que tienen un archivo `main.*` en `code/`.

### Esquema de quiz.json

```json
{
  "lesson": "<dir-slug>",
  "title": "<Lesson Title>",
  "questions": [
    {"stage": "pre",   "question": "...", "options": ["a","b","c","d"], "correct": 0, "explanation": ""},
    {"stage": "check", "question": "...", "options": ["a","b","c","d"], "correct": 1, "explanation": ""},
    {"stage": "check", "question": "...", "options": ["a","b","c","d"], "correct": 2, "explanation": ""},
    {"stage": "check", "question": "...", "options": ["a","b","c","d"], "correct": 1, "explanation": ""},
    {"stage": "post",  "question": "...", "options": ["a","b","c","d"], "correct": 3, "explanation": ""},
    {"stage": "post",  "question": "...", "options": ["a","b","c","d"], "correct": 0, "explanation": ""}
  ]
}
```

Exactamente 6 preguntas: 1 pre + 3 check + 2 post. `correct` empieza en cero. El renderizador del sitio solo entiende esta forma — los esquemas heredados `q/choices/answer` fallan en silencio.

Mantén los distractores con una longitud comparable a la opción correcta. Cuando la respuesta correcta es la más larga por un margen amplio, quien lee puede adivinarla sin conocer el material. `scripts/check_quiz_bias.py --check` verifica esto, y `scripts/debias_quizzes.py` reparte la opción correcta entre las posiciones.

### Contrato de certificación de Claude

Las lecciones de certificación bajo `certifications/claude/lessons/` siguen las
mismas reglas de documentación, cuestionario, diagramas, dependencias y tamaño
de commit que las lecciones de fase. Cada lección de certificación necesita un
archivo principal ejecutable y al menos cinco pruebas deterministas. Las tracks
hacen referencia a rutas de lecciones estables para que una misma lección pueda
servir varias credenciales sin duplicación. Las lecciones conceptuales también
necesitan trabajo práctico: usa un ejecutor de escenarios, un puntuador de
políticas, un validador de artefactos, un simulador de aprobaciones, un
verificador de modelos de amenaza o un evaluador de evidencias en lugar de
código artificial de APIs de proveedores. Una track también puede referenciar
una lección existente de `phases/` como profundización opcional.

Las lecciones de certificación con paridad completa usan el mismo ciclo de
explicar, manipular, construir, entregar y verificar que las mejores lecciones
de fase. Cada lección de certificación debe incluir las secciones exactas
`Interactive Lab`, `Practice Lab`, `Shipped Artifact`, `Verify It` y
`Capstone Connection`; incrustar un mecanismo `figure` registrado; entregar al
menos un archivo bajo `outputs/`; y proporcionar un escenario, simulador,
puntuador o validador de artefactos ejecutable, con pruebas. El código de una
lección conceptual debe ejercitar el criterio de la lección. No agregues una
integración falsa de API solo para cumplir la superficie ejecutable. Las
lecciones de gobernanza pueden usar incidentes simulados, puntuadores de
políticas, comprobaciones de modelos de amenaza, validación de ADR, flujos de
aprobación o evaluadores de paquetes de evidencia.

`program.json` es dueño del descargo de responsabilidad de curso independiente,
la fecha de verificación y los enlaces oficiales. `prerequisites.json` es dueño
del grafo de dependencias de las lecciones de certificación en formato
legible por máquina. Cada ruta obligatoria de track debe contener esos
requisitos previos internos antes de la lección que los consume. Cada archivo
en `tracks/` es dueño de un plan de estudios público de examen, sus pesos
exactos por dominio, la ruta ordenada de lecciones, las declaraciones de
evaluación y los planes de estudio. Los datos del examen deben provenir de la
guía oficial vigente. Los detalles de productos y modelos deben llevar fecha y
estar contrastados con la documentación oficial actual.

Los diagnósticos y simulacros usan un esquema de evaluación aparte porque
admiten preguntas de respuesta múltiple:

```json
{
  "id": "claude-ccar-f-diagnostic",
  "version": 1,
  "track": "claude-ccar-f",
  "kind": "diagnostic",
  "title": "Architect Foundations Diagnostic",
  "timeLimitMinutes": 30,
  "questions": [
    {
      "id": "ccar-f-agent-001",
      "domain": "agentic-architecture-orchestration",
      "objective": "choose-an-orchestration-pattern",
      "type": "single",
      "prompt": "A self-contained original scenario...",
      "options": ["a", "b", "c", "d"],
      "correct": [1],
      "explanation": "Why the decision fits and the alternatives do not.",
      "references": ["certifications/claude/lessons/16-multi-agent-orchestration-and-delegation"]
    }
  ]
}
```

`correct` siempre es un array. Un ítem `single` tiene exactamente un índice; un
ítem `multiple` tiene al menos dos. Las preguntas deben ser originales, mapear
a un objetivo público, incluir una explicación sustantiva y nunca reproducir ni
intentar reconstruir contenido confidencial del examen. Los porcentajes de
práctica son puntuaciones crudas, no puntuaciones escaladas de Anthropic, y el
plan de estudios nunca garantiza aprobar. Las páginas públicas de certificación
y el contexto de las lecciones también deben indicar que se trata de un plan de
estudios comunitario independiente, sin afiliación, respaldo, patrocinio ni
autorización de Anthropic.

### Modo aprendiz de certificación AI-native

Cuando un usuario pida elegir, empezar, retomar, estudiar, practicar o evaluarse
en una certificación de Claude, lee y sigue `skills/claude-certification/SKILL.md`
antes de enseñar. Esto aplica a Codex y a cualquier otro harness que lea
`AGENTS.md`; Claude Code también descubre el wrapper equivalente en
`.claude/skills/`.

Trata el repositorio como un tutor interactivo en modo aprendiz. Lee el
manifiesto de la track seleccionada, enseña una lección de la ruta a la vez,
ejecuta su escenario y sus pruebas reales, exige un artefacto propiedad del
aprendiz bajo `learning-artifacts/`, califica el cuestionario o la evaluación
guardados y conserva el progreso en `CLAUDE-CERTIFICATION.md`. No modifiques
artefactos de referencia versionados como trabajo del aprendiz. El plan de
estudios de certificación se entrega a través de GitHub y del sitio web, y
queda fuera, de forma deliberada, del pipeline de generación de libros. Sigue
siendo solo en inglés y también queda fuera, de forma deliberada, del pipeline
de traducción automática.

### Modo aprendiz de práctica de entrevistas

Cuando un usuario pida una entrevista simulada, una pregunta de entrevista, un
escenario de incidente, un circuito de entrevistas para un puesto o una revisión
de lagunas de entrevista, lee y sigue `skills/interview-prep/SKILL.md` antes de
preguntar nada. Claude Code también descubre la copia en `.claude/skills/`. La
skill plantea un ítem, espera la respuesta del propio aprendiz, la califica
contra el banco y dirige cada laguna a las lecciones y secciones de manual que
el ítem nombre. Nunca muestra parte alguna de una respuesta antes de que el
aprendiz responda. Su estado vive en `INTERVIEW-LEARNING.md`, un archivo de solo
adición que ninguna otra skill escribe.

### Contrato de manuales

Un manual bajo `manuals/<id>/` explica un tema en una versión fijada, construido
con capturas sin conexión y fuentes jerarquizadas. Lee `manuals/AUTHORING.md`
antes de escribir uno. `node scripts/audit_manuals.js` debe informar `TOTAL 0`:
comprueba la forma de las secciones, los límites de prosa, la legibilidad de las
figuras, la procedencia de los listados, las citas textuales y la deriva de las
capturas. Dimensiona los commits por criterio, por ejemplo una sección con sus
figuras y capturas como `feat(manual/<id>): <section slug>`. Los manuales quedan
fuera de los pipelines de libro y de traducción; sus PDF son assets de release,
nunca se commitean.

### Contrato del banco de entrevistas

Las preguntas y escenarios bajo `interviews/` siguen `interviews/AUTHORING.md`.
Cada número de 10 o más, o con decimal, de una respuesta debe provenir de una
lección, una sección de manual o un archivo de captura que el ítem nombre. Los
listados de evidencia son copias byte a byte de archivos del repositorio. Sin
nombres de empresas. `node scripts/interviews/validate.js` debe pasar, y
`node scripts/interviews/validate.js --write` vuelve a generar los README
generados. El sitio muestra cada respuesta plegada detrás de «Show answer», y
`node site/build-interviews.js --check` falla cuando una respuesta aparece fuera
de una sección plegada. Nunca edites a mano los README generados.
`node --test site/test_skills_page.js` falla cuando una skill de tutor contiene
un fragmento de 24 caracteres de una sección de respuestas del banco.

### code/

- Se ejecuta de extremo a extremo y sale con 0 con el comando canónico del lenguaje.
- Demo que termina solo. Sin bucles infinitos de stdin, sin bloqueos por faltas de API keys.
- Comentario de cabecera de 4-6 líneas que cita la ruta `docs/en.md` de la lección y cualquier fuente spec o RFC.

### code/tests/

- Mínimo 5 pruebas unitarias.
- Se ejecuta con el runner de stdlib del lenguaje (`python3 -m unittest discover`, `npx tsx --test`, Rust/Julia inline).

---

## Validación por PR

Ejecuta en local antes de hacer push:

```bash
python3 scripts/audit_lessons.py
python3 scripts/audit_certifications.py
python3 scripts/check_readme_counts.py        # advisory — CI fixes on merge
node --test site/test_manuals.js && node scripts/audit_manuals.js   # when manuals/ changes
node site/build-cheatsheets.js --check && node site/build-cheatsheets.js --check-quality   # when cheatsheets/ or lessons change
node site/build.js && node --test site/test_*.js   # when site/ changes; then git checkout -- site/data.js
CHROME_PATH=<chrome> NODE_PATH=<dir with puppeteer-core>/node_modules node scripts/audit_lesson_figures.js   # when site/figures*.js or site/lesson-figures.js changes; must print TOTAL 0

# For each lesson touched:
cd phases/NN-phase/MM-lesson/code
python3 main.py && python3 -m unittest discover tests -v   # or the lang equivalent
```

Puertas de CI (`.github/workflows/curriculum.yml`):

| Job                              | Trigger      | Comportamiento                                      |
|----------------------------------|--------------|-------------------------------------------------------|
| `audit`                          | push + PR    | Ejecuta `audit_lessons.py`. Bloqueante.                    |
| `readme-counts-sync` (main only) | push to main | Reconstruye el catálogo y corrige automáticamente los conteos del README.         |
| `site-rebuild` (main only)       | push to main | Vuelve a ejecutar `node site/build.js` y commitea `site/data.js`. |
| `readme-counts-drift`            | PR           | Solo advertencia — main se autocorrige al hacer merge.             |

---

## Contrato de automatización

**La CI lo maneja automáticamente — no lo toques en tu PR:**

| Superficie             | Bot                           | Cuándo               |
|----------------------|--------------------------------|---------------------|
| `catalog.json`       | reconstruido a demanda (gitignored) | cada job de CI        |
| Conteos de `README.md`   | `readme-counts-sync`           | en push a main     |
| `site/data.js`       | `site-rebuild`                 | en push a main     |

**Tú lo manejas:**

| Superficie                    | Cuándo                                                             |
|-------------------------------|------------------------------------------------------------------|
| Filas de enlaces de lecciones en `README.md`  | al añadir una lección nueva — enlace `[Title](phases/NN-phase/MM-lesson/)` |
| Estado en `ROADMAP.md`           | al marcar una lección como completa o WIP                            |
| `glossary/terms.md`           | al introducir un término usado por más de una lección             |

**Bug común**: si `grep -c 'tree/main/phases/NN-' site/data.js` da 0 después del merge, las filas del README de la Fase NN son texto plano y les falta el enlace markdown `[Title](phases/NN-...)`. `site/build.js` deriva la URL desde ese enlace.

### Tarjetas sociales

Cada página comparte su propia tarjeta de 1200x630 desde `/og/<type>/<id>.png`, renderizada por `api/og.js` con `lib/og-render.js`. El texto de la tarjeta proviene de los datos que construyen la página: `lesson-seo.json`, `certification-seo.json` y `site/og-cards.json`, que escribe `site/build.js`. Cada URL de tarjeta lleva un hash de contenido (`?v=`), así que un título o un conteo cambiado recibe una URL nueva.

- Una página estática nueva necesita una entrada en `PAGES` en `lib/og-cards.js` y una etiqueta `og:image` para `/og/page/<id>.png`. El paso de deploy en `site/version-assets.js` escribe las demás etiquetas de imagen y la versión.
- La versión también hashea `lib/og-render.js` y `lib/og-fonts/`, así que un layout o un atlas nuevos reciben URLs nuevas sin un bump manual.
- `node scripts/build-og-fonts.js` reconstruye los atlas de glifos con Chrome. Ejecútalo solo en una máquina de desarrollo, nunca en CI ni en el build de Vercel.

---

## Resolución de conflictos

```bash
git fetch origin main
git merge --no-edit origin/main

# Catalog conflict (legacy branches only — catalog.json is gitignored now):
git rm catalog.json
git commit --no-edit

# README count conflict:
git checkout --theirs README.md
python3 scripts/build_catalog.py
python3 scripts/check_readme_counts.py --fix
git add README.md && git commit --no-edit

# site/data.js conflict:
git checkout --theirs site/data.js
node site/build.js
git add site/data.js && git commit --no-edit

git push origin <your-branch>
```

Evita `git push --force` en una rama con comentarios de revisión abiertos. Un force-push los desvincula.

---

## Incorporación de lecciones nuevas

```bash
mkdir -p phases/NN-phase-slug/MM-new-lesson/{docs,code/tests,outputs}

# 1. Write docs/en.md with the frontmatter above.
# 2. Write code/main.<lang> with the 4-6 line header.
# 3. Write code/tests/test_main.* with 5+ tests.
# 4. Write quiz.json with the schema above.
# 5. (Optional) Add outputs/skill-<slug>.md if the lesson ships a skill.

# 6. Add to README.md:
#    | MM | [Lesson Title](phases/NN-phase-slug/MM-new-lesson/) | Type | Lang |

# 7. Update ROADMAP.md status row.

# 8. Validate locally.

# 9. Commit (size commits by judgment):
git add phases/NN-phase-slug/MM-new-lesson README.md ROADMAP.md
git commit -m "feat(phase-NN/MM): add <slug>"
git push -u origin <your-branch>
gh pr create --title "feat(phase-NN/MM): add <slug>" --body "<5-line summary>"
```

`site/data.js` se regenera al hacer merge — déjaselo a la CI.

---

Última revisión: 2026-10-23.