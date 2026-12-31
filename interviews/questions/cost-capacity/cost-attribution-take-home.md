---
id: cost-attribution-take-home
title: Build a cost attribution and enforcement simulator
card: cost-capacity
kind: take-home
level: 4
roles: [applied-ai-engineer, ai-data-engineer, forward-deployed-ai-engineer]
rounds: [take-home, system-design]
tags: [finops, attribution, kill-switch, multi-tenant]
minutes: 60
lessons: [phases/17-infrastructure-and-production/27-finops-llms, phases/11-llm-engineering/11-caching-cost]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/cost-per-outcome, cost-capacity/budget-circuit-breaker]
updated: 2026-11-03
---

Take-home. Recibes un día de registros de solicitudes de un asistente multi-tenant. Cada registro sigue el trace de atribución de la lección: un trace id, un timestamp, el tenant, el usuario, el task id y su ruta, el modelo, los conteos de tokens de cada una de las cuatro capas del trace de la lección, si la entrada estuvo almacenada en caché, y si la tarea se resolvió. También recibes el gasto diario de cada tenant de las semanas anteriores, como línea base del kill switch. Construye un simulador que atribuya gasto por tenant, tarea y usuario, separe los tokens en capas, calcule un costo por tarea resuelta por tenant, y aplique un rate limit, un tope de gasto diario y un kill switch. Inyecta un tenant abusivo y muestra cuándo se dispara cada control.

## Respuesta corta

Precio cada llamada desde una tabla de precios, acumula el costo por tenant, por tarea con su ruta y por usuario, y separa los tokens en prompt, tool, memory y response para que el reporte nombre la capa que maneja el gasto de cada tenant. Calcula el costo por tarea resuelta desde el campo de outcome, no desde los totales de tokens. Implementa la escalera de la lección: un rate limit de 2 a 3 veces el pico esperado, un tope diario de 1.5 a 3 veces el techo contratado, y un kill switch sobre un z-score de gasto mayor a 4 contra la línea base del propio tenant. Muestra al tenant abusivo golpeando primero el rate limit, luego el tope, luego el kill switch cuando su gasto salte mucho por encima de su historial.

## Respuesta completa

### Qué contiene una entrega completa

1. **Un costo en cada llamada.** Una tabla de precios con el precio de la entrada almacenada en caché, como la construye la lección de caching anterior, y una función que convierte tokens en dólares por llamada.
2. **Atribución en tres dimensiones.** Gasto por tenant, por tarea y ruta, y por usuario, unidos por el trace id como hace el patrón de telemetría. Nada se infiere a posteriori.
3. **Cuatro capas de tokens.** Prompt, tool, memory y response por tarea, como porciones. Las bandas típicas de la lección son la comprobación de cordura: prompt 40 a 60 por ciento, tool 20 a 40 por ciento en trabajo de agent, memory y response 10 a 30 por ciento cada una.
4. **La métrica unitaria.** Para cada tenant y cada característica, el gasto dividido entre las tareas resueltas, desde el campo de resolución. Una tarea que no se resolvió igual costó dinero, y ahí está el punto de la métrica.
5. **La escalera de aplicación.** El rate limit responde con un 429 y una cabecera de reintento. El tope aprieta el rate limit y levanta una alerta. El kill switch pausa el tenant y busca al on-call.
6. **El tenant inyectado.** Una línea de tiempo de su gasto y del control que se disparó en cada punto, con el z-score graficado contra el umbral.
7. **Las primeras cinco vistas del dashboard.** El ejercicio de la lección las pide. Una respuesta fuerte: gasto por tenant en el tiempo, el gasto por tenant dividido entre tareas resueltas, la separación por capas por tarea, los top usuarios por gasto, y los eventos de aplicación.

### Qué busca el revisor

- La atribución se estampa en la creación de la solicitud y se une por trace id, nunca se adivina desde la factura.
- Las capas están separadas, y el reporte dice cuál arreglar para cada tenant pesado.
- La métrica unitaria está ligada a un outcome.
- El kill switch es relativo a la línea base del propio tenant, y el umbral está justificado, que es el primer ejercicio de la lección.
- El orden de los controles está explicado: fricción primero, pausa al final.

### Qué argumentar en el write-up

El tercer ejercicio de la lección: el tenant más grande tiene margen negativo. Propón tres intervenciones ordenadas por impacto en el cliente, como caching y routing sobre su tarea más pesada primero, un cambio de quota segundo, y un cambio de precio en la renovación al final. Luego argumenta si el tagging retroactivo puede funcionar alguna vez, que la lección pregunta en su último ejercicio. La respuesta honesta es que llena un hueco para datos legacy y siempre se pierde casos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el kill switch es relativo al historial de cada tenant en vez de un monto fijo? Esperado: los tenants difieren por órdenes de magnitud. Un monto fijo pausa a un tenant grande en un día normal y nunca se dispara para uno pequeño.
- **Nivel 4:** Tu tenant más grande es no rentable en el reporte. ¿Qué propones? Esperado: tres intervenciones ordenadas por impacto en el cliente, como caching y routing sobre su tarea más pesada, luego un cambio de quota, luego un cambio de precio en la renovación.
- **Nivel 4:** ¿Cuáles cinco vistas pondrías primero en el dashboard? Esperado: gasto por tenant en el tiempo, el gasto por tenant dividido entre tareas resueltas, la separación por capas por tarea, los top usuarios por gasto, y la línea de tiempo de eventos de aplicación.

## Respuestas equivocadas

- "Atribuye la factura dividiéndola entre asientos." Eso esconde a los tenants pesados y a las características pesadas, que es para lo que sirve el ejercicio.
- "Un solo token bucket para todo." Un bucket único no puede decir qué capa o tenant arreglar, y no puede llevar un tope por tenant.
- "Dispara el kill switch a un monto fijo en dólares." Los tenants difieren por órdenes de magnitud. Un monto fijo está mal para todos menos para uno de ellos.

## Enseñado en

La [lección de FinOps para LLMs](../../../phases/17-infrastructure-and-production/27-finops-llms/) define las dimensiones de atribución, las capas de tokens y la escalera de aplicación, y la [lección de caching y costo](../../../phases/11-llm-engineering/11-caching-cost/) aporta la tabla de precios y el rastreador de costo.