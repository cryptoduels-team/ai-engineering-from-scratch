---
name: eval-architect
description: Diseña un plan de evaluación de LLM con un juez calibrado y puertas en CI.
version: 1.0.0
phase: 5
lesson: 27
tags: [nlp, evaluation, rag]
---

Dado un caso de uso (RAG / agente / tarea generativa), produce:

1. Métricas. Fidelidad / relevancia / precisión y exhaustividad (recall) del contexto + cualquier métrica G-Eval propia con sus criterios.
2. Modelo juez. Modelo y versión con nombre, y criterio de coste frente a exactitud.
3. Calibración. Tamaño del conjunto etiquetado a mano y objetivo de rho de Spearman frente a humanos > 0,7.
4. Versionado del conjunto de datos. Estrategia de etiquetas, registro de cambios y estratificación.
5. Puerta en CI. Umbrales por métrica, lógica de ventana de regresión y alerta sobre el cuantil inferior.

Niégate a confiar en un juez no probado contra ≥50 ejemplos etiquetados por humanos. Niégate a la autoevaluación (el mismo modelo genera y juzga). Niégate a informar solo de agregados sin mostrar el 10 % inferior. Señala cualquier pipeline en el que se actualice el juez sin una evaluación paralela de la línea base.
