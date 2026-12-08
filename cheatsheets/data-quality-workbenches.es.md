---
id: data-quality-workbenches
title: Data Quality and Dataset Gates
code: DQ
subtitle: Load and split data with a seed, repair CSV cells, gate rows on a contract, audit leaks and rehearse migrations.
hue: 30
sources: phases/00-setup-and-tooling/09-data-management, projects/csv-repair-workbench, projects/csv-sql-question-workbench, projects/dataset-contract-gate, projects/dataset-split-auditor, projects/database-migration-rehearsal
source_hash: 6c2b1ac3adce3387
---

## Qué construye cada gate
type: comparison
span: 2
from: projects/csv-repair-workbench/README.md, projects/csv-repair-workbench/API.md, projects/dataset-contract-gate/README.md, projects/dataset-contract-gate/API.md, projects/dataset-split-auditor/README.md, projects/database-migration-rehearsal/README.md, projects/database-migration-rehearsal/API.md

| Factor | Reparación CSV | Contract gate | Split auditor | Migración de ensayo |
|---|---|---|---|---|
| Construye | Tabla limpia y receta | Filas aceptadas y en cuarentena | Reporte de fuga por registro | Receipt de ensayo |
| Input | texto csv, aliases, date_columns | JSONL más contract.json | {train,test} o {records} | Base de datos, migración, rollback, invariants |
| Output | cleaned.csv, recipe.json | accepted.jsonl, quarantine.jsonl | split-audit.json | rehearsal.json, schema-diff.json |
| Señal de paso | Sin celdas pendientes | `passed` es true | `usable` es true | `release_ready` es true |
| Salida del gate | No cero en fallo | exit 1 regla, exit 2 input | exit 2 cuando es unusable | No cero en fallo |
| Límite | Solo fechas con slash e ISO | Sin verdad semántica | Copias exactas, no paráfrasis | Política SQLite, no aislamiento del OS |

## Corre y califica
type: command-table
span: 2
from: projects/csv-repair-workbench/README.md, projects/csv-sql-question-workbench/README.md, projects/dataset-contract-gate/README.md, projects/dataset-split-auditor/README.md, projects/database-migration-rehearsal/README.md, phases/00-setup-and-tooling/09-data-management/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init <workspace>` | Crea un workspace. El primer run falla |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Verifica la solución de referencia |
| `python3 cli.py samples/input.json --output demo-output` | Corre reparación CSV o ensayo de migración |
| `python3 cli.py sample.csv --question "sum units by region" --output output/report.html` | Responde una pregunta sobre CSV con un receipt |
| `python3 cli.py samples/input.jsonl --contract samples/contract.json --output demo-output` | Divide filas en aceptadas y cuarentena |
| `python3 cli.py samples/input.json --output split-audit.json --html split-audit.html` | Audita un split de train y test |
| `python3 cli.py --train train.jsonl --test test.jsonl --check --output split-audit.json` | Audita particiones JSONL en CI |
| `python code/data_utils.py` | Carga, convierte, divide y fingerprintea un dataset |

## Pregunta read-only sobre CSV
type: architecture
from: projects/csv-sql-question-workbench/solution/main.py, projects/csv-sql-question-workbench/solution/cli.py, projects/csv-sql-question-workbench/README.md

```arch
node | csv | 1,1 | sample.csv | UTF-8, under 2 MB | store
node | load | 2,1 | load_csv | REAL or TEXT per column | process
node | plan | 3,1 | plan_question | small question grammar | process
node | model | 3,2 | --model | proposes SQL from schema | model
node | run | 4,1 | run_query | authorizer, query_only, budget | process
node | out | 4,2 | report.html | plus .json receipt | client
edge | csv | load |
edge | load | plan | question
edge | load | model | schema
edge | plan | run | SQL
edge | model | run | SQL
edge | run | out | sha256 and SQL
```

## Ensayo de migración
type: flow
from: projects/database-migration-rehearsal/API.md, projects/database-migration-rehearsal/solution/main.py, projects/database-migration-rehearsal/README.md

1. **snapshot**: abre el fuente read-only y hazle backup en memoria.
2. **snapshot**: registra schema, conteos de filas, SHA-256 del contenido de filas y secuencias.
3. **rehearse**: aplica la migración solo a la copia en memoria.
4. **rehearse**: niega ATTACH, DETACH, PRAGMA, tablas virtuales y funciones de archivo.
5. **test_rollback**: corre migración y rollback sobre un backup desechable.
6. **reversible**: sin errores, y el snapshot restaurado iguala al de antes.
7. **receipt**: chequea cada invariant. `release_ready` necesita todos más el rollback.

## Split con un seed
type: annotated-code
lang: python
from: phases/00-setup-and-tooling/09-data-management/docs/en.md

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")
split = dataset.train_test_split(test_size=0.2, seed=42)
train_val = split["train"].train_test_split(test_size=0.125, seed=42)
train_ds = train_val["train"]                # 70 percent of all rows
val_ds = train_val["test"]                   # 10 percent
test_ds = split["test"]                      # 20 percent
dataset.to_parquet("imdb_train.parquet")     # best storage format
load_dataset("wikimedia/wikipedia", "20231101.en", split="train", streaming=True)
```

## Funciones de los proyectos
type: task-table
from: projects/csv-repair-workbench/API.md, projects/dataset-contract-gate/API.md, projects/dataset-split-auditor/API.md, projects/database-migration-rehearsal/API.md, projects/csv-sql-question-workbench/solution/main.py

| Tarea | Código |
|---|---|
| Perfila las columnas del CSV | `profile(text)` |
| Preview de cambios de celda | `preview(table, recipe)` |
| Aplica reparaciones revisadas | `repair(table, recipe, decisions=None)` |
| Chequea un registro | `row_issues(row, contract)` |
| Encuentra grupos duplicados | `duplicate_rows(rows, contract)` |
| Audita dos particiones | `audit(train, test)` |
| Divide por hash de grupo | `split_groups(records, test_fraction=0.2, seed='course')` |
| Corre una lectura acotada | `run_query(data, sql, max_rows=100, max_steps=100000)` |

## Versiona archivos grandes
type: command-table
from: phases/00-setup-and-tooling/09-data-management/docs/en.md

| Comando | Qué hace |
|---|---|
| `git lfs track "*.safetensors"` | Guarda el archivo fuera de git con un puntero |
| `dvc add data/training_set.parquet` | Crea un pequeño archivo puntero `.dvc` |
| `dvc remote add -d myremote s3://my-bucket/dvc-store` | Fija el remote de DVC |
| `dvc push` | Sube los datos trackeados al remote |
| `snapshot_download("sentence-transformers/all-MiniLM-L6-v2")` | Cachea un repo completo de modelo |

## Valores por defecto y límites
type: defaults
from: projects/csv-sql-question-workbench/solution/main.py, projects/csv-sql-question-workbench/solution/cli.py, projects/dataset-split-auditor/solution/cli.py, projects/dataset-contract-gate/solution/main.py, projects/database-migration-rehearsal/README.md, phases/00-setup-and-tooling/09-data-management/docs/en.md, phases/00-setup-and-tooling/09-data-management/code/data_utils.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--limit` | 100 | Filas de resultado, máximo 1000 |
| `max_steps` | 100000 | Budget de instrucciones de SQLite |
| Filas de `load_csv` | 10000 | Bajo 2 MB, máximo 50 columnas |
| `--seed` | course | Seed del hash de grupo para `--split` |
| Filas del contract | 100000 | Tope de input de la API |
| Deadline de SQL | dos segundos | Acota las sentencias, no los backups |
| Seed de `make_splits` | 42 | Train 0.8, validación 0.1 |
| Almacenamiento local | 10 GB | Usa cloud storage por encima de eso |

## Errores y arreglos
type: troubleshooting
from: projects/csv-repair-workbench/solution/main.py, projects/csv-sql-question-workbench/solution/main.py, projects/dataset-contract-gate/README.md, projects/dataset-split-auditor/README.md, projects/database-migration-rehearsal/API.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "ragged row" | Una fila tiene el conteo de celdas incorrecto | Arregla la fila fuente |
| "ambiguous date" pendiente | Ambas partes son 12 o menos y difieren | Da una fecha ISO en decisions |
| "stale review" | La tabla o la receta cambiaron tras el review | Revisa de nuevo el nuevo preview |
| "Query rejected: " | El SQL salió de la frontera de lectura | Escribe un solo SELECT sobre `data` |
| "Aggregate column must contain finite numeric values" | La columna es TEXT | Agrega una columna REAL |
| El `--check` del contract sale 1 | Las filas están en cuarentena | Lee review.html. Decide sobre filas aparte |
| El `usable` del split es false | Fuga de contenido o de grupo | Divide por grupo con `--split` |
| El `release_ready` es false | El rollback no es exacto | Escribe SQL de rollback que restaure las filas |

## Reglas en código
type: concepts
from: projects/csv-repair-workbench/API.md, projects/dataset-contract-gate/API.md, projects/dataset-split-auditor/solution/main.py, phases/00-setup-and-tooling/09-data-management/docs/en.md

- **Orden de la receta**: trim, y luego alias, y luego fecha para cada columna.
- **Cambios**: cada cambio nombra fila, columna, antes y después.
- **Sin coerción**: Boolean true falla en campos integer y number.
- **Duplicados**: cada fila en conflicto se reporta, incluida la primera.
- **Gate**: un dataset pasa sin filas en cuarentena y sin issues de dataset.
- **Fingerprint**: NFKC, casefold y espacios colapsados, y luego SHA-256.
- **Split por grupo**: SHA-256 de seed y grupo sobre `2**256`, por debajo de la fracción es test.
- **Formatos**: Parquet para storage, Arrow en memoria, CSV y JSON para intercambiar.

## Preguntas
type: qa
from: projects/dataset-split-auditor/README.md, projects/database-migration-rehearsal/API.md, projects/dataset-contract-gate/API.md, projects/csv-sql-question-workbench/README.md, phases/00-setup-and-tooling/09-data-management/docs/en.md

- **¿La normalización atrapa paráfrasis?** No. Solo encuentra copias exactas normalizadas.
- **¿El ensayo cambia la base de datos fuente?** No. El fuente nunca se abre writable.
- **¿El modelo corre su SQL libremente?** No. La autorización de SQLite aún controla la ejecución.
- **¿Puedo descartar las filas en cuarentena de una?** No. Las particiones son evidencia, no permiso para desechar.
- **¿Por qué fijar un seed?** El mismo seed produce el mismo split cada vez.

## Consejos
type: tips
from: projects/csv-repair-workbench/README.md, projects/dataset-contract-gate/API.md, projects/dataset-split-auditor/README.md, phases/00-setup-and-tooling/09-data-management/docs/en.md

- Replayed una receta sobre otra tabla con `--recipe recipe.json`.
- Lee cleaned.csv con `csv.DictReader` como consumidor downstream.
- Espera a que termine el comando del gate antes de cargar sus outputs.
- Mantén el input junto al output para que otros lo reproduzcan.
- Mantén los pesos del modelo fuera de git con `.gitignore`. Usa DVC para reproducir runs.