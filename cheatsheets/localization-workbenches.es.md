---
id: localization-workbenches
title: Localization and Glossary Tools
code: LG
subtitle: Elige un modelo multilingüe y un idioma de origen. Ejecuta tres proyectos de localización con revisión previa.
hue: 28
sources: phases/05-nlp-foundations-to-advanced/18-multilingual-nlp, projects/subtitle-localization-desk, projects/ui-string-localization-workbench, projects/glossary-hovercard-publisher
source_hash: 8406a26bb6811eb3
---

## Tres proyectos, lado a lado
type: comparison
span: 2
from: projects/subtitle-localization-desk/README.md, projects/subtitle-localization-desk/project.json, projects/subtitle-localization-desk/solution/cli.py, projects/ui-string-localization-workbench/README.md, projects/ui-string-localization-workbench/solution/cli.ts, projects/glossary-hovercard-publisher/README.md, projects/glossary-hovercard-publisher/solution/cli.ts

| Factor | Mesa de localización de subtítulos | Banco de trabajo de cadenas de UI | Publicador de tarjetas de glosario |
|---|---|---|---|
| Construye | WebVTT revisado y una mesa HTML | JSON de locale revisado y una vista previa | HTML de lección anotado |
| Lenguaje | Python 3.10+ | Node 22.18 o superior | Node 22.18 o superior |
| Claves de entrada | `vtt`, `translations`, `glossary`, `cps` | `locale`, `messages`, `proposals`, `values` | `glossary`, `lesson` |
| Salidas | `review.html`, `translation-decisions.json`, `reviewed.vtt` | `locale.json`, `unresolved-strings.json`, `report.html` | `report.html`, `glossary.json`, `coverage.json` |
| Archivo de revisión | `--decisions decisions.json` | tercer argumento `locale-review.json` | ninguno |
| Umbral duro | `reviewed.vtt` solo si todos los cues están aprobados | aprueba solo sin incidencias | subconjunto HTML balanceado |

## Ejecuta la referencia
type: command-table
from: projects/subtitle-localization-desk/README.md, projects/ui-string-localization-workbench/README.md, projects/ui-string-localization-workbench/solution/cli.ts, projects/glossary-hovercard-publisher/README.md

| Comando | Qué hace |
|---|---|
| `python3 cli.py samples/input.json --output demo-output` | Mesa de subtítulos sobre la muestra |
| `python3 cli.py <input.json> --output <dir>` | Mesa de subtítulos sobre tu entrada |
| `node cli.ts sample.json output` | Banco de UI o publicador de glosario |
| `node cli.ts <input.json> <dir> <review.json>` | Banco de UI con tu revisión |
| `node cli.ts --help` | Imprime la línea de argumentos |

## Construye y califica tu versión
type: task-table
span: 2
from: projects/subtitle-localization-desk/README.md, projects/ui-string-localization-workbench/README.md, projects/glossary-hovercard-publisher/README.md

| Tarea | Código |
|---|---|
| Crea un esqueleto | `python3 scripts/project_test.py <project> --init <dir>` |
| Califica una etapa | `python3 scripts/project_test.py <project> --stage 1 --path <dir> --strict` |
| Califica todas las etapas | `python3 scripts/project_test.py <project> --all --path <dir> --strict` |
| Guarda un informe de completitud | `--report completion.json` |
| Califica la referencia | `python3 scripts/project_test.py <project> --all --solution --strict` |

## Flujo de la mesa de subtítulos
type: flow
from: projects/subtitle-localization-desk/API.md, projects/subtitle-localization-desk/solution/main.py, projects/subtitle-localization-desk/solution/cli.py

1. **parse_vtt**: lee WebVTT a cues. Conserva los timestamps como cadena y da `cue-N` a los cues sin id.
2. **propose**: toma las traducciones suministradas. Reemplaza términos del glosario fuente primero el más largo.
3. **inspect**: cuenta caracteres visibles y fija `budget=floor(duration*cps)`.
4. **export_localized**: ata la revisión a un `fingerprint` SHA-256 de propuestas y cps.
5. **Tú**: edita `decisions.json`, fija `approved` por cue, luego corre otra vez con `--decisions`.
6. **CLI**: escribe `reviewed.vtt` solo cuando todos los cues están aprobados.

## Entrada de subtítulos (samples/input.json)
type: annotated-code
lang: text
from: projects/subtitle-localization-desk/solution/samples/input.json, projects/subtitle-localization-desk/API.md

```text
{
  "vtt": "WEBVTT\n\nmap\n00:00.000 --> 00:03.000\nOpen the map.\n...",
  "translations": {
    "map": "Abre el map.",  # el glosario lo vuelve "Abre el mapa."
    "label": "Escribe un nombre descriptivo ..."  # 2 s a cps 12, budget 24
  },
  "glossary": {"map": "mapa", "marker": "marcador"},  # origen a destino
  "cps": 12  # opcional, el defecto es 17
}
```

## Flujo del banco de trabajo de cadenas de UI
type: architecture
from: projects/ui-string-localization-workbench/solution/main.ts, projects/ui-string-localization-workbench/solution/cli.ts, projects/ui-string-localization-workbench/README.md

```arch
node | in | 1,1 | sample.json | mensajes, propuestas | client
node | read | 2,1 | readCatalog() | claves, marcadores | process
node | prop | 3,1 | proposeTranslations() | incidencias, needsContext | process
node | rev | 3,2 | reviewTranslations() | aprobar, rechazar, pendiente | process
node | loc | 1,2 | locale.json | cadenas aprobadas | store
node | unr | 2,2 | unresolved-strings.json | claves con motivos | store
edge | in | read | mensajes
edge | read | prop | Message[]
edge | prop | rev | Proposal[]
edge | rev | loc | catálogo
edge | rev | unr | sin resolver
```

## Reglas del publisher de glosario
type: concepts
from: projects/glossary-hovercard-publisher/solution/main.ts, projects/glossary-hovercard-publisher/README.md

- **Id de término**: en minúsculas, coincide con `^[a-z][a-z0-9-]*$`, y es único.
- **Frases**: un término o alias no debe repetirse en ningún case.
- **Coincidencia**: `matchTerms()` intenta la frase más larga primero y necesita límites de palabra.
- **Texto saltado**: el texto dentro de `pre`, `code` y `a` queda intacto.
- **Atributos**: solo `class`, `id`, `title`, `lang` y `href` en `a`.
- **Enlaces**: `href` debe empezar con `https://`, `http://` o `#`.
- **Definición**: un botón nativo con `aria-expanded` muestra un span `role="note"`.

## Mensajes de error y arreglos
type: troubleshooting
from: projects/subtitle-localization-desk/solution/main.py, projects/subtitle-localization-desk/solution/cli.py, projects/ui-string-localization-workbench/solution/main.ts, projects/glossary-hovercard-publisher/solution/main.ts

| Síntoma | Causa | Arreglo |
|---|---|---|
| `stale review` | Las propuestas o el cps cambiaron tras la revisión | Usa el `decisions.json` nuevo de `review.html` |
| `resolve glossary or acknowledge reading-budget overflow` | Un cue aprobado omite un término o el presupuesto | Agrega el término o pon `override_budget` en true |
| `STYLE and REGION are outside the supported subset` | El VTT tiene bloques STYLE o REGION | Elimínalos. Los bloques NOTE se ignoran |
| `Placeholder multiset changed` | La traducción pierde o agrega un `{name}` | Conserva cada marcador de la fuente |
| `Stale or invalid translation decision` | La traducción revisada difiere de la propuesta | Descarga un `locale-review.json` nuevo |
| `Resolve translation issues or context before approving` | Clave ambigua sin confirmación | Pon `acknowledgeContext` en true |
| `Ambiguous repeated phrase` | Misma frase en dos términos | Dale una frase por término |
| `Unsupported HTML element` | Etiqueta fuera del subconjunto permitido | Usa solo las etiquetas listadas |

## Valores por defecto y límites
type: defaults
from: projects/subtitle-localization-desk/solution/main.py, projects/subtitle-localization-desk/solution/cli.py, projects/ui-string-localization-workbench/solution/main.ts, projects/ui-string-localization-workbench/solution/cli.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `cps` | 17 | Debe ser positivo y finito |
| `schema_version` | 1 | En `translation-decisions.json` |
| `approved` | `False` | Cada cue empieza sin aprobar |
| `override_budget` | `False` | Necesario para aprobar sobre presupuesto |
| Longitud de propuesta | 2000 | Caracteres máximo por propuesta |
| `schemaVersion` | 1 | Requerido en `locale-review.json` |
| Carpeta de salida | `output` | Segundo argumento de los CLIs de Node |
| Código de salida en error | 2 | Los CLIs de Node imprimen el mensaje |

## Elige un modelo multilingüe
type: task-table
from: phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md

| Tarea | Código |
|---|---|
| Clasificación, 100 idiomas | `XLM-R-base` ajustado |
| Clasificación zero-shot | `joeddav/xlm-roberta-large-xnli` |
| Traducción, 200 idiomas | `facebook/nllb-200-distilled-600M` |
| Idioma de bajos recursos | `XLM-V` o un ajuste de idioma relacionado |
| Épocas few-shot | `num_train_epochs=5` |
| Tasa de aprendizaje few-shot | `learning_rate=2e-5` |
| Scripts de cola larga | `byte_fallback=True` |

## Elección del idioma fuente
type: qa
from: phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/code/main.py

- **¿Inglés siempre es la mejor fuente?** No. La similitud entre idiomas predice mejor la transferencia que el tamaño del corpus.
- **¿Marathi como destino?** `rank_source_languages()` pone hindi por encima de inglés.
- **¿Cuántas etiquetas de destino?** 100 a 500 ejemplos dan 95 a 98 por ciento de la línea base en inglés.
- **¿Por qué no una tasa de aprendizaje más alta?** El alineamiento multilingüe colapsa a un modelo solo-inglés.
- **¿Qué es el impuesto de fertilidad?** El hindi puede necesitar 3 a 5 veces los tokens del inglés.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, projects/subtitle-localization-desk/README.md, projects/ui-string-localization-workbench/README.md, projects/glossary-hovercard-publisher/README.md

- Reporta exactitud por idioma. Un agregado esconde la cola larga.
- Revisa la fertilidad de la tokenización en el texto destino antes de entrenar.
- Cada traducción necesita revisión humana. Las herramientas solo señalan problemas.
- El banco de UI soporta marcadores simples con nombre, no mensajes ICU.
- Las frases del glosario nunca cruzan elementos ni fronteras de entidades.
- El HTML corre localmente y no envía datos a un servicio de terceros.