---
id: prefill-and-decode
title: The two phases of one request
card: inference-serving
kind: concept
level: 1
roles: [inference-engineer, applied-ai-engineer]
rounds: [screen, ml-breadth]
tags: [prefill, decode, ttft, tpot, itl]
minutes: 6
lessons: [phases/17-infrastructure-and-production/04-vllm-serving-internals]
manuals: [vllm-101#s-understand-what-happens-to-your-request]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un usuario envía una solicitud de chat a un motor de servicio y la respuesta regresa en streaming, lenta al inicio y luego palabra por palabra. Describe qué hace la GPU desde que llega la solicitud hasta el último token. Nombra las fases, y nombra los números que pondrías en un dashboard para cada una.

## Respuesta corta

Una solicitud tiene dos fases. La fase de precarga procesa el prompt completo en un paso y escribe sus claves y values en la caché KV, así que la GPU está ocupada con matemática. La decodificación luego escribe un token por solicitud por paso, y cada paso lee todos los pesos para hacerlo, así que la GPU espera memoria. Cuatro números las miden: TTFT para la espera antes del primer token, TPOT e ITL para el flujo, y tokens de salida por segundo para todo el servidor.

## Respuesta completa

### Precarga

El procesamiento inicial del prompt maneja muchos tokens de prompt en un paso. Las claves y values de cada token de prompt entran a la caché KV. El paso hace mucha matemática por cada byte que lee, así que está limitado por cómputo. Un prompt largo atrasa el primer token.

### Decodificación

La decodificación hace un token nuevo por cada solicitud en corrida en cada paso. El paso lee todos los pesos del modelo una vez para eso, sea cual sea el tamaño del lote. El paso mueve muchos bytes por poca matemática, así que está limitado por memoria. Esto es por qué un lote más grande es casi gratis por paso en un modelo dense: los pesos se leen una vez para todas las solicitudes del paso.

### Los cuatro números

| Número | Qué mide | Quién lo siente |
|---|---|---|
| TTFT | la espera desde la solicitud hasta el primer token, mayormente tiempo de cola y precarga | la persona que espera a que la respuesta empiece |
| TPOT | el tiempo medio entre tokens después del primero | la persona que lee una respuesta larga |
| ITL | cada brecha entre dos tokens; su P99 muestra las peores pausas | la persona que ve el flujo detenerse y arrancar |
| Rendimiento | tokens de salida por segundo para todos los usuarios juntos | la persona que paga la GPU |

Reporta los cuatro juntos. Un número de rendimiento solo esconde la latencia que sienten los usuarios.

### Lo que le hace la carga a los usuarios

El manual midió Qwen/Qwen3-30B-A3B con vLLM 0.31.0 desde un usuario hasta 64 usuarios a la vez:

| Usuarios a la vez | TTFT mediano | TPOT mediano | Tokens de salida por segundo |
|---|---|---|---|
| 1 | 257 ms | 32.3 ms | 29.5 |
| 64 | 965 ms | 243.8 ms | 239.3 |

Con 64 usuarios el servidor escribió unas ocho veces más tokens por segundo. Cada usuario esperó casi cuatro veces más por el primer token, y cada token tomó unas 7.5 veces más. Un servidor ocupado es más barato por token y más lento para cada usuario. Cada elección de tuning mueve uno de estos cuatro números y cuesta otro.

### Un planificador, no dos etapas

El motor no corre las dos fases como etapas separadas. En vLLM, cada paso del planificador tiene un presupuesto de tokens. Las solicitudes en corrida reciben primero su siguiente token de decodificación. El resto del presupuesto va a tokens de prompt, en fragmentos. Un paso de precarga es solo una solicitud con muchos tokens por computar.

## Seguimientos

- **Nivel 1:** ¿Cuál de los cuatro números importa más a alguien que lee una respuesta larga? Esperado: TPOT, la brecha media entre tokens, junto con el P99 ITL para las peores pausas.
- **Nivel 2:** ¿Por qué decodificación está limitado por memoria y precarga por matemática? Esperado: un paso de decodificación lee cada peso para hacer un token por solicitud, así que los bytes movidos dominan; un paso de precarga maneja cientos de tokens de prompt por pase, así que la matemática por byte es alta.
- **Nivel 3:** En la ejecución del manual, 64 usuarios obtuvieron unas ocho veces la salida de un usuario. ¿Por qué el costo por token y la espera por usuario se mueven en direcciones opuestas? Esperado: cada paso de decodificación lee los pesos una vez para todas las solicitudes en corrida, así que más solicitudes comparten una lectura; cada solicitud entonces espera un paso más largo.
- **Nivel 4:** La lección describe una fase de precarga y una fase de decodificación. ¿Qué tiene el planificador de vLLM en vez de eso? Esperado: un presupuesto de tokens por paso; las solicitudes en corrida toman primero su siguiente token y los fragmentos de prompt llenan el resto, de modo que un paso de precarga es una solicitud con muchos tokens por computar.

## Respuestas incorrectas

- "Throughput es el número a optimizar, y el resto sigue." Rendimiento es lo que paga el dueño de la GPU; los usuarios sienten el TTFT y las brechas entre tokens, y a 64 usuarios el servidor del manual escribió ocho veces los tokens mientras cada usuario esperó unas 7.5 veces más por token.
- "Prefill y decode corren como dos etapas separadas dentro del engine." El planificador de vLLM tiene un presupuesto de tokens por paso; las solicitudes en corrida reciben un token de decodificación primero y los fragmentos de prompt llenan el resto, así que las dos fases se mezclan en un paso.
- "TPOT e ITL son el mismo número." TPOT es el tiempo medio por token de salida para una solicitud; ITL es cada brecha entre dos tokens, y su P99 muestra las pausas que la media esconde.

## Enseñado en

El flujo del request está en [la sección de vLLM 101 sobre lo que le pasa a tu solicitud](../../../manuals/vllm-101/sections/1-3-understand-what-happens-to-your-request.md) y en [la lección de internos del engine de servicio](../../../phases/17-infrastructure-and-production/04-vllm-serving-internals/docs/en.md).