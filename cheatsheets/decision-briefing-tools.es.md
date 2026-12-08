---
id: decision-briefing-tools
title: Decision, Change and Tutorial Tools
code: DT
subtitle: Four evidence tools. Score options, brief page changes, check API tutorials and compare local model runs.
hue: 205
sources: projects/decision-tradeoff-explorer, projects/web-change-brief, projects/api-tutorial-runner, projects/local-model-eval-harness
source_hash: 966cc7216fdac29d
---

## Cuatro proyectos lado a lado
type: comparison
span: 3
from: projects/decision-tradeoff-explorer/README.md, projects/decision-tradeoff-explorer/solution/cli.ts, projects/web-change-brief/README.md, projects/web-change-brief/solution/main.go, projects/api-tutorial-runner/README.md, projects/api-tutorial-runner/solution/cli.ts, projects/local-model-eval-harness/README.md, projects/local-model-eval-harness/solution/cli.py

| Factor | Decision Tradeoff Explorer | Web Change Brief | API Tutorial Runner | Local Model Eval Harness |
|---|---|---|---|---|
| Lenguaje | Node 22.18+ | Go 1.22 o posterior | Node 22.18 o posterior | Python 3.10+ |
| Input | `criteria`, `options` | dos snapshots HTML, o baseline y URL | `tutorial`, `fixture` o `endpoint` | `manifest`, `source`, `labels`, `records` |
| Outputs | `criteria.csv`, `decision-record.json`, `index.html` | `index.html`, `changes.json`, `baseline.json` | `requests.json`, `results.json`, `junit.xml`, `report.html` | `scorecard.json`, `reliability.html` |
| Gate | La opción elegida debe ser elegible | `--accept` reemplaza el baseline | `--allow-network` para endpoints reales | `--min-accuracy` sale con 2 |
| Nunca hace | Decidir por el usuario | Ejecuta JavaScript ni fetchea recursos enlazados | Load testing | Descargar o arrancar un modelo |

## Corre la referencia
type: command-table
span: 2
from: projects/decision-tradeoff-explorer/README.md, projects/web-change-brief/README.md, projects/api-tutorial-runner/README.md, projects/local-model-eval-harness/README.md

| Comando | Qué hace |
|---|---|
| `node --experimental-strip-types cli.ts fixtures/exhibition.json /tmp/decision-board` | Escribe la decision board |
| `python3 -m http.server 8123 --directory /tmp/decision-board` | La sirve en localhost:8123. Detenla tras usarla |
| `go run . --before fixtures/before.html --after fixtures/after.html --url <url> --out ./web-change-output` | Compara dos snapshots guardados |
| `go run . --fetch <url> --baseline ./web-change-output/baseline.json --out ./next-report` | Fetcha una página viva contra el baseline |
| `node cli.ts sample.json output` | Corre el tutorial sobre un fixture de loopback |
| `python3 cli.py samples/input.json --output scorecard.json --html reliability.html` | Pontúa la grabación de ejemplo |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Califica la referencia |

## Reglas de score de decisión
type: concepts
from: projects/decision-tradeoff-explorer/solution/main.ts, projects/decision-tradeoff-explorer/README.md

- **Benefit**: `(v - c.min) / (c.max - c.min)`.
- **Cost**: `(c.max - v) / (c.max - c.min)`.
- **Score**: suma del valor normalizado por peso, dividida entre el peso total.
- **Valor faltante**: la opción es inelegible, también cuando ese peso es 0.
- **Limit**: un límite duro. Un costo por encima o un benefit por debajo falla.
- **Empates**: ordenados por option id.
- **Dominated**: otra opción es igual de buena en todos los criterios y mejor en uno.
- **Sensitivity**: barre un peso de 0 a 1 en `steps`.

## Web change brief
type: architecture
from: projects/web-change-brief/solution/main.go, projects/web-change-brief/README.md

```arch
node | in | 1,1 | before.html, after.html | or --fetch one URL | client
node | ex | 2,1 | ExtractBlocks() | readable text blocks | process
node | snap | 3,1 | NewSnapshot() | canonical URL, hash | process
node | cmp | 3,2 | Compare() | added, removed, unchanged | process
node | exp | 2,2 | ExportBrief() | index.html, changes.json | store
node | base | 1,2 | SaveSnapshot() | baseline.json | store
edge | in | ex | HTML
edge | ex | snap | blocks
edge | snap | cmp | two snapshots
edge | cmp | exp | brief
edge | exp | base | after
```

## Un bloque de request del tutorial
type: annotated-code
lang: text
from: projects/api-tutorial-runner/solution/sample.json, projects/api-tutorial-runner/solution/main.ts

```text
# The tutorial holds JSON inside a request fence
{"id": "create-loan", "method": "POST", "path": "/loans",
 "status": 201,  # expected status, 100..599
 "capture": {"loanId": {"path": "id", "type": "number"}}}  # typed capture
{"id": "read-loan", "method": "GET",
 "path": "/loans/{{loanId}}",  # only declared variables
 "status": 200,
 "assert": {"bookName": "Neighborhood Trees"}}  # stale field, fails
```

## Pasos del API tutorial runner
type: flow
from: projects/api-tutorial-runner/solution/main.ts, projects/api-tutorial-runner/solution/cli.ts

1. **extractRequests**: lee cada request fence. Permite máximo 20 pasos.
2. **CLI**: arranca un servidor loopback desde `fixture` cuando no hay `endpoint`.
3. **runTutorial**: llena `{{name}}` desde los captures anteriores. Un nombre no declarado falla.
4. **runTutorial**: envía el request sin redirects, con un timeout y un límite de bytes.
5. **runTutorial**: chequea el status y cada path de `assert`, y luego guarda los captures.
6. **runTutorial**: tras un fallo, salta los pasos siguientes y no envía nada.
7. **exportResults**: escribe JUnit, HTML y `corrections.json` por cada fallo.

## Graba y compara un modelo local
type: annotated-code
lang: bash
from: projects/local-model-eval-harness/README.md, projects/local-model-eval-harness/solution/record.py, projects/local-model-eval-harness/solution/cli.py

```bash
python3 record.py samples/cases.json \  # loopback HTTP endpoint only
  --endpoint http://127.0.0.1:11434/v1/chat/completions \
  --model <model> --revision <rev> --hardware <hw> \
  --output measured.json  # manifest, source, labels, records
python3 cli.py measured.json --baseline samples/input.json \
  --output compared.json  # rejects different dataset labels
python3 cli.py <recording> --min-accuracy <n>  # exit 2 below the gate
```

## Campos del scorecard
type: concepts
from: projects/local-model-eval-harness/solution/main.py, projects/local-model-eval-harness/solution/cli.py, projects/local-model-eval-harness/README.md

- **accuracy**: respuesta exacta tras case folding y limpieza de espacios, sobre todas las labels.
- **coverage**: predicciones divididas entre labels.
- **ece**: gap de confianza por bin, ponderado por el conteo del bin.
- **p50_ms, p95_ms**: percentiles de latencia por nearest rank.
- **dataset_sha256**: hash de las labels. Un baseline debe matchearlo.
- **manifest**: necesita `model`, `model_revision`, `prompt_revision`, `hardware` y `confidence_method`.

## Valores por defecto y límites
type: defaults
from: projects/web-change-brief/solution/main.go, projects/api-tutorial-runner/solution/main.ts, projects/local-model-eval-harness/solution/main.py, projects/local-model-eval-harness/solution/cli.py, projects/decision-tradeoff-explorer/solution/main.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--out` | `web-change-output` | Carpeta del reporte del web brief |
| `MaxHTMLBytes` | `2_000_000` | 2 MB por página |
| `timeoutMs` | 1500 | Por request, de 1 a 30000 |
| `maxBytes` | 65536 | Límite de bytes de respuesta |
| Pasos de request | 20 | Máximo por tutorial |
| `bins` | 5 | Bins de calibración |
| `--min-accuracy` | 0 | Exit code 2 por debajo de él |
| `steps` de sensitivity | 10 | De 1 a 100 |

## Mensajes de error y arreglos
type: troubleshooting
from: projects/decision-tradeoff-explorer/solution/main.ts, projects/web-change-brief/solution/main.go, projects/web-change-brief/README.md, projects/api-tutorial-runner/solution/main.ts, projects/api-tutorial-runner/README.md, projects/local-model-eval-harness/solution/cli.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `chosen option must be eligible` | La opción tiene un valor faltante o rompe un límite | Elige una opción con score |
| `value outside declared range` | El valor no está dentro de `min` y `max` | Arregla el valor o el rango |
| `Snapshots must refer to the same canonical URL` | Dos URLs distintas | Compara snapshots de una misma página |
| `Live fetch requires --baseline JSON` | `--fetch` sin un baseline | Corre primero el modo de archivo guardado |
| `Baseline checksum mismatch` | El archivo baseline fue editado | Haz un baseline nuevo |
| `Network endpoint requires explicit allowNetwork` | El endpoint no es loopback | Agrega `--allow-network` |
| `Earlier step failed; no request sent` | Falló un paso previo | Arregla el primer paso fallido |
| `cannot compare different datasets` | Las labels difieren del baseline | Graba de nuevo los mismos casos |

## Ejemplos resueltos
type: qa
from: projects/decision-tradeoff-explorer/solution/fixtures/exhibition.json, projects/decision-tradeoff-explorer/solution/main.ts, projects/api-tutorial-runner/README.md, projects/api-tutorial-runner/solution/sample.json, projects/local-model-eval-harness/README.md

- **¿Qué opción gana en el sample de exhibition?** `pods` con 0.68. `open` tiene 0.67.
- **¿Por qué `archive` no aparece en el ranking?** Su valor de `flow` es null, así que es inelegible.
- **¿Cuándo gana `open`?** En el sweep de `access`, con peso 0.6 o más.
- **¿Por qué falla `read-loan`?** Asserta el campo obsoleto `bookName`.
- **¿Qué score saca el sample de eval?** 2/3 de accuracy, coverage completa, p95 de 200 ms.

## Consejos
type: tips
from: projects/web-change-brief/README.md, projects/decision-tradeoff-explorer/README.md, projects/local-model-eval-harness/README.md, projects/api-tutorial-runner/README.md

- Usa una misma política de filtrado para ambos snapshots. Las frases filtradas pueden esconder cambios.
- El baseline queda intacto salvo que pases `--accept`.
- Los pesos son preferencias, no probabilidades.
- La confianza reportada es auto-reportada por el modelo. El ECE cambia con los bins y el conteo de muestras.
- El comando del tutorial termina bien después de escribir la evidencia. Lee los receipts.