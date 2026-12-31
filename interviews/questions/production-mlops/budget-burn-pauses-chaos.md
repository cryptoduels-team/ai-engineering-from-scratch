---
id: budget-burn-pauses-chaos
title: Keep a production chaos experiment from becoming an incident
card: production-mlops
kind: design
level: 4
roles: [ai-evaluation-reliability-engineer, inference-engineer]
rounds: [system-design, design-review]
tags: [chaos-engineering, error-budget, blast-radius, alerting]
minutes: 18
lessons: [phases/17-infrastructure-and-production/24-chaos-engineering-llm]
manuals: []
practice: []
cheatsheet: [sre-for-ai]
related: [production-mlops/chaos-before-you-start, production-mlops/retries-that-amplify]
updated: 2026-11-03
---

Corres un experimento de chaos en producción. Un proveedor de modelos devuelve errores de rate-limit para parte de la flota, para que puedas vigilar el mecanismo alternativo. Las alertas empiezan a dispararse mientras corre. Diseña el plano de seguridad que evita que esto se convierta en un incidente, y explica cómo on-call distingue una falla del experimento de una natural.

## Respuesta corta

Tres guardas están en el plano de seguridad: una alerta de burn-rate que pausa el experimento cuando el burn diario del presupuesto de errores pasa el doble de la tasa esperada, ventanas de supresión que silencian las alertas no del experimento dentro del blast radius, y una etiqueta en el trace id de cada error que el experimento causa. On-call lee la etiqueta. Un error sin etiqueta dentro de la ventana es natural y recibe la respuesta normal.

## Respuesta completa

### Los planos

La lección parte el sistema en un control plane que agenda el experimento, un target plane de servicios, pods y stores de datos, un safety plane con el kill switch, ventanas de supresión, límites de blast radius y puertas del presupuesto de errores, y un observability plane que correlaciona cada error con un trace id. Los hallazgos retroalimentan el SLO, los runbooks y el código.

### Las tres guardas

1. **Pausa por burn-rate.** Se permite al experimento gastar presupuesto de errores, porque eso es lo que hace una falla controlada. La puerta dispara cuando el burn diario excede 2x la tasa esperada, y pausa el experimento por sí sola.
2. **Ventanas de supresión.** Las alertas que el experimento está diseñado para disparar se silencian durante el blast radius y la duración. Nada fuera del radio se silencia.
3. **Correlación por trace-id.** Cada error inducido por el experimento lleva una etiqueta, para que on-call pueda separarlo de las fallas naturales sin una conversación.

El kill switch es un cuarto control, manual. Detiene el experimento de inmediato y pertenece a on-call, no al planificador.

### Cómo lee on-call una alerta durante la ventana

- Un error etiquetado dentro del blast radius es el experimento funcionando. Se registra, no se pagea.
- Un error sin etiqueta dentro de la ventana es natural. Toma la respuesta normal.
- Un error fuera del blast radius es natural, porque el experimento no lo tocó.
- Si el burn continúa después de la pausa, la causa es natural, o el experimento rompió algo que no se recupera solo. Corre la respuesta al incidente y haz rollback del último cambio.

### Lo que este experimento debería enseñar

La lección señala que la mayoría de los equipos descubre que su fallback nunca fue totalmente probado. Registra el tiempo desde el primer error de rate-limit hasta el primer fallback exitoso, y compáralo con el SLA. Registra si los reintentos del gateway amplificaron la carga antes de que el mecanismo alternativo se activara.

### Dimensiona el blast radius

Elige una porción de la flota lo bastante pequeña para que la capacidad de fallback en los otros proveedores la cubra, y escribe esa porción en la definición del experimento. Una porción mayor prueba más y arriesga una caída real cuando el mecanismo alternativo es más lento de lo que creías.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué la puerta está en el doble del burn esperado y no en cualquier burn? Esperado: un experimento está destinado a gastar algo de presupuesto. La puerta atrapa el caso en que gasta mucho más de lo planeado.
- **Nivel 4:** El burn sigue subiendo después de la pausa. ¿Qué te dice eso? Esperado: la causa es natural, o el experimento rompió algo que no se recupera por sí solo. Corre la respuesta al incidente y haz rollback del último cambio.
- **Nivel 4:** ¿Cómo eliges el blast radius para un experimento de caída de proveedor? Esperado: una porción lo bastante pequeña para que la capacidad de fallback la cubra, escrita en la definición del experimento y revisada con on-call.

## Respuestas incorrectas

- "Silencia todas las alertas durante el experimento." Un incidente natural en la misma ventana pasa desapercibido. Silencia solo el blast radius, y mantén los errores etiquetados visibles.
- "Corre en staging, para que no se necesite plano de seguridad." Staging no puede mostrar el mecanismo alternativo bajo tráfico real. El plano de seguridad es lo que hace aceptable producción.
- "La alerta de burn-rate es el kill switch." La alerta pausa el experimento. El kill switch lo detiene de inmediato, y debería ser un control manual separado.

## Enseñado en

La [lección de chaos engineering](../../../phases/17-infrastructure-and-production/24-chaos-engineering-llm/) define los cuatro planos, la pausa por burn-rate, las ventanas de supresión y la correlación por trace-id.