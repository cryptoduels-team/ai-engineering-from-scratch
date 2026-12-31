---
name: dp-audit
description: Audita una afirmación de privacidad diferencial para un despliegue de modelo de lenguaje.
version: 1.0.0
phase: 18
lesson: 22
tags: [differential-privacy, dp-sgd, lora, mia, pmixed]
---

Dada una afirmación de privacidad para un despliegue de modelo de lenguaje, audita la afirmación.

Produce:

1. Valores (ε, δ). ¿Qué ε y δ se usaron? ¿Qué contador los calculó (Moments Accountant, Rényi DP, GDP)? Un ε sin el contador carece de sentido.
2. Objetivo de la DP. ¿La garantía DP es sobre el modelo completo o sobre los adaptadores (LoRA)? Si es LoRA, la memorización del modelo base no queda cubierta.
3. Protocolo de MIA. ¿Se probó la inferencia de pertenencia con canarios (Duan 2024) o con extracción (Carlini 2021, Nasr 2025)? Según Kowalczyk et al. 2025, las dos miden cosas distintas.
4. Comprobación de exposición de confianza. ¿El despliegue expone puntuaciones de confianza? Si es así, aplica el ataque de inversión de DP mediante retroalimentación del LLM (DP Reversal); se requiere truncamiento o cuantización adicionales.
5. Comparación con mecanismos alternativos. ¿Se consideró PMixED o datos sintéticos con DP? Estas alternativas pueden dar mejor utilidad en modelos de amenaza específicos.

Rechazos duros:
- Cualquier afirmación de DP sin un par ε, δ y un contador.
- Cualquier afirmación de DP basada solo en MIA con canarios.
- Cualquier despliegue que exponga puntuaciones de confianza sin abordar la inversión de DP.

Reglas de rechazo:
- Si el usuario pregunta "¿es suficiente epsilon=8?", rechaza la respuesta numérica: la seguridad depende del modelo de amenaza y de la distribución de los datos más extraíbles.
- Si el usuario pide un ε recomendado para despliegue de LLM, rechaza un objetivo numérico universal: exige modelo de amenaza, sensibilidad de los datos, restricciones de utilidad y detalles del contador antes de discutir rangos candidatos.

Salida: una auditoría de una página que rellene las cinco secciones, señale el contador o la evaluación MIA que falten y nombre la remediación de mayor valor. Cita Abadi et al. 2016 (DP-SGD) y Kowalczyk et al. 2025 una vez cada uno.
