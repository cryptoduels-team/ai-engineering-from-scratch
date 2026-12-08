---
id: read-three-scheduler-lines
title: Read three scheduler log lines
card: inference-serving
kind: code-reading
level: 2
roles: [inference-engineer]
rounds: [debugging, screen]
tags: [scheduler-log, radix-cache, kv-pool, prefill-batch, metrics]
minutes: 8
lessons: []
manuals: [sglang-101#s-the-scheduler-loop-and-schedule-policy, sglang-101#s-radixcache, sglang-101#s-reading-other-peoples-benchmarks]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Aquí hay tres líneas de dos engines de servicio bajo carga. Lee cada campo y dime qué estaba haciendo el servidor, qué sintieron los usuarios, y con cuál número actuarías.

```text
[2026-10-16 14:01:00] Prefill batch, #new-seq: 7, #new-token: 955, #cached-token: 15102, token usage: 0.05, #running-req: 1, #queue-req: 0, #pending-token: 0, cuda graph: False, input throughput (token/s): 1472.94
[2026-10-16 13:59:09] Decode batch, #running-req: 8, #token: 4075, token usage: 0.02, cuda graph: False, gen throughput (token/s): 98.37, #queue-req: 0
INFO 10-17 22:35:43 [loggers.py:320] Engine 000: Avg prompt throughput: 460.3 tokens/s, Avg generation throughput: 323.6 tokens/s, Running: 40 reqs, Waiting: 11 reqs, GPU KV cache usage: 99.5%, Prefix cache hit rate: 8.7%
```

## Respuesta corta

La primera línea es un prefill batch en SGLang que admitió 7 requests y computó 955 tokens de prompt nuevos mientras 15,102 venían del radix cache, con el pool 5 por ciento lleno y nada esperando: un workload de prefijo compartido con la caché trabajando. La segunda es un paso de decode para 8 requests en corrida a 98.37 tokens por segundo con la cola vacía: un servidor sano y con carga ligera. La tercera es vLLM con el pool lleno: 40 en corrida, 11 esperando, la caché 99.5 por ciento usada y una tasa de hit de 8.7 por ciento, así que los requests nuevos esperan memoria, y el número con el que se actúa es el pool.

## Respuesta completa

### La línea de prefill de SGLang, campo por campo

- `#new-seq` es cuántos requests admite este prefill batch: 7.
- `#new-token` es cuántos tokens de prompt computa: 955. `#cached-token` es cuántos reusó del árbol radix: 15,102. Siete requests compartieron un system prompt largo que un request anterior había computado, así que solo sus preguntas eran nuevas.
- `token usage` es la proporción del pool KV sostenida por requests en corrida y prefijos cacheados juntos: 0.05, así que el pool está casi vacío.
- `#running-req` cuenta los requests que están decodeando: 1. `#queue-req` cuenta los requests que esperan: 0. `#pending-token` cuenta los tokens de requests admitidos que aún no tienen prefill: 0.
- `cuda graph` dice si el paso reprodujo un graph capturado. False es lo esperado en una plataforma sin graphs, que es de donde vino esta línea.
- `input throughput` es la velocidad de prefill de este batch: 1,472.94 tokens por segundo.

El mismo benchmark sin la radix cache llenó tres prefill batches de hasta 4,096 tokens para ocho requests, cada uno con `#cached-token: 0`. El 4,096 es el tamaño del chunked prefill.

### La línea de decode

SGLang imprime una línea por prefill batch y una línea de decode cada 40 pasos de decode por defecto. Esta muestra 8 requests decodeando juntos, 4,075 tokens sostenidos, 2 por ciento del pool usado, 98.37 tokens de output por segundo, y sin cola. Las líneas previas a ella en la misma corrida muestran cómo se formó el batch: un request admitido mientras 7 esperaban, luego los otros 7 admitidos juntos con 3,553 tokens nuevos a 1,914 tokens por segundo, luego los 8 decodeando como un batch. El batching del prefill es de donde viene el throughput, y el log muestra que pasa.

### La línea de stats de vLLM

`Running` y `Waiting` son los requests en corrida y en cola: 40 y 11. `GPU KV cache usage` es la proporción del pool en uso: 99.5 por ciento. `Prefix cache hit rate` es la proporción de tokens de prompt que vinieron de la caché: 8.7 por ciento. Los throughputs de prompt y generación dicen qué hizo el engine en el intervalo: prefilleó prompts nuevos a 460.3 tokens por segundo mientras 40 requests decodeaban, así que cada prefill nuevo compartió el paso con los streams en corrida. En esa corrida, a 64 usuarios en una L4, el primer token mediano fue de 10,953 ms y la brecha P99 entre tokens de 1,363 ms. La tasa de hit baja no es una falla: el benchmark envió prompts únicos, así que había poco que compartir.

### Con qué actuar

- Línea 1: nada. Confirma que los hits persistan a medida que crece el working set, porque los prefijos cacheados viven en el mismo pool que los requests en corrida.
- Línea 2: nada. El servidor tiene room; un sweep te diría cuánto.
- Línea 3: el pool. Crécelo con una caché FP8 o pesos FP8, o corre menos usuarios por réplica. Un tope en el conteo en corrida solo escogaría quién espera.

Lee también la línea del pool en el arranque. En la misma tarjeta decía `GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x`, y el 2.94 asume que cada request llena la longitud máxima.

### Lo que las líneas no muestran

Ninguna muestra el reloj de la GPU, el cliente que envió la carga, o si la caché fue vaciada antes de la corrida. Eso pertenece al resultado junto a las líneas.

## Seguimientos

- **Nivel 2:** En la primera línea, ¿por qué el conteo cacheado es tan mucho mayor que el conteo nuevo? Esperado: los 7 requests compartieron un system prompt largo que un request anterior ya había computado, así que el árbol lo sirvió y solo las preguntas eran nuevas; la corrida sin caché del mismo benchmark mostró batches de 4,096 tokens nuevos y cero cacheados.
- **Nivel 3:** La tasa de hit en la tercera línea lee 8.7 por ciento. ¿Está rota la caché? Esperado: no; el benchmark aleatorio envía prompts únicos, así que hay poco que compartir; la tasa de hit es una propiedad de los prompts, y el número que importa en esa línea es el pool al 99.5 por ciento con 11 esperando.
- **Nivel 3:** ¿Qué incluye el campo token usage, y cuándo debería preocuparte? Esperado: la proporción del pool sostenida por requests en corrida y por prefijos cacheados juntos; cerca de 1.0 el pool está lleno, los requests nuevos encolan, y los prefijos cacheados se evictionan.
- **Nivel 4:** ¿Ayudaría al servidor de la tercera línea un tope en los requests en corrida? Esperado: no; el pool está lleno, así que un tope solo escoge quién espera y mueve la espera al primer token; crece el pool con una caché FP8 o pesos FP8, o corre menos usuarios por réplica.

## Respuestas incorrectas

- "Una tasa de hit de 8.7 por ciento significa que el prefix cache está mal configurado." Los prompts únicos tienen poco que compartir; la tasa de hit refleja los prompts, y el mismo engine leyó mucho más alto en una corrida de prefijo compartido.
- "Token usage en 0.05 significa que el servidor está casi ocioso." Significa que el pool está casi vacío; la GPU aun puede estar ocupada, como muestran los 1,472.94 tokens de prompt por segundo; lee los conteos en corrida y en cola para la carga.
- "cuda graph: False significa que algo está mal." Dice que el paso no reprodujo un graph capturado, lo cual es esperado en una plataforma sin graphs y durante un prefill batch; en CUDA, leelo en las líneas de decode.
- "Waiting: 11 es una cola pequeña, así que ignórala." Con el pool al 99.5 por ciento cada request en espera espera a que un request en corrida termine, y a 64 usuarios en esa tarjeta el primer token mediano fue de 10,953 ms; el pool es el límite.

## Enseñado en

[The scheduler loop and --schedule-policy](../../../manuals/sglang-101/sections/2-2-the-scheduler-loop-and-schedule-policy.md) y [RadixCache](../../../manuals/sglang-101/sections/3-3-radixcache.md) explican las líneas de SGLang, y [Reading other people's SGLang benchmarks](../../../manuals/sglang-101/sections/5-3-reading-other-peoples-benchmarks.md) muestra la línea de stats de vLLM con el pool lleno.