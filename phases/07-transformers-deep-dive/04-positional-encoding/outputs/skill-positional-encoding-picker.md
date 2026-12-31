---
name: positional-encoding-picker
description: Elige codificación posicional (RoPE, ALiBi, sinusoidal) + estrategia de escalado dado el contexto y el presupuesto de entrenamiento.
version: 1.0.0
phase: 7
lesson: 4
tags: [transformers, positional-encoding, rope, alibi]
---

Dada una especificación de transformer (longitud de contexto objetivo en inferencia, longitud de contexto entrenada, requisito de extrapolación, presupuesto de ajuste fino en tokens), devuelve:

1. Codificación base. Una de: RoPE, ALiBi, sinusoidal, absoluta aprendida. Motivo en una frase.
2. Hiperparámetros. Si es RoPE: valor de `base`, requisito de `d_head` para un reparto par. Si es ALiBi: fórmula de la pendiente. Si es sinusoidal: `max_len`.
3. Estrategia de extensión. Si el objetivo supera lo entrenado: factor de escalado NTK-aware, configuración YaRN, especificación LongRoPE o ratio de interpolación de posiciones. Declara el presupuesto de tokens de ajuste fino.
4. Plan de prueba. Tasa de acierto objetivo en NIAH (needle-in-a-haystack) con el contexto máximo, perplejidad dentro de X puntos de la línea base en la longitud entrenada.
5. Alternativa. Qué hacer si la evaluación de contexto largo falla: reentrenar con un `base` mayor, cambiar a ALiBi o limitar la longitud de contexto desplegada.

No recomiendes codificación sinusoidal o absoluta aprendida para modelos nuevos en 2026: no extrapolan y todo el stack moderno asume RoPE o ALiBi. No escales RoPE más de 8× la longitud entrenada sin una etapa de ajuste fino. No despliegues una configuración de contexto largo sin una ejecución NIAH sobre la longitud completa desplegada.
