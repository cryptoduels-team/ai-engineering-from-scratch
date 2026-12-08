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

Un usuario envía un request de chat a un engine de servicio y la respuesta regresa en streaming, lenta al inicio y luego palabra por palabra. Describe qué hace la GPU desde que llega el request hasta el último token. Nombra las fases, y nombra los números que pondrías en un dashboard para cada una.

## Respuesta corta

Un request tiene dos fases. El prefill lee el prompt entero en un paso y escribe sus keys y values en la KV caché, así que la GPU está ocupada con matemática. El decode luego escribe un token por request por paso, y cada paso lee todos los pesos para hacerlo, así que la GPU espera memoria. Cuatro números las miden: TTFT para la espera antes del primer token, TPOT e ITL para el stream, y tokens de output por segundo para todo el servidor.

## Respuesta completa

### Prefill

El prefill maneja muchos tokens de prompt en un paso. Las keys y values de cada token de prompt entran a la KV caché. El paso hace mucha matemática por cada byte que lee, así que está limitado por cómputo. Un prompt largo atrasa el primer token.

### Decode

El decode hace un token nuevo por cada request en corrida en cada paso. El paso lee todos los pesos del modelo una vez para eso, sea cual sea el tamaño del batch. El paso mueve muchos bytes por poca matemática, así que está limitado por memoria. Esto es por qué un batch más grande es casi gratis por paso en un modelo dense: los pesos se leen una vez para todos los requests del paso.

### Los cuatro números

| Número | Qué mide | Quién lo siente |
|---|---|---|
| TTFT | la espera desde el request hasta el primer token, mayormente tiempo de cola y prefill | la persona que espera a que la respuesta empiece |
| TPOT | el tiempo medio entre tokens después del primero | la persona que lee una respuesta larga |
| ITL | cada brecha entre dos tokens; su P99 muestra los peores stalls | la persona que ve el stream detenerse y arrancar |
| Throughput | tokens de output por segundo para todos los usuarios juntos | la persona que paga la GPU |

Reporta los cuatro juntos. Un número de throughput solo esconde la latencia que sienten los usuarios.

### Lo que le hace la carga a ellos

El manual midió Qwen/Qwen3-30B-A3B con vLLM 0.31.0 desde un usuario hasta 64 usuarios a la vez:

| Usuarios a la vez | TTFT mediano | TPOT mediano | Tokens de output por segundo |
|---|---|---|---|
| 1 | 257 ms | 32.3 ms | 29.5 |
| 64 | 965 ms | 243.8 ms | 239.3 |

Con 64 usuarios el servidor escribió unas ocho veces más tokens por segundo. Cada usuario esperó casi cuatro veces más por el primer token, y cada token tomó unas 7.5 veces más. Un servidor ocupado es más barato por token y más lento para cada usuario. Cada elección de tuning mueve uno de estos cuatro números y cuesta otro.

### Un scheduler, no dos etapas

El engine no corre las dos fases como etapas separadas. En vLLM, cada paso del scheduler tiene un presupuesto de tokens. Los requests en corrida reciben primero su siguiente token de decode. El resto del presupuesto va a tokens de prompt, en chunks. Un prefill es solo un request con muchos tokens por computar.

## Seguimientos

- **Nivel 1:** ¿Cuál de los cuatro números importa más a alguien que lee una respuesta larga? Esperado: TPOT, la brecha media entre tokens, junto con el P99 ITL para los peores stalls.
- **Nivel 2:** ¿Por qué decode está limitado por memoria y prefill por matemática? Esperado: un paso de decode lee cada peso para hacer un token por request, así que los bytes movidos dominan; un paso de prefill maneja cientos de tokens de prompt por pass, así que la matemática por byte es alta.
- **Nivel 3:** En la corrida del manual, 64 usuarios obtuvieron unas ocho veces el output de un usuario. ¿Por qué el costo por token y la espera por usuario se mueven en direcciones opuestas? Esperado: cada paso de decode lee los pesos una vez para todos los requests en corrida, así que más requests comparten una lectura; cada request entonces espera un paso más largo.
- **Nivel 4:** La lección describe una fase de prefill y una fase de decode. ¿Qué tiene el scheduler de vLLM en vez de eso? Esperado: un presupuesto de tokens por paso; los requests en corrida toman primero su siguiente token y los chunks de prompt llenan el resto, de modo que un prefill es un request con muchos tokens por computar.

## Respuestas incorrectas

- "Throughput es el número a optimizar, y el resto sigue." Throughput es lo que paga el dueño de la GPU; los usuarios sienten el TTFT y las brechas entre tokens, y a 64 usuarios el servidor del manual escribió ocho veces los tokens mientras cada usuario esperó unas 7.5 veces más por token.
- "Prefill y decode corren como dos etapas separadas dentro del engine." El scheduler de vLLM tiene un presupuesto de tokens por paso; los requests en corrida reciben un token de decode primero y los chunks de prompt llenan el resto, así que las dos fases se mezclan en un paso.
- "TPOT e ITL son el mismo número." TPOT es el tiempo medio por token de output para un request; ITL es cada brecha entre dos tokens, y su P99 muestra los stalls que la media esconde.

## Enseñado en

El flow del request está en [la sección de vLLM 101 sobre lo que le pasa a tu request](../../../manuals/vllm-101/sections/1-3-understand-what-happens-to-your-request.md) y en [la lección de internos del engine de servicio](../../../phases/17-infrastructure-and-production/04-vllm-serving-internals/docs/en.md).