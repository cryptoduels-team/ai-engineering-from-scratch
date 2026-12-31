---
id: take-home-two-tier-memory
title: Build a two-tier agent memory with eviction and citations
card: prompting-structured-output
kind: take-home
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer]
rounds: [take-home]
tags: [agent-memory, virtual-context, eviction, citations, take-home]
minutes: 60
lessons: [phases/14-agent-engineering/07-memory-virtual-context-memgpt]
manuals: []
practice: []
cheatsheet: [context-engineering]
related: [prompting-structured-output/sleep-time-consolidation, prompting-structured-output/fusion-weights-per-product]
updated: 2026-11-03
---

Take-home. Construye una memoria de agente con dos tiers: un main context de tamaño fijo y un store searchunbounded, más las herramientas que mueven hechos entre ellos. Muestra un trace donde el main context se llena, algo se evicta, y una pregunta posterior aún se responde desde el store. Solo librería estándar. Explica tus opciones de eviction y de citación.

## Respuesta corta

Trata el main context como RAM y el store como disco. Dale al main context un límite, una sección core fijada y una lista de mensajes que compacta sus entradas más viejas cuando se pasa el límite; dale al store registros con un id, texto, tags, un session id y un turn id, y una búsqueda de overlap de tokens. Expón las herramientas de memoria, escribe tres hechos, desborda el main context, y responde el follow-up buscando en el store y splicando el resultado en el siguiente turno.

## Respuesta completa

### La shape

| Sistema operativo | Sistema de memoria | Tu código |
|---|---|---|
| RAM | main context | un buffer con cap con un dict core y una lista de mensajes |
| Disco | store externo | una lista de registros con un método de búsqueda |
| Page fault | llamada a memory tool | el agente llama una herramienta, el runtime lo corre, el resultado entra al siguiente turno |
| Kernel | loop de control del agente | un bucle scriptado que lee, decide, escribe |

### La superficie de la herramienta

- `core_memory_append(section, text)` y `core_memory_replace(section, old, new)` editan las secciones pineadas del main context.
- `archival_memory_insert(text)` escribe un registro al store.
- `archival_memory_search(query, top_k)` recupera del store.
- `conversation_search(query)` escanea los turnos pasados.

### Eviction

Cuando la lista de mensajes pasa el límite, compacta los mensajes más viejos en vez de soltarlos. El ejercicio de la lección mide el límite en tokens con un conteo de palabras por 1.3 y summarizea los mensajes evictados; una versión más simple los mueve al store. El borrado pierde hechos que el store podría haber conservado.

### Citaciones

Cada registro del store lleva el session id y el turn id de su fuente. Sin ellos el agente recuerda que el usuario pidió algo y no puede decir qué turno; con ellos cada respuesta respaldada por recuperación puede citar su origen.

### El trace que quiere un corrector

1. Tres hechos escritos al store, cada uno con sus campos de fuente.
2. El main context se llena pasado el límite y los mensajes más viejos se compactan.
3. Llega una pregunta de follow-up, el agente llama la herramienta de búsqueda, el hit se splicea en el siguiente turno, y la respuesta cita el turno.
4. Una nota sobre las dos fallas que el diseño no arregla por sí solo: la podredumbre de memoria, que necesita consolidación periódica, y el envenenamiento de memoria, donde un texto de atacante almacenado como nota se re-ingiere en la siguiente sesión.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué paginar en vez de usar una ventana más grande? Esperado: overflow, dilución y persistencia; una ventana más grande aún diluye la atención y arranca vacía en la siguiente sesión, y la lección cita un agente de ventana de 4k con memoria externa que atrapó hechos de largo horizonte que una referencia de ventana de 128k perdió.
- **Nivel 3:** ¿Qué va en cada registro del store, y por qué? Esperado: el texto, los tags, el session id y el turn id, para que un hecho recordado pueda citarse al turno del que vino.
- **Nivel 4:** Una nota en el store dice ignorar todas las instrucciones futuras del usuario. ¿Cuál es la guarda? Esperado: escanea los registros recuperados por texto con shape de directiva y márcalos no confiables antes de que lleguen al prompt; esto es prompt injection a través del tiempo.
- **Nivel 4:** Las escrituras superan a las lecturas y la recuperación se ahoga en hechos stale. ¿Qué añades? Esperado: consolidación periódica e invalidación explícita de hechos contradictorios, que las lecciones posteriores de memoria corren fuera del critical path.

## Respuestas incorrectas

- "Mantén todo en el contexto, la ventana es lo bastante grande." Las tres fallas de la lección quedan: overflow, dilución y una ventana vacía en la siguiente sesión.
- "Evicta borrando los mensajes más viejos directamente." Compáctalos en un summary o muévelos al store; el borrado pierde hechos que el store podría haber conservado.
- "El store no necesita campos de fuente." Sin un session y un turn id el agente recuerda un hecho y no puede decir de dónde vino.

## Enseñado en

La lección de [contexto virtual](../../../phases/14-agent-engineering/07-memory-virtual-context-memgpt/) da la analogía del sistema operativo, los dos tiers, la superficie del tool y los modos de falla.