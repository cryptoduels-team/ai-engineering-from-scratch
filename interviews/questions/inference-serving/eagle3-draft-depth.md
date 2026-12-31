---
id: eagle3-draft-depth
title: Pick the EAGLE3 draft depth for your concurrency
card: inference-serving
kind: tradeoff
level: 3
roles: [inference-engineer]
rounds: [design-review, ml-depth]
tags: [speculative-decoding, eagle3, draft-depth, concurrency, clock]
minutes: 10
lessons: []
manuals: [vllm-101#s-speed-up-decode-with-eagle3]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Enciendes un modelo proponente EAGLE3 para Qwen/Qwen3-8B en una L4 y debes fijar `num_speculative_tokens`. La configuración del modelo proponente sugiere un valor, pero quieres fijarlo tú mismo. ¿Cómo eliges, y cómo se mueve el valor correcto con el número de usuarios?

## Respuesta corta

Fija la profundidad tú mismo y prueba varios valores con el nivel de concurrencia real, porque la profundidad que rinde baja a medida que más usuarios comparten cada paso. En nuestra L4 con reloj fijado a 32 usuarios, la profundidad 3 dio 333.6 tokens de salida por segundo contra 208.8 sin especulación, y la profundidad 5 cayó de vuelta a 289.5, así que los tokens propuestos extra costaron más de lo que devolvieron. A un usuario las profundidades 3 y 5 empataron, así que empieza en 3 y muévelo solo con una medición.

## Respuesta completa

### Por qué importa la profundidad

Un modelo proponente más profundo puede dar más tokens por cada pass del modelo objetivo, pero cada token propuesto también cuesta trabajo en la comprobación. Con un usuario la GPU tiene cómputo de sobra en cada paso, así que los tokens propuestos extra son casi gratis. Con muchos usuarios cada paso ya está lleno, y los tokens propuestos equivocados toman cómputo de tokens reales.

### El barrido

Profundidades 1, 3 y 5 contra la especulación desactivada, con el reloj fijado en 900 MHz, 512 tokens de entrada y 128 de salida, dos semillas cada una:

| Usuarios | Config | TPOT mediano | Salida tok/s | Reloj SM mediano |
|---|---|---|---|---|
| 32 | sin especulación | 119.9 ms | 208.8 | 881 MHz |
| 32 | profundidad 1 | 100.4 ms | 271.1 | 900 MHz |
| 32 | profundidad 3 | 77.8 ms | 333.6 | 900 MHz |
| 32 | profundidad 5 | 83.7 ms | 289.5 | 885 MHz |
| 1 | profundidad 1 | 39.4 ms | 22.4 | 900 MHz |
| 1 | profundidad 3 | 27.8 ms | 31.3 | 900 MHz |
| 1 | profundidad 5 | 26.2 ms | 31.7 | 900 MHz |

A 32 usuarios la profundidad 3 dio 1.6 veces la salida de la especulación desactivada, y su rango de semillas no se solapó con ninguna otra config. A un usuario la profundidad 3 recortó el tiempo por token de 39.4 a 27.8 ms contra la profundidad 1, y la profundidad 5 fue igual dentro de las semillas. La ejecución sin especulación a un usuario cayó a 210 MHz, por debajo del lock, así que el manual no la compara.

### El flujo se vuelve más a salto de mata

El TPOT mediano bajó, pero las brechas entre grupos de tokens crecieron. A 32 usuarios el ITL mediano subió de 84 ms sin especulación a 133 ms con profundidad 3. Cada paso ahora envía varios tokens a la vez, así que el flujo llega en grupos más grandes y menos frecuentes.

### Los límites del resultado

La ganancia se sostiene para prompts aleatorios y salidas de 128 tokens. Otros equipos encontraron que los prompts sintéticos exageran la ganancia en prompts reales y que la mejor profundidad cambia con el tamaño del lote. Un estudio vio la longitud de aceptación caer de unos 3.7 a unos 1.5 en respuestas que corrían hacia 20,000 tokens. La prueba del propio manual hasta 4,096 tokens no vio una caída constante; la aceptación se quedó cerca de 2.1 a 2.8 tokens por paso. Así que prueba en tus propias respuestas largas antes de confiar en la ganancia.

### Fija el reloj antes de comparar

Las primeras corridas de EAGLE3 no tenían lock. A un usuario la ejecución sin especulación corrió a 210 MHz y la ejecución EAGLE3 a unos 1,400 MHz. Una brecha tan grande esconde el efecto de la especulación, así que esas corridas se apartaron. Fija el reloj SM con la herramienta del driver antes de una comparación y libéralo después, y compara dos ejecuciones solo al mismo reloj.

### Escoge

- Empieza en 3 para Qwen3-8B con este draft. Dio la mejor salida a 32 usuarios y empató a uno.
- Para un servidor ocupado, barre la profundidad en tu propio modelo; la profundidad 5 perdió salida a 32 usuarios aquí.
- Si la carga cambia mucho a lo largo del día, vLLM puede fijar la profundidad por tamaño de lote con `num_speculative_tokens_per_batch_size`. El manual no lo probó.
- Lee los dos contadores, `spec_decode_num_draft_tokens` y `spec_decode_num_accepted_tokens`, y divide; lee el P99 ITL y el P99 TTFT, no solo la mediana.

## Seguimientos

- **Nivel 3:** ¿Por qué la profundidad 5 perdió contra la profundidad 3 a 32 usuarios pero empató a un usuario? Esperado: a un usuario el paso tiene cómputo de sobra, así que dos tokens propuestos más son casi gratis; a 32 usuarios el paso está lleno, y cada token propuesto rechazado toma cómputo de tokens reales.
- **Nivel 3:** El tiempo mediano por token bajó y los usuarios aun decían que el flujo se sentía desigual. ¿Por qué? Esperado: cada paso ahora envía varios tokens a la vez, así que los tokens llegan en grupos más grandes y menos frecuentes; el ITL mediano subió de 84 a 133 ms con profundidad 3 y 32 usuarios.
- **Nivel 4:** Tu carga oscila de 2 usuarios de noche a 32 de día. ¿Qué fijas? Esperado: barre la profundidad en ambas cargas, porque la profundidad que rinde baja con el lote; vLLM puede fijar la profundidad por tamaño de lote, lo cual el manual no probó, así que mide antes de confiar en ello.

## Respuestas incorrectas

- "Más profundo es mejor, porque más tokens propuestos significan más tokens por paso." A 32 usuarios la profundidad 5 dio 289.5 tokens por segundo contra 333.6 con profundidad 3; los tokens propuestos extra costaron más cómputo del que devolvieron.
- "Deja la profundidad fuera y deja que la config del draft decida." Entonces no sabes qué corre; fíjala tú mismo para que el número en el comando sea el número que mediste.
- "Compara la especulación con la baseline a un usuario y envía la razón." La referencia de un usuario corrió a 210 MHz mientras la ejecución EAGLE3 corrió cerca de 1,400 MHz, así que la razón midió el reloj; compara al mismo reloj y a la concurrencia a la que sirves.
- "La ganancia en el dataset aleatorio transfiere al chat." Los prompts sintéticos exageran la ganancia y la aceptación puede caer en respuestas largas; mide la aceptación en tu propio tráfico con largos de salida reales y sin ignore-eos.

## Enseñado en

[Speed up decode with EAGLE3](../../../manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md) tiene el sweep de profundidad, las tablas de aceptación y la regla del reloj.