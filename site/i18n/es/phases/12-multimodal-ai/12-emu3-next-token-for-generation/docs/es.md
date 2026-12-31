# Emu3: Predicción del siguiente token para generación de imágenes y vídeo

> Emu3 de BAAI (Wang et al., septiembre de 2024) es el resultado de 2024 que debería haber puesto fin al debate difusión vs. autoregresión. Un único transformer decoder-only estilo Llama, entrenado solo con el objetivo de predicción del siguiente token, sobre un vocabulario unificado de texto + tokens de imagen VQ + tokens de vídeo VQ 3D, supera a SDXL en generación de imágenes y a LLaVA-1.6 en percepción. Sin pérdida CLIP. Sin schedule de difusión. La classifier-free guidance se usa en inferencia para la calidad, pero el objetivo central de entrenamiento es la predicción del siguiente token con teacher forcing. Publicado en Nature. Esta lección examina la tesis de Emu3 — por qué un mejor tokenizador más escala es todo lo que necesitas — y la contrasta con los enfoques de difusión.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, matemáticas del tokenizador de vídeo 3D + esqueleto de sampler autoregresivo)
**Prerrequisitos:** Fase 12 · 11 (Chameleon)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Explicar por qué el objetivo de predicción del siguiente token con una sola pérdida de Emu3 funciona a pesar de la suposición, vigente durante mucho tiempo, de que se requiere difusión para lograr calidad de imagen.
- Describir el tokenizador de vídeo 3D: cómo es un codebook VQ espaciotemporal y por qué los parches abarcan tiempo.
- Comparar Emu3 vs Stable Diffusion XL en (cómputo de entrenamiento, costo de inferencia, techo de calidad).
- Nombrar los tres roles que desempeña el mismo modelo Emu3: Emu3-Gen (generación de imágenes), Emu3-Chat (percepción), Emu3-Stage2 (generación de vídeo).

## El problema

La sabiduría convencional hasta 2024: la generación de imágenes necesita difusión. El argumento: los tokens discretos de imagen pierden demasiada información para reconstruir el detalle, y el muestreo autoregresivo acumula error a lo largo de miles de tokens. Stable Diffusion, DALL-E 3, Imagen y Midjourney usan todos alguna forma de difusión. Chameleon (Lección 12.11) refutó parcialmente esto a pequeña escala, pero no igualó a SDXL en calidad.

Emu3 atacó el argumento de frente. La afirmación: mejor tokenizador visual + suficiente escala + pérdida de siguiente token = generación de imágenes que supera a la difusión, en el mismo modelo que también hace percepción.

La apuesta fue polémica cuando se publicó. Dos años después, la familia de generación unificada de código abierto (Emu3, Show-o, Janus-Pro, Transfusion) es el camino por defecto para la investigación; los modelos frontera de producción parecen usar alguna variante.

## El concepto

### El tokenizador de Emu3

El ingrediente clave es el tokenizador visual. Emu3 entrena un tokenizador propio de la clase IBQ (Inverse Bottleneck Quantizer, familia SBER-MoVQGAN) con una reducción de resolución de 8x8 por token. Una imagen de 512x512 se convierte en 64x64 = 4096 tokens con un codebook de tamaño 32768.

Esto supera los 1024 tokens por 512x512 de Chameleon con K=8192 en ambos ejes: el cuádruple de tokens y un codebook cuatro veces mayor. La capacidad adicional compra calidad de reconstrucción. La métrica clave: PSNR de reconstrucción de 30,5 dB, competitivo con el espacio latente continuo de Stable Diffusion a 32 dB.

Para vídeo: un tokenizador VQ 3D codifica un parche espaciotemporal (4 fotogramas x 8x8 píxeles) en un solo entero. Un clip de 4 s a 8 FPS tiene 32 fotogramas; a 256x256 con reducción espacial 8x y temporal 4x, el número de tokens es (256/8) * (256/8) * (32/4) = 32 * 32 * 8 = 8192 tokens.

La calidad del tokenizador marca el techo. La contribución de Emu3 es, en parte, "entrenamos un tokenizador muy bueno".

### Entrenamiento con una sola pérdida

Emu3 usa un solo objetivo: predicción del siguiente token sobre un vocabulario compartido entre tokens de texto, tokens de imagen 2D y tokens de vídeo 3D. Los pesos se multiplican por factores específicos de cada modalidad durante el entrenamiento para equilibrar la contribución, pero la función de pérdida es idéntica.

Entrenar con una mezcla de:
- Generación de imágenes: `<text caption> <image> image_tokens </image>`
- Percepción de imágenes: `<image> image_tokens </image> <question> text_tokens`
- Generación de vídeo: `<text caption> <video> video_tokens </video>`
- Percepción de vídeo: análoga.
- Solo texto: NTP estándar.

El modelo aprende de la distribución de datos cuándo emitir tokens de imagen frente a tokens de texto. La generación emerge del modelo prediciendo tokens de imagen tras la etiqueta `<image>`.

### Classifier-free guidance y temperatura

La generación autoregresiva de imágenes mejora mucho con classifier-free guidance (CFG) en inferencia. Emu3 la usa: generar dos veces, una con el caption completo y otra con un caption vacío, y mezclar los logits con un peso de guidance (típicamente 3,0-7,0). Es el mismo truco de CFG que emplea la difusión, tomado prestado para el entorno autoregresivo.

La temperatura importa: demasiado alta, artefactos; demasiado baja, colapso de modos. La temperatura recomendada por Emu3 es 1,0 para percepción y 0,8 para generación de imágenes.

### Tres roles, un modelo

Emu3 se distribuye como tres APIs funcionalmente distintas pero con un único conjunto de pesos subyacente:

- Emu3-Gen. Generación de imágenes. Entrada texto, salida tokens de imagen.
- Emu3-Chat. VQA y captioning. Entrada imagen (tokens), salida texto.
- Emu3-Stage2. Generación de vídeo y VQA de vídeo. Entrada texto o vídeo, salida texto o vídeo.

Sin cabezas específicas de tarea. Solo distintas plantillas de prompt. El mismo checkpoint.

### Benchmarks

Del paper de Emu3 (septiembre de 2024):

- Generación de imágenes: supera a SDXL en MJHQ-30K FID (5,4 vs 5,6), GenEval global (0,54 vs 0,55 — empate estadístico) y a la par en el compuesto de Deep-Eval.
- Percepción de imágenes: por detrás de LLaVA-1.6 en VQAv2 (75,1 vs 81,8) y MMMU (31,6 vs 35,1), pero por delante en SEED-Bench, OCRBench y ChartQA.
- Generación de vídeo: calidad de clips de 4 segundos con un FVD competitivo frente a los modelos de la era Sora evaluados públicamente.

Los números no siempre ganan — Emu3 intercambia un punto aquí por un punto allá — pero la afirmación "la predicción del siguiente token es todo lo que necesitas" es defendible en todas las modalidades.

### Costo de cómputo

Emu3 es un modelo de 8B parámetros. El paper no publica un total de horas de GPU; como referencia de escala, el preentrenamiento de Llama-2-7B usó unas 184k horas de GPU A100, aproximadamente 21 años de GPU. Modelos de difusión como Stable Diffusion 3 entrenan con presupuestos similares, pero necesitan codificadores de texto separados y pipelines más complejos.

En inferencia, Emu3 es más lento que SDXL por imagen: 4096 tokens de imagen a 30 tok/s son ~2 minutos por imagen de 512x512, frente a 2-5 segundos de SDXL. El speculative decoding y la optimización del KV-cache reducen la brecha, pero no la cierran. La generación de imágenes autoregresiva es intensiva en cómputo; este es el trade-off permanente.

### Por qué importa

La contribución profunda de Emu3 es conceptual. Si la predicción del siguiente token escala hasta igualar la difusión en generación de imágenes, el camino del modelo unificado (una pérdida, un backbone, cualquier modalidad) es viable. Los modelos futuros no necesitan codificadores de texto aparte, schedulers de difusión aparte ni VAEs aparte. Un transformer, un tokenizador por modalidad, escala.

Show-o, Janus-Pro e InternVL-U se apoyan en esta tesis o la desafían. Los laboratorios chinos (BAAI, DeepSeek) publican con más agresividad en esta dirección que los laboratorios de EE. UU. hasta 2025.

```figure
l5-emu3-next-token
```

## Úsalo

`code/main.py` construye dos piezas de juguete:

- Una calculadora de conteo de tokens para tokenizador VQ 2D vs 3D: dadas (resolución, parche, clip_length, FPS), calcula los conteos de tokens para imagen frente a vídeo.
- Un sampler autoregresivo de tokens de imagen con classifier-free guidance a temperatura dada.

La implementación de CFG sigue la receta de Emu3 — mezclar logits condicionales e incondicionales con un peso de guidance.

## Lánzalo

Esta lección produce `outputs/skill-token-gen-cost-analyzer.md`. Dada una especificación de producto de generación (imagen o vídeo, resolución objetivo, nivel de calidad, presupuesto de latencia), calcula los conteos de tokens, el costo de inferencia y elige familia Emu3 vs difusión.

## Ejercicios

1. Emu3 produce 4096 tokens por imagen de 512x512 con reducción 8x8. Calcula el equivalente para 1024x1024 y 2048x2048. ¿Qué ocurre con la latencia de inferencia?

2. Lee la Sección 3.3 de Emu3 sobre el tokenizador de vídeo. Describe la forma del parche VQ 3D y por qué abarca 4 fotogramas x 8x8 píxeles en lugar de un solo fotograma.

3. Peso de classifier-free guidance de 5,0 frente a 3,0: ¿qué efecto visual? Traza las matemáticas en `code/main.py`.

4. Calcula los FLOPs de entrenamiento de Emu3 (8B) asumiendo 300B tokens y compáralos con los de Stable Diffusion 3. ¿Cuál fue más caro de entrenar?

5. Emu3 supera a SDXL en FID, pero no en VQAv2 frente a VLMs especializados. Explica por qué el enfoque de pérdida unificada muestra fortalezas distintas frente a los especialistas en diferentes benchmarks.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Predicción del siguiente token | "NTP" | Pérdida autoregresiva estándar: predecir token[i+1] dado token[0..i]; funciona para cualquier modalidad cuando está tokenizada |
| Tokenizador IBQ | "Inverse bottleneck quantizer" | Una clase de VQ-VAE con codebooks más grandes (32768+) y mejor reconstrucción que el de Chameleon |
| VQ 3D | "Cuantizador espaciotemporal" | Codebook indexado por (tiempo, fila, columna); un token cubre 4 fotogramas x 8x8 píxeles |
| Classifier-free guidance | "CFG" | Mezclar logits condicionales e incondicionales con un peso gamma; mejora la calidad de la imagen en inferencia |
| Vocabulario unificado | "tokens compartidos" | Texto + imagen + vídeo provienen todos del mismo espacio de enteros; el modelo predice la modalidad que sigue |
| MJHQ-30K | "benchmark de generación de imágenes" | Benchmark de calidad tipo Midjourney con 30k prompts; Emu3 reporta FID aquí |

## Lecturas adicionales

- [Wang et al. — Emu3: Next-Token Prediction is All You Need (arXiv:2409.18869)](https://arxiv.org/abs/2409.18869)
- [Sun et al. — Emu: Generative Pretraining in Multimodality (arXiv:2307.05222)](https://arxiv.org/abs/2307.05222)
- [Liu et al. — LWM (arXiv:2402.08268)](https://arxiv.org/abs/2402.08268)
- [Yu et al. — MAGVIT-v2 (arXiv:2310.05737)](https://arxiv.org/abs/2310.05737)
- [Tian et al. — VAR (arXiv:2404.02905)](https://arxiv.org/abs/2404.02905)