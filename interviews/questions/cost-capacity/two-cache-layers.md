---
id: two-cache-layers
title: Two caches, and why one did not move the bill
card: cost-capacity
kind: concept
level: 1
roles: [applied-ai-engineer, forward-deployed-ai-engineer, inference-engineer]
rounds: [screen, ml-breadth]
tags: [prompt-caching, semantic-cache, cost, hit-rate]
minutes: 5
lessons: [phases/17-infrastructure-and-production/14-prompt-semantic-caching, phases/11-llm-engineering/11-caching-cost]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/cache-break-even, cost-capacity/parallel-calls-miss-the-cache]
updated: 2026-11-03
---

Un compañero dice que el servicio ya tiene caching, porque la prompt cache del proveedor está encendida. La factura apenas se movió. ¿Qué dos tipos de caché existen en un servicio de modelos, qué salta cada una, y por qué una de ellas no hace nada por una pregunta que los usuarios siguen haciendo?

## Respuesta corta

Hay dos capas. La caché de prefijo del proveedor reutiliza el estado de atención de un prefijo de prompt que una solicitud anterior computó, así que los tokens de apertura repetidos salen más baratos, pero el modelo aun corre. Una caché semántica a nivel de aplicación embeddea la solicitud y devuelve una respuesta almacenada cuando ya se respondió una pregunta similar antes, así que la llamada al modelo se salta. La caché de prefijo no puede servir una pregunta repetida, porque la parte del prompt del usuario aún difiere token por token y el modelo aún genera la respuesta.

## Respuesta completa

### La caché de prefijo del proveedor

El proveedor almacena las claves y values de un prefijo cacheable. La siguiente request con el mismo prefijo paga un precio de lectura en vez de un prefill completo. El match es solo de prefijo: el primer token que difiere lo termina, así que las partes estables del prompt van primero y el mensaje del usuario va al final. La caché baja el costo de entrada y el tiempo de primer token. Los tokens de salida cuestan lo mismo que antes.

### La caché semántica

Antes de la llamada, la aplicación embeddea la solicitud y busca una solicitud almacenada por encima de un umbral de similitud, típicamente 0.95 o más. En un hit, devuelve la respuesta almacenada y no corre ningún modelo. La tasa de hits depende del tráfico. Los números de la comunidad de la lección ponen el chat abierto cerca de 10 a 15 por ciento y el soporte estructurado cerca de 40 a 70 por ciento. Una caché exacta más simple calcula el hash del modelo, los mensajes y la temperature, y sirve solo llamadas deterministas.

### Por qué la factura no se movió

La caché de prefijo da descuento sobre los tokens de entrada de un prefijo repetido. Si el prefijo es corto, si algo en él cambia en cada solicitud, o si los tokens de salida dominan la factura, hay poco que ahorrar. Las preguntas repetidas son otro tipo de reutilización, y solo la caché semántica las aborda.

### Apílalas

El caching del proveedor maneja la reutilización de tokens idénticos. El caching semántico maneja la reutilización de significado idéntico. La lección de caching anterior combina ambas, y pone la reducción combinada en 50 a 95 por ciento en una aplicación típica.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué cache devuelve una respuesta sin correr el modelo? Esperado: la caché semántica. La caché de prefijo aun corre el modelo sobre los tokens no almacenados en caché y genera la salida.
- **Nivel 2:** Cada usuario hace una pregunta distinta bajo el mismo system prompt. ¿Qué cache ayuda? Esperado: la caché de prefijo, porque el prefijo compartido es idéntico y las preguntas no.
- **Nivel 2:** ¿Qué decide si vale la pena agregar una caché semántica? Esperado: la tasa de hits en tu propio tráfico, que va de cerca del 10 por ciento en chat abierto a cerca del 70 por ciento en soporte estructurado, y el costo de un hit incorrecto.
- **Nivel 3:** ¿Por qué la caché exacta se niega a servir una llamada por encima de temperature cero? Esperado: la respuesta almacenada fue una muestra. Una llamada que pide variación recibiría un reenvío en su lugar, lo que cambia el comportamiento que pidió quien hace la llamada.

## Respuestas equivocadas

- "La cache de prefijo devuelve la misma respuesta para la misma pregunta." Reutiliza el estado de atención del prefijo. El modelo aún genera cada token.
- "Una cache semántica es una cache de prefijo con matching difuso." Vive en tu aplicación, calcula el hash de embeddings y salta el modelo. La caché de prefijo vive en el proveedor y calcula el hash de tokens exactos.
- "Una cache basta." Cubren reutilización distinta, tokens idénticos contra significado idéntico, y la lección las combina.

## Enseñado en

La [lección de economía del caching](../../../phases/17-infrastructure-and-production/14-prompt-semantic-caching/) separa las dos capas, y la [lección de caching y costo](../../../phases/11-llm-engineering/11-caching-cost/) construye las caches exacta y semántica.