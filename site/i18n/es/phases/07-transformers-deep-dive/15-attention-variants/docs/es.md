# Variantes de atención — ventana deslizante, dispersa, diferencial

> La atención completa es un círculo. Cada token ve a cada token, y la memoria paga el precio. Tres variantes doblan la forma del círculo y recuperan la mitad del costo.

**Tipo:** Construir
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 02 (Self-Attention), Fase 7 · 03 (Multi-Head), Fase 7 · 12 (KV Cache / Flash Attention)
**Tiempo:** ~60 minutos

## El problema

La atención completa cuesta $O(N^2)$ de memoria y $O(N^2)$ de cómputo en función de la longitud de la secuencia. Para un Llama 3 70B con contexto de 128K eso son 16 mil millones de entradas de atención por capa, multiplicadas por 80 capas. Flash Attention (Lección 12) oculta la memoria de activaciones $O(N^2)$ pero no cambia el costo aritmético — cada token sigue atendiendo a todos los demás tokens.

Tres clases de variantes cambian la topología de la propia matriz de atención:

1. **Atención con ventana deslizante (SWA).** Cada token atiende a una ventana fija de vecinos, no a todo el prefijo. La memoria y el cómputo caen a $O(N \cdot W)$ donde $W$ es la ventana. Gemma 2/3, las primeras capas de Mistral 7B, Phi-3-Long.
2. **Atención dispersa / por bloques.** Solo los pares seleccionados `(i, j)` se puntúan; el resto se fuerza a peso cero. Longformer, BigBird, OpenAI sparse transformer.
3. **Atención diferencial.** Calcula dos mapas de atención con proyecciones Q/K separadas y resta uno del otro. Elimina el «attention sink» (sumidero de atención) que derrama peso en los primeros tokens. El DIFF Transformer de Microsoft (2024).

Estas variantes coexisten. Un modelo frontera de 2026 suele mezclarlas: la mayoría de las capas son SWA-1024, una de cada cinco es de atención completa global, y unas pocas son cabezas diferenciales que limpian la recuperación. La proporción 5:1 entre SWA y global de Gemma 3 es el valor por defecto canónico actual.

## El concepto

### Atención con ventana deslizante (SWA)

Cada query en la posición $i$ solo atiende a las posiciones en $[i - W, i]$ (SWA causal) o $[i - W/2, i + W/2]$ (bidireccional). Los tokens fuera de la ventana reciben $-\infty$ en la matriz de puntuaciones.

```
full causal:           sliding window (W=4):
positions 0-7          positions 0-7, W=4
    0 1 2 3 4 5 6 7        0 1 2 3 4 5 6 7
0 | x                0 |  x
1 | x x              1 |  x x
2 | x x x            2 |  x x x
3 | x x x x          3 |  x x x x
4 | x x x x x        4 |    x x x x
5 | x x x x x x      5 |      x x x x
6 | x x x x x x x    6 |        x x x x
7 | x x x x x x x x  7 |          x x x x
```

Para $N = 8192$ y $W = 1024$, la matriz de puntuaciones tiene en esperanza 1024 × 8192 filas no nulas — una reducción de 8×.

**La caché KV se reduce con SWA.** Solo hace falta conservar los últimos $W$ tokens de K y V por capa. Para una configuración tipo Gemma-3 (ventana de 1024, contexto de 128K), la caché KV baja 128×.

**Costo en calidad.** A los transformers solo con SWA les cuesta la recuperación de largo alcance. La solución: intercalar capas SWA con capas de atención completa. Gemma 3 usa 5:1 SWA:global. Mistral 7B usó una pila de SWA causal en la que la información «fluye hacia adelante» a través de ventanas superpuestas — cada capa extiende el campo receptivo efectivo en $W$, y tras `L` capas el modelo puede atender `L × W` tokens hacia atrás.

### Atención dispersa / por bloques

Elige de antemano un patrón de dispersidad `N × N`. Tres formas canónicas:

- **Local + strided (OpenAI sparse transformer).** Atiende a los últimos $W$ tokens más cada `stride`-ésimo token anterior. Captura lo local y el largo alcance con $O(N \cdot \sqrt{N})$ de cómputo.
- **Longformer / BigBird.** Ventana local + un pequeño conjunto de tokens globales (p. ej. `[CLS]`) que atienden a todos y son atendidos por todos + enlaces aleatorios dispersos. Empíricamente, 2× de contexto a calidad igualada.
- **Native Sparse Attention (DeepSeek, 2025).** Se aprende qué bloques de `(Q, K)` importan; se saltan los bloques en cero a nivel de kernel. Compatible con FlashAttention.

La atención dispersa es una historia de ingeniería de kernels. La matemática es simple (enmascarar la matriz de puntuaciones); la ganancia viene de no cargar nunca las entradas en cero en la SRAM. FlashAttention-3 y la API FlexAttention de 2026 convierten los patrones dispersos personalizados en ciudadanos de primera clase en PyTorch.

### Atención diferencial (DIFF Transformer, 2024)

La atención normal tiene un problema de «attention sink»: softmax obliga a que cada fila sume 1, así que los tokens que no quieren atender a nada en particular descargan su peso en el primer token (o en los primeros). Esto roba capacidad que debería haber ido al contenido real.

La atención diferencial lo corrige calculando **dos** mapas de atención y restando:

```math
\begin{aligned}
A_1 &= \mathop{\mathrm{softmax}}(Q_1 K_1^T / \sqrt{d}) \\
A_2 &= \mathop{\mathrm{softmax}}(Q_2 K_2^T / \sqrt{d}) \\
\text{DiffAttn} &= (A_1 - \lambda \cdot A_2) V
\end{aligned}
```

donde $\lambda$ es un escalar aprendido (típicamente 0.5–0.8). A1 captura los pesos del contenido real; A2 captura el sumidero. La resta cancela el sumidero y reasigna peso a los tokens relevantes.

Resultados reportados (Microsoft 2024): 5–10% menos de perplejidad, 1.5–2× más de contexto efectivo a la misma longitud de entrenamiento, y una recuperación needle-in-haystack más precisa.

### Comparación de variantes

| Variante | Cómputo | Caché KV | Calidad vs. completa | Uso en producción |
|---------|---------|----------|-----------------|----------------|
| Atención completa | $O(N^2)$ | $O(N)$ por capa | línea base | la capa por defecto de todo modelo |
| SWA (ventana 1024) | $O(N \cdot W)$ | $O(W)$ por capa | -0.1 ppl, funciona bien con capas globales | Gemma 2/3, Phi-3-Long |
| Dispersa local + strided | $O(N \cdot \sqrt{N})$ | mixta | similar a SWA | OpenAI sparse transformer, Longformer |
| BigBird (local + global + aleatorio) | $O(N)$ aprox | mixta | iguala a la completa con 2× de contexto | BERT temprano de contexto largo |
| Native Sparse (DeepSeek-V3.2) | $O(N \cdot \text{fracción activa})$ | $O(N)$ | dentro de 0.05 ppl | DeepSeek-V3.2, 2025 |
| Diferencial | $O(2 \cdot N^2)$ | $O(2N)$ | -5 a -10% ppl | DIFF Transformer, modelos de principios de 2026 |

```figure
gqa-kv-sharing
```

## Constrúyelo

Ver `code/main.py`, o su versión en Rust `code/main.rs`. Para ejecutar la versión de Rust: `rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson`. Implementamos un comparador de máscaras causales que muestra, una al lado de la otra, la atención completa, SWA, local+strided y diferencial sobre una secuencia de juguete.

### Paso 1: máscara causal completa (línea base)

```python
def causal_mask(n):
    return [[0.0 if j <= i else float("-inf") for j in range(n)] for i in range(n)]
```

Línea base de la Lección 07. Triangular inferior; peso cero por encima de la diagonal.

### Paso 2: máscara causal de ventana deslizante

```python
def swa_mask(n, window):
    M = [[float("-inf")] * n for _ in range(n)]
    for i in range(n):
        lo = max(0, i - window + 1)
        for j in range(lo, i + 1):
            M[i][j] = 0.0
    return M
```

Un parámetro — `window`. Con `window >= n` recuperas la atención causal completa. Con `window = 1`, cada token solo se atiende a sí mismo.

### Paso 3: máscara dispersa local + strided

```python
def strided_mask(n, window, stride):
    M = [[float("-inf")] * n for _ in range(n)]
    for i in range(n):
        lo = max(0, i - window + 1)
        for j in range(lo, i + 1):
            M[i][j] = 0.0
        for j in range(0, i + 1, stride):
            M[i][j] = 0.0
    return M
```

Ventana local densa más cada `stride`-ésimo token hasta el inicio de la secuencia. El campo receptivo crece en pasos logarítmicos con capas adicionales.

### Paso 4: atención diferencial

```python
def diff_attention(Q1, K1, Q2, K2, V, lam):
    A1 = softmax_causal(Q1 @ K1.T / sqrt_d)
    A2 = softmax_causal(Q2 @ K2.T / sqrt_d)
    return (A1 - lam * A2) @ V
```

Dos pasadas de atención, restadas con un coeficiente de mezcla aprendido. En el código comparamos el mapa de calor del attention sink entre la atención simple y la diferencial, y vemos colapsar el sumidero.

### Paso 5: tamaños de la caché KV

Imprime el tamaño de caché por capa en $N = 131072$ para cada variante. Las variantes SWA y dispersas bajan 10–100×. La diferencial se duplica. Paga tu factura de memoria de forma consciente.

## Úsalo

Patrones de producción en 2026:

```python
from transformers import AutoModelForCausalLM
# Gemma 3 combina capas SWA (window=1024) y globales en una proporción de 5:1.
model = AutoModelForCausalLM.from_pretrained("google/gemma-3-27b-it")
# print(model.config.sliding_window, model.config.layer_types)
```

FlexAttention en PyTorch 2.5+ acepta una función de máscara:

```python
from torch.nn.attention.flex_attention import flex_attention, create_block_mask

def swa_pattern(b, h, q_idx, kv_idx):
    return (q_idx - kv_idx < 1024) & (q_idx >= kv_idx)

mask = create_block_mask(swa_pattern, B=batch, H=heads, Q_LEN=n, KV_LEN=n)
out = flex_attention(q, k, v, block_mask=mask)
```

Esto se compila en un kernel Triton personalizado. Está a menos del 10% de la velocidad de FlashAttention-3 en los patrones comunes, y la función de máscara es un callable de Python.

**Cuándo elegir cada una:**

- **Atención completa pura** — todas las capas hasta ~16K de contexto, o cuando la calidad de la recuperación es primordial.
- **Mezcla SWA + global** — contexto largo (>32K), entrenamiento e inferencia limitados por memoria. El valor por defecto de 2026 por encima de 32K.
- **Atención dispersa por bloques** — kernel a medida, patrón a medida. Reservada para cargas de trabajo especializadas (recuperación, audio).
- **Atención diferencial** — cualquier carga de trabajo donde la contaminación por attention sink hace daño (RAG de contexto largo, needle-in-haystack).

## Ponlo en producción

Ver `outputs/skill-attention-variant-picker.md`. La skill elige una topología de atención para un modelo nuevo, dada la longitud de contexto objetivo, las demandas de recuperación y el perfil de cómputo de entrenamiento/inferencia.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Verifica que SWA en `window=4` pone a cero todo lo que está fuera de los últimos 4 tokens en cada fila. Verifica que `window=n` reproduce la atención causal completa bit a bit.
2. **Intermedio.** Implementa SWA causal con `window=1024` sobre el capstone de la Lección 07. Entrena 1000 pasos sobre tinyshakespeare. ¿Cuánto empeora la val loss frente a la atención completa? ¿Cuánto baja la memoria pico?
3. **Difícil.** Implementa una mezcla de capas 5:1 al estilo Gemma-3 (5 SWA, 1 global) en el modelo capstone. Compara pérdida, memoria y calidad de generación contra las líneas base de solo SWA y solo global con parámetros equivalentes.
4. **Difícil.** Implementa atención diferencial con un $\lambda$ aprendido por cabeza. Entrena en una tarea sintética de recuperación (una aguja, 2000 distractores). Mide la precisión de recuperación frente a una línea base de atención simple con parámetros equivalentes.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Atención con ventana deslizante (SWA) | "Atención local" | Cada query atiende a sus últimos $W$ tokens; la caché KV se reduce a $O(W)$. |
| Campo receptivo efectivo | "Hasta dónde ve el modelo hacia atrás" | En una pila SWA de $L$ capas con ventana $W$, hasta $L \times W$ tokens. |
| Longformer / BigBird | "Local + global + aleatorio" | Patrones dispersos con unos pocos tokens globales que siempre atienden; enfoque temprano para contexto largo. |
| Native Sparse Attention | "El truco de kernel de DeepSeek" | Se aprende la dispersidad a nivel de bloque; se saltan los bloques en cero a nivel de kernel manteniendo la calidad. |
| Atención diferencial | "Dos mapas, uno se resta" | DIFF Transformer: del primer mapa de atención se resta un $\lambda$ aprendido multiplicado por un segundo mapa, para cancelar los attention sinks. |
| Attention sink (sumidero de atención) | "El peso se derrama al token 0" | La normalización por softmax obliga a que las filas sumen 1; las queries poco informativas descargan peso en la posición 0. |
| FlexAttention | "Máscara como Python" | API de PyTorch 2.5+ que compila funciones de máscara arbitrarias en kernels tipo FlashAttention. |
| Mezcla de tipos de capa | "5:1 SWA a global" | Intercalar capas de atención dispersa y de atención completa en una pila para mantener la calidad con menos memoria. |

## Lecturas adicionales

- [Beltagy, Peters, Cohan (2020). Longformer: The Long-Document Transformer](https://arxiv.org/abs/2004.05150) — el artículo canónico de ventana deslizante + tokens globales.
- [Zaheer et al. (2020). Big Bird: Transformers for Longer Sequences](https://arxiv.org/abs/2007.14062) — local + global + aleatorio.
- [Child et al. (2019). Generating Long Sequences with Sparse Transformers](https://arxiv.org/abs/1904.10509) — el patrón local+strided de OpenAI.
- [Gemma Team (2024). Gemma 2: Improving Open Language Models at a Practical Size](https://arxiv.org/abs/2408.00118) — la mezcla 1:1 SWA:global.
- [Gemma Team (2025). Gemma 3 technical report](https://arxiv.org/abs/2503.19786) — la mezcla 5:1 con ventana=1024 que hoy es el valor por defecto canónico.
- [Ye et al. (2024). Differential Transformer](https://arxiv.org/abs/2410.05258) — el artículo del DIFF Transformer.
- [Yuan et al. (2025). Native Sparse Attention](https://arxiv.org/abs/2502.11089) — la atención con dispersidad aprendida de DeepSeek-V3.2.
- [PyTorch — FlexAttention blog and docs](https://pytorch.org/blog/flexattention/) — referencia de la API para el patrón máscara-como-callable usado en Úsalo.