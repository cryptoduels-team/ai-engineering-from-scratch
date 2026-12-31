---
id: keep-every-error-trace
title: Trace retention when traces cost more than the model
card: production-mlops
kind: design
level: 2
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [system-design, design-review]
tags: [tracing, sampling, retention, observability-cost]
minutes: 10
lessons: [phases/17-infrastructure-and-production/13-llm-observability, phases/19-capstone-projects/11-llm-observability-dashboard]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/renamed-token-attribute, production-mlops/drift-score-on-prompts]
updated: 2026-11-03
---

Tu servicio hace más de un millón de llamadas al modelo al día. Conservar cada trace ahora cuesta más que las llamadas al modelo mismas. Diseña una política de retención que conserve los traces que necesitarás durante un incidente y suelte el resto.

## Respuesta corta

Muestrea por regla, no por una tasa plana. Conserva cada trace con error y cada trace de alto costo, conserva una porción pequeña de los éxitos, y conserva los agregados siempre. Toma la decisión en el collector con un tail sampler después de que el trace completa, para que la regla pueda ver el status y el costo. El capstone conserva todos los traces con error y el 10 por ciento de los éxitos.

## Respuesta completa

### Por qué una tasa plana falla

Un 5 por ciento plano conserva también el 5 por ciento de los errores. El trace que necesitas en un incidente es el que descartaste, y el conteo agregado de errores solo te dice que existió.

### Las reglas

| Clase | Conservar |
|---|---|
| traces con error | todos |
| traces de alto costo, salidas largas o modelos costosos | todos |
| éxitos | 5 a 10 por ciento |
| agregados | siempre, de cada solicitud |

La lección de observabilidad enuncia la regla como 100 por ciento de errores, 100 por ciento de alto costo y 5 por ciento de éxitos. Los agregados no necesitan traces: los counters y histograms cuentan cada solicitud incluso cuando el trace se descarta.

### Decide en la cola

El head sampling decide cuando el trace empieza, antes de que nada sepa si fallará. El tail sampling en el collector decide después de que el trace completa, así que puede leer el status, el costo y la puntuación de eval. El precio es memoria de buffer en el collector, porque los traces enteros esperan hasta la decisión.

### Estratifica, y conoce el sesgo

El ejercicio del capstone conserva cada trace con una puntuación de toxicidad por encima de 0.5 más una muestra estratificada del 10 por ciento del resto, y te pide medir el sesgo que añade el muestreo. Cualquier análisis sobre traces muestreados sobrepesa las clases que conservaste completas. Pondera por el inverso de la tasa de muestreo, o corre los evals por trace solo sobre la porción estratificada.

### Nivelifica el storage

Los spans van a un store columnar para consultas, y los eventos crudos van a object storage para la cola larga. El archive es barato, y el análisis a largo plazo corre allí.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el head sampling pierde los errores? Esperado: decide antes de que el span termine, así que no puede ver el status.
- **Nivel 2:** ¿Qué sobrevive de un trace descartado? Esperado: las métricas. Los counters y histograms cuentan cada solicitud, sea cual sea el destino de su trace.
- **Nivel 3:** Tus jobs de eval corren sobre los traces muestreados. ¿Qué sesgo heredan? Esperado: una muestra que conserva todos los errores sobrepesa los fallos, así que pondera por la tasa de muestreo inversa o evalúa solo la porción estratificada.
- **Nivel 3:** El collector se queda sin memoria durante una ráfaga. ¿Por qué, y qué cambias? Esperado: el tail sampling bufferiza traces enteros hasta que completan. Fija un tope al buffer, acorta la espera de decisión, y descarga con una regla de head bajo presión.

## Respuestas incorrectas

- "Samplea el 5 por ciento de todo." La mayoría de los errores que necesitas en un incidente se fueron, y el agregado solo te dice que ocurrieron.
- "Conserva todo por una semana, luego bórralo." Una semana de traces completos a este volumen es el costo que estás tratando de remover.
- "Los traces bastan, suelta las métricas." Un percentil sobre una hora necesita cada solicitud, que solo da un histograma.

## Enseñado en

La [lección del stack de observabilidad](../../../phases/17-infrastructure-and-production/13-llm-observability/) da las reglas de muestreo, y el [capstone del dashboard](../../../phases/19-capstone-projects/11-llm-observability-dashboard/) configura el tail sampler y mide su sesgo.