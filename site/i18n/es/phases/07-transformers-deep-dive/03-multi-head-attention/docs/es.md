# Atención Multi-Cabeza

> Una cabeza de atención aprende una relación a la vez. Ocho cabezas aprenden ocho. Las cabezas son gratis. Toma más de ellas.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 7 · 02 (Autoatención desde cero)
**Tiempo:** ~75 minutos

## El Problema

Una única cabeza de autoatención calcula una matriz de atención. Esa matriz captura un solo tipo de relación — normalmente la que minimiza la pérdida, sea cual sea la señal de entrenamiento. Si tus datos tienen concordancia sujeto-verbo, co-referencia, discurso de largo alcance y chunking sintáctico, todo enredado, una sola cabeza los difumina en una única distribución soft-max y pierde la mitad de la señal.

La solución del paper de Vaswani de 2017: ejecutar varias funciones de atención en paralelo, cada una con sus propias proyecciones Q, K, V, y concatenar las salidas. Cada cabeza opera en un subespacio más pequeño de dimensión $d_{\text{model}} / n_{\text{heads}}$. El total de parámetros se mantiene igual. El poder expresivo aumenta.

La atención multi-cabeza es la configuración por defecto con la que viene todo transformer en 2026. La única discusión es sobre *cuántas* cabezas y si las claves y los valores comparten proyecciones (Grouped-Query Attention, Multi-Query Attention, Multi-head Latent Attention).

## El Concepto

![Atención multicabeza: división, cálculo de la atención y concatenación](../assets/multi-head-attention.svg)

**Divide.** Toma `X` de forma `(N, d_model)`. Proyecta a Q, K, V, cada uno de forma `(N, d_model)`. Aplica reshape a `(N, n_heads, d_head)` donde $d_{\text{head}} = d_{\text{model}} / n_{\text{heads}}$. Transpón a `(n_heads, N, d_head)`.

**Atiende en paralelo.** Ejecuta la atención de producto punto escalado dentro de cada cabeza. Cada cabeza produce `(N, d_head)`. Las cabezas operan sobre subespacios distintos del embedding y nunca se comunican durante el cálculo de atención en sí.

**Concatena y proyecta.** Apila las cabezas de vuelta a `(N, d_model)` y multiplica por una matriz de salida aprendida `W_o` de forma `(d_model, d_model)`. `W_o` es donde las cabezas llegan a mezclarse.

**Por qué funciona.** Cada cabeza puede especializarse sin competir con las demás por el presupuesto de representación. Los estudios de probing de 2019–2024 muestran roles de cabeza distintos: cabezas posicionales, la cabeza que atiende al token anterior, cabezas de copia, cabezas de entidades nombradas, cabezas de inducción (que subyacen al aprendizaje en contexto).

**El linaje de variantes en 2026:**

| Variante | Cabezas Q | Cabezas K/V | Usado por |
|---------|---------|-----------|---------|
| Multi-head (MHA) | N | N | GPT-2, BERT, T5 |
| Multi-query (MQA) | N | 1 | PaLM, Falcon |
| Grouped-query (GQA) | N | G (p. ej. N/8) | Llama 2 70B, Llama 3+, Qwen 2+, Mistral |
| Multi-head latent (MLA) | N | comprimidas a bajo rango | DeepSeek-V2, V3 |

GQA es el estándar moderno porque reduce la memoria del KV-cache por un factor de $N/G$ manteniendo casi toda la calidad. MLA va más allá al comprimir K/V a un espacio latente y proyectar de vuelta en el momento del cómputo — cuesta FLOPs, ahorra mucha más memoria.

```figure
multihead-split
```

## Constrúyelo

### Paso 1: separar las cabezas a partir de la atención de una sola cabeza que ya tenemos

Toma el `SelfAttention` de la Lección 02 y envuélvelo con un par split/concat. Consulta `code/main.py` para una implementación en numpy; la lógica es:

```python
def split_heads(X, n_heads):
    n, d = X.shape
    d_head = d // n_heads
    return X.reshape(n, n_heads, d_head).transpose(1, 0, 2)  # (heads, n, d_head)

def combine_heads(H):
    h, n, d_head = H.shape
    return H.transpose(1, 0, 2).reshape(n, h * d_head)
```

Un reshape y una transposición. Sin bucles. Esto es exactamente lo que PyTorch hace bajo `nn.MultiheadAttention`.

### Paso 2: ejecutar la atención de producto punto escalado por cabeza

Cada cabeza recibe su propia porción de Q, K, V. La atención se convierte en un matmul por lotes:

```python
def mha_forward(X, W_q, W_k, W_v, W_o, n_heads):
    Q = X @ W_q
    K = X @ W_k
    V = X @ W_v
    Qh = split_heads(Q, n_heads)         # (heads, n, d_head)
    Kh = split_heads(K, n_heads)
    Vh = split_heads(V, n_heads)
    scores = Qh @ Kh.transpose(0, 2, 1) / np.sqrt(Qh.shape[-1])
    weights = softmax(scores, axis=-1)
    out = weights @ Vh                    # (heads, n, d_head)
    concat = combine_heads(out)
    return concat @ W_o, weights
```

En hardware real, `Qh @ Kh.transpose(...)` es un `bmm`. La GPU ve un único matmul por lotes de forma `(heads, N, d_head) × (heads, d_head, N) -> (heads, N, N)`. Añadir cabezas es gratis.

### Paso 3: la variante Grouped-Query Attention

Solo cambian las proyecciones de clave y de valor. Q obtiene `n_heads` grupos; K y V obtienen `n_kv_heads < n_heads` grupos y se repiten para igualar:

```python
def gqa_project(X, W, n_kv_heads, n_heads):
    kv = split_heads(X @ W, n_kv_heads)       # (kv_heads, n, d_head)
    repeat = n_heads // n_kv_heads
    return np.repeat(kv, repeat, axis=0)      # (n_heads, n, d_head)
```

En inferencia esto ahorra memoria porque solo viven `n_kv_heads` copias en la caché KV, no `n_heads`. Llama 3 70B usa 64 cabezas de consulta con 8 cabezas KV — una reducción de la caché de 8×.

### Paso 4: hacer probing de lo que aprendió cada cabeza

Ejecuta MHA sobre una frase corta con 4 cabezas. Para cada cabeza, imprime la matriz de atención `(N, N)`. Verás que cabezas distintas extraen estructuras distintas incluso con inicialización aleatoria — eso es en parte señal y en parte simetría rotacional de los subespacios.

## Úsalo

En PyTorch, la versión de una línea:

```python
import torch.nn as nn

mha = nn.MultiheadAttention(embed_dim=512, num_heads=8, batch_first=True)
```

GQA a partir de PyTorch 2.5+:

```python
from torch.nn.functional import scaled_dot_product_attention

# scaled_dot_product_attention selecciona Flash Attention automáticamente en CUDA.
# Para GQA, pasa Q de forma (B, n_heads, N, d_head) y K,V de forma
# (B, n_kv_heads, N, d_head). PyTorch se encarga de la repetición.
out = scaled_dot_product_attention(q, k, v, is_causal=True, enable_gqa=True)
```

**¿Cuántas cabezas?** Reglas prácticas extraídas de modelos en producción en 2026:

| Tamaño del modelo | d_model | n_heads | d_head |
|------------|---------|---------|--------|
| Pequeño (~125M) | 768 | 12 | 64 |
| Base (~350M) | 1024 | 16 | 64 |
| Grande (~1B) | 2048 | 16 | 128 |
| Frontera (~70B) | 8192 | 64 | 128 |

`d_head` casi siempre acaba siendo 64 o 128. Es la unidad de cuánto puede «ver» una cabeza. Baja de 32 y las cabezas empiezan a pelearse con el factor de escala $\sqrt{d_{\text{head}}}$; sube de 256 y pierdes el beneficio de «muchos pequeños especialistas».

## Ponlo en producción

Consulta `outputs/skill-mha-configurator.md`. La skill recomienda el número de cabezas, el número de cabezas KV y la estrategia de proyección para un nuevo transformer dados un presupuesto de parámetros, una longitud de secuencia y un objetivo de despliegue.

## Ejercicios

1. **Fácil.** Toma el MHA de `code/main.py` y cambia `n_heads` de 1 a 16 con `d_model=64` fijo. Grafica la pérdida de un modelo minúsculo de una capa en una tarea de copia sintética. ¿Más cabezas ayudan, se estancan o perjudican?
2. **Medio.** Implementa MQA (una cabeza KV compartida entre todas las cabezas de consulta). Mide cuánto cae el número de parámetros respecto al MHA completo. Calcula cuánto se reduce el tamaño del KV-cache en inferencia para N=2048.
3. **Difícil.** Implementa una versión minúscula de Multi-head Latent Attention: comprime K,V a un latente de rango `r`, guarda el latente en la caché KV y descomprímelo en el momento de la atención. ¿En qué `r` la memoria de la caché cae por debajo de 1/8 del MHA completo mientras la calidad se mantiene a menos de 1 bit del ppl de validación?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Head | «Un circuito de atención individual» | Una proyección Q/K/V de dimensión $d_{\text{head}} = d_{\text{model}} / n_{\text{heads}}$ con su propia matriz de atención. |
| d_head | «Dimensión de cabeza» | Ancho oculto por cabeza; casi siempre 64 o 128 en producción. |
| Split / combine | «Trucos de reshape» | `(N, d_model) ↔ (n_heads, N, d_head)` reshape+transposición alrededor de la atención. |
| W_o | «Proyección de salida» | La matriz `(d_model, d_model)` aplicada tras concatenar las cabezas; donde las cabezas se mezclan. |
| MQA | «Una sola cabeza KV» | Multi-Query Attention: una única proyección K/V compartida. La caché KV más pequeña, cierta pérdida de calidad. |
| GQA | «El estándar por defecto desde Llama 2» | Grouped-Query Attention con `n_kv_heads < n_heads`; se repiten para igualar a Q. |
| MLA | «El truco de DeepSeek» | Multi-head Latent Attention: K,V comprimidas a un latente de bajo rango, descomprimidas en el momento de atender. |
| Induction head | «El circuito detrás del aprendizaje en contexto» | Un par de cabezas que detectan ocurrencias previas y copian lo que las siguió. |

## Lecturas adicionales

- [Vaswani et al. (2017). Attention Is All You Need §3.2.2](https://arxiv.org/abs/1706.03762) — la especificación original de la atención multi-cabeza.
- [Shazeer (2019). Fast Transformer Decoding: One Write-Head is All You Need](https://arxiv.org/abs/1911.02150) — el paper de MQA.
- [Ainslie et al. (2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints](https://arxiv.org/abs/2305.13245) — cómo convertir MHA a GQA después del entrenamiento.
- [DeepSeek-AI (2024). DeepSeek-V2 Technical Report](https://arxiv.org/abs/2405.04434) — MLA y por qué supera a MHA/GQA en memoria de caché.
- [Olsson et al. (2022). In-context Learning and Induction Heads](https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html) — una mirada mecanicista a lo que las cabezas hacen realmente.