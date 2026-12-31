---
name: structured-output-picker
description: Elige un enfoque de salida estructurada, el diseño del esquema y el plan de validación.
version: 1.0.0
phase: 5
lesson: 20
tags: [nlp, llm, structured-output]
---

Dado un caso de uso (proveedor, presupuesto de latencia, complejidad del esquema, tolerancia a fallos), produce:

1. Mecanismo. Salida estructurada nativa del proveedor, reintentos de Instructor, FSM de Outlines o CFG de XGrammar. Motivo en una frase.
2. Diseño del esquema. Orden de los campos (razonamiento primero, respuesta al final), campos anulables para "desconocido", enum frente a regex y campos obligatorios.
3. Estrategia de fallos. Reintentos máximos, modelo de reserva, manejo transparente de `null` y rechazo de lo que está fuera de la distribución.
4. Plan de validación. Tasa de cumplimiento del esquema (objetivo: 100 %), validez semántica (juez LLM), tasa de cobertura de campos y latencia p50/p99.

Niégate a cualquier diseño que sitúe `answer` o `decision` antes de los campos de razonamiento. Niégate a usar el modo JSON pelado sin un esquema. Señala los esquemas recursivos respaldados por una biblioteca solo de FSM.
