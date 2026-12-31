---
id: fp8-kv-scale-silently-one
title: FP8 KV scales silently at 1.0
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [fp8, kv-cache, quantization, attention-backend, accuracy, scales]
minutes: 20
lessons: []
manuals: [vllm-101#s-fit-more-users-with-an-fp8-kv-cache, vllm-101#s-change-the-attention-backend-only-for-a-reason, vllm-101#s-ref-incident-index, sglang-101#s-quantization]
practice: []
cheatsheet: [quantization]
related: []
updated: 2026-11-03
system:
  version: vLLM 0.31.0
  model: Qwen/Qwen3-8B
  hardware: una L4 con 24 GB de memoria
source:
  - manuals/vllm-101/capture/gpu/incidents/l4-vllm-kv-fp8-flashinfer-attention-jit.txt
  - manuals/vllm-101/capture/gpu/out-l4/gsm8k-fp8-accuracy.txt
  - manuals/vllm-101/sections/2-4-fit-more-users-with-an-fp8-kv-cache.md
  - manuals/vllm-101/sections/r-3-incident-index.md
---

## Situación

Un equipo sirve `Qwen/Qwen3-8B` en una L4. Las solicitudes se encolan porque el pool KV está lleno, así que añaden `--kv-cache-dtype fp8` para almacenar cada valor en caché en un byte en vez de dos. El primer arranque falla con un error de compilador desde una librería de kernels. Un compañero añade una opción de backend, el servidor arranca, y un benchmark rápido muestra el tiempo por token un poco más bajo que antes.

Antes del rollout, el equipo corre GSM8K en sus primeras 500 preguntas en BF16 y en FP8 y ve la misma accuracy dentro de las barras de error. Publican. En la revisión, un staff engineer hace una pregunta: "Which scale did the cache use?" Nadie sabe. El modelo de producción no es este, es una familia más nueva cuyo checkpoint viene con scales calibrados.

## Evidencia

- [el primer arranque con una cache KV FP8 en la L4](evidence/first-start-fails.txt)
- [la cache KV FP8 con el backend Triton contra el default BF16, pool mantenido fijo](evidence/speed-at-a-fixed-pool.txt)
- [accuracy GSM8K de las cuatro configuraciones en ambos motores](evidence/accuracy-check.txt)
- [tres filas del índice de incidentes a 0.31.0](evidence/known-loader-bugs.txt)
- [el chequeo del manual por scales en el checkpoint y en el log de arranque](evidence/the-check.txt)

## Preguntas

1. El servidor eligió un attention backend distinto cuando cambió el tipo de dato de la KV. ¿Por qué el tipo de dato decide el backend, y por qué ese backend falló en este host?
2. Dos cosas cambiaron entre las ejecuciones BF16 y FP8 en la tabla de velocidad. ¿Qué puedes afirmar de ella, con qué conteo de usuarios, y qué no puedes afirmar?
3. ¿Qué es un KV scale, qué le hace un scale de 1.0 a un valor FP8, y para qué checkpoints 1.0 es la única opción?
4. Cada intervalo en la tabla de accuracy overlapa. ¿Qué prueba eso, y qué no pueden descartar 500 preguntas?
5. El checkpoint de producción lleva scales calibrados. Da los tres chequeos, en orden, que prueban que el servidor en corrida los usa.

## Recorrido

Empieza por el arranque fallido. La segunda línea muestra la elección de backend: `FLASHINFER` de entre los dos candidatos `FLASHINFER` y `TRITON_ATTN`. FlashAttention falta en esa lista. En una L4, vLLM intenta FlashAttention primero, pero a 0.31.0 FlashAttention lee una caché KV FP8 solo en GPUs de data center Hopper y Blackwell, y la L4 es una GPU Ada con SM 8.9. Así que vLLM se movió al siguiente backend en su lista. FlashInfer construye sus kernels en el primer arranque, y la cuarta línea muestra esa construcción fallando porque el compilador CUDA y los encabezados CUDA vinieron de releases diferentes. El fix es `--attention-backend TRITON_ATTN`, que lee una caché KV FP8 sin esa construcción, más `VLLM_USE_FLASHINFER_SAMPLER=0` porque el sampler falla al construirse del mismo modo.

La tabla de velocidad mantiene el pool en 24,096 tokens en ambas corridas, así que no muestra el pool más grande en absoluto. Muestra el cambio de velocidad. Con un usuario, FP8 fue 2.3 por ciento más rápido por token, 101.8 contra 104.1 ms, al mismo clock de 210 MHz, y los rangos de la semilla no overlapaban. Con 32 usuarios los rangos de la semilla overlapaban y la ejecución FP8 tenía el clock más alto, 480 contra 450 MHz, así que ninguna afirmación sostiene ahí. Dos cosas cambiaron juntas, el tipo de dato de la KV y el backend, así que ni siquiera la ganancia con un usuario puede atribuirse al tipo de dato solo.

La tabla de accuracy empieza con la sentencia que responde al staff engineer. Ningún checkpoint lleva KV scales, así que las ejecuciones de KV FP8 usaron un scale de 1.0. Un valor FP8 tiene pocos bits, y un scale mapea el rango de las claves y values reales sobre ese rango. Sin un scale calibrado el servidor almacena los valores tal cual. Para este modelo el resultado fue 454 de 500 correctas contra 459 en BF16, 90.8 por ciento contra 91.8, con intervalos de 87.9 a 93.0 y 89.1 a 93.9. Cada intervalo overlapa con cada otro. Eso significa que la ejecución no mostró una diferencia. No significa que no haya ninguna. Con 500 preguntas el test no puede descartar una pérdida de unos pocos puntos, y cubre un modelo y un benchmark.

El índice de incidentes añade la parte que hace la pregunta peligrosa. El issue 54623 reporta que la familia de modelos Qwen3.5 nunca carga los KV scales de su checkpoint, así que una caché KV FP8 corre en scale 1.0 incluso cuando el checkpoint tiene scales calibrados. El issue 60333 reporta lo mismo para un loader de draft MTP. Ambos están abiertos a 0.31.0. Así que un checkpoint con scales no prueba que el servidor los use.

El último listado da el chequeo. Busca en el weight index nombres de tensor que terminen en `k_scale` o `v_scale`. Sin salida significa que el checkpoint no tiene scales. Luego lee el registro de arranque por el warning `Using KV cache scaling factor 1.0`. Si el checkpoint tiene scales y el warning aún está, el loader los tiró. Por último, corre tus propios prompts con y sin FP8 y compara las respuestas.

## Resolución

El incidente es una pregunta faltante, no un crash. Para `Qwen/Qwen3-8B` un scale de 1.0 era la única opción, y el chequeo de accuracy sobre 500 preguntas no pudo distinguir las dos configuraciones. Para el modelo de producción el equipo tuvo que probar tres cosas antes del rollout: que el checkpoint contiene tensors `k_scale` y `v_scale`, que el registro de arranque no imprime el warning del scale 1.0, y que una muestra de sus propios prompts da las mismas respuestas con y sin FP8.

También tuvieron que leer la línea del backend después de cada cambio al tipo de dato de la KV. En esta L4 el cambio movió al servidor de FlashAttention a Triton, y la tabla de velocidad midió ese movimiento tanto como al tipo de dato. Escribe el backend, el scale y el intervalo de accuracy al lado del resultado, y mantén el test de accuracy en tu propia tarea, porque un modelo con un layout de attention diferente puede perder más.

## Desvíos

- "La accuracy coincidió, así que FP8 es seguro para todo modelo." El chequeo cubrió un modelo sin scales, un benchmark y 500 preguntas. No podía descartar una pérdida de unos pocos puntos, y un modelo diferente puede perder más.
- "El checkpoint tiene scales, así que el servidor los usa." A 0.31.0 dos issues abiertos reportan loaders que tiran los scales y corren a 1.0. Solo el registro de arranque prueba qué usó el servidor.
- "FP8 puso cada token 2.3 por ciento más rápido, así el tipo de dato valió la pena." El backend cambió en la misma corrida, y la ganancia solo sostuvo con un usuario. La tabla no puede decir qué cambio la dio.
- "Arregla el error de compilador para que FlashInfer construya." Eso es una reparación de host, no una decisión de serving. El backend Triton lee la caché FP8 sin la construcción, y la línea del backend en el registro indica cuál corre.

## Generaliza

Un almacén cuantizado necesita un scale, y un scale default de 1.0 es una elección silenciosa que el servidor hace por ti. Cada vez que cambies un tipo de dato, lee las tres líneas que se siguen de él: qué kernel corre ahora, qué scale usa, y qué puede y no puede detectar el chequeo de calidad a su tamaño de muestra. Un test que no muestra una diferencia acota la pérdida, no la quita.

## Enseñado en

El manual de vLLM enciende la cache KV FP8 y chequea los scales en [la página de FP8 KV cache](../../../manuals/vllm-101/sections/2-4-fit-more-users-with-an-fp8-kv-cache.md), explica la elección de backend en [la página de attention backend](../../../manuals/vllm-101/sections/4-5-change-the-attention-backend-only-for-a-reason.md) y lista los issues de loader abiertos en [el índice de incidentes](../../../manuals/vllm-101/sections/r-3-incident-index.md), y el manual de SGLang corre el mismo chequeo de accuracy en [su página de quantization](../../../manuals/sglang-101/sections/4-3-quantization.md).