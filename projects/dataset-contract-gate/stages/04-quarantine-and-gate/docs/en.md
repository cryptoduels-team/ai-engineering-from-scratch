# Exporta las particiones y comprueba si el conjunto de datos cumple los requisitos

> Aísla los registros inválidos y bloquea la ingesta ante reglas de conjunto de datos explícitas.

**Tipo:** Construcción
**Lenguajes:** Python
**Requisitos previos:** Las etapas anteriores del proyecto
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Implementa el contrato de función público y rechaza la entrada no admitida.
- Predice el ejemplo resuelto antes de ejecutar la herramienta.
- Explica los casos de fallo con la evidencia almacenada.
- Reutiliza la salida en la siguiente etapa del pipeline.

## Qué vas a construir

Devuelve schema_version=1, passed, counts, dataset_issues, duplicates, accepted y quarantine. Los registros en cuarentena llevan row_number, record e issues. Añade un problema unique a cada fila de un grupo duplicado. Un conjunto de datos pasa solo si no hay filas en cuarentena ni problemas de todo el conjunto. La CLI --check usa la salida 1 para un fallo de regla y la salida 2 para una entrada inválida.

```text
evaluate(rows, contract) -> dict; render_html(report) -> str
```

## Resuelve un ejemplo

```python
evaluate([{'id': 'x'}, {'id': 'x'}, {'id': 'y'}], {'version': 1, 'fields': {'id': {'type': 'string'}}, 'unique': ['id']})['counts']
```

Valor esperado:

```text
{'input': 3, 'accepted': 1, 'quarantined': 2}
```

La prueba final ejecuta la CLI real, consume accepted.jsonl en una segunda evaluación y confirma que la partición limpia pasa. Un incumplimiento del recuento de filas sigue bloqueando la ingesta aunque cada fila sea válida por separado. Lee receipt.json antes de usar las filas exportadas. El HTML etiqueta las líneas de origen empezando en uno porque las líneas JSONL en blanco se rechazan.

## Interactive Lab

```figure
pj-dataset-contract-gate-4
```

Cambia una entrada del mecanismo. Predice qué valor intermedio debe cambiar y luego compara el recibo calculado. El diagrama ilustra el contrato de esta etapa; el calificador local prueba tu código Python real.

## Build it

Abre el `main.py` de tu espacio de trabajo de aprendizaje. Implementa la función de esta etapa con estructuras de datos explícitas. Conserva los contratos de las etapas anteriores. La CLI y el renderizador HTML se suministraron en la inicialización; no sustituyen la implementación que estás escribiendo. Las pruebas de la etapa importan `PROJECT_WORKSPACE`, así que editar un archivo del instructor no completa tu versión.

## Casos de fallo

Las particiones de salida son evidencia, no permiso para descartar registros automáticamente. Varios archivos de salida independientes no forman una transacción atómica; los consumidores deben esperar a que el comando termine correctamente antes de cargarlos.

## Comprueba el resultado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py dataset-contract-gate --stage 4 --path learning-artifacts/dataset-contract-gate --strict
```

El calificador es acumulativo. Lee la primera aserción fallida, reprodúcela con la entrada más pequeña y corrige la función responsable. Comprueba casos ordinarios, condiciones de frontera, valores mal formados y fixtures independientes. El equivalente solo para instructores es `--stage 4 --solution --strict`.

## Usa y amplía la solución

En la etapa final, ejecuta la CLI desde tu espacio de trabajo e inspecciona cada artefacto exportado:

```bash
cd learning-artifacts/dataset-contract-gate
python3 cli.py samples/input.jsonl --contract samples/contract.json --output demo-output
```

La muestra tiene cuatro filas. La primera se acepta, la segunda tiene un recuento de tokens negativo y las dos filas con id sample-c quedan en cuarentena. Por eso el recibo informa una fila aceptada y tres en cuarentena. --check sale con 1 para este resultado. Eliminar las filas defectuosas es una decisión distinta de aprobar la puerta del conjunto de datos original.

El contrato de versión 1 es un formato didáctico original, no JSON Schema ni el Open Data Contract Standard. Admite objetos JSON planos, cuatro tipos escalares, campos requeridos, límites numéricos, enum, unicidad de una sola columna y límites de recuento de filas. Los campos unique opcionales ausentes no colisionan. La detección de duplicados usa memoria proporcional al lote; la API limita la entrada a cien mil filas. No comprueba la verdad semántica ni claves foráneas entre tablas. La cuarentena contiene los registros originales y debe permanecer en una ubicación local adecuada.
