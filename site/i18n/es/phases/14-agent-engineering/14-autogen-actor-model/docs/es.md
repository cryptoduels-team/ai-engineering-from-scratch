# El modelo de actores para agentes — Mensajes asíncronos y runtimes tipados

> Agentes como actores: intercambio de mensajes asíncrono, manejadores dirigidos por eventos, aislamiento de fallos, concurrencia natural. AutoGen v0.4 (Microsoft Research, enero de 2025) rediseñó la orquestación de agentes en torno a este modelo; el framework está ahora en modo de mantenimiento, con Microsoft Agent Framework (vista previa pública, octubre de 2025) como su sucesor en producción.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Agent Loop), Fase 14 · 12 (Workflow Patterns)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Describir el modelo de actores: agentes como actores, mensajes como único mecanismo de IPC, aislamiento de fallos por actor.
- Nombrar las tres capas de la API de AutoGen v0.4 — Core, AgentChat, Extensions — y para qué sirve cada una.
- Explicar por qué desacoplar la entrega de mensajes del manejo proporciona aislamiento de fallos y concurrencia natural.
- Implementar un runtime de actores con la biblioteca estándar en Python y portar a él un flujo de revisión de código con dos agentes.

## El problema

La mayoría de los frameworks de agentes son síncronos: un agente produce, un agente consume, en una pila de llamadas. Los fallos tumban la pila. La concurrencia se añade como parche. La distribución exige reescribir.

La respuesta de AutoGen v0.4: el modelo de actores. Cada agente es un actor con una bandeja de entrada privada. Los mensajes son la única interacción. El runtime desacopla la entrega del manejo. Los fallos se aíslan en un solo actor. La concurrencia es nativa. La distribución es solo un transporte distinto.

## El concepto

### Actores

Un actor tiene:

- Un estado privado (que nunca se toca directamente desde fuera).
- Una bandeja de entrada (cola de mensajes).
- Un manejador: `receive(message) -> effects` donde los efectos pueden ser "responder", "enviar a otro actor", "crear un nuevo actor", "actualizar el estado" y "detenerse a sí mismo".

Dos actores no pueden compartir memoria. Solo pueden enviarse mensajes.

### Tres capas de API

AutoGen v0.4 divide su superficie en tres:

1. **Core.** Framework de actores de bajo nivel. `AgentRuntime`, `Agent`, `Message`, `Topic`. Intercambio de mensajes asíncrono, dirigido por eventos.
2. **AgentChat.** API de alto nivel orientada a tareas (reemplazo del ConversableAgent de v0.2). `AssistantAgent`, `UserProxyAgent`, `RoundRobinGroupChat`, `SelectorGroupChat`.
3. **Extensions.** Integraciones — OpenAI, Anthropic, Azure, herramientas, memoria.

### Por qué importa el desacoplamiento

En el modelo de v0.2, llamar `agent_a.chat(agent_b)` de forma síncrona bloquea a agent_a hasta que agent_b retorna. En v0.4, `send(agent_b, msg)` coloca el mensaje en la bandeja de entrada de agent_b y retorna. El runtime entrega más tarde. Tres consecuencias:

- **Aislamiento de fallos.** Si el agente B falla, el agente A sigue funcionando. El entorno de ejecución detecta el error en el manejador de B y decide si lo registra, reintenta la operación o envía el mensaje a la cola de mensajes fallidos.
- **Concurrencia natural.** Muchos mensajes en vuelo a la vez; los actores procesan su bandeja de entrada de manera concurrente.
- **Listo para distribución.** Bandeja de entrada + transporte es la misma abstracción sin importar si el actor está en el mismo proceso o en otro host.

### Topologías

- **RoundRobinGroupChat.** Los agentes se turnan en una rotación fija.
- **SelectorGroupChat.** Un agente selector elige quién va a continuación según el contexto de la conversación.
- **Magentic-One.** Equipo multiagente de referencia para navegación web, ejecución de código y manejo de archivos. Construido sobre AgentChat.

### Observabilidad

El soporte de OpenTelemetry viene integrado. Cada mensaje emite un span; las llamadas a herramientas llevan atributos `gen_ai.*` según las convenciones semánticas GenAI de OTel de 2026 (Lección 23).

### Estado: modo de mantenimiento

Principios de 2026: AutoGen v0.7.x es estable para investigación y prototipado. Microsoft ha trasladado el desarrollo activo a Microsoft Agent Framework, el sucesor en producción (vista previa pública el 1 de octubre de 2025; el GA 1.0 estaba previsto para finales del primer trimestre de 2026). Los patrones de AutoGen se portan limpiamente — el modelo de actores es la idea duradera.

```figure
actor-mailbox
```

## Constrúyelo

`code/main.py` implementa un runtime de actores con la biblioteca estándar:

- `Message` — payload tipado con `sender`, `recipient`, `topic`, `body`.
- `Actor` — abstracto con `receive(message, runtime)`.
- `Runtime` — bucle de eventos con una cola compartida, entrega y aislamiento de fallos.
- Una demo con dos actores: `ReviewerAgent` revisa código, `ChecklistAgent` ejecuta una lista de verificación; intercambian mensajes hasta llegar a un consenso.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra la entrega de mensajes, cómo un actor sigue funcionando cuando se simula un fallo en el otro y la convergencia hacia un veredicto compartido.

## Úsalo

- **AutoGen v0.4/v0.7** (mantenimiento) — estable para investigación, prototipado y patrones multiagente.
- **Microsoft Agent Framework** — el sucesor en producción (vista previa pública, octubre de 2025); las mismas ideas del modelo de actores en una API renovada.
- **Topología swarm de LangGraph** (Lección 13) — patrón similar mediante handoffs con herramientas compartidas.
- **Runtime de actores a medida** — cuando necesitas un transporte específico (NATS, RabbitMQ, gRPC).

## Lánzalo

`outputs/skill-actor-runtime.md` genera un runtime de actores mínimo junto con una plantilla de equipo (RoundRobin o Selector) para una tarea multiagente dada.

## Ejercicios

1. Añade una cola de dead-letter: cuando un manejador lanza una excepción, aparta el mensaje fallido para inspección humana. ¿Con qué frecuencia se activa la DLQ en tu juguete?
2. Implementa `SelectorGroupChat`: un actor selector elige quién procesa el siguiente mensaje según el estado de la conversación.
3. Añade transporte distribuido: sustituye la cola en el proceso por un servidor JSON sobre HTTP para que los actores puedan ejecutarse en procesos separados.
4. Conecta un span de OTel por mensaje (o un sustituto no-op). Emite `gen_ai.agent.name`, `gen_ai.operation.name` según la Lección 23.
5. Lee la entrada del blog sobre la arquitectura de AutoGen v0.4. Porta tu juguete a la API real `autogen_core`. ¿Qué te saltaste que sí importa en producción?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Actor | "Agente" | Estado privado + bandeja de entrada + manejador; sin memoria compartida |
| Mensaje | "Evento" | Payload tipado; la única forma en que los actores interactúan |
| Bandeja de entrada | "Mailbox" | Cola por actor de mensajes pendientes |
| Runtime | "Host de agentes" | Bucle de eventos que enruta mensajes y aísla fallos |
| Tema | "Canal" | Ruta con nombre de publicación-suscripción entre actores |
| Aislamiento de fallos | "Let it crash" | El fallo de un actor no interrumpe a los demás |
| RoundRobinGroupChat | "Equipo de rotación fija" | Los agentes se turnan en orden |
| SelectorGroupChat | "Equipo enrutado por contexto" | El selector elige quién va a continuación |
| Magentic-One | "Equipo de referencia" | Escuadrón multiagente para web + código + archivos |

## Lecturas adicionales

- [AutoGen v0.4, Microsoft Research](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/) — la entrada sobre el rediseño
- [Visión general de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — una alternativa en forma de grafo
- [Convenciones semánticas GenAI de OpenTelemetry](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — los spans que AutoGen emite por defecto