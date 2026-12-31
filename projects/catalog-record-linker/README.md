# Vinculador de registros de catálogo

Ayuda a un bibliotecario u organizador a conciliar registros de ítems inconsistentes de dos exportaciones CSV. Genera pares candidatos con campos normalizados y similitud de tokens, recaba decisiones de coincidencia explícitas y exporta una correspondencia que conserva las fuentes y un catálogo fusionado revisado.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para los contratos exactos de entrada, salida y error.

## Construye tu versión

```bash
python3 scripts/project_test.py catalog-record-linker --init learning-artifacts/catalog-record-linker
python3 scripts/project_test.py catalog-record-linker --stage 1 --path learning-artifacts/catalog-record-linker --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py catalog-record-linker --all --path learning-artifacts/catalog-record-linker --strict
cd learning-artifacts/catalog-record-linker
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py catalog-record-linker --all --solution --strict
cd projects/catalog-record-linker/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

La entrada tiene left_csv, right_csv y un threshold opcional. Las salidas son crosswalk.csv, merged-catalog.json y review.html. Descarga decisions.json, añade entradas {left,right,match,values} en pairs y después pasa --decisions decisions.json. Una huella rechaza revisiones de entradas de origen distintas.

## Ejemplo resuelto y límites

left:map-1 y right:r-7 pueden describir el mismo atlas, pero no se descarta ninguno de los registros de origen.

Ninguna similitud fusiona registros automáticamente. ready informa las fusiones aceptadas y resueltas; no afirma que cada candidato haya sido inspeccionado.

## Etapas

1. [Importa dos catálogos con identificadores de origen estables](stages/01-import/docs/en.md)
2. [Genera pares candidatos y explica la similitud](stages/02-candidates/docs/en.md)
3. [Revisa coincidencias y resuelve campos en conflicto](stages/03-decisions/docs/en.md)
4. [Exporta la correspondencia y el catálogo fusionado](stages/04-export/docs/en.md)

## Referencias principales

- [Referencia técnica](https://docs.python.org/3/library/)
