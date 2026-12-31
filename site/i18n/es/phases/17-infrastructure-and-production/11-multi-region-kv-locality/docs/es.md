# Servicio de LLM multi-región y localidad de la caché KV

> El balanceo de carga round-robin es activamente perjudicial para la inferencia de LLM con caché. Una petición que no aterriza en el nodo que contiene su prefijo paga el coste completo de prefill — unos 800 ms en P50 con un prompt largo frente a ~80 ms con un acierto de caché. En 2026 el patrón de producción es un router consciente de la caché (vLLM Router en Rust, llm-d router) que consume eventos de caché KV y enruta por coincidencia de hash de prefijo. Investigación reciente (GORGO) hace de la latencia de red entre regiones un término explícito en el objetivo de enrutamiento. Las ofertas comerciales de "cross-region inference" (Bedrock cross-region inference, GKE multi-cluster gateways) tratan la inferencia como opaca — gestionan la disponibilidad, no el TTFT. JPMorgan y Mayo Clinic ejecutaron un failover de us-east-1 en noviembre de 2024 en ~22 minutos. La realidad de la DR: el 32% de los fallos de DR de LLM se deben a que los equipos respaldaron los pesos pero olvidaron los archivos del tokenizador o las configuraciones de cuantización.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de juguete de un router consciente de la caché de prefijos)
**Prerrequisitos:** Fase 17 · 04 (vLLM Serving), Fase 17 · 06 (SGLang RadixAttention)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Explicar por qué el balanceo de carga round-robin rompe la inferencia con caché y cuantificar la penalización de TTFT.
- Diagramar un router consciente de la caché: entradas (eventos de caché KV), algoritmo (coincidencia de hash de prefijo), desempate (utilización de GPU).
- Nombrar la causa del 32% de los fallos de DR en LLM (archivos de tokenizador ausentes / configuraciones de cuantización) y enunciar una lista de verificación de DR de tres archivos.
- Distinguir las ofertas comerciales entre regiones (Bedrock CRI, GKE Multi-Cluster Gateway) del enrutamiento consciente de KV.

## El problema

Tu servicio se ejecuta en us-east-1, us-west-2 y eu-west-1. Pones un ALB delante con round-robin. La tasa de acierto de la caché de prefijos en producción cae al 8%. El TTFT P50 se triplica. Tus logs de vLLM muestran que cada petición paga el coste completo de prefill.

El round-robin es óptimo para servicios sin estado. La inferencia de LLM tiene estado por diseño — la caché KV codifica todo lo que el modelo ha visto. Enrutar a ciegas es enrutar hacia la caché equivocada.

Por otro lado, tu equipo tiene un plan de DR. Respaldas los pesos del modelo en S3 entre regiones. Ocurre una interrupción regional; intentas el failover; la réplica se niega a arrancar. Olvidaste que tokenizer.json, la configuración de cuantización y la configuración de escalado de RoPE estaban en un bucket aparte que no sincronizaste.

El servicio de LLM multi-región es un problema de caché, un problema de enrutamiento y un problema de higiene de DR — no un problema de balanceador de carga.

## El concepto

### Enrutamiento consciente de la caché

Llega una petición con un prompt. El router calcula el hash del prefijo (digamos, los primeros 512 tokens); pregunta a cada réplica "¿tienes este prefijo en caché?". Las réplicas publican eventos de caché KV en un canal pub/sub a medida que asignan y expulsan bloques. El router elige la réplica con la coincidencia y, si ninguna la tiene, pasa al desempate basado en la utilización de GPU.

**vLLM Router** (Rust, production-stack de 2026): se suscribe a los eventos `kv.cache.block_added`, mantiene un índice hash de prefijo → réplica y enruta con la búsqueda $O(1)$. Si no hay coincidencia, pasa al criterio de menor profundidad de cola.

**llm-d router**: el mismo patrón, nativo de Kubernetes. Publica eventos mediante la API ControlPlane.

**SGLang RadixAttention** (Fase 17 · 06) es el equivalente dentro de la réplica. El enrutamiento entre réplicas es estrictamente aguas arriba.

### Números

TTFT P50 en un prompt de 2K tokens, Llama 3.3 70B FP8, H100:
- Acierto de caché (misma réplica, prefijo residente): ~80 ms.
- Fallo de caché (prefill en frío): ~800 ms.

Una brecha de 10x. Si tu router acierta el 60-80% de la caché de prefijos entre réplicas, aproximas el rendimiento de una sola réplica con la capacidad de N réplicas. Si acierta el 10%, aproximas el escalado ingenuo.

### Entre regiones hay una nueva restricción — la latencia de red

RTT entre regiones:
- us-east-1 ↔ us-west-2: ~65 ms.
- us-east-1 ↔ eu-west-1: ~75 ms.
- us-east-1 ↔ ap-southeast-1: ~220 ms.

Si el enrutamiento lleva una petición desde us-east-1 a un prefijo caliente en ap-southeast-1, el prefill ahorrado (800 → 80 ms, es decir, 720 ms) se reduce a unos 500 ms una vez pagado el RTT de ~220 ms, y el margen desaparece si la región remota encola la petición o ya expulsó el prefijo. GORGO (investigación de 2026) lo hace explícito — minimizar `prefill_time + network_latency` conjuntamente, no solo el prefill. A menudo la respuesta es mantener el enrutamiento regional, salvo en prefijos masivos de varios MB donde el prefill domina.

### Las ofertas comerciales de "cross-region inference" no ayudan aquí

AWS Bedrock cross-region inference enruta automáticamente las peticiones a otras regiones cuando hay presión de capacidad. Optimiza la disponibilidad, no el TTFT, y trata la inferencia como opaca. GKE Multi-Cluster Gateway es lo mismo — failover a nivel de servicio, sin conciencia de la caché KV.

Sigues necesitando un router consciente de la caché a nivel de aplicación incluso usando estos. Ellos cubren el caso de "us-east-1 está en llamas". El enrutamiento consciente de la caché cubre el caso del TTFT.

### Higiene de DR — el problema del 32% de archivos ausentes

Estadística de 2026 ampliamente citada: el 32% de los fallos de DR de LLM ocurren porque los equipos respaldaron los pesos pero olvidaron:

- `tokenizer.json` o `tokenizer.model`
- Configuraciones de cuantización (`quantize_config.json`, escalas AWQ, zero-points de GPTQ)
- Configuraciones específicas del modelo (escalado de RoPE, máscaras de atención, plantillas de chat)
- Configuración del motor (`vllm_config.yaml`, valores por defecto de muestreo, manifiestos de adaptadores LoRA)

La solución es un manifiesto de DR mínimo de tres archivos:

1. Todos los archivos del repositorio HF del modelo (pesos + configuraciones + tokenizador).
2. Configuración de servicio específica del motor.
3. Manifiesto de despliegue (YAML de K8s, Dockerfile, lock de dependencias).

Además: ejecuta un simulacro de DR cada trimestre. El simulacro de JPMorgan en us-east-1 alcanzó una recuperación de 22 minutos en noviembre de 2024 solo porque el playbook estaba ensayado.

### La residencia de datos es ortogonal

Los datos PHI de clientes de la UE no pueden salir de la UE. Si tu router consciente de la caché envía una petición originada en París a us-east-1 en busca de una coincidencia de prefijo, has violado el GDPR independientemente de la ganancia de TTFT. Particiona los routers por frontera de residencia antes de optimizar para la caché.

### Números que deberías recordar

- Brecha de TTFT entre acierto y fallo de caché: ~10x (80 ms frente a 800 ms en un prompt de 2K).
- RTT entre regiones EE. UU.–UE: ~75 ms.
- Fallo de DR: el 32% omite configuraciones de tokenizador/cuantización.
- Failover de JPMorgan en us-east-1, noviembre de 2024: 22 minutos (SLA de 30 minutos).

```figure
cache-aware-router
```

## Úsalo

`code/main.py` simula tres estrategias de enrutamiento (round-robin, regional consciente de la caché, global consciente de la caché) sobre una carga de trabajo multi-región. Informa de la tasa de acierto de caché, el TTFT P50/P99 y la factura entre regiones.

## Ponlo en producción

Esta lección produce `outputs/skill-multi-region-router.md`. Dadas las regiones, las restricciones de residencia y el SLA, diseña un plan de enrutamiento.

## Ejercicios

1. Ejecuta `code/main.py`. ¿A partir de qué longitud de prompt el enrutamiento entre regiones supera al enrutamiento solo local, dado un RTT de 75 ms?
2. Tu tasa de acierto de caché cae del 70% al 12%. Diagnostica tres causas posibles y los observables que confirmarían cada una.
3. Diseña un manifiesto de DR para un modelo de 70B cuantizado con AWQ servido en vLLM con 5 adaptadores LoRA. Enumera cada archivo y configuración.
4. Argumenta si Bedrock cross-region inference es "suficiente" para una fintech con SLO estrictos de TTFT. Cita comportamientos específicos.
5. Una petición originada en París coincide con un prefijo en us-east-1. ¿La enrutas? Escribe la política.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|------------------------|----------------------------|
| Enrutamiento consciente de la caché | "LB inteligente" | Enrutar por coincidencia de hash de prefijo hacia la réplica que posee la caché KV |
| Eventos de caché KV | "pub-sub de caché" | Las réplicas publican adición/expulsión de bloques; el router indexa |
| Hash de prefijo | "clave de caché" | Hash de los primeros N tokens usado como búsqueda del router |
| GORGO | "investigación de enrutamiento entre regiones" | arXiv 2602.11688; la latencia de red como término explícito |
| Inferencia entre regiones | "Bedrock CRI" | Producto de AWS; failover de disponibilidad, sin conciencia de TTFT |
| Manifiesto de DR | "la lista de respaldo" | Todos los archivos necesarios para restaurar — no solo los pesos |
| Residencia de datos | "límite del GDPR" | Restricción legal sobre qué región ve los datos de usuario |
| RTT | "tiempo de ida y vuelta" | Latencia de red; 75 ms EE. UU.–UE, 220 ms EE. UU.–APAC |
| LB consciente de LLM | "LB de acierto de caché" | El router consciente de la caché como categoría de producto |

## Lecturas adicionales

- [BentoML — Inferencia multinube y entre regiones](https://bentoml.com/llm/infrastructure-and-operations/multi-cloud-and-cross-region-inference)
- [arXiv — GORGO (2602.11688)](https://arxiv.org/html/2602.11688v1) — reutilización de caché KV entre regiones con un término de latencia de red.
- [TianPan — Servicio de LLM multi-región y localidad de la caché](https://tianpan.co/blog/2026-04-17-multi-region-llm-serving-data-residency-routing)
- [AWS Bedrock Cross-Region Inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html) — documentación del failover de disponibilidad.
- [vLLM Production Stack Router](https://github.com/vllm-project/production-stack) — código fuente del router consciente de la caché.