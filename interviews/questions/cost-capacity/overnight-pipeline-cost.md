---
id: overnight-pipeline-cost
title: Price a nightly pipeline on batch with a cached prompt
card: cost-capacity
kind: estimate
level: 3
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [system-design, screen]
tags: [batch-api, prompt-caching, cost-per-request, offline-jobs]
minutes: 12
lessons: [phases/17-infrastructure-and-production/15-batch-apis, phases/17-infrastructure-and-production/14-prompt-semantic-caching]
manuals: [vllm-101#s-run-batch-and-offline-jobs]
practice: []
cheatsheet: [llm-cost-caching, inference-load-testing]
related: [cost-capacity/batch-lane-triage, cost-capacity/cache-break-even]
updated: 2026-11-03
---

Un pipeline nocturno resume 50,000 documentos, y cada llamada abre con el mismo system prompt. Corre de forma síncrona contra un proveedor durante cuatro horas y cuesta unos 2,000 dólares por noche. Estima cuánto cuesta el mismo trabajo en la batch API con el system prompt cacheado, y di cuándo lo moverías a tu propia GPU en vez de eso.

## Respuesta corta

Batch da un 50 por ciento de descuento plano sobre tokens de entrada y salida, y el system prompt cacheado hace que la entrada repetida sea unas diez veces más barata después de la primera escritura. Apilados, el ejemplo trabajado de la lección cae a unos 180 dólares por noche, cerca del 9 por ciento de la factura síncrona, desde tres cambios de configuración. Mueve el trabajo a tu propia GPU cuando corre cada noche con alta utilización y el prefijo compartido es corto, de modo que ningún descuento tenga mucho sobre qué trabajar, y dimensiona ese run subiendo la concurrencia hasta que la salida deje de crecer.

## Respuesta completa

### Las tres facturas

La lección escribe la factura síncrona sin cache como el conteo de documentos por los tokens de entrada y salida de cada llamada a tarifas completas, con un prompt compartido de unos 4000 tokens y una salida de unos 200 tokens por documento.

1. **Síncrono, sin cache.** Cada llamada paga el prompt completo y la salida completa.
2. **Síncrono, cacheado.** El system prompt se escribe una vez, y las 49,999 llamadas restantes lo leen a cerca de la décima parte del precio de entrada.
3. **Batch, cacheado.** Todo lo anterior, más el 50 por ciento de descuento sobre las lecturas, la escritura y la salida.

La conclusión de la lección: batch más cache queda en cerca del 10 por ciento de la factura síncrona sin cache, y su pipeline trabajado pasa de 2,000 dólares por noche a unos 180.

### Qué esconde la estimación

- Los tokens de salida toman solo el descuento de batch. El caching reutiliza el estado de atención del prompt y no hace nada por los tokens generados, así que un trabajo con salidas largas y prompt corto ahorra mucho menos.
- La primera llamada de un batch paga el sobrecosto de escritura de la cache. Contra decenas de miles de lecturas, es ruido. Si el batch corre más que la vida útil de la cache, la variante de una hora con su escritura 2x vale la pena una vez que las lecturas pasen de cinco.
- Revisa los campos de uso en una muestra de los resultados. Un batch cuyas requests todas hacen miss a la cache muestra escrituras y ninguna lectura, y entonces el segundo descuento nunca ocurrió.
- La respuesta se promete dentro de 24 horas y típica dentro de unas pocas horas. Una noche es más corta que la promesa, así que el deadline de la mañana se sostiene solo con la respuesta típica. Envía el batch un día antes, o mantén un fallback síncrono para un batch tardío.

### Cuándo gana tu propia GPU

El ejercicio de la lección pide la longitud de prefijo compartido en la que batch más cache le gana a una GPU reservada corriendo toda la noche. Tu propia GPU gana cuando se cumplen tres cosas: el trabajo mantiene una GPU reservada ocupada cada noche, el prefijo compartido es corto, así que hay poco que cacheear, y las salidas son largas, así que el descuento de batch es la única palanca del lado del proveedor. La residencia de datos puede decidirlo por sí sola.

### Cómo dimensionar el run self-hosted

La receta del manual de vLLM para un trabajo offline: pasa la lista completa de prompts a la clase de motor offline en una sola llamada, o corre el comando batch sobre un archivo de requests, y sube la concurrencia hasta que la salida deje de crecer. En su tarjeta, la salida creció a 273.9 tokens por segundo con 32 requests concurrentes y cayó a 241.4 con 64, porque el pool se llenó y la GPU hizo throttle. Sube el presupuesto de tokens por encima de 8,192 para throughput, porque un primer token lento no cuesta nada cuando nadie espera, y observa el conteo en ejecución contra el uso de la cache para ver cuál límite aprieta.

## Preguntas de seguimiento

- **Nivel 3:** ¿Cuál de los dos descuentos aplica a los tokens de salida? Expected: solo el descuento de batch. El caching baja el precio de la entrada repetida y no hace nada por los tokens generados.
- **Nivel 3:** La primera llamada de cada batch paga un sobrecosto de escritura de cache. ¿Eso cambia la estimación? Expected: no a este volumen. Una escritura con un cuarto más, contra decenas de miles de lecturas a la décima parte del precio.
- **Nivel 4:** ¿Cuándo le gana una GPU reservada a batch más cache? Expected: cuando el trabajo mantiene la GPU ocupada cada noche, el prefijo compartido es corto y las salidas son largas, de modo que los dos descuentos tienen poco sobre qué trabajar. El ejercicio de la lección calcula la longitud de prefijo de break-even.
- **Nivel 4:** ¿Cómo encuentras la concurrencia correcta para el trabajo en tu propia GPU? Expected: pasa la lista completa al motor offline o al comando batch, sube la concurrencia hasta que los tokens de salida por segundo dejen de crecer, y sube el presupuesto de tokens. La tarjeta del manual hizo pico cerca de 32 requests concurrentes.

## Respuestas equivocadas

- "Batch solo te lleva a la décima parte del costo." Batch solo reduce la factura a la mitad. El otro factor es el prompt compartido cacheado.
- "El caching ahorra lo mismo en la salida que en la entrada." La cache reutiliza el estado de atención del prompt. Cada token de salida se genera y se factura completo, menos el descuento de batch.
- "Batch es demasiado lento para un trabajo nocturno." La promesa es un día y la respuesta típica es de horas. Envía un día antes, o mantén un fallback síncrono para el batch tardío raro.

## Enseñado en

La [lección de batch APIs](../../../phases/17-infrastructure-and-production/15-batch-apis/) apila los dos descuentos sobre el pipeline nocturno, la [lección de economía del caching](../../../phases/17-infrastructure-and-production/14-prompt-semantic-caching/) da los precios de escritura y lectura de la cache, y la [sección de trabajos batch de vLLM 101](../../../manuals/vllm-101/sections/3-6-run-batch-and-offline-jobs.md) encuentra el techo de throughput de un run self-hosted.