# El transformer completo: codificador y decodificador

> La atención es la estrella. Todo lo demás — conexiones residuales, normalización, feed-forward, atención cruzada — es el andamiaje que permite apilarla en profundidad.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 7 · 02 (Autoatención), Fase 7 · 03 (Atención multi-cabeza), Fase 7 · 04 (Codificación posicional)
**Tiempo:** ~75 minutos

## El problema

Una sola capa de atención es un extractor de características, no un modelo. Un matmul por capa no es suficiente capacidad para el lenguaje. Necesitas profundidad — y la profundidad se rompe sin el cableado adecuado.

El paper de Vaswani de 2017 empaquetó seis decisiones de diseño que convirtieron una capa de atención en un bloque apilable. Todos los transformer desde entonces — encoder-only (BERT), decoder-only (GPT), encoder-decoder (T5) — heredan el mismo esqueleto. En 2026 los bloques se han refinado (RMSNorm, SwiGLU, pre-norm, RoPE), pero el esqueleto es idéntico.

Esta lección es el esqueleto. Las siguientes lecciones lo especializan — 06 para encoders, 07 para decoders, 08 para encoder-decoder.

## El concepto

![Componentes y conexiones internas de los bloques del codificador y del decodificador](../assets/full-transformer.svg)

### Las seis piezas

1. **Embedding + señal posicional.** Tokens → vectores. La posición se inyecta vía RoPE (moderno) o sinusoidal (clásico).
2. **Autoatención.** Cada posición atiende a todas las demás. Enmascarada en los decoders.
3. **Red feed-forward (FFN).** MLP de dos capas aplicado posición a posición: `W_2 · activation(W_1 · x)`. Factor de expansión de 4× por defecto.
4. **Conexión residual.** `x + sublayer(x)`. Sin esto, los gradientes desaparecen más allá de ~6 capas.
5. **Normalización de capa.** `LayerNorm` o `RMSNorm` (moderno). Estabiliza el flujo residual.
6. **Atención cruzada (solo decoder).** Las queries provienen del decoder; las keys y los values, de la salida del encoder.

Observa cómo fluye un vector a través de un bloque: la atención mezcla a lo largo de las posiciones, la conexión residual lo lleva hacia adelante, la FFN lo transforma y la normalización mantiene el flujo estable.

```figure
transformer-block
```

### Bloque encoder (usado por BERT, el encoder de T5)

```
x → LN → MHA(self) → + → LN → FFN → + → out
                     ^              ^
                     |              |
                     └── residual ──┘
```

El encoder es bidireccional. Sin enmascaramiento. Todas las posiciones ven todas las posiciones.

### Bloque decoder (usado por GPT, el decoder de T5)

```
x → LN → MHA(masked self) → + → LN → MHA(cross to encoder) → + → LN → FFN → + → out
```

El decoder tiene tres subcapas por bloque. La del medio — la atención cruzada — es el único lugar donde la información fluye del encoder al decoder. En una arquitectura puramente decoder-only (GPT), la atención cruzada se omite y solo tienes autoatención enmascarada + FFN.

### Pre-norm vs post-norm

El paper original: `x + sublayer(LN(x))` vs `LN(x + sublayer(x))`. Post-norm cayó en desuso hacia 2019 — es más difícil de entrenar en profundidad sin un warmup cuidadoso. Pre-norm (`LN` *antes* de la subcapa) es el estándar de 2026: Llama, Qwen, GPT-3+ y Mistral lo usan.

### El bloque modernizado de 2026

Vaswani 2017 lanzó LayerNorm + ReLU. Los stacks modernos reemplazaron ambos. Así se ven en realidad los bloques de producción:

| Componente | 2017 | 2026 |
|-----------|------|------|
| Normalización | LayerNorm | RMSNorm |
| Activación de la FFN | ReLU | SwiGLU |
| Expansión de la FFN | 4× | 2.6× (SwiGLU usa tres matrices, el total de parámetros coincide) |
| Posición | Sinusoidal absoluta | RoPE |
| Atención | MHA completa | GQA (o MLA) |
| Términos de bias | Sí | No |

RMSNorm elimina el centrado por la media de LayerNorm (una resta menos), lo que ahorra cómputo y es empíricamente al menos igual de estable. SwiGLU (`Swish(W1 x) ⊙ W3 x`) supera consistentemente a las FFN con ReLU/GELU en ~0.5 puntos de ppl en los papers de Llama, PaLM y Qwen.

### Conteo de parámetros

Para un bloque con `d_model = d` y expansión de la FFN `r`:

- MHA: `4 · d²` (proyecciones Q, K, V, O)
- FFN (SwiGLU): `3 · d · (r · d)` ≈ `3rd²`
- Normas: despreciables

Con `d = 4096, r = 2.6, layers = 32` (aproximadamente Llama 3 8B), el total: `32 · (4·4096² + 3·2.6·4096²) ≈ 32 · (67M + 131M) ≈ 32 · 198M ≈ 6.3B` parámetros en los bloques, más unos 1B para los embeddings y la cabeza de salida (vocabulario de 128K × 4096, sin compartir pesos). Eso queda cerca de los 8B publicados. El modelo real usa GQA (proyecciones K y V más pequeñas) y una FFN más ancha (`r = 3.5`), lo que mueve parámetros de la atención a la FFN pero mantiene el total cerca de 8B.

## Constrúyelo

### Paso 1: los componentes básicos

Usando la pequeña clase `Matrix` de la Lección 03 (copiada a este archivo para mantener la independencia):

- `layer_norm(x, eps=1e-5)` — resta la media y divide por la desviación estándar.
- `rms_norm(x, eps=1e-6)` — divide por el RMS. Sin resta de la media.
- `gelu(x)` y `silu(x) * W3 x` (SwiGLU).
- `ffn_swiglu(x, W1, W2, W3)`.
- `encoder_block(x, params)` y `decoder_block(x, enc_out, params)`.

Mira `code/main.py` para el cableado completo.

### Paso 2: cablea un encoder de 2 capas y un decoder de 2 capas

Apílalos. Pasa la salida del encoder a cada atención cruzada del decoder. Añade un LN final antes de la proyección de salida.

```python
def encode(tokens, params):
    x = embed(tokens, params.emb) + sinusoidal(len(tokens), params.d)
    for block in params.encoder_blocks:
        x = encoder_block(x, block)
    return x

def decode(target_tokens, encoder_out, params):
    x = embed(target_tokens, params.emb) + sinusoidal(len(target_tokens), params.d)
    for block in params.decoder_blocks:
        x = decoder_block(x, encoder_out, block)
    return x
```

### Paso 3: ejecuta el forward sobre un ejemplo de juguete

Pasa una fuente de 6 tokens y un objetivo de 5 tokens por el modelo. Verifica que la forma de la salida sea `(5, vocab)`. Sin entrenamiento — esta lección trata de la arquitectura, no de la pérdida.

### Paso 4: sustituye por RMSNorm + SwiGLU

Reemplaza LayerNorm y la FFN con ReLU por RMSNorm y SwiGLU. Confirma que las formas siguen coincidiendo. Esta es la modernización de 2026 con una sola sustitución de función.

## Úsalo

Las implementaciones de referencia de PyTorch/TF: `nn.TransformerEncoderLayer`, `nn.TransformerDecoderLayer`. Pero la mayoría del código de producción de 2026 implementa su propio bloque porque:

- Flash Attention se invoca dentro de la atención, no vía `nn.MultiheadAttention`.
- GQA / MLA no están en la referencia de la stdlib.
- RoPE, RMSNorm, SwiGLU no son los valores por defecto de PyTorch.

HF `transformers` tiene bloques de referencia limpios que deberías leer: `modeling_llama.py` es el bloque decoder-only canónico de 2026. Tiene ~500 líneas y vale la pena recorrerlo una vez.

**Encoder vs decoder vs encoder-decoder — cuándo elegir:**

| Necesidad | Elección | Ejemplo |
|------|------|---------|
| Clasificación, embeddings, QA sobre texto | Encoder-only | BERT, DeBERTa, ModernBERT |
| Generación de texto, chat, código, razonamiento | Decoder-only | GPT, Llama, Claude, Qwen |
| Entrada estructurada → salida estructurada (traducción, resumen) | Encoder-decoder | T5, BART, Whisper |

Decoder-only ganó el terreno del lenguaje porque escala de la forma más limpia y maneja tanto la comprensión como la generación. Encoder-decoder sigue siendo la mejor opción cuando la entrada tiene una identidad clara de "secuencia fuente" (traducción, reconocimiento de voz, tareas estructuradas).

## Envíalo a producción

Mira `outputs/skill-transformer-block-reviewer.md`. La skill revisa una implementación nueva de un bloque transformer contra los estándares de 2026 y señala las piezas que faltan (pre-norm, RoPE, RMSNorm, GQA, factor de expansión de la FFN).

## Ejercicios

1. **Fácil.** Cuenta los parámetros de tu encoder_block en `d_model=512, n_heads=8, ffn_expansion=4, swiglu=True`. Valida implementando el bloque y usando `sum(p.numel() for p in block.parameters())`.
2. **Medio.** Cambia de post-norm a pre-norm. Inicializa ambos y mide la norma de las activaciones tras 12 capas apiladas con entrada aleatoria. Las activaciones de post-norm deberían explotar; las de pre-norm deberían mantenerse acotadas.
3. **Difícil.** Implementa un encoder-decoder de 4 capas en una tarea de copia de juguete (copiar `x` invertido). Entrena 100 pasos. Reporta la pérdida. Sustituye por RMSNorm + SwiGLU + RoPE — ¿baja la pérdida?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Bloque | "Una capa transformer" | Pila de norm + atención + norm + FFN, envuelta en conexiones residuales. |
| Residual | "Conexión de salto" | Salida de `x + f(x)`; permite el flujo de gradientes a través de pilas profundas. |
| Pre-norm | "Normalizar antes, no después" | Moderno: `x + sublayer(LN(x))`. Entrena más profundo sin acrobacias de warmup. |
| RMSNorm | "LayerNorm sin la media" | Divide por el RMS; una operación menos, la misma estabilidad empírica. |
| SwiGLU | "La FFN a la que todos cambiaron" | `Swish(W1 x) ⊙ W3 x → W2`. Supera a ReLU/GELU en ppl de LM. |
| Atención cruzada | "Cómo el decoder ve al encoder" | MHA con Q del decoder, K/V de las salidas del encoder. |
| Expansión de la FFN | "Qué tan ancha es la MLP del medio" | Relación entre hidden-size y d_model, normalmente 4 (LayerNorm) o 2.6 (SwiGLU). |
| Sin bias | "Eliminar los términos +b" | Los stacks modernos omiten los biases en las capas lineales; leve mejora de ppl, modelo más pequeño. |

## Lecturas adicionales

- [Vaswani et al. (2017). Attention Is All You Need](https://arxiv.org/abs/1706.03762) — la especificación original del bloque.
- [Xiong et al. (2020). On Layer Normalization in the Transformer Architecture](https://arxiv.org/abs/2002.04745) — por qué pre-norm supera a post-norm en redes muy profundas.
- [Zhang, Sennrich (2019). Root Mean Square Layer Normalization](https://arxiv.org/abs/1910.07467) — RMSNorm.
- [Shazeer (2020). GLU Variants Improve Transformer](https://arxiv.org/abs/2002.05202) — el paper de SwiGLU.
- [HuggingFace `modeling_llama.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/llama/modeling_llama.py) — el bloque decoder-only canónico de 2026.