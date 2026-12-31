# Escalado automático de GPU en Kubernetes: Karpenter, KAI Scheduler y programación en grupo

> Tres capas, no una. Karpenter aprovisiona nodos dinámicamente (en menos de un minuto, un 40% más rápido que Cluster Autoscaler). KAI Scheduler se encarga del gang scheduling, del conocimiento de topología y de las colas jerárquicas — evita la trampa de asignación parcial de 7 de 8, en la que siete nodos esperan y queman dinero por una única GPU faltante. Los autoescaladores a nivel de aplicación (NVIDIA Dynamo Planner, llm-d Workload Variant Autoscaler) escalan según señales específicas de inferencia — profundidad de cola, utilización de la caché KV — no según el ciclo de trabajo (duty cycle) de CPU/DCGM. La trampa clásica del HPA es que `DCGM_FI_DEV_GPU_UTIL` es una medición de ciclo de trabajo: 100% puede ser 10 peticiones o 100. vLLM preasigna la memoria de la caché KV, así que la memoria nunca desencadena una reducción de réplicas. Esta lección te enseña a componer las tres capas y a evitar la política `WhenEmptyOrUnderutilized` por defecto de Karpenter, que termina trabajos de GPU en mitad de una inferencia.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de juguete de autoescalado por profundidad de cola)
**Prerrequisitos:** Fase 17 · 02 (Economía de plataformas de inferencia), Fase 17 · 04 (Componentes internos del motor de serving)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Diagramar las tres capas de autoescalado (aprovisionamiento de nodos, gang scheduling, nivel de aplicación) y nombrar la herramienta usada en cada capa.
- Explicar por qué `DCGM_FI_DEV_GPU_UTIL` es la señal incorrecta para el HPA con vLLM y nombrar dos reemplazos (profundidad de cola, utilización de la caché KV).
- Describir el gang scheduling y el modo de fallo por asignación parcial que KAI Scheduler previene (7 de 8 GPUs inactivas).
- Nombrar la política de consolidación de Karpenter (`WhenEmptyOrUnderutilized`) que termina trabajos de GPU en ejecución y enunciar la alternativa segura en 2026.

## El problema

Tu equipo despliega un servicio de serving de LLMs en Kubernetes. Configuras un HPA con `DCGM_FI_DEV_GPU_UTIL` como señal. El servicio se clava al 100% de utilización en horario laboral. El HPA nunca escala hacia arriba — ya cree que estás a plena capacidad. Añades una réplica manualmente; el TTFT baja. El HPA sigue sin escalar. La señal te está mintiendo.

Por otro lado, usas Cluster Autoscaler para los nodos. Llega un prompt de 1M de tokens a las 2 de la madrugada; el clúster tarda 3 minutos en aprovisionar un nodo y la petición agota su tiempo de espera.

Y por otro lado más, despliegas un modelo de 70B que requiere 8 GPUs repartidas en 2 nodos. El clúster tiene 7 GPUs libres, dispersas en 3 nodos, y necesita una más. Cluster Autoscaler aprovisiona un nodo para la GPU que falta. Las 7 GPUs reservadas permanecen inactivas 4 minutos quemando dinero mientras Kubernetes levanta la última GPU.

Tres capas, tres modos de fallo distintos. El autoescalado consciente de las GPUs en 2026 no es "activar el HPA". Es componer el aprovisionamiento de nodos, el gang scheduling y el autoescalado por señales de aplicación.

## El concepto

### Capa 1 — aprovisionamiento de nodos (Karpenter)

Karpenter observa los pods pendientes y aprovisiona nodos en unos ~45-60 segundos (Cluster Autoscaler suele tardar 90-120 segundos con nodos de GPU). Elige los tipos de instancia dinámicamente según la restricción de `NodePool` — si tu pod necesita 8 H100s y el clúster no tiene ningún nodo que coincida, Karpenter aprovisiona uno directamente en lugar de escalar un grupo existente.

**La trampa de la consolidación**: el `consolidationPolicy: WhenEmptyOrUnderutilized` por defecto de Karpenter es peligroso para los pools de GPU. Terminará un nodo de GPU en ejecución para migrar los pods a una instancia más barata y del tamaño adecuado. Para cargas de trabajo de inferencia eso significa desalojar peticiones en curso y recargar un modelo de 70B en el nodo nuevo. La pérdida son minutos de capacidad además de peticiones fallidas.

Configuración segura para pools de GPU:

```yaml
disruption:
  consolidationPolicy: WhenEmpty
  consolidateAfter: 1h
```

Permite que Karpenter consolide nodos realmente vacíos tras una hora, pero nunca desaloja un trabajo en ejecución.

### Capa 2 — gang scheduling (KAI Scheduler)

KAI Scheduler (proyecto "Karp", después renombrado) se encarga de lo que el kube-scheduler por defecto no cubre:

**Gang scheduling** — programar en todo-o-nada. Un pod de inferencia distribuida que requiere 8 GPUs: o arrancan las 8 a la vez o no arranca ninguna. Sin esto, caes en la trampa de asignación parcial: 7 de 8 pods arrancan, esperan indefinidamente y queman dinero.

**Conocimiento de topología** — saber qué GPUs comparten NVLink, cuáles están en el mismo rack, cuáles tienen InfiniBand entre ellas. Coloca los pods en consecuencia. Una carga de trabajo de DeepSeek-V3 67B con paralelismo tensorial debe permanecer en un único dominio NVLink; KAI Scheduler lo respeta.

**Colas jerárquicas** — varios equipos compiten por el mismo pool de GPUs con prioridad y cuota. El apuro de producción del Equipo A solo sufre preempción por parte del trabajo de entrenamiento del Equipo B si las reglas de prioridad lo permiten.

KAI se despliega junto al kube-scheduler como scheduler secundario; anotas las cargas de trabajo para que lo usen. Tanto Ray como vLLM production-stack se integran con él.

### Capa 3 — señales a nivel de aplicación

**La trampa del HPA**: `DCGM_FI_DEV_GPU_UTIL` es una métrica de ciclo de trabajo — mide si la GPU estaba trabajando en cada intervalo de muestreo. Un 100% de utilización puede significar 10 peticiones concurrentes o 100; la GPU estaba ocupada en cualquier caso. Escalar por ciclo de trabajo es escalar a ciegas.

Peor aún, vLLM y motores similares preasignan la memoria de la caché KV (hasta `--gpu-memory-utilization`). El uso de memoria se mantiene cerca del 90% incluso con una sola petición. Un HPA basado en memoria nunca reduce réplicas.

**Señales de reemplazo para 2026**:

- Profundidad de cola (número de peticiones esperando prefill).
- Utilización de la caché KV (qué fracción de bloques está asignada a secuencias activas).
- P99 de TTFT por réplica (tu señal de SLA).
- Goodput (peticiones que cumplen todos los SLOs por segundo).

NVIDIA Dynamo Planner y llm-d Workload Variant Autoscaler consumen estas señales y escalan las réplicas. Sustituyen por completo al HPA para serving de LLMs.

### Cuándo usar cada cosa

| Decisión de escalado | Herramienta |
|----------------|------|
| Añadir/quitar nodos | Karpenter |
| Programar trabajos multi-GPU | KAI Scheduler |
| Añadir/quitar réplicas | Dynamo Planner / llm-d WVA (o un HPA propio basado en la profundidad de cola) |
| Elegir tipo de GPU | Karpenter NodePool |
| Preempción de baja prioridad | Colas de KAI Scheduler |

### El prefill/decode desagregado lo complica todo

Si ejecutas prefill/decode desagregado (Fase 17 · 17), tienes dos clases de pods con disparadores de escalado distintos: los pods de prefill escalan por profundidad de cola, los pods de decode escalan por presión de la caché KV. llm-d los expone como `Services` separados, con un HPA por rol. No intentes poner un único HPA delante de ambos.

### El arranque en frío también importa aquí

La mitigación del arranque en frío (Fase 17 · 10) es donde el tiempo de aprovisionamiento de nodos se vuelve visible para el usuario. Los 45-60 segundos de calentamiento de Karpenter, más la carga de un modelo de 20GB, más la inicialización del motor, implican que una petición desde cero tarda 2-5 minutos. Mantén un pool caliente (`min_workers=1`) para las rutas críticas de SLO, o usa checkpointing estilo Modal en la capa de aplicación.

### Números que deberías recordar

- Aprovisionamiento de nodos de Karpenter: ~45-60s frente a ~90-120s de Cluster Autoscaler (nodos de GPU).
- KAI Scheduler previene el desperdicio por asignación parcial — la trampa de 7 de 8.
- `DCGM_FI_DEV_GPU_UTIL` como señal de HPA: rota; usa profundidad de cola o utilización de KV.
- Karpenter `WhenEmptyOrUnderutilized`: termina trabajos de GPU en ejecución. Usa `WhenEmpty + consolidateAfter: 1h` para inferencia.

```figure
autoscaling
```

## Úsalo

`code/main.py` simula un autoescalador de tres capas sobre una carga de trabajo de GPU con ráfagas. Compara un HPA ingenuo (ciclo de trabajo), un HPA por profundidad de cola y el escalado con gang scheduling de KAI. Informa de peticiones no atendidas, minutos de GPU inactiva y una puntuación compuesta.

## Lánzalo a producción

Esta lección produce `outputs/skill-gpu-autoscaler-plan.md`. Dadas la topología del clúster, la forma de la carga de trabajo y el SLO, diseña un plan de autoescalado de tres capas.

## Ejercicios

1. Ejecuta `code/main.py`. Con una carga de trabajo con ráfagas, ¿cuántas peticiones deja sin atender el HPA ingenuo por ciclo de trabajo que el HPA por profundidad de cola sí atiende? ¿De dónde proviene la diferencia?
2. Diseña un NodePool de Karpenter para un clúster que sirve Llama 3.3 70B FP8 en H100 SXM5. Especifica `capacity-type`, `disruption.consolidationPolicy`, `consolidateAfter` y un taint que mantenga fuera de estos nodos las cargas de trabajo sin GPU.
3. Tu equipo informa de que los deployments quedan atascados en Pending porque "hay GPUs disponibles pero el pod no se programa". Diagnostica — ¿es Karpenter, el kube-scheduler o KAI Scheduler? ¿Qué métricas lo confirman?
4. Elige una señal para autoescalar los pods de prefill desagregado y una señal distinta para los pods de decode. Justifica ambas.
5. Calcula el coste de la trampa de consolidación `WhenEmptyOrUnderutilized` en un servicio de producción 24x7 que promedia 60 eventos de descarte de peticiones al día con un P99 de TTFT > 10s.

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|------|----------------|------------------------|
| Karpenter | "el aprovisionador de nodos" | Autoescalador de nodos de Kubernetes; aprovisionamiento en menos de un minuto |
| Cluster Autoscaler | "el escalador antiguo" | Predecesor del autoescalador de nodos de Kubernetes; más lento, basado en grupos |
| KAI Scheduler | "el scheduler de GPUs" | Scheduler secundario para gang scheduling + topología + colas |
| Gang scheduling | "todo o nada" | Programar N pods atómicamente o aplazarlos todos |
| Conocimiento de topología | "consciente del rack" | Colocar pods según la disposición NVLink/IB/rack |
| `DCGM_FI_DEV_GPU_UTIL` | "utilización de GPU" | Métrica de ciclo de trabajo; NO es una señal de escalado para LLMs |
| Profundidad de cola | "peticiones en espera" | La señal correcta de HPA para escalado limitado por prefill |
| Utilización de la caché KV | "presión de memoria" | La señal correcta de HPA para escalado limitado por decode |
| Consolidación | "consolidación de Karpenter" | Terminación de nodos para pasar a un tipo de instancia más barato |
| `WhenEmpty + 1h` | "consolidación segura" | Política que no desaloja trabajos de GPU en ejecución |

## Lecturas adicionales

- [KAI Scheduler GitHub](https://github.com/kai-scheduler/KAI-Scheduler) — documentos de diseño y ejemplos de configuración.
- [Karpenter Disruption Controls](https://karpenter.sh/docs/concepts/disruption/) — semántica de la política de consolidación y valores por defecto seguros para GPUs.
- [NVIDIA — Inferencia LLM desagregada en Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/) — señales de escalado de Dynamo Planner.
- [Documentación de Ray — KAI Scheduler para RayClusters](https://docs.ray.io/en/latest/cluster/kubernetes/k8s-ecosystem/kai-scheduler.html) — patrón de integración con Ray.
- [AWS EKS — Buenas prácticas de cómputo y autoescalado](https://docs.aws.amazon.com/eks/latest/best-practices/aiml-compute.html) — guía específica para Kubernetes gestionado.
- [llm-d GitHub](https://github.com/llm-d/llm-d) — diseño del Workload Variant Autoscaler.