# Escalado a producción — Colas, Checkpoints, Durabilidad

> Escalar sistemas multiagente a miles de ejecuciones concurrentes requiere **ejecución duradera** — colas de trabajo más checkpoints, de modo que cualquier worker pueda reanudar cualquier ejecución tras cualquier fallo, siempre que la gestión de leases, los efectos secundarios idempotentes y el replay determinista estén en su lugar. El runtime de LangGraph es el ejemplo de referencia: escribe un checkpoint tras cada super-step, indexado por `thread_id` (Postgres por defecto); los fallos de un worker liberan el lease y otro worker reanuda. Los agentes pueden dormir indefinidamente esperando la entrada humana. **MegaAgent** (arXiv:2408.09955) ejecutó una cola productor-consumidor por agente con tres estados (Idle / Processing / Response) y una coordinación en dos capas (chat intragrupo + chat de administración intergrupo). **Fiber/async** supera al hilo por trabajo en el streaming de LLM: los hilos permanecen ociosos el 99% del tiempo esperando tokens, las fibras ceden de forma cooperativa en I/O. Contrapunto: "Scaling Agentic Software", de Ashpreet Bedi, defiende **FastAPI + Postgres y nada más** hasta que la carga demuestre lo contrario — las arquitecturas simples llegan más lejos de lo esperado. Esta lección construye un log de checkpoints duradero, una cola de trabajo por agente con transiciones de estado, una demo de async frente a hilos, y deja asentada la regla pragmática de "empezar simple".

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib, `asyncio`, `sqlite3`), TypeScript
**Prerrequisitos:** Fase 16 · 09 (Redes de enjambres en paralelo), Fase 16 · 13 (Memoria compartida)
**Tiempo:** ~75 minutos

## Problema

Un sistema multiagente prototipo funciona en un solo portátil con tres agentes en un bucle de eventos en memoria. Pasas a producción:

- Los agentes a veces se ejecutan durante horas (investigación prolongada, esperas con humano en el bucle).
- Los procesos worker se caen. Al reiniciar se pierde el estado.
- La carga pico es 10 veces la media; necesitas escalado horizontal.
- Los usuarios pagan por cada ejecución de agente; necesitas semántica exactly-once para la facturación.

El bucle de eventos en memoria no hace nada de esto. Necesitas una capa de ejecución duradera por debajo. Las opciones canónicas de 2026 son:

1. Un motor de workflows con checkpoints (Temporal, el runtime de LangGraph).
2. Una cola de mensajes con un almacén de estado (Postgres + SQS/RabbitMQ).
3. Frameworks del modelo de actores (el productor-consumidor por agente de MegaAgent).
4. FastAPI + Postgres hechos a mano (el argumento de Bedi).

Esta lección construye una miniatura de cada una.

## Concepto

### Ejecución duradera, el patrón

Un motor de ejecución duradera persiste el estado completo del programa tras cada "paso" (super-step, en el lenguaje de LangGraph). En caso de fallo:

```
el worker falla a mitad del paso
  -> se agota el tiempo de arrendamiento
  -> otro worker retoma el thread_id
  -> reanuda desde el último checkpoint
  -> sin efectos secundarios duplicados
```

Requisitos para que esto funcione:

- **Estado serializable.** Todo el estado del agente debe poder persistirse. Las clausuras de funciones con conexiones activas a bases de datos no sobreviven.
- **Reanudación determinista.** Con el mismo estado y las mismas entradas, el agente produce las mismas acciones (o delega en un oráculo determinista externo para las llamadas al LLM).
- **Efectos secundarios idempotentes.** Las llamadas externas (llamadas a herramientas, pagos) deben ser idempotentes o usar una clave de deduplicación.

LangGraph escribe un checkpoint tras cada super-step; Temporal escribe tras cada actividad; Restate usa journals basados en eventos. Los tres implementan el mismo patrón.

### Un runtime con checkpoint por paso

El runtime de LangGraph es el ejemplo resuelto: cada agente tiene un `thread_id`; el estado es un dict tipado; cada super-step escribe una fila en la tabla de checkpoints. Al reanudar, el runtime reproduce desde el último checkpoint, no desde cero. Los agentes pueden `interrupt()` esperando la entrada humana; el runtime persiste y libera el worker. Cuando llega la entrada, cualquier worker puede reanudar.

Este es el diseño de referencia para producción en abril de 2026.

### La cola por agente de MegaAgent

arXiv:2408.09955 describe un experimento de escalado: miles de agentes concurrentes en un mismo clúster. Arquitectura:

```
agente i:
  state ∈ {Idle, Processing, Response}
  in_queue   <- mensajes dirigidos al agente i
  out_queue  -> respuestas + efectos secundarios

coordinadores:
  chat intra-grupo  (agentes del mismo grupo)
  chat inter-grupo  (enrutamiento de alto nivel)
```

La coordinación en dos capas permite que la conversación intragrupo sea densa mientras la conversación intergrupo permanece dispersa — el patrón usado para mantener el coste lineal con miles de agentes.

### Async frente a hilo por trabajo

Las llamadas al LLM están limitadas por I/O. Un hilo que espera el siguiente token está ocioso el 99% del tiempo. Cada hilo cuesta ~1 MB de RAM; con 10.000 llamadas concurrentes, son 10 GB solo en pilas.

Las fibras (Python `asyncio`, goroutines de Go, Rust `tokio`) ceden de forma cooperativa en I/O. Las mismas 10.000 llamadas caben holgadamente en un proceso. A escala de agentes LLM, async no es una optimización — es la arquitectura.

Excepción: el posprocesamiento limitado por CPU (embeddings, trucos de tokenizador) todavía requiere hilos o procesos. Separa tu capa de I/O de tu capa de CPU.

### El contrapunto de Bedi

"Scaling Agentic Software" (Ashpreet Bedi, 2026) sostiene que la mayoría de los equipos cae en la sobreingeniería antes de haber medido la carga. La opción pragmática por defecto:

- FastAPI + Postgres.
- Cada ejecución de agente es una fila; el estado se actualiza in situ, con concurrencia optimista.
- Trabajos en segundo plano vía `pg_notify` o un worker de Celery sencillo.
- Política de reintentos en el código de la aplicación.

Para cargas de menos de ~100 ejecuciones de agente concurrentes en tareas manejables, esto suele ser todo lo que necesitas. Actualiza cuando midas que falla.

La regla: adopta frameworks de ejecución duradera cuando te topes con un problema concreto que las arquitecturas simples no pueden resolver. La adopción prematura quema tiempo en ceremonias que no rinden.

### Semántica exactly-once

Para las ejecuciones de agente de pago, necesitas "exactly-once efectivo" (entrega at-least-once + consumidor idempotente). Las medidas de ingeniería:

- **Clave de dedup por ejecución.** Inclúyela en cada llamada de efecto secundario.
- **Patrón outbox.** Los efectos secundarios se escriben primero en una tabla y luego un proceso aparte los ejecuta. Ambos pasos son idempotentes.
- **Transacciones de compensación.** Cuando un efecto secundario tiene éxito pero su escritura de seguimiento falla, programa una compensación.

Estos son patrones de ingeniería de bases de datos, no algo específico de LLM. El impuesto del LLM es solo que sus llamadas son lentas; todo lo demás son sistemas distribuidos estándar.

### Despliegue rainbow

El sistema de investigación multiagente de Anthropic usa "rainbow deployments": varias versiones del runtime del agente se ejecutan a la vez, de modo que no haya que matar los agentes de larga duración en cada despliegue de código. Lanza las versiones nuevas como canary sobre una porción del tráfico; retira las versiones antiguas cuando sus agentes terminen.

Esto es práctica estándar en sistemas con estado de larga duración; la adaptación de 2026 es que los agentes pueden vivir horas, así que los ciclos de despliegue deben contemplarlo.

### La lista de comprobación canónica de producción

- Estado duradero (checkpoints, snapshots, o outbox + log reproducible).
- Efectos secundarios idempotentes.
- Capa de I/O async para las llamadas al LLM.
- Entrega at-least-once con dedup.
- Despliegue rainbow/canary para cargas de trabajo con estado.
- Observabilidad: trazas por agente, auditoría por super-step, contador de reintentos.

```figure
sw-checkpoint-replay
```

## Constrúyelo

`code/main.py` implementa:

- `CheckpointStore` — log de checkpoints respaldado por SQLite, con claves de thread-id. Cada super-step añade una fila.
- `run_with_checkpoint(agent, thread_id)` — simula un fallo a mitad de ejecución; un segundo worker reanuda desde el último checkpoint.
- `AgentQueue` — máquina de estados Idle / Processing / Response por agente, con una pequeña cola de trabajo.
- `demo_async_vs_threads()` — ejecuta 500 "llamadas a LLM" simuladas y concurrentes vía asyncio y vía hilos; reporta tiempo de reloj y memoria pico (aproximada).

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: la reanudación desde el checkpoint tiene éxito tras el fallo simulado; la versión async gestiona 500 llamadas concurrentes en < 1s; la versión con hilos tarda varios segundos y usa órdenes de magnitud más memoria por unidad concurrente.

## Úsalo

`outputs/skill-scaling-advisor.md` aconseja sobre la elección de ejecución duradera: FastAPI + Postgres, el runtime de LangGraph, Temporal o algo a medida. Calibrado según la carga, las necesidades de retención de estado y la frecuencia de despliegue.

## Envíalo a producción

Endurecimiento canónico para producción:

- **Empieza simple (regla de Bedi).** FastAPI + Postgres hasta que midas que falla.
- **Instrumenta todo antes de optimizar.** Histograma de latencia por ejecución, tiempo por paso, recuento de reintentos, categorización de fallos.
- **Patrón outbox para efectos secundarios.** Especialmente pagos y llamadas a APIs externas.
- **Despliegues rainbow.** Nunca mates las ejecuciones de agente en curso durante los despliegues.
- **Adopta motores de ejecución duradera (Temporal / LangGraph / Restate) cuando** te topes con problemas concretos: esperas de una hora con humano en el bucle, coordinación entre regiones, políticas complejas de reintento/compensación.
- **Async para la capa de I/O.** Hilos solo para el posprocesamiento limitado por CPU.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que la reanudación desde checkpoint funciona; mide la diferencia de concurrencia entre async y hilos.
2. Implementa una tabla de **outbox**: cada llamada a herramienta escribe primero en el outbox y luego una goroutine/tarea aparte las ejecuta. Verifica la idempotencia ejecutando la llamada a herramienta dos veces.
3. Simula un **despliegue rainbow**: dos versiones del runtime concurrentes; enruta la mitad de los thread_ids nuevos a cada una; confirma que los hilos en curso en la versión antigua no se interrumpen.
4. Lee la documentación del runtime de LangGraph (enlazada más abajo). Identifica qué características del runtime tardarían más en replicarse en una versión FastAPI + Postgres hecha a mano. ¿Es motivo para adoptarlo, o puedes aplazarlo?
5. Lee la sección 3 de MegaAgent (arXiv:2408.09955). La coordinación en dos capas (chat intragrupo + chat de administración intergrupo) es explícita. Esboza cómo lo mapearías a una cola de mensajes con dos familias de colas.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Ejecución duradera | "Persistir el estado del programa" | El motor escribe el estado tras cada super-step; la recuperación tras fallos es determinista. |
| Super-step | "Frontera transaccional" | Unidad de trabajo entre checkpoints. Término de LangGraph. |
| thread_id | "Identificador de la ejecución del agente" | Clave que vincula los checkpoints con la lógica de reanudación. |
| Idempotencia | "Seguro de reintentar" | Repetir un efecto secundario produce el mismo resultado que un solo intento. |
| Patrón outbox | "Desacoplar los efectos secundarios" | Se escribe la intención en una tabla; un ejecutor aparte la lleva a cabo y la marca como hecha. |
| Entrega at-least-once | "Posibles duplicados" | Semántica de la cola de mensajes; la clave de dedup hace que el consumidor sea efectivamente exactly-once. |
| Despliegue rainbow | "Versiones superpuestas" | Varias versiones del runtime concurrentes durante cargas de larga duración. |
| Fibra async | "Cesión cooperativa" | Concurrencia en modo usuario; barata en comparación con los hilos para cargas limitadas por I/O. |
| Checkpoint | "Instantánea de estado" | Estado serializado en una frontera de super-step; clave para la reanudación. |

## Lecturas adicionales

- [LangChain — The runtime behind production deep agents](https://www.langchain.com/conceptual-guides/runtime-behind-production-deep-agents) — diseño del runtime de LangGraph
- [MegaAgent](https://arxiv.org/abs/2408.09955) — cola productor-consumidor por agente; coordinación en dos capas a escala de miles de agentes concurrentes
- [Matrix](https://arxiv.org/abs/2511.21686) — framework descentralizado con colas de mensajes como sustrato de coordinación
- [Documentación de Temporal](https://docs.temporal.io/) — el motor de workflows de referencia para la ejecución duradera
- [Anthropic — Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) — lecciones de producción, incluido el despliegue rainbow