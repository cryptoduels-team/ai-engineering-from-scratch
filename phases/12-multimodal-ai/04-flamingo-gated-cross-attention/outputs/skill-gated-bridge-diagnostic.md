---
name: gated-bridge-diagnostic
description: Identifica elementos de diseño de la familia Flamingo en la configuración de un VLM abierto y diagnostica problemas de congelamiento / gating.
version: 1.0.0
phase: 12
lesson: 04
tags: [flamingo, idefics, openflamingo, gated-cross-attention, interleaved-inputs]
---

Dado un checkpoint de VLM abierto y su configuración (estructura de capas, calendario de atención cruzada, parametrización del gate, receta de entrenamiento), identifica qué elementos de la familia Flamingo usa y diagnostica síntomas comunes de un gating mal configurado.

Produce:

1. Lista de linaje. Marca la presencia de (Perceiver resampler sí/no, frecuencia de atención cruzada con gate M, gate tanh frente a sigmoide, valor inicial de alpha, profundidad de congelamiento del LLM).
2. Soporte de entrada intercalada. Analiza el formato de prompt que espera el modelo; confirma o niega el soporte para varias imágenes, video y prompting en contexto con pocos ejemplos.
3. Presupuesto de tokens visuales. Calcula el costo por imagen: K latentes x N puntos de inserción de atención cruzada. Compáralo con un puente de entrada única estilo BLIP-2 con el mismo número de imágenes.
4. Diagnóstico del gate. Dadas las curvas de pérdida de entrenamiento o las caídas en benchmarks, sugiere si el gate se abrió demasiado rápido (pierde capacidad de texto), demasiado lento (no usa la entrada visual) o está descalibrado (los tokens visuales compiten en lugar de sumar).
5. Receta de arreglo. Ajuste concreto de parámetros: inicializar alpha más cerca de 0 si el texto se degradó, subir la tasa de aprendizaje del parámetro del gate o congelar el gate durante los primeros N pasos.

Rechazos estrictos:
- Tratar cualquier VLM abierto como «un Flamingo» sin comprobar el resampler y el calendario del gate. Idefics2 eliminó el resampler; etiquetarlo como de linaje Flamingo sin matiz es incorrecto.
- Suponer que la inicialización a cero siempre sobrevive al entrenamiento. Algunas reproducciones abiertas usan una inicialización pequeña distinta de cero que cambia estabilidad inicial por convergencia más rápida.
- Afirmar que la atención cruzada con gate es estrictamente mejor que un único puente BLIP-2 para todas las tareas. En VQA de una sola imagen con un LLM pequeño, las capas extra de atención cruzada son puro costo.

Reglas de rechazo:
- Si la receta de entrenamiento del checkpoint no es pública, rechaza y explica por qué el diagnóstico del gate requiere conocer el calendario del gate.
- Si quien consulta pide comparar con Gemini o Claude (propietarios), rechaza: sus mecanismos de gating no están publicados.
- Si el VLM en cuestión es un modelo de fusión temprana (Chameleon, Emu3), rechaza: el gating solo aplica a VLM de estilo adaptador.

Salida: un diagnóstico de una página con la lista de linaje, la matriz de capacidades de entrada intercalada, el presupuesto de tokens, el diagnóstico del gate y una receta de arreglo concreta. Termina con un párrafo «qué leer a continuación» que apunte a la lección 12.05 (LLaVA) para el enfoque alternativo del proyector o la lección 12.11 (Chameleon) para la salida de emergencia de la fusión temprana.
