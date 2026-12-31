---
name: chatbot-architect
description: Diseña la arquitectura de un asistente conversacional para un caso de uso dado.
version: 1.0.0
phase: 5
lesson: 17
tags: [nlp, agents, chatbot]
---

Dado un contexto de producto (necesidad del usuario, restricciones de cumplimiento, herramientas disponibles, volumen de datos), produce:

1. Arquitectura. Basada en reglas, de recuperación, neuronal, agente con LLM o híbrida (especifica qué rutas van por dónde).
2. Elección del LLM si aplica. Nombra la familia del modelo (Claude, GPT-4, Llama-3.1, Mixtral). Ajústala a la calidad en llamada de herramientas y al coste.
3. Estrategia de anclaje. Fuentes de RAG, método de recuperación (lección 14) y contratos de herramientas.
4. Plan de evaluación. Mide la tasa de éxito de las tareas, la corrección de las llamadas a herramientas y la frecuencia de desvíos y alucinaciones en diálogos reservados para la evaluación.

Niégate a recomendar un agente solo con LLM para cualquier acción destructiva (pagos, borrado de cuentas, modificaciones de datos) sin un flujo de confirmación estructurado. Niégate a omitir la auditoría de inyección de prompts si el agente tiene permiso de escritura sobre cualquier cosa.
