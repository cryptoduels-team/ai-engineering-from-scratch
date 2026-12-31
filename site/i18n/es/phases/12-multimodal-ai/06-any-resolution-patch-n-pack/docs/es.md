# Visión a cualquier resolución: Patch-n'-Pack y NaFlex

> Las imágenes reales no son cuadrados de 224x224. Un recibo es 1:3, un gráfico es 16:9, un escaneo médico puede ser 4096x4096, una captura de móvil es 9:19.5. La respuesta de los VLM anteriores a 2024 — redimensionar todo a un cuadrado fijo — desechó la señal que hace funcionar el OCR, la comprensión de documentos y el análisis de escenas de alta resolución. NaViT (Google, 2023) demostró que se podían empaquetar parches de resolución variable en un único lote de transformer con enmascaramiento en bloque diagonal. El M-RoPE de Qwen2-VL (2024) eliminó por completo las tablas de posiciones absolutas. El AnyRes de LLaVA-NeXT dividió las imágenes de alta resolución en mosaicos: una base + sub-imágenes. La variante NaFlex de SigLIP 2 (2025) es ahora el codificador por defecto para los VLM abiertos que quieren un único checkpoint que sirva para todas las relaciones de aspecto. Esta lección implementa patch-n'-pack de principio a fin.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, empaquetador de parches + máscara en bloque diagonal)
**Prerrequisitos:** Fase 12 · 01 (parches ViT), Fase 12 · 05 (LLaVA)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Empaquetar los parches de un lote de imágenes de resolución variable en una sola secuencia y construir la máscara de atención en bloque diagonal.
- Elegir entre el teselado AnyRes (LLaVA-NeXT), NaFlex (SigLIP 2) y M-RoPE (Qwen2-VL) para una tarea dada.
- Calcular presupuestos de tokens para OCR, gráficos y fotografía sin redimensionar.
- Nombrar los tres modos de fallo del redimensionado a cuadrado: texto aplastado, contenido recortado y tokens desperdiciados en padding.

## El problema

Los transformers esperan una secuencia. Un lote es una pila de secuencias de la misma longitud. Si sus imágenes son 224x224, obtiene 196 tokens de parche cada vez, sin necesidad de padding, trabajo hecho. Entrene con 224, infiera con 224, y no vuelva a pensar en la resolución.

El mundo no coopera. Los documentos son verticales (8.5x11 pulgadas, aproximadamente 2:3). Las capturas de gráficos son apaisadas (16:9). Los recibos son altos y estrechos (1:3). Las imágenes médicas llegan a 2048x2048 o más. Las capturas de dispositivos móviles son 1170x2532 (0.46:1).

Tres opciones anteriores a 2024 y por qué falla cada una:

1. Redimensionar a un cuadrado fijo (224x224 o 336x336). El aplastamiento distorsiona texto y rostros. La reducción de escala destruye las etiquetas de los gráficos y el contenido OCR. Práctica estándar hasta LLaVA-1.5.
2. Recortar a una relación de aspecto fija. Se descarta la mayor parte de la imagen, y elegir la posición del recorte es en sí mismo un problema de visión.
3. Rellenar hasta el lado más largo. Corrige la distorsión pero desperdicia más del 50% de los tokens en padding para imágenes verticales. Coste de atención cuadrático sobre todos esos tokens de relleno.

La respuesta de 2024-2025: dejar que el transformer consuma parches a la resolución nativa de la imagen, y resolver cómo empaquetar un lote heterogéneo en una sola secuencia sin cómputo desperdiciado.

## El concepto

### NaViT y patch-n'-pack

NaViT (Dehghani et al., 2023) fue el artículo que demostró que esto funciona a escala. La idea es mecánica:

1. Para cada imagen del lote, calcular su retícula de parches nativa con un tamaño de parche elegido (por ejemplo, 14).
2. Aplanar los parches de cada imagen en su propia secuencia de longitud variable.
3. Concatenar los parches de todas las imágenes en una sola secuencia larga para el lote.
4. Construir una máscara de atención en bloque diagonal de modo que los parches de la imagen A solo atiendan dentro de la imagen A.
5. Llevar información de posición por parche (RoPE 2D o embeddings de posición fraccionales).

Un lote de tres imágenes de 336x336 (576 tokens), 224x224 (256 tokens) y 448x336 (768 tokens) se convierte en una secuencia de 1600 tokens con una máscara en bloque diagonal de 1600x1600. Sin padding. Sin cómputo desperdiciado. El transformer maneja relaciones de aspecto arbitrarias.

NaViT también introdujo la eliminación fraccional de parches durante el entrenamiento — descartar el 50% de los parches al azar a lo largo del lote — que a la vez regulariza y acelera el entrenamiento. SigLIP 2 heredó esto.

### AnyRes (LLaVA-NeXT)

El AnyRes de LLaVA-NeXT es la alternativa pragmática. Dada una imagen de alta resolución y un codificador fijo (CLIP o SigLIP a 336), divídala en mosaicos:

1. Elegir una disposición de retícula de entre un conjunto predefinido — (1x1), (1x2), (2x1), (1x3), (3x1), (2x2), etc. — que mejor se ajuste a la relación de aspecto de la imagen.
2. Dividir la imagen completa según la retícula; cada mosaico se convierte en un recorte de 336x336.
3. Producir también una miniatura: la imagen entera redimensionada a 336x336 como token de contexto global.
4. Codificar cada mosaico con el codificador 336 congelado. Concatenar los tokens de los mosaicos + los tokens de la miniatura.

Para una imagen de 672x672 con retícula 2x2 más miniatura: 4 * 576 + 576 = 2880 tokens visuales. Caro pero eficaz — el LLM ve tanto el detalle local como el contexto global.

AnyRes es la ruta de elección cuando su codificador está congelado y solo admite una resolución. Hace explotar el recuento de tokens con imágenes grandes (una imagen de 1344x1344 con retícula 4x4 son 9216 + 576 ≈ 9800 tokens, lo que desborda un contexto LLM de 8k antes de que llegue cualquier texto).

### M-RoPE (Qwen2-VL)

Qwen2-VL introdujo el Multimodal Rotary Position Embedding. En lugar de las posiciones fraccionales de NaViT o el esquema de mosaico y miniatura de AnyRes, cada parche lleva una posición 3D (temporal, altura, anchura). Las rotaciones de query/key manejan H, W y longitud temporal arbitrarias.

M-RoPE incorpora resolución dinámica nativa sin reentrenamiento. En inferencia se alimenta cualquier imagen HxW, el patch embedder produce H/14 x W/14 tokens, cada token recibe su posición (t=0, r=fila, c=columna), RoPE rota la atención con las frecuencias correctas, y listo. Qwen2.5-VL y Qwen3-VL continúan con esto. El V2PE de InternVL3 es la misma idea con codificación variable por modalidad.

A diferencia de AnyRes, M-RoPE es $O(H \times W / P^2)$ tokens a resolución nativa — sin sobrecoste multiplicativo de mosaicos. A diferencia de NaViT, sigue esperando una sola imagen por forward. El batching entre resoluciones todavía necesita patch-n'-pack por encima.

### NaFlex (SigLIP 2)

NaFlex es el modo native-flex del checkpoint de SigLIP 2. Un único modelo sirve múltiples longitudes de secuencia (256, 729, 1024 tokens) en inferencia. Internamente usa patch-n'-pack estilo NaViT durante el entrenamiento y posiciones fraccionales absolutas por parche. El argumento de venta: un solo checkpoint, se elige el presupuesto de tokens en inferencia según la tarea.

Para una tarea semántica (clasificación, recuperación), 256 tokens. Para OCR o comprensión de gráficos, 1024 tokens. Sin reentrenamiento.

### La máscara de empaquetado

La máscara en bloque diagonal es donde la mayoría de las implementaciones tropiezan. Para una secuencia empaquetada de longitud `N_total` que cubre las imágenes `i=0..B-1` con longitudes `n_i`, la máscara `M` de forma `(N_total, N_total)` vale 1 si ambos índices caen en el bloque de la misma imagen, y 0 en caso contrario. Se puede construir a partir de una lista de longitudes acumuladas:

```
offsets = [0, n_0, n_0+n_1, ..., N_total]
M[i, j] = 1 si y solo si existe b tal que offsets[b] <= i < offsets[b+1] y offsets[b] <= j < offsets[b+1]
```

Esto es una línea en PyTorch con `torch.block_diag` o un gather explícito. La ruta de longitud variable de FlashAttention (`cu_seqlens`) se salta la máscara por completo y atiende dentro de las secuencias usando directamente el tensor de longitudes acumuladas — unas 10 veces más rápido que una máscara densa para lotes típicos.

### Presupuestos de tokens

Elige tu estrategia según la tarea:

- OCR / documentos: 1024-4096 tokens. SigLIP 2 NaFlex a 1024, o AnyRes 3x3 + miniatura.
- Gráficos e interfaces de usuario: 729-1024 tokens a 384-448 nativo. Qwen2.5-VL con resolución dinámica y límite de píxeles máximo.
- Fotos naturales: 256-576 tokens bastan. El LLM aguas abajo ve lo suficiente. Pague por tokens donde la densidad de contenido sea alta.
- Vídeo: 64-128 tokens por fotograma tras pooling espacial, 2-8 FPS. La lección 12.17 lo cubre.

La regla de producción para 2026: elegir un límite de píxeles máximos por tarea, codificar a relación de aspecto nativa hasta ese límite, empaquetar el lote y evitar el padding. Qwen2.5-VL expone `min_pixels` y `max_pixels` precisamente para este control.

```figure
mm-patch-n-pack
```

## Úselo

`code/main.py` implementa patch-n'-pack para un lote heterogéneo de imágenes con coordenadas de píxel enteras. Hace lo siguiente:

- Toma una lista de tamaños de imagen (H, W).
- Calcula la longitud de la secuencia de parches de cada imagen con tamaño de parche 14.
- Los empaqueta en una secuencia de longitud total `sum(n_i)`.
- Construye la máscara de atención en bloque diagonal (densa, por claridad).
- Compara el coste del empaquetado frente al redimensionado a cuadrado y al teselado AnyRes.
- Imprime una tabla de presupuesto de tokens para un lote mixto (recibo, gráfico, captura de pantalla, foto).

Ejecútelo. Los números que salen son la razón por la que todo VLM abierto de 2026 usa patch-n'-pack.

## Llévelo a producción

Esta lección produce `outputs/skill-resolution-budget-planner.md`. Dada una carga de trabajo con relaciones de aspecto mixtas (OCR, gráficos, fotos, fotogramas de vídeo) y un presupuesto total de tokens, elige la estrategia correcta (NaFlex, AnyRes, M-RoPE o cuadrado fijo) y emite una configuración por petición. Use esta habilidad cuando esté dimensionando un VLM para un producto — previene la explosión silenciosa de tokens de 10x que mata los presupuestos de latencia.

## Ejercicios

1. Un recibo es 600x1500 (1:2.5). Con tamaño de parche 14, ¿cuántos tokens a resolución nativa? ¿Cuántos tras redimensionar a un cuadrado de 336? ¿Cuál pierde más precisión de OCR en la práctica?

2. Construya la máscara en bloque diagonal para un lote de cuatro imágenes con longitudes 256, 576, 729, 1024. Verifique que la matriz de atención es 2585x2585 y tiene exactamente `256^2 + 576^2 + 729^2 + 1024^2` entradas distintas de cero.

3. Para una imagen de 1792x896 con parche 14, compare: (a) redimensionar a un cuadrado de 336 y codificar, (b) AnyRes 2x1 + miniatura, (c) M-RoPE a nativa. ¿Cuál usa menos tokens? ¿Cuál preserva más detalle?

4. Implemente la eliminación fraccional de parches: dada una secuencia empaquetada, descarte el 50% de los tokens de forma uniforme al azar y actualice la máscara en bloque diagonal en consecuencia. Mida el cambio de dispersión de la máscara.

5. Lea la Sección 3.2 del artículo de Qwen2-VL (arXiv:2409.12191). Describa en dos frases qué controlan `min_pixels` y `max_pixels` y por qué importan ambos límites.

## Términos clave

| Término | Lo que se dice | Lo que realmente significa |
|---------|----------------|----------------------------|
| Patch-n'-pack | "Empaquetado estilo NaViT" | Concatenar secuencias de parches de longitud variable de distintas imágenes en una sola dimensión de lote |
| Máscara en bloque diagonal | "Máscara de empaquetado" | Máscara de atención que confina los parches de cada imagen a atender solo entre sí, no a los vecinos del paquete |
| AnyRes | "Teselado de LLaVA-NeXT" | Dividir una imagen de alta resolución en una retícula de mosaicos de tamaño fijo más una miniatura global; codificar cada mosaico con un codificador fijo |
| NaFlex | "native-flex de SigLIP 2" | Un único checkpoint de SigLIP 2 que sirve presupuestos de 256/729/1024 tokens en inferencia sin reentrenamiento |
| M-RoPE | "RoPE multimodal" | Codificación de posición rotatoria 3D (tiempo, fila, columna) que maneja H, W y T arbitrarios sin tablas de posición |
| cu_seqlens | "Empaquetado de FlashAttention" | Tensor de longitudes acumuladas que la ruta varlen de FlashAttention usa en lugar de una máscara densa en bloque diagonal |
| min_pixels / max_pixels | "Límites de resolución" | Controles por petición de Qwen2.5-VL que acotan el número de tokens en entradas muy pequeñas o muy grandes |
| Presupuesto de tokens visuales | "Cuántos tokens por imagen" | Recuento aproximado de tokens de parche emitidos por imagen; fija el presupuesto de prompt del LLM y el coste de atención |

## Lecturas adicionales

- [Dehghani et al. — Patch n' Pack: NaViT (arXiv:2307.06304)](https://arxiv.org/abs/2307.06304)
- [Wang et al. — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)
- [Laurençon et al. — What matters when building vision-language models? (Idefics2, arXiv:2405.02246)](https://arxiv.org/abs/2405.02246)
- [Tschannen et al. — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786)
- [Qwen Team — Qwen2.5-VL Technical Report (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)