# Reserva capacidad antes del despacho

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Comprobar el presupuesto disponible sin reservarlo permite que varias solicitudes en cola gasten la misma capacidad. Guarda las reservas por separado del gasto liquidado. Una solicitud nueva debe caber después de contar ambas cantidades.

Esta máquina de estados de un solo proceso enseña el invariante. No promete seguridad de concurrencia distribuida. Una versión de servicio necesita una transacción atómica o un bloqueo alrededor de esta misma transición.

## Recorre un caso concreto

Empieza con límite 100, gasto 20 y `holds={A:30}`. La capacidad disponible es 50, así que reservar `B:60` falla sin cambiar A. Una segunda reserva con el id A también falla aunque su monto sea 1.

```figure
pj-agent-budget-planner-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `reserve` según el contrato indicado.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Construye un diccionario nuevo de retenciones solo después de validar la identidad y el monto. La admisión y la reserva deben ser una sola transición de estado; una comprobación anterior de `available()` por sí sola permite el gasto duplicado.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py agent-budget-planner --init learning-artifacts/agent-budget-planner`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py agent-budget-planner --stage 2 --path learning-artifacts/agent-budget-planner --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/agent-budget-planner
python3 cli.py samples/input.json --mode execute --output budget.json
```

## Investiga el límite de fallo

Traza a dos llamadores que observan 50 unidades libres. Nombra el bloqueo o la transacción de base de datos que un servicio necesita alrededor de `reserve`.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/decimal.html)
