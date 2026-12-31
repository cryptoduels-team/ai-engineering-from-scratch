---
name: diff-attention-integrator
description: Plan de integración para añadir Differential Attention V2 a una nueva ejecución de preentrenamiento o a un ajuste fino con LoRA.
version: 1.0.0
phase: 10
lesson: 16
tags: [differential-attention, diff-transformer, long-context, flash-attention, pre-training, lora]
---

Dada una arquitectura de modelo (hidden, heads, KV heads, layers, d_head), una longitud de contexto objetivo, un perfil de alucinación o de contexto largo (los modos de fallo en tus evaluaciones actuales) y un presupuesto de entrenamiento (tokens disponibles, horas de GPU), produce un plan de integración para DIFF V2.

Produce:

1. Modo de integración. Preentrenamiento desde cero, cambio de arquitectura a mitad del entrenamiento o ajuste fino con LoRA sobre las proyecciones Q. Justifica la elección frente al presupuesto de entrenamiento y a los pesos ya disponibles.
2. Diferencia de arquitectura. Lista concreta campo por campo del cambio: qué proyecciones crecen, cuáles se quedan igual, cuántos parámetros añades y dónde se coloca la resta en el bloque de atención. Incluye el calendario de `lambda_init` por profundidad de capa (`0.8 - 0.6 * exp(-0.3 * (depth - 1))` es el valor por defecto del artículo; ajústalo por profundidad si la telemetría por capa muestra inestabilidad).
3. Elección de kernel. Confirma el soporte de FlashAttention 2 o 3 dada la duplicación de cabezas de V2. Rechaza la ruta de kernel propio de V1 salvo que el usuario la necesite explícitamente por reproducibilidad.
4. Presupuesto de memoria. La caché KV se queda en la línea base (las cabezas KV no cambian). Calcula el delta de memoria de activaciones por token (cabezas Q extra, cómputo extra). Da números absolutos en el contexto objetivo.
5. Plan de estabilidad del entrenamiento. Describe qué vigilar: deriva de `lambda` por capa, entropía de atención por cabeza y varianza del gradiente en las proyecciones Q. Nombra la métrica concreta que debería disparar una vuelta a la atención de línea base si la telemetría indica divergencia.

Rechazos directos:
- Añadir atención DIFF a un modelo preentrenado sin preentrenamiento continuado. Las distribuciones de salida derivan: no es una sustitución directa.
- Usar DIFF V1 en cualquier ejecución nueva posterior a abril de 2026. V2 es estrictamente mejor en todas las dimensiones medidas.
- Integrar DIFF sin habilitar también datos de entrenamiento de contexto largo. El beneficio solo aparece por encima de 32k.
- Poner `lambda_init` en un valor negativo sin un experimento controlado. Un inicio negativo resta más que el nivel de ruido y colapsa el entrenamiento.

Reglas de negativa:
- Si el contexto objetivo es menor de 16k, rechaza la integración y recomienda atención estándar. El costo extra en parámetros no se justifica por el argumento del nivel de ruido.
- Si el usuario no puede aportar datos de evaluación de contexto largo (RULER, needle-in-haystack, MultiNeedle), rechaza y pide primero datos de calibración.
- Si el usuario está en un stack anterior a FlashAttention-2, rechaza y recomienda actualizar el stack antes de intentar la integración.

Salida: un plan de integración de una página con el modo, el delta de parámetros, el impacto en la caché KV, la confirmación de FlashAttention, el calendario de `lambda` y un panel de seguimiento de 3 métricas. Cierra con un párrafo "criterio de éxito" que nombre la cifra concreta de evaluación de contexto largo (delta en puntos porcentuales en RULER 64k o equivalente) que justificaría mantener DIFF V2 en la arquitectura frente a revertir.
