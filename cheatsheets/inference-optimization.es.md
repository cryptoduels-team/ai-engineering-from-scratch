---
id: inference-optimization
title: Inference Optimization: KV Cache, Quantization, Batching
code: IO
subtitle: KV cache, quantization, batching and speculation. Formulas, scheduler numbers and the mistakes that cost latency.
hue: 200
sources: phases/07-transformers-deep-dive/12-kv-cache-flash-attention, phases/10-llms-from-scratch/11-quantization, phases/10-llms-from-scratch/12-inference-optimization, phases/17-infrastructure-and-production/04-vllm-serving-internals, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding, phases/17-infrastructure-and-production/08-inference-metrics-goodput, phases/17-infrastructure-and-production/09-production-quantization
source_hash: 24eabbf93445b948
---

## Pipeline de inferencia
type: architecture
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

```arch
node | req | 1,1 | Request | queue and arrival | client
node | pc | 1,2 | PrefixCache | shared prompt trie | store
node | admit | 2,1 | Admit | free KV blocks | process
node | kv | 2,2 | KVCache | K and V per token | store
node | pre | 3,1 | Prefill | chunked prompt | gpu
node | dec | 3,2 | Decode | one token per step | gpu
edge | req | admit | arrive
edge | pc | pre | reuse prefix
edge | admit | pre | blocks free
edge | pre | dec | prompt done
edge | dec | kv | append
edge | kv | dec | read
```

## Un paso de decode
type: flow
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py

1. **Escribe**: `kv_cache.update` guarda el nuevo K y V de cada capa.
2. **Lee**: La cache devuelve los slices hasta la longitud actual.
3. **Atiende**: `scaled_dot_product_attention` corre sobre el prefijo cacheado.
4. **Avanza**: En un decode de un token, `kv_cache.advance(1)` mueve la longitud.

## Update core de softmax
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py

```python
new_m = max(m, *scores)                      # running max
if m == float("-inf"):
    exp_old = 0.0
else:
    exp_old = math.exp(m - new_m)            # rescale old sums
exp_new = [math.exp(sc - new_m) for sc in scores]
s = s * exp_old + sum(exp_new)               # running sum
```

## Referencia de tareas
type: task-table
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py, phases/10-llms-from-scratch/12-inference-optimization/code/main.py

| Tarea | Código |
|---|---|
| Cuenta bytes de la cache KV | `kv_cache_bytes(N, n_layers, n_heads_kv, d_head, dtype=2)` |
| Output de atención tiled | `tiled_softmax_dot(q, Ks, Vs, tile=4)` |
| Simula batching | `simulate_continuous_batching(requests, batch_size)` |
| Cachea un prefijo compartido | `PrefixCache(max_entries=1000)` |
| Specula tokens | `speculative_decode(draft_model, target_model, context, num_speculative=5)` |
| Verifica que la memoria alcance | `memory_budget(config, gpu_memory_gb)` |

## Valores por defecto
type: defaults
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py, phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `dtype` en `kv_cache_bytes` | 2 | Bytes por valor. fp16 o bf16 |
| `tile` en `tiled_softmax_dot` | 4 | Keys por tile |
| `max_entries` en `PrefixCache` | 1000 | Límite de nodos del trie |
| `num_speculative` | 5 | Tokens draft por ronda |
| `acceptance_rate` en `DraftModel` | 0.8 | Tasa de aceptación simulada |
| `CHUNK_SIZE` | 512 | Tokens de prefill por slice |
| `KV_BLOCK_SIZE` | 16 | Tokens por bloque KV |
| `KV_BLOCKS_AVAILABLE` | 1800 | Presupuesto de bloques toy |

## Fórmulas
type: concepts
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py, phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/10-llms-from-scratch/11-quantization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

- **Bytes de cache KV**: `2 * N * n_layers * n_heads_kv * d_head * dtype`.
- **KV por token**: dos tensors por capas, KV heads, tamaño de head y tamaño de item.
- **Softmax con max en corrida**: el output coincide con un softmax completo. Solo se sostiene un tile.
- **Conteo de bloques**: techo del total de tokens dividido por el tamaño de bloque.
- **Scale de cuantización**: abs max dividido por el máximo del rango entero.

## Solución de problemas
type: troubleshooting
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| El lookup del prefijo devuelve 0 | Los primeros tokens difieren, el walk del trie se detiene | Mantén el prompt compartido idéntico desde el token uno |
| El trie deja de insertar | Se alcanzó `max_entries` | Sube `max_entries` |
| Los slots del batch están ociosos | El batch estático espera el output más largo | Usa continuous batching |
| El decode se atasca con un prompt largo | El prefill no está chunked | Define `chunked` para que el prefill use `CHUNK_SIZE` |
| La especulación es más lenta | Baja tasa de aceptación | Mide la tasa antes de activarla |
| El modelo no cabe | Los pesos exceden la memoria de la GPU | Cuantiza o agrega GPUs |

## Glosario
type: glossary
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

- **Cache KV**: keys y values almacenados de tokens pasados, para no recalcularlos.
- **Prefill**: procesar todo el prompt antes del primer token de salida.
- **Decode**: producir un token de salida por paso.
- **TTFT**: Time to first token. Se marca cuando termina el prefill.
- **ITL**: Inter-token latency. Tiempo entre tokens de salida.

## Preguntas
type: qa
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py, phases/17-infrastructure-and-production/08-inference-metrics-goodput/code/main.py

- **¿Por qué almacenar K y V?** Cada paso de decode los lee en vez de recalcular el prefijo.
- **¿Por qué el batching estático desperdicia?** Cada fila espera la longitud de output más grande.
- **¿Por qué chunked prefill?** Un prompt largo bloquearía los tokens de decode de otras requests.
- **¿Por qué las herramientas de benchmark discrepan en TPOT?** Una cuenta el tiempo de TTFT en la tasa y la otra no.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py, phases/10-llms-from-scratch/12-inference-optimization/code/main.py

- Reporta latencia P99, no la media. Checa cada request contra los tres límites.
- Deriva el tamaño de chunk y el conteo de bloques de las constantes del scheduler.
- Mantén el prefijo del prompt compartido idéntico entre requests.
- Verifica la memoria KV contra el presupuesto antes de subir el batch size.