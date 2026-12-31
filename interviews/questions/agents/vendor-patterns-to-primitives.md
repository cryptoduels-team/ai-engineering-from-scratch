---
id: vendor-patterns-to-primitives
title: Translate eight harness patterns into primitives
card: agents
kind: concept
level: 4
roles: [agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [ml-depth, system-design]
tags: [primitives, harness, queues, authorization, session-persistence]
minutes: 15
lessons: [phases/14-agent-engineering/31-agent-workbench-why-models-fail]
manuals: []
practice: []
cheatsheet: [agent-harness, production-agent-runtimes]
related: [agents/harness-or-a-smarter-model]
updated: 2026-11-03
---

Un deck de vendor lista sus características de harness: un bucle que re-inyecta la intención original cuando el agent intenta parar temprano, un split plan-ejecutar-verificar, separación de control plane, pasaportes firmados por llamada a herramienta, compaction progresiva, hooks, skills con progressive disclosure, y agents en sandbox. Traduce cada una a la primitiva que es, y di qué deja fuera el deck.

## Respuesta corta

Cada entrada es una primitiva de sistemas distribuidos con un nombre nuevo. El bucle de re-inyección es un trigger que re-enfila la tarea con contexto fresco, plan-ejecutar-verificar son tres workers con una cola entre ellos, el pasaporte es una política de autorización enforcement por un worker pre-acción, y la compaction es un worker de state-management sobre la persistencia de sesión. Los hooks son triggers alrededor del camino de invocación, las habilidades son un function registry cuya metadata carga just in time, los sandboxes son el compute plane, y el ítem de control plane es el split de control plane y data plane que antecede a los agents. Los decks suelen dejar fuera las colas, los workers como unidad de despliegue, la semántica de triggers, la persistencia como preocupación propia y la autorización como plano separado.

## Respuesta completa

### Las ocho primitivas

| Primitiva | Qué lleva para un agent |
|---|---|
| Function | Una llamada a herramienta, una comprobación de regla, un paso de verificación, una invocación de modelo |
| Worker | El constructor, el revisor, el verificador, un servidor de protocolo |
| Trigger | Un tick del bucle, una solicitud HTTP, un mensaje de cola, un cron, un cambio de archivo, un hook |
| Runtime | La frontera que decide qué corre dónde, con qué timeouts y recursos |
| HTTP o RPC | El wire entre caller y worker, incluido el protocolo de llamadas a herramienta y la API del modelo |
| Queue | El buffer durable con back-pressure, retry e idempotencia: el tablero de tareas, el log de feedback, el inbox de revisión |
| Session persistence | El state file, checkpoints, key-value stores, el repositorio mismo |
| Authorization policy | Archivos permitidos y prohibidos, fronteras de aprobación, listas de capacidades |

### La traducción

| Entrada del deck | Qué es |
|---|---|
| Re-inject intent when the agent stops early | Un trigger que re-enfila la tarea con un contexto limpio; la persistencia lleva el objetivo adelante |
| Plan, execute, verify | Tres workers, uno por rol, comunicándose a través del estado y una cola entre fases |
| A control plane apart from the execution plane | El split de control plane y data plane, de décadas de antigüedad |
| A passport that signs each tool call | Una política de autorización enforcement por un worker pre-acción, con una cola de auditoría firmada |
| Progressive compaction | Un worker de state-management que corre en un schedule sobre la persistencia de sesión para mantenerla dentro de un presupuesto |
| Hooks and middleware | Triggers más funciones envueltas alrededor del camino de invocación del runtime |
| Skills that disclose themselves step by step | Un function registry cuya metadata se carga al contexto solo cuando se necesita |
| Sandboxed agents | El compute plane: un runtime con filesystem, red y ciclo de vida aislados |

### Cómo mapean las superficies

Las instrucciones son policy más function metadata. El state es session persistence. El scope es una política de autorización por tarea. El feedback es un registro de invocaciones escrito en una cola. La verificación es una función determinista disparada al cierre de la tarea que falla cerrada. La revisión es un worker separado con acceso de solo lectura a los artefactos del constructor y acceso de solo escritura a los reportes de revisión. El handoff es un registro durable emitido por un trigger de fin de sesión y leído por el trigger de arranque de la sesión siguiente.

### Lo que los decks dejan fuera

La lección lee los writeups que circulan y encuentra el mismo hueco: describen el harness como un objeto que configuras, no como un sistema que despliegas. Rara vez nombran colas, workers como unidad de despliegue, semántica de triggers, session persistence como preocupación separada, o una política de autorización como plano propio. La línea más fuerte de esa literatura, que el harness es la frontera de seguridad primaria, es política de autorización restated. Cuando el sistema se construye desde las primitivas, las superficies salen de él. Cuando se construye sin ellas, ninguna cantidad de pulido del archivo de instrucciones reemplaza la cola faltante.

### Por qué importa la traducción

El vocabulario cambia en cada ciclo de release. Las primitivas no. Un equipo que traduce cada patrón nuevo antes de adoptarlo puede comparar vendors en una sola tabla, detectar un patrón que son dos primitivas con un nombre, y notar cuando un deck no tiene respuesta para persistencia o autorización.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué primitiva falta con más frecuencia en un producto de agent que de otra manera se ve completo? Esperado: la cola, porque sin un buffer durable el tablero, el log de feedback y el inbox de revisión son mensajes de chat que se desvanecen.
- **Nivel 3:** El deck dice que sus hooks son una frontera de seguridad. Pon a prueba la afirmación. Esperado: un hook es un trigger más una función dentro del runtime, y una frontera de seguridad es una política de autorización enforcement fuera del alcance del agent, así que pregunta dónde vive la política y quién puede cambiarla.
- **Nivel 4:** Dos vendors describen lo mismo como un handoff y como un checkpoint. ¿Cómo lo distingues? Esperado: mapea ambos a persistencia y triggers, y mira si el registro lo lee el trigger de arranque de la sesión siguiente, lo que lo hace un handoff, o la misma sesión al reanudar, lo que lo hace un checkpoint.
- **Nivel 4:** ¿Qué haría legítima una novena primitiva? Esperado: una capacidad que no se pueda construir con las ocho, lo cual es raro, así que la primera comprobación es si es una variante de estado compartido o una variante de policy que no has visto.

## Respuestas equivocadas

- "Estos patrones son nuevos porque los agents son nuevos." Cada uno tiene un nombre en sistemas distribuidos, y la etiqueta de agent cambia el vocabulario y no la ingeniería.
- "Elige el vendor con más patrones." Más nombres en un deck no son más primitivas cubiertas, y la pregunta es cuáles de las ocho faltan.
- "Un buen archivo de instrucciones es el harness." Las instrucciones son policy y function metadata, una de ocho, y un archivo no puede reemplazar una cola ni una capa de persistencia.

## Enseñado en

La [lección de por qué los modelos capaces aún fallan](../../../phases/14-agent-engineering/31-agent-workbench-why-models-fail/) da la tabla de primitivas, la traducción de los patrones que circulan y los huecos en los writeups de vendors.