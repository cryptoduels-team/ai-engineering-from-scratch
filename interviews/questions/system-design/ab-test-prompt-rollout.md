---
id: ab-test-prompt-rollout
title: Roll out a new prompt without betting the product on it
card: system-design
kind: design
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [system-design]
tags: [ab-testing, shadow-mode, canary, prompt-versioning]
minutes: 12
lessons: [phases/11-llm-engineering/13-production-app, phases/02-ml-fundamentals/19-ml-system-design]
manuals: []
practice: []
cheatsheet: [progressive-delivery, production-llm-app]
related: [system-design/streaming-and-fallback, system-design/design-doc-blocking-review]
updated: 2026-11-03
---

Una nueva versión de un prompt de chat se ve mejor en un notebook. Diseña cómo llega a los usuarios: las etapas, cómo se asignan los usuarios, qué mides en cada etapa, y cuándo hace rollback automático.

## Respuesta corta

Corre en shadow primero, sobre todo el tráfico, registrando sus respuestas sin mostrarlas, y compara las métricas de calidad con el prompt actual. Luego dirige una pequeña parte de usuarios hacia él, 10% en la lección, y amplía en pasos a 25%, 50% y 100% mientras las métricas se sostengan. Asigna por un hash determinista del id de usuario para que cada usuario vea una sola versión, y haz rollback automático cuando la tasa de error de la nueva versión alcance el doble de la antigua sobre una ventana de solicitudes.

## Respuesta completa

### Modo shadow

El prompt nuevo corre en el 100% del tráfico pero solo se conservan sus registros. Nadie ve su salida. Esto da una comparación completa de latencia, costo por solicitud, tasa de bloqueo de guardrails y puntajes de calidad contra la versión actual, y los usuarios nunca ven una respuesta shadow. Las llamadas shadow pueden compartir la cuota del proveedor con las llamadas live, así dales una cuota o key separada; si no, un límite de cuota puede ralentizar o fallar solicitudes live. Es la misma primera etapa que la lección de diseño ML llama shadow deployment para un modelo.

### Rollout por porcentaje

Dirige 10% del tráfico a la nueva versión. Si la calidad se sostiene, súbelo a 25%, luego 50%, luego 100%. Si la calidad cae, cambia de vuelta al instante. Ambas versiones quedan desplegadas y el cambio es configuración, así que un rollback toma minutos, que es la regla de la lección para toda etapa.

### Asignación determinista

Calcula el hash del id de usuario combinado con el nombre del experimento y tómalo módulo 100. Los buckets por debajo de la parte de tráfico reciben la variante, el resto recibe el control. Un usuario entonces ve la misma versión entre solicitudes dentro de un experimento, y la asignación puede recomputarse después desde el log. La asignación aleatoria por solicitud mezcla versiones dentro de una conversación y hace ruidosa la comparación.

### Qué medir

Por versión de prompt: percentiles de latencia, calificaciones de usuarios donde existan, tasa de error, tasa de bloqueo de guardrails y costo por solicitud. El eval logger registra el nombre y versión de la plantilla con cada solicitud, así que las métricas se separan por versión sin plomería extra.

### Reversión automática

El ejercicio de la lección fija la regla: cuando una nueva versión muestra 2x la tasa de error de la versión anterior sobre 100 solicitudes, revierte automáticamente. La ventana importa; un puñado de solicitudes es ruido, y esperar miles deja que un prompt malo corra demasiado tiempo.

### Una nota sobre la métrica de negocio

Shadow y canary protegen al usuario. Si el prompt nuevo mejora el resultado que importa, como la finalización de la tarea, necesita un split aleatorizado con suficiente tráfico y tiempo, que es la etapa A/B de la lección de diseño ML.

## Seguimientos

- **Nivel 2:** ¿Por qué calcular el hash del id de usuario en vez de elegir al azar por solicitud? Esperado: un usuario recibe entonces una versión consistente a través de una sesión y la asignación es reproducible desde el log.
- **Nivel 2:** ¿Qué no te dice el modo shadow? Esperado: cómo reaccionan los usuarios a las respuestas nuevas; solo compara salidas registradas y métricas de sistema.
- **Nivel 3:** El prompt nuevo cuesta más por solicitud pero puntúa más alto. ¿Quién decide? Esperado: una barandilla sobre el costo por solicitud decide si puede lanzarse en absoluto; la ganancia de calidad contra el costo es luego una decisión de producto con ambos números sobre la mesa.
- **Nivel 3:** ¿Cómo evitas que el control y la variante compartan una entrada de caché? Esperado: incluye la versión del prompt en la caché key, si no un hit devuelve la respuesta de la otra versión y la comparación queda corrupta.

## Respuestas equivocadas

- "Lánzalo a todos y mira el dashboard." Una regresión golpea entonces a cada usuario antes de que el dashboard se mueva.
- "Asigna por solicitud al azar para una estadística más limpia." Los usuarios ven ambas versiones en una conversación y las métricas registradas las mezclan.
- "El modo shadow basta; sáltate el canary." El modo shadow nunca muestra la salida a un usuario, así que no puede medir la reacción del usuario.

## Enseñado en

La [lección de aplicación LLM en producción](../../../phases/11-llm-engineering/13-production-app/) describe el modo shadow, el rollout por porcentaje y la asignación hasheada para prompts, y la [lección de diseño de sistemas ML](../../../phases/02-ml-fundamentals/19-ml-system-design/) da las mismas tres etapas con la regla de rollback para modelos.