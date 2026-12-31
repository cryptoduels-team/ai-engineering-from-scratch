---
id: hit-rate-gauge-lies
title: Two cache hit rates from one scrape
card: cost-capacity
kind: debug
level: 2
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [debugging, ml-breadth]
tags: [metrics, prefix-cache, prometheus, gauges]
minutes: 8
lessons: [phases/17-infrastructure-and-production/14-prompt-semantic-caching]
manuals: [sglang-101#s-the-metrics-endpoint]
practice: []
cheatsheet: [sglang-serving, llm-cost-caching]
related: [cost-capacity/two-cache-layers, inference-serving/prefix-cache-order]
updated: 2026-11-03
---

Un panel de dashboard muestra la tasa de hits del prefix cache de un servidor self-hosted en 94 por ciento. Sobre la misma corrida, los contadores del servidor dicen que computó 104,057 tokens de prompt y tomó 182,079 de la caché. Ambas lecturas vienen de un solo scrape del mismo endpoint. ¿En cuál confías para una decisión de costo, y por qué difieren?

## Respuesta corta

Confía en los contadores. El gauge sostiene la tasa de hits del último intervalo de prefill que registró el planificador, y en idle mantiene el valor del último lote, que fue un benchmark de prefijo compartido. Los contadores acumulan cada token de prefill desde que el servidor arrancó, y su razón sobre toda la ejecución es 0.636, no 0.942. Para una decisión de costo, calcula la tasa desde los contadores sobre una ventana de tiempo.

## Respuesta completa

### Tres tipos de serie

Un gauge es un valor que el planificador sobrescribe en cada intervalo de registro. Un scrape ve solo el último valor. Un counter es un total que solo crece, y se lee como una tasa sobre una ventana. Un histograma es un conjunto de contadores, uno por bucket, y de él se leen percentiles sobre una ventana.

### Las dos tasas de hits

El gauge divide los tokens de hit de un intervalo de registro entre los tokens de hit más los tokens computados de ese intervalo. Cuando nada corre, mantiene su último valor. Los contadores llevan las mismas dos cantidades desde el arranque, separadas por modo: input para tokens computados, y device, host y storage hits para tokens almacenados en caché. Sobre toda la ejecución, 182,079 tokens almacenados en caché contra 286,136 tokens de prefill en total dan 0.636. El gauge en 0.942 describe el benchmark de prefijo compartido que corrió al final. Los dos son correctos, y responden preguntas distintas.

### La tasa con ventana

El texto HELP del counter da la fórmula, y en PromQL se lee:

```promql
sum(rate(sglang:prefill_effective_tokens_total{mode=~".*_hit"}[5m]))
  / sum(rate(sglang:prefill_effective_tokens_total[5m]))
```

Una advertencia del código: los modos de hit suman conteos de hits crudos, así que después de una retracción los mismos tokens pueden contarse dos veces. El modo input excluye el re-conteo. La ejecución del manual no tuvo retracciones, así que sus números son exactos.

### Por qué esto es una pregunta de costo

Una tasa de hits decide si reestructuras prompts, agregas un router consciente de la caché o compras memoria. Un gauge del último benchmark dice que los prompts están bien. Los contadores dicen que más de un tercio de los tokens de prompt de la ejecución fueron computados. La lección de economía del caching dice lo mismo para las caches del proveedor: mide tu propia tasa de hits desde los campos de uso de cada respuesta, y no tomes como tuya una cifra publicada.

### Sobre qué alertar

Alerta sobre contadores e histogramas en una ventana. Alerta sobre un gauge solo cuando la condición dure varios minutos, como solicitudes en cola por encima de cero o uso de tokens cerca de uno. Lee el texto HELP y el código antes de construir un panel sobre una métrica. El manual encontró un gauge de utilización que se queda en cero en la versión que fijó.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué responde un gauge, y qué responde un counter? Esperado: un gauge responde qué pasó en el último intervalo. Un counter responde cuánto pasó desde el inicio, y una tasa sobre una ventana lo convierte en tendencia.
- **Nivel 3:** ¿Por qué la tasa basada en counter puede sobreestimar los hits después de retracciones? Esperado: los modos de hit suman conteos crudos, así que una solicitud retractada que corre de nuevo cuenta sus tokens almacenados en caché dos veces, mientras que el modo input excluye el re-conteo.
- **Nivel 3:** ¿Qué gauges pueden buscarte, y bajo qué regla? Esperado: requests en cola por encima de cero y uso de tokens cerca de uno, solo cuando la condición se sostenga varios minutos, nunca por un solo scrape.
- **Nivel 4:** Un panel de este servidor muestra utilización en cero durante una caída. ¿Por qué? Esperado: ese gauge se queda en cero en la versión fijada por una regresión conocida, así que el panel muestra una flota ociosa. Lee el texto HELP y el código antes de construir sobre una métrica.

## Respuestas equivocadas

- "El gauge es el valor más nuevo, así que es el más preciso." Es una instantánea de un intervalo, y mantiene su último valor en idle.
- "Promedia los dos números." Responden preguntas distintas, y los contadores ya contienen toda la ejecución.
- "La tasa real es más baja, así que apaga la cache." Una tasa de 0.636 significa que un tercio de los tokens de prompt fueron computados. La corrección es el layout de los prompts o el routing, no la caché.

## Enseñado en

La [sección del endpoint de métricas de SGLang 101](../../../manuals/sglang-101/sections/5-2-the-metrics-endpoint.md) mide las dos tasas de hits en un servidor, y la [lección de economía del caching](../../../phases/17-infrastructure-and-production/14-prompt-semantic-caching/) te dice calcular la tasa desde tus propios campos de uso.