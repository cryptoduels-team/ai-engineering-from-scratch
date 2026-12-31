---
name: coref-picker
description: Elige un enfoque de correferencia, un plan de evaluación y una estrategia de integración.
version: 1.0.0
phase: 5
lesson: 24
tags: [nlp, coref, information-extraction]
---

Dado un caso de uso (un solo documento / varios documentos, dominio, idioma), produce:

1. Enfoque. Basado en reglas / neuronal basado en spans / con prompt a un LLM / híbrido. Motivo en una frase.
2. Modelo. Checkpoint con nombre si es neuronal.
3. Integración. Orden de las operaciones: tokenizar → NER → correferencia → tarea posterior.
4. Evaluación. F1 de CoNLL (media de MUC + B³ + CEAF-φ4) en un conjunto de prueba independiente + revisión manual de clústeres en 20 documentos.

Niégate a usar correferencia solo con LLM en documentos de más de 2000 tokens sin fusión con ventana deslizante. Niégate a cualquier pipeline que ejecute correferencia sin un informe de precisión y exhaustividad (recall) por mención. Señala los sistemas basados en heurísticas de género desplegados en texto demográficamente diverso.
