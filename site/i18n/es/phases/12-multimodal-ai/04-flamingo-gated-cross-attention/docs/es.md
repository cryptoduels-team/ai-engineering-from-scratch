# Flamingo y gated cross-attention para VLMs few-shot

> El Flamingo de DeepMind (2022) hizo dos cosas antes que nadie. Demostró que un único modelo podía procesar secuencias arbitrariamente entrelazadas de imágenes, videos y texto. Y demostró que los VLM podían aprender in-context —dale un prompt few-shot con tres pares de ejemplo (imagen, caption) y el modelo genera el caption de una imagen nueva sin ningún paso de gradiente. El mecanismo: capas de gated cross-attention, insertadas entre las capas existentes del LLM congelado, con una puerta tanh aprendida que comienza en cero, de modo que la capacidad textual del LLM se preserva en la inicialización. Esta lección recorre el Perceiver resampler de Flamingo y su arquitectura de gated cross-attention —el antepasado de las entradas entrelazadas de Gemini y de los tokens visuales de Idefics2.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, demo de gated cross-attention + Perceiver resampler)
**Prerrequisitos:** Fase 12 · 03 (BLIP-2 Q-Former)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Explicar cómo el gated cross-attention preserva la capacidad textual de un LLM congelado en la inicialización mediante tanh(gate) = 0.
- Recorrer un Perceiver resampler: N parches de imagen → K consultas "latent" fijas mediante cross-attention.
- Describir cómo Flamingo maneja secuencias entrelazadas de imagen y texto con un enmascaramiento causal que respeta la ubicación de las imágenes.
- Reproducir una estructura de prompt multimodal few-shot (3 ejemplos imagen-caption y luego una imagen de consulta).

## El problema

BLIP-2 alimenta 32 tokens visuales a la capa de entrada de un LLM congelado. Funciona con una imagen por prompt. Pero ¿qué pasa si quieres alimentar *muchas* imágenes entrelazadas con texto, como en "aquí está la imagen A, descríbela; aquí está la imagen B, descríbela; ahora aquí está la imagen C, descríbela"? La self-attention del LLM tendría que manejar tokens de imagen y tokens de texto en un solo flujo, y la cuestión de qué posiciones pueden atender a qué imágenes se vuelve delicada.

La respuesta de Flamingo: no cambiar en absoluto el flujo de entrada del LLM. Insertar capas de cross-attention adicionales entre los bloques existentes del LLM. Los tokens de texto siguen fluyendo por la self-attention causal del LLM como siempre. Cada pocos bloques del LLM, los tokens de texto también realizan cross-attention sobre las características de las imágenes mediante una nueva capa con puerta. La puerta (inicializada a cero) significa que en el paso cero las nuevas capas son no-ops —el modelo se comporta exactamente como el LLM preentrenado. A medida que avanza el entrenamiento, la puerta se abre y la información visual empieza a fluir.

La segunda pregunta que respondió Flamingo: ¿cómo manejas un número variable de imágenes (0, 1 o muchas) por prompt? Un Perceiver resampler —un pequeño módulo de cross-attention que toma cualquier número de parches que tengas y produce un número fijo de tokens latentes visuales por imagen. El total crece con la cantidad de imágenes, pero cada token de texto lee solo los latents de una imagen, de modo que lo que ve cualquier token de texto individual en el cross-attention tiene la misma forma sin importar cuántas imágenes haya en el prompt.

## El concepto

### El LLM congelado

Flamingo parte de un LLM Chinchilla 70B congelado. Los 70B de pesos intactos. La self-attention de texto y la FFN existentes operan con normalidad.

### Perceiver resampler

Para cada imagen del prompt, el ViT produce $N$ tokens de parche. El Perceiver resampler tiene $K$ latents aprendibles fijos (Flamingo usa $K=64$). Cada bloque del resampler son dos subpasos:

1. Cross-attention: los $K$ latents atienden sobre los $N$ tokens de parche (Q de los latents, K/V de los parches).
2. Self-attention + FFN dentro de los latents.

Tras 6 bloques del resampler, la salida son $K=64$ tokens visuales de dimensión 1024, sin importar cuántos parches haya producido el ViT. Una imagen de 224x224 (196 parches) y una de 480x480 (900 parches) salen ambas como 64 tokens del resampler.

Para video, el resampler se aplica temporalmente: los parches de cada fotograma producen 64 latents, y una codificación posicional temporal permite al modelo distinguir $t=0$ de $t=N$. El video completo se convierte en $T \cdot 64$ tokens visuales.

### Gated cross-attention

Cada $M$ capas del LLM congelado (Flamingo usa $M=4$), se inserta un nuevo bloque de gated cross-attention:

```
x_after_llm_block = llm_block(x_before)
cross = cross_attn(x_after, resampler_output)
gated = tanh(alpha) * cross + x_after
x_before_next_block = gated
```

- `alpha` es un escalar aprendible inicializado a cero.
- `tanh(0) = 0`, por lo que al inicio la rama con puerta aporta cero.
- A medida que `alpha` se aleja de cero, la contribución del cross-attention crece suavemente.
- La conexión residual significa que incluso una puerta totalmente abierta no sobrescribe la representación textual del LLM; solo añade información visual por encima.

Esta es la decisión de diseño más importante de Flamingo: el condicionamiento visual es aditivo, con puerta, y cero en la inicialización. Un Flamingo en el paso 0 es un Chinchilla 70B perfecto con entradas de solo texto.

### Cross-attention enmascarado para entradas entrelazadas

En un prompt como "<imagen A> caption A <imagen B> caption B <imagen C> ?", cada token de texto solo debería ver las imágenes que aparecieron antes de él en la secuencia. La máscara de cross-attention lo impone: el token de texto en la posición `t` atiende solo a los tokens del resampler de la imagen `i_t`, donde `i_t` es la imagen más reciente antes de la posición `t`; los tokens de todas las demás imágenes se enmascaran. "Ver solo la última imagen previa" o "ver todas las imágenes previas" son ambas opciones válidas; Flamingo eligió la primera.

### Aprendizaje few-shot in-context

Un prompt de Flamingo se ve así:

```
<image1> A photo of a cat. <image2> A photo of a dog. <image3> A photo of a
```

El modelo ve el patrón de completación y produce "bird" (o lo que muestre image3). Ningún paso de gradiente. La capacidad de aprendizaje in-context del LLM congelado se transmite a través del gated cross-attention —este es el punto clave del artículo y la razón de su importancia.

### Datos de entrenamiento

Flamingo se entrenó con tres conjuntos de datos:

1. MultiModal MassiveWeb (M3W): 43M de páginas web con imágenes y texto entrelazados, reconstruyendo el orden de lectura.
2. Pares imagen-texto: ALIGN (1.8B de pares) más LTIP (312M de pares), unos 2.1B de pares en total.
3. Pares video-texto (VTP): 27M de clips de video cortos.

OBELICS (2023) es una reproducción abierta del corpus web entrelazado, sobre el que entrenan Idefics, Idefics2 y la mayoría de los modelos abiertos "tipo Flamingo".

### OpenFlamingo y Otter

OpenFlamingo (2023) es la reproducción abierta. Arquitectura idéntica (Perceiver resampler + gated cross-attention sobre un LLaMA o MPT congelado). Checkpoints de 3B, 4B y 9B. La calidad queda por detrás de Flamingo por un LLM base más pequeño y menos datos.

Otter (2023) se construye sobre OpenFlamingo con instruction tuning sobre MIMIC-IT (un conjunto de datos de instrucciones multimodales), mostrando que el gated cross-attention también sirve para seguir instrucciones.

### Los descendientes

- Idefics / Idefics2 / Idefics3: la línea de gated cross-attention de Hugging Face, progresivamente más simple (Idefics2 eliminó el resampler en favor de tokens de parche directos con pooling adaptativo).
- Transición de Flamingo a Chameleon: hacia 2024 muchos equipos migraron a early-fusion (Lección 12.11); el gated cross-attention estilo Flamingo sigue en producción donde se requiere congelar el backbone.
- Entrada entrelazada de Gemini: hereda conceptualmente la flexibilidad del formato entrelazado de Flamingo, aunque el mecanismo exacto es propietario.

### Comparación con BLIP-2

| | BLIP-2 | Flamingo |
|---|---|---|
| Puente visual | Q-Former una vez en la entrada | Gated cross-attention cada M capas |
| Tokens visuales | 32 por imagen | 64 por imagen por capa de cross-attn |
| LLM congelado | Sí | Sí |
| Few-shot in-context | Débil | Fuerte —la pieza central del artículo |
| Entradas entrelazadas | Sin soporte nativo | Sí, el objetivo de diseño |
| Datos de entrenamiento | 130M de pares | ~2.1B de pares + 27M de clips de video + 43M de páginas entrelazadas |
| Número de parámetros | 188M entrenados | ~10B entrenados (capas de cross-attn) |
| Cómputo | Días en 8 A100 | Semanas en miles de TPUv4 |

Elige BLIP-2 para VQA de una sola imagen con presupuesto ajustado. Elige Flamingo/Idefics2 para razonamiento entrelazado, few-shot o con varias imágenes.

```figure
cross-attention-fusion
```

## Úsalo

`code/main.py` demuestra:

1. Un Perceiver resampler sobre 36 tokens de parche falsos con 8 latents aprendibles (cross-attention en Python puro).
2. Un paso de gated cross-attention con `alpha = 0` → la salida es igual a la entrada (LLM sin cambios), y después `alpha = 2.0` → se mezcla la contribución visual.
3. Un constructor de máscara entrelazada que produce la máscara de atención 2D para una secuencia "(imagen 1) (texto 1) (imagen 2) (texto 2)".

## Entregable

Esta lección produce `outputs/skill-gated-bridge-diagnostic.md`. Dada la configuración de un VLM abierto (resampler sí/no, frecuencia de cross-attn, esquema de puerta), identifica los elementos de la línea Flamingo y explica la estrategia de congelación. Útil para depurar por qué un fine-tune degradó el rendimiento textual (respuesta: la puerta se abrió demasiado y demasiado rápido).

## Ejercicios

1. Calcula el número de parámetros visuales de Flamingo-9B: LLM de 9B + 1.4B de capas de gated cross-attention + 64M de resampler. ¿Qué fracción de los parámetros totales se entrena?

2. Implementa el residual con puerta `y = tanh(alpha) * cross + x` en PyTorch. Muestra experimentalmente que con `alpha=0`, `y==x` exactamente en la inicialización.

3. Lee la Sección 3.2 de OpenFlamingo (arXiv:2308.01390) sobre cómo manejan múltiples imágenes en un batch cuando cada prompt tiene un número distinto de imágenes. Describe la estrategia de padding.

4. ¿Por qué la máscara de cross-attention de Flamingo deja que un token de texto atienda *solo a la imagen previa más reciente* en lugar de a todas las imágenes previas? Lee la Sección 2.4 del artículo de Flamingo y explica el tradeoff.

5. Few-shot in-context: construye un prompt con 4 ejemplos de "imagen → color del objeto principal" para una nueva variante de Flamingo. Describe el patrón de precisión esperado al variar el número de ejemplos de 0 a 8.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|------------------------|
| Perceiver resampler | "Cross-attention de latents fijos" | Módulo que produce K tokens fijos a partir de un número variable de parches de entrada |
| Gated cross-attention | "Puente con puerta tanh" | Capa residual `y = tanh(alpha)*cross + x`, alpha aprendible, init 0 |
| Entrada entrelazada | "Secuencia mixta" | Formato de prompt con imágenes y texto mezclados libremente en el orden de lectura |
| LLM congelado | "Sin gradientes del LLM" | Los pesos del LLM de texto no se actualizan; solo entrenan el resampler y las capas de cross-attn |
| Few-shot | "Ejemplos in-context" | Se dan unos pocos pares (imagen, respuesta) en el prompt; el modelo generaliza sin finetuning |
| OBELICS | "Corpus web entrelazado" | Conjunto de datos abierto de 141M de páginas web con imágenes y texto en orden de lectura |
| Chinchilla | "Base congelada de 70B" | El LLM de texto congelado de Flamingo, del artículo Chinchilla de DeepMind |
| Programación de la puerta | "Cómo se mueve alpha" | La velocidad a la que se abre la puerta del cross-attention durante el entrenamiento |
| Frecuencia de cross-attn | "Cada M capas" | Cada cuántas capas se inserta un bloque de gated cross-attention; Flamingo usa $M=4$ |
| OpenFlamingo | "Reproducción abierta" | Checkpoint abierto de MosaicML/LAION de 3-9B; arquitectura idéntica a Flamingo |

## Lecturas adicionales

- [Alayrac et al. — Flamingo (arXiv:2204.14198)](https://arxiv.org/abs/2204.14198) — el artículo original.
- [Awadalla et al. — OpenFlamingo (arXiv:2308.01390)](https://arxiv.org/abs/2308.01390) — reproducción abierta.
- [Laurençon et al. — OBELICS (arXiv:2306.16527)](https://arxiv.org/abs/2306.16527) — corpus web entrelazado.
- [Jaegle et al. — Perceiver IO (arXiv:2107.14795)](https://arxiv.org/abs/2107.14795) — la arquitectura general de Perceiver.
- [Li et al. — Otter (arXiv:2305.03726)](https://arxiv.org/abs/2305.03726) — descendiente de Flamingo afinado con instrucciones.
- [Laurençon et al. — Idefics2 (arXiv:2405.02246)](https://arxiv.org/abs/2405.02246) — simplificación moderna del enfoque de Flamingo.