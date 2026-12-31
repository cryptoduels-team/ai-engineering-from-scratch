---
id: cache-break-even
title: Pick the cache lifetime for a batch of code reviews
card: prompting-structured-output
kind: estimate
level: 3
roles: [applied-ai-engineer, forward-deployed-ai-engineer, inference-engineer]
rounds: [system-design, screen]
tags: [prompt-caching, cost, ttl, break-even]
minutes: 10
lessons: [phases/11-llm-engineering/15-prompt-caching]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [prompting-structured-output/timestamp-kills-the-cache]
updated: 2026-11-03
---

Tu batch job envía la misma rúbrica de 15,000 tokens con cada una de veinte revisiones de código, repartidas en 40 minutos en clusters irregulares, y algunos de los tramos tranquilos entre clusters duran más que el cache corto. El proveedor cobra una escritura a 1.25 veces la tasa de entrada para un cache de cinco minutos y a 2 veces la tasa de entrada para un cache de una hora, y cobra las lecturas a una décima parte de la tasa de entrada. ¿Qué cache eliges, y muestra el break-even.

## Respuesta corta

El cache de cinco minutos se paga solo en la primera lectura: una escritura cuesta 1.25 veces y una lectura 0.1 veces la tasa de entrada normal, así que una escritura más una lectura promedian 0.675 veces, un ahorro del 32 por ciento, y una escritura más diez lecturas promedian 0.205 veces, un ahorro del 80 por ciento. Cada lectura refresca la vida de cinco minutos, así que el cache de cinco minutos expira solo en un hueco más largo que cinco minutos. Este lote tiene tales huecos, así que el cache de una hora calza; su escritura cuesta 2 veces la tasa de entrada y necesita solo dos lecturas para ponerse al día, y veinte revisiones dan mucho más. La regla práctica es almacenar en caché todo lo reutilizado al menos tres veces dentro de la vida del cache.

## Respuesta completa

### La aritmética

| Caso | Costo por solicitud contra el sin cache |
|---|---|
| Una escritura, cache de cinco minutos | 1.25 |
| Una lectura | 0.1 |
| Una escritura más una lectura, promediado | 0.675, un ahorro del 32 por ciento |
| Una escritura más diez lecturas, promediado | 0.205, un ahorro del 80 por ciento |
| Una escritura, cache de una hora | 2, así que dos lecturas para el break-even |

### La vida lo decide

Cada lectura refresca la vida de cinco minutos. Si las revisiones llegan de manera estable a lo largo de 40 minutos, cada hueco se queda dentro de cinco minutos, la entrada nunca expira, y el cache de cinco minutos gana con su escritura más barata. Si algunos huecos exceden cinco minutos, como en este lote, cada uno de esos huecos cuesta una escritura nueva al premium, y el cache de una hora sostiene todo el lote con una escritura. Si en cambio las revisiones vienen como una ráfaga de unas pocas dentro de un minuto seguida de una hora idle, cada ráfaga calza con el cache de cinco minutos y la escritura más barata gana. Escoge desde los huecos entre solicitudes, no desde el conteo total.

### Prueba que funcione en la respuesta

Lee los campos de usage: la primera request de la lección reporta 15,023 tokens escritos a 1.25 veces, y la segunda reporta el mismo conteo leído a 0.1 veces con cero escritos. En producción, haz gate del despliegue sobre una fracción de lecturas por encima del 80 por ciento tras el warmup, y divide el dashboard de costo en tokens almacenados en caché y sin almacenar en caché.

### Otras shapes de proveedor

El proveedor automático da 50 por ciento de descuento en lecturas sin premium, hasta una hora en base best-effort, así que el único trabajo es un prefijo estable. El objeto de caché explícito en el tercer proveedor se cobra por storage y lee a cerca del 25 por ciento de la tasa de entrada; calza con la reutilización de un prompt gigante a través de días.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el cache de cinco minutos hace break-even en la primera lectura? Esperado: la escritura cuesta 1.25 veces y la lectura 0.1 veces, así que dos solicitudes promedian 0.675 veces el costo sin almacenar en caché.
- **Nivel 3:** ¿Qué necesita el cache de una hora para ponerse al día? Esperado: dos lecturas, porque su escritura cuesta 2 veces la tasa de entrada.
- **Nivel 4:** Las revisiones llegan en ráfagas de varias dentro de un minuto, luego nada por una hora. ¿Cambia la respuesta? Esperado: sí; cada ráfaga vive dentro de un cache de cinco minutos, así que gana la escritura más barata, y el cache de una hora pagaría la escritura de 2 veces por una reutilización que nunca viene.
- **Nivel 4:** ¿Cómo verificas el ahorro en producción y no en papel? Esperado: lee los campos de creación de caché y de lectura de caché en cada response, haz gate del despliegue sobre una fracción de lecturas por encima del 80 por ciento tras el warmup, y divide el dashboard en tokens almacenados en caché y sin almacenar en caché.

## Respuestas incorrectas

- "Elige siempre el cache más largo para estar seguro." Su escritura cuesta 2 veces la tasa de entrada contra 1.25; con reutilización dentro de cinco minutos el cache más corto es más barato.
- "El premium de escritura hace del caching una pérdida para jobs cortos." Una escritura más una lectura ya ahorra 32 por ciento en el cache de cinco minutos.
- "Cachea también el mensaje del usuario." Difiere en cada solicitud, así que nunca hit; el layout lo deja por debajo del breakpoint.

## Enseñado en

La lección de [prompt caching](../../../phases/11-llm-engineering/15-prompt-caching/) da la tabla del proveedor, la aritmética del break-even y los campos de usage.