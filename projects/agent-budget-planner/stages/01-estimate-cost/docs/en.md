# Estima solicitudes en microcréditos enteros

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Los costos en punto flotante acumulan errores de redondeo. Representa las tarifas y los costos como enteros dentro de una unidad documentada. La estimación de una solicitud cobra los tokens del prompt y un techo de salida con tarifas por token separadas.

Las tarifas de este ejemplo son unidades didácticas arbitrarias, no precios de proveedores. Los techos de salida reservan el costo del peor caso para que el planificador pueda decidir antes de invocar a un modelo. El uso real se liquida más tarde.

## Recorre un caso concreto

Un prompt tiene 120 tokens y permite 40 tokens de salida. Con tarifas enteras de 2 y 5, su techo es 120*2+40*5=440 unidades. Con `output_limit=0` el techo sigue siendo 240.

```figure
pj-agent-budget-planner-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `estimate` según el contrato indicado.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Valida los booleanos por separado de los enteros en Python: `True` no debe convertirse en un token. Comprueba cada operando antes de multiplicar y luego conserva la unidad de quien llama junto al resultado.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py agent-budget-planner --init learning-artifacts/agent-budget-planner`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py agent-budget-planner --stage 1 --path learning-artifacts/agent-budget-planner --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/agent-budget-planner
python3 cli.py samples/input.json --mode execute --output budget.json
```

## Investiga el límite de fallo

Cambia el techo de salida de 40 a 400. La estimación pasa a 2240 unidades. Con 40 tokens de salida reales la factura es 440, una brecha de 1800; con cero tokens de salida reales la factura es 240, la brecha máxima de 2000. Explica por qué reservar un techo es distinto de liquidar un recibo.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/decimal.html)
