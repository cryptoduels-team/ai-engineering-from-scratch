# Vision Transformers y la primitiva de tokens de parche

> Antes de cualquier cosa multimodal, una imagen tiene que convertirse en una secuencia de tokens que un transformer pueda digerir. El artículo de ViT de 2020 respondió a esto con parches de 16x16 píxeles, una proyección lineal y un embedding de posición. Cinco años después, todos los modelos frontera de 2026 (Claude Opus 4.7 con 2576px nativos, Gemini 3.1 Pro, Qwen3.5-Omni) siguen empezando así — el codificador cambió de ViT a DINOv2 a SigLIP 2, se añadieron register tokens, el esquema posicional pasó a ser 2D-RoPE, pero la primitiva se mantuvo. Esta lección recorre el pipeline de tokens de parche de principio a fin y lo construye en Python de stdlib para que el resto de la Fase 12 tenga un modelo mental concreto de los "tokens visuales."

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, tokenizador de parches + calculadora de geometría)
**Prerrequisitos:** Fase 7 (Transformers), Fase 4 (Visión por computadora)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Convertir una imagen HxWx3 en una secuencia de tokens de parche con la codificación posicional correcta.
- Calcular longitud de secuencia, número de parámetros y FLOPs para un ViT de (tamaño de parche, resolución, dim oculta, profundidad) dados.
- Nombrar las tres mejoras que llevaron al ViT de la investigación de 2020 a la producción de 2026: preentrenamiento autosupervisado (DINO / MAE), register tokens y empaquetado a resolución nativa.
- Elegir entre CLS pooling, mean pooling y register tokens para una tarea downstream.

## El problema

Los transformers operan sobre secuencias de vectores. El texto ya es una secuencia (bytes o tokens). Una imagen es una cuadrícula 2D de píxeles con tres canales de color — no una secuencia. Si aplanas cada píxel, una imagen RGB de 224x224 se convierte en 150,528 tokens, y la self-attention a esa longitud es inviable (cuadrática en la longitud de la secuencia).

Los enfoques anteriores a 2020 acoplaban un extractor de características CNN al frente: ResNet produce un mapa de características de 7x7 con vectores de 2048 dimensiones, y esos 49 tokens se alimentan a un transformer. Funciona, pero hereda los sesgos de la CNN (equivarianza traslacional, campos receptivos locales) y pierde el apetito del transformer por la escala.

Dosovitskiy et al. (2020) plantearon la pregunta sin rodeos: ¿y si nos saltamos la CNN? Dividir la imagen en parches de tamaño fijo (digamos 16x16 píxeles), proyectar linealmente cada parche a un vector, añadir un embedding posicional y alimentar la secuencia a un transformer vanilla. En su momento fue herejía — visión sin convoluciones. Con suficientes datos (JFT-300M, luego LAION) superó a ResNet en ImageNet y siguió mejorando.

Para 2026 la primitiva ViT es la base incuestionada. La vision tower de cada VLM de pesos abiertos es algún descendiente (DINOv2, SigLIP 2, CLIP, EVA, InternViT). La pregunta ya no es "¿deberíamos usar parches?" sino "qué tamaño de parche, qué esquema de resoluciones, qué objetivo de preentrenamiento, qué codificación posicional."

## El concepto

### Parches como tokens

Dada una imagen `x` de forma `(H, W, 3)` y un tamaño de parche `P`, divides la imagen en una cuadrícula de `(H/P) x (W/P)` parches sin superposición. Cada parche es un cubo de píxeles `P x P x 3`. Aplana cada cubo a un vector `3 P^2`. Aplica una proyección lineal compartida `W_E` de forma `(3 P^2, D)` para mapear cada parche a la dimensión oculta `D` del modelo.

Para la configuración canónica ViT-B/16:
- Resolución 224, tamaño de parche 16 → cuadrícula 14x14 → 196 tokens de parche.
- Cada parche son `16 x 16 x 3 = 768` valores de píxel, proyectados a `D = 768`.
- Añade un token `[CLS]` aprendible → longitud de secuencia 197.

La proyección de parche es matemáticamente idéntica a una convolución 2D con tamaño de kernel `P`, stride `P` y `D` canales de salida. Así lo implementa en realidad el código de producción — `nn.Conv2d(3, D, kernel_size=P, stride=P)`. El encuadre de "proyección lineal" es conceptual; el encuadre de kernel es eficiente.

### Embeddings posicionales

Los parches no tienen orden inherente — el transformer los ve como una bolsa. Los primeros ViT añadían un embedding posicional 1D aprendible (un vector de 768 dimensiones por posición, 197 en total). Funciona, pero ata al modelo a la resolución de entrenamiento: en inferencia tienes que interpolar la tabla de posiciones si cambias la cuadrícula.

Los backbones de visión modernos usan 2D-RoPE (la M-RoPE de Qwen2-VL, la opción por defecto de SigLIP 2) o posiciones 2D factorizadas. 2D-RoPE rota los vectores de query y key según el índice (fila, columna) del parche, de modo que el modelo infiere la posición 2D relativa a partir del ángulo de rotación. Sin tabla de posiciones. El modelo maneja tamaños de cuadrícula arbitrarios en inferencia.

### Token CLS, salida pooled y register tokens

¿Cuál es la representación a nivel de imagen? Conviven tres opciones:

1. Token `[CLS]`. Antepón un vector aprendible a la secuencia de parches. Tras todos los bloques transformer, el estado oculto del token CLS es la representación de la imagen. Heredado de BERT. Usado por el ViT original y por CLIP.
2. Mean pool. Promedia los estados ocultos de salida de los tokens de parche. Usado por SigLIP, DINOv2 y la mayoría de los VLM modernos.
3. Register tokens. Darcet et al. (2023) observaron que los ViT entrenados sin un token sink explícito desarrollan parches "artefacto" de norma alta que secuestran la self-attention. Añadir 4–16 register tokens aprendibles absorbe esta carga y mejora la calidad de la predicción densa (segmentación, profundidad). Tanto DINOv2 como SigLIP 2 vienen con registers.

La elección importa para las tareas downstream. CLS es adecuado para clasificación. Para los VLM que alimentan tokens de parche a un LLM, te saltas el pooling por completo — cada parche se convierte en un token de entrada del LLM. Los registers se descartan antes de la entrega (son andamiaje, no contenido).

### Preentrenamiento: supervisado, contrastivo, enmascarado, autodestilado

El ViT de 2020 se preentrenó con clasificación supervisada sobre JFT-300M. Rápidamente suplantado por:

- CLIP (2021): imagen-texto contrastivo sobre 400 millones de pares. Lección 12.02.
- MAE (2021, He et al.): enmascara 75% de los parches, reconstruye píxeles. Autosupervisado, funciona con imágenes puras.
- DINO (2021) / DINOv2 (2023): autodestilación estudiante-profesor, sin etiquetas ni captions. El DINOv2 ViT-g/14 de 2023 es el backbone puramente visual más fuerte y la opción por defecto para los casos de uso de "características densas".
- SigLIP / SigLIP 2 (2023, 2025): CLIP con una pérdida sigmoide y NaFlex para la relación de aspecto nativa. La vision tower dominante en los VLM abiertos de 2026 (Qwen, Idefics2, LLaVA-OneVision).

Tu elección de preentrenamiento determina para qué sirve el backbone: CLIP/SigLIP para emparejamiento semántico con texto, DINOv2 para características visuales densas, MAE como punto de partida para el finetuning downstream.

### Leyes de escalado

El escalado de ViT (Zhai et al. 2022) estableció que la calidad de un ViT obedece leyes predecibles respecto al tamaño del modelo, el tamaño de los datos y el cómputo. A cómputo fijo:
- Modelo más grande + más datos → mejor calidad.
- El tamaño de parche es una palanca entre longitud de secuencia y fidelidad. El parche 14 (típico de DINOv2/SigLIP SO400m) da más tokens por imagen que el parche 16; mejor para OCR y tareas densas, peor para la velocidad.
- La resolución es la otra gran palanca. Ir de 224 a 384 a 512 casi siempre ayuda, a costo cuadrático en FLOPs.

ViT-g/14 (1000 millones de parámetros, parche 14, resolución 224 → 256 tokens) y SigLIP SO400m/14 (400 millones de parámetros, parche 14) son los dos codificadores de caballo de batalla para los VLM abiertos de 2026.

### Número de parámetros de un ViT

El cálculo completo está en `code/main.py`. Para ViT-B/16 a 224:

```
patch_embed = 3 * 16 * 16 * 768 + 768  =  591k
cls + pos    = 768 + 197 * 768          =  152k
block        = 4 * 768^2 (QKVO) + 2 * 4 * 768^2 (MLP) + 2 * 2*768 (LN)
             = 12 * 768^2 + 3k          =  7.1M
12 blocks    = 85M
final LN    = 1.5k
total       ≈ 86M
```

Haz una estimación aproximada de cualquier ViT de esta manera antes de cargar el checkpoint. El tamaño del backbone establece tu límite inferior de VRAM en cualquier VLM downstream.

### Configuración de producción de 2026

El codificador con el que vienen la mayoría de los VLM abiertos en 2026 es SigLIP 2 SO400m/14 a resolución nativa (NaFlex). Tiene:
- 400 millones de parámetros.
- Tamaño de parche 14, resolución por defecto 384 → 729 tokens de parche por imagen.
- Mean pool para tareas a nivel de imagen; los 729 parches fluyen al LLM para VQA.
- 4 register tokens, descartados antes de la entrega al LLM.
- 2D-RoPE con escalado a nivel de imagen para la relación de aspecto nativa.

Cada decisión de esa configuración se remonta a un artículo que puedes leer.

```figure
image-patch-tokens
```

## Úsalo

`code/main.py` es un tokenizador de parches y una calculadora de geometría. Recibe (imagen H, W, parche P, dim oculta D, profundidad L) y reporta:

- Forma de la cuadrícula y longitud de secuencia tras el parcheado.
- Secuencia de tokens para una imagen de juguete sintética de 8x8 píxeles (recorrido por la ruta de aplanar + proyectar).
- Número de parámetros desglosado por patch embed, position embed, bloques transformer y head.
- FLOPs por forward pass a la resolución objetivo.
- Una tabla comparativa entre ViT-B/16 @ 224, ViT-L/14 @ 336, DINOv2 ViT-g/14 @ 224 y SigLIP SO400m/14 @ 384.

Ejecútalo. Coteja los recuentos de parámetros con los números publicados. Juega con el tamaño de parche y la resolución para sentir el costo en número de tokens.

## Entrégalo

Esta lección produce `outputs/skill-patch-geometry-reader.md`. Dada una configuración de ViT (tamaño de parche, resolución, dim oculta, profundidad), produce un recuento de tokens, un recuento de parámetros y una estimación de VRAM con justificaciones. Usa esta habilidad cada vez que elijas un backbone de visión para un VLM — previene las sorpresas del tipo "los tokens explotaron y mi contexto del LLM se llenó".

## Ejercicios

1. Calcula la longitud de la secuencia de tokens de parche para Qwen2.5-VL con una entrada nativa de 1280x720 y tamaño de parche 14. ¿Cómo se compara con una representación que solo usa CLS?

2. ¿Cuántos tokens produce un fotograma 1080p (1920x1080) con parche 14? A 30 FPS sobre un video de 5 minutos, ¿cuántos tokens visuales en total? ¿Cuál representa el mayor ahorro: pooling, muestreo de fotogramas o token merging?

3. Implementa mean pooling sobre los tokens de parche en Python puro. Verifica que el mean pool sobre 196 tokens de una salida de DINOv2 coincide con lo que devuelve el `forward` del modelo cuando pides un embedding pooled.

4. Lee la Sección 3 de "Vision Transformers Need Registers" (arXiv:2309.16588). Describe en dos oraciones qué artefacto absorben los registers y por qué importa para la predicción densa downstream.

5. Modifica `code/main.py` para soportar patch-n'-pack: dada una lista de imágenes de distintas resoluciones, produce una única secuencia empaquetada y la máscara de atención en bloque diagonal. Verifícalo contra la Lección 12.06 cuando llegues a ella.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Patch | "cuadrado de 16x16 píxeles" | Una región de tamaño fijo sin superposición de la imagen de entrada; se convierte en un token |
| Patch embedding | "proyección lineal" | Una matriz aprendida compartida (o Conv2d con stride=P) que mapea los píxeles aplanados del parche a vectores de D dimensiones |
| CLS token | "token de clase" | Vector aprendible antepuesto cuyo estado oculto final representa toda la imagen; opcional en 2026 |
| Register token | "token sink" | Tokens aprendibles extra que absorben los artefactos de atención de norma alta que los ViT desarrollan durante el preentrenamiento |
| Position embedding | "información posicional" | Vector o rotación por posición que hace a la secuencia consciente del orden; 2D-RoPE es la opción moderna por defecto |
| Grid | "cuadrícula de parches" | El arreglo 2D (H/P) x (W/P) de parches para una resolución y tamaño de parche dados |
| NaFlex | "resolución flexible nativa" | Característica de SigLIP 2: un solo modelo atiende múltiples relaciones de aspecto y resoluciones sin reentrenamiento |
| Backbone | "vision tower" | El codificador de imágenes preentrenado cuyas salidas de tokens de parche alimentan el LLM en un VLM |
| Pooling | "resumen a nivel de imagen" | Estrategia para convertir los tokens de parche en un vector: CLS, media, attention pool o basada en registers |
| Patch 14 vs 16 | "cuadrícula más fina vs más gruesa" | El parche 14 produce más tokens por imagen, mejor fidelidad para OCR, más lento; el parche 16 es la opción clásica por defecto |

## Lecturas adicionales

- [Dosovitskiy et al. — An Image is Worth 16x16 Words (arXiv:2010.11929)](https://arxiv.org/abs/2010.11929) — el ViT original.
- [He et al. — Masked Autoencoders Are Scalable Vision Learners (arXiv:2111.06377)](https://arxiv.org/abs/2111.06377) — MAE, preentrenamiento autosupervisado.
- [Oquab et al. — DINOv2 (arXiv:2304.07193)](https://arxiv.org/abs/2304.07193) — autodestilación a escala, sin etiquetas.
- [Darcet et al. — Vision Transformers Need Registers (arXiv:2309.16588)](https://arxiv.org/abs/2309.16588) — register tokens y análisis de artefactos.
- [Tschannen et al. — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786) — la vision tower por defecto de 2026.
- [Zhai et al. — Scaling Vision Transformers (arXiv:2106.04560)](https://arxiv.org/abs/2106.04560) — leyes de escalado empíricas.