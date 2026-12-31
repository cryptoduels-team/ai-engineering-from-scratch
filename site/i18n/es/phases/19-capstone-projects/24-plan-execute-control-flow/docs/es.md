# Flujo de control Plan-Execute

> Un plan que no puede sobrevivir a un fallo es un script. Un script que puede replanificar es un agente. Construye primero el replanificador.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 lecciones 01-07, Fase 14 lección 01
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Representar un plan como una lista ordenada de pasos tipados para que el ejecutor pueda razonar sobre el progreso y el resultado.
- Ejecutar los pasos secuencialmente, con una transferencia controlada de los fallos de vuelta al planificador.
- Replanificar desde el cursor actual con el error previo en el contexto, de modo que el siguiente plan esté informado.
- Emitir un diff del plan en cada revisión para que un tracer o una UI posteriores puedan mostrar por qué cambió el plan.
- Aplicar dos presupuestos: un tope estricto de pasos y un tope estricto de replanificaciones.

```figure
cg-plan-replan
```

## Planificar y ejecutar, no chain-of-thought

Un agente chain-of-thought emite tokens y deja que el bucle adivine dónde termina la llamada a la herramienta. Un agente plan-and-execute emite primero un plan estructurado y luego ejecuta cada paso de forma determinista. El plan son datos que el harness puede examinar por introspección. La ejecución es el harness haciendo pasar esos datos por un dispatcher.

Dos piezas. Un planificador que produce un plan. Un ejecutor que lo ejecuta. El trabajo interesante es lo que ocurre cuando el ejecutor se encuentra con un fallo. Tres opciones:

```text
1. Abortar      (devuelve failed, saca el error a la superficie)
2. Saltar       (marca el paso como failed, continúa con el resto)
3. Replanificar (pasa el error al planificador, recibe un plan nuevo desde el cursor)
```

Replanificar es la opción que convierte un script en un agente.

## La estructura de Step

```text
Step
  id              : int           (monótono dentro de una revisión del plan)
  tool_name       : str
  args            : dict
  expected_outcome: str           (condición de éxito declarada por el planificador)
  result          : Any | None
  error           : str | None
```

`expected_outcome` es una frase corta que el planificador emite junto con el paso. El ejecutor no la impone. Sirve para dos cosas: el replanificador la lee al revisar el plan; el flujo de eventos la emite para que un tracer pueda mostrar «este paso se suponía que debía hacer X».

## La estructura del planificador

```python
def planner(goal: str, history: list[Step], last_error: str | None) -> list[Step]:
    ...
```

Una función pura. `goal` es el objetivo del usuario. `history` son los pasos ya ejecutados (con los resultados y los errores rellenados). `last_error` es None en la primera llamada y el mensaje del fallo más reciente en todas las llamadas posteriores. El planificador devuelve el siguiente plan a partir del cursor.

El planificador no conoce el ejecutor. No conoce los reintentos. No conoce los timeouts. Produce un plan. Eso es todo.

## El ejecutor

El ejecutor es una pequeña máquina de estados. Cada paso se ejecuta a través del dispatcher. El desenlace es uno de tres: éxito, fallo replanificable, fallo fatal. Los fallos replanificables se devuelven al planificador. Los fallos fatales (presupuesto excedido, tope de replanificaciones alcanzado) devuelven un resultado de sesión `FAILED`.

```mermaid
stateDiagram-v2
    [*] --> EXEC
    EXEC --> NEXT: éxito
    NEXT --> EXEC: n+1 < len(plan)
    NEXT --> DONE: n+1 == len(plan)
    EXEC --> REPLAN: fallo
    REPLAN --> EXEC: nuevo plan, replans_used < max_replans
    REPLAN --> FAILED: replans_used >= max_replans
    FAILED --> [*]
    DONE --> [*]
```

## Diffs del plan en cada revisión

Cuando el planificador devuelve un nuevo plan después de un fallo, el ejecutor emite un evento `plan.diff` con tres campos.

```text
removed: lista de ids de pasos que estaban en el plan viejo y no en el nuevo
added  : lista de ids de pasos del plan nuevo que no estaban en el viejo
revised: lista de ids de pasos cuyo tool_name o args cambió
```

Un tracer o una UI pueden representar esto como un tachado en los pasos eliminados y un resaltado en los añadidos. Lo importante no es el formato del diff. Lo importante es que la revisión sea un evento visible, no una reescritura silenciosa.

## Dos presupuestos, ambos estrictos

`max_steps` limita el total de ejecuciones de pasos de toda la sesión, incluidas las replanificaciones. El valor por defecto es doce. Los intentos fallidos también cuentan. Un plan de cinco pasos que falla en su último paso ya ha consumido cinco ejecuciones. Si cada replanificación reintenta ese paso y añade tres nuevos, y el último paso de la primera revisión vuelve a fallar, el conteo llega a nueve, y la segunda revisión necesita cuatro más: trece. El ejecutor ejecuta el duodécimo, se niega a ejecutar el decimotercero y devuelve FAILED con el motivo `step_budget`.

`max_replans` limita el número de veces que se llama al planificador después del primer plan. El valor por defecto es cinco. Este es el límite más importante. Sin él, un planificador que devolviera el mismo plan roto cinco veces seguidas entraría en bucle hasta que el presupuesto de pasos lo detuviera. Limitar las replanificaciones hace que el fallo ocurra antes y que el motivo sea más claro.

## El planificador determinista de esta lección

En esta lección no llamamos a ningún modelo. La lección incluye un planificador determinista que elige un plan en función de `last_error`.

```text
last_error is None    -> emite un plan de cuatro pasos
last_error matches X  -> emite un plan de tres pasos que esquiva X
last_error matches Y  -> emite un plan de dos pasos que abandona con elegancia
si no                 -> devuelve [] (indica que no hay nada que replanificar)
```

Esto basta para probar el comportamiento del ejecutor en cada ruta de transición: éxito, una replanificación, dos replanificaciones, agotamiento de las replanificaciones y agotamiento del presupuesto de pasos.

## La estructura del resultado

```text
SessionResult
  status      : "completed" | "failed"
  reason      : str     ("goal_met" | "step_budget" | "replan_budget" | "no_plan")
  history     : list[Step]
  revisions   : list[PlanDiff]
  events      : list[Event]
```

El bucle del harness de la lección veinte puede leer esto directamente. El dispatcher de la lección veintitrés es lo que ejecuta cada paso. El registry de la lección veintiuno valida los argumentos de cada paso. El transport de la lección veintidós expondría todo este flujo mediante JSON-RPC a un cliente de modelo.

## Cómo leer el código

`code/main.py` define `PlanExecuteAgent`, `Step`, `PlanDiff`, `SessionResult` y el planificador determinista. El ejecutor es un único método `run(goal)` que devuelve un `SessionResult`. El diff del plan se calcula comparando los ids de los pasos y las tuplas `(tool_name, args)`.

`code/tests/test_agent.py` cubre un éxito lineal, un fallo a mitad de plan que replanifica una vez, el agotamiento de las replanificaciones que devuelve `failed:replan_budget`, el agotamiento del presupuesto de pasos y el formato del evento de diff del plan.

## Para ir más allá

Dos extensiones que querrás en cuanto conectes esto a un modelo real. Primero, el almacenamiento en caché de planes parciales: cuando un plan tiene éxito en los tres primeros de seis pasos y luego falla, no querrás volver a ejecutar los tres primeros. El ejecutor ya conserva el historial; el planificador solo necesita leerlo. Segundo, las ramas paralelas: el ejecutor actual es estrictamente secuencial. Un planificador que emita una rama independiente (`gather_step` en lugar de `next_step`) puede ejecutar dos llamadas a herramientas de forma concurrente a través del dispatcher.

Ambas añaden una complejidad real. Ambas son más fáciles de añadir cuando el ejecutor lineal está consolidado. Eso es lo que hace esta lección.