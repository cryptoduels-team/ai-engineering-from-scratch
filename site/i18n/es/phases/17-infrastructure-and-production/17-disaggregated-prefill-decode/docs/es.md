# Prefill/Decode desagregado — NVIDIA Dynamo y llm-d

> El prefill está limitado por cómputo; el decode, por memoria. Ejecutar ambos en la misma GPU desperdicia uno de los recursos. La desagregación los separa en pools distintos y transfiere la caché KV entre ellos mediante NIXL (RDMA/InfiniBand o fallback a TCP). NVIDIA Dynamo (anuncio en GTC 2025, GA 1.0) se sitúa por encima de vLLM/SGLang/TRT-LLM — su Planner Profiler + SLA Planner ajustan automáticamente la tasa prefill:decode para cumplir los SLOs. NVIDIA publica ganancias de rendimiento en este orden de magnitud — developer.nvidia.com (2025-06) muestra una mejora de ~6x para DeepSeek-R1 MoE en GB200 NVL72 + Dynamo en el régimen de latencia media, y la página del producto Dynamo (developer.nvidia.com, sin fecha) anuncia hasta 50x de rendimiento MoE en GB300 NVL72 + Dynamo frente a Hopper. La cifra de "30x" es un agregado comunitario entre informes de stacks completos Blackwell + Dynamo + DeepSeek-R1; no hemos encontrado una única fuente primaria que indique exactamente 30x, así que trátela como una afirmación orientativa. llm-d (Red Hat + AWS) es nativo de Kubernetes: prefill / decode / router como Services independientes con HPA por rol. llm-d 0.5 añade offloading jerárquico de KV, routing de LoRA consciente de la caché, redes UCCL y scale-to-zero. Economía: un consolidado interno de múltiples divulgaciones de clientes sugiere un ahorro de 30–40% sobre $2M-class inference spend (i.e., $600-800K/año) al pasar de serving colocado a desagregado con Dynamo con SLA constante; la cifra específica de $2M→$600-800K es un compuesto interno, no un único caso de estudio publicado — úsela como ancla de orden de magnitud, no como cita de referencia. Los prompts cortos (<512 tokens, salida corta) no justifican el coste de transferencia.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador didáctico de serving desagregado vs. colocado)
**Prerrequisitos:** Fase 17 · 04 (Elementos internos del motor de serving), Fase 17 · 08 (Métricas de inferencia)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar por qué prefill y decode tienen asignaciones óptimas de GPU diferentes y cuantificar el desperdicio bajo colocación.
- Diagramar la arquitectura desagregada: pool de prefill, pool de decode, transferencia de KV vía NIXL, router.
- Enunciar la condición en la que la desagregación NO compensa (prompts cortos, salidas cortas).
- Distinguir NVIDIA Dynamo (por encima del stack) de llm-d (nativo de Kubernetes) y asignar cada uno a un contexto operativo.

## El problema

Ejecutas Llama 3.3 70B en 8 H100. Con carga mixta (prompts largos + salidas cortas), las GPUs están ociosas durante el decode porque la mayor parte del cómputo se gastó en prefill. Con otra carga (prompts cortos + salidas largas), ocurre lo contrario. Prefill + decode colocados implican sobreaprovisionar ambos.

Impacto presupuestario: 20-40% del tiempo de GPU se desperdicia en el recurso equivocado. Estás comprando cómputo de H100 para ejecutar decode limitado por memoria, o comprando ancho de banda de HBM de H100 para ejecutar prefill limitado por cómputo. Ambos son desperdicio costoso.

La desagregación separa prefill y decode en pools distintos dimensionados según el cuello de botella de cada uno. La caché KV se transfiere del pool de prefill al pool de decode por una interconexión de gran ancho de banda.

## El concepto

### Por qué difieren los cuellos de botella

**Prefill** — ejecutar el transformer sobre el prompt de entrada completo en un solo forward. Dominan las multiplicaciones de matrices; limitado por cómputo. H100 FP8 da ~2000 TFLOPS de rendimiento útil. La eficiencia de batch es buena — un forward procesa muchos tokens.

**Decode** — generar un token a la vez, leyendo todos los pesos en cada iteración. Limitado por el ancho de banda de memoria. HBM3 da ~3 TB/s. La eficiencia de batch solo es buena con alta concurrencia — la lectura de pesos se amortiza en el batch.

Al colocarlos: compras GPUs optimizadas para ambos. La H100 es buena en ambos, pero cuesta lo mismo de cualquier forma. A escala, quieres el pool de prefill en H100 / intensivo en cómputo; el pool de decode en H200 / intensivo en memoria, o con cuantización agresiva.

### La arquitectura

```
            ┌──────────────┐
  Request → │    Router    │ ───────────────────────┐
            └──────┬───────┘                        │
                   │                                │
                   ▼ (prompt only)                  │
            ┌──────────────┐    KV cache    ┌───────▼──────┐
            │ Prefill pool │ ─── NIXL ────► │ Decode pool  │
            │  (compute)   │                │  (memory)    │
            └──────────────┘                └──────┬───────┘
                                                   │ tokens
                                                   ▼
                                                 Client
```

NIXL es el transporte entre nodos de NVIDIA. Usa RDMA/InfiniBand cuando está disponible, y TCP como fallback en caso contrario. La latencia de transferencia es real — típicamente 20-80 ms para la caché KV de un prompt de 4K tokens en 70B FP8. Por eso los prompts cortos no justifican la desagregación: el impuesto de transferencia excede el ahorro.

### Dynamo vs llm-d

**NVIDIA Dynamo** (anuncio en GTC 2025, GA 1.0):
- Se sitúa por encima de vLLM, SGLang y TRT-LLM como orquestador.
- El Planner Profiler mide la carga de trabajo; el SLA Planner autoconfigura las proporciones prefill:decode.
- Núcleo en Rust, extensibilidad en Python.
- Ganancias de rendimiento: NVIDIA reporta 6x para DeepSeek-R1 MoE en GB200 NVL72 + Dynamo en el régimen de latencia media (developer.nvidia.com, 2025-06); los reportes comunitarios de "hasta 30x" en stacks completos Blackwell + Dynamo + DeepSeek-R1 carecen de una única fuente primaria y deben tratarse como orientativos.
- GB300 NVL72 + Dynamo: hasta 50x de rendimiento MoE frente a Hopper según la página del producto Dynamo (developer.nvidia.com, sin fecha).

**llm-d** (Red Hat + AWS, nativo de Kubernetes):
- Prefill / decode / router como Services de Kubernetes independientes.
- HPA por rol con señales de profundidad de cola (prefill) / utilización de KV (decode).
- `topologyConstraint packDomain: rack` empaqueta cliques de prefill+decode en el mismo rack para transferencia de KV de gran ancho de banda.
- llm-d 0.5 (2026): offloading jerárquico de KV, routing de LoRA consciente de la caché, redes UCCL, scale-to-zero.

Usa Dynamo si quieres un orquestador gestionado que opera por encima del stack. Usa llm-d si quieres primitivas nativas de Kubernetes y estás comprometido con el ecosistema CNCF.

### Economía

Compuesto interno (no un único caso de estudio publicado — ancla de orden de magnitud):

- $2M/año de gasto de inferencia en serving colocado.
- Cambio a desagregado con Dynamo.
- Mismo volumen de solicitudes, mismo SLA de latencia P99.
- Ahorro reportado: $600K–$800K/año (reducción de 30–40%).
- Sin hardware nuevo.

Sintetizamos esta cifra a partir de múltiples divulgaciones de clientes en lugar de un único caso de estudio citable; el punto de dato publicado más cercano es el de Baseten: TTFT 2x más rápido / 61% más de rendimiento con KV routing de Dynamo (baseten.co, 2025-10), y la proyección de VAST + CoreWeave de 60–130% más tokens/$ con una tasa de aciertos de KV de 40–60% (vastdata.com, 2025-12). El ahorro proviene de dimensionar correctamente cada pool; las cargas dominadas por prefill (RAG con prefijos de 8K+) se benefician más que las equilibradas.

### Cuándo NO desagregar

- Prompts < 512 tokens y salidas < 200 tokens: el impuesto de transferencia domina sobre la ganancia.
- Clúster pequeño (< 4 GPUs): diversidad de pools insuficiente.
- El equipo no puede operar dos pools de GPU con escalado por rol: Dynamo ayuda, pero no es trivial.
- Sin tejido RDMA: el impuesto de transferencia por TCP es mayor.

### El router se integra con la Fase 17 · 11

Los routers desagregados son conscientes de la caché KV (Fase 17 · 11). Una solicitud aterriza en el pool de decode que posee su prefijo — si no hay coincidencia, fluye prefill → decode. La tasa de aciertos y la desagregación se potencian mutuamente — el router consciente de la caché determina si siquiera se necesita un nuevo prefill.

### MoE en Blackwell es donde están los números reales

GB300 NVL72 + Dynamo muestra 50x de rendimiento MoE sobre las líneas base Hopper. El routing de expertos MoE es intensivo en cómputo en prefill pero intensivo en memoria en decode (cachés de expertos), así que la desagregación es una doble ganancia. El serving de modelos frontera en 2026 está dominado por MoE (DeepSeek-V3, futuras variantes de GPT-5).

### Números que deberías recordar

Las cifras de los benchmarks cambian — NVIDIA y el stack de inferencia publican resultados actualizados cada trimestre. Verifícalos de nuevo antes de citarlos.

- DeepSeek-R1 en GB200 NVL72 + Dynamo: ~6x de rendimiento frente a la línea base en el régimen de latencia media (developer.nvidia.com, 2025-06); las afirmaciones comunitarias de "hasta 30x" sobre stacks completos Blackwell + Dynamo son agregados orientativos sin una única fuente primaria.
- GB300 NVL72 + Dynamo: hasta 50x de rendimiento MoE frente a Hopper (developer.nvidia.com, sin fecha).
- Ancla de ahorro (compuesto interno, no un único caso de estudio): $600-800K/year off a $2M de gasto anual a SLA constante.
- Umbral de desagregación: prompts >512 tokens + salidas >200 tokens.
- Transferencia de KV vía NIXL: 20-80 ms para la KV de un prompt de 4K en 70B FP8.

```figure
prefill-decode-split
```

## Úsalo

`code/main.py` simula serving colocado frente a desagregado. Reporta rendimiento, coste por solicitud y el punto de cruce de longitud de prompt.

## Llévalo a producción

Esta lección produce `outputs/skill-disaggregation-decider.md`. Dada una carga de trabajo y un clúster, decide si conviene desagregar.

## Ejercicios

1. Ejecuta `code/main.py`. ¿A qué longitud de prompt la desagregación supera a la colocación?
2. Diseña el pool de prefill y el pool de decode para un servicio RAG con longitud de prefijo P99 de 8K y salida de 300.
3. Dynamo vs llm-d: elige uno para un entorno puramente de Kubernetes sin preferencia de runtime de Python.
4. Calcula el coste de transferencia KV: prefill de 4K en 70B FP8 = ~500 MB de KV. Con RDMA a 100 GB/s, la transferencia = 5 ms. Con TCP a 10 GB/s = 50 ms. ¿Cuál importa para tu SLA?
5. El routing de expertos MoE cambia los patrones de acceso a la KV. ¿Cómo se comporta la desagregación con un MoE que activa distintos expertos por token?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|------------------------|
| Serving desagregado | "separar prefill/decode" | Pools de GPU separados para cada fase |
| NIXL | "transporte de NVIDIA" | Transferencia de KV entre nodos de Dynamo (RDMA/TCP) |
| NVIDIA Dynamo | "el orquestador" | Coordinador por encima del stack para vLLM/SGLang/TRT-LLM |
| llm-d | "nativo de Kubernetes" | Stack desagregado de K8s de Red Hat + AWS |
| Planner Profiler | "autoconfig de Dynamo" | Mide la carga de trabajo, configura las proporciones de los pools |
| SLA Planner | "política de Dynamo" | Iguala automáticamente la tasa prefill:decode para cumplir los SLOs |
| `packDomain: rack` | "topología de llm-d" | Empaqueta prefill+decode en el mismo rack para KV rápido |
| UCCL | "colectivo unificado" | Capa de red de llm-d 0.5 para scale-to-zero |
| Routing de expertos MoE | "experto por token" | Patrón de DeepSeek-V3; la desagregación ayuda |

## Lecturas adicionales

- [NVIDIA — Introducción a Dynamo](https://developer.nvidia.com/blog/introducing-nvidia-dynamo-a-low-latency-distributed-inference-framework-for-scaling-reasoning-ai-models/)
- [NVIDIA — Inferencia LLM desagregada en Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/)
- [Blog de serving desagregado de TensorRT-LLM](https://nvidia.github.io/TensorRT-LLM/blogs/tech_blog/blog5_Disaggregated_Serving_in_TensorRT-LLM.html)
- [GitHub de llm-d](https://github.com/llm-d/llm-d)
- [Notas de la versión 0.5 de llm-d](https://github.com/llm-d/llm-d/releases)