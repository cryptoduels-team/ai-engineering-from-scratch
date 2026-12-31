# Valida un contrato de calidad explícito

> Aísla los registros inválidos y bloquea la ingesta ante reglas de conjunto de datos explícitas.

**Tipo:** Construcción
**Lenguajes:** Python
**Requisitos previos:** Diccionarios y listas básicos de Python
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Implementa el contrato de función público y rechaza la entrada no admitida.
- Predice el ejemplo resuelto antes de ejecutar la herramienta.
- Explica los casos de fallo con la evidencia almacenada.
- Reutiliza la salida en la siguiente etapa del pipeline.

## Qué vas a construir

Exige version=1 y un objeto fields no vacío. Cada campo declara type string, integer, number o boolean; required es opcional y de tipo booleano. Los límites numéricos min/max deben ser finitos y estar ordenados. enum es una lista no vacía del tipo declarado. unique contiene nombres de campos declarados distintos. min_rows/max_rows son enteros no negativos. Las reglas desconocidas fallan a cerradas.

```text
validate_contract(contract) -> dict
```

## Resuelve un ejemplo

```python
validate_contract({'version': 1, 'fields': {'id': {'type': 'string'}}})['version']
```

Valor esperado:

```text
1
```

Valida la política antes de mirar los datos. Una errata como `minimum` no debe desactivar un límite en silencio. Python considera True un entero en las comprobaciones con isinstance, así que usa comprobaciones exactas de tipo para distinguir los indicadores booleanos de la política de los límites numéricos.

## Interactive Lab

```figure
pj-dataset-contract-gate-1
```

Cambia una entrada del mecanismo. Predice qué valor intermedio debe cambiar y luego compara el recibo calculado. El diagrama ilustra el contrato de esta etapa; el calificador local prueba tu código Python real.

## Build it

Abre el `main.py` de tu espacio de trabajo de aprendizaje. Implementa la función de esta etapa con estructuras de datos explícitas. Conserva los contratos de las etapas anteriores. La CLI y el renderizador HTML se suministraron en la inicialización; no sustituyen la implementación que estás escribiendo. Las pruebas de la etapa importan `PROJECT_WORKSPACE`, así que editar un archivo del instructor no completa tu versión.

## Casos de fallo

Rechaza una versión no admitida, claves desconocidas, campos faltantes, límites invertidos, enum incompatibles y reglas de unicidad que apunten a columnas inexistentes.

## Comprueba el resultado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py dataset-contract-gate --stage 1 --path learning-artifacts/dataset-contract-gate --strict
```

El calificador es acumulativo. Lee la primera aserción fallida, reprodúcela con la entrada más pequeña y corrige la función responsable. Comprueba casos ordinarios, condiciones de frontera, valores mal formados y fixtures independientes. El equivalente solo para instructores es `--stage 1 --solution --strict`.

## Usa y amplía la solución

Cuando pasen las cuatro etapas, usa la CLI suministrada con tu propio JSONL:

```bash
cd learning-artifacts/dataset-contract-gate
python3 cli.py samples/input.jsonl --contract samples/contract.json --output demo-output
```

Escribe un caso adicional reservado que difiera del ejemplo resuelto. Explica por qué su resultado se deduce del contrato y no de coincidir con una muestra fija. Mantén explícito el comportamiento no admitido. Ampliar el formato de entrada aceptado exige nuevos ejemplos de contrato y pruebas antes de cambiar la implementación.
