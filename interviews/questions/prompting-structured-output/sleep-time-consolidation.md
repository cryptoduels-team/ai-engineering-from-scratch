---
id: sleep-time-consolidation
title: Move memory consolidation off the critical path
card: prompting-structured-output
kind: tradeoff
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [agent-memory, memory-blocks, sleep-time, latency]
minutes: 10
lessons: [phases/14-agent-engineering/08-memory-blocks-sleep-time-compute, phases/14-agent-engineering/07-memory-virtual-context-memgpt]
manuals: []
practice: []
cheatsheet: [context-engineering]
related: [prompting-structured-output/take-home-two-tier-memory, prompting-structured-output/fusion-weights-per-product]
updated: 2026-11-03
---

La latencia de cola de un asistente sube porque cada turno también poda, resume y reconcilia su memoria antes de responder. Una propuesta mueve ese trabajo a un segundo agente que corre mientras el usuario está idle. ¿Qué compra la separación, qué cuesta, y qué falla nueva crea?

## Respuesta corta

La separación quita el trabajo de memoria del critical path, así que una respuesta nunca espera a la consolidación, y el agente de background puede ser un modelo más lento y más fuerte porque nadie lo está esperando. Cuesta un segundo agente, un block store compartido y la coordinación alrededor de ellos. La falla nueva es la deriva silenciosa: el agente de background reescribe un block y el agente primario nunca se entera, así que versiona los blocks, expón diffs en el trace, y trata al writer de background como no confiable cuando toca el block de persona o de seguridad.

## Respuesta completa

### Qué conserva el agente primario

Tres tiers. La core memory siempre está en el prompt y está hecha de blocks tipados, cada uno con un id, una etiqueta, un valor, un límite de caracteres y una descripción que le dice al modelo cuándo editarlo: un block de humano, un block de persona, y blocks definidos por el usuario como una tarea o un block de seguridad. El recall es el historial de conversación. El archival es el store externo. El agente primario sirve los turnos y hace escrituras crudas a través de `block_append`, `block_replace`, `block_read` y `block_summarize`.

### Qué hace el agente de background

Lee transcripts y contexto mientras el usuario está idle, escribe contexto aprendido en blocks compartidos, deduplica y resume, e invalida hechos contradictorios. Tres propiedades siguen: sin costo de latencia en la respuesta, un modelo más fuerte se vuelve asequible, y la consolidación recibe una ventana natural cuando nadie espera.

### Las tres fallas y sus guardas

| Falla | Guarda |
|---|---|
| Bloat de block: los appends golpean el límite de caracteres | corre el summarizer antes de la escritura que pasaría el límite |
| Deriva silenciosa: un block cambia y el agente primario nunca se entera | versiona los blocks, registra el valor viejo y el diff en cada escritura, expón una historia por block |
| Consolidación envenenada: contenido al que un atacante puede llegar aterriza en la core | trata al agente de background como un writer no confiable; un cambio al block de persona o de seguridad necesita una revisión de un segundo agente antes de cometearse |

### Mantén el trabajo pesado en el sleep pass

La deduplicación de registros cuyo texto se solapa en más de 90 por ciento pertenece al pass de background y nunca al critical path; el ejercicio de la lección es explícito sobre eso.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el agente de background puede usar un modelo más caro? Esperado: no está constrained por latencia, así que un modelo más lento y más fuerte es asequible.
- **Nivel 3:** Un block sigue creciendo hacia su límite. ¿Qué corre, y cuándo? Esperado: el block summarizer, antes de la escritura que empujaría el block pasado el límite; el umbral de trigger troca llamadas de summarización contra overflow.
- **Nivel 4:** ¿Cómo haces visible una reescritura de background? Esperado: versiona cada block, registra el valor viejo y un diff en cada escritura, y expón una historia por block para que un operador pueda ver por qué el agente olvidó algo.
- **Nivel 4:** El agente de background lee contenido accesible por atacantes. ¿Cuál es el control? Esperado: trátalo como un writer no confiable; un cambio al block de persona o de seguridad necesita una revisión de un segundo agente antes de cometearse.

## Respuestas incorrectas

- "Corre la consolidación al final de cada turno, es rápida." Se sienta en el critical path y la latencia de cola es la queja; el punto de la separación es que la respuesta nunca espera.
- "Usa el modelo más barato para el agente de background para ahorrar dinero." Es el único lugar donde un modelo más fuerte es asequible, y sus reescrituras dan forma a cada turno posterior.
- "Deduplica en el critical path también, es el mismo código." La lección corre la deduplicación solo en el sleep pass, nunca mientras el usuario espera.

## Enseñado en

La lección de [memory blocks](../../../phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/) da los tres tiers, el patrón de block, el agente de background y sus modos de falla, y la lección de [contexto virtual](../../../phases/14-agent-engineering/07-memory-virtual-context-memgpt/) fija el patrón de dos tiers que extiende.