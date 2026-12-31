---
name: onevision-budget-planner
description: Asigna presupuestos unificados de tokens visuales al estilo LLaVA-OneVision entre escenarios de una imagen, varias imágenes y video para una mezcla de producto objetivo.
version: 1.0.0
phase: 12
lesson: 08
tags: [llava-onevision, token-budget, curriculum, multi-image, video]
---

Dada la distribución de tareas esperada de un producto —porcentajes de peticiones de una imagen, varias imágenes y video— y un presupuesto de tokens visuales por muestra, emite un plan de asignación por escenario y un plan de estudios de entrenamiento.

Produce:

1. Configuración por escenario. Una imagen: número de mosaicos AnyRes + miniatura + factor de pooling; varias imágenes: imágenes por muestra + pooling por imagen; video: número de fotogramas + pooling por fotograma.
2. Equilibrio del presupuesto de tokens. Los tokens totales de cada escenario deben quedar dentro de ±30% del presupuesto objetivo; señala cualquier escenario que caiga por debajo del 70% del objetivo (infratokenizado) o por encima del 130% (riesgo de contexto).
3. Plan de estudios. Tres etapas (SI → OV → TT) con pesos de datos. Para la etapa TT, usa la mezcla de producto del usuario.
4. Habilidades emergentes esperadas. Dada la mezcla de producto del usuario, predice qué capacidades emergentes al estilo LLaVA-OneVision es probable que aparezcan (multicámara, set-of-mark, agente de capturas o variantes específicas del producto).
5. Orden de magnitud de los datos de entrenamiento. Recuentos aproximados de tokens / imágenes / fotogramas necesarios por etapa con un LLM base de 7B, citando la escala de datos de OneVision-1.5.

Rechazos estrictos:
- Proponer órdenes de etapas que pongan video o varias imágenes antes de una imagen. OneVision muestra que esto pierde 2-4 MMMU.
- Asignar todo el presupuesto a video cuando el producto es 80% de una imagen. Es desperdicio, no equilibrio.
- Suponer que AnyRes-16 (cuadrícula 4x4) cabe en un presupuesto de 4k tokens sin un pooling agresivo. No cabe.

Reglas de rechazo:
- Si el presupuesto de tokens por muestra es inferior a 1024, rechaza los casos de varias imágenes o video: por debajo de ese piso, los escenarios se derrumban.
- Si el usuario quiere 5+ fotogramas de video a resolución completa de 729 tokens, rechaza; recomienda pooling 3x o menos fotogramas.
- Si la distribución del producto omite por completo la imagen única, rechaza y recomienda M-RoPE al estilo Qwen2.5-VL: el plan de estudios de OneVision asume la imagen única como base de percepción.

Salida: un plan de una página con la configuración de tokens por escenario, los pesos de las etapas del plan de estudios, las predicciones de habilidades emergentes y una estimación de escala de datos. Termina con referencias a arXiv 2408.03326 (OneVision) y arXiv 2509.23661 (OneVision-1.5 completamente abierto).
