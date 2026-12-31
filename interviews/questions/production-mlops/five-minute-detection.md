---
id: five-minute-detection
title: Catch a leaking prompt within five minutes
card: production-mlops
kind: design
level: 3
roles: [ai-evaluation-reliability-engineer, ai-data-engineer, inference-engineer]
rounds: [system-design, design-review]
tags: [observability, evals, alerting, pii, mttd]
minutes: 15
lessons: [phases/19-capstone-projects/11-llm-observability-dashboard, phases/11-llm-engineering/13-production-app]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/drift-score-on-prompts, production-mlops/keep-every-error-trace, production-mlops/dev-platform-or-telemetry-tool]
updated: 2026-11-03
---

Se lanza una regresión. Uno de tus prompts empieza a filtrar identificadores de cliente falsos en cerca de una respuesta de cada cien. Diseña el pipeline de observabilidad para que una alerta llegue a una persona dentro de los cinco minutos de la primera respuesta mala, y di qué aporta cada etapa a ese reloj.

## Respuesta corta

Instrumenta cada llamada al modelo con spans de convención GenAI y envíalos por OTLP a un collector. Corre una verificación de patrón barata sobre cada salida en el collector, corre un juez sobre los traces muestreados en un schedule corto, escribe las puntuaciones de vuelta como eval spans, exporta los agregados como métricas, y alerta cuando la puntuación de fuga cruza un umbral. Los cinco minutos son la suma del intervalo de scrape, la ventana de lote del juez y el ruteo de la alerta, así que cada etapa tiene que ser corta, y el sampler debe mantener suficiente tráfico para ver un evento de una en cien. El objetivo de cinco minutos cubre solo las fugas que el patrón marca o el sampler conserva.

## Respuesta completa

### Las etapas y su porción del reloj

| Etapa | Qué añade | Tiempo que cuesta |
|---|---|---|
| instrumentación y export OTLP | el span con la salida | segundos |
| collector con tail sampling | la decisión de conservar el trace | segundos, más la espera del buffer |
| verificación de patrón sobre la salida | una marca instantánea para shapes de identificador | ninguna que cuente |
| juez sobre traces muestreados | una puntuación para fugas que el patrón pierde | la ventana de batch |
| eval spans y export de métricas | el agregado que lee la alerta | el intervalo de scrape |
| regla de alerta y ruteo | el page | el intervalo de evaluación más el ruteo |

El job de eval del capstone lee los últimos quince minutos de traces muestreados. Para un objetivo de cinco minutos, el juez tiene que correr cada minuto sobre los traces más nuevos, o la ventana de batch sola se come el presupuesto.

### Haz visible el evento raro

Con una fuga de cada cien, un sampler que conserva una décima parte de los éxitos ve una fuga en mil respuestas. A alto volumen eso está bien, y a bajo volumen es ciego. Corre una verificación de patrón para shapes de identificador sobre cada salida en el collector, como hace el capstone de la aplicación de producción en su guardrail de salida, y conserva cada trace que la verificación marque. El juez entonces puntúa las fugas parafraseadas solo sobre la porción sampleada. Una fuga parafraseada en un trace no muestreado no recibe score y no dispara alerta.

### La cadena de alertas

Las puntuaciones de eval aterrizan como eval spans ligados al trace padre. Un exporter de métricas los agrega, una regla de alerta dispara cuando la puntuación de fuga en una ventana cruza el umbral, y el alert manager dirige los warnings a chat y las brechas críticas al pager.

### Prueba que funcione

La sonda de regresión del capstone inyecta un bug que filtra identificadores falsos en uno por ciento de las respuestas y mide el tiempo desde el despliegue hasta la alerta. La detección es la parte de la recuperación que posee el dashboard. El arreglo es el rollback, y eso pertenece al path de release.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué etapa suele dominar los cinco minutos? Esperado: la ventana de lote del juez. Un job que corre cada quince minutos no puede cumplir un objetivo de cinco minutos.
- **Nivel 3:** El sampler suelta nueve de cada diez éxitos. ¿Qué pasa con la detección cuando la tasa de fuga es de uno por ciento? Esperado: ve una fuga en mil respuestas, así que a bajo tráfico la detección toma más tiempo. Conserva cada trace que una verificación de patrón barata marque.
- **Nivel 4:** ¿Cómo pruebas que el pipeline cumple el objetivo? Esperado: inyecta la regresión a propósito, como hace el capstone, y mide el tiempo desde el despliegue hasta la alerta.

## Respuestas incorrectas

- "Corre el juez sobre cada trace." A volumen eso cuesta más que las llamadas al modelo. Muestrea, y filtra primero con una verificación barata.
- "Un reporte de eval diario basta." Un día de identificadores filtrados es el incidente. El objetivo son minutos.
- "La verificación de patrón atrapa todo." Los patrones pierden paráfrasis. El juez atrapa lo que el patrón pierde, y el patrón mantiene el juez asequible.

## Enseñado en

El [capstone del dashboard de observabilidad](../../../phases/19-capstone-projects/11-llm-observability-dashboard/) construye la cadena de ingest, eval y alerta y mide el tiempo de detección con una regresión inyectada, y la [lección de la app de producción](../../../phases/11-llm-engineering/13-production-app/) da el guardrail de salida basado en patrones.