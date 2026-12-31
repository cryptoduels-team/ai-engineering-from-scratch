# Arquitecturas paralelas / de enjambre / en red

> Contraste con el supervisor: no hay un decisor central. Los agentes leen un bus de eventos compartido, toman trabajo de forma asíncrona y escriben los resultados de vuelta. LangGraph admite explícitamente la "Swarm Architecture" para entornos descentralizados y dinámicos. Matrix (arXiv:2511.21686) representa tanto el flujo de control como el de datos como mensajes serializados que pasan por colas distribuidas para eliminar el cuello de botella del orquestador. La contrapartida es explícita: determinismo y trazabilidad a cambio de escalabilidad. El enjambre encaja en tareas con muchos subproblemas independientes; no encaja en tareas que necesitan un único plan coherente.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib, `threading`, `queue`), TypeScript
**Prerrequisitos:** Fase 16 · 05 (Patrón Supervisor), Fase 16 · 04 (Modelo Primitivo)
**Tiempo:** ~75 minutos

## Problema

El supervisor escala hasta unos pocos trabajadores. ¿Y cientos? El propio supervisor se convierte en el cuello de botella: cada decisión sobre quién hace qué se canaliza a través de un solo agente. Un solo paso lento del plan bloquea todo el sistema.

Las arquitecturas de enjambre invierten el diseño. En lugar de un planificador central que despacha el trabajo, los trabajadores toman el trabajo de una cola compartida. La "coordinación" está integrada en la semántica del bus de eventos. Sin orquestador: el sistema escala hasta donde lo hace la cola.

## Concepto

### La forma

```
                ┌──── shared queue ────┐
                │                      │
       ┌────────┼────────┐  ◄──────┬───┘
       ▼        ▼        ▼         │
     Worker  Worker  Worker   Worker
      A       B       C        D
       │        │        │         │
       └────────┴────────┴─────────┘
                 │
                 ▼
            results pool
```

Sin orquestador. Cada trabajador repite el ciclo: tomar una tarea, procesarla, escribir el resultado (y opcionalmente encolar tareas derivadas).

### Cuándo encaja el enjambre

- **Muchas tareas independientes.** Scraping, transformación, clasificación. Las tareas no dependen entre sí.
- **Trabajo de duración variable.** Si algunas tareas toman 100 ms y otras 10 s, el enjambre equilibra la carga automáticamente: los trabajadores rápidos toman los siguientes trabajos. Un supervisor tiene que anticipar la duración.
- **Rendimiento por encima del determinismo.** Te importa el tiempo total de finalización, no el orden estricto.

### Cuándo falla el enjambre

- **Flujos de trabajo ordenados.** Si el paso 3 necesita la salida del paso 2, el enjambre corre el riesgo de que el paso 3 se ejecute antes de que el paso 2 haya terminado.
- **Tareas con plan global.** Las preguntas de investigación complejas se benefician de un planificador. Un enjambre de investigadores produce hechos independientes, no un informe coherente.
- **Depuración.** Sin un registro central y con trabajo asíncrono, reproducir un bug es costoso.

### Matrix (arXiv:2511.21686)

Matrix es el artículo de 2025 que lleva el enjambre a su conclusión natural: tanto el flujo de control como el de datos son mensajes serializados en colas distribuidas. Sin coordinador central. La tolerancia a fallos proviene de la durabilidad de los mensajes. La escalabilidad es problema del message broker, no del sistema.

Contribución: un modelo de programación en el que la coordinación multiagente es "¿a qué tópico de mensajes se suscribe este agente?" en lugar de "¿qué agente elige el supervisor a continuación?". Esto hace que el sistema parezca una malla de eventos pub/sub.

### El enjambre en los frameworks de grafos

La documentación de LangGraph de 2025 describe explícitamente la "Swarm Architecture" como uno de los patrones multiagente: los agentes son nodos, pero las aristas forman un grafo dirigido con ciclos y cualquier nodo puede activarse desde el pool. Un trabajador elige entre el trabajo disponible según una condición, no por asignación de un supervisor.

### Modo de fallo: inanición y puntos calientes

Si todos los trabajadores toman la tarea más rápida disponible, las tareas de larga ejecución nunca se eligen hasta que son las únicas que quedan. Inanición clásica de cola.

Mitigaciones:
- Colas de prioridad con envejecimiento explícito (aumentar la prioridad con el tiempo de espera).
- Especialización de trabajadores: algunos trabajadores solo toman tareas "largas".
- Contrapresión: limitar cuántas tareas rápidas entran en la cola.

### El vínculo con el enrutamiento basado en contenido

El enjambre se combina de forma natural con el enrutamiento basado en contenido (Lección 22). En lugar de una cola genérica, tener una cola por tipo de mensaje. Los trabajadores especializados se suscriben solo a su tipo. Esta es la base de las arquitecturas de bus de mensajes que escalan a miles de agentes.

```figure
sw-work-stealing
```

## Constrúyelo

`code/main.py` implementa un enjambre de 4 hilos trabajadores que toman tareas de una `queue.Queue` compartida. Las tareas tienen duraciones variables (algunas rápidas, otras lentas). La demo contrasta:

- **Línea base secuencial:** un trabajador procesa todas las tareas en serie.
- **Asignación fija:** cada tarea preasignada a un trabajador específico (estilo supervisor).
- **Enjambre:** los trabajadores toman de una cola compartida.

El enjambre equilibra la carga automáticamente; la asignación fija deja inactivos a los trabajadores rápidos cuando su tarea asignada es lenta.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

La salida muestra el conteo de tareas por trabajador (el enjambre distribuye de forma desigual pero óptima) y los tiempos de reloj real (wall-clock).

## Úsalo

`outputs/skill-swarm-fit.md` evalúa si una tarea debe usar enjambre frente a supervisor. Entradas: independencia de las tareas, varianza de duración, requisitos de orden, necesidades de depurabilidad.

## Lánzalo

Lista de verificación:

- **Cola de prioridad con envejecimiento.** Previene la inanición de las tareas largas.
- **Idempotencia del trabajador.** Una tarea puede tomarse más de una vez si un trabajador falla a mitad de ejecución. Los trabajadores deben ser idempotentes.
- **Cola duradera.** Usa Kafka, Redis Streams o una cola respaldada por una base de datos para producción. `queue.Queue` es solo en memoria.
- **Observabilidad por tarea.** Cada tarea tiene un ID de traza; cada trabajador registra el inicio/fin con él.
- **Contrapresión.** Si la cola crece más rápido de lo que los trabajadores la drenan, frena al productor.

## Ejercicios

1. Ejecuta `code/main.py`. ¿Cuánto más rápido es el enjambre que el secuencial en la carga de trabajo de duración variable? ¿Cuánto más rápido que la asignación fija?
2. Añade una variante con cola de prioridad (usa `queue.PriorityQueue`). Asigna la prioridad según el campo "importance" de la tarea. Observa si las tareas de baja prioridad llegan a sufrir inanición bajo carga continua.
3. Implementa un detector de puntos calientes: registra en el log cuando algún trabajador procesa 3× más tareas que el trabajador más lento. ¿Qué indica esto sobre la distribución de las duraciones de las tareas?
4. Lee el resumen del artículo de Matrix (arXiv:2511.21686) y la Sección 3. Identifica una contrapartida específica que Matrix acepta (ganancia en escalabilidad) y una que sacrifica (trazabilidad, determinismo).
5. Convierte la demo del enjambre para usar una `queue.Queue` de tuplas (task_type, payload), con trabajadores suscritos únicamente a tipos específicos. ¿Qué reglas de enrutamiento tienen sentido cuando las tareas son heterogéneas?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Arquitectura de enjambre | "Agentes descentralizados" | Los trabajadores toman de una cola compartida; sin orquestador central. |
| Bus de eventos | "Los agentes se suscriben a tópicos" | Broker de mensajes que enruta tareas a los trabajadores por tipo o contenido. |
| Inanición | "La tarea nunca se ejecuta" | Una tarea de baja prioridad nunca se elige porque llega continuamente trabajo de mayor prioridad. |
| Punto caliente | "Un trabajador se ahoga" | Desequilibrio de carga en el que un trabajador recibe la mayoría de las tareas. |
| Contrapresión | "Frena al productor" | Mecanismo que indica aguas arriba que deje de producir cuando la cola se llena. |
| Trabajador idempotente | "Seguro de reejecutar" | Una tarea procesada dos veces produce el mismo resultado. Necesario porque los trabajadores pueden fallar a mitad de ejecución. |
| Cola duradera | "Sobrevive a los fallos" | Cola respaldada por disco o almacenamiento replicado; las tareas no se pierden cuando un trabajador falla. |
| Framework Matrix | "Enjambre de paso de mensajes completo" | Tanto el flujo de datos como el de control son mensajes serializados en colas distribuidas. |

## Lecturas adicionales

- [LangGraph workflows and agents — Swarm Architecture](https://docs.langchain.com/oss/python/langgraph/workflows-agents) — soporte explícito de enjambre
- [Matrix — A Decentralized Framework for Multi-Agent Systems](https://arxiv.org/abs/2511.21686) — enjambre completo basado en paso de mensajes
- [Anthropic engineering — why supervisor not swarm in Research](https://www.anthropic.com/engineering/multi-agent-research-system) — por qué un sistema de producción concreto eligió explícitamente supervisor en lugar de enjambre
- [AutoGen v0.4 actor-model docs](https://microsoft.github.io/autogen/stable/) — la reescritura basada en actores dirigida por eventos, más cercana al enjambre que el GroupChat de v0.2