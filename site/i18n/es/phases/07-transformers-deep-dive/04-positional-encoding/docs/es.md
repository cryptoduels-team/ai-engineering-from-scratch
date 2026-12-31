# Codificación posicional — sinusoidal, RoPE, ALiBi

> La atención es invariante ante las permutaciones. «The cat sat on the mat» y «mat the on sat cat the» producen la misma salida sin señal posicional. Tres algoritmos lo corrigen — cada uno con una apuesta distinta sobre lo que significa «posición».

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 7 · 02 (Autoatención), Fase 7 · 03 (Atención multi-cabeza)
**Tiempo:** ~45 minutos

## El problema

La atención de producto punto escalado es ciega al orden. La matriz de atención `softmax(Q K^T / √d) V` se calcula a partir de similitudes por pares. Permuta las filas de `X` y las filas de la salida aparecen permutadas del mismo modo. Ninguna parte interna de la atención tiene en cuenta la posición.

Eso no es un error en un modelo bag-of-words. Para lenguaje, código, audio, video — cualquier cosa donde el orden aporta significado — es fatal.

La solución es inyectar la posición en los embeddings de alguna forma. Tres eras de respuestas:

1. **Sinusoidal absoluta** (Vaswani 2017). Suma `sin/cos` de la posición al embedding. Simple, sin parámetros entrenables, extrapola mal más allá de las longitudes entrenadas.
2. **RoPE — Rotary Position Embeddings** (Su 2021). Rota los vectores Q y K por un ángulo proporcional a la posición. Codifica la posición *relativa* directamente en el producto punto. Dominante en 2026.
3. **ALiBi — Attention with Linear Biases** (Press 2022). Omite los embeddings por completo; añade una penalización lineal por cabeza a las puntuaciones de atención según la distancia. Excelente extrapolación de longitud.

En 2026, esencialmente todo modelo abierto de frontera usa RoPE: Llama 2/3/4, Qwen 2/3, Mistral, Mixtral, DeepSeek-V3, Kimi. Un puñado de modelos de contexto largo usa ALiBi o variantes modernas de este. La sinusoidal absoluta es histórica.

## El concepto

![Posiciones sinusoidales absolutas, rotaciones RoPE y sesgo por distancia de ALiBi](../assets/positional-encoding.svg)

### Sinusoidal absoluta

Precomputa una matriz fija `PE` de forma `(max_len, d_model)`:

```math
\begin{aligned}
PE_{(pos, 2i)} &= \sin\left(pos / 10000^{2i / d_{\text{model}}}\right) \\
PE_{(pos, 2i+1)} &= \cos\left(pos / 10000^{2i / d_{\text{model}}}\right)
\end{aligned}
```

Luego `X' = X + PE[:N]` antes de la atención. Cada dimensión es una sinusoide con una frecuencia distinta. El modelo aprende a leer la posición a partir del patrón de fase. Falla más allá de `max_len`: nada le dijo al modelo qué pasa en la posición 2048 cuando solo vio las posiciones 0–2047.

### RoPE

Rota los vectores Q y K (no los embeddings). Para un par de dimensiones $(2i, 2i+1)$:

```math
\begin{bmatrix} q'_{2i} \\ q'_{2i+1} \end{bmatrix} = \begin{bmatrix} \cos(pos \cdot \theta_i) & -\sin(pos \cdot \theta_i) \\ \sin(pos \cdot \theta_i) & \cos(pos \cdot \theta_i) \end{bmatrix} \begin{bmatrix} q_{2i} \\ q_{2i+1} \end{bmatrix}
\qquad \theta_i = \text{base}^{-2i / d_{\text{head}}}, \quad \text{base} = 10000 \text{ por defecto}
```

Aplica la misma rotación a las claves con posición `pos_k`. El producto punto $q'_m \cdot k'_n$ se convierte en una función de $(m - n)$ solamente. Es decir: **la puntuación de atención depende solo de la distancia relativa**, aunque la rotación se basara en posiciones absolutas. Un truco elegante.

Extender RoPE: `base` se puede escalar (NTK-aware, YaRN, LongRoPE) para extrapolar a contextos más largos sin reentrenar. Llama 3 extendió su contexto de 8K a 128K de esta forma.

### ALiBi

Omite el truco del embedding. Añade un sesgo directamente a las puntuaciones de atención:

```math
\text{attn\_score}[i, j] = \frac{q_i \cdot k_j}{\sqrt{d}} - m_h \cdot |i - j|
```

Donde $m_h$ es una pendiente específica por cabeza (p. ej., $1 / 2^{8h/H}$). Los tokens cercanos se potencian; los lejanos se penalizan. Ningún costo en tiempo de entrenamiento. El artículo muestra que su extrapolación de longitud supera a la sinusoidal y iguala a RoPE en su longitud original de entrenamiento.

### Qué elegir en 2026

| Variante | Extrapolación | Costo de entrenamiento | Usado por |
|---------|---------------|---------------|---------|
| Sinusoidal absoluta | pobre | nulo | transformer original, BERT temprano |
| Absoluta aprendida | ninguna | mínimo | GPT-2, GPT-3 |
| RoPE | buena con escalado | nulo | Llama 2/3/4, Qwen 2/3, Mistral, DeepSeek-V3, Kimi |
| RoPE + YaRN | excelente | etapa de ajuste fino | Qwen2-1M, Llama 3.1 128K |
| ALiBi | excelente | nulo | BLOOM, MPT, Baichuan |

RoPE ganó porque encaja en la atención sin cambiar la arquitectura, codifica posición relativa y su hiperparámetro `base` ofrece un control limpio para el ajuste fino de contexto largo.

```figure
rope-explorer
```

## Constrúyelo

### Paso 1: codificación sinusoidal

Véase `code/main.py`. Un cálculo de 4 líneas:

```python
def sinusoidal(N, d):
    pe = [[0.0] * d for _ in range(N)]
    for pos in range(N):
        for i in range(d // 2):
            theta = pos / (10000 ** (2 * i / d))
            pe[pos][2 * i]     = math.sin(theta)
            pe[pos][2 * i + 1] = math.cos(theta)
    return pe
```

Añade esto a la matriz de embeddings antes de la primera capa de atención.

### Paso 2: RoPE aplicado a Q y K

RoPE opera in-place sobre Q y K. Para cada par de dimensiones:

```python
def apply_rope(x, pos, base=10000):
    d = len(x)
    out = list(x)
    for i in range(d // 2):
        theta = pos / (base ** (2 * i / d))
        c, s = math.cos(theta), math.sin(theta)
        a, b = x[2 * i], x[2 * i + 1]
        out[2 * i]     = a * c - b * s
        out[2 * i + 1] = a * s + b * c
    return out
```

Crucial: aplica la misma función a Q en la posición $m$ y a K en la posición $n$. Su producto punto adquiere un factor $\cos((m-n) \cdot \theta_i)$ en cada par de coordenadas. La atención aprende posición relativa gratis.

### Paso 3: pendientes y sesgo de ALiBi

```python
def alibi_bias(n_heads, seq_len):
    # slope_h = 2 ** (-8 * h / n_heads) para h = 1..n_heads
    slopes = [2 ** (-8 * (h + 1) / n_heads) for h in range(n_heads)]
    bias = []
    for m in slopes:
        row = [[-m * abs(i - j) for j in range(seq_len)] for i in range(seq_len)]
        bias.append(row)
    return bias  # suma este valor a las puntuaciones de atención antes de softmax
```

Suma `bias[h]` a la matriz de puntuaciones de atención `(seq_len, seq_len)` de la cabeza `h`, y luego softmax.

### Paso 4: verificar la propiedad de distancia relativa de RoPE

Elige dos vectores aleatorios `a, b`. Rota con `(pos_a, pos_b)`. Luego con `(pos_a + k, pos_b + k)`. Ambos productos punto deben coincidir dentro del error de punto flotante. Esa propiedad es todo el punto de RoPE — es invariante al desplazamiento absoluto; solo importa la distancia relativa.

## Utilízalo

PyTorch 2.5+ incluye utilidades de RoPE en `torch.nn.functional`. La mayor parte del código de producción usa `flash_attn` o `xformers`, donde RoPE se aplica dentro del kernel de atención.

```python
from transformers import AutoModel
model = AutoModel.from_pretrained("meta-llama/Llama-3.2-3B")
# model.config.rope_scaling → {"type": "yarn", "factor": 32.0, "original_max_position_embeddings": 8192}
```

**Trucos de contexto largo en 2026:**

- **Interpolación NTK-aware.** Reescala `base` a `base * (scale_factor)^(d/(d-2))` al extender de 4K a 16K+.
- **YaRN.** Una interpolación más inteligente que preserva la entropía de atención en contextos largos. Llama 3.1 128K la usa.
- **LongRoPE.** El método de Microsoft de 2024 que usa búsqueda evolutiva para elegir factores de escala por dimensión. Phi-3-Long lo usa.
- **Interpolación posicional + ajuste fino.** Simplemente encoge las posiciones por el factor de extensión y haz un ajuste fino con 1–5B de tokens. Sorprendentemente efectivo.

## Ponlo en producción

Véase `outputs/skill-positional-encoding-picker.md`. La skill elige una estrategia de codificación para un modelo nuevo dados la longitud de contexto objetivo, las necesidades de extrapolación y el presupuesto de entrenamiento.

## Ejercicios

1. **Fácil.** Grafica la matriz sinusoidal `PE` como mapa de calor para `max_len=512, d=128`. Confirma el patrón de «las franjas se ensanchan a medida que crece el índice de dimensión».
2. **Medio.** Implementa el escalado NTK-aware de RoPE. Entrena un LM pequeño en secuencias de longitud 256 y luego prueba en longitud 1024 con y sin escalado. Mide la perplejidad.
3. **Difícil.** Implementa ALiBi y RoPE en el mismo módulo de atención. Entrena un transformer de 4 capas en una tarea de copia con secuencias de longitud 512. Extrapola a 2048 en tiempo de prueba. Compara la degradación.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Codificación posicional | «Le dice a la atención sobre el orden» | Cualquier señal añadida a los embeddings o a la atención que codifica posición. |
| Sinusoidal | «El original» | `sin/cos` con frecuencias geométricas añadido a los embeddings; no extrapola. |
| RoPE | «Rotary embeddings» | Rota Q, K por un ángulo dependiente de la posición; el producto punto codifica la distancia relativa. |
| ALiBi | «El truco del sesgo lineal» | Suma $-m \cdot \lvert i-j \rvert$ a las puntuaciones de atención; no necesita embeddings, gran extrapolación. |
| base | «El control de RoPE» | El escalador de frecuencias en RoPE; auméntalo para extender el contexto en inferencia. |
| NTK-aware | «Un truco de escalado de RoPE» | Reescala `base` para que las dimensiones de alta frecuencia no se compriman cuando el contexto se expande. |
| YaRN | «La sofisticada» | Interpolación+extrapolación por dimensión que preserva la entropía de atención. |
| Extrapolación | «Funciona más allá de la longitud entrenada» | ¿Puede el esquema posicional dar una salida correcta más allá de `max_len` visto en entrenamiento? |

## Lecturas adicionales

- [Vaswani et al. (2017). Attention Is All You Need §3.5](https://arxiv.org/abs/1706.03762) — la sinusoidal original.
- [Su et al. (2021). RoFormer: Enhanced Transformer with Rotary Position Embedding](https://arxiv.org/abs/2104.09864) — el artículo de RoPE.
- [Press, Smith, Lewis (2021). Train Short, Test Long: Attention with Linear Biases Enables Input Length Extrapolation](https://arxiv.org/abs/2108.12409) — ALiBi.
- [Peng et al. (2023). YaRN: Efficient Context Window Extension of Large Language Models](https://arxiv.org/abs/2309.00071) — el estado del arte en escalado de RoPE.
- [Chen et al. (2023). Extending Context Window of Large Language Models via Positional Interpolation](https://arxiv.org/abs/2306.15595) — el artículo de Meta sobre contexto largo en Llama 2.
- [Ding et al. (2024). LongRoPE: Extending LLM Context Window Beyond 2 Million Tokens](https://arxiv.org/abs/2402.13753) — el método de Microsoft que usa Phi-3-Long y se cita en la sección Utilízalo.
- [HuggingFace Transformers — `modeling_rope_utils.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/modeling_rope_utils.py) — implementaciones listas para producción de todos los esquemas de escalado de RoPE (default, linear, dynamic, YaRN, LongRoPE, Llama-3).