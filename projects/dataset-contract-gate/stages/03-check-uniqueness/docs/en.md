# Encuentra todas las filas de un grupo duplicado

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

Para cada columna unique, indexa los valores válidos con su tipo en números de fila de entrada empezando en uno. Emite {field,rows} solo para los grupos que contengan al menos dos filas. Los campos ausentes y los valores de tipo incorrecto quedan para la validación de filas. Informa todos los miembros que colisionan, incluida la primera aparición.

```text
duplicate_rows(rows, contract) -> list[dict]
```

## Resuelve un ejemplo

```python
duplicate_rows([{'id': 'x'}, {'id': 'x'}], {'fields': {'id': {'type': 'string'}}, 'unique': ['id']})
```

Valor esperado:

```text
[{'field': 'id', 'rows': [1, 2]}]
```

Conservar solo la primera aparición del duplicado haría que la aceptación dependiera del orden de entrada. Agrupa primero todas las filas y decide después. Dos valores numéricos 1 y 1.0 colisionan en una columna number, mientras que las cadenas `a` y `A` siguen siendo distintas. La evidencia guarda números de fila sin repetir los valores.

## Interactive Lab

```figure
pj-dataset-contract-gate-3
```

Cambia una entrada del mecanismo. Predice qué valor intermedio debe cambiar y luego compara el recibo calculado. El diagrama ilustra el contrato de esta etapa; el calificador local prueba tu código Python real.

## Build it

Abre el `main.py` de tu espacio de trabajo de aprendizaje. Implementa la función de esta etapa con estructuras de datos explícitas. Conserva los contratos de las etapas anteriores. La CLI y el renderizador HTML se suministraron en la inicialización; no sustituyen la implementación que estás escribiendo. Las pruebas de la etapa importan `PROJECT_WORKSPACE`, así que editar un archivo del instructor no completa tu versión.

## Casos de fallo

No intentes calcular el hash de matrices u objetos inválidos. Dos valores opcionales ausentes no son evidencia de claves duplicadas. Las reglas elegidas son por columna, no de unicidad compuesta.

## Comprueba el resultado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py dataset-contract-gate --stage 3 --path learning-artifacts/dataset-contract-gate --strict
```

El calificador es acumulativo. Lee la primera aserción fallida, reprodúcela con la entrada más pequeña y corrige la función responsable. Comprueba casos ordinarios, condiciones de frontera, valores mal formados y fixtures independientes. El equivalente solo para instructores es `--stage 3 --solution --strict`.

## Usa y amplía la solución

Cuando pasen las cuatro etapas, usa la CLI suministrada con tu propio JSONL:

```bash
cd learning-artifacts/dataset-contract-gate
python3 cli.py samples/input.jsonl --contract samples/contract.json --output demo-output
```

Escribe un caso adicional reservado que difiera del ejemplo resuelto. Explica por qué su resultado se deduce del contrato y no de coincidir con una muestra fija. Mantén explícito el comportamiento no admitido. Ampliar el formato de entrada aceptado exige nuevos ejemplos de contrato y pruebas antes de cambiar la implementación.
