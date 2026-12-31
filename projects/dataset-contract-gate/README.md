# Puerta de contratos de conjuntos de datos

Define un contrato de datos pequeño y versionado, comprueba los tipos y los límites de los campos, encuentra cada fila de los grupos duplicados y exporta los registros aceptados por separado de la cuarentena. El código de salida de una CLI decide el ingreso mientras un informe por línea de origen explica los fallos.

Python 3.12 o posterior. No se requieren credenciales de modelo ni dependencias de terceros.

## Construye tu versión

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py dataset-contract-gate --init learning-artifacts/dataset-contract-gate
python3 scripts/project_test.py dataset-contract-gate --stage 1 --path learning-artifacts/dataset-contract-gate --strict
```

La primera ejecución falla a propósito hasta que implementes la etapa uno. La CLI y el renderizador HTML provistos son andamiaje; llaman a tus funciones. Implementa cada etapa sin reemplazar tu espacio de trabajo por la referencia.

```bash
python3 scripts/project_test.py dataset-contract-gate --all --path learning-artifacts/dataset-contract-gate --strict --report completion.json
cd learning-artifacts/dataset-contract-gate
python3 cli.py samples/input.jsonl --contract samples/contract.json --output demo-output
```

## Ejecuta la referencia

```bash
python3 scripts/project_test.py dataset-contract-gate --all --solution --strict
cd projects/dataset-contract-gate/solution
python3 cli.py samples/input.jsonl --contract samples/contract.json --output demo-output
```

Abre `demo-output/review.html` localmente. Sustituye la ruta de la muestra de entrada por tu propio JSONL para usar la herramienta más allá de la demostración. El [contrato de API](API.md) define las formas de entrada y salida admitidas.

## Resultado esperado e integración

La muestra tiene cuatro filas. La primera se acepta, la segunda tiene un conteo de tokens negativo y las dos filas con id sample-c van a cuarentena. El recibo informa por lo tanto una fila aceptada y tres en cuarentena. --check termina con 1 para este resultado. Quitar las filas malas es una decisión aparte de aprobar la puerta del conjunto de datos original.

Los artefactos exportados son `accepted.jsonl, quarantine.jsonl, receipt.json and review.html`. Los fixtures provistos son ejemplos creados para este proyecto. Los casos reservados de las pruebas usan valores distintos y entradas malformadas; una demostración exitosa por sí sola no equivale a finalizar.

## Alcance

El contrato de versión 1 es un formato didáctico original, no JSON Schema ni el Open Data Contract Standard. Admite objetos JSON planos, cuatro tipos escalares, campos obligatorios, límites numéricos, enums, unicidad de una columna y límites de conteo de filas. Los campos únicos opcionales faltantes no colisionan. La detección de duplicados usa memoria proporcional al lote; la API limita la entrada a cien mil filas. No comprueba la verdad semántica ni las claves externas entre tablas. La cuarentena contiene los registros originales y debe permanecer en una ubicación local adecuada.

## Etapas

1. [Valida un contrato de calidad explícito](stages/01-validate-contract/docs/en.md)
2. [Comprueba cada registro sin coerción](stages/02-check-records/docs/en.md)
3. [Encuentra todas las filas de un grupo duplicado](stages/03-check-uniqueness/docs/en.md)
4. [Exporta las particiones y aplica la puerta del conjunto de datos](stages/04-quarantine-and-gate/docs/en.md)

## Referencias principales

- [API de JSON de Python](https://docs.python.org/3/library/json.html)
- [Especificación JSON, RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html)
