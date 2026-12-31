# Planifica las tareas según el presupuesto y el tiempo disponible

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Un agente acotado necesita más que un contador de dinero. Aplica una fecha límite y un límite de costo antes de cada trabajo secuencial y después agrega un evento explícito de `completed` o `rejected`. Prueba duraciones deterministas en lugar de dormir.

Este es un simulador de decisiones de admisión, separado con claridad de la ejecución. La traza JSON te permite inspeccionar qué restricción rechazó cada trabajo. No es un benchmark de latencia de modelos.

## Recorre un caso concreto

Dos trabajos reservan 70 cada uno contra un límite de 100. En modo de ejecución, el primero liquida 20; el segundo ya cabe y liquida 20. En la repetición conservadora con costos 70 y 70, solo cabe el primero. Las trazas distintas siguen evidencias distintas.

```figure
pj-agent-budget-planner-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `schedule` según el contrato indicado. Emite cada desenlace en `events[].status`: `completed` para un trabajo admitido, o `rejected` con su motivo de fecha límite o presupuesto. El controlador de ejecución usa el mismo campo de estado y agrega `needs_reconciliation` para los recibos inciertos.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Mantén `schedule` como una repetición determinista de admisión. El controlador `execute_jobs` provisto llama a tus funciones `reserve` y `settle` alrededor de un callback real; no sustituyas el reloj transcurrido del callback por la duración prevista.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py agent-budget-planner --init learning-artifacts/agent-budget-planner`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py agent-budget-planner --stage 4 --path learning-artifacts/agent-budget-planner --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/agent-budget-planner
python3 cli.py samples/input.json --mode execute --output budget.json
```

## Investiga el límite de fallo

Agrega una invocación que duerma más allá de la fecha límite. El siguiente despacho debe detenerse, pero esta implementación sincrónica no puede interrumpir el callback que ya se está ejecutando.

Los costos son recibos enteros suministrados por quien llama. Una fecha límite monótona condiciona el despacho, pero no puede interrumpir un callback sincrónico. El libro mayor es de un solo proceso y vive en memoria.


## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/decimal.html)
