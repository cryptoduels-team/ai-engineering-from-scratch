---
id: cache-break-even
title: How many reads a cached prefix needs to pay off
card: cost-capacity
kind: estimate
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, inference-engineer]
rounds: [screen, system-design]
tags: [prompt-caching, break-even, ttl, cost]
minutes: 8
lessons: [phases/11-llm-engineering/15-prompt-caching, phases/17-infrastructure-and-production/14-prompt-semantic-caching]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/two-cache-layers, cost-capacity/parallel-calls-miss-the-cache]
updated: 2026-11-03
---

Tu proveedor cobra un 25 por ciento de sobrecosto por escribir un prefijo en su cache, y factura una lectura de caché a la décima parte del precio normal de entrada. La caché vive cinco minutos. Una variante de una hora cuesta el doble del precio normal de entrada para escribir. ¿Cuántas lecturas necesita cada variante para pagarse, y qué regla le das al equipo?

## Respuesta corta

Con la caché de cinco minutos, una escritura y una lectura promedian 0.675 del costo normal por solicitud, un ahorro de cerca del 32 por ciento, así que la caché se paga en la primera lectura. Una escritura y diez lecturas promedian 0.205, cerca del 80 por ciento ahorrado. La caché de una hora cobra 2x por la escritura, así que ese bloque necesita dos lecturas antes de quedar en ventaja. La regla: almacena en caché todo lo que esperes reutilizar al menos tres veces dentro de su vida útil.

## Respuesta completa

### La aritmética

Una escritura cuesta 1.25 veces el precio normal de entrada, y una lectura cuesta 0.1 veces ese precio.

- Una escritura y una lectura: los dos solicitudes promedian 0.675 del precio normal. Eso es 32 por ciento ahorrado ya en la primera lectura.
- Una escritura y diez lecturas: los requests promedian 0.205 del precio normal, cerca del 80 por ciento ahorrado.
- La caché de una hora escribe a 2 veces el precio normal. Con una lectura el promedio queda por encima del precio normal, y con dos lecturas cae por debajo. La lección dice que el bloque de una hora se paga rápido en cualquier batch que reutilice el prefijo más de cinco veces.

Tres reutilizaciones dentro de la vida útil superan el break-even en cualquier variante, que es la regla que da la lección.

### Qué rompe la aritmética

- Un prefijo que difiere en un token en cada solicitud, por un timestamp, un id de solicitud o una lista de herramientas reordenada. Cada solicitud escribe y ninguna lee.
- Un bloque por debajo del tamaño mínimo cacheable, que es 1,024 tokens en el proveedor de la lección. Un bloque más pequeño simplemente no almacena en caché, en silencio.
- Requests que llegan en paralelo antes de que la primera escritura haya aterrizado. Cada uno paga el sobrecosto de escritura y ninguno lee.

### Verifícalo

Lee los campos de uso en cada respuesta: los tokens escritos a la caché y los tokens leídos de ella. En CI, afirma que la segunda solicitud idéntico lee más de cero. En el dashboard, separa los tokens de entrada en almacenados en caché y no almacenados en caché, o una caída de tráfico parecerá una victoria de la caché.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué la caché de cinco minutos se paga en la primera lectura? Esperado: el sobrecosto de escritura es un cuarto y la lectura ahorra nueve décimos, así que las dos ya promedian por debajo del precio normal.
- **Nivel 2:** ¿Cuándo tiene sentido la caché de una hora? Esperado: un trabajo batch que reutiliza el prefijo entre corridas separadas por más de cinco minutos, más de cinco veces.
- **Nivel 3:** Los tokens de entrada bajan y la factura queda plana. ¿Qué está mal en el dashboard? Esperado: no separa la entrada almacenada en caché de la no almacenada en caché, así que una caída de tráfico parece una victoria de la caché.
- **Nivel 3:** Diez requests en paralelo comparten un prefijo que nadie ha almacenado en caché todavía. ¿Qué le pasa a la aritmética? Esperado: los diez pagan el sobrecosto de escritura y ninguno lee, así que la caché cuesta más que no tener cache. Envía primero una solicitud, luego el resto.

## Respuestas equivocadas

- "Cachear siempre ahorra dinero." Un prefijo escrito una vez y nunca leído cuesta 25 por ciento más que no tener cache.
- "Elige la cache de una hora, dura más." Escribe al doble del precio normal de entrada, así que un bloque leído una vez cuesta más que sin la caché.
- "Marca todo el prompt como cacheable." El mensaje del usuario cambia cada vez, así que el match termina en el primer token que difiere, y un bloque por debajo del tamaño mínimo no almacena en caché en absoluto.

## Enseñado en

La [lección de prompt caching](../../../phases/11-llm-engineering/15-prompt-caching/) da la aritmética de break-even y los campos de verificación, y la [lección de economía del caching](../../../phases/17-infrastructure-and-production/14-prompt-semantic-caching/) nombra la trampa de la escritura paralela.