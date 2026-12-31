---
id: cost-per-outcome
title: The metric to give finance instead of a token price
card: cost-capacity
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, forward-deployed-ai-engineer]
rounds: [screen, customer]
tags: [finops, unit-economics, attribution, cost-per-request]
minutes: 5
lessons: [phases/17-infrastructure-and-production/27-finops-llms]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/batch-lane-triage]
updated: 2026-11-03
---

Finanzas pide el costo por millón de tokens como la métrica clave del servicio de modelos. Tú rebates. ¿Qué métrica propones en vez de esa, y qué debe registrar cada llamada para poder calcularla?

## Respuesta corta

Propón un costo por outcome de producto: por ticket resuelto, por artículo generado, por tarea de agent exitosa o por minuto de sesión. Un precio por millón de tokens es la unidad del proveedor, y no dice nada sobre si el gasto produjo algo. Para calcular la métrica de outcome, estampa cada llamada en su creación con el id de usuario, el id de tarea con su ruta, y el id de tenant, separa los tokens en prompt, tool, memory y response, y une el costo al evento de outcome.

## Respuesta completa

### Por qué el precio por token engaña

Un modelo más barato que necesita el doble de tokens por tarea cuesta más por tarea. Un cambio de prompt que recorta tokens y baja la tasa de resolución sube el costo por ticket resuelto mientras el dashboard de tokens se pone verde. La regla de la lección es ligar el costo a un outcome de producto, porque una optimización sin ese ancla no tiene dirección.

### Tres dimensiones de atribución

| Dimensión | Llave | A qué responde |
|---|---|---|
| por usuario | `user_id` | quién cuesta qué, para precio por asiento y abuso |
| por tarea | `task_id` y `route` | qué superficie de producto cuesta qué |
| por tenant | `tenant_id` | qué cliente es rentable |

Instrumenta las tres en el sitio de la llamada desde el día uno. Una línea del proveedor no lleva ninguna de ellas, y el tagging retroactivo siempre se pierde casos.

### Cuatro capas de tokens

| Capa | Porción típica |
|---|---|
| prompt, el texto de sistema y la entrada del usuario | 40 a 60 por ciento |
| tool, los resultados realimentados al contexto | 20 a 40 por ciento en workloads de agent |
| memory, los turnos previos y los documentos recuperados | 10 a 30 por ciento |
| response, la salida del modelo | 10 a 30 por ciento |

Un solo bucket esconde qué capa maneja el gasto, así que no puedes elegir la palanca.

### El registro en cada llamada

El trace lleva el trace id, las tres llaves de dimensión, los cuatro conteos de capa, el costo, y dos flags, uno para una entrada almacenada en caché y uno para una llamada batch. El patrón de atribución más preciso une estos traces con la exportación de facturación por trace id, lo que la lección llama el telemetry joiner.

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué el precio por token solo engaña? Esperado: no dice nada sobre tokens por outcome. Un modelo más barato que necesita el doble de tokens por tarea cuesta más por tarea.
- **Nivel 2:** ¿Por qué separar los tokens en cuatro capas? Esperado: un solo bucket esconde si el crecimiento del prompt, los resultados de herramienta, la memory o la salida maneja el gasto, así que no puedes elegir la corrección correcta.
- **Nivel 2:** ¿Por qué estampar la llamada en su creación en vez de etiquetar la factura después? Esperado: la línea del proveedor no trae usuario, tarea ni tenant, y la atribución retroactiva siempre se pierde casos.
- **Nivel 3:** ¿Qué patrón de atribución es el más preciso, y qué necesita? Esperado: el telemetry joiner, que une trace ids con la facturación. Necesita el trace id en cada llamada y una exportación de facturación con la misma llave.

## Respuestas equivocadas

- "Los tokens son lo que pagamos, así que los tokens son la métrica." Son la unidad del proveedor. El negocio paga por outcomes, y un token más barato puede significar una tarea más cara.
- "Etiqueta la factura de cloud por equipo como cualquier otro recurso." Una llamada a modelo es una transacción, no un activo. La línea no trae equipo a menos que la llamada haya estampado uno.
- "El costo por tenant basta." El por tarea muestra qué feature arreglar y el por usuario muestra abuso. La lección instrumenta las tres.

## Enseñado en

La [lección de FinOps para LLMs](../../../phases/17-infrastructure-and-production/27-finops-llms/) reemplaza el precio por token con un costo por outcome y define las dimensiones y capas de atribución.