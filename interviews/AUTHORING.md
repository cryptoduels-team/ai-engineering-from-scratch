# Cómo escribir para el banco de entrevistas

El banco de entrevistas reúne preguntas y escenarios para entrevistas de ingeniería de IA. Cada ítem enlaza a las lecciones y a las secciones de manual donde se enseña la respuesta. Cada número de una respuesta proviene de un archivo de este repositorio.

El sitio muestra cada pregunta en su propia página. Las respuestas están en la página, plegadas tras «Mostrar la respuesta», para que quien aprende pueda intentarlo primero. Una página de escenario muestra la evidencia de un listado a la vez.

## Forma de las carpetas

```text
interviews/
  AUTHORING.md                      this contract
  README.md                         generated index of the cards
  topics.yaml                       23 cards in 6 groups
  roles.yaml                        role views of the cards
  questions/<card-id>/<id>.md       one question
  questions/<card-id>/README.md     generated index of one card
  scenarios/<id>/README.md          one scenario
  scenarios/<id>/evidence/<name>.txt
  scenarios/README.md               generated index of the scenarios
  loops/<role-id>.md                optional: the rounds of one interview loop
```

No edites ni commitees un README generado. CI los vuelve a crear en main tras cada merge, así que un pull request que cambie uno solo provoca conflictos con los demás pull requests abiertos. La comprobación del banco de entrevistas hace fallar un pull request que cambie uno.

## Tarjetas y grupos

`topics.yaml` tiene dos listas. `groups` da el orden y el título de los 6 grupos. `cards` da las 23 tarjetas.

```yaml
cards:
  - id: inference-serving
    title: Inference and serving systems
    group: models
    planned: 30
    summary: Batching, the KV cache, prefix caching, schedulers and how to measure a serving engine.
    lessons:
      - phases/17-infrastructure-and-production/06-sglang-radixattention
    manuals:
      - vllm-101
```

| Clave | Regla |
|---|---|
| `id` | palabras en minúscula unidas por guiones, única |
| `title` | el nombre de la tarjeta en el sitio |
| `group` | un id de `groups` |
| `planned` | el número de ítems que necesita la primera versión de la tarjeta |
| `summary` | una o dos frases |
| `lessons` | las lecciones que una pregunta de esta tarjeta puede nombrar, como `phases/NN-phase/MM-lesson` |
| `manuals` | los ids de manual que una pregunta de esta tarjeta puede nombrar |

La tarjeta `scenarios` contiene los escenarios. La tarjeta `coding` enlaza a las tareas de práctica.

## Roles

`roles.yaml` da a cada rol una vista de las tarjetas. Un rol con `path` reutiliza una ruta de carrera de `learning-paths/`: el id del rol debe ser igual al `id` de ese archivo, y el sitio toma el título de ahí. Un rol sin `path`, como `inference-engineer`, da su propio `title` y `summary`.

```yaml
- id: inference-engineer
  title: Inference Engineering
  summary: Serve open models fast and cheap.
  cards: [inference-serving, gpu-memory-quantization, scenarios]
```

## Preguntas

Un archivo contiene una pregunta: `interviews/questions/<card-id>/<id>.md`. El archivo empieza con front matter entre dos líneas `---`.

```markdown
---
id: prefix-cache-order
title: Why the shared part of the prompt goes first
card: inference-serving
kind: concept
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, system-design]
tags: [prefix-cache, kv-cache, ttft]
minutes: 8
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [vllm-101#s-make-repeated-prompts-hit-the-prefix-cache]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---
```

| Clave | Regla |
|---|---|
| `id` | igual al nombre del archivo sin `.md` |
| `title` | 60 caracteres o menos |
| `card` | igual al nombre de la carpeta |
| `kind` | `concept`, `tradeoff`, `design`, `debug`, `code-reading`, `estimate` o `take-home` |
| `level` | 1 pantalla, 2 trabajo, 3 senior, 4 staff |
| `roles` | 1 o más ids de `roles.yaml` |
| `rounds` | 1 o más de `screen`, `coding`, `take-home`, `system-design`, `design-review`, `debugging`, `ml-depth`, `ml-breadth`, `behavioral`, `customer` |
| `tags` | 1 a 6 palabras en minúscula con guiones |
| `minutes` | 2 a 60 |
| `lessons` | `phases/NN-x/MM-y`. La lección debe existir, y la tarjeta debe listarla como fuente |
| `manuals` | `<manual-id>#s-<slug>`. La sección debe existir, y la tarjeta debe listar el manual como fuente |
| `practice` | ids de tareas de práctica de `practice/`, o `[]` |
| `cheatsheet` | ids de chuletas de `cheatsheets/`, o `[]` |
| `related` | otros ítems como `<card-id>/<id>` o `scenarios/<id>`, o `[]` |
| `updated` | la fecha del último cambio, como `YYYY-MM-DD` |

Una pregunta nombra al menos una lección o una sección de manual.

La parte `#s-<slug>` de una sección de manual es el nombre del archivo de sección sin el número; por ejemplo, `sections/3-2-make-repeated-prompts-hit-the-prefix-cache.md` da `#s-make-repeated-prompts-hit-the-prefix-cache`. Una sección de referencia `r-3-incident-index.md` da `#s-ref-incident-index`.

### Cuerpo

Escribe estas partes en este orden:

1. El enunciado: uno o más párrafos sin encabezado. Escríbelo como lo dice quien entrevista.
2. `## Respuesta corta`: 2 a 4 frases. Es lo que dice un candidato fuerte en el primer minuto.
3. `## Respuesta completa`: el razonamiento, los números y los compromisos. Puedes usar encabezados `###`, listas, tablas y bloques de código aquí.
4. `## Seguimientos`: 3 a 5 ítems. Cada ítem tiene esta forma, y cada nivel es igual o mayor que el anterior. El último nivel es mayor que el primero.

   ```markdown
   - **Nivel 2:** ¿Qué te dice la tasa de aciertos? Se espera: la proporción de tokens de prompt que vinieron de la caché.
   ```

5. `## Respuestas equivocadas`: 2 a 5 ítems. Cada ítem cita una respuesta equivocada y luego da la razón por la que está mal.

   ```markdown
   - «Apaga la caché para una prueba justa.» La caché está encendida en producción, así que la prueba debe reiniciarla, no quitarla.
   ```

6. `## Enseñado en`: una frase que enlaza las lecciones o las secciones de manual.

No añadas otros encabezados `##`. No pongas una parte de la respuesta en el enunciado ni en una pregunta de seguimiento. El validador compara el enunciado con las respuestas y falla cuando comparten un tramo de 24 caracteres.

## Escenarios

Una carpeta contiene un escenario: `interviews/scenarios/<id>/README.md` y sus archivos de evidencia en `evidence/`.

El front matter tiene las claves de pregunta, con estos cambios:

- `card` es `scenarios` y `kind` es `incident`.
- `system` da el sistema bajo prueba, con las claves `version`, `model` y `hardware`.
- `source` enumera los archivos del repositorio de los que sale el escenario. Cada archivo de evidencia nombra uno de ellos.

```yaml
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.log
```

El cuerpo tiene estas secciones `##`, en este orden:

| Sección | Regla |
|---|---|
| `Situación` | lo que el candidato ve primero: el sistema, el cambio, el síntoma |
| `Evidencia` | una lista de `- [qué muestra](evidence/<name>.txt)`. Cada archivo de `evidence/` aparece una vez. El sitio muestra los listados en este orden, uno a la vez. Sin JavaScript, la página los muestra todos |
| `Preguntas` | 3 a 6 preguntas numeradas para el candidato |
| `Recorrido` | cómo lee la evidencia un candidato fuerte, paso a paso |
| `Resolución` | la causa y la corrección, con la medición que demuestra la corrección |
| `Desvíos` | 2 a 5 ítems con la forma de las respuestas equivocadas: un paso equivocado citado y la razón |
| `Generaliza` | la regla que se traslada a otros sistemas |
| `Enseñado en` | una frase que enlaza las lecciones o las secciones de manual |

### Archivos de evidencia

Un archivo de evidencia tiene líneas de cabecera, una línea con `---` y luego el listado.

```text
title: the prefill lines of the run at a cap of 32
source: manuals/sglang-101/capture/gpu/out-gb10/server-default.log
lines: 341-342
lang: text
note: Two prefill batches that admit 29 requests with one new token each.
---
[2026-10-17 14:23:00] Prefill batch, #new-seq: 14, ...
```

| Cabecera | Regla |
|---|---|
| `title` | qué muestra el listado |
| `source` | una ruta del repositorio de la lista `source` del escenario |
| `lines` | opcional: `N-M`. El texto tras la línea `---` debe ser igual a las líneas N a M de la fuente, byte a byte, con sus finales de línea. Sin `lines`, debe ser igual al archivo de fuente completo |
| `lang` | `text`, `console`, `bash`, `json`, `jsonl`, `python` o `yaml` |
| `note` | una frase que dice al lector dónde mirar |

No cambies una línea copiada. No cortes el final de una línea larga. Si una línea tiene un nombre de la denylist, elige otras líneas.

## Números

Cada número de 10 o más, y cada número con punto decimal, debe venir de una fuente nombrada. Esto se aplica al enunciado y a las partes de respuesta de una pregunta, y a cada sección de escenario salvo `Evidencia` y `Enseñado en`.

Las fuentes nombradas son:

- `docs/en.md` de cada lección en `lessons`;
- el archivo de sección de cada sección de manual en `manuals`;
- para un escenario, también cada archivo de `source` y el listado de cada archivo de evidencia. La cabecera de evidencia no cuenta como fuente.

El validador lee cada número como un token. Elimina las comas de un número, así que `1,213` y `1213` son iguales. No redondees un número. No calcules un número nuevo en el texto: copia el número medido, o di la proporción con palabras.

## Enlaces y palabras

- Usa enlaces relativos del repositorio, por ejemplo `[la sección de caché de prefijo](../../../manuals/vllm-101/sections/3-2-make-repeated-prompts-hit-the-prefix-cache.md)`. Cada enlace debe resolver. Un enlace a un encabezado en un archivo Markdown debe coincidir con un encabezado de ese archivo.
- No uses enlaces `http`.
- No nombres una empresa. `scripts/interviews/denylist.txt` enumera los nombres que el validador rechaza. Nombra un modelo por su id de modelo y una GPU por el nombre de su modelo.
- Escribe en inglés técnico simplificado: frases cortas, una idea en cada frase, voz activa, tiempos simples.
- No uses rayas largas (em dash) ni rayas medias (en dash).

## Bucles

Un archivo de bucle `loops/<role-id>.md` da las rondas de un bucle de entrevista para un rol. Su front matter tiene `role`, `title`, `minutes` y `updated`. El cuerpo es una lista. Cada ítem nombra una ronda de la lista `rounds` y sus minutos, y termina con el id de la tarjeta en la forma `(card: <card-id>)`. Un enlace al README de la tarjeta es opcional, porque una tarjeta tiene README solo cuando tiene ítems. La skill de preparación de entrevistas usa los bucles. El sitio aún no los muestra.

## Validación

```bash
node scripts/interviews/validate.js
```

Este comando comprueba el banco, igual que CI. Para previsualizar los README generados, ejecútalo con `--write`. Antes de commitear, restáuralos con `git checkout -- interviews/README.md interviews/scenarios/README.md 'interviews/questions/*/README.md'`. El validador comprueba:

- las claves y valores del front matter, y el orden de las secciones del cuerpo;
- la forma de los seguimientos y de las respuestas equivocadas;
- que cada lección, sección de manual, tarea de práctica, chuleta e ítem relacionado existe, y que la tarjeta lista cada lección y manual;
- que cada enlace y cada ancla de encabezado resuelve;
- la regla de los números;
- la denylist, y que ningún archivo tenga una raya larga ni una raya media;
- que cada listado de evidencia coincide con su fuente;
- que el enunciado no muestra un tramo de una respuesta;
- con `--check-readmes`, que cada README generado está al día. El job de CI solo en main usa esto.

## Reglas de comprobación del sitio

`node site/build-interviews.js --check` lee el banco tal como lo muestra el sitio. Falla con estas reglas:

1. El título y el enunciado de una pregunta entran en el índice de búsqueda. No deben compartir un tramo de 24 caracteres con ninguna respuesta del banco, en ninguna tarjeta.
2. Las líneas «Enseñado en» son texto visible, así que se aplica la misma regla. Escribe el nombre de la lección como texto del enlace, en la forma «la lección» y luego un enlace como `[RAG avanzado](...)`, y no copies palabras de la respuesta.
3. La respuesta corta y el enunciado empiezan con palabras normales, no con un fragmento de código. El índice de búsqueda descarta algunos caracteres del código, así que un fragmento de código al inicio rompe la coincidencia entre el registro y el enunciado.
4. No commitees los README generados. El validador y la comprobación del sitio no necesitan que estén al día, y CI los crea en main tras cada merge.
