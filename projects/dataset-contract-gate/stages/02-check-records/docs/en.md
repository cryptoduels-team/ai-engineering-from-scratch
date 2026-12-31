# Comprueba cada registro sin coerción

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

Usa un contrato ya validado y devuelve los diccionarios {field,rule} en orden. Si falta un campo obligatorio, indica required. Si el tipo escalar es incorrecto, indica type. Usa min o max para los valores fuera de los límites numéricos y enum para los valores no permitidos en una enumeración. Para los campos desconocidos, indica extra, salvo si allow_extra=true. Si la fila no es un objeto, devuelve {field:"",rule:"object"}.

```text
row_issues(row, contract) -> list[dict]
```

## Resuelve un ejemplo

```python
row_issues({}, {'fields': {'id': {'type': 'string', 'required': True}}})
```

Valor esperado:

```text
[{'field': 'id', 'rule': 'required'}]
```

Una cadena `31` no es un entero. Convertirla durante la validación ocultaría una deriva aguas arriba. Comprueba los tipos antes de las comparaciones para que un valor inválido informe un único problema de tipo útil en lugar de lanzar una operación numérica ajena. Los campos opcionales ausentes pasan; un null explícito falla en todos los tipos escalares admitidos.

## Interactive Lab

```figure
pj-dataset-contract-gate-2
```

Cambia una entrada del mecanismo. Predice qué valor intermedio debe cambiar y luego compara el recibo calculado. El diagrama ilustra el contrato de esta etapa; el calificador local prueba tu código Python real.

## Build it

Abre el `main.py` de tu espacio de trabajo de aprendizaje. Implementa la función de esta etapa con estructuras de datos explícitas. Conserva los contratos de las etapas anteriores. La CLI y el renderizador HTML se suministraron en la inicialización; no sustituyen la implementación que estás escribiendo. Las pruebas de la etapa importan `PROJECT_WORKSPACE`, así que editar un archivo del instructor no completa tu versión.

## Casos de fallo

El booleano true falla los campos integer y number. Los flotantes no finitos fallan los campos number. El contrato conserva los registros originales y nunca inventa valores faltantes.

## Comprueba el resultado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py dataset-contract-gate --stage 2 --path learning-artifacts/dataset-contract-gate --strict
```

El calificador es acumulativo. Lee la primera aserción fallida, reprodúcela con la entrada más pequeña y corrige la función responsable. Comprueba casos ordinarios, condiciones de frontera, valores mal formados y fixtures independientes. El equivalente solo para instructores es `--stage 2 --solution --strict`.

## Usa y amplía la solución

Cuando pasen las cuatro etapas, usa la CLI suministrada con tu propio JSONL:

```bash
cd learning-artifacts/dataset-contract-gate
python3 cli.py samples/input.jsonl --contract samples/contract.json --output demo-output
```

Escribe un caso adicional reservado que difiera del ejemplo resuelto. Explica por qué su resultado se deduce del contrato y no de coincidir con una muestra fija. Mantén explícito el comportamiento no admitido. Ampliar el formato de entrada aceptado exige nuevos ejemplos de contrato y pruebas antes de cambiar la implementación.
