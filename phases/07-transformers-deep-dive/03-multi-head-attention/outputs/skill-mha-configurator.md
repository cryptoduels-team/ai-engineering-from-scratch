---
name: mha-configurator
description: Recomienda número de cabezas, número de cabezas KV y estrategia de proyección (MHA / MQA / GQA / MLA) para un transformer nuevo.
version: 1.0.0
phase: 7
lesson: 3
tags: [transformers, attention, mha, gqa]
---

Dada una especificación de transformer (presupuesto de parámetros, tamaño oculto `d_model`, longitud de contexto objetivo, memoria del dispositivo de inferencia, prioridad entrenamiento frente a inferencia), devuelve:

1. Variante de proyección. Una de: MHA, GQA, MQA, MLA. Motivo en una frase ligado a las restricciones de la caché KV.
2. Geometría de cabezas. `n_heads`, `n_kv_heads`, `d_head`. Los valores deben cumplir `d_model = n_heads * d_head` y `n_heads % n_kv_heads == 0`.
3. Estimación de la caché KV. Bytes por token y capa (fp16) para la variante elegida en la longitud de contexto objetivo. Marca si un lote supera la memoria del dispositivo objetivo.
4. Inicialización. Escala Xavier / Kaiming para las matrices Q, K, V y O. Indica si se incluyen términos de sesgo (la mayoría de los modelos de 2026 los eliminan).
5. Gancho de testeabilidad. Una única tarea sintética (p. ej. el patrón de cabeza de inducción `A B A ? → B`) que una versión entrenada de dos capas con esta configuración debería resolver con ≥95 %.

No recomiendes `d_head < 32`: la dinámica de la atención se rompe. No recomiendes MHA con `n_heads > 16` para contextos de más de 32K sin calcular explícitamente la caché KV y sugerir GQA o MLA en su lugar. No sugieras MLA para modelos de menos de 1000 millones de parámetros salvo que el usuario lo esté midiendo explícitamente.
