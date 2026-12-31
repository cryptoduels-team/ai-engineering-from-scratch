# KV Cache, Flash Attention y optimización de inferencia

> El entrenamiento es paralelo y está limitado por FLOPs. La inferencia es serial y está limitada por memoria. Distinto cuello de botella, distintos trucos.

**Tipo:** Construir
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 02 (Self-Attention), Fase 7 · 05 (Full Transformer), Fase 7 · 07 (GPT)
**Tiempo:** ~75 minutos

## El problema

Un decodificador autoregresivo ingenuo hace $O(N^2)$ de trabajo para generar $N$ tokens: en cada paso recalcula la atención sobre el prefijo completo. Para una respuesta de 4K tokens son 16M de operaciones de atención, la mayoría redundantes. Cada estado oculto de un token del prefijo es determinista una vez computado — solo necesitas ejecutar la query del nuevo token contra las keys y values cacheados de todo lo anterior.

Además, la atención en sí misma mueve muchos datos. La atención estándar materializa una matriz de scores N×N, una salida de softmax N×d, una salida final N×d — demasiadas lecturas y escrituras en HBM. Para N≥2K, la atención se vuelve limitada por memoria antes de volverse limitada por FLOPs. Los kernels de atención clásicos infrautilizan las GPUs modernas por un factor de 4–10×.

Dos optimizaciones, ambas de Dao et al., llevaron la inferencia de frontera de "lenta" a "rápida":

1. **KV cache.** Almacena los vectores K y V de cada token del prefijo. La atención de cada nuevo token es una query contra las keys cacheadas. La inferencia se reduce de $O(N^2)$ a $O(N)$ por paso de generación.
2. **Flash Attention.** Divide el cálculo de la atención en tiles para que la matriz N×N completa nunca llegue a HBM. Todo el softmax + matmul ocurre en SRAM. Aceleración de 2–4× en tiempo de reloj en A100; 5–10× en H100 con FP8.

Para 2026 ambas son universales. Todos los stacks de inferencia de producción (vLLM, TensorRT-LLM, SGLang, llama.cpp) las asumen. Todos los modelos de frontera se lanzan con Flash Attention habilitado.

## El concepto

![Crecimiento de la caché KV y división en bloques de Flash Attention](../assets/kv-cache-flash-attn.svg)

### La matemática del KV cache

Por capa de decodificador, por token, sobre todas las cabezas KV:

```
bytes_per_token_per_layer = 2 * n_kv_heads * d_head * dtype_size
                          ^
                          K y V
```

Para un modelo de 7B con 32 capas, 32 cabezas (todas usadas para K y V), d_head=128, fp16:

```
por token por capa = 2 * 32 * 128 * 2 = 16384 bytes (16 KiB)
por token (32 capas) = 512 KiB
por contexto de 32K = 16 GiB
```

Para Llama 3 70B (80 capas, d_head=128, GQA con 8 cabezas KV):

```
por token por capa = 2 * 8 * 128 * 2 = 4096 bytes (4 KiB)
por contexto de 32K = 10 GiB
```

Esos 10 GiB a 32K crecen a 40 GiB a 128K, que es toda una A100 de 40 GB solo para el KV cache con batch size 1.

**GQA es la gran ganancia del KV cache.** MHA con 64 cabezas KV sería 8x más grande, unos 80 GiB a 32K. MLA comprime aún más.

Arrastra las dimensiones y observa cómo cambia el tamaño del cache. Sube la longitud de secuencia o el batch y mira qué tan rápido rebasa una sola GPU:

```figure
kv-cache-sizer
```

### Flash Attention — el truco del tiling

Atención estándar:

```
S = Q @ K^T          (lectura HBM, N×N, escritura HBM)
P = softmax(S)       (lectura HBM, escritura HBM)
O = P @ V            (lectura HBM, escritura HBM)
```

Tres viajes de ida y vuelta a HBM. En H100, el ancho de banda de HBM es 3 TB/s; el de SRAM es 30 TB/s. Cada viaje a HBM es una ralentización de factor 10 frente a mantener todo on-chip.

Flash Attention:

```
para cada bloque de Q (tamaño de tile ~128 × 128):
    cargar Q_tile en SRAM
    para cada bloque de K, V:
        cargar K_tile, V_tile en SRAM
        calcular S_tile = Q_tile @ K_tile^T    (SRAM)
        agregación de softmax acumulativa      (SRAM)
        acumular en O_tile                     (SRAM)
    escribir O_tile en HBM
```

Un viaje a HBM por tile. La huella de memoria total baja de $O(N^2)$ a $O(N)$. El pase hacia atrás recalcula algunos valores del pase hacia adelante en lugar de almacenarlos — otra ganancia de memoria.

**Truco numérico.** El softmax acumulativo mantiene `(max, sum)` entre tiles para que la normalización final sea exacta. No es una aproximación — Flash Attention produce una salida bit-idéntica a la atención estándar (salvo la no asociatividad de fp16).

**Evolución de versiones:**

| Versión | Año | Cambio clave | Aceleración en hardware de referencia |
|---------|------|-----------|-------------------------------|
| Flash 1 | 2022 | Kernel de SRAM en tiles | 2× en A100 |
| Flash 2 | 2023 | Mejor paralelismo, orden causal primero | 3× en A100 |
| Flash 3 | 2024 | Asincronía de Hopper, FP8 | 1.5–2× en H100 (~740 TFLOPs FP16) |
| Flash 4 | 2026 | Pipeline de 5 etapas en Blackwell, exp2 en software | Inferencia primero (solo forward al inicio) |

Flash 4 es solo de pase hacia adelante al lanzamiento. El entrenamiento sigue usando Flash 3. El soporte de GQA y varlen para Flash 4 está pendiente (mediados de 2026).

### Decodificación especulativa — la otra ganancia de latencia

Un modelo barato propone N tokens. El modelo grande verifica todos los N en paralelo. Si la verificación acepta k tokens, pagaste 1 pase hacia adelante del modelo grande por k generaciones. Típicamente k=3–5 en código y prosa.

Predeterminados de 2026:
- **EAGLE 2 / Medusa.** Cabezas de borrador (draft) integradas que comparten los estados ocultos del verificador. Aceleración de 2–3× sin pérdida de calidad.
- **Decodificación especulativa con modelo draft.** Aceleración de 2–4× en hardware de consumo.
- **Lookahead decoding.** Iteración de Jacobi; no necesita modelo draft. Nicho, pero gratis.

### Continuous batching

Inferencia por lotes clásica: esperar a que termine la secuencia más lenta y recién entonces iniciar un nuevo lote. Desperdicia GPU cuando las respuestas cortas terminan temprano.

Continuous batching (introducido por primera vez en Orca, ahora en vLLM, TensorRT-LLM, SGLang): inserta nuevas solicitudes en el lote tan pronto las antiguas terminan. Ganancia de rendimiento de 5–10× para cargas de chat típicas.

### PagedAttention — el KV cache como memoria virtual

La característica insignia de vLLM. El KV cache se asigna en bloques de 16 tokens; una tabla de páginas mapea posiciones lógicas a bloques físicos. Permite compartir KV entre muestras paralelas (beam search, muestreo paralelo), hacer hot-swap de prefijos para prompt caching y desfragmentar memoria. Mejora de 4× en rendimiento frente a la asignación contigua ingenua.

```figure
flash-attention-memory
```

## Constrúyelo

```figure
iso-machine {"machine":"kv-cache"}
```

Ver `code/main.py`, o su port a Rust `code/main.rs`. Para ejecutar la versión en Rust: `rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson`. Implementamos:

1. Un ingenuo decodificador incremental $O(N^2)$.
2. Un decodificador con KV cache $O(N)$.
3. Un softmax en tiles que simula el algoritmo de máximo acumulado de Flash Attention.

### Paso 1: KV cache

```python
class KVCache:
    def __init__(self, n_layers, n_heads, d_head):
        self.K = [[[] for _ in range(n_heads)] for _ in range(n_layers)]
        self.V = [[[] for _ in range(n_heads)] for _ in range(n_layers)]

    def append(self, layer, head, k, v):
        self.K[layer][head].append(k)
        self.V[layer][head].append(v)

    def read(self, layer, head):
        return self.K[layer][head], self.V[layer][head]
```

Simple: seguir haciendo crecer los vectores K, V por token en listas por capa y por cabeza.

### Paso 2: softmax en tiles

```python
def tiled_softmax_dot(q, K, V, tile=4):
    """Flash-attention-style softmax(qK^T)V with running max/sum."""
    m = float("-inf")
    s = 0.0
    out = [0.0] * len(V[0])
    for start in range(0, len(K), tile):
        k_block = K[start:start + tile]
        v_block = V[start:start + tile]
        scores = [sum(qi * ki for qi, ki in zip(q, k)) for k in k_block]
        new_m = max(m, *scores)
        exp_old = math.exp(m - new_m) if m != float("-inf") else 0.0
        exp_new = [math.exp(sc - new_m) for sc in scores]
        s = s * exp_old + sum(exp_new)
        for j in range(len(out)):
            out[j] = out[j] * exp_old + sum(e * v[j] for e, v in zip(exp_new, v_block))
        m = new_m
    return [o / s for o in out]
```

Salida bit-idéntica a `softmax(qK) V` de una sola pasada, pero en todo momento el conjunto de trabajo es un bloque de `tile × d_head`, no el `N × d_head` completo.

### Paso 3: comparar decodificación ingenua vs. cacheada

Cuenta las operaciones de atención. Ambos decodificadores hacen las mismas comparaciones query-key: el paso `t` atiende sobre `t` tokens, así que el total es 1 + 2 + ... + N = N(N+1)/2. El código usa N = 10 e imprime 55 por cada decodificador. Para una generación de 100 tokens, ambos hacen 5050 comparaciones. El cache ahorra las proyecciones K y V. Sin cache, cada paso vuelve a calcular K y V para el prefijo completo, así que una generación de 100 tokens calcula 5050 estados de token. Con cache, la K y la V de cada token se calculan una sola vez, así que la misma generación calcula 100 estados de token.

## Úsalo

```python
# En los modelos de solo decodificador, Transformers de Hugging Face activa automáticamente la caché KV en generate().
from transformers import AutoModelForCausalLM
model = AutoModelForCausalLM.from_pretrained(
    "meta-llama/Llama-3.2-3B",
    attn_implementation="flash_attention_2",  # usa FA3 si la GPU es Hopper
    torch_dtype="bfloat16",
)
# generate() uses KV cache automatically
```

vLLM en producción:

```bash
pip install vllm
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --tensor-parallel-size 4 \
    --max-model-len 32768 \
    --enable-prefix-caching \
    --kv-cache-dtype fp8
```

El prefix caching entre solicitudes es una gran victoria de 2026 — el mismo system prompt, los ejemplos few-shot o un documento de contexto largo reutilizan KV entre llamadas. Para cargas de trabajo de agentes con prompts de herramientas repetidos, el prefix caching da de forma rutinaria una ganancia de rendimiento de 5×.

## Despliégalo

Ver `outputs/skill-inference-optimizer.md`. La skill elige la implementación de atención, la estrategia de KV cache, la cuantización y la decodificación especulativa para un nuevo despliegue de inferencia.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Confirma que los decodificadores ingenuo y cacheado producen la misma salida; nota la diferencia en el número de operaciones.
2. **Medio.** Implementa prefix caching: dado un prompt P y varias completions, ejecuta un pase hacia adelante sobre P para llenar el KV cache y luego ramifica por completion. Mide la aceleración frente a re-codificar P para cada una.
3. **Difícil.** Implementa un PagedAttention de juguete: KV cache en bloques fijos de 16 tokens con una free-list. Cuando una secuencia termina, devuelve sus bloques al pool. Simula 1.000 completions de chat con longitudes variables. Compara la fragmentación de memoria frente a la asignación contigua.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| KV cache | "El truco que hace rápida la decodificación" | K y V almacenados de cada token del prefijo; las nuevas queries atienden a ellos en lugar de recalcular. |
| HBM | "Memoria principal de la GPU" | High Bandwidth Memory; 80 GB en H100, 192 GB en B200. ~3 TB/s de ancho de banda. |
| SRAM | "Memoria on-chip" | Memoria rápida por SM, ~256 KB por SM en H100. ~30 TB/s de ancho de banda. |
| Flash Attention | "Kernel de atención en tiles" | Calcula la atención sin materializar N×N en HBM. |
| Continuous batching | "Batching sin esperas" | Sustituye secuencias terminadas por nuevas sin vaciar el lote. |
| PagedAttention | "Lo insignia de vLLM" | KV cache asignado en bloques fijos con una tabla de páginas; elimina la fragmentación. |
| Prefix caching | "Reutilizar prompts largos" | Cachea el KV de un prefijo compartido entre solicitudes; gran recorte de coste para agentes. |
| Speculative decoding | "Borrador + verificación" | Un modelo draft barato propone tokens; el modelo grande verifica k en un solo pase. |

## Lecturas adicionales

- [Dao et al. (2022). FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness](https://arxiv.org/abs/2205.14135) — Flash 1.
- [Dao (2023). FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning](https://arxiv.org/abs/2307.08691) — Flash 2.
- [Shah et al. (2024). FlashAttention-3: Fast and Accurate Attention with Asynchrony and Low-precision](https://arxiv.org/abs/2407.08608) — Flash 3.
- [FlashAttention-4 release notes (Dao-AILab, 2026)](https://github.com/Dao-AILab/flash-attention) — el pipeline de 5 etapas de Blackwell y el truco del exp2 en software; lee el README del repo para conocer las advertencias del lanzamiento solo-forward que menciona esta lección.
- [Kwon et al. (2023). Efficient Memory Management for Large Language Model Serving with PagedAttention](https://arxiv.org/abs/2309.06180) — el paper de vLLM.
- [Leviathan et al. (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) — decodificación especulativa.
- [Li et al. (2024). EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty](https://arxiv.org/abs/2401.15077) — el paper de EAGLE-1/2 sobre el enfoque de draft integrado que cita la lección.
- [Cai et al. (2024). Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads](https://arxiv.org/abs/2401.10774) — el enfoque de Medusa, mencionado junto a EAGLE.
- [vLLM docs — PagedAttention](https://docs.vllm.ai/en/latest/design/kernel/paged_attention.html) — la referencia canónica para profundizar en el diseño de bloques de 16 tokens y de la tabla de páginas.