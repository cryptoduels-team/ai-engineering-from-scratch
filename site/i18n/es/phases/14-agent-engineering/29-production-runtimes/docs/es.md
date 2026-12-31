# Runtimes de producción: cola, evento, cron

> Los agentes de producción se ejecutan en seis formas de runtime: solicitud-respuesta, streaming, ejecución duradera, fondo basado en colas, dirigido por eventos y programado. Elige la forma antes de elegir el framework. La observabilidad es un pilar estructural en todas las formas.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 13 (LangGraph), Fase 14 · 22 (Voz)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar las seis formas de runtime de producción y asociar cada una a un patrón de framework / producto.
- Explicar por qué la ejecución duradera (LangGraph) importa para tareas de horizonte largo.
- Describir el runtime dirigido por eventos y cuándo encaja Claude Managed Agents.
- Explicar la afirmación de que la observabilidad es un pilar estructural para agentes de múltiples pasos.

## El problema

Los agentes de producción fallan de maneras que un notebook de Jupyter no revela: timeouts de red en el paso 37, el usuario cuelga a mitad de una llamada de voz, un trabajo cron muere al reiniciarse la máquina, un worker en segundo plano se queda sin memoria. La forma del runtime determina qué fallos son sobrevivibles.

## El concepto

### Solicitud-respuesta

- HTTP síncrono. El usuario espera a que termine.
- Solo viable para tareas cortas (<30s).
- Stacks: Agno (Python + FastAPI), Mastra (TypeScript + Express/Hono/Fastify/Koa).
- Observabilidad: logs de acceso HTTP estándar + spans de OTel.

### Streaming

- SSE o WebSocket para salida progresiva.
- LiveKit lo extiende a WebRTC para voz/video (Lección 22).
- Stacks: cualquier framework con soporte de streaming + un frontend que maneje SSE/WS.
- Observabilidad: tiempos por chunk, latencia del primer token, latencia de cola.

### Ejecución duradera

- Estado guardado en checkpoints tras cada paso; reanudación automática ante fallos.
- El modelo de actores de AutoGen v0.4 aísla los fallos en un solo agente (Lección 14).
- El diferenciador central de LangGraph (Lección 13).
- Esencial cuando el número de pasos es desconocido y el coste de recuperación es alto.

### Basado en colas / en segundo plano

- El trabajo entra en una cola, los workers lo toman y los resultados regresan vía webhooks o pub/sub.
- Esencial para agentes de horizonte largo (decenas a cientos de pasos por tarea, según el anuncio de computer use de Anthropic).
- Stacks: Celery (Python), BullMQ (Node), SQS + Lambda (AWS), a medida.
- Observabilidad: profundidad de la cola, distribución de latencia por trabajo, tamaño de la DLQ.

### Dirigido por eventos

- Los agentes se suscriben a disparadores: correo nuevo, PR abierto, disparo de cron.
- Claude Managed Agents cubre esto de fábrica (Lección 17).
- CrewAI Flows (Lección 15) estructura flujos de trabajo deterministas dirigidos por eventos.
- Observabilidad: fuente del disparador, latencia de evento a inicio, latencia del agente.

### Programado

- Agentes con forma de cron que se ejecutan periódicamente.
- Combínalos con ejecución duradera para que una ejecución nocturna fallida se reanude en el siguiente tick.
- Stacks: Kubernetes CronJob + un framework duradero; alojados (cron de Render, cron de Vercel).

### Patrones de despliegue 2026

- **CrewAI Flows** para producción dirigida por eventos.
- **Agno** con FastAPI sin estado para microservicios en Python.
- **Mastra** con adaptadores de servidor (Express, Hono, Fastify, Koa) para uso embebido.
- **Pipecat Cloud / LiveKit Cloud** para voz gestionada (Lección 22).
- **Claude Managed Agents** para tareas asíncronas de larga duración alojadas.

### La observabilidad es un pilar estructural

Sin los spans de OpenTelemetry para GenAI (Lección 23) más un backend Langfuse/Phoenix/Opik (Lección 24), no puedes depurar un agente de múltiples pasos que falló en el paso 40. Esto no es opcional en producción. Es la diferencia entre "depuramos rápido" y "repetimos desde cero con más logging".

### Dónde fallan los runtimes de producción

- **Elección equivocada de forma.** Elegir solicitud-respuesta para una tarea de 5 minutos. Los usuarios cuelgan; los workers se acumulan; los reintentos se magnifican.
- **Sin DLQ.** Workers de cola sin dead-letter. Los trabajos fallidos desaparecen.
- **Trabajo en segundo plano opaco.** Ejecuciones del agente en segundo plano sin exportación de trazas. Los fallos son invisibles hasta que el usuario los reporta.
- **Omitir el estado duradero.** Cualquier ejecución > 30 segundos en la que no puedas permitirte reiniciar necesita ejecución duradera.

```figure
wb-runtime-shapes
```

## Constrúyelo

`code/main.py` es una demo multi-forma con la stdlib:

- Endpoint de solicitud-respuesta (función simple).
- Handler de streaming (generador).
- Worker basado en colas con DLQ.
- Registro de disparadores de eventos.
- Planificador con forma de cron.

Ejecútalo:

```bash
python3 code/main.py
npx tsx code/main.ts
```

Salida: cinco trazas que muestran el comportamiento de cada forma sobre la misma tarea. Misma lógica de agente, distintas envolturas externas. La ejecución duradera (la sexta forma) se cubre intencionalmente en la Lección 13 con el checkpointing de LangGraph.

## Úsalo

- **Solicitud-respuesta** para UX tipo chat.
- **Streaming** para respuestas progresivas.
- **Duradera** para tareas de horizonte largo.
- **Cola** para batch / async / larga duración.
- **Evento** para reactividad del agente.
- **Cron** para tareas de mantenimiento (consolidación de memoria, evals, informes de costes).

## Ponlo en producción

`outputs/skill-runtime-shape.md` elige una forma de runtime para una tarea y configura los requisitos de observabilidad.

## Ejercicios

1. Porta tu bucle ReAct de la Lección 01 a las seis formas en tu stack. ¿Qué forma encaja con qué superficie de producto?
2. Añade una DLQ a la demo basada en colas. Simula un 10% de fallo de trabajos; muestra el tamaño de la DLQ.
3. Escribe un agente de evaluación disparado por cron que se ejecute cada noche sobre tus 20 principales trazas del día.
4. Implementa streaming con contrapresión: si el cliente es lento, pausa el agente. ¿Cómo interactúa esto con un presupuesto de turnos?
5. Lee la documentación de Claude Managed Agents. ¿Cuándo moverías un agente de horizonte largo autoalojado a uno gestionado?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Solicitud-respuesta | "Síncrono" | El usuario espera; solo tareas cortas |
| Streaming | "SSE / WS" | Salida progresiva; mejor UX; latencia observable por chunk |
| Ejecución duradera | "Reanudar tras fallo" | Estado en checkpoints; reinicio en el último paso |
| Basado en colas | "Trabajos en segundo plano" | Productor / pool de workers / DLQ |
| Dirigido por eventos | "Basado en disparadores" | El agente reacciona a eventos externos |
| DLQ | "Dead-letter queue" | Estacionamiento para trabajos fallidos |
| Claude Managed Agents | "Harness alojado" | Async de larga duración alojado por Anthropic con caché + compactación |

## Lecturas adicionales

- [Descripción general de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — detalles de la ejecución duradera
- [Descripción general de Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview) — async de larga duración alojado
- [Anthropic, Introducing computer use](https://www.anthropic.com/news/3-5-models-and-computer-use) — "decenas a cientos de pasos por tarea"
- [AutoGen v0.4 (Microsoft Research)](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/) — aislamiento de fallos por modelo de actores