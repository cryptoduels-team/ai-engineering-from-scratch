---
id: decision-briefing-tools
title: Decision, Change and Tutorial Tools
code: DT
subtitle: Compara opciones y modelos locales, resume cambios en páginas y revisa tutoriales de API con cuatro herramientas.
hue: 205
sources: projects/decision-tradeoff-explorer, projects/web-change-brief, projects/api-tutorial-runner, projects/local-model-eval-harness
source_hash: 966cc7216fdac29d
---

## Cuatro proyectos lado a lado
type: comparison
span: 3
from: projects/decision-tradeoff-explorer/README.md, projects/decision-tradeoff-explorer/solution/cli.ts, projects/web-change-brief/README.md, projects/web-change-brief/solution/main.go, projects/api-tutorial-runner/README.md, projects/api-tutorial-runner/solution/cli.ts, projects/local-model-eval-harness/README.md, projects/local-model-eval-harness/solution/cli.py

| Factor | Comparador de opciones | Informe de cambios web | Tutorial de API | Evaluación de modelos locales |
|---|---|---|---|---|
| Lenguaje | Node 22.18+ | Go 1.22 o posterior | Node 22.18 o posterior | Python 3.10+ |
| Entrada | `criteria`, `options` | dos capturas HTML o referencia y URL | `tutorial`, `fixture` o `endpoint` | `manifest`, `source`, `labels`, `records` |
| Salidas | `criteria.csv`, `decision-record.json`, `index.html` | `index.html`, `changes.json`, `baseline.json` | `requests.json`, `results.json`, `junit.xml`, `report.html` | `scorecard.json`, `reliability.html` |
| Control | La opción debe cumplir los requisitos | `--accept` sustituye la referencia | `--allow-network` para servicios externos | Código 2 si no alcanza `--min-accuracy` |
| Nunca hace esto | Decidir por el usuario | Ejecutar JavaScript o descargar recursos enlazados | Pruebas de carga | Descargar o iniciar un modelo |

## Ejecuta la solución de referencia
type: command-table
span: 2
from: projects/decision-tradeoff-explorer/README.md, projects/web-change-brief/README.md, projects/api-tutorial-runner/README.md, projects/local-model-eval-harness/README.md

| Comando | Qué hace |
|---|---|
| `node --experimental-strip-types cli.ts fixtures/exhibition.json /tmp/decision-board` | Genera el panel de decisión |
| `python3 -m http.server 8123 --directory /tmp/decision-board` | Publica el panel en localhost:8123. Detén el servidor al terminar |
| `go run . --before fixtures/before.html --after fixtures/after.html --url <url> --out ./web-change-output` | Compara dos capturas guardadas |
| `go run . --fetch <url> --baseline ./web-change-output/baseline.json --out ./next-report` | Compara la página actual con la referencia |
| `node cli.ts sample.json output` | Ejecuta el tutorial con datos de prueba locales |
| `python3 cli.py samples/input.json --output scorecard.json --html reliability.html` | Evalúa el registro de ejemplo |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Califica la referencia |

## Cómo puntuar las opciones
type: concepts
from: projects/decision-tradeoff-explorer/solution/main.ts, projects/decision-tradeoff-explorer/README.md

- **Beneficio**: `(v - c.min) / (c.max - c.min)`.
- **Costo**: `(c.max - v) / (c.max - c.min)`.
- **Puntuación**: suma los valores normalizados por sus pesos y divide por el peso total.
- **Valor ausente**: se descarta la opción, incluso si el peso es 0.
- **Límite**: se excluyen los costos superiores al máximo y los beneficios inferiores al mínimo.
- **Empates**: ordena por identificador de opción.
- **Opción dominada**: otra la iguala o supera en todo y la supera en al menos un criterio.
- **Sensibilidad**: varía un peso de 0 a 1 en `steps` pasos.

## Resumen de cambios web
type: architecture
from: projects/web-change-brief/solution/main.go, projects/web-change-brief/README.md

```arch
node | in | 1,1 | before.html, after.html | o una URL con --fetch | client
node | ex | 2,1 | ExtractBlocks() | bloques de texto legible | process
node | snap | 3,1 | NewSnapshot() | URL canónica y hash | process
node | cmp | 3,2 | Compare() | altas, bajas y sin cambios | process
node | exp | 2,2 | ExportBrief() | index.html, changes.json | store
node | base | 1,2 | SaveSnapshot() | baseline.json | store
edge | in | ex | HTML
edge | ex | snap | bloques
edge | snap | cmp | dos capturas
edge | cmp | exp | informe
edge | exp | base | después
```

## Una solicitud del tutorial
type: annotated-code
lang: text
from: projects/api-tutorial-runner/solution/sample.json, projects/api-tutorial-runner/solution/main.ts

```text
# El tutorial incluye JSON en un bloque request
{"id": "create-loan", "method": "POST", "path": "/loans",
 "status": 201,  # estado esperado, 100..599
 "capture": {"loanId": {"path": "id", "type": "number"}}}  # captura con tipo
{"id": "read-loan", "method": "GET",
 "path": "/loans/{{loanId}}",  # solo variables declaradas
 "status": 200,
 "assert": {"bookName": "Neighborhood Trees"}}  # falla por un campo obsoleto
```

## Cómo ejecutar el tutorial de API
type: flow
from: projects/api-tutorial-runner/solution/main.ts, projects/api-tutorial-runner/solution/cli.ts

1. **extractRequests**: lee cada bloque request. Admite hasta 20 pasos.
2. **CLI**: si no hay `endpoint`, inicia un servidor local con `fixture`.
3. **runTutorial**: sustituye `{{name}}` con las capturas previas. Rechaza nombres sin declarar.
4. **runTutorial**: envía la solicitud sin redirecciones y con límites de tiempo y tamaño.
5. **runTutorial**: verifica el estado y cada ruta de `assert` antes de guardar las capturas.
6. **runTutorial**: tras un fallo, salta los pasos siguientes y no envía nada.
7. **exportResults**: escribe JUnit, HTML y `corrections.json` por cada fallo.

## Graba y compara un modelo local
type: annotated-code
lang: bash
from: projects/local-model-eval-harness/README.md, projects/local-model-eval-harness/solution/record.py, projects/local-model-eval-harness/solution/cli.py

```bash
python3 record.py samples/cases.json \  # solo servicio HTTP local
  --endpoint http://127.0.0.1:11434/v1/chat/completions \
  --model <model> --revision <rev> --hardware <hw> \
  --output measured.json  # manifest, source, labels, records
python3 cli.py measured.json --baseline samples/input.json \
  --output compared.json  # rechaza etiquetas distintas
python3 cli.py <recording> --min-accuracy <n>  # código 2 bajo el umbral
```

## Campos del informe
type: concepts
from: projects/local-model-eval-harness/solution/main.py, projects/local-model-eval-harness/solution/cli.py, projects/local-model-eval-harness/README.md

- **accuracy**: proporción de aciertos sobre todas las etiquetas tras normalizar mayúsculas y espacios.
- **coverage**: predicciones divididas entre el número de etiquetas.
- **ece**: diferencia entre confianza y exactitud por intervalo, ponderada por el número de casos.
- **p50_ms, p95_ms**: percentiles de latencia por el método de la posición más próxima.
- **dataset_sha256**: hash de las etiquetas. Debe coincidir con el de la referencia.
- **manifest**: necesita `model`, `model_revision`, `prompt_revision`, `hardware` y `confidence_method`.

## Valores por defecto y límites
type: defaults
from: projects/web-change-brief/solution/main.go, projects/api-tutorial-runner/solution/main.ts, projects/local-model-eval-harness/solution/main.py, projects/local-model-eval-harness/solution/cli.py, projects/decision-tradeoff-explorer/solution/main.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--out` | `web-change-output` | Carpeta del informe web |
| `MaxHTMLBytes` | `2_000_000` | 2 MB por página |
| `timeoutMs` | 1500 | Por solicitud, de 1 a 30000 |
| `maxBytes` | 65536 | Límite de bytes de respuesta |
| Solicitudes | 20 | Máximo por tutorial |
| `bins` | 5 | Intervalos de calibración |
| `--min-accuracy` | 0 | Código 2 por debajo del umbral |
| `steps` de sensibilidad | 10 | De 1 a 100 |

## Mensajes de error y arreglos
type: troubleshooting
from: projects/decision-tradeoff-explorer/solution/main.ts, projects/web-change-brief/solution/main.go, projects/web-change-brief/README.md, projects/api-tutorial-runner/solution/main.ts, projects/api-tutorial-runner/README.md, projects/local-model-eval-harness/solution/cli.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `chosen option must be eligible` | Falta un valor o se incumple un límite | Elige una opción con puntuación |
| `value outside declared range` | El valor no está dentro de `min` y `max` | Arregla el valor o el rango |
| `Snapshots must refer to the same canonical URL` | Dos URLs distintas | Compara capturas de una misma página |
| `Live fetch requires --baseline JSON` | Falta la referencia para `--fetch` | Usa primero un archivo guardado |
| `Baseline checksum mismatch` | Cambió la referencia | Genera otra referencia |
| `Network endpoint requires explicit allowNetwork` | El servicio no es local | Agrega `--allow-network` |
| `Earlier step failed; no request sent` | Falló un paso previo | Arregla el primer paso fallido |
| `cannot compare different datasets` | Las etiquetas no coinciden con la referencia | Graba de nuevo los mismos casos |

## Ejemplos resueltos
type: qa
from: projects/decision-tradeoff-explorer/solution/fixtures/exhibition.json, projects/decision-tradeoff-explorer/solution/main.ts, projects/api-tutorial-runner/README.md, projects/api-tutorial-runner/solution/sample.json, projects/local-model-eval-harness/README.md

- **¿Qué opción gana en el ejemplo de la exposición?** `pods` con 0.68. `open` tiene 0.67.
- **¿Por qué no se clasifica `archive`?** Se descarta porque `flow` vale null.
- **¿Cuándo gana `open`?** Al variar el peso de `access`, con peso 0.6 o más.
- **¿Por qué falla `read-loan`?** Comprueba el campo obsoleto `bookName`.
- **¿Qué resultado da el ejemplo?** Exactitud de 2/3, cobertura total y p95 de 200 ms.

## Consejos
type: tips
from: projects/web-change-brief/README.md, projects/decision-tradeoff-explorer/README.md, projects/local-model-eval-harness/README.md, projects/api-tutorial-runner/README.md

- Aplica los mismos filtros a ambas capturas. Las frases excluidas pueden ocultar cambios.
- La referencia no cambia salvo que uses `--accept`.
- Los pesos son preferencias, no probabilidades.
- El modelo declara su propia confianza. El ECE varía según los intervalos y el tamaño de la muestra.
- El comando del tutorial indica éxito cuando guarda la evidencia. Revisa los comprobantes.