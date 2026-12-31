# Mitigación del arranque en frío para LLMs serverless

> Un modelo grande tarda minutos en pasar de frío a estar sirviendo: un modelo de 70B en un nodo recién creado necesita aproximadamente 3-8 minutos antes del primer token. En un mundo verdaderamente serverless, eso no es un calentamiento — es una interrupción del servicio. Las mitigaciones operan en cinco capas: imágenes de nodo pre-sembradas (Bottlerocket en AWS, arquitectura de doble volumen), streaming de modelos (NVIDIA Run:ai Model Streamer, nativo en vLLM), instantáneas de memoria de GPU (checkpoints de Modal, reinicio hasta 10x más rápido), pools calientes (`min_workers=1`), carga por niveles (pipeline NVMe→DRAM→HBM de ServerlessLLM, reducción de latencia de 10-200x), más un sexto patrón adicional: la migración en vivo, que mueve los tokens de entrada (KB) en lugar de la caché KV (GB). Modal publica arranques en frío de 2-4s como mínimo; Baseten, 5-10s por defecto y menos de un segundo con precalentamiento. Esta lección te enseña a medir, presupuestar y apilar las cinco capas.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript (stdlib, simulador de juguete de la ruta de arranque en frío)
**Prerrequisitos:** Fase 17 · 02 (Economía de plataformas de inferencia), Fase 17 · 03 (Autoescalado de GPU)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enumerar las cinco capas de mitigación del arranque en frío y nombrar una herramienta o patrón en cada capa.
- Calcular el tiempo total de arranque en frío como la suma de (aprovisionamiento del nodo) + (descarga de los pesos) + (carga de los pesos en HBM) + (inicialización del motor) para un modelo de 70B.
- Explicar por qué la migración en vivo transfiere los tokens de entrada (KB) y no la caché KV (GB), y cuál es la penalización (recomputación).
- Enunciar el trade-off del pool caliente (pagar por una GPU ociosa o aceptar la cola del arranque en frío) y el umbral de SLA a partir del cual `min_workers > 0` se vuelve obligatorio.

## El problema

Tu endpoint serverless de LLM escala a cero durante la noche. A las 8 de la mañana el tráfico se dispara. La primera petición espera mientras:

1. Karpenter aprovisiona un nodo con GPU: 45-60s.
2. El contenedor descarga una imagen de 30 GB con los pesos: 120-300s.
3. El motor carga los pesos en HBM: 45-120s, dependiendo del tamaño del modelo y de la velocidad del almacenamiento.
4. vLLM o TRT-LLM inicializa los CUDA graphs, el pool de caché KV y el tokenizador: 10-30s.

Total: 220-510s (aproximadamente 3-8 minutos) antes de que vuelva un solo token. Tu SLA es de 2s. Despliegas un pool caliente (`min_workers=1`) y el problema parece desaparecer — pero ahora pagas por una GPU ociosa 24x7. Si tu servicio tiene 5 productos, cada uno con una réplica caliente, eso son 5 × 24 × 30 = 3.600 GPU-horas/mes, llame o no un solo usuario.

La mitigación del arranque en frío es la forma de conservar la economía serverless mientras se aproxima la latencia de un servicio siempre encendido.

## El concepto

### Capa 1 — imágenes de nodo pre-sembradas (Bottlerocket)

En AWS, la arquitectura de doble volumen de Bottlerocket separa el sistema operativo de los datos. Toma una instantánea del volumen de datos con la imagen de tu contenedor pre-descargada; referencia el ID de la instantánea en tu `EC2NodeClass`. Los nodos nuevos arrancan con los pesos ya presentes en el NVMe local — los pasos 2 y parte del 3 desaparecen. Funciona de forma nativa con Karpenter. Ahorro típico: 2-4 minutos por arranque en frío en modelos grandes.

Equivalente en GCP: imágenes de VM personalizadas con capas de contenedor prehorneadas. En Azure: instantáneas de discos administrados con el mismo patrón.

### Capa 2 — streaming de modelos (Run:ai Model Streamer)

En lugar de cargar el archivo completo antes de responder a la primera petición, transmite los pesos a la memoria de GPU capa por capa y comienza a procesar en cuanto el primer bloque Transformer esté residente. El NVIDIA Run:ai Model Streamer viene integrado de forma nativa en vLLM 2026. Funciona con S3, GCS y NVMe local. Reduce a la mitad, aproximadamente, el tiempo de carga de pesos en modelos grandes al solapar la E/S con la preparación del cómputo.

### Capa 3 — instantáneas de memoria de GPU (Modal)

Modal toma un checkpoint del estado de la GPU (pesos, CUDA graphs, región de la caché KV) tras la primera carga. Los reinicios posteriores deserializan directamente en HBM — 10x más rápido que reinicializar. Esto es lo más cercano a "arrancar una GPU caliente en 2 segundos". Trade-off: las instantáneas son por topología de GPU, así que si Karpenter te migra a un SKU distinto, hay que volver a hacer checkpoint.

### Capa 4 — pools calientes (min_workers=1)

La mitigación más simple: mantener una réplica siempre lista. El costo es la tarifa horaria de una GPU, 24x7. La aritmética es brutal en los modelos pequeños (pagas $0.85-$1.50/hr para evitar un arranque en frío de 30s) y benigna en los grandes (pagar $4/hr para evitar un arranque en frío de 5 minutos). El umbral de SLA a partir del cual los pools calientes se vuelven obligatorios: típicamente TTFT P99 < 60s en un modelo de 70B+.

### Capa 5 — carga por niveles (ServerlessLLM)

ServerlessLLM trata el almacenamiento como una jerarquía: NVMe (rápida pero grande), DRAM (mediana pero por niveles), HBM (diminuta pero instantánea). Los pesos se precargan en la DRAM; en la HBM se cargan bajo demanda. El paper reporta una reducción de latencia de 10-200x en las cargas en frío frente al enfoque naive de disco a HBM. Su adopción en producción es temprana, pero existen integraciones con vLLM.

### Capa 6 — migración en vivo (patrón adicional)

Cuando un nodo deja de estar disponible (desalojo de spot, drenaje de nodos), el patrón tradicional es arrancar en frío otra réplica y drenar la cola de peticiones. La migración en vivo mueve los tokens de entrada (kilobytes) a un destino que ya tiene el modelo cargado, y recomputa la caché KV en el destino. Recomputar es más barato que transferir GB de caché KV por la red. Aplicable a despliegues desagregados.

### La matemática del pool caliente

Para un servicio con un SLA de P99 TTFT de 2s, la pregunta no es "pool caliente sí/no" sino "cuántas réplicas calientes, y qué rutas las obtienen".

- Rutas interactivas de alto valor (chat en vivo, agente de voz): `min_workers=1-2`.
- Rutas de batch en segundo plano (clasificación nocturna): se acepta escalar a cero, un arranque en frío de 5-10 minutos es tolerable.
- Nivel premium: `min_workers` por tenant con capacidad dedicada.

### Medir antes de optimizar

Anatomía del arranque en frío de un modelo de 70B en un nodo recién creado (ilustrativo):

| Fase | Tiempo | Mitigación |
|-------|------|-----------|
| Aprovisionamiento del nodo | 50s | Bottlerocket + imagen pre-sembrada, pool caliente |
| Descarga de la imagen | 180s | Volumen de datos pre-sembrado (eliminar) |
| Pesos a HBM | 75s | Model streamer (reducir a la mitad); instantánea de GPU (eliminar) |
| Inicialización del motor | 20s | Caché de CUDA graphs persistente |
| Primer forward | 3s | Latencia inherente mínima |
| **Total en frío** | **328s** | |
| **Total con mitigaciones** | **~15s** | Reducción de 22x |

### Números que debes recordar

- Arranque en frío de Modal: 2-4s (con instantáneas de GPU).
- Arranque en frío por defecto de Baseten: 5-10s; de menos de un segundo con precalentamiento.
- Arranque en frío sin mitigar de un 70B: 3-8 minutos.
- Run:ai Model Streamer: aceleración de ~2x en la carga de pesos.
- Carga por niveles de ServerlessLLM: reducción de latencia de 10-200x (cifras del paper).

```figure
cold-start-pipeline
```

## Utilízalo

`code/main.py` modela una ruta de arranque en frío con y sin cada mitigación. Reporta el tiempo total de arranque en frío, el costo del pool caliente y la tasa de peticiones de equilibrio por encima de la cual el pool caliente se amortiza.

## Ponlo en producción

Esta lección produce `outputs/skill-cold-start-planner.md`. Dado el SLA, el tamaño del modelo y el perfil de tráfico, elige qué mitigaciones apilar.

## Ejercicios

1. Ejecuta `code/main.py`. Calcula la tasa de peticiones de equilibrio por encima de la cual una réplica caliente es más barata que pagar el impuesto del arranque en frío vía descartes de peticiones adicionales en el SLO.
2. Despliegas un modelo de 13B con un SLA de P99 TTFT de 3s. Elige la pila mínima de mitigaciones (la menor cantidad de capas) que lo cumpla.
3. La pre-siembra de Bottlerocket elimina la descarga de la imagen, pero los pesos todavía se cargan de la instantánea a HBM. Calcula el tiempo de reloj (wall-clock) para un modelo de 70B si el NVMe respaldado por la instantánea lee a 7 GB/s.
4. Tu proveedor serverless ofrece instantáneas de GPU (Modal) y tu equipo se niega porque "las instantáneas filtran PII". Argumenta ambos lados — ¿cuál es el riesgo realista y cuál es la mitigación (instantáneas efímeras, cifrado, aislamiento de namespaces)?
5. Diseña una política de pool caliente por niveles: ¿cuántas réplicas calientes para los usuarios de pago, los usuarios de prueba y las cargas de trabajo batch? Muestra el cálculo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|------------------------|--------------------------------|
| Arranque en frío | "la gran pausa" | Tiempo desde la petición hasta el primer token en una réplica recién creada |
| Pool caliente | "el mínimo siempre encendido" | `min_workers >= 1` para mantener al menos una réplica lista |
| Imagen pre-sembrada | "AMI prehorneada" | Imagen de nodo con los pesos del contenedor ya residentes |
| Bottlerocket | "el SO de nodos de AWS" | SO de AWS optimizado para contenedores con soporte de instantáneas de doble volumen |
| Model streamer | "carga en streaming" | Solapar la E/S de pesos con la preparación del cómputo |
| Instantánea de GPU | "checkpoint a HBM" | Serializar el estado de la GPU tras la carga; deserializar al reiniciar |
| Carga por niveles | "NVMe + DRAM + HBM" | Jerarquía de niveles de almacenamiento; carga bajo demanda |
| Migración en vivo | "mover los tokens" | Transferir la entrada (KB), recomputar el KV en el destino |
| `min_workers` | "réplicas calientes" | Recuento mínimo de keep-alive en serverless |
| Escala a cero | "serverless total" | Sin costo cuando está inactivo; aceptar el impuesto completo del arranque en frío |

## Lecturas adicionales

- [Modal — Rendimiento del arranque en frío](https://modal.com/docs/guide/cold-start) — benchmarks publicados de Modal y su arquitectura de checkpoints.
- [AWS Bottlerocket](https://github.com/bottlerocket-os/bottlerocket) — patrón de instantánea del volumen de datos pre-sembrado.
- [NVIDIA Run:ai Model Streamer](https://github.com/run-ai/runai-model-streamer) — solapar la carga de pesos con la preparación del cómputo.
- [Baseten — Arranques en frío](https://docs.baseten.co/deployment/autoscaling/cold-starts) — playbook de precalentamiento.
- [Paper de ServerlessLLM (USENIX OSDI'24)](https://www.usenix.org/conference/osdi24/presentation/fu) — diseño de la carga por niveles.
- [NVIDIA — Inferencia de LLM desagregada en Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/) — migración en vivo para despliegues desagregados.