# Proyecto final 14 — Servidor de inferencia con decodificación especulativa

> La decodificación especulativa — un draft barato propone tokens y el modelo objetivo los verifica en una sola pasada — es hoy una optimización lista para producción, no un truco de investigación. EAGLE-3 en vLLM 0.7 entrega 2.5-3x de rendimiento con tráfico real. P-EAGLE (AWS 2026) llevó la especulación paralela aún más lejos. SpecForge de SGLang entrenó cabezas de draft a gran escala. El hub Speculators de Red Hat publicó drafts alineados para los modelos abiertos comunes. TensorRT-LLM hizo de la decodificación especulativa una función de primera clase en NVIDIA. El stack de servicio de producción en 2026 es vLLM o SGLang con drafts de la familia EAGLE, cuantización FP8 o INT4 y HPA sobre el tiempo de espera en cola. Este capstone consiste en servir dos modelos abiertos a 2.5x o más del rendimiento de línea base, con un informe completo de latencia de cola.

**Tipo:** Proyecto final
**Lenguajes:** Python (servicio), TypeScript, C++ / CUDA (inspección de kernels), YAML (configuraciones)
**Prerrequisitos:** Fase 3 (aprendizaje profundo), Fase 7 (transformers), Fase 10 (LLMs desde cero), Fase 17 (infraestructura)
**Fases ejercitadas:** P3 · P7 · P10 · P17
**Tiempo:** 30 horas

## Problema

La decodificación especulativa se volvió un commodity en 2026. Las cabezas de draft de EAGLE-3 se entrenan sobre los estados ocultos del modelo objetivo y predicen N tokens por adelantado; el modelo objetivo verifica en una sola pasada. Tasas de aceptación de 60-80% se traducen en 2-3x de rendimiento de extremo a extremo. vLLM 0.7 integra esto de forma nativa. SGLang + SpecForge te da el pipeline de entrenamiento. Speculators de Red Hat publica drafts alineados para Llama 3.3 70B, Qwen3-Coder-30B MoE y GPT-OSS-120B.

La destreza está en las operaciones de servicio, no en el modelo. La tasa de aceptación varía con la distribución del tráfico (ShareGPT vs código vs datos de dominio). La latencia de cola bajo rechazo es peor que sin especulación — debes reportar p99 con varios tamaños de batch, no solo tokens/seg en estado estacionario. El costo por 1M de tokens frente a la API de Anthropic / OpenAI es la palanca de credibilidad.

## Concepto

La decodificación especulativa tiene dos capas. Un modelo **draft** (cabeza EAGLE-3, ngram o un modelo más pequeño alineado con el objetivo) propone k tokens candidatos por paso. El modelo **objetivo** verifica los k en una sola pasada; cualquier prefijo aceptado reemplaza la ruta greedy. La tasa de aceptación depende de la alineación entre draft y objetivo y de la distribución de la entrada.

EAGLE-3 supera a los drafts ngram en la mayoría del tráfico. P-EAGLE ejecuta especulación paralela para árboles de draft más profundos. El trade-off: la latencia P99 al rechazar es mayor porque la pasada de verificación es más grande. La configuración de servicio debe reportar la latencia agrupada por tamaño de batch para hacer visible este efecto.

El despliegue es en Kubernetes. vLLM 0.7 ejecuta una réplica por GPU o por shard de paralelismo tensorial. HPA autoscala según el tiempo de espera en cola, no según la CPU. Las cuantizaciones FP8 (Marlin) e INT4 (AWQ) mantienen la memoria de GPU dentro del límite de una H100 / H200. El informe de extremo a extremo es rendimiento, tasa de aceptación, p50/p99 con batch 1/8/32 y $/1M de tokens.

## Arquitectura

```
request ingress
    |
    v
vLLM server (0.7) or SGLang (0.4)
    |
    +-- draft: EAGLE-3 heads | P-EAGLE parallel | ngram fallback
    +-- target: Llama 3.3 70B | Qwen3-Coder-30B | GPT-OSS-120B
    |     quantized FP8-Marlin or INT4-AWQ
    |
    v
verify pass: batch k draft tokens through target
    |
    v (accept prefix; resample for rejected suffix)
    v
token stream back to client
    |
    v
Prometheus metrics: throughput, acceptance rate, queue wait, latency p50/p99
    |
    v
HPA on queue-wait metric
```

## Stack

- Servicio: vLLM 0.7 o SGLang 0.4
- Métodos especulativos: cabezas de draft EAGLE-3, especulación paralela P-EAGLE, fallback ngram
- Entrenamiento de drafts: SpecForge (SGLang) o Speculators de Red Hat
- Modelos objetivo: Llama 3.3 70B, Qwen3-Coder-30B MoE, GPT-OSS-120B
- Cuantización: FP8 (Marlin), INT4 AWQ
- Despliegue: Kubernetes + NVIDIA device plugin; HPA sobre la métrica de espera en cola
- Evaluación: ShareGPT, MT-Bench-v2, GSM8K, HumanEval para medir la tasa de aceptación con dispersión de dominios
- Referencia: decodificación especulativa de TensorRT-LLM como línea base de proveedor

```figure
cf-spec-decode
```

## Constrúyelo

1. **Preparación del modelo objetivo.** Elige Llama 3.3 70B. Cuantiza a FP8 con Marlin. Despliega bajo vLLM 0.7 en 1xH100 (o 2x en paralelo tensorial).

2. **Fuente del draft.** Descarga una cabeza de draft EAGLE-3 alineada desde Speculators de Red Hat (o entrena una con SpecForge). Cárgala en la configuración de decodificación especulativa de vLLM.

3. **Números de línea base.** Antes de la especulación: tokens/s con batch 1/8/32, latencia p50/p99 y utilización de GPU. Publícalos.

4. **Habilita EAGLE-3.** Cambia la configuración; vuelve a ejecutar el mismo benchmark. Reporta speedup, tasa de aceptación y el delta de latencia de cola p99.

5. **P-EAGLE.** Habilita la especulación paralela; mide un árbol de draft más profundo vs EAGLE-3 en serie. Reporta el punto de inflexión donde P-EAGLE ayuda y donde perjudica.

6. **Tráfico de dominio.** Ejecuta tráfico de ShareGPT vs HumanEval vs tráfico específico de dominio en el mismo servidor. Mide la tasa de aceptación por distribución. Identifica cuándo los drafts se desalinean.

7. **Segundo modelo objetivo.** Ejecuta el mismo pipeline con Qwen3-Coder-30B MoE. El draft es más delicado (ruido de enrutamiento MoE). Repórtalo.

8. **HPA en K8s.** Despliega bajo K8s con HPA siguiendo `queue_wait_ms`. Demuestra el escalado horizontal cuando la carga se triplica.

9. **Comparación de costos.** Calcula $/1M de tokens frente a Anthropic Claude Sonnet 4.7 y OpenAI GPT-5.4 en la misma evaluación. Publícalo.

## Úsalo

```
$ curl https://infer.example.com/v1/chat/completions -d '{"messages":[...]}'
[serve]     vLLM 0.7, Llama 3.3 70B FP8, EAGLE-3 active
[decode]    bs=8, accepted_tokens_per_step=3.2, acceptance_rate=0.76
[latency]   first-token 42ms, full-response 980ms (620 tokens)
[cost]      $0.34 per 1M output tokens at sustained throughput
```

## Entrega

`outputs/skill-inference-server.md` describe el entregable. Un stack de servicio medido con decodificación especulativa, un informe completo de benchmark y un despliegue en K8s.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Speedup medido vs línea base | 2.5x+ de rendimiento con calidad equivalente en dos modelos |
| 20 | Tasa de aceptación en tráfico realista | Informe de tasa de aceptación por distribución |
| 20 | Disciplina de latencia de cola P99 | p99 con batch 1/8/32 con y sin especulación |
| 20 | Operaciones | Despliegue en K8s, HPA sobre espera en cola, rollout sin fricción |
| 15 | Informe y metodología | Explicación clara de qué cambió y por qué |
| **100** | | |

## Ejercicios

1. Mide la degradación de la tasa de aceptación cuando el draft va una versión por detrás del objetivo (p. ej., drift de Llama 3.3 -> 3.4). Construye una alerta de monitoreo.

2. Implementa ngram-fallback: si la aceptación de EAGLE-3 cae por debajo de un umbral, cambia a drafts ngram. Reporta la mejora de confiabilidad.

3. Ejecuta un experimento MoE controlado: el mismo Qwen3-Coder-30B con ruido de enrutamiento inyectado vs sin él. Mide la sensibilidad de la aceptación del draft.

4. Extiende a H200 (141 GB). Reporta el margen de tamaño de modelo por réplica que se gana y si puedes servir un Llama 3.3 70B sin cuantizar.

5. Haz un benchmark de la decodificación especulativa de TensorRT-LLM en el mismo hardware H100. Reporta en qué gana vs vLLM.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Modelo draft | "Especulador" | Modelo pequeño que propone N tokens para que el objetivo los verifique |
| EAGLE-3 | "Arquitectura de draft de 2026" | Cabeza de draft entrenada sobre los estados ocultos del objetivo; ~75% de aceptación |
| P-EAGLE | "Especulación paralela" | Árbol de ramas de draft verificado en una sola pasada del objetivo |
| Tasa de aceptación | "Tasa de acierto" | Fracción de tokens del draft aceptados sin remuestreo |
| Cuantización | "FP8 / INT4" | Pesos en menor precisión para hacer caber más modelo en la memoria de GPU |
| Espera en cola | "Métrica de HPA" | Tiempo que una solicitud espera en la cola pendiente antes de que arranque la inferencia |
| Hub Speculators | "Drafts alineados" | Hub de Red Hat Neural Magic de drafts EAGLE para los modelos abiertos comunes |

## Lecturas adicionales

- [Documentación de vLLM sobre EAGLE y P-EAGLE](https://docs.vllm.ai) — el stack de servicio de referencia
- [P-EAGLE (AWS 2026)](https://aws.amazon.com/blogs/machine-learning/p-eagle-faster-llm-inference-with-parallel-speculative-decoding-in-vllm/) — paper de decodificación especulativa paralela + integración
- [SpecForge de SGLang](https://github.com/sgl-project/SpecForge) — pipeline de entrenamiento de cabezas de draft
- [Speculators de Red Hat](https://github.com/neuralmagic/speculators) — hub de drafts alineados
- [Decodificación especulativa en TensorRT-LLM](https://nvidia.github.io/TensorRT-LLM/) — alternativa de proveedor
- [Arquitectura de servicio de Fireworks.ai](https://fireworks.ai/blog) — referencia comercial
- [Paper de EAGLE-3 (arXiv:2503.01840)](https://arxiv.org/abs/2503.01840) — el paper del método
- [Repositorio de vLLM](https://github.com/vllm-project/vllm) — código y benchmarks