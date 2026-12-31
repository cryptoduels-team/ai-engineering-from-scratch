---
id: inference-optimization
title: Inference Optimization: KV Cache, Quantization, Batching
code: IO
subtitle: Caché KV, cuantización, lotes y decodificación especulativa. Fórmulas, parámetros del planificador y latencia.
hue: 200
sources: phases/07-transformers-deep-dive/12-kv-cache-flash-attention, phases/10-llms-from-scratch/11-quantization, phases/10-llms-from-scratch/12-inference-optimization, phases/17-infrastructure-and-production/04-vllm-serving-internals, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding, phases/17-infrastructure-and-production/08-inference-metrics-goodput, phases/17-infrastructure-and-production/09-production-quantization
source_hash: 24eabbf93445b948
---

## Pipeline de inferencia
type: architecture
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

```arch
node | req | 1,1 | Request | cola y llegada | client
node | pc | 1,2 | PrefixCache | trie de prompts compartidos | store
node | admit | 2,1 | Admisión | bloques KV libres | process
node | kv | 2,2 | KVCache | K y V por token | store
node | pre | 3,1 | Prefill | prompt en fragmentos | gpu
node | dec | 3,2 | Decode | un token por paso | gpu
edge | req | admit | llega
edge | pc | pre | reutiliza prefijo
edge | admit | pre | bloques libres
edge | pre | dec | prompt listo
edge | dec | kv | agrega
edge | kv | dec | lee
```

## Un paso de decodificación
type: flow
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py

1. **Escribe**: `kv_cache.update` guarda el nuevo K y V de cada capa.
2. **Lee**: La caché devuelve los slices hasta la longitud actual.
3. **Atiende**: `scaled_dot_product_attention` corre sobre el prefijo cacheado.
4. **Avanza**: En un decode de un token, `kv_cache.advance(1)` mueve la longitud.

## Actualización central de softmax
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py

```python
new_m = max(m, *scores)                      # máximo acumulado
if m == float("-inf"):
    exp_old = 0.0
else:
    exp_old = math.exp(m - new_m)            # ajusta las sumas anteriores
exp_new = [math.exp(sc - new_m) for sc in scores]
s = s * exp_old + sum(exp_new)               # suma acumulada
```

## Referencia de tareas
type: task-table
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py, phases/10-llms-from-scratch/12-inference-optimization/code/main.py

| Tarea | Código |
|---|---|
| Cuenta bytes de la caché KV | `kv_cache_bytes(N, n_layers, n_heads_kv, d_head, dtype=2)` |
| Salida de atención por bloques | `tiled_softmax_dot(q, Ks, Vs, tile=4)` |
| Simula batching | `simulate_continuous_batching(requests, batch_size)` |
| Guarda en caché un prefijo común | `PrefixCache(max_entries=1000)` |
| Especula tokens | `speculative_decode(draft_model, target_model, context, num_speculative=5)` |
| Verifica que la memoria alcance | `memory_budget(config, gpu_memory_gb)` |

## Valores por defecto
type: defaults
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py, phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `dtype` en `kv_cache_bytes` | 2 | Bytes por valor. fp16 o bf16 |
| `tile` en `tiled_softmax_dot` | 4 | Claves por tile |
| `max_entries` en `PrefixCache` | 1000 | Límite de nodos del trie |
| `num_speculative` | 5 | Tokens de borrador por ronda |
| `acceptance_rate` en `DraftModel` | 0.8 | Tasa de aceptación simulada |
| `CHUNK_SIZE` | 512 | Tokens por bloque de procesamiento inicial |
| `KV_BLOCK_SIZE` | 16 | Tokens por bloque KV |
| `KV_BLOCKS_AVAILABLE` | 1800 | Presupuesto de bloques del juguete |

## Fórmulas
type: concepts
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py, phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/10-llms-from-scratch/11-quantization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

- **Bytes de caché KV**: `2 * N * n_layers * n_heads_kv * d_head * dtype`.
- **KV por token**: dos tensores por capas, cabezas KV, tamaño de cabeza y tamaño de ítem.
- **Softmax con máximo acumulado**: equivale al cálculo completo, pero solo necesita un bloque en memoria.
- **Conteo de bloques**: techo del total de tokens dividido por el tamaño de bloque.
- **Escala de cuantización**: abs max dividido por el máximo del rango entero.

## Solución de problemas
type: troubleshooting
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| El lookup del prefijo devuelve 0 | Los primeros tokens difieren, el recorrido del trie se detiene | Mantén el prompt compartido idéntico desde el token uno |
| El trie deja de insertar | Se alcanzó `max_entries` | Sube `max_entries` |
| Los slots del batch están ociosos | El batch estático espera la salida más larga | Usa continuous batching |
| El decode se atasca con un prompt largo | El prefill no está en fragmentos | Define `chunked` para que el prefill use `CHUNK_SIZE` |
| La especulación es más lenta | Baja tasa de aceptación | Mide la tasa antes de activarla |
| El modelo no cabe | Los pesos exceden la memoria de la GPU | Cuantiza o agrega GPUs |

## Glosario
type: glossary
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py

- **Caché KV**: keys y values almacenados de tokens pasados, para no recalcularlos.
- **Prefill**: procesar todo el prompt antes del primer token de salida.
- **Decode**: producir un token de salida por paso.
- **TTFT**: tiempo hasta el primer token. Se marca cuando termina el prefill.
- **ITL**: latencia entre tokens. Tiempo entre tokens de salida.

## Preguntas
type: qa
from: phases/10-llms-from-scratch/12-inference-optimization/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py, phases/17-infrastructure-and-production/08-inference-metrics-goodput/code/main.py

- **¿Por qué almacenar K y V?** Cada paso de decode los lee en vez de recalcular el prefijo.
- **¿Por qué el batching estático desperdicia?** Cada fila espera la longitud de salida más grande.
- **¿Por qué dividir el procesamiento inicial en bloques?** Un prompt largo podría bloquear la generación de otras solicitudes.
- **¿Por qué difieren las mediciones de TPOT?** Algunas herramientas incluyen el tiempo hasta el primer token y otras no.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput/code/main.py, phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py, phases/10-llms-from-scratch/12-inference-optimization/code/main.py

- Informa la latencia P99, no la media. Comprueba los tres límites de cada solicitud.
- Calcula el tamaño del fragmento y la cantidad de bloques a partir de las constantes del planificador.
- Conserva el mismo prefijo del prompt en todas las solicitudes.
- Verifica la memoria KV contra el presupuesto antes de subir el batch size.