---
id: a-worker-died-mid-run
title: A worker died mid-run, and the user paid for the run
card: multi-agent
kind: design
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [durable-execution, checkpoint, idempotency, outbox, rainbow-deploy]
minutes: 15
lessons: [phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints]
manuals: []
practice: []
cheatsheet: [production-agent-runtimes, multi-agent]
related: []
updated: 2026-11-03
---

Tu prototipo multi-agent corre en un proceso con un event loop en memoria. En producción, las ejecuciones duran horas mientras esperan input humano, los procesos worker crashean y pierden todo, la carga pico es diez veces el promedio, y a los usuarios se les cobra por corrida de modo que un side effect reintentado es un cobro doble. Diseña la capa que va debajo de los agents, y di qué construirías primero.

## Respuesta corta

Pon una capa de ejecución durable debajo de los agents: persiste el estado completo de la ejecución tras cada paso bajo un run id, de modo que cuando un worker crashea su lease expira y cualquier otro worker reanuda desde el último checkpoint. Eso necesita estado serializable, un resume determinista, y side effects idempotentes. Para el cobro, usa una llave de deduplicación por corrida y un outbox de modo que los side effects se escriban primero como intención y se ejecuten una sola vez, usa I/O asíncrono para las llamadas al modelo, y despliega las versiones nuevas junto a las viejas de modo que las ejecuciones en vuelo nunca se maten. Construye primero la versión más simple, un web service con una base de datos relacional, y adopta un workflow engine cuando un problema medido lo exija.

## Respuesta completa

### El camino del resume

```text
worker crashes mid-step
  -> lease times out
  -> another worker picks up the run id
  -> resumes from the last checkpoint
  -> no duplicate side effect
```

Tres requisitos hacen esto funcionar:

1. **Estado serializable.** Todo lo que sostiene el agent debe ser persistible. Un closure con una conexión de base de datos viva no sobrevive a un crash.
2. **Resume determinista.** Dado el mismo estado y los mismos inputs, el agent toma las mismas acciones, o recurre a un resultado grabado para las llamadas al modelo.
3. **Side effects idempotentes.** Cada llamada externa lleva una llave, o escribe primero a una tabla y es ejecutada por un proceso separado.

Los runtimes de grafo escriben un checkpoint tras cada paso bajo un thread id. Los workflow engines escriben tras cada actividad. Los runtimes con event sourcing llevan un journal. El patrón es el mismo.

### La ejecución que espera

Una ejecución que espera horas a un humano no debe sostener a un worker. El runtime persiste la ejecución, libera al worker, y cualquier worker reanuda cuando llega la entrada. Eso es lo que hace del checkpoint la unidad del sistema en vez del proceso.

### Exactly once, en efecto

La entrega at-least-once más un consumidor idempotente es el único tipo de exactly-once que obtienes.

| Movimiento | Qué hace |
|---|---|
| Llave de deduplicación por corrida | Incluida en cada llamada de side effect para que un reintento sea reconocido |
| Outbox | La intención se escribe a una tabla, y un ejecutor separado la ejecuta y la marca como hecha |
| Transacción compensatoria | Cuando el efecto tuvo éxito y la escritura de rastreo falló, agenda la inversa |

Estos son patrones de base de datos. El único impuesto específico de agents es que las llamadas al modelo son lentas.

### Concurrencia

Las llamadas al modelo están limitadas por I/O, y un thread esperando el siguiente token está ocioso el 99 por ciento del tiempo. Con 10,000 llamadas concurrentes, threads de unos 1 MB cada uno necesitan unos 10 GB solo para stacks, mientras que las fibers cooperativas caben en un proceso. Usa I/O asíncrono para la capa de modelo y threads o procesos solo para trabajo ligado a CPU como el embedding.

### Deploys

Los agents de vida larga con estado no se pueden intercambiar en caliente. Corre varias versiones del runtime a la vez, manda una porción de corridas nuevas a la versión nueva, y retira la versión vieja cuando terminen sus corridas.

### Qué construir primero

El contrapunto de la lección es que la mayoría de los equipos se sobreingenieran antes de medir. Un web service y una base de datos relacional, con cada ejecución como una fila, concurrencia optimista sobre el estado, un simple worker en background y retries a nivel de aplicación, sostienen cargas de hasta unas 100 corridas concurrentes en tareas manejables. Adopta un motor de ejecución durable cuando toques un problema concreto que el diseño simple no puede resolver: esperas de una hora a escala, coordinación cross-region, o políticas de compensación complejas.

## Seguimientos

- **Nivel 3:** ¿Por qué la llamada al modelo es la parte difícil del resume determinista? Esperado: no es determinista, así que el resume debe reenviar el resultado grabado de la llamada en vez de hacerla de nuevo.
- **Nivel 3:** ¿Qué hace el lease? Esperado: marca una ejecución como propiedad de un worker por un tiempo acotado, de modo que un crash libera la ejecución para otro worker sin que dos workers la corran a la vez.
- **Nivel 4:** ¿Cómo pruebas el outbox? Esperado: corre el mismo side effect dos veces a través del ejecutor y afirma una sola llamada externa, luego crashea el ejecutor entre el efecto y la marca y afirma que la compensación o el redo idempotente deja un solo efecto.
- **Nivel 4:** ¿Qué feature de un workflow engine es el más difícil de replicar a mano, y es eso una razón para adoptarlo? Esperado: una elección razonada como timers durables para esperas de una hora o políticas de compensación, con la regla de que la adopción sigue a un fallo medido del diseño simple.

## Respuestas incorrectas

- "Reintenta la corrida entera desde el inicio cuando un worker muere." Eso repite cada side effect que ya ocurrió, que es el cobro doble del enunciado.
- "Usa un thread por corrida; es más simple." Los threads están ociosos mientras esperan tokens, y con diez mil llamadas concurrentes los stacks agotan la memoria solos.
- "Adopta un workflow engine desde el día uno por seguridad." El diseño simple sostiene unas cien corridas concurrentes, y la ceremonia del motor cuesta tiempo hasta que un problema medido lo pague.

## Enseñado en

La [lección de escalado en producción](../../../phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/) construye el store de checkpoints, la cola por agent y la demo asíncrona, y fija la regla de empezar simple.