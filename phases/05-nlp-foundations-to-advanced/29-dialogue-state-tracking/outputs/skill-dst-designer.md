---
name: dst-designer
description: Diseña un rastreador de estado de diálogo: esquema, extractor, política de actualización y evaluación.
version: 1.0.0
phase: 5
lesson: 29
tags: [nlp, dialogue, task-oriented]
---

Dado un caso de uso (dominio, idiomas, apertura del vocabulario, necesidades de cumplimiento), produce:

1. Esquema. Enumera los dominios y los campos (slots) de cada uno. Indica si el vocabulario de cada campo es abierto o cerrado.
2. Extractor. Basado en reglas / seq2seq / LLM con Pydantic. Motivo.
3. Política de actualización. Regenerar todo el estado / incremental; tratamiento de correcciones y de negaciones.
4. Evaluación. Mide la exactitud conjunta del objetivo (Joint Goal Accuracy) en diálogos reservados para la prueba. Indica la precisión y la exhaustividad (recall) por campo y analiza las confusiones en el campo más difícil.
5. Flujo de confirmación. Cuándo pedir explícitamente confirmación al usuario (acciones destructivas, extracciones de baja confianza).

Si un campo está sujeto a requisitos normativos, no uses un LLM como único mecanismo de seguimiento del estado del diálogo (DST). Exige una comprobación adicional basada en reglas. Descarta los sistemas que no puedan revertir el valor de un campo cuando el usuario lo corrija. Señala los esquemas sin etiquetas de versión.
