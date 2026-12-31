---
id: scale-to-zero-policy
title: Warm replicas per tier, with the arithmetic
card: cost-capacity
kind: design
level: 4
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [warm-pool, scale-to-zero, cold-start, tiers]
minutes: 18
lessons: [phases/17-infrastructure-and-production/10-cold-start-mitigation, phases/17-infrastructure-and-production/02-inference-platform-economics]
manuals: []
practice: []
cheatsheet: [llm-cost-caching, serving-engines-compared]
related: [cost-capacity/warm-pool-or-cold-start, cost-capacity/cold-start-anatomy, cost-capacity/per-token-or-per-minute]
updated: 2026-11-03
---

Corres tres tiers en una plataforma de GPU serverless: usuarios de pago en un chat en vivo, usuarios de prueba en el mismo chat, y un pipeline batch nocturno. Diseña la política de warm pool por tier, muestra la aritmética detrás, y di qué medirías después de un mes para revisitarla.

## Respuesta corta

Dale al chat de pago una o dos réplicas cálidas, porque su objetivo de primer token no puede absorber un cold start de minutos en un modelo grande. Dale a los usuarios de prueba un margen menor, o déjalos montar sobre la capacidad de sobra del pool de pago, y deja que el pipeline batch escale a cero, porque tolera un cold start de varios minutos. La aritmética es el precio horario de la GPU por las horas ociosas contra las solicitudes que perderían el objetivo durante un cold start, y después de un mes comparas la utilización medida, el conteo de cold starts y el conteo de objetivos perdidos por tier.

## Respuesta completa

### La aritmética que da la lección

Una réplica cálida cuesta una hora GPU cada hora. Una réplica por producto es un mes completo de horas GPU haya quien llame, y el ejemplo de la lección de cinco productos con una réplica cálida cada uno cae en 3,600 horas GPU al mes ociosas. La lección llama al trade brutal en modelos pequeños, donde pagas 0.85 a 1.50 dólares la hora para evitar un arranque de 30 segundos, y amable en los grandes, donde unos 4 dólares la hora evitan un arranque de 5 minutos. Su umbral para un warm pool obligatorio: un objetivo de primer token en P99 bajo 60 segundos en un modelo de 70B o más.

### La política por tier

| Tier | Política | Por qué |
|---|---|---|
| chat de pago en vivo | una a dos réplicas cálidas | la ruta interactiva de alto valor de la lección, donde un cold start es una caída |
| chat de prueba | cero cálidas, o desborde al pool de pago con menor prioridad | la pérdida es una conversión, que puedes medir, contra un mes de horas GPU |
| batch nocturno | escala a cero | la lección acepta un cold start de 5 a 10 minutos en rutas de fondo |

El ejercicio de la lección pide exactamente esta división y pide las cuentas. El tier de pago lo decide la SLA. El tier batch lo decide su tolerancia. El tier de prueba es la decisión real, y es un experimento: la pérdida de conversión de un cold start en la primera sesión contra el precio de una GPU ociosa.

### Haz la política más barata achicando el arranque

Cada capa de mitigación mueve un tier hacia cero. Una imagen de nodo pre-sembrada quita el pull de la imagen, el model streaming reduce a la mitad la carga de pesos, un snapshot de memoria GPU restaura el estado cargado en una fracción del tiempo, y la carga escalonada mantiene los pesos en memoria del host. La tabla de la lección lleva un cold start de 328 segundos a unos 15 segundos. Con un arranque de 15 segundos, el tier de prueba puede escalar a cero con una pérdida pequeña, y el pool de pago puede sostener una réplica en vez de dos.

### Casa el billing con el tier

Las réplicas cálidas corren con alta utilización, que es donde el billing por minuto le gana al por token, por encima de ~30 por ciento de utilización sostenida en la lección de economía. Los bursts de prueba y el batch nocturno se sientan por debajo de esa línea, así que el por token o un tier batch a cerca de la mitad de la tarifa serverless les caben.

### Qué medir después de un mes

- Utilización por tier, hora por hora.
- Cold starts por día y su duración.
- Requests que perdieron el objetivo de primer token, y si cayeron dentro de un cold start.
- Conversiones de prueba para sesiones que tocaron un cold start contra sesiones que no.
- La tasa de solicitudes de break-even por tier desde el simulador de la lección, contra la tasa medida.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué no darle a los usuarios de prueba el mismo warm pool que a los de pago? Esperado: una réplica cálida cuesta un mes de horas GPU llegue o no tráfico de prueba. La decisión es la pérdida de conversión de un cold start contra ese costo, y el mes de medición la responde.
- **Nivel 4:** ¿Cómo cambia la política un cold start de 15 segundos? Esperado: los tiers que toleran segundos escalan a cero, así que el warm pool se achica a las rutas con objetivos de un segundo o dos.
- **Nivel 4:** ¿Qué señal dice que un conteo de réplicas cálidas es muy bajo? Esperado: la porción de solicitudes que pierden el objetivo de primer token durante scale-outs, junto con el conteo de cold starts por día.

## Respuestas equivocadas

- "Rélicas cálidas para cada tier, el costo es pequeño." Una réplica por producto es un mes de horas GPU cada una. Cinco productos ociosos caen en miles de horas.
- "Escala la prueba a cero, esos usuarios son gratis." Un cold start de minutos en la primera sesión de prueba es una conversión perdida. Mídelo antes de decidir.
- "Mantén cálido el pipeline batch para que termine antes." Batch tolera minutos. Una GPU cálida para él es tiempo ocioso pagado por el resto del día.

## Enseñado en

La [lección de cold start](../../../phases/17-infrastructure-and-production/10-cold-start-mitigation/) da la aritmética del warm pool y el ejercicio de política por tier, y la [lección de economía de plataformas de inferencia](../../../phases/17-infrastructure-and-production/02-inference-platform-economics/) da el cruce por minuto contra por token.