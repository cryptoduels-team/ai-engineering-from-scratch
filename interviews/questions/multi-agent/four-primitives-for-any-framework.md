---
id: four-primitives-for-any-framework
title: Read any multi-agent framework in one paragraph
card: multi-agent
kind: concept
level: 1
roles: [agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-breadth]
tags: [primitives, handoff, shared-state, orchestrator, frameworks]
minutes: 6
lessons: [phases/16-multi-agent-and-swarms/04-primitive-model]
manuals: []
practice: []
cheatsheet: [multi-agent, agent-frameworks-compared]
related: [multi-agent/the-single-agent-ceiling]
updated: 2026-11-03
---

Sale un framework multi-agent nuevo cada pocos meses, cada uno con su propio vocabulario. Da el método que usas para entender uno nuevo rápido, y nombra la parte de todo sistema así donde viven los bugs difíciles.

## Respuesta corta

Mapea el framework sobre cuatro primitivas: el agent, el handoff, el estado compartido y el orchestrator. Todo framework elige un valor predeterminado en cada eje, y el resto es sintaxis de superficie. El agent es un system prompt más tools y es stateless, el handoff es una transferencia estructurada de control, el orchestrator decide quién corre siguiente, y el estado compartido es la única parte con estado del sistema. Ahí están los bugs difíciles: memory poisoning, orden de mensajes, versioning y contención de escrituras.

## Respuesta completa

### Los cuatro ejes

| Primitiva | Definición | Implementaciones comunes |
|---|---|---|
| Agent | Un system prompt, una lista de herramientas y un modelo, sin memoria propia | Intercambiable con cualquier agent que tenga el mismo prompt y las mismas tools |
| Handoff | Una transferencia estructurada de control de un agent a otro | Una herramienta que devuelve el siguiente agent, un edge de grafo con una condición, o una función de selección de speaker |
| Estado compartido | Cualquier dato que más de un agent lee, y a veces escribe | Un pool completo de mensajes, un blackboard con llave de topic, un estado tipado con reducers, memoria externa |
| Orchestrator | Quien decida quién habla siguiente | Un grafo estático, un modelo que escoge al speaker, la llamada de handoff del agent actual, o un planificador sobre una cola |

### Tres preguntas responden la mayor parte

1. ¿El orchestrator confía en el modelo para dirigir, o el código fija la ruta?
2. ¿El estado compartido es el historial completo, o una vista proyectada por rol?
3. ¿Pueden los agents cambiar los prompts de otros, o solo hacer handoff?

La lección afirma que estas tres responden cerca del 80 por ciento de qué framework le calza a un problema. Dejas de buscar el mejor framework y empiezas a diseñar por el eje que te importa.

### La idea del stateless

El agent es una función de su prompt y sus herramientas. El handoff es una llamada a función. El orchestrator es un planificador. Solo el estado compartido carga algo de un paso al siguiente, así que todo bug interesante es un bug de estado compartido. Un framework que esconde el estado empuja el problema a quien llama. Un framework que lo centraliza hace el estado inspeccionable y mueve el costo de coordinación a la implementación del estado.

### Qué no es una primitiva

El checkpointing durable, la aprobación humana de un handoff, los presupuestos de tokens por agent y el tracing se construyen todos sobre las cuatro. Son decisiones de diseño, no ejes nuevos. Si un framework reclama una quinta primitiva, comprueba si es una variante de estado compartido que no has visto.

## Seguimientos

- **Nivel 1:** Dos agents tienen el mismo prompt y las mismas tools. ¿En qué se diferencian? Esperado: en nada, porque todo lo que parece estado por agent está en el estado compartido o en el handoff.
- **Nivel 2:** Nombra las tres formas en que se implementa un handoff. Esperado: una herramienta que devuelve el siguiente agent, un edge de grafo seleccionado por una condición, y una función selector que escoge al siguiente speaker de un pool.
- **Nivel 2:** Pool completo o estado proyectado, ¿cuál escala más lejos y qué cuesta? Esperado: el estado proyectado escala más lejos, y cuesta un esquema previo para que la vista de cada rol esté definida.
- **Nivel 3:** Antes de adoptar un framework, ¿qué escribes primero? Esperado: su mapeo a las cuatro primitivas, y si no puedes escribirlo, la documentación está incompleta o el framework está inventando una primitiva.

## Respuestas incorrectas

- "Cada framework tiene su propia arquitectura, así que apréndelas de a una." Las arquitecturas son puntos en un espacio de cuatro ejes, y aprender los ejes una vez lee cualquier release.
- "Los agents sostienen la memoria." El agent es stateless por definición, y la memoria vive en el estado compartido o en el contenido del handoff.
- "El orchestrator es la parte inteligente, así que escoge el framework con el mejor." El orchestrator es un planificador con cuatro sabores, y la elección depende de cuánto confíes en el modelo para dirigir.

## Enseñado en

La [lección del modelo de primitivas](../../../phases/16-multi-agent-and-swarms/04-primitive-model/) construye las cuatro primitivas y mapea los frameworks actuales sobre ellas.