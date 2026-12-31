---
id: fp8-cleared-the-queue-at-64-users
title: FP8 cleared the queue at 64 users
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, system-design]
tags: [fp8, kv-pool, queue, capacity, quantization, goodput]
minutes: 20
lessons: [phases/17-infrastructure-and-production/08-inference-metrics-goodput]
manuals: [sglang-101#s-quantization, sglang-101#s-kv-bytes-per-token-and-the-kv-pool, vllm-101#s-fit-a-bigger-model-with-fp8-weights]
practice: []
cheatsheet: [quantization]
related: [scenarios/fp8-kv-scale-silently-one, scenarios/load-knee-and-admission-cap]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B in BF16, against Qwen/Qwen3-8B-FP8 with an FP8 KV cache
  hardware: una L4 con 24 GB de memoria
source:
  - manuals/sglang-101/capture/gpu/out-l4/server-load-c64-scheduler.log
  - manuals/sglang-101/capture/gpu/out-l4/server-load-default.log
  - manuals/sglang-101/capture/gpu/out-l4/server-load-fp8.log
  - manuals/sglang-101/capture/gpu/out-l4/server-fp8.log
  - manuals/sglang-101/capture/gpu/out-l4/gsm8k-fp8-accuracy.txt
  - manuals/sglang-101/sections/4-3-quantization.md
  - manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md
  - manuals/vllm-101/sections/2-5-fit-a-bigger-model-with-fp8-weights.md
---

## Situación

Un equipo sirve `Qwen/Qwen3-8B` en BF16 en una L4 para un asistente interno. Con 64 usuarios concurrentes el primer token mediano es de unos dieciocho segundos y la GPU reporta utilización completa. El ingeniero on-call lee una línea de decode del log del planificador: 38 requests corriendo, un token usage de 0.99 y 26 requests esperando. El primer plan del equipo es una segunda L4 y un load balancer adelante de la pareja.

Un compañero propone un checkpoint de este modelo en FP8, con una caché KV FP8 en la misma tarjeta. El equipo se preocupa por la accuracy, y por cambiar dos cosas a la vez. Tienes los registros de arranque de ambos servidores del mismo sweep, una línea de decode de cada uno con 64 usuarios, la ejecución de accuracy y la tabla del manual.

## Evidencia

- [una línea de decode de cada servidor con 64 usuarios](evidence/two-decode-lines-at-64-users.txt)
- [el servidor BF16 al arrancar: pesos y pool](evidence/bf16-pool.txt)
- [el servidor FP8 al arrancar: pesos y pool](evidence/fp8-pool.txt)
- [el arranque FP8: la detección del checkpoint y el warning sobre los scales](evidence/the-scale-warning.txt)
- [throughput y primer token de 1 a 64 usuarios, ambos servidores](evidence/the-sweep-table.txt)
- [lo que dice el log del scheduler sobre 64 usuarios, y el resultado de goodput](evidence/goodput-and-the-cause.txt)
- [accuracy GSM8K sobre 500 preguntas para las cuatro configuraciones de SGLang](evidence/accuracy-check.txt)

## Preguntas

1. Lee las dos líneas de decode. ¿Por qué el servidor BF16 corre 38 requests y no 64, y qué te dice la columna de usage?
2. De los dos listados de arranque, ¿qué dos números cambiaron, y cuál de ellos hizo crecer el pool?
3. El log FP8 imprime un warning sobre scaling factors. ¿Qué significa, y qué debes comprobar antes de confiar en él?
4. La tabla muestra FP8 más rápido también con un usuario. ¿Por qué el pool no explica esa fila?
5. Dos cosas cambiaron a la vez. ¿Qué puedes afirmar de este sweep, y qué medirías todavía antes del rollout?
6. ¿Qué target de goodput usó el manual, y qué entregó cada servidor con 64 usuarios?

## Recorrido

1. **Lee el pool en la línea de decode.** La línea BF16 contiene 23810 tokens con usage 0.99, así que el pool está lleno. Cada solicitud en el sweep lleva 512 tokens de entrada y 128 de salida, y el manual cuenta que el pool BF16 sostiene unas 37 tales requests. El servidor corrió 38 y estacionó las otras 26 en la cola, y cada solicitud estacionado sumó su espera a su propio primer token. La línea FP8 corre los 64 requests con 40635 tokens y usage 0.29 con cola vacía. La GPU estaba ocupada en ambos servidores, así que la utilización nunca mostró la diferencia. El pool sí.
2. **Lee lo que cambió al arrancar.** Dos números se movieron. Los pesos tomaron 15.28 GB en BF16 y 8.81 GB en FP8, y la memoria liberada fue al pool. El tipo de dato de la caché pasó de bfloat16 a float8_e4m3fn, lo que reduce a la mitad los bytes por token. Juntos el pool pasó de 24094 tokens a 142369, que el manual da como 5.91 veces más. El tipo de dato solo duplicaría el pool, y los pesos más pequeños dan el resto. Ambos servidores usaron una fracción de memoria, 0.85, así que la comparación es justa en memoria.
3. **Lee el warning.** El arranque FP8 detecta el checkpoint, luego imprime que no se proporcionaron scaling factors y que cada scale default a 1.0. El checkpoint lleva weight scales y nada de KV scales, así que cada clave y value se almacena con un scale de 1.0. El archivo de accuracy dice lo mismo en su primera línea. Antes de confiar en eso, busca en el weight index nombres de tensor que terminen en `k_scale` o `v_scale`, y lee el registro de carga por scales que el loader se saltó. El escenario en el otro motor muestra lo que pasa cuando un loader tira scales que existen.
4. **Lee la tabla con un usuario.** FP8 dio 24.53 tokens de salida por segundo contra 13.42, y un primer token de 140.72 ms contra 189.16 ms. Con un usuario el pool no importa, así que esta fila son los pesos. El decode en una L4 lee cada peso por cada token, y los pesos FP8 son la mitad de bytes; el manual da 39.66 ms por token contra 60.16 ms. Con 32 usuarios el primer token BF16 ya era 2,969.61 ms contra 199.09 ms, y con 64 usuarios era 18,348.57 ms contra 296.42 ms. El rendimiento BF16 cayó de 270.11 a 250.85 tokens por segundo entre 32 y 64 usuarios, porque más requests esperaron.
5. **Lee el goodput.** El target del manual era un primer token bajo 1 s y un tiempo por token bajo 100 ms. BF16 sirvió 0 requests por segundo dentro del target con 32 y con 64 usuarios. FP8 sirvió 2.87 requests por segundo dentro del target con 64. Ese es el número que un usuario siente, y es el número que va en la propuesta.
6. **Lee el chequeo de accuracy.** En las primeras 500 preguntas de GSM8K, 8-shot y greedy, las cuatro configuraciones de SGLang scorearon 458, 456, 458 y 460 correctas, y cada intervalo overlapa con cada otro. La ejecución no mostró una diferencia. Tampoco puede descartar una pérdida de unos pocos puntos a este tamaño de muestra, y cubre un modelo y un benchmark.

## Resolución

La cola era el pool. El pool BF16 de 24094 tokens sostenía unas 37 requests de esta forma, así que 26 de 64 usuarios esperaron, y la espera fue a su primer token. Pesos FP8 y una caché KV FP8 hicieron el pool 5.91 veces más grande en la misma tarjeta. Con 64 usuarios la cola estaba vacía, el primer token mediano era 296.42 ms, y el servidor entregó 2.87 requests por segundo dentro del target de goodput donde BF16 no entregó ninguno.

El equipo publica la pareja FP8 con tres condiciones escritas al lado del resultado. El sweep cambió los pesos y la caché juntos, así que la ganancia se reclama para la pareja, no para una sola. El KV scale era 1.0 en este checkpoint, y el chequeo del manual por scales en el index y en el log de carga queda registrado con el despliegue. El chequeo de accuracy sobre 500 preguntas acotó la pérdida en unos pocos puntos en un benchmark, así que el equipo lo repite en sus propios prompts antes del cambio. La segunda L4 espera hasta que el pool FP8 se llene.

## Desvíos

- "Compra una segunda L4 y balancea entre ambas." La cola venía de un pool de 24094 tokens que sostenía unas 37 requests. Una segunda tarjeta duplica el pool a doble costo, y el pool FP8 era 5.91 veces más grande en una tarjeta.
- "Cambia una sola cosa: mantén pesos BF16 y cambia solo la cache KV a FP8." Un experimento justo, y este sweep no lo corrió. La evidencia del manual para una caché FP8 sola es un reporte de campo, y esa cache necesita un archivo de scale.
- "La accuracy coincidió, así que FP8 es seguro para todo modelo." El chequeo cubrió un modelo, un benchmark y 500 preguntas. Acota la pérdida en unos pocos puntos, y un modelo diferente puede perder más.
- "FP8 es más rápido por token, así que cambia por velocidad." La posición del manual es elegir el tipo de dato de la cache KV por memoria, no por velocidad. Aquí la cola era el síntoma y el pool era la causa; la ganancia de velocidad con un usuario es un segundo efecto.

## Generaliza

Cuando las solicitudes se encolan mientras la GPU está ocupada, lee el pool antes de leer los kernels. Un pool lleno es un problema de capacidad, y la capacidad más barata en una tarjeta son los bytes por token: pesos más pequeños liberan memoria para la caché, y un tipo de dato de caché más pequeño duplica lo que cabe. Paga eso con un chequeo de accuracy en tu propia tarea, y escribe qué scale usó la caché.

## Enseñado en

El manual de SGLang corre esta pareja en la L4 en [la página de quantization](../../../manuals/sglang-101/sections/4-3-quantization.md#la-misma-prueba-en-una-l4-de-24-gb) y dimensiona el pool en [la página de KV bytes](../../../manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md), el manual de vLLM mide pesos FP8 con un pool fijo en [la página de FP8 weights](../../../manuals/vllm-101/sections/2-5-fit-a-bigger-model-with-fp8-weights.md), y [la lección de inference metrics](../../../phases/17-infrastructure-and-production/08-inference-metrics-goodput/) define el goodput que zanja la decisión.