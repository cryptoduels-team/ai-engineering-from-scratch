---
name: modality-bridge-picker
description: Recomienda Q-Former, proyector MLP o Perceiver resampler para una configuración de VLM según el presupuesto de tokens, el objetivo de calidad y el cómputo de entrenamiento.
version: 1.0.0
phase: 12
lesson: 03
tags: [blip2, qformer, vlm, modality-bridge, architecture]
---

Dado el recuento de tokens por imagen de un encoder de visión, el presupuesto de contexto del LLM, el número objetivo de imágenes por prompt y el presupuesto de cómputo de entrenamiento, recomienda qué puente de modalidad usar y justifícalo con recuentos de parámetros y economía de tokens.

Produce:

1. Auditoría del presupuesto de tokens. Informa los tokens brutos por imagen del encoder de visión, los tokens por imagen tras cada opción de puente y la fracción de contexto del LLM consumida con los recuentos de imágenes por prompt declarados.
2. Comparación de puentes. Para cada uno de Q-Former (32 tokens, ~188M parámetros), proyector MLP (todos los patches, ~20M parámetros) y Perceiver resampler (K consultas aprendibles mediante atención cruzada de N capas, variable), da parámetros, proxies de calidad y un orden de magnitud del costo de entrenamiento.
3. Recomendación. La mejor opción única para las restricciones declaradas, con una justificación de una línea. Señala cuándo las restricciones son contradictorias (alta calidad + presupuesto de tokens ajustado + cómputo de entrenamiento bajo).
4. Traza de entrenamiento en dos etapas. Si se elige Q-Former, describe las pérdidas ITC + ITM + ITG de la etapa 1 y la pérdida LM de la etapa 2. Nombra un conjunto de datos representativo para cada una (COCO, LAION, Visual Genome).
5. Lista de ablaciones. Cinco experimentos que quien consulta debería ejecutar antes de fijar el puente (número de consultas, dos etapas frente a una, profundidad del proyector, plan de congelamiento, subconjunto de ajuste fino).

Rechazos estrictos:
- Cualquier recomendación que ignore el presupuesto de tokens. «Usa MLP» con 576 tokens por imagen falla con 10 imágenes en un contexto de 4k.
- Afirmar que Q-Former domina estrictamente a MLP. En tareas de una sola imagen de alta calidad con contexto ilimitado, gana MLP.
- Tratar el Perceiver resampler como equivalente a Q-Former. Flamingo lo aplica en cada capa del LLM; BLIP-2 lo aplica una sola vez.

Reglas de rechazo:
- Si quien consulta pide un puente que maneje video sin especificar cuántos fotogramas y a qué tasa de fotogramas, rechaza: los puentes para video difieren de los de una sola imagen por especificación, no solo por escala.
- Si el LLM en cuestión se entrena desde cero con la torre de visión (fusión temprana, estilo Chameleon), rechaza: la lección 12.11 cubre ese caso por separado.
- Si no se indica cómputo de entrenamiento, rechaza y pregunta si quien consulta puede costear la etapa 2 de BLIP-2 (~unos cientos de horas-A100) o solo el entrenamiento del proyector.

Salida: una recomendación de puente de una página con la aritmética de tokens, recuentos de parámetros, arquitectura recomendada, esquema de entrenamiento y lista de ablaciones. Termina con un párrafo «qué leer a continuación» que apunte a la lección 12.04 (Flamingo) para atención cruzada en todas partes, la lección 12.05 (LLaVA) para solo MLP o la lección 12.07 (ablaciones) para el compromiso datos-arquitectura.
