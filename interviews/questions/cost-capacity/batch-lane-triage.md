---
id: batch-lane-triage
title: Sort a workload into interactive, async or batch
card: cost-capacity
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [batch-api, workload-triage, latency-sla, cost]
minutes: 5
lessons: [phases/17-infrastructure-and-production/15-batch-apis]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/two-cache-layers]
updated: 2026-11-03
---

Un equipo corre su pipeline de reporte nocturno por el mismo endpoint síncrono que el producto de chat, porque el pipeline es de producción. ¿Cómo clasificas los workloads de modelo y a dónde pertenece este?

## Respuesta corta

Ordena cada workload por la latencia que su usuario acepta, no por dónde corre. El trabajo interactivo tiene un usuario esperando el primer token y se queda síncrono con prompt caching, y el trabajo semi-interactivo retorna en minutos por una cola async. Todo lo que el usuario pueda esperar la promesa completa pertenece a la batch API, que da un 50 por ciento de descuento con una respuesta prometida dentro de 24 horas y típica en unas pocas horas. El reporte nocturno es batch cuando una respuesta en el límite de 24 horas aún cumple su deadline, o cuando un mecanismo alternativo síncrono cubre un lote tardío.

## Respuesta completa

### Los tres carriles

| Carril | El usuario | El camino |
|---|---|---|
| interactivo | espera el primer token | síncrono, con prompt caching |
| semi-interactivo | envía y vuelve en minutos | cola async, con un mecanismo alternativo síncrono |
| batch | espera el resultado para la mañana o el fin del día | batch API, con el input almacenado en caché apilado encima |

### La clasificación equivocada

La regla de la lección es rotunda: producción no es una especificación de latencia, la SLA lo es. El error común es llamar interactivo a todo porque corre en producción. Su primo es la trampa de la interactividad parcial: un reporte con botón de refresh al que los usuarios esperan diez minutos de buena gana, enviado como una llamada síncrona. La lección pone 50 refreshes concurrentes a 10x el costo del mismo reporte en lote y entregado por mail.

### Qué promete batch

Una respuesta dentro de 24 horas, con una respuesta típica de unas pocas horas, porque el proveedor corre el lote cuando su capacidad está ociosa. La lección lo llama asíncrono, no lento.

### Apílalo con caching

Un pipeline nocturno comparte un system prompt entre todas las llamadas. Almacena en caché ese prefijo, corre el pipeline en lote, y la aritmética de la lección cae cerca del 10 por ciento del costo síncrono sin cache. Su ejemplo de apertura lleva un pipeline nocturno de una ejecución síncrona de cuatro horas a una ejecución batch a cerca del 9 por ciento de la factura con tres cambios de configuración.

### La otra trampa

Los formatos de archivo batch difieren por proveedor, así que un cliente batch necesita un adapter por proveedor, y un gateway que anuncia batch multi-proveedor aún envuelve los formatos crudos.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué pregunta ordena un workload en un carril? Esperado: qué significa una espera de un día para este usuario. Si no lo notaría, es batch.
- **Nivel 2:** Un usuario hace click en refresh de un reporte de salud y espera diez minutos sin quejarse. ¿Qué carril? Esperado: semi-interactivo como máximo, y batch si el reporte puede llegar por mail. Lanzarlo síncrono es la trampa de la interactividad parcial.
- **Nivel 2:** ¿Por qué la lección llama batch asíncrono y no lento? Esperado: la promesa es una respuesta dentro de un día, y la respuesta típica es de unas pocas horas, porque el proveedor lo corre cuando la capacidad está ociosa.
- **Nivel 3:** ¿Qué se rompe cuando escribes un cliente batch para dos proveedores? Esperado: los formatos de archivo difieren, así que necesitas un adapter por proveedor.

## Respuestas equivocadas

- "Corre en producción, así que es interactivo." Producción es dónde corre. El carril viene de la latencia que el usuario acepta.
- "Batch significa que la respuesta tarda un día." La promesa es dentro de un día. La respuesta típica es de unas pocas horas.
- "Un 50 por ciento de descuento no vale la complejidad." Sobre un prefijo compartido se apila con caching hasta cerca de la décima parte del costo síncrono, lo que la lección llama la palanca más barata que nadie jala.

## Enseñado en

La [lección de batch APIs](../../../phases/17-infrastructure-and-production/15-batch-apis/) define los tres carriles y las dos trampas.