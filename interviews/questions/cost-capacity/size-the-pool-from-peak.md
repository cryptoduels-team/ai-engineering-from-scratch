---
id: size-the-pool-from-peak
title: A bigger KV pool that bought nothing, until it did
card: cost-capacity
kind: tradeoff
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, system-design]
tags: [kv-pool, capacity, mem-fraction, open-loop]
minutes: 12
lessons: []
manuals: [sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: [sglang-serving, inference-load-testing]
related: [inference-serving/goodput-sets-the-cap, inference-serving/kv-pool-users-fit, scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
---

Un compañero subió la fracción de memoria de un servidor self-hosted y creció el pool de KV en 63 por ciento. El benchmark en loop cerrado con 64 usuarios concurrentes no se movió. Quieren revertir el cambio, porque la memoria extra no compró nada. ¿Qué les dices, y qué medición lo zanja?

## Respuesta corta

El benchmark nunca llenó el pool, así que la memoria extra no tenía nada que hacer. Con 64 usuarios las solicitudes en ejecución sostuvieron cerca del 11 por ciento del pool, y el rendimiento se quedó dentro del 2 por ciento. Bajo una sobrecarga en loop abierto el mismo pool sí importó: con la fracción menor el pool estaba al 96 por ciento lleno con requests esperando fuera de él, y el pool mayor completó cerca de un tercio más de solicitudes por segundo. Dimensiona el pool desde el uso de tokens en la carga pico, bursts incluidos, y léelo desde las líneas de decode del planificador, no desde un barrido en loop cerrado.

## Respuesta completa

### Lo que mostró el bucle cerrado

El manual corrió el mismo barrido de carga con una fracción de 0.7 y de 0.82 en una máquina, tres semillas por punto. El pool BF16 creció de 234,600 a 383,065 tokens. En toda concurrencia las dos medianes quedaron dentro del 2 por ciento una de la otra. La línea de decode con el mayor uso de tokens de todo el barrido del pool mayor muestra por qué: 64 requests en ejecución sostuvieron 40,751 tokens, 11 por ciento del pool. En el pool menor el uso más alto del barrido fue 18 por ciento. Un pool que nunca está lleno no tiene nada que dar.

### Lo que mostró el bucle abierto

El barrido en loop abierto ofreció 16 requests por segundo, más de las que la máquina sirve. Con 0.7 la línea de decode marcó 374 requests en ejecución con un uso de tokens de 0.96, con 101 requests esperando en la cola. Con 0.82 las 480 requests de la ejecución cupieron todas a la vez con un uso de 0.75, sin ninguna esperando. La ejecución completó 5.19 requests por segundo contra 3.88, que es 34 por ciento más, y 664 contra 497 tokens de salida por segundo. Las dos ejecuciones fueron con un día de diferencia, así que parte de la brecha puede ser la máquina. Las líneas del registro prueban el mecanismo, y el tamaño de la ganancia pertenece a esa corrida.

### Por qué el bucle cerrado no podía verlo

En un bucle cerrado cada cliente espera su respuesta antes de mandar la siguiente request. El servidor nunca sostiene más trabajo del que termina, así que el pool nunca se llena. Los usuarios reales llegan con su propio reloj. Solo una tasa de llegada por encima de la tasa de servicio muestra lo que vale el pool.

### El costo de la memoria que nadie usa

En una máquina compartida, la memoria en el pool es memoria que otro programa no puede usar. La máquina del manual corría un guard de memoria que pausaba el planificador cuando la asignación del pool crecía en decenas de gigabytes en segundos. En una GPU dedicada, confía primero en el valor automático, y sube la fracción en pasos de 0.02 solo cuando el log del planificador muestra un pool lleno y retracciones.

### La medición que lo zanja

Lee el uso de tokens en las líneas de decode en la carga pico, la longitud de la cola, y el conteo de retracciones. Lee `max_total_num_tokens` en el arranque. Si el uso nunca se acerca a uno y nada espera, el pool no es el límite, y la memoria extra pertenece a otra cosa.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el barrido en loop cerrado nunca llenó el pool? Esperado: cada cliente espera su respuesta antes de mandar la siguiente request, así que el servidor nunca sostiene más trabajo del que termina.
- **Nivel 3:** ¿Qué líneas del registro dicen que el pool es el límite? Esperado: uso de tokens cerca de uno en las líneas de decode, una cola por encima de cero, y retracciones.
- **Nivel 4:** En una máquina compartida, ¿qué cuesta un pool sobredimensionado? Esperado: memoria que otros programas no pueden usar. La máquina del manual tenía un guard que pausaba el planificador cuando la asignación del pool crecía en decenas de gigabytes en segundos.
- **Nivel 4:** Las dos ejecuciones de sobrecarga fueron con un día de diferencia. ¿Cuánto de la ganancia confías? Esperado: el mecanismo, por las líneas que muestran un pool lleno con requests esperando y el otro con espacio. El tamaño de la ganancia necesita una repetición el mismo día.

## Respuestas equivocadas

- "El pool no importaba, reviértelo." No importaba bajo una carga que nunca lo llenó. La sobrecarga lo llenó y completó un tercio más de solicitudes por segundo.
- "Dale al pool toda la memoria posible." En una máquina compartida esa memoria se le quita a otros programas, y más allá del punto donde el pool se llena no compra nada.
- "El throughput con 64 usuarios es el número de capacidad." La capacidad se muestra bajo una tasa de llegada por encima de la tasa de servicio, que un bucle cerrado no puede producir.

## Enseñado en

La [sección de fracción de memoria de SGLang 101](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md) mide el mismo pool en un barrido en loop cerrado y en una sobrecarga que llega más rápido de lo que el servidor sirve.