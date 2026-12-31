---
id: async-disaggregated-inference
title: Async, Hogwild and Disaggregated Inference
code: AD
subtitle: Comparte, divide, enruta y transfiere la caché KV. Compara los costos y límites de cada método.
hue: 170
sources: phases/10-llms-from-scratch/22-async-hogwild-inference, phases/17-infrastructure-and-production/11-multi-region-kv-locality, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache
source_hash: 72cc74e8fb23f65f
---

## Ideas centrales
type: concepts
from: phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md

- **Prefill**: un pase hacia adelante sobre el prompt completo. Limitado por el cómputo.
- **Decode**: un token a la vez. Lee todos los pesos. Limitado por el ancho de banda de memoria.
- **Hogwild!**: N copias de un LLM escriben a una caché KV compartida.
- **Coordinación emergente**: los modelos de razonamiento dividen el trabajo sin ajuste fino.
- **RoPE**: las posiciones son rotaciones, así que las entradas compartidas de la caché siguen válidas.
- **Desagregación**: un pool de prefill y un pool de decode. El KV se mueve entre ellos.
- **Enrutado consciente de la caché**: envía la petición a la réplica que sostiene su prefijo.
- **Descarga de KV**: la caché KV sale de la GPU hacia DRAM de CPU, y luego a disco.

## Cuatro métodos lado a lado
type: comparison
span: 2
from: phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md

| Factor | Hogwild! | Disaggregation | Cache-aware routing | LMCache |
|---|---|---|---|---|
| Qué hace | N workers, una caché KV compartida | Prefill y decode en pools separados | Enruta por coincidencia del hash de prefijo | KV entre motores en DRAM de CPU + disco |
| Gana cuando | Razonamiento largo, p alta | Prompts >512 tokens + salidas >200 tokens | Los prefijos se repiten entre réplicas | El KV excede la HBM |
| Pierde cuando | Chat interactivo corto | Clúster pequeño (< 4 GPUs) | El RTT entre regiones supera el prefill ahorrado | Contextos cortos (<1K tokens) |
| Número | 1.8x con p = 0.7, N = 4 | ~6x DeepSeek-R1 en GB200 NVL72 | ~80 ms en acierto vs ~800 ms en fallo | 3-5% de sobrecarga a baja presión |
| Estado | Investigación, abril 2026 | Dynamo 1.0 GA, llm-d 0.5 | vLLM Router, llm-d router | Ruta asíncrona de vLLM 0.11.0 |

## Infraestructura de inferencia desagregada
type: architecture
from: phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md

```arch
node | client | 1,1 | Cliente | petición | client
node | router | 2,1 | Enrutador | consciente de la caché, eventos KV | process
node | prefill | 3,1 | Pool de prefill | intensivo en cómputo | gpu
node | decode | 3,2 | Pool de decode | intensivo en memoria | gpu
node | lmc | 2,2 | LMCache | CPU DRAM + Ceph/S3 | store
edge | client | router | prompt
edge | router | prefill | solo prompt
edge | prefill | decode | KV por NIXL
edge | decode | lmc | KV sin usar
edge | decode | client | tokens
```

## Un paso de Hogwild!
type: flow
from: phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md, phases/10-llms-from-scratch/22-async-hogwild-inference/code/main.py

1. **Prompt**: le dice a cada worker que es una de N instancias y que evite trabajo redundante.
2. **Worker**: lee la caché compartida completa, incluidos tokens de otros workers.
3. **Worker**: ve el trabajo ya hecho y elige un subobjetivo distinto.
4. **Worker**: escribe un token en la siguiente posición de la caché.
5. **Caché**: el orden viene del tiempo de llegada de la escritura. No hay índice por worker.
6. **Otros workers**: ven el token de inmediato en su siguiente paso.

## Modelos de costo en el código
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/22-async-hogwild-inference/code/main.py, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/code/main.py

```python
def expected_speedup(T_serial: int, p: float, c: int, N: int,
                     steps_per_worker: int) -> float:
    parallel = T_serial * ((1 - p) + p / N) + c * N  # ley de Amdahl más coordinación
    return T_serial / parallel

def ms_disaggregated(prompt: int, output: int, use_rdma: bool = True) -> float:
    prefill_ms = prompt / PREFILL_TOK_PER_MS
    kv_bytes = prompt * KV_BYTES_PER_TOKEN_70B_FP8
    transport = NIXL_RDMA_GB_S if use_rdma else NIXL_TCP_GB_S
    transfer_ms = (kv_bytes / 1e9) / transport * 1000  # costo de transferencia
    decode_ms = output / DECODE_TOK_PER_MS_DECODE_GPU  # grupo de decodificación más rápido
    return prefill_ms + transfer_ms + decode_ms
```

## Ejecuta los simuladores
type: task-table
span: 2
from: phases/10-llms-from-scratch/22-async-hogwild-inference/code/main.py, phases/17-infrastructure-and-production/11-multi-region-kv-locality/code/main.py, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/code/main.py, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/code/main.py

| Tarea | Código |
|---|---|
| Hogwild! baseline, un worker | `run_hogwild(n_workers=1, step_budget=200, target_per_category=100, coordination_weight=0.8)` |
| Hogwild! con dos workers | `run_hogwild(n_workers=2, step_budget=200, target_per_category=100, coordination_weight=0.8)` |
| Barrer la coordinación | `for cw in (0.0, 0.2, 0.5, 0.8, 1.0):` |
| Comparar tres routers | `for strategy in ("ROUND_ROBIN", "REGIONAL", "GLOBAL"):` |
| Tiempo de petición colocada | `ms_colocated(prompt, output)` |
| Desagregado sobre TCP | `ms_disaggregated(prompt, output, use_rdma=False)` |
| Comparar configs de descarga | `for cfg in ("NATIVE_ONLY", "CPU_OFFLOAD", "LMCACHE"):` |

## Constantes en los simuladores
type: defaults
from: phases/17-infrastructure-and-production/11-multi-region-kv-locality/code/main.py, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/code/main.py, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `CACHE_HIT_MS` | 80 | TTFT con el prefijo residente |
| `CACHE_MISS_MS` | 800 | TTFT con un relleno en frío |
| `REPLICAS_PER_REGION` | 4 | Tres regiones |
| `PREFILL_TOK_PER_MS` | 40.0 | Por GPU |
| `KV_BYTES_PER_TOKEN_70B_FP8` | 125_000 | Tamaño de KV por token |
| `NIXL_RDMA_GB_S` | 100 | Tasa de transferencia RDMA |
| `NIXL_TCP_GB_S` | 10 | Tasa de reserva por TCP |
| `KV_BLOCK_TOKENS` | 16 | Tokens por bloque de KV |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md, phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La tasa de acierto de prefijo cae a 8% | ALB round-robin | Enrutador consciente de la caché por hash de prefijo |
| Una réplica se niega a arrancar tras el failover | Falta config del tokenizador o cuantización | Manifiesto DR de tres archivos |
| El modo desagregado es más lento | Prompts cortos, impuesto de transferencia | Coloca en un mismo nodo prompts < 512 tokens |
| El mismo prompt de 2K se rehace en relleno | Preemption a 100% de HBM | LMCache o descarga nativa a CPU |
| La ruta entre regiones sube el TTFT | 440 ms de ida y vuelta | Mantén el enrutado regional |
| Una petición de EU se sirve en us-east-1 | El enrutador ignora la residencia | Particiona los enrutadores por residencia |
| La ganancia de Hogwild! baja de 1 | Los workers duplican trabajo | Usa un modelo de razonamiento |
| La ganancia de Hogwild! baja de 1.3x | La coordinación domina | Vuelve a un solo worker |

## Cuándo usar X
type: tips
from: phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md, phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md

- Usa Dynamo para un orquestador gestionado por encima del stack.
- Usa llm-d para primitivas nativas de Kubernetes.
- Usa descarga nativa a CPU cuando un motor tiene presión de HBM.
- Usa LMCache cuando muchos motores comparten prefijos.
- Usa Hogwild! en un solo nodo. Entre nodos es un desastre de latencia.
- Sube Hogwild! a N=4 solo si dos workers dan más de 1.5x.

## Preguntas y respuestas
type: qa
from: phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md, phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md

- **¿Costo de transferencia de KV?** 20-80 ms para KV de prompt 4K en 70B FP8 sobre NIXL.
- **¿Hogwild! con spec decode?** Las ganancias se multiplican. 3x y 1.8x dan 5.4x.
- **¿Por qué minimizar prefill más red?** Una ruta entre regiones agrega un viaje de ida y vuelta de 440 ms a la petición. Compáralo con el prefill que ahorra un acierto de caché.
- **¿Qué rompe el DR en el 32% de los casos?** Configs del tokenizador o cuantización faltantes.
- **¿Desperdicio de colocación?** 20-40% del tiempo de GPU en el recurso equivocado.

## Glosario
type: glossary
from: phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md, phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md, phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md

- **NIXL**: transporte de Dynamo para KV. RDMA/InfiniBand o fallback TCP.
- **RTT**: tiempo de ida y vuelta. ~75 ms US-EU, ~220 ms US-APAC.
- **p**: la fracción del trabajo que puede correr en paralelo.
- **c**: sobrecarga de coordinación en tokens para cada worker.
- **UCCL**: capa de red de llm-d 0.5.