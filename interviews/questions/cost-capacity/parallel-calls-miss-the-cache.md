---
id: parallel-calls-miss-the-cache
title: Ten parallel tool calls, ten cache writes, no reads
card: cost-capacity
kind: debug
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, inference-engineer]
rounds: [debugging, ml-breadth]
tags: [prompt-caching, agents, fan-out, cost]
minutes: 8
lessons: [phases/17-infrastructure-and-production/14-prompt-semantic-caching, phases/11-llm-engineering/15-prompt-caching]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/cache-break-even, cost-capacity/two-cache-layers]
updated: 2026-11-03
---

Un agent hace fan-out de diez llamadas a herramienta a la vez por cada pregunta del usuario. Las diez comparten el mismo system prompt largo, y el prompt caching está encendido. La factura es varias veces de lo que la caché debería permitir, y los campos de uso muestran escrituras de caché en casi todas las llamadas y casi ninguna lectura de caché. ¿Qué está pasando?

## Respuesta corta

Las diez requests llegan al proveedor antes de que la primera haya terminado de escribir el prefijo en la caché. Cada una ve un miss, cada una paga el sobrecosto de escritura, y ninguna lee. La corrección es secuencial-primero: envía una solicitud sola, deja que aterrice su escritura de caché, luego haz fan-out de las otras nueve. Agrega cerca de una latencia de escritura a la primera llamada a herramienta y elimina la inflación.

## Respuesta completa

### El mecanismo

Las escrituras de caché ocurren por solicitud. La lección pone la primera escritura en unos 300 ms después de que el proveedor ve el prompt. Las solicitudes que llegan dentro de esa ventana no encuentran nada que leer, así que cada una escribe. Diez escrituras y cero lecturas, en cada pregunta de usuario que encuentra el prefijo frío. Una pregunta que llega mientras una escritura anterior aún está dentro de la vida útil de la caché la lee, así que la trampa aparece cuando las preguntas están más separadas que esa vida útil. La lección reporta una factura de 5 a 10 veces el costo almacenado en caché esperado por este patrón solo.

### Lee los campos de uso

Cada respuesta reporta los tokens escritos a la caché y los tokens leídos de ella. En este incidente el conteo escrito es alto en cada solicitud y el conteo leído está cerca de cero. Esa es la firma. Una solicitud secuencial posterior con el mismo prefijo sí lee, lo que separa este caso de un prefijo que nunca hace match.

### La corrección

Envía la primera request sola y espera a que retorne. Su escritura ya aterrizó para entonces. Haz fan-out de las nueve restantes, y cada una lee. El costo son unos 300 ms en la primera llamada a herramienta. El ejercicio de la lección pide la misma corrección sin agregar latencia end-to-end: calienta el prefijo con una llamada al inicio de la sesión, antes del primer fan-out, para que la primera llamada a herramienta ya lea.

### Descarta la otra causa

Un prefijo que lleva texto dinámico se ve igual en los campos de uso: escrituras en cada solicitud, ninguna lectura nunca. El ejemplo de la lección tiene la hora al minuto, un id de usuario y un orden de ejemplos reordenado dentro del system prompt. Un reporte de campo movió la tasa de hits de 7 a 74 por ciento moviendo ese texto debajo del límite de la caché. Revisa el template del prompt antes de culpar al fan-out.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cómo distingues la trampa del fan-out del texto dinámico en el prefijo? Esperado: ambos muestran escrituras y ninguna lectura. Después de la trampa del fan-out, una solicitud secuencial posterior con el mismo prefijo lee. Con texto dinámico, nada lee nunca.
- **Nivel 3:** ¿Cómo arreglas el fan-out sin agregar latencia para el usuario? Esperado: calienta el prefijo con una llamada cuando la sesión arranca, para que el primer fan-out ya lea.
- **Nivel 3:** ¿Una caché de prefijo self-hosted tiene la misma trampa? Esperado: la lección dice que las caches self-hosted siguen el mismo patrón de prefijo en tu propio cómputo, así que mide los tokens almacenados en caché en un fan-out antes de asumir que se comparten.

## Respuestas equivocadas

- "El caching está encendido, así que el proveedor debería deduplicarlas." Las escrituras son por solicitud, y la caché solo puede leerse después de que la primera escritura aterrizó.
- "Acorta el system prompt." Eso baja un poco cada factura y deja en su lugar las diez escrituras y las cero lecturas.
- "Apaga el caching, cuesta más." Cuesta más solo por el patrón de llegada. Secuencial-primero convierte diez escrituras en una escritura y nueve lecturas.

## Enseñado en

La [lección de economía del caching](../../../phases/17-infrastructure-and-production/14-prompt-semantic-caching/) nombra el anti-patrón de paralelización y su corrección, y la [lección de prompt caching](../../../phases/11-llm-engineering/15-prompt-caching/) muestra los campos de uso a leer.