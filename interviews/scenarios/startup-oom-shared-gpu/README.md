---
id: startup-oom-shared-gpu
title: Startup out of memory on a shared GPU
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, screen]
tags: [oom, startup, gpu-memory-utilization, max-model-len, shared-gpu, kv-pool]
minutes: 15
lessons: []
manuals: [vllm-101#s-fix-out-of-memory-at-startup, vllm-101#s-count-the-memory-before-you-pick-a-gpu, vllm-101#s-check-that-the-server-is-healthy, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: [serving-engines-compared]
related: [inference-serving/kv-pool-users-fit]
updated: 2026-11-03
system:
  version: vLLM 0.31.0
  model: Qwen/Qwen3-8B
  hardware: la segunda L4 compartida de un nodo de dos GPU, con procesos de otro equipo encima
source:
  - manuals/vllm-101/capture/gpu/out-l4/livecheck-2026-10-22.txt
  - manuals/vllm-101/capture/gpu/incidents/l4-gpu1-vllm-maxlen-oom.txt
  - manuals/vllm-101/sections/2-2-fix-out-of-memory-at-startup.md
---

## Situación

El ingeniero de guardia despliega `Qwen/Qwen3-8B` con vLLM en la segunda GPU L4 de un nodo. Los pods de otro equipo ya ocupan parte de su memoria. El servidor se detiene antes de informar del tamaño de la caché KV. El registro termina con un `ValueError` que indica una longitud máxima de 40,960 tokens.

Un compañero reconoce el error y configura dos opciones: `--gpu-memory-utilization 0.83`, para dejar margen al otro equipo, y `--max-model-len 2928`, para que la longitud coincida con los 2,928 tokens de caché que necesitan para una prueba. El servidor vuelve a fallar con un mensaje casi idéntico. El ingeniero propone subir la fracción de memoria a 0.95 y volver a intentarlo.

## Evidencia

- [Primer arranque con la longitud máxima predeterminada del modelo](evidence/default-length-fails.txt)
- [Segundo arranque con la longitud máxima ajustada a la capacidad de caché prevista](evidence/tight-length-fails.txt)
- [Arranque en la misma GPU compartida que sí llegó a mostrar la capacidad de la caché](evidence/a-start-that-works.txt)
- [Tres fallos de arranque y la opción correspondiente a cada uno](evidence/three-cases.txt)

## Preguntas

1. El error menciona 40,960 tokens. ¿De dónde sale esa cifra y por qué una solicitud de esa longitud determina si el servidor arranca?
2. En el segundo intento se igualó la longitud máxima a la capacidad de caché prevista y faltaron 16 tokens. Explica el cálculo a partir de las cifras del mensaje de error.
3. ¿Sobre qué cantidad se calcula la fracción de memoria en una GPU compartida? ¿Por qué no conviene aumentarla como primera medida?
4. ¿Qué línea del registro de arranque demuestra que funcionó la corrección? ¿Con qué cifra la comparas?
5. ¿En qué orden cambiarías las tres opciones? Indica qué mensaje del registro te llevaría a cambiar cada una.

## Recorrido

Lee el primer error desde el final. vLLM debe poder atender al menos una solicitud con la longitud máxima de secuencia. Si no se especifica `--max-model-len`, el servidor usa los 40,960 tokens que indica la configuración del modelo. Una solicitud de esa longitud requiere 5.62 GiB de caché KV. Tras cargar los pesos y medir el consumo de memoria al arrancar, solo quedaban 1.01 GiB libres en la tarjeta compartida. El propio mensaje estima que caben 7,360 tokens. El problema no es que el modelo no quepa en la GPU, sino que la longitud predeterminada supera con creces la de las solicitudes reales.

El segundo error se debe a la misma comprobación. La configuración muestra `max_model_len` de 2,928 tokens, una fracción de 0.83 y una reserva forzada de 183 bloques de 16 tokens, es decir, 2,928 tokens. Sin embargo, según la medición de memoria, la caché KV solo admite 2,912 tokens. Ambas cantidades de memoria se muestran redondeadas a 0.4 GiB. La comprobación compara la capacidad real con la longitud máxima, no con la reserva solicitada.

El tercer registro muestra un arranque correcto en la misma tarjeta. Un modelo más pequeño arrancó con una fracción de 0.5 y cargó 1.12 GiB de pesos. Las líneas `Available KV cache memory: 9.02 GiB` y `GPU KV cache size: 84,480 tokens` confirman que el servidor llegó a reservar la caché. La concurrencia máxima estimada para la longitud predeterminada fue de 2.06 veces. El último registro relaciona cada error con una opción. Si falla la longitud máxima de secuencia, revisa `--max-model-len`. Si la memoria libre no alcanza la fracción solicitada, revisa `--gpu-memory-utilization` o el consumo del otro proceso. Si CUDA agota la memoria al medir el consumo o capturar grafos, revisa los límites del lote o el tamaño de captura.

## Resolución

El mensaje de error nos llevó a cambiar una sola opción. Con `--max-model-len 2048` el servidor arrancó y pudo atender nuestras solicitudes de 640 tokens. Después subimos el límite a 2,304 tokens para admitir pruebas con prefijos de 2,048 tokens. En una GPU compartida, la fracción de memoria y la longitud máxima están relacionadas. Primero reduce la longitud máxima hasta cubrir la solicitud más larga que deba atender el servicio.

Subir la fracción a 0.95 habría sido un error por dos motivos. El límite de cada instancia de vLLM se calcula sobre la memoria total de la GPU, no sobre la que queda libre al arrancar. Al aumentarlo, la instancia podría reclamar memoria que ya usa otro equipo. Además, el primer error indicaba que hacían falta 5.62 GiB para una longitud que ninguna solicitud necesitaba. Si dos instancias comparten la GPU y conoces la capacidad de caché que requiere cada una, fija el tamaño en bytes con `--kv-cache-memory-bytes`. Tras cada cambio, inicia el servidor, guarda el registro con `tee`, busca `GPU KV cache size` y compara la cifra con el cálculo de la sección sobre memoria.

## Desvíos

- "Sube la fracción de memoria hasta que arranque." La fracción se calcula sobre la memoria total, no sobre la disponible. Podrías ocupar memoria de otro proceso y provocar un fallo al medir el consumo o al ejecutar la tarea del otro equipo.
- "La GPU es demasiado pequeña para un modelo 8B." Los pesos se cargaron. Lo que falló fue la comprobación de capacidad para una solicitud de 40,960 tokens. El mensaje indica que cabrían 7,360 tokens.
- "Iguala la longitud máxima a la capacidad de caché prevista." Eso se hizo en el segundo arranque y faltaron 16 tokens. La caché se reserva en bloques de 16 tokens y conviene dejar margen para la comprobación de longitud.
- "Fuerza el número de bloques en producción para reservar la caché." Esa opción de prueba no comprueba si hay memoria suficiente. En una GPU compartida, el fallo puede aparecer al llegar la primera solicitud que necesite esa memoria.

## Generaliza

Cuando el servidor no arranca porque se supera un límite, comprueba primero si el tráfico real lo exige. Identifica qué parámetro determina la cifra del error y ajústalo a las solicitudes que debes atender. En una máquina compartida, una fracción de la memoria total no garantiza que los demás usuarios dejen libre esa cantidad. Si sabes cuántos bytes necesitas, especifica el límite en bytes.

## Enseñado en

El manual de vLLM explica [qué opción corresponde a cada error de memoria al arrancar](../../../manuals/vllm-101/sections/2-2-fix-out-of-memory-at-startup.md), [cómo calcular la capacidad de la caché](../../../manuals/vllm-101/sections/2-1-count-the-memory-before-you-pick-a-gpu.md) y [cómo interpretar el registro de arranque](../../../manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md); el manual de SGLang describe [cómo dimensionar la memoria al arrancar](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md).