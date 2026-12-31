---
id: serving-engines-compared
title: Serving Engines Compared
code: SN
subtitle: Compara vLLM, SGLang, TRT-LLM y llama.cpp: planificación, reutilización de caché KV, precisión y descarga de datos.
hue: 262
sources: phases/17-infrastructure-and-production/04-vllm-serving-internals, phases/17-infrastructure-and-production/06-sglang-radixattention, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache, phases/17-infrastructure-and-production/28-self-hosted-serving-selection
source_hash: b662bf5b651f8306
---

## Engines lado a lado
type: comparison
span: 2
from: phases/17-infrastructure-and-production/04-vllm-serving-internals, phases/17-infrastructure-and-production/06-sglang-radixattention, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell, phases/17-infrastructure-and-production/28-self-hosted-serving-selection

| Factor | vLLM | SGLang | TRT-LLM | llama.cpp |
|---|---|---|---|---|
| Idea central | PagedAttention, lotes continuos, prellenado por trozos | RadixAttention, planificador consciente de la caché | Pesos NVFP4, KV FP8, MTP | El más rápido en CPU, el soporte de modelos más amplio |
| Planificador | Planificador V1, FCFS | Despacho en profundidad, LRU a nivel de rama | Prellenado/decodificación separados | Control total sobre los hilos |
| Hardware | NVIDIA, AMD ROCm | NVIDIA, AMD | Solo NVIDIA, Blackwell | CPU, Apple Silicon Metal |
| Cifras de portada | 2 200-2 400 tok/s, 70B FP8, H100 | ~16 200 vs ~12 500 tok/s en 8B | $0.012/M tokens en GB200 NVL72 | Ollama es 15-30% más lento |
| Formato de pesos | HF safetensors | HF safetensors | Compilado por SKU de GPU | GGUF |
| Punto débil | Tráfico con muchos prefijos | Prompts únicos, vuelve al nivel de vLLM | Sin AMD, sin Intel, sin ARM | No es la etapa de producción del pipeline |

## Cuándo usar cada motor
type: concepts
from: phases/17-infrastructure-and-production/28-self-hosted-serving-selection, phases/17-infrastructure-and-production/06-sglang-radixattention, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache

- **vLLM**: chat general, 100+ usuarios, GPUs AMD o hardware mixto.
- **SGLang**: agentes, RAG y chat que comparten prefijos largos.
- **TRT-LLM**: infra solo NVIDIA y trabajo dominado por coste en Blackwell.
- **llama.cpp**: CPU, edge o Apple Silicon.
- **Ollama**: un usuario en una laptop de dev. No producción compartida.
- **TGI**: solo despliegues existentes. Modo mantenimiento desde el 11 dic 2025.
- **Descarga a CPU nativa**: un motor con presión de HBM.
- **LMCache**: varios motores comparten prefijos, o la preeminencia de caché es intensa.

## El bucle del planificador de vLLM
type: annotated-code
lang: python
from: phases/17-infrastructure-and-production/04-vllm-serving-internals/docs/en.md

```python
while True:
    finished = [s for s in RUNNING if s.is_done()]
    for s in finished: release_blocks(s); RUNNING.remove(s)  # bloques libres
    while WAITING and have_free_blocks_for(WAITING[0]):  # admite si queda espacio en la caché KV
        s = WAITING.pop(0)
        allocate_initial_blocks(s)
        RUNNING.append(s)
    batch = []
    for s in RUNNING:
        if s.in_prefill:
            batch.append(next_prefill_chunk(s))  # por ejemplo, 512 tokens
        else:
            batch.append(decode_one_token(s))  # 1 token
    run_forward(batch)  # una llamada fusionada en la GPU
```

## Una petición en el árbol radix
type: flow
from: phases/17-infrastructure-and-production/06-sglang-radixattention/docs/en.md

1. **Petición**: prompt de sistema más "Context: <doc A>" más "Question: Carol".
2. **Planificador**: recorre el árbol. El prefijo de sistema coincide, 124 bloques reutilizados.
3. **Planificador**: coincide con la rama del documento A, 31 bloques reutilizados.
4. **Asignador**: da bloques nuevos solo a "Question: Carol", 4 bloques.
5. **Resultado**: prellenado de 4 bloques, no 160. Unas 40x menos de prellenado.
6. **Desalojo**: elimina ramas enteras desde las hojas menos usadas.

## Stack de producción
type: architecture
from: phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md

```arch
node | client | 1,1 | Cliente | peticiones | client
node | router | 2,1 | Enrutador | consciente de la caché, eventos KV | process
node | eng | 3,1 | Motores vLLM | uno por GPU o grupo TP/PP | gpu
node | conn | 3,2 | API Connector | v0.9.0+, asíncrono en 0.11.0 | process
node | lmc | 2,2 | Servidor LMCache | CPU DRAM, compartido | store
node | ceph | 1,2 | Nivel Ceph/S3 | disco bajo DRAM | store
node | obs | 3,3 | Observabilidad | Prometheus, Grafana, OTel | process
edge | client | router | HTTP
edge | router | eng | ruta
edge | eng | conn | descarga
edge | conn | lmc | almacén
edge | lmc | ceph | derrame
edge | eng | obs | raspado
```

## Precisión y economía del stack en main.py
type: comparison
span: 2
from: phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell

| Factor | H100 + BF16 + vLLM | H100 + FP8 + vLLM | B200 + NVFP4 + FP8 + TRT-LLM | GB200 NVL72 + TRT-LLM + Dyn |
|---|---|---|---|---|
| HBM por GPU, GB | 80 | 80 | 192 | 192 |
| Ancho de banda HBM, TB/s | 3.35 | 3.35 | 8.00 | 8.00 |
| Bits de peso | 16 | 8 | 4 | 4 |
| Bits de caché KV | 16 | 8 | 8 | 8 |
| Factor MTP | 1.0 | 1.0 | 1.8 | 1.8 |
| Factor de separación | 1.0 | 1.0 | 1.6 | 2.5 |
| Precio por hora-GPU | 2.50 | 2.50 | 4.80 | 6.20 |

## Ejecutar los simuladores
type: task-table
from: phases/17-infrastructure-and-production/04-vllm-serving-internals/code/main.py, phases/17-infrastructure-and-production/06-sglang-radixattention/code/main.py, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell/code/main.py, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/code/main.py, phases/17-infrastructure-and-production/28-self-hosted-serving-selection/code/main.py

| Tarea | Código |
|---|---|
| Lote estático | `simulate_static(reqs, batch=16)` |
| Continuo más por trozos | `simulate_continuous(reqs, chunked=True)` |
| Orden radix consciente de la caché | `simulate(requests, "CACHE_AWARE")` |
| Orden de prefijos revuelto | `workload_scrambled(n=80, docs=4)` |
| Huella de HBM por stack | `hbm_footprint_gb(params_b, active_b, seq_len, stack)` |
| Coste por millón de tokens | `cost_per_million_tokens(active_b, stack)` |
| LMCache bajo presión de HBM | `simulate("LMCACHE", reqs)` |
| Motor para tus restricciones | `pick_engine(hardware, scale, workload)` |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/04-vllm-serving-internals, phases/17-infrastructure-and-production/06-sglang-radixattention, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache

| Síntoma | Causa | Arreglo |
|---|---|---|
| La decodificación se estanca durante un prompt largo | El prellenado congela la decodificación | Prellenado por trozos. ITL P99 de ~50 ms a ~15 ms |
| Hit rate 7% en prompts compartidos | Contenido dinámico en el prefijo | Partes inmutables primero. 7% a 74% |
| Ganancia de 6.4x perdida | El orden de la plantilla cambia por petición | Fija un orden de componentes |
| HBM 100%, mismo prompt prellenado de nuevo | La preeminencia expulsa la KV | Descarga a CPU nativa o LMCache |
| 3-5% más lento con LMCache | Presión de HBM pequeña | Apaga LMCache |
| La exactitud cae tras NVFP4 | Pesos FP4 en tareas de razonamiento | Pesos FP8 más activaciones FP4 |
| La atención colapsa con KV FP4 | La KV necesita rango dinámico | Mantén la caché KV en FP8 |
| Las funciones se rompen juntas | La combinación no está en la matriz | Revisa la matriz para tu versión |

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/04-vllm-serving-internals, phases/17-infrastructure-and-production/06-sglang-radixattention, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache

- **¿Por qué FCFS es incorrecto para tráfico de prefijos?** Expulsa la rama caliente para admitir una petición de prefijo corto.
- **¿Qué protege el prellenado por trozos?** La cola del TTFT y el ITL, no el rendimiento medio.
- **¿De dónde viene la brecha de 7x de TRT-LLM?** Ancho de banda de HBM, pesos NVFP4, MTP y separación.
- **¿LMCache para prompts de menos de 1K tokens?** No. El tiempo de transferencia supera al prellenado.
- **¿Se activa PagedAttention?** Sin bandera. Es el único asignador que vLLM usa de serie.
- **¿Reutiliza vLLM los prefijos?** Sí, con `--enable-prefix-caching`. SGLang prioriza radix.

## Glosario
type: glossary
from: phases/17-infrastructure-and-production/04-vllm-serving-internals, phases/17-infrastructure-and-production/06-sglang-radixattention, phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell, phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache

- **ITL**: inter-token latency. Tiempo entre dos tokens de decodificación.
- **TTFT**: tiempo del primer token. Prellenado más cola más red.
- **FCFS**: first-come first-served. Rompe la localidad de prefijos.
- **NVFP4**: formato NVIDIA de 4 bits con microescalado para pesos y activaciones.
- **MTP**: multi-token prediction. Draft integrado de TRT-LLM.
- **MXFP8**: variante FP8 con microescalado en Tensor Cores de Blackwell.
- **Connector API**: interfaz de KV store enchufable de vLLM 0.9.0+.
- **Preeminencia**: reordenación de la caché KV cuando la HBM está llena.