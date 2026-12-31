# Inferencia en producción: traslado de la caché KV y enrutamiento según su contenido

> Un stack de serving en producción integra router, motores y observabilidad en un único despliegue de Kubernetes — y trata la caché KV como un recurso que puede salir de la GPU. El offloading de KV extrae la caché KV de la memoria de la GPU y la reutiliza entre consultas y motores (DRAM de CPU, luego disco/Ceph). El production-stack de vLLM es el despliegue de referencia; LMCache es la capa de offloading. El KV Offloading Connector de vLLM 0.11.0 (enero de 2026) hace esto asíncrono y conectable mediante la Connector API (v0.9.0+). La ruta de offload normalmente queda oculta respecto a la ruta de la petición, aunque los fallos de caché y las promociones pueden añadir latencia de extremo a extremo. LMCache aporta valor incluso sin prefijos compartidos — cuando una GPU se queda sin slots de KV, las peticiones preemptadas pueden restaurarse desde la CPU en lugar de recomputar el prefill. Benchmarks publicados sobre 16x H100 (80GB HBM) repartidas en 4 a3-highgpu-4g: cuando la caché KV excede la HBM, tanto el offload nativo a CPU como LMCache mejoran sustancialmente el rendimiento; con una huella de KV baja, todas las configuraciones igualan la línea base con una sobrecarga pequeña.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de KV-spill de juguete)
**Prerrequisitos:** Fase 17 · 04 (Componentes internos del motor de serving), Fase 17 · 06 (SGLang/RadixAttention)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Diagramar las capas del production-stack de vLLM: router, motores, offload de KV, observabilidad.
- Explicar la KV Offloading Connector API (v0.9.0+) y cómo la ruta asíncrona de 0.11.0 oculta la latencia de offload.
- Cuantificar cuándo ayuda la DRAM de CPU de LMCache (KV > HBM) y cuándo añade sobrecarga (KV lo bastante pequeño como para caber en HBM).
- Elegir entre el offload nativo de vLLM a CPU y el conector LMCache según las restricciones del despliegue.

## El problema

Tu serving de vLLM muestra las GPUs al 100% de la HBM con eventos de preempción cada vez que sube la concurrencia. Las peticiones se desalojan y vuelven a la cola, y haces re-prefill del mismo prompt de 2K tokens cuatro veces en un minuto. El cómputo de la GPU se gasta en prefills redundantes; el goodput queda muy por debajo del rendimiento bruto.

Añadir más GPUs tiene un coste lineal. Añadir más HBM no es posible. Pero la DRAM de CPU es barata — un socket tiene 512 GB+ con una latencia órdenes de magnitud peor que la HBM, pero suficiente para una caché KV "temporalmente caliente".

LMCache extrae la caché KV a la DRAM de CPU para que las peticiones preemptadas se recuperen rápido, y los prefijos repetidos entre motores comparten caché sin que cada motor repita el prefill.

## El concepto

### vLLM production-stack

`github.com/vllm-project/production-stack` es el despliegue de referencia de Kubernetes:

- **Router** — consciente de la caché (Fase 17 · 11). Consume eventos de KV.
- **Motores** — workers de vLLM. Uno por GPU o por grupo TP/PP.
- **Offload de caché KV** — despliegue de LMCache o conector nativo.
- **Observabilidad** — scraping de Prometheus, dashboards de Grafana, trazas de OTel.
- **Plano de control** — descubrimiento de servicios, configuración, rolling updates.

Se distribuye como Helm chart + operador.

### La KV Offloading Connector API (v0.9.0+)

vLLM 0.9.0 introdujo una Connector API para backends de caché KV conectables. Tu motor hace offload de los bloques al conector; el conector los almacena (RAM, disco, almacenamiento de objetos, LMCache). Cuando una petición necesita un bloque, el conector lo carga de vuelta.

vLLM 0.11.0 (enero de 2026) añade una ruta de offload asíncrona — el offload puede ocurrir en segundo plano, de modo que el motor no se bloquea por ello en el caso común. La latencia de extremo a extremo y el rendimiento siguen dependiendo de la forma de la carga de trabajo, de la tasa de aciertos de la caché KV y de la presión del sistema; las propias notas de vLLM advierten que el offload con kernels personalizados puede degradar el rendimiento con tasas de acierto bajas y que el scheduling asíncrono tiene problemas de interacción conocidos con el speculative decoding.

### Offload nativo a CPU vs LMCache

**Offload nativo de vLLM a CPU**: local al motor. Almacena los bloques de KV en la RAM del host. Rápido de implementar, sin saltos de red. No cruza motores.

**Conector LMCache**: a escala de clúster. Almacena los bloques en un servidor LMCache compartido (DRAM de CPU + nivel Ceph/S3). Los bloques son accesibles desde cualquier motor. Benchmarks publicados en 16x H100.

Elige el nativo cuando un solo motor tiene presión de HBM. Elige LMCache cuando varios motores comparten prefijos (RAG con system prompts comunes, multi-tenant con plantillas compartidas).

### Comportamiento en benchmarks

La prueba sobre 16x H100 (80 GB HBM) repartidas en 4 a3-highgpu-4g:

- Huella de KV baja (prompts cortos, baja concurrencia): todas las configuraciones igualan la línea base; LMCache añade ~3-5% de sobrecarga.
- Huella moderada: LMCache empieza a ayudar con la reutilización de prefijos entre motores.
- KV excede la HBM: tanto el offload nativo a CPU como LMCache mejoran el rendimiento de forma sustancial; la ganancia es mayor con LMCache por el uso compartido entre motores.

### Cuando LMCache es decisivo

- Serving multi-tenant donde los system prompts se comparten entre tenants.
- RAG donde los chunks de documentos se repiten entre consultas.
- Variantes afinadas (LoRA) sobre la misma base, donde la reutilización de la KV del modelo base recorta trabajo redundante.
- Cargas de trabajo con mucha preempción: restaurar desde la CPU es más barato que el re-prefill.

### Cuándo NO activarlo

- Poca presión de HBM — pagas sobrecarga sin beneficio.
- Contextos cortos (<1K tokens) — el tiempo de transferencia > el re-prefill.
- Carga de trabajo single-tenant de un único prompt — no hay reutilización que capturar.

### Integración con el serving desagregado

El serving desagregado de la Fase 17 · 17 + LMCache se potencian mutuamente: las transferencias de KV del pool de prefill al pool de decode quedan en LMCache si no se usan; las consultas posteriores las leen de LMCache. El router consciente de la caché de la Fase 17 · 11 puede enrutar hacia el motor cuya caché local O compartida vía LMCache coincida.

### Números que deberías recordar

- vLLM 0.9.0: se lanzó la Connector API.
- vLLM 0.11.0 (ene. de 2026): ruta de offload asíncrona; el impacto en la latencia de extremo a extremo depende de la carga de trabajo, de la tasa de aciertos de KV y de la presión del sistema (no es una garantía absoluta).
- Benchmark de 16x H100: LMCache ayuda cuando la huella de KV excede la HBM.
- Poca presión de HBM: 3-5% de sobrecarga sin beneficio.

```figure
zero-sharding
```

## Úsalo

`code/main.py` simula una carga de trabajo con mucha preempción, con y sin LMCache. Informa de los re-prefills evitados, de la ganancia de rendimiento y de la utilización de HBM en el punto de equilibrio (break-even).

## Ponlo en producción

Esta lección produce `outputs/skill-vllm-stack-decider.md`. Dada la forma de la carga de trabajo y el despliegue de vLLM, decide entre nativo, LMCache o ninguno.

## Ejercicios

1. Ejecuta `code/main.py`. ¿A partir de qué utilización de HBM empieza a compensar LMCache?
2. Un tenant comparte un system prompt de 6K tokens a 200 consultas/hora. Calcula el ahorro esperado de LMCache por tenant.
3. El servidor LMCache es un punto único de fallo. Diseña la estrategia de alta disponibilidad (réplicas, fallback al nativo).
4. LMCache escribe en Ceph sobre disco mecánico. Para un KV de 4K tokens de un modelo 70B FP8 (500 MB), ¿cuál es el tiempo de lectura frente al re-prefill?
5. Argumenta si la ruta asíncrona de vLLM 0.11.0 es "gratis" — ¿dónde se esconde la sobrecarga?

## Términos clave

| Término | Qué dice la gente | Qué significa en realidad |
|------|------------------------|
| Production-stack | "el despliegue de referencia" | Helm chart + operador de Kubernetes de vLLM |
| Connector API | "interfaz de backend de KV" | Interfaz de almacén de KV conectable (vLLM 0.9.0+) |
| Native CPU offload | "spill local al motor" | Almacenar KV en la RAM del host del mismo motor |
| LMCache | "caché KV de clúster" | Servidor de caché KV entre motores sobre DRAM de CPU + disco |
| 0.11.0 async | "offload sin bloqueo" | Offload oculto detrás del stream del motor |
| Preemption | "desalojar para hacer sitio" | Reorganización de la caché KV cuando la HBM se llena |
| Reutilización de prefijo | "el mismo system prompt" | Varias consultas comparten el comienzo; acierto de caché |
| Nivel Ceph | "nivel de disco" | Almacenamiento duradero por debajo de la DRAM en la jerarquía de la caché |

## Lecturas complementarias

- [Blog de vLLM — KV Offloading Connector (enero de 2026)](https://blog.vllm.ai/2026/01/08/kv-offloading-connector.html)
- [GitHub de vLLM Production Stack](https://github.com/vllm-project/production-stack) — Helm chart + operador.
- [LMCache for Enterprise-Scale LLM Inference (arXiv:2510.09665)](https://arxiv.org/html/2510.09665v2)
- [GitHub de LMCache](https://github.com/LMCache/LMCache) — Implementación del Connector.
- [Notas de la versión 0.11.0 de vLLM](https://github.com/vllm-project/vllm/releases) — Detalles de la ruta asíncrona.