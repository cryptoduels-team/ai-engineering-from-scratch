---
id: speculation-on-real-prompts
title: Speculation won the benchmark and lost in production
card: inference-serving
kind: debug
level: 3
roles: [inference-engineer]
rounds: [debugging, ml-depth]
tags: [speculative-decoding, eagle3, kv-pool, max-running-requests, datasets]
minutes: 10
lessons: []
manuals: [sglang-101#s-speculative-decoding]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un compañero hizo benchmark de EAGLE-3 en Qwen/Qwen3-8B en una L4 con el dataset aleatorio y vio el tiempo por token caer a la mitad a 8 usuarios. En producción, con 32 usuarios de chat concurrentes, el rendimiento de salida no subió y el primer token llegó más tarde. La longitud de aceptación en el registro se ve bien. ¿Qué pasó?

## Respuesta corta

Dos cosas, y la longitud de aceptación esconde ambas. En una tarjeta de 24 GB los pesos del modelo proponente tomaron espacio del espacio de caché: el espacio de caché KV cayó de 24,094 a 9,951 tokens, unas 15 de las solicitudes de 640 tokens, de modo que a 32 usuarios la mayoría de las solicitudes esperaron un slot y el primer token mediano pasó de 2,970 a 8,040 ms. El dataset también importa: a 32 usuarios EAGLE-3 dio 1.6 veces la salida en prompts de GSM8K y de código y nada más de salida en el conjunto aleatorio o en ShareGPT, porque el modelo proponente solo rinde cuando la GPU tiene tiempo ocioso que gastar en predicciones.

## Respuesta completa

### El barrido de la L4

El servidor por defecto contra el servidor EAGLE-3 con el modelo proponente `Tengyunw/qwen3_8b_eagle3`, tres semillas por punto, 512 tokens de entrada y 128 de salida:

| Concurrencia | TPOT mediano por defecto | TPOT mediano EAGLE-3 | Salida tok/s por defecto | Salida tok/s EAGLE-3 |
|---|---|---|---|---|
| 1 | 60.16 ms | 25.61 ms | 13.42 | 31.81 |
| 8 | 66.01 ms | 35.58 ms | 112.62 | 181.55 |
| 32 | 96.18 ms | 43.82 ms | 270.11 | 269.42 |
| 64 | 107.42 ms | 51.50 ms | 250.85 | 245.34 |

La longitud de aceptación fue de 2.73 a 2.74 tokens por paso en toda concurrencia. Cada token salió 1.6 a 2.3 veces más rápido en toda carga. Desde la concurrencia 32 el servidor entregó nada más de tokens por segundo que el valor predeterminado.

### El espacio de caché explica la primera mitad

El registro de arranque del servidor EAGLE-3 muestra el precio de un modelo proponente en una tarjeta pequeña. El modelo objetivo solo tenía un espacio de caché de 24,094 tokens. Con el modelo proponente cargado, el espacio de caché sostuvo 9,951 tokens, unas 15 solicitudes de 640 tokens, y el modelo proponente tomó cerca del 60 por ciento del espacio de caché. Con 15 solicitudes en el espacio de caché, el resto esperó un slot. En la concurrencia 32 el primer token mediano fue de 8,040 ms con EAGLE-3 y 2,970 ms sin él.

La misma línea del registro muestra `max_running_requests=48`. Los controladores especulativos fijan ese tope cuando tú no lo fijas, con una advertencia que se envía antes de la primera solicitud. En la GB10, donde el espacio de caché tenía margen, el tope fue el límite en vez de eso: a 64 usuarios el rendimiento aún fue más alto con especulación, 276.32 contra 235.38 tokens por segundo, pero el primer token mediano fue de 7,772 ms contra 557 ms, porque 16 solicitudes esperaron detrás de los 48.

### El dataset explica la segunda mitad

El dataset aleatorio en esta versión toma el primer turno de las conversaciones de ShareGPT y lo corta o repite a 512 tokens, con el token final ignorado. El manual luego corrió el mismo sweep de la L4 en cuatro datasets con el reloj fijado en 900 MHz y un flush antes de cada ejecución:

| Dataset | TPOT mediano a 8 usuarios, por defecto / EAGLE-3 / NGRAM | Salida tok/s a 32 usuarios, por defecto / EAGLE-3 / NGRAM |
|---|---|---|
| aleatorio | 67.6 a 68.2 / 33.8 a 39.4 / 68.2 a 71.4 ms | 250 a 254 / 239 a 242 / 236 a 250 |
| ShareGPT | 66.4 a 68.6 / 39.5 a 43.1 / 69.5 a 72.4 ms | 281 a 288 / 277 a 283 / 245 a 256 |
| GSM8K | 65.5 / 33.3 a 34.3 / 54.6 a 55.0 ms | 397 / 648 a 660 / 433 a 435 |
| código | 65.9 a 66.4 / 36.8 / 58.2 a 58.8 ms | 365 a 366 / 566 a 581 / 377 a 386 |

EAGLE-3 recortó el tiempo por token casi a la mitad a 8 usuarios en cada dataset, con una longitud de aceptación de 2.35 a 2.78. A 32 usuarios dio 1.6 veces la salida en GSM8K y código. En el conjunto aleatorio y ShareGPT no dio más salida, y su primer token llegó 2 a 3 veces más tarde, porque el modelo proponente tomó espacio del espacio de caché que la cola necesitaba. NGRAM ayudó solo en GSM8K y código, por unas 1.1 a 1.2 veces a 8 usuarios, y en los otros dos conjuntos fue más lento, con un P99 ITL de 244 a 779 ms.

### La tarjeta y el modelo deciden

La misma feature en la GB10 con el mixture-of-experts Qwen3-30B-A3B sostuvo su ganancia en toda carga, tiempos por token 1.56 a 1.89 veces más cortos, y aun dio 1.17 veces el rendimiento a 64 usuarios. La lectura del manual: un modelo dense lee todos sus pesos por paso, así que un lote más grande ya usa el cómputo de sobra, mientras que el modelo de expertos lee solo los expertos que los tokens del paso eligieron y el verify pass puntúa cuatro posiciones con pesos que ya leyó. Eso es un modelo y una GPU.

Otros equipos encontraron los mismos límites. Un estudio de evaluación de rendimiento encontró que los prompts sintéticos exageraban el rendimiento especulativo 23 por ciento en promedio, que la mejor longitud de propuesta caía a 1 a medida que crecía el lote, y que los ids de tokens aleatorios dejaban 20 a 30 por ciento de los expertos ociosos en algunas capas. Un estudio de 2025 sobre benchmarks de servicio vio el TPOT mediano 1.3 veces más bajo y el P99 TPOT 1.16 veces más alto con especulación, y un primer token más tarde porque el modelo proponente corre su propio precarga.

### Qué hacer

1. Lee la línea `KV Cache is allocated` del servidor especulativo y compárala con la del servidor plano.
2. Fija `--max-running-requests` tú mismo, desde la concurrencia donde tu sweep muestra que la especulación aun gana.
3. Haz benchmark con tus propios prompts y largos de salida reales, con `--disable-ignore-eos`, y lee `accept len` sobre ellos.
4. Compara el P99 ITL y el P99 TTFT, no solo la mediana.
5. Enciende la especulación para tráfico interactivo con unas cuantas solicitudes por réplica; déjala apagada para jobs batch y para alta concurrencia en una tarjeta donde el espacio de caché es el límite.

## Seguimientos

- **Nivel 3:** El registro mostró 2.73 tokens aceptados por paso sea cual sea la carga. ¿Por qué eso no predijo el rendimiento? Esperado: la aceptación mide qué tan bien predice el modelo proponente, no si la GPU tiene tiempo ocioso para las predicciones o si el espacio de caché tiene margen; el modelo proponente tomó espacio del espacio de caché, la cola creció, así que cada token fue más rápido y el servidor no.
- **Nivel 3:** ¿Qué líneas del arranque debió leer el compañero? Esperado: la línea del caché KV asignado, 9,951 tokens contra 24,094 sin el modelo proponente, y el tope de solicitudes en corrida de 48 que la especulación fija cuando tú no.
- **Nivel 4:** En la GB10 con Qwen3-30B-A3B la ganancia se sostuvo a 64 usuarios. ¿Por qué un modelo de expertos se comportaría diferente? Esperado: un modelo dense lee todos sus pesos por paso y un lote más grande ya usa el cómputo de sobra; el modelo de expertos lee solo los expertos que los tokens del paso eligieron, y el verify pass puntúa cuatro posiciones con pesos que ya leyó, así que la ganancia se sostuvo en 1.56 veces o más; el manual llama a esto una lectura de un modelo y una GPU.

## Respuestas incorrectas

- "La longitud de aceptación está bien, así que la especulación está trabajando." Mide las predicciones del modelo proponente, no al servidor; en la L4 cada token salió 1.6 a 2.3 veces más rápido en toda carga y el servidor entregó nada más de tokens por segundo desde 32 usuarios.
- "Los prompts aleatorios son texto real, así que el benchmark es realista." El conjunto aleatorio corta o repite el primer turno de las conversaciones de ShareGPT a 512 tokens con el token final ignorado; en prompts de GSM8K y de código la especulación dio 1.6 veces la salida a 32 usuarios, y en ShareGPT no dio ninguno.
- "Sube --max-running-requests para dejar entrar más usuarios." En la L4 el espacio de caché sostuvo unas 15 solicitudes, así que un tope más alto no cambia nada; el espacio de caché era el límite, y el modelo proponente tomó cerca del 60 por ciento de él.
- "Usa NGRAM en vez de eso, no necesita pesos de draft." Ayudó solo en GSM8K y código, por unas 1.1 a 1.2 veces a 8 usuarios, y en los otros dos conjuntos fue más lento con un P99 ITL de 244 a 779 ms.

## Enseñado en

[La sección de speculative decoding de SGLang](../../../manuals/sglang-101/sections/4-4-speculative-decoding.md) tiene los sweeps de la L4 y la GB10 y la prueba de los cuatro datasets.