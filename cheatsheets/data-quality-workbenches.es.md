---
id: data-quality-workbenches
title: Data Quality and Dataset Gates
code: DQ
subtitle: Divide datos con una semilla, corrige archivos CSV, valida filas, detecta fugas y ensaya migraciones.
hue: 30
sources: phases/00-setup-and-tooling/09-data-management, projects/csv-repair-workbench, projects/csv-sql-question-workbench, projects/dataset-contract-gate, projects/dataset-split-auditor, projects/database-migration-rehearsal
source_hash: 6c2b1ac3adce3387
---

## Qué valida cada control
type: comparison
span: 2
from: projects/csv-repair-workbench/README.md, projects/csv-repair-workbench/API.md, projects/dataset-contract-gate/README.md, projects/dataset-contract-gate/API.md, projects/dataset-split-auditor/README.md, projects/database-migration-rehearsal/README.md, projects/database-migration-rehearsal/API.md

| Factor | Reparación de CSV | Contrato de datos | Auditoría de particiones | Ensayo de migración |
|---|---|---|---|---|
| Resultado | Tabla limpia y receta | Filas aceptadas o en cuarentena | Informe de fugas por registro | Comprobante del ensayo |
| Entrada | Texto CSV, aliases, date_columns | JSONL y contract.json | {train,test} o {records} | Base de datos, migración, reversión e invariantes |
| Salida | cleaned.csv, recipe.json | accepted.jsonl, quarantine.jsonl | split-audit.json | rehearsal.json, schema-diff.json |
| Señal de paso | Sin celdas pendientes | `passed` es true | `usable` es true | `release_ready` es true |
| Código de salida | Distinto de cero si falla | 1: regla; 2: entrada | 2 si no se puede usar | Distinto de cero si falla |
| Límite | Solo fechas ISO o con barras | No comprueba el significado | Copias exactas, no paráfrasis | Política de SQLite, sin aislamiento del sistema |

## Ejecuta y evalúa
type: command-table
span: 2
from: projects/csv-repair-workbench/README.md, projects/csv-sql-question-workbench/README.md, projects/dataset-contract-gate/README.md, projects/dataset-split-auditor/README.md, projects/database-migration-rehearsal/README.md, phases/00-setup-and-tooling/09-data-management/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init <workspace>` | Crea el entorno de trabajo. La primera ejecución falla |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Verifica la solución de referencia |
| `python3 cli.py samples/input.json --output demo-output` | Repara el CSV o ensaya la migración |
| `python3 cli.py sample.csv --question "sum units by region" --output output/report.html` | Responde sobre el CSV y genera un comprobante |
| `python3 cli.py samples/input.jsonl --contract samples/contract.json --output demo-output` | Divide filas en aceptadas y cuarentena |
| `python3 cli.py samples/input.json --output split-audit.json --html split-audit.html` | Audita la separación entre entrenamiento y prueba |
| `python3 cli.py --train train.jsonl --test test.jsonl --check --output split-audit.json` | Audita particiones JSONL en CI |
| `python code/data_utils.py` | Carga, convierte y divide datos y calcula su huella |

## Ensayo de migración
type: flow
from: projects/database-migration-rehearsal/API.md, projects/database-migration-rehearsal/solution/main.py, projects/database-migration-rehearsal/README.md

1. **snapshot**: abre el original en modo de solo lectura y crea una copia en memoria.
2. **snapshot**: registra el esquema, el número de filas, el SHA-256 de su contenido y las secuencias.
3. **rehearse**: aplica la migración solo a la copia en memoria.
4. **rehearse**: niega ATTACH, DETACH, PRAGMA, tablas virtuales y funciones de archivo.
5. **test_rollback**: prueba la migración y su reversión en una copia desechable.
6. **reversible**: no hay errores y la instantánea restaurada coincide con la inicial.
7. **receipt**: verifica cada invariante. `release_ready` exige que se cumplan todos y que la reversión funcione.

## Partición con semilla fija
type: annotated-code
lang: python
from: phases/00-setup-and-tooling/09-data-management/docs/en.md

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")
split = dataset.train_test_split(test_size=0.2, seed=42)
train_val = split["train"].train_test_split(test_size=0.125, seed=42)
train_ds = train_val["train"]                # 70 % del total de filas
val_ds = train_val["test"]                   # 10 %
test_ds = split["test"]                      # 20 %
dataset.to_parquet("imdb_train.parquet")     # formato de almacenamiento recomendado
load_dataset("wikimedia/wikipedia", "20231101.en", split="train", streaming=True)
```

## Funciones de los proyectos
type: task-table
from: projects/csv-repair-workbench/API.md, projects/dataset-contract-gate/API.md, projects/dataset-split-auditor/API.md, projects/database-migration-rehearsal/API.md, projects/csv-sql-question-workbench/solution/main.py

| Tarea | Código |
|---|---|
| Perfila las columnas del CSV | `profile(text)` |
| Vista previa de los cambios en las celdas | `preview(table, recipe)` |
| Aplica reparaciones revisadas | `repair(table, recipe, decisions=None)` |
| Verifica un registro | `row_issues(row, contract)` |
| Encuentra grupos duplicados | `duplicate_rows(rows, contract)` |
| Audita dos particiones | `audit(train, test)` |
| Divide por hash de grupo | `split_groups(records, test_fraction=0.2, seed='course')` |
| Ejecuta una lectura con límites | `run_query(data, sql, max_rows=100, max_steps=100000)` |

## Versiona archivos grandes
type: command-table
from: phases/00-setup-and-tooling/09-data-management/docs/en.md

| Comando | Qué hace |
|---|---|
| `git lfs track "*.safetensors"` | Guarda el archivo fuera de git con un puntero |
| `dvc add data/training_set.parquet` | Crea un pequeño archivo puntero `.dvc` |
| `dvc remote add -d myremote s3://my-bucket/dvc-store` | Configura el almacén remoto de DVC |
| `dvc push` | Sube los datos bajo control de versiones |
| `snapshot_download("sentence-transformers/all-MiniLM-L6-v2")` | Guarda en caché el repositorio del modelo |

## Valores por defecto y límites
type: defaults
from: projects/csv-sql-question-workbench/solution/main.py, projects/csv-sql-question-workbench/solution/cli.py, projects/dataset-split-auditor/solution/cli.py, projects/dataset-contract-gate/solution/main.py, projects/database-migration-rehearsal/README.md, projects/database-migration-rehearsal/solution/main.py, phases/00-setup-and-tooling/09-data-management/docs/en.md, phases/00-setup-and-tooling/09-data-management/code/data_utils.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--limit` | 100 | Filas de resultado, máximo 1000 |
| `max_steps` | 100000 | Límite de instrucciones de SQLite |
| Filas de `load_csv` | 10000 | Bajo 2 MB, máximo 50 columnas |
| `--seed` | course | Semilla del hash de grupo para `--split` |
| Filas del contrato | 100000 | Límite de entrada de la API |
| Tiempo límite de SQL | dos segundos | Limita las sentencias, no las copias de seguridad |
| Semilla de `make_splits` | 42 | Entrenamiento 0.8, validación 0.1 |
| Almacenamiento local | 10 GB | Superado ese límite, usa la nube |

## Errores y arreglos
type: troubleshooting
from: projects/csv-repair-workbench/solution/main.py, projects/csv-sql-question-workbench/solution/main.py, projects/dataset-contract-gate/README.md, projects/dataset-split-auditor/README.md, projects/database-migration-rehearsal/API.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "ragged row" | Una fila tiene el conteo de celdas incorrecto | Arregla la fila fuente |
| "ambiguous date" pendiente | Ambas partes son 12 o menos y difieren | Da una fecha ISO en decisions |
| "stale review" | La tabla o la receta cambiaron tras la revisión | Comprueba la vista previa actual |
| "Query rejected: " | La consulta no se limita a leer | Escribe un solo SELECT sobre `data` |
| "Aggregate column must contain finite numeric values" | La columna es TEXT | Agrega una columna REAL |
| `--check` del contrato devuelve 1 | Hay filas en cuarentena | Lee review.html y evalúa cada fila |
| `usable` es false | Fuga de contenido o de grupo | Divide por grupo con `--split` |
| `release_ready` es false | La reversión no es exacta | Corrige el SQL para restaurar las filas |

## Reglas en código
type: concepts
from: projects/csv-repair-workbench/API.md, projects/dataset-contract-gate/API.md, projects/dataset-split-auditor/solution/main.py, phases/00-setup-and-tooling/09-data-management/docs/en.md

- **Orden de la receta**: por columna, quita espacios, aplica alias y procesa fechas.
- **Cambios**: cada cambio nombra fila, columna, antes y después.
- **Sin conversión implícita**: el booleano true se rechaza en campos integer y number.
- **Duplicados**: cada fila en conflicto se reporta, incluida la primera.
- **Control**: se aceptan los datos si no hay filas en cuarentena ni problemas del conjunto.
- **Huella**: aplica NFKC, casefold, reducción de espacios y SHA-256.
- **Partición por grupo**: divide el SHA-256 de la semilla y el grupo entre `2**256`. Si el valor es menor que la fracción de prueba, el grupo va a prueba.
- **Formatos**: Parquet para almacenar, Arrow en memoria, CSV y JSON para intercambiar.

## Pregunta de solo lectura sobre CSV
type: architecture
from: projects/csv-sql-question-workbench/solution/main.py, projects/csv-sql-question-workbench/solution/cli.py, projects/csv-sql-question-workbench/README.md

```arch
node | csv | 1,1 | sample.csv | UTF-8, menos de 2 MB | store
node | load | 2,1 | load_csv | REAL o TEXT por columna | process
node | plan | 3,1 | plan_question | gramática de preguntas | process
node | model | 3,2 | --model | propone SQL según el esquema | model
node | run | 4,1 | run_query | autorización, query_only y límite | process
node | out | 4,2 | report.html | y comprobante .json | client
edge | csv | load |
edge | load | plan | pregunta
edge | load | model | esquema
edge | plan | run | SQL
edge | model | run | SQL
edge | run | out | sha256 y SQL
```

## Preguntas
type: qa
from: projects/dataset-split-auditor/README.md, projects/database-migration-rehearsal/API.md, projects/dataset-contract-gate/API.md, projects/csv-sql-question-workbench/README.md, phases/00-setup-and-tooling/09-data-management/docs/en.md

- **¿La normalización atrapa paráfrasis?** No. Solo encuentra copias exactas normalizadas.
- **¿El ensayo modifica la base original?** No. Solo se abre para lectura.
- **¿Puede el modelo ejecutar cualquier consulta?** No. SQLite controla las operaciones permitidas.
- **¿Puedo descartar las filas en cuarentena?** No. La partición aporta evidencia, no autoriza a descartarlas.
- **¿Por qué fijar una semilla?** Con la misma semilla se reproduce la partición.

## Consejos
type: tips
from: projects/csv-repair-workbench/README.md, projects/dataset-contract-gate/API.md, projects/dataset-split-auditor/README.md, phases/00-setup-and-tooling/09-data-management/docs/en.md

- Aplica la receta a otra tabla con `--recipe recipe.json`.
- Lee cleaned.csv con `csv.DictReader` como lo haría la aplicación que recibe el archivo.
- Espera a que termine la validación antes de cargar los resultados.
- Conserva la entrada junto a la salida para que otros reproduzcan el resultado.
- Excluye los pesos del modelo de Git con `.gitignore`. Usa DVC para reproducir las ejecuciones.