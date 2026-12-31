# Planificador de iteraciones

> Un bucle de investigación sin planificador es una cola con delirios. El planificador es donde el bucle decide qué dejar de explorar, y esa decisión es todo el juego.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 50-53
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Modelar un flujo de trabajo de investigación como una cola de hipótesis que alimenta ranuras de experimento paralelas cuyos resultados confluyen de vuelta.
- Ejecutar varios experimentos de forma concurrente con asyncio para que el planificador pueda mantener todas las ranuras ocupadas.
- Puntuar cada rama de hipótesis con UCB para que el planificador pueda podar las ramas de bajo rendimiento sin abandonar la exploración.
- Repartir los resultados terminados hacia una etapa de escritura de artículos y una etapa de re-encolado, de modo que una rama de alto rendimiento genere hipótesis de seguimiento.
- Exponer una traza por iteración con las puntuaciones de las ramas, la ocupación de las ranuras y las decisiones de poda.

```figure
ch-ucb-scheduler
```

## Por qué un planificador y no una lista de trabajos

Una lista de trabajos plana ejecuta los trabajos en orden de envío. Eso es adecuado cuando cada trabajo es independiente. La investigación no es independiente: un hallazgo del experimento tres cambia la prioridad de los experimentos cuatro y cinco. Un planificador que lee el fan-in de resultados y reordena la cola realiza más trabajo útil por unidad de cómputo.

La decisión de diseño interesante es la regla de puntuación. Un puntuador codicioso siempre elige al líder actual y nunca explora. Un puntuador uniforme nunca explota. UCB (upper confidence bound) es el camino intermedio: explotar al líder mientras se reserva capacidad para las ramas que se han probado menos.

## La forma del sistema

```mermaid
flowchart LR
    Queue[Cola de hipótesis] --> Sched[Scheduler]
    Sched --> Slot1[Ranura 1]
    Sched --> Slot2[Ranura 2]
    Sched --> Slot3[Ranura 3]
    Slot1 --> Bus[Bus de resultados]
    Slot2 --> Bus
    Slot3 --> Bus
    Bus --> Score[Puntuador UCB]
    Score --> Queue
    Bus --> Paper[Abanico de escritura de papers]
```

La cola contiene hipótesis. El planificador elige la hipótesis con el UCB más alto cuando se libera una ranura. Cada ranura ejecuta un experimento de forma asíncrona. Los experimentos terminados depositan su resultado en el bus. El bus actualiza las estadísticas UCB de la rama de origen y reparte hacia la etapa de escritura de artículos cuando el rendimiento de una rama cruza un umbral.

## La forma de la hipótesis

```mermaid
flowchart TB
    Hyp[Hypothesis] --> Id[id]
    Hyp --> Branch[id de rama]
    Hyp --> Payload[dict de carga útil]
    Hyp --> Stats[runs y suma de recompensa]
    Stats --> Runs[runs int]
    Stats --> Sum[suma de recompensa float]
```

`branch` es la clave de las estadísticas UCB. Varias hipótesis pueden compartir una rama (la rama es la dirección de investigación; la hipótesis es una prueba dentro de ella). `runs` es el número de experimentos completados de esa rama y `reward_sum` es la recompensa acumulada. UCB lee ambos.

## Puntuación UCB

La fórmula UCB empleada en esta lección es la clásica UCB1.

```math
\text{ucb}(\text{rama}) = \text{recompensa media}(\text{rama}) + c \sqrt{ \frac{\ln(\text{ejecuciones totales})}{\text{ejecuciones}(\text{rama})} }
```

`total_runs` es el número total de experimentos completados en todas las ramas. `c` es el peso de exploración; la lección usa por defecto `sqrt(2)`. Una rama sin ninguna ejecución recibe `+inf`, de modo que las ramas todavía sin probar se planifican siempre primero. Una rama con una recompensa media alta mantiene una puntuación alta hasta que otras ramas la alcanzan; una rama que se ejecuta muchas veces sin obtener mucha recompensa queda eclipsada por alternativas ejecutadas menos veces.

La compuerta de poda está separada del selector. La poda elimina una rama de la planificación futura cuando su recompensa media cae por debajo de un suelo absoluto (por defecto `0.2`) tras al menos `prune_after_runs` pruebas (por defecto `3`). Esto mantiene la cola acotada.

## Ranuras paralelas con asyncio

El planificador dirige los experimentos con `asyncio.create_task`. Cada tarea ejecuta el runner de experimentos (un invocable `async def`) que devuelve un `Result`. El bucle principal espera el conjunto de tareas en curso con `asyncio.wait(..., return_when=asyncio.FIRST_COMPLETED)` y dispara la actualización de puntuación en cada finalización.

```mermaid
sequenceDiagram
    autonumber
    participant S as Scheduler
    participant Q as Hypothesis queue
    participant R as Experiment runner
    participant T as In-flight tasks
    S->>Q: sacar el UCB más alto
    S->>R: create_task(run(hypothesis))
    R-->>T: Resultado (la tarea termina)
    S->>T: await wait(FIRST_COMPLETED)
    S->>S: actualizar estadísticas UCB
    S->>Q: reenviar seguimientos a la cola
```

Tres ranuras se ejecutan de forma concurrente. El bucle principal nunca se bloquea en un solo experimento. El planificador sigue lanzando tareas nuevas en cuanto se libera una ranura, hasta que la cola esté vacía y no queden tareas en curso.

## Fan-out: disparadores de artículos

Cuando la recompensa media de una rama cruza `paper_threshold` (por defecto `0.7`) y esa rama aún no ha producido un artículo, el planificador emite un evento `paper.trigger` hacia una lista de salida. Aguas abajo, el escritor de artículos de la lección cincuenta y cuatro lo recogería. En esta lección el disparador se captura como una lista para que las pruebas puedan verificarlo.

## Fan-out: hipótesis de seguimiento

Cuando llega un resultado de alto rendimiento, el planificador puede invocar el `expander` suministrado por el usuario para producir una o más hipótesis de seguimiento en la misma rama. El expansor es una función pura de `Result` a `list[Hypothesis]`. La lección incluye un expansor determinista que produce dos hipótesis de seguimiento para cualquier resultado cuya recompensa supere el umbral de artículo.

## Presupuestos

Dos presupuestos protegen al planificador de los bucles descontrolados.

```text
max_experiments    : conteo total de experimentos ejecutados en todas las ramas
max_seconds        : límite de reloj real (tiempo de asyncio)
```

Cuando uno de ellos se activa, el planificador deja de planificar tareas nuevas, espera a las que están en curso y devuelve la traza final. La traza incluye un `stop_reason`.

## La traza y el informe final

Cada decisión de planificación (elección, despacho, resultado, poda, fan-out) emite un evento. El informe final resume las estadísticas por rama, las ejecuciones totales, el tiempo total de reloj y los disparadores de artículos activados. La siguiente lección, la demo de extremo a extremo, lee este informe para dirigir al escritor de artículos.

## Cómo leer el código

`code/main.py` define `Hypothesis`, `Result`, `BranchStats`, `IterationScheduler` y una fábrica `make_deterministic_runner` que devuelve un runner de experimentos asyncio con recompensas predecibles. El runner duerme durante un `delay_ms` fijo (por defecto `5ms`) para que la concurrencia sea observable.

`code/tests/test_scheduler.py` cubre: que UCB elija primero las ramas sin probar, la ocupación de las ranuras en paralelo, los disparadores de artículos cuando se cruza el umbral, la poda de ramas tras pruebas de bajo rendimiento, el fan-out de hipótesis de seguimiento y la salida por presupuesto (tanto por número de experimentos como por tiempo de reloj).

## Ir más allá

Tres extensiones que una implementación real querrá tener. Primero, estadísticas UCB persistentes entre sesiones: las estadísticas actuales residen en memoria; un planificador real las guardaría en checkpoints de modo que un reinicio preserve el presupuesto de exploración ya gastado. Segundo, puntuación multiobjetivo: en lugar de una recompensa escalar, cada resultado emite un vector y UCB se convierte en un selector al estilo Pareto. Tercero, bandidos contextuales: el selector se condiciona a las características de la hipótesis (longitud, complejidad), de modo que las hipótesis similares comparten la exploración.

El planificador es el lugar donde la investigación se convierte en algo más que una lista de trabajos. Una vez que UCB está conectado y las ranuras se ejecutan en paralelo, cualquier otra mejora se compone sobre esa base.