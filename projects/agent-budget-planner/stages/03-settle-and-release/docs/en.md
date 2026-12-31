# Liquida el uso real y libera el presupuesto no usado

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Una reserva es un techo, no una factura. Cuando termina una solicitud, quita su retención y suma el gasto real. Al cancelar, libera la retención con gasto cero.

Un costo real informado por encima de la reserva es una infracción contable. Conserva el libro mayor anterior y lanza un error para que quien llama pueda reconciliar en lugar de producir en silencio un saldo negativo.

## Recorre un caso concreto

Una retención de 70 unidades con un recibo real de 20 libera 50 y mueve 20 al gasto. Un recibo ausente conserva la retención de 70; un valor informado de 71 dispara la reconciliación en lugar de aumentar el presupuesto en silencio.

```figure
pj-agent-budget-planner-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `settle` según el contrato indicado.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Guarda los ids de solicitud cerrados para que un recibo duplicado no pueda gastar dos veces. Lee el estado anterior después de una excepción y demuestra que no cambió.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py agent-budget-planner --init learning-artifacts/agent-budget-planner`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py agent-budget-planner --stage 3 --path learning-artifacts/agent-budget-planner --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/agent-budget-planner
python3 cli.py samples/input.json --mode execute --output budget.json
```

## Investiga el límite de fallo

El callback de integración lanza una excepción después de hacer trabajo. Explica por qué liberar la reserva ocultaría una obligación desconocida.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/decimal.html)
