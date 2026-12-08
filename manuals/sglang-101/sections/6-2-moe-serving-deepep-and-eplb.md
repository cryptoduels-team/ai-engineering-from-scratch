# Serving MoE: --moe-a2a-backend, DeepEP, y EPLB

> Una capa mixture-of-experts envía cada token a las GPUs que guardan sus expertos, así que el serving MoE es sobre todo comunicación, y la GPU más ocupada fija el ritmo.

Un modelo mixture-of-experts (MoE) como DeepSeek-V3 activa unos pocos expertos por token de entre muchos. En papel eso es cómputo barato. En un servidor es un problema de tráfico. Cada token debe viajar a las GPUs que guardan sus expertos elegidos, y cada resultado debe viajar de vuelta, en cada capa MoE de cada paso. Una GPU sobrecargada entonces hace esperar a todas las demás.

Al terminar esta sección puedes seguir un token a través de una capa MoE en SGLang. También puedes elegir un backend all-to-all y un tamaño de paralelismo de expertos, y decidir cuándo activar el balanceo de carga y el solapamiento de lotes.

## Una capa MoE, cinco etapas

**Paralelismo de expertos (EP):** los expertos de cada capa MoE se dividen entre GPUs, y los tokens se mueven hacia los expertos. `--ep-size` fija cuántas GPUs comparten los expertos. Su valor por defecto es 1 {{code}}.

SGLang corta el forward pass de MoE en etapas con un dueño cada una {{docs}}. El router elige expertos para cada token. El dispatcher mueve los tokens a las GPUs que guardan esos expertos. Un runner calcula todos los expertos locales con multiplicaciones de matrices agrupadas. El dispatcher luego mueve los resultados de vuelta y los combina.

```figure
id: fig-6-2
kind: flow
title: un token a través de una capa MoE
claim: Dispatch y combine mueven cada token entre GPUs dos veces por capa MoE, y la multiplicación de matrices agrupada del medio es el único cómputo de expertos.
caption: Lee de izquierda a derecha. Las flechas índigo son tráfico de tokens entre GPUs. Las labels nombran la etapa de SGLang y el flag que elige su implementación. Del código de la capa MoE y la documentación de paralelismo de expertos en v0.5.22.
```

Tres flags eligen las implementaciones {{code}}:

| Flag | Valor por defecto | Elige |
|---|---|---|
| `--moe-a2a-backend` | `none` | cómo se mueven los tokens entre GPUs: `deepep`, `mooncake`, `nixl`, `mori`, `pplx`, `flashinfer`, y otros |
| `--moe-runner-backend` | `auto` | qué kernel de multiplicación de matrices agrupada corre los expertos |
| `--deepep-mode` | `auto` | dispatch `normal` para lotes de prefill y dispatch `low_latency` para lotes de decode |

Con `none`, SGLang mueve tokens con colectivas all-reduce o all-gather. Eso funciona para cualquier layout y cuesta más ancho de banda a escala. Los backends all-to-all envían cada token solo a donde debe ir.

## Las reglas de layout que SGLang hace cumplir

Los backends all-to-all abarcan todo el grupo TP. Cuando eliges uno de ellos, SGLang fija `--ep-size` igual a `--tp-size` y registra el cambio en nivel info {{code}}. No puedes correr DeepEP a través de cuatro de ocho GPUs. Un layout mixto con paralelismo de expertos menor que el paralelismo de tensors solo funciona con `none` {{docs}}.

DeepEP tiene dos modos de dispatch. **Modo normal** envía lotes de prefill grandes con alto rendimiento, y no puede capturarse en un CUDA graph. **Modo de baja latencia** envía lotes de decode pequeños y funciona dentro de CUDA graphs. El valor por defecto `auto` usa cada modo donde encaja. Si fuerzas `--deepep-mode normal`, SGLang desactiva los CUDA graphs de decode e imprime una línea de advertencia {{code}}. [La sección 4.1](#s-forwardmode-and-cuda-graphs) muestra cuánto cuesta decode sin graphs.

## Elige el tamaño del paralelismo de expertos desde tu lote

Un paralelismo de expertos más ancho dispersa más los expertos y mueve más tráfico por enlaces más lentos. Ant Group midió esto en GPUs H20 con decode de DeepSeek-R1 {{field Ant-Group 2025-09}}:

| Lote de decode | EP16 | EP32 |
|---|---|---|
| 8 | 278 tokens/s | 293 tokens/s |
| 32 | 675 tokens/s | 585 tokens/s |

EP32 ganó en el lote pequeño y perdió por 13 por ciento en el lote que corren en producción. Explicaron el resultado con tráfico: alrededor de la mitad del tráfico MoE se queda en NVLink en EP16, contra alrededor de un cuarto en EP32. También eligieron EP16 para limitar cuántas peticiones lleva consigo una GPU caída. Su [post](https://www.lmsys.org/blog/2025-09-26-sglang-ant-group/) apareció en el blog de LMSYS, y las mediciones son suyas.

## Balanceo de carga de expertos

El tráfico real no se reparte parejo entre expertos. Algunos expertos reciben la mayoría de los tokens, y las GPUs que los guardan se vuelven el rank más lento en cada paso.

**EPLB:** el balanceador de carga del paralelismo de expertos. Registra qué expertos usa cada forward pass. Cada `--eplb-rebalance-num-iterations` pasadas, 1000 por defecto, calcula una colocación nueva y mueve pesos de expertos {{code}}. `--ep-num-redundant-experts` agrega copias extra de expertos populares, y su valor por defecto es 0. Un flag de umbral omite el rebalanceo cuando la utilización de GPU ya es alta. Su valor por defecto de 1.0 significa que nunca omite.

EPLB viene desactivado por defecto (`--enable-eplb` es false). Actívalo cuando tus mediciones muestren desbalance, no antes. Corre con `--expert-balancedness-report-mode prometheus` y observa `sglang:eplb_balancedness` {{code}}. El equipo de SGLang reportó aceleraciones de EPLB de 1.49 veces para prefill y 2.54 veces para decode {{team 2025-05}}. Esos números vinieron de un desbalance simulado, así que espera menos en tráfico que ya esté balanceado.

## Solapar comunicación con cómputo

**Solapamiento de dos lotes (TBO):** el scheduler corta un lote en dos micro-lotes. Un micro-lote corre atención mientras el otro espera al dispatch o al combine. Actívalo con `--enable-two-batch-overlap`. Viene desactivado por defecto {{code}}.

Para prefill, SGLang divide por conteo de tokens. Si ninguna división pone al menos el 48 por ciento de los tokens en cada lado, corta una secuencia entre ambas mitades. Eso es `--tbo-token-distribution-threshold`, 0.48 por defecto.

La documentación de SGLang dice que TBO puede dar hasta el doble de rendimiento {{docs}}. El post al que enlaza la documentación midió 27 a 35 por ciento en 96 GPUs H100 {{team 2025-05}}. Planea con el número medido.

Ant Group apagó TBO en H20 {{field Ant-Group 2025-09}}. Solo ayudó en tamaños de lote de 64 o 128, y a esos tamaños su tiempo por token de salida no llegaba a su meta. Usaron en su lugar solapamiento de un solo lote, `--enable-single-batch-overlap`, que solapa los expertos compartidos con el paso de combine. Midieron 8 a 10 por ciento en lotes de 20 a 56.

## Una GPU, un modelo MoE: el lote lee más expertos

En una sola GPU no hay dispatch entre GPUs, así que MoE parece barato. Servimos Qwen3-30B-A3B en un NVIDIA GB10 y barrí la concurrencia de 1 a 64. Su config tiene 48 capas, 128 expertos en cada capa MoE, y 8 expertos activos por token.

| Concurrencia | TPOT mediano BF16 | TPOT mediano FP8 |
|---|---|---|
| 1 | 32.52 ms | 18.41 ms |
| 8 | 102.21 ms | 54.96 ms |
| 64 | 254.06 ms | 131.78 ms |

**Medimos** esto con tres seeds por punto. De 1 a 64 peticiones concurrentes, el tiempo por token de salida crece 7.8 veces con BF16 y 7.2 veces con FP8. En un modelo denso, un paso de decode lee cada peso una vez para todo el lote. En un modelo MoE, el conjunto de pesos que lee un paso crece con el lote. No corrimos un control denso en la GB10.

```figure
id: fig-6-2c
kind: chart
title: tiempo por token de salida contra concurrencia para un modelo MoE en un GB10
claim: El tiempo por token de salida creció 7.8 veces mientras el lote creció 64 veces, y cada petición extra puede leer otros expertos.
caption: Lee cada línea de izquierda a derecha. Ciruela es BF16, verde es FP8, y la banda es la más baja y la más alta de tres seeds. Qwen3-30B-A3B, 512 tokens de entrada, 128 de salida. De capture/gpu/summary/gb10.json.
```

Una causa probable es la unión de expertos. En concurrencia 1, cada capa lee los pesos de 8 expertos en un paso de decode. En 64, 64 tokens eligen cada uno 8 de 128 expertos. Si el enrutamiento fuera uniforme, un paso leería unos 126 de los 128 expertos en cada capa.

Eso es aritmética, no una medición, y el enrutamiento real es menos parejo. El tiempo por token siguió subiendo de 32 a 64 usuarios, donde la unión crece solo alrededor de 13 por ciento. Así que la atención, las lecturas de KV, y los pasos de prefill del barrido también crecen con el lote. El nombre dice que el modelo activa unos 3B parámetros por token. Un lote de 64 lee casi los 30B completos.

Nuestros prompts también limitan este resultado. El dataset `random` envía texto ShareGPT, cortado o repetido a 512 tokens, y cada respuesta corrió hasta 128 tokens.

Un estudio de benchmark de 2026 por investigadores de NVIDIA, SPEED-Bench, probó un modelo MoE con ids de token aleatorios. En algunas capas, 20 a 30 por ciento de los expertos se quedaron inactivos. Nuestros prompts son texto real, y aun así son distintos de tu tráfico. No medimos qué expertos eligieron. Corre el mismo barrido con una muestra de tus propios prompts antes de dimensionar capacidad a partir de él.

**Nuestra posición:** en una sola caja, dimensiona un modelo MoE por los bytes que lee un lote completo, no por sus parámetros activos. Cuantiza primero. El checkpoint FP8 con una caché KV en FP8 redujo el tiempo por token a entre 0.52 y 0.57 de BF16 en cada concurrencia que medimos. Cuantizó todos los pesos y la caché KV, así que no podemos asignar la ganancia solo a los expertos.

## Nuestra posición

Deja `--deepep-mode` en `auto` en un servidor que hace prefill y decode. Elige `--ep-size` a partir del tamaño de lote que cumple tu meta de latencia, no a partir del run publicado más grande. Activa EPLB solo después de que `sglang:eplb_balancedness` muestre desbalance. Trata TBO como una feature de rendimiento para lotes de decode grandes, y mídelo contra tu tiempo por token de salida antes de conservarlo.

## Dos reportes de campo a plena escala

Un resultado de esta parte pasó una auditoría externa. Crusoe presentó DeepSeek-R1 en 512 GPUs AMD MI355X a MLPerf Inference v6.1 con SGLang 0.5.15.post1 {{field Crusoe 2026-09}}. Cada nodo corrió TP8 con EP8 y ocho grupos de atención. La puntuación offline fue de 2,9 millones de tokens por segundo aproximadamente. En el escenario server, el p99 del tiempo por token de salida fue 79.98 ms contra un límite de 80 ms. Su [write-up](https://www.crusoe.ai/resources/blog/serving-5-75-million-tokens-per-second-crusoes-mlperf-inference-v6-1-results-on-amd-mi355x) lista los flags.

El run de 96 GPUs del equipo de SGLang reportó 52.3k tokens de entrada y 22.3k tokens de salida por segundo por nodo {{team 2025-05}}. Usó 12 nodos de ocho GPUs H100, con prefill y decode en nodos separados. [La sección 6.3](#s-prefill-decode-disaggregation) explica esa división.

## Un incidente real: una GPU se quedó sin memoria

Un equipo corrió DeepSeek V3 con cuatro servidores de prefill y seis de decode y un paralelismo de expertos grande ([issue #9787](https://github.com/sgl-project/sglang/issues/9787)). Bajo carga, la utilización de GPU de un rank de prefill cayó a cero, y luego todos los procesos de prefill fallaron. El hilo lo rastreó hasta el dispatch de DeepEP. Un enrutamiento desbalanceado envió demasiados tokens a una GPU, y esa GPU se quedó sin memoria. Las correcciones sugeridas fueron un chunked prefill más pequeño por grupo de atención, una colocación inicial de expertos ajustada, y EPLB. La lección es general: en serving MoE, la GPU más ocupada fija tanto tu velocidad como tu límite de memoria.

```figure
id: fig-6-2b
kind: comparison
title: EP16 y EP32 en dos tamaños de lote
claim: El paralelismo de expertos más ancho ganó en el lote 8 y perdió 13 por ciento en el lote 32, porque menos de su tráfico se quedó en NVLink.
caption: Lee cada columna de arriba abajo. Los números son tokens de decode por segundo para DeepSeek-R1 en H20, de Ant Group en el blog de LMSYS, 2025-09-26. Esta es su medición.
```

```takeaways
- Mantén --deepep-mode auto a menos que depures un modo de dispatch.
- Elige --ep-size a partir del lote que cumple tu meta de latencia.
- Activa EPLB solo después de que sglang:eplb_balancedness muestre desbalance.
- Mide el solapamiento de dos lotes contra el tiempo por token de salida antes de conservarlo.
- Baja el chunked prefill por grupo de atención cuando un rank MoE se queda sin memoria.
- Dimensiona un servidor MoE de una sola caja por los bytes de expertos que lee un lote completo.
```

Sources: python/sglang/srt/arg_groups/fields/exec_.py, python/sglang/srt/arg_groups/overrides.py (_a2a_ep_size), python/sglang/srt/arg_groups/moe_hook.py, python/sglang/srt/eplb/eplb_manager.py, python/sglang/srt/batch_overlap/two_batch_overlap.py, python/sglang/srt/observability/metrics_collector.py, and docs/docs/advanced_features/expert_parallelism.mdx, all at v0.5.22. LMSYS, "Deploying DeepSeek with PD Disaggregation and Large-Scale Expert Parallelism on 96 H100 GPUs", 2025-05-05. Ant Group on the LMSYS blog, 2025-09-26. Crusoe, MLPerf Inference v6.1 results, 2026-09-16. Issue #9787. capture/gpu/summary/gb10.json, capture/gpu/sweep.py, and the config.json of Qwen/Qwen3-30B-A3B-Instruct-2507. python/sglang/benchmark/datasets/random.py (sample_random_requests) at v0.5.22. Abramovich and others, SPEED-Bench: A Unified and Diverse Benchmark for Speculative Decoding, arXiv 2604.09557 (2026-02, revised 2026-05).