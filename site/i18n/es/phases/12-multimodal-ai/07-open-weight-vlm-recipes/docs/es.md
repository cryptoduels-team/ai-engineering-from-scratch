# Recetas de VLM de pesos abiertos: lo que realmente importa

> La literatura de VLM de pesos abiertos de 2024-2026 es un bosque de tablas de ablación. El MM1 de Apple probó 13 combinaciones de codificador de imagen, conector y mezcla de datos. El Molmo de Allen AI demostró que las descripciones humanas detalladas superan a la destilación de GPT-4V. Cambrian-1 ejecutó comparaciones de más de 20 codificadores. Idefics2 formalizó el espacio de diseño de cinco ejes. Prismatic VLMs comparó 27 recetas de entrenamiento en un benchmark controlado. De todo ese ruido, un conjunto pequeño de resultados se mantiene en todos los papers: el codificador de imagen importa más que la arquitectura del conector, la mezcla de datos importa más que cualquiera de los dos, y las descripciones humanas detalladas superan a los datos sintéticos destilados. Esta lección lee esas tablas para que tú no tengas que hacerlo.

**Tipo:** Aprender + práctica de laboratorio
**Lenguajes:** Python, TypeScript (stdlib, analizador de tablas de ablación + selector de recetas)
**Prerrequisitos:** Fase 12 · 05 (baseline de LLaVA)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Nombrar el espacio de diseño de VLM de cinco ejes: codificador de imagen, conector, LLM, mezcla de datos, plan de resolución.
- Leer una tabla de ablación de MM1 / Idefics2 / Cambrian-1 y predecir qué control mueve un benchmark dado.
- Elegir una receta (codificador, conector, datos, resolución) para un VLM nuevo dado un presupuesto de cómputo y una mezcla de tareas.
- Explicar por qué las descripciones humanas detalladas superan a la destilación de GPT-4V con el mismo número de tokens.

## El problema

Existen cientos de VLM de pesos abiertos. La mayor parte de la brecha entre "bueno" y "estado del arte" no es la arquitectura. Son los datos, el plan de resolución y la elección del codificador. Saber qué control girar primero cuando tu modelo rinde por debajo te ahorra un error de 5 millones de horas de GPU.

La ola de 2023 (LLaVA-1.5, InstructBLIP, MiniGPT-4) se entrenó con preentrenamiento de pares de descripciones + LLaVA-Instruct-150k. Buen baseline. Se quedó en torno al 35% en MMMU.

La ola de 2024 (MM1, Idefics2, Molmo, Cambrian-1, Prismatic VLMs) ejecutó ablaciones exhaustivas. Los resultados fueron sorprendentes y prácticos.

## El concepto

### El espacio de diseño de cinco ejes

Idefics2 (Laurençon et al., 2024) nombró los ejes:

1. Codificador de imagen. CLIP ViT-L/14, SigLIP SO400m/14, DINOv2 ViT-g/14, InternViT-6B. Los codificadores difieren en tamaño de parche, resolución y objetivo de preentrenamiento.
2. Conector. MLP (2-4 capas), Q-Former (32 queries + cross-attn), Perceiver Resampler (64 queries), C-Abstractor (convolucional + pooling bilineal).
3. Modelo de lenguaje. Llama-3 8B / 70B, Mistral 7B, Phi-3, Gemma-2, Qwen2.5. El tamaño del LLM es el costo de parámetros dominante.
4. Datos de entrenamiento. Pares de descripciones (CC3M, LAION), intercalados (OBELICS, MMC4), de instrucciones (LLaVA-Instruct, ShareGPT4V, PixMo, Cauldron).
5. Plan de resolución. Fijo 224/336/448, AnyRes, dinámico nativo. Con rampa durante el entrenamiento o constante.

Todo VLM de producción toma una decisión en cada eje. La mayor parte de la varianza en las puntuaciones de MMMU la explican los ejes 1, 4 y 5 — no qué conector elegiste.

### Eje 1: codificador > conector

La Sección 3.2 de MM1 mostró: cambiar de CLIP ViT-L/14 a SigLIP SO400m/14 añadió más de 3 puntos en MMMU. Cambiar el conector de MLP a Perceiver Resampler añadió menos de 1 punto. Idefics2 lo replicó: SigLIP > CLIP, Q-Former ≈ MLP ≈ Perceiver con el mismo número de tokens.

El "Cambrian Vision Encoders Match-Up" de Cambrian-1 (Tong et al., 2024) puso a prueba más de 20 codificadores en un benchmark centrado en visión (CV-Bench). La parte alta de la tabla es una mezcla de DINOv2 y SigLIP; CLIP está a mitad de la tabla; ImageBind y ViT-MAE quedan por debajo. La brecha de CLIP ViT-L a DINOv2 ViT-g/14 es de ~5-7 puntos en CV-Bench.

El codificador por defecto en 2026 para VLM abiertos es SigLIP 2 SO400m/14 para características semánticas + densas, a veces concatenado con características de DINOv2 ViT-g/14 (el "Spatial Vision Aggregator" de Cambrian hace esto).

### Eje 2: el diseño del conector apenas importa

MM1, Idefics2, Prismatic y MM-Interleaved llegaron todos a la misma conclusión: con un número fijo de tokens visuales, la arquitectura del conector casi no importa. Un MLP de 2 capas sobre parches con mean-pooling rinde a menos de 1 punto de un Q-Former de 32 queries con el mismo presupuesto de tokens.

Lo que importa es el número de tokens. Más tokens visuales = más cómputo del LLM = mejor rendimiento hasta cierto punto, luego rendimientos decrecientes. 64 tokens por imagen son muy pocos para OCR. 576-1024 tokens es el punto óptimo para la mayoría de los VLM abiertos. 2048+ ayuda únicamente con documentos y gráficos.

Q-Former vs MLP es una cuestión de costo, no de calidad: el Q-Former limita los tokens a 32-64 sin importar la resolución de la imagen; el MLP emite todos los tokens de parche. Para entradas de alta resolución, el Q-Former ahorra contexto del LLM; para baja resolución, la diferencia es ruido.

### Eje 3: el tamaño del LLM fija el techo

Duplicar el LLM de 7B a 13B añade de forma fiable 2-4 puntos en MMMU en todos los papers de VLM. A 70B saturas la mayoría de los benchmarks. El techo de razonamiento multimodal del VLM es el techo de razonamiento textual del LLM — el codificador visual solo puede alimentarlo, no razonar por él.

Por eso Qwen2.5-VL-72B y Claude Opus 4.7 arrasan en MMMU-Pro y ScreenSpot-Pro: el cerebro del lenguaje es enorme. Un VLM de 7B no puede sustituir a un VLM de 70B mediante un diseño de conector ingenioso.

### Eje 4: datos — las descripciones humanas detalladas superan a la destilación

Molmo + PixMo (Deitke et al., 2024) es el resultado de 2024 que todos deberían leer. Allen AI pidió a anotadores humanos que describieran imágenes en pases densos de voz a texto de 1-3 minutos, lo que produjo 712K imágenes con descripciones densas. Sin destilación de GPT-4V en ningún punto de los datos de entrenamiento.

Molmo-72B superó a Llama-3.2-90B-Vision en 11 de 11 benchmarks. El delta no es la arquitectura — es la calidad de las descripciones. Las descripciones humanas detalladas contienen 5-10x más información por imagen que las descripciones web cortas y se mantienen fieles a los hechos donde la destilación de GPT-4V alucina.

ShareGPT4V (Chen et al., 2023) y Cauldron (Idefics2) siguieron el mismo manual con descripciones mixtas de humanos + GPT-4V. La tendencia es clara: para la frontera de 2026, densidad de descripciones > cantidad de descripciones > conveniencia de la destilación.

### Eje 5: la resolución y su plan

Las ablaciones de Idefics2: 384 -> 448 añade 1-2 puntos. 448 -> 980 con división de imágenes (AnyRes) añade otros 3-5 en benchmarks de OCR. El entrenamiento con resolución constante se estanca en una precisión media; la rampa de resolución (empezar en 224, terminar en 448 o nativo) entrena más rápido y termina más alto.

Cambrian-1 probó el trade-off resolución vs tokens: con cómputo fijo, puedes tener más tokens a menor resolución o menos tokens a mayor resolución. La resolución alta gana para OCR; menos-resolución-más-tokens gana para comprensión general de escenas.

La receta de producción de 2026: entrenar la Etapa 1 a 384 fijo, la Etapa 2 con resolución dinámica hasta 1280 para tareas intensivas en OCR.

### La comparación controlada de Prismatic

Prismatic VLMs (Karamcheti et al., 2024) es el paper que controló todos los ejes. Mismo LLM de 13B, mismos datos de instrucciones, misma evaluación — solo un eje varía a la vez. Resultados:

- El número de tokens visuales por imagen explica ~60% de la varianza.
- La elección del codificador explica ~20%.
- La arquitectura del conector explica ~5%.
- Todo lo demás (mezcla de datos, scheduler, LR) el ~15% restante.

Es una descomposición aproximada, pero es la respuesta más limpia de la literatura a la pregunta "¿qué debería ablacionar primero?".

### Un selector para 2026

Dada la evidencia, la receta por defecto de VLM abierto para un proyecto nuevo en 2026:

- Codificador: SigLIP 2 SO400m/14 a resolución nativa con NaFlex, concatenado con DINOv2 ViT-g/14 para características densas si necesitas segmentación/grounding.
- Conector: MLP de 2 capas sobre tokens de parche. Descarta el Q-Former salvo que estés limitado por tokens.
- LLM: Qwen2.5 / Llama-3.1 / Gemma 2, 7B por costo, 70B por calidad, elegido según la latencia objetivo.
- Datos: PixMo + ShareGPT4V + Cauldron, complementados con datos de instrucciones específicos de la tarea.
- Resolución: dinámica (mínimo 256, máximo 1280 píxeles por lado largo).
- Plan: Etapa 1 de alineación (solo proyector), Etapa 2 de ajuste fino completo, Etapa 3 de ajuste fino específico de la tarea.

Cada uno de esos valores por defecto se remonta a una ablación medida en los papers citados al final de esta lección.

```figure
l5-vlm-recipe-knobs
```

## Úsalo

`code/main.py` es un analizador de tablas de ablación y un selector de recetas. Codifica las tablas de ablación de MM1 e Idefics2 (condensadas) y te permite consultar:

- "Dado un presupuesto X y una tarea Y, ¿qué receta gana?"
- "Si cambio SigLIP por CLIP en un Llama de 7B, ¿cuál es el delta esperado de MMMU?"
- "¿Qué eje debería ablacionar primero para obtener una respuesta con 80% de confianza?"

La salida es una lista de recetas ordenada con deltas esperados de benchmark y una recomendación de "ablacionar primero".

## Entrega

Esta lección produce `outputs/skill-vlm-recipe-picker.md`. Dada una mezcla de tareas objetivo, un presupuesto de cómputo y una latencia objetivo, emite una receta completa (codificador, conector, LLM, mezcla de datos, plan de resolución) con citas a la ablación que justifica cada elección. Evita que los ingenieros reinventen la tabla de ablación de Idefics2 cada vez que arranca un nuevo proyecto de VLM.

## Ejercicios

1. Lee la Sección 3.2 de MM1. Para un LLM de 2B fijo con un presupuesto de 50M de imágenes, ¿qué codificador gana? ¿La respuesta cambiaría con un LLM de 13B? ¿Por qué?

2. Cambrian-1 encuentra que concatenar DINOv2 + SigLIP supera a cualquiera de los dos por separado en benchmarks centrados en visión, pero no añade señal en MMMU. Predice qué benchmarks mejoran y cuáles se mantienen planos.

3. Tu objetivo es un agente de UI móvil sobre un LLM de 2B. Elige codificador, conector, resolución y mezcla de datos. Justifica cada elección con una tabla de ablación específica.

4. Molmo lanza modelos de 4B y 72B. El de 4B compite con VLM cerrados de 7B; el de 72B supera a Llama-3.2-90B-Vision en 11/11 benchmarks. ¿Qué te dice eso sobre la hipótesis de la meseta del tamaño del LLM?

5. Diseña una tabla de ablación para aislar la calidad de la mezcla de datos de la calidad del codificador en un VLM de 7B. ¿Cuántas ejecuciones de entrenamiento como mínimo? Propón las cuatro configuraciones de ejes.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Ablación | "Girar un solo control" | Entrenar varias ejecuciones que difieren exactamente en un eje del espacio de diseño, manteniendo todo lo demás constante |
| Conector | "Puente" / "proyector" | Módulo entrenable que mapea la salida del codificador de visión al espacio de tokens del LLM (MLP, Q-Former, Perceiver) |
| Descripción humana detallada | "Descripción densa" | Una descripción escrita por humanos de varias oraciones (típicamente 80-300 tokens), más rica que un texto alt de web |
| Destilación | "Descripciones de GPT-4V" | Datos de entrenamiento generados por un VLM propietario más fuerte; conveniente pero propenso a la alucinación heredada |
| AnyRes / resolución dinámica | "Ruta de alta resolución" | Estrategia para alimentar imágenes mayores que la resolución nativa del codificador mediante tiling o M-RoPE |
| Rampa de resolución | "Curriculum" | Plan de entrenamiento que empieza a baja resolución y va aumentando, acelerando el aprendizaje de la alineación |
| Benchmark centrado en visión | "CV-Bench / BLINK" | Evaluación que pone a prueba la percepción visual de grano fino en lugar del razonamiento dominado por lenguaje |
| PixMo | "Los datos de Molmo" | El dataset de Allen AI con 712K imágenes con descripciones densas; habla humana transcrita a descripciones densas |

## Lecturas complementarias

- [McKinzie et al. — MM1 (arXiv:2403.09611)](https://arxiv.org/abs/2403.09611)
- [Laurençon et al. — Idefics2 / What matters building VLMs (arXiv:2405.02246)](https://arxiv.org/abs/2405.02246)
- [Deitke et al. — Molmo and PixMo (arXiv:2409.17146)](https://arxiv.org/abs/2409.17146)
- [Tong et al. — Cambrian-1 (arXiv:2406.16860)](https://arxiv.org/abs/2406.16860)
- [Karamcheti et al. — Prismatic VLMs (arXiv:2402.07865)](https://arxiv.org/abs/2402.07865)