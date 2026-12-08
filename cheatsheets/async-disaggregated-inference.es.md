---
id: async-disaggregated-inference
title: Async, Hogwild and Disaggregated Inference
code: AD
subtitle: Share, split, route and offload the KV cache. Formulas, crossover numbers and the cases where each method loses.
hue: 170
sources: phases/10-llms-from-scratch/22-async-hogwild-inference, phases/17-infrastructure-and-production/11-multi-region-kv-locality, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache
source_hash: 72cc74e8fb23f65f
---

## Ideas centrales
type: concepts
from: phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md

- **Prefill**: un forward sobre el prompt completo. Compute-bound.
- **Decode**: un token a la vez. Lee todos los pesos. Memory-bandwidth-bound.
- **Hogwild!**: N copias de un LLM escriben a un KV cache compartido.
- **Coordinación emergente**: los modelos de razonamiento dividen el trabajo sin fine-tuning.
- **RoPE**: las posiciones son rotaciones, así que las entradas compartidas del cache siguen válidas.
- **Disaggregation**: pool de prefill y pool de decode. El KV se mueve entre ellos.
- **Cache-aware routing**: envía el request a la réplica que sostiene su prefijo.
- **KV offloading**: el KV cache sale de la GPU hacia DRAM de CPU, y luego disco.

## Cuatro métodos lado a lado
type: comparison
span: 2
from: phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md

| Factor | Hogwild! | Disaggregation | Cache-aware routing | LMCache |
|---|---|---|---|---|
| Qué hace | N workers, un KV cache compartido | Prefill y decode en pools separados | Routea por match de hash de prefijo | KV cross-engine en DRAM de CPU + disco |
| Gana cuando | Razonamiento largo, p alta | Prompts >512 tokens + outputs >200 tokens | Los prefijos se repiten entre réplicas | El KV excede la HBM |
| Pierde cuando | Chat interactivo corto | Cluster pequeño (< 4 GPUs) | El RTT cross-region supera el prefill ahorrado | Contextos cortos (<1K tokens) |
| Número | 1.8x con p = 0.7, N = 4 | ~6x DeepSeek-R1 en GB200 NVL72 | ~80 ms en hit vs ~800 ms en miss | 3-5% de overhead a baja presión |
| Estado | Research, abril 2026 | Dynamo 1.0 GA, llm-d 0.5 | vLLM Router, llm-d router | Path async de vLLM 0.11.0 |

## Stack de serving disaggregated
type: architecture
from: phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md

```arch
node | client | 1,1 | Client | request | client
node | router | 2,1 | Router | cache-aware, KV events | process
node | prefill | 3,1 | Prefill pool | compute-heavy | gpu
node | decode | 3,2 | Decode pool | memory-heavy | gpu
node | lmc | 2,2 | LMCache | CPU DRAM + Ceph/S3 | store
edge | client | router | prompt
edge | router | prefill | prompt only
edge | prefill | decode | KV over NIXL
edge | decode | lmc | unused KV
edge | decode | client | tokens
```

## Un paso de Hogwild!
type: flow
from: phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md, phases/10-llms-from-scratch/22-async-hogwild-inference/code/main.py

1. **Prompt**: le dice a cada worker que es una de N instancias y que evite trabajo redundante.
2. **Worker**: lee el cache compartido completo, incluidos tokens de otros workers.
3. **Worker**: ve el trabajo ya hecho y elige un sub-goal distinto.
4. **Worker**: escribe un token en la siguiente posición del cache.
5. **Cache**: el orden viene del tiempo de llegada de la escritura. No hay índice por worker.
6. **Otros workers**: ven el token de inmediato en su siguiente paso.

## Modelos de costo en el código
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/22-async-hogwild-inference/code/main.py, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/code/main.py

```python
def expected_speedup(T_serial: int, p: float, c: int, N: int,
                     steps_per_worker: int) -> float:
    parallel = T_serial * ((1 - p) + p / N) + c * N  # Amdahl plus coordination
    return T_serial / parallel

def ms_disaggregated(prompt: int, output: int, use_rdma: bool = True) -> float:
    prefill_ms = prompt / PREFILL_TOK_PER_MS
    kv_bytes = prompt * KV_BYTES_PER_TOKEN_70B_FP8
    transport = NIXL_RDMA_GB_S if use_rdma else NIXL_TCP_GB_S
    transfer_ms = (kv_bytes / 1e9) / transport * 1000  # the transfer tax
    decode_ms = output / DECODE_TOK_PER_MS_DECODE_GPU  # faster decode pool
    return prefill_ms + transfer_ms + decode_ms
```

## Corre los simuladores
type: task-table
span: 2
from: phases/10-llms-from-scratch/22-async-hogwild-inference/code/main.py, phases/17-infrastructure-and-production/11-multi-region-kv-locality/code/main.py, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/code/main.py, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/code/main.py

| Tarea | Código |
|---|---|
| Hogwild! baseline, un worker | `run_hogwild(n_workers=1, step_budget=200, target_per_category=100, coordination_weight=0.8)` |
| Hogwild! con dos workers | `run_hogwild(n_workers=2, step_budget=200, target_per_category=100, coordination_weight=0.8)` |
| Barrer la coordinación | `for cw in (0.0, 0.2, 0.5, 0.8, 1.0):` |
| Comparar tres routers | `for strategy in ("ROUND_ROBIN", "REGIONAL", "GLOBAL"):` |
| Tiempo de request colocated | `ms_colocated(prompt, output)` |
| Disaggregated sobre TCP | `ms_disaggregated(prompt, output, use_rdma=False)` |
| Comparar configs de offload | `for cfg in ("NATIVE_ONLY", "CPU_OFFLOAD", "LMCACHE"):` |

## Constantes en los simuladores
type: defaults
from: phases/17-infrastructure-and-production/11-multi-region-kv-locality/code/main.py, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/code/main.py, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `CACHE_HIT_MS` | 80 | TTFT con el prefijo residente |
| `CACHE_MISS_MS` | 800 | TTFT con un prefill frío |
| `REPLICAS_PER_REGION` | 4 | Tres regiones |
| `PREFILL_TOK_PER_MS` | 40.0 | Por GPU |
| `KV_BYTES_PER_TOKEN_70B_FP8` | 125_000 | Tamaño de KV por token |
| `NIXL_RDMA_GB_S` | 100 | Tasa de transferencia RDMA |
| `NIXL_TCP_GB_S` | 10 | Tasa de fallback TCP |
| `KV_BLOCK_TOKENS` | 16 | Tokens por bloque de KV |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md, phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El hit rate de prefijo cae a 8% | ALB round-robin | Router cache-aware por hash de prefijo |
| Una réplica rehúsa arrancar tras failover | Falta config de tokenizer o cuantización | Manifiesto DR de tres archivos |
| Disaggregated es más lento | Prompts cortos, impuesto de transferencia | Coloca en un mismo nodo prompts < 512 tokens |
| El mismo prompt de 2K se re-prefillea | Preemption a 100% de HBM | LMCache u offload nativo a CPU |
| La ruta cross-region sube el TTFT | 440 ms de round-trip | Mantén el routing regional |
| Un request de EU se sirve en us-east-1 | El router ignora la residencia | Particiona los routers por residencia |
| El speedup de Hogwild! baja de 1 | Los workers duplican trabajo | Usa un modelo de razonamiento |
| La ganancia de Hogwild! baja de 1.3x | La coordinación domina | Vuelve a un solo worker |

## Cuándo usar X
type: tips
from: phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md, phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md

- Usa Dynamo para un orquestador managed por encima del stack.
- Usa llm-d para primitivas nativas de Kubernetes.
- Usa offload nativo a CPU cuando un motor tiene presión de HBM.
- Usa LMCache cuando muchos motores comparten prefijos.
- Usa Hogwild! en un solo nodo. Cross-node es un desastre de latencia.
- Sube Hogwild! a N=4 solo si dos workers dan más de 1.5x.

## Preguntas y respuestas
type: qa
from: phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md

- **¿Costo de transferencia de KV?** 20-80 ms para KV de prompt 4K en 70B FP8 sobre NIXL.
- **¿Hogwild! con spec decode?** Los speedups se multiplican. 3x y 1.8x dan 5.4x.
- **¿Por qué minimizar prefill más red?** Una ruta cross-region agrega un round-trip de 440 ms al request. Compáralo con el prefill que ahorra un cache hit.
- **¿Qué rompe el DR en el 32% de los casos?** Configs de tokenizer o cuantización faltantes.
- **¿Desperdicio de colocation?** 20-40% del tiempo de GPU en el recurso equivocado.

## Glosario
type: glossary
from: phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md, phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md

- **NIXL**: transporte de Dynamo para KV. RDMA/InfiniBand o fallback TCP.
- **RTT**: round-trip time. ~75 ms US-EU, ~220 ms US-APAC.
- **p**: la fracción del trabajo que puede correr en paralelo.
- **c**: overhead de coordinación en tokens para cada worker.
- **UCCL**: capa de networking de llm-d 0.5.