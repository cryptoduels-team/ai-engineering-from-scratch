---
id: autoscale-on-the-right-signal
title: Autoscale a model service on queue and cache signals
card: cost-capacity
kind: design
level: 3
roles: [inference-engineer, ai-data-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [autoscaling, kubernetes, probes, cold-start]
minutes: 15
lessons: [phases/17-infrastructure-and-production/10-cold-start-mitigation]
manuals: [vllm-101#s-run-vllm-on-kubernetes, vllm-101#s-watch-vllm-in-production, sglang-101#s-operating-sglang]
practice: []
cheatsheet: [gpu-kubernetes, serving-engines-compared]
related: [cost-capacity/warm-pool-or-cold-start, cost-capacity/size-the-pool-from-peak]
updated: 2026-11-03
---

Tu servicio de modelo corre como un Deployment simple con un autoscaler sobre uso de CPU. Durante un pico de tráfico el autoscaler agregó réplicas tarde, siguió agregándolas mientras los pods nuevos todavía cargaban pesos, y un liveness probe reinició el pod más ocupado en pleno pico. Rediseña el escalado y los probes.

## Respuesta corta

Escala sobre las señales del propio motor, no sobre CPU: el conteo de solicitudes en espera y el uso del KV cache dicen que un servidor está saturado mucho antes de que lo diga la CPU. Dale al startup probe una ventana más larga que tu cold start medido, para que un pod cargando no reciba tráfico ni sea reiniciado, y haz el liveness probe barato, para que un servidor ocupado no pierda su pod más ocupado por un probe que esperó en la cola. Mantén los pesos y el compile cache en almacenamiento persistente, para que una réplica nueva esté lista en una fracción del tiempo.

## Respuesta completa

### Por qué CPU es la señal equivocada

La carga de GPU no es carga de CPU. Un motor saturado muestra requests en espera por encima de cero y uso de caché cerca de uno mientras la CPU se ve tranquila. El manual de vLLM dice esto directamente del Deployment simple: enruta al azar y escala sobre la señal equivocada. Las capas de routing que lista el manual leen `vllm:num_requests_waiting`, `vllm:num_requests_running` y `vllm:kv_cache_usage_perc` para elegir una réplica, y un autoscaler debería leer las mismas series.

### Lee las señales en pares

| Lectura | Significado |
|---|---|
| waiting sobre 0, uso de caché bajo 0.9 | el tamaño de lote o el presupuesto de tokens limita la admisión, no la memoria |
| waiting sobre 0, uso de caché cerca de 1 | el pool limita la admisión, así que agrega memoria o réplicas |
| primer token lento sin nada en espera | prompts largos o un tokenizador lento, no un problema de capacidad |
| preemptions con respuestas largas | las solicitudes en ejecución crecen hasta que se agota el pool |

La segunda fila es razón para agregar una réplica, porque el pool está lleno. En la primera, sube primero el límite de lote o el presupuesto de tokens, mientras el pool aún tiene espacio. Si la cola persiste después de eso, o el límite ya está donde lo necesita el objetivo de latencia, agrega una réplica, porque cada réplica trae su propio límite de lote y presupuesto de tokens.

### Probes que coinciden con un arranque lento

El ejemplo del manual le da al startup probe 90 chequeos a intervalos de 10 segundos, que son 15 minutos, y nota que su propia máquina tomó unos 8 minutos en el primer arranque. Fija la ventana desde tu cold start medido. Para readiness, envía una solicitud real corto, que prueba que el motor puede generar, o usa el punto de acceso ready en un motor que lo tenga. Para liveness, usa una ruta de health barata. El manual de SGLang apaga la generación en el punto de acceso de health, porque un probe que genera espera en la cola bajo carga, hace timeout a los 20 segundos, y marca como unhealthy a un servidor ocupado. En un incidente cada probe fallido además dejó un request huérfano en el planificador, así que los probes agregaban carga a la carga que querían detectar.

### Detén el overshoot

Los pods nuevos tardan minutos en cargar. El autoscaler ve la señal aún alta y agrega más. Dale una ventana de estabilización al menos tan larga como el cold start, ponle un tope a las réplicas agregadas por paso, y acorta el cold start mismo: pesos en disco local, el compile cache en un volumen persistente, y un preload antes de que el servidor reciba tráfico. La lección de cold start agrega el warm pool para la ruta interactiva, para que la primera réplica nunca sea una fría.

### Escala hacia abajo sin perder trabajo

Quita el pod del load balancer, envía SIGTERM solo al proceso principal, y fija un período de gracia al menos tan largo como la solicitud más largo con el tope de salida. Un kill forzado, o una señal al grupo completo de procesos, tira todos los requests en ejecución.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué par de lecturas dice que el pool es el cuello de botella, y no el límite de lote? Esperado: requests en espera por encima de cero con uso de caché cerca de uno. Con el uso de caché bajo 0.9, el límite lo pone el tamaño de lote o el presupuesto de tokens.
- **Nivel 3:** ¿Por qué un health probe que genera daña bajo carga? Esperado: su request espera en la cola como cualquier otro, hace timeout, y marca como unhealthy a un servidor ocupado. En un incidente cada probe fallido además dejó un request huérfano detrás.
- **Nivel 4:** ¿Cómo evitas que el autoscaler se pase durante un cold start? Esperado: una ventana de estabilización al menos tan larga como el cold start medido, un tope de réplicas agregadas por paso, y un cold start más corto con pesos persistentes y compile caches.
- **Nivel 4:** ¿Qué necesita un scale-down para no perder ninguna solicitud? Esperado: quitar el pod del load balancer, enviar SIGTERM solo al proceso principal, y un período de gracia al menos tan largo como la solicitud más largo con el tope de salida.

## Respuestas equivocadas

- "Escala sobre la utilización de GPU en vez de CPU." La utilización puede leerse alta mientras los requests esperan y baja mientras el pool está lleno. La cola y el uso de caché son las señales que el motor expone para esto.
- "Haz el liveness probe más estricto para que los pods malos se reinicien más rápido." Bajo carga un probe estricto reinicia pods sanos y ocupados. La corrección es un probe barato y una ventana de arranque larga.
- "Agrega réplicas más rápido para ganarle al pico." Las réplicas que tardan minutos en cargar no agregan nada durante el pico y cuestan dinero después de él. Acorta el cold start y mantén un margen caliente.

## Enseñado en

La [sección de Kubernetes de vLLM 101](../../../manuals/vllm-101/sections/6-4-run-vllm-on-kubernetes.md) fija los probes y nombra la señal de escalado equivocada, la [sección de observación en producción](../../../manuals/vllm-101/sections/5-2-watch-vllm-in-production.md) lee las métricas en pares, la [sección de operación de SGLang 101](../../../manuals/sglang-101/sections/7-1-operating-sglang.md) explica el incidente del health probe y el drain, y la [lección de cold start](../../../phases/17-infrastructure-and-production/10-cold-start-mitigation/) dimensiona el warm pool.