# Tráfico en sombra, despliegue canary y despliegue progresivo para LLMs

> Los despliegues de LLMs combinan las partes más duras del despliegue de software: sin pruebas unitarias, modos de fallo difusos, señales retrasadas. La secuencia es (1) modo sombra — duplicar las peticiones de producción al modelo candidato, registrarlas y compararlas con impacto nulo en el usuario; detecta problemas de distribución obvios pero no es una garantía de calidad; (2) despliegue canary — cambio progresivo del tráfico 10% → 25% → 50% → 75% → 100% con puertas en cada paso; seguir percentiles de latencia, coste por petición, tasa de error/rechazo, distribución de longitud de salida, tasa de feedback de usuarios; (3) pruebas A/B para alternativas distintas una vez confirmada la estabilidad. El no determinismo es irreductible — hasta 15% de variación de precisión entre ejecuciones con entradas idénticas debido a la no asociatividad FP de la GPU más la varianza del tamaño de lote. El coste es una variable, no una constante — un modelo 20% mejor puede ser 3x más caro por llamada. La velocidad del rollback es decisiva: si el rollback requiere redisplegar, eres demasiado lento. La política vive en config/flags; el modelo vive en el registro con digests fijados; rollback = cambiar la política + revertir el umbral + fijar el modelo antiguo en segundos.

**Tipo:** Aprendizaje
**Lenguajes:** Python (biblioteca estándar, simulador didáctico de progresión canary)
**Prerrequisitos:** Fase 17 · 13 (Observabilidad), Fase 17 · 21 (Pruebas A/B)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Distinguir modo sombra (comparación de impacto nulo), canary (tráfico en vivo y progresivo) y A/B (comparación con estabilidad confirmada).
- Enumerar cinco métricas canary específicas de LLMs (latencia, coste por petición, errores/rechazos, distribución de longitud de salida, feedback de usuarios).
- Explicar por qué el no determinismo de los LLMs (hasta 15%) cambia lo que significa «estable» en un despliegue.
- Diseñar una ruta de rollback que tome segundos (cambio de flag de política) y no horas (redispliegue).

## El problema

Despliegas un modelo nuevo. Las evaluaciones offline muestran una ganancia de precisión del 3%. Lo activas en producción. En 24 horas, el coste sube un 40%, el pulgar hacia abajo de los usuarios sube un 8% y tres tickets de clientes reportan «respuestas raras». Haces rollback. El redispliegue tarda 3 horas. Tu fin de semana queda arruinado.

Cada parte de eso era evitable. El modo sombra habría detectado la subida de coste del 40% antes de que ningún usuario la viera. El canary se habría detenido en el 10% cuando se movió el pulgar hacia abajo. El rollback por flag de política habría tardado 30 segundos. La disciplina es lo que llena el hueco entre «las evaluaciones offline se ven bien» y «los usuarios reales están contentos».

## El concepto

### Modo sombra

El candidato recibe las mismas peticiones que producción; las salidas se registran, no se devuelven a los usuarios. Impacto nulo en el usuario. Registra:

- Contenido de la salida (diff contra producción).
- Recuentos de tokens (delta de coste).
- Latencia.
- Rechazos y errores.

Detecta: disparadas de coste, regresiones de longitud, cambios de rechazo obvios, errores graves. NO detecta: la diferencia de calidad que percibirían los usuarios. El modo sombra es una prueba de humo, no una prueba de calidad.

### Despliegue canary

Cambio progresivo del tráfico con puertas. Progresión típica: 1% → 10% → 25% → 50% → 75% → 100%. Puertas sobre 5 métricas en cada paso:

1. **Percentiles de latencia** — P50, P95, P99. Incumplimiento: el canary tiene P99 > 1.5x la línea base.
2. **Coste por petición** — coste combinado en $. Incumplimiento: >20% por encima de la línea base.
3. **Tasa de error / rechazo** — 5xx más rechazos explícitos. Incumplimiento: 2x la línea base.
4. **Distribución de longitud de salida** — media + P99. Incumplimiento: desplazamiento en la distribución.
5. **Tasa de feedback de usuarios** — pulgares hacia abajo / tickets presentados. Incumplimiento: 1.5x la línea base.

### El no determinismo es la nueva varianza

Entradas idénticas producen salidas no idénticas. Razones:

- No asociatividad FP de GPU (el orden de reducción en coma flotante varía según el lote).
- Varianza del tamaño de lote (el mismo prompt en un lote de 128 frente a un lote de 16).
- Muestreo (temperature > 0).

Medido: hasta un 15% de variación de precisión entre ejecuciones en conjuntos de evaluación idénticos. «Estable» en un despliegue significa que las métricas están dentro de la varianza esperada, no que sean idénticas a la línea base. Fija las puertas por encima del suelo de ruido.

### El coste es una variable

Un modelo 20% mejor puede ser 3x más caro por llamada. El coste por petición es una de las cinco puertas. Desplegar un modelo «mejor» que rompe la economía unitaria es un caso de rollback.

### El rollback es el arma

- Flag de política (sistema de feature flags): cambiar el porcentaje en la configuración; toma segundos.
- Fijación de modelos (digest del registro): un modelo fijado no se actualiza automáticamente.
- Rollback = revertir el flag + poner el digest fijado al anterior. Segundos, no horas.

Si tu stack requiere redisplegar para hacer rollback, arréglalo antes de desplegar.

### Herramientas

**Argo Rollouts** / **Flagger** — controladores de entrega progresiva para Kubernetes. Se integran con el enrutamiento ponderado de Istio/Linkerd.

**Enrutamiento ponderado de Istio** — división de tráfico a nivel de service mesh.

**KServe / Seldon Core** — serving de modelos con canary incorporado.

**Feature flags** — LaunchDarkly, Flagsmith, Unleash. Cambio a nivel de política, sin redispliegue.

### Cadencia de métricas

Las puertas canary se comprueban cada 5-15 minutos según el volumen de tráfico. El 1% de 1000 peticiones/min (10 peticiones/min al canary) da 50-150 puntos de datos por ventana de 5-15 minutos — suficiente para latencia, pero ruidoso para el feedback de usuarios. El 10% da ~10x más. Las progresiones deben pausar el tiempo suficiente para acumular suficientes muestras en cada paso.

### El paso A/B es opcional

Si el modelo nuevo es claramente distinto (comportamiento diferente, curva de coste diferente, tono diferente), pruébalo con A/B al 50% después de que el canary pase. Si es solo una versión mejorada del mismo comportamiento, salta al 100% cuando pasen las puertas canary. Mejorado significa que la evaluación offline mostró la ganancia. Las puertas canary no miden la finalización de la tarea, así que el salto confía en la evaluación para eso.

### Números que deberías recordar

- Progresión canary: 1% → 10% → 25% → 50% → 75% → 100%.
- Techo del no determinismo: hasta 15% de varianza entre ejecuciones con entradas idénticas.
- Cinco métricas canary: latencia, coste, error/rechazo, longitud de salida, feedback de usuarios.
- Puerta de coste: >20% por encima de la línea base es un incumplimiento.
- Rollback: segundos, no horas.

```figure
i4-canary-ramp
```

## Úsalo

`code/main.py` simula un despliegue canary con regresiones inyectadas. Informa de la etapa en la que se detiene el despliegue y de la puerta que se disparó.

## Llévalo a producción

Esta lección produce `outputs/skill-rollout-runbook.md`. Dado un modelo candidato, una línea base y una tolerancia al riesgo, diseña un plan sombra → canary → 100%.

## Ejercicios

1. Ejecuta `code/main.py`. Inyecta una regresión de coste del 25%. ¿En qué etapa se detiene el canary?
2. Tu modelo nuevo tiene una ganancia de precisión del 3% offline, pero el coste por petición es +18%. ¿Se despliega? Depende de la política — escribe ambas rutas.
3. Diseña un rollback que tome menos de 60 segundos de extremo a extremo. Enumera la infraestructura requerida.
4. El no determinismo muestra ±7% en tu evaluación. Configura las puertas canary para no dar falsas alarmas. ¿Qué multiplicadores usas?
5. El modo sombra detecta un pico de coste del 40% antes del canary. Escribe la regla de alerta que se dispara en modo sombra.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Modo sombra | «duplicar al nuevo» | Envío al candidato con impacto nulo, solo para registro |
| Canary | «tráfico progresivo» | Despliegue gradual expuesto al usuario con puertas |
| Puertas | «comprobaciones del despliegue» | Umbrales de métricas que bloquean la progresión |
| No determinismo | «varianza de LLM» | Diferencias irreductibles entre ejecuciones |
| Flag de política | «rollback por cambio de flag» | Rollback a nivel de configuración, segundos y no horas |
| Fijación de modelo | «digest del registro» | Referencia inmutable a una versión de un modelo |
| Argo Rollouts | «progresivo con K8s» | Controlador canary/rollback nativo de Kubernetes |
| KServe | «inferencia en K8s» | Serving de modelos con primitivas canary |
| Istio ponderado | «split de la mesh» | Divisor de tráfico de la service mesh |

## Lecturas adicionales

- [TianPan — Lanzar funcionalidades de IA sin romper producción](https://tianpan.co/blog/2026-04-09-llm-gradual-rollout-shadow-canary-ab-testing)
- [MarkTechPost — Despliegue seguro de modelos de ML](https://www.marktechpost.com/2026/03/21/safely-deploying-ml-models-to-production-four-controlled-strategies-a-b-canary-interleaved-shadow-testing/)
- [APXML — Patrones avanzados de despliegue de LLMs](https://apxml.com/courses/mlops-for-large-models-llmops/chapter-4-llm-deployment-serving-optimization/advanced-llm-deployment-patterns)
- [Documentación de Argo Rollouts](https://argo-rollouts.readthedocs.io/)
- [Documentación de Flagger](https://docs.flagger.app/)