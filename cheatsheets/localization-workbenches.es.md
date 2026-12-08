---
id: localization-workbenches
title: Localization and Glossary Tools
code: LG
subtitle: Run, feed and check three review-first localization projects. Pick a multilingual model and a source language.
hue: 28
sources: phases/05-nlp-foundations-to-advanced/18-multilingual-nlp, projects/subtitle-localization-desk, projects/ui-string-localization-workbench, projects/glossary-hovercard-publisher
source_hash: 8406a26bb6811eb3
---

## Tres proyectos, lado a lado
type: comparison
span: 2
from: projects/subtitle-localization-desk/README.md, projects/subtitle-localization-desk/project.json, projects/subtitle-localization-desk/solution/cli.py, projects/ui-string-localization-workbench/README.md, projects/ui-string-localization-workbench/solution/cli.ts, projects/glossary-hovercard-publisher/README.md, projects/glossary-hovercard-publisher/solution/cli.ts

| Factor | Subtitle Localization Desk | UI String Localization Workbench | Glossary Hovercard Publisher |
|---|---|---|---|
| Construye | WebVTT revisado y un desk HTML | JSON de locale revisado y un preview | HTML de lección anotado |
| Lenguaje | Python 3.10+ | Node 22.18 o superior | Node 22.18 o superior |
| Keys de input | `vtt`, `translations`, `glossary`, `cps` | `locale`, `messages`, `proposals`, `values` | `glossary`, `lesson` |
| Outputs | `review.html`, `translation-decisions.json`, `reviewed.vtt` | `locale.json`, `unresolved-strings.json`, `report.html` | `report.html`, `glossary.json`, `coverage.json` |
| Archivo de revisión | `--decisions decisions.json` | tercer argumento `locale-review.json` | ninguno |
| Gate duro | `reviewed.vtt` solo si todos los cues están aprobados | aprueba solo sin issues | subset HTML balanceado |

## Corre la referencia
type: command-table
from: projects/subtitle-localization-desk/README.md, projects/ui-string-localization-workbench/README.md, projects/ui-string-localization-workbench/solution/cli.ts, projects/glossary-hovercard-publisher/README.md

| Comando | Qué hace |
|---|---|
| `python3 cli.py samples/input.json --output demo-output` | Subtitle desk sobre la muestra |
| `python3 cli.py <input.json> --output <dir>` | Subtitle desk sobre tu input |
| `node cli.ts sample.json output` | UI workbench o glossary publisher |
| `node cli.ts <input.json> <dir> <review.json>` | UI workbench con tu revisión |
| `node cli.ts --help` | Imprime la línea de argumentos |

## Construye y califica tu versión
type: task-table
span: 2
from: projects/subtitle-localization-desk/README.md, projects/ui-string-localization-workbench/README.md, projects/glossary-hovercard-publisher/README.md

| Tarea | Código |
|---|---|
| Crea un starter | `python3 scripts/project_test.py <project> --init <dir>` |
| Califica una etapa | `python3 scripts/project_test.py <project> --stage 1 --path <dir> --strict` |
| Califica todas las etapas | `python3 scripts/project_test.py <project> --all --path <dir> --strict` |
| Guarda un report de completitud | `--report completion.json` |
| Califica la referencia | `python3 scripts/project_test.py <project> --all --solution --strict` |

## Pipeline del subtitle desk
type: flow
from: projects/subtitle-localization-desk/API.md, projects/subtitle-localization-desk/solution/main.py, projects/subtitle-localization-desk/solution/cli.py

1. **parse_vtt**: lee WebVTT a cues. Conserva los timestamps como string y da `cue-N` a los cues sin id.
2. **propose**: toma las traducciones suministradas. Reemplaza términos del glosario fuente primero el más largo.
3. **inspect**: cuenta caracteres visibles y fija `budget=floor(duration*cps)`.
4. **export_localized**: ata la revisión a un `fingerprint` SHA-256 de proposals y cps.
5. **Tú**: edita `decisions.json`, fija `approved` por cue, luego corre otra vez con `--decisions`.
6. **CLI**: escribe `reviewed.vtt` solo cuando todos los cues están aprobados.

## Input de subtítulos (samples/input.json)
type: annotated-code
lang: text
from: projects/subtitle-localization-desk/solution/samples/input.json, projects/subtitle-localization-desk/API.md

```text
{
  "vtt": "WEBVTT\n\nmap\n00:00.000 --> 00:03.000\nOpen the map.\n...",
  "translations": {
    "map": "Abre el map.",  # glossary turns it into "Abre el mapa."
    "label": "Escribe un nombre descriptivo ..."  # 2 s at cps 12, budget 24
  },
  "glossary": {"map": "mapa", "marker": "marcador"},  # source to target
  "cps": 12  # optional, the default is 17
}
```

## Flujo del workbench de strings UI
type: architecture
from: projects/ui-string-localization-workbench/solution/main.ts, projects/ui-string-localization-workbench/solution/cli.ts, projects/ui-string-localization-workbench/README.md

```arch
node | in | 1,1 | sample.json | messages, proposals | client
node | read | 2,1 | readCatalog() | keys, placeholders | process
node | prop | 3,1 | proposeTranslations() | issues, needsContext | process
node | rev | 3,2 | reviewTranslations() | approve, reject, pending | process
node | loc | 1,2 | locale.json | approved strings | store
node | unr | 2,2 | unresolved-strings.json | keys with reasons | store
edge | in | read | messages
edge | read | prop | Message[]
edge | prop | rev | Proposal[]
edge | rev | loc | catalog
edge | rev | unr | unresolved
```

## Reglas del publisher de glosario
type: concepts
from: projects/glossary-hovercard-publisher/solution/main.ts, projects/glossary-hovercard-publisher/README.md

- **Id de término**: en minúsculas, matchea `^[a-z][a-z0-9-]*$`, y es único.
- **Frases**: un término o alias no debe repetirse a través del glosario, en ningún case.
- **Matching**: `matchTerms()` intenta la frase más larga primero y necesita word boundaries.
- **Texto saltado**: el texto dentro de `pre`, `code` y `a` queda intacto.
- **Atributos**: solo `class`, `id`, `title`, `lang` y `href` en `a`.
- **Links**: `href` debe empezar con `https://`, `http://` o `#`.
- **Definición**: un botón nativo con `aria-expanded` muestra un span `role="note"`.

## Mensajes de error y arreglos
type: troubleshooting
from: projects/subtitle-localization-desk/solution/main.py, projects/subtitle-localization-desk/solution/cli.py, projects/ui-string-localization-workbench/solution/main.ts, projects/glossary-hovercard-publisher/solution/main.ts

| Síntoma | Causa | Arreglo |
|---|---|---|
| `stale review` | Las proposals o el cps cambiaron tras la revisión | Usa el `decisions.json` nuevo de `review.html` |
| `resolve glossary or acknowledge reading-budget overflow` | Un cue aprobado omite un término o el budget | Agrega el término o pon `override_budget` en true |
| `STYLE and REGION are outside the supported subset` | El VTT tiene bloques STYLE o REGION | Elimínalos. Los bloques NOTE se ignoran |
| `Placeholder multiset changed` | La traducción pierde o agrega un `{name}` | Conserva cada placeholder del fuente |
| `Stale or invalid translation decision` | La traducción revisada difiere de la proposal | Descarga un `locale-review.json` nuevo |
| `Resolve translation issues or context before approving` | Key ambigua sin acknowledging | Pon `acknowledgeContext` en true |
| `Ambiguous repeated phrase` | Misma frase en dos términos | Dale una frase por término |
| `Unsupported HTML element` | Tag fuera del subset permitido | Usa solo los tags listados |

## Valores por defecto y límites
type: defaults
from: projects/subtitle-localization-desk/solution/main.py, projects/subtitle-localization-desk/solution/cli.py, projects/ui-string-localization-workbench/solution/main.ts, projects/ui-string-localization-workbench/solution/cli.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `cps` | 17 | Debe ser positivo y finito |
| `schema_version` | 1 | En `translation-decisions.json` |
| `approved` | `False` | Cada cue empieza sin aprobar |
| `override_budget` | `False` | Necesario para aprobar sobre budget |
| Longitud de proposal | 2000 | Caracteres máximo por proposal |
| `schemaVersion` | 1 | Requerido en `locale-review.json` |
| Carpeta de output | `output` | Segundo argumento de los CLIs de Node |
| Exit code en error | 2 | Los CLIs de Node imprimen el mensaje |

## Elige un modelo multilingüe
type: task-table
from: phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md

| Tarea | Código |
|---|---|
| Clasificación, 100 idiomas | `XLM-R-base` fine-tuned |
| Clasificación zero-shot | `joeddav/xlm-roberta-large-xnli` |
| Traducción, 200 idiomas | `facebook/nllb-200-distilled-600M` |
| Idioma de bajos recursos | `XLM-V` o un fine-tune de idioma relacionado |
| Epochs few-shot | `num_train_epochs=5` |
| Learning rate few-shot | `learning_rate=2e-5` |
| Scripts de cola larga | `byte_fallback=True` |

## Elección del idioma fuente
type: qa
from: phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/code/main.py

- **¿Inglés siempre es el mejor fuente?** No. La similitud entre idiomas predice mejor el transfer que el tamaño del corpus.
- **¿Marathi como target?** `rank_source_languages()` pone hindi por encima de inglés.
- **¿Cuántos labels target?** 100 a 500 ejemplos dan 95 a 98 percent del baseline en inglés.
- **¿Por qué no un learning rate más alto?** El alineamiento multilingüe colapsa a un modelo solo-inglés.
- **¿Qué es el fertility tax?** El hindi puede necesitar 3 a 5 veces los tokens del inglés.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, projects/subtitle-localization-desk/README.md, projects/ui-string-localization-workbench/README.md, projects/glossary-hovercard-publisher/README.md

- Reporta accuracy por idioma. Un agregado esconde la cola larga.
- Checa la fertility de la tokenización en el texto target antes de entrenar.
- Cada traducción necesita revisión humana. Las herramientas solo señalan problemas.
- El UI workbench soporta placeholders simples con nombre, no mensajes ICU.
- Las frases del glosario nunca cruzan elementos ni fronteras de entidades.
- El HTML corre localmente y no envía datos a un servicio de terceros.