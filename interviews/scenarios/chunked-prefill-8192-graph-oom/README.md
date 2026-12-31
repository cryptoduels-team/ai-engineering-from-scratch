---
id: chunked-prefill-8192-graph-oom
title: A bigger prefill chunk that did not start
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [chunked-prefill, cuda-graphs, startup, oom, kv-pool]
minutes: 20
lessons: []
manuals: [sglang-101#s-the-scheduler-loop-and-schedule-policy, sglang-101#s-forwardmode-and-cuda-graphs, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: una L4, la primera GPU de un nodo de dos GPU
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-chunk-8192-prefill-graph-oom.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-default.log
  - manuals/sglang-101/sections/2-2-the-scheduler-loop-and-schedule-policy.md
  - manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
---

## Situación

Un ingeniero quiere que los prompts largos obtengan su primer token más pronto en un servidor L4 que ejecuta `Qwen/Qwen3-8B`. La idea es simple: un fragmento de prefill el doble de grande significa la mitad de turnos del planificador para un prompt largo. Inician el servidor con `--chunked-prefill-size 8192` y dejan todas las demás flags en su valor predeterminado.

El servidor nunca llega a estar listo. El log termina con un `RuntimeError` de PyTorch que dice `INTERNAL ASSERT FAILED` y le pide al lector reportar un bug a PyTorch. El ingeniero abre un bug report con el proyecto PyTorch y propone fijar un PyTorch más viejo para toda la flota. El mismo servidor sin la opción de chunk sirvió cada ejecución de benchmark en esta tarjeta.

## Evidencia

- [el engine, el modelo, la tarjeta y la única flag cambiada](evidence/the-settings.txt)
- [las últimas seis líneas del arranque fallido](evidence/the-failed-start.txt)
- [el mismo servidor con el chunk default](evidence/the-control.txt)
- [el arranque default en la misma tarjeta: el pool, la memoria libre y la captura de prefill](evidence/default-start-pool-and-capture.txt)
- [la línea de configuración del arranque default](evidence/default-start-settings-line.txt)
- [el chunk default y el batch de decode más grande, por memoria de GPU](evidence/default-chunk-by-gpu-memory.txt)
- [cómo lee el manual el arranque fallido](evidence/the-manual-reading.txt)

## Preguntas

1. La última línea pide un bug report a PyTorch. ¿Qué línea contiene el error real, y cómo distingues una causa de una consecuencia en este log?
2. El pool es del mismo tamaño en el arranque fallido y en el sweep. ¿Adónde se fue la memoria?
3. ¿Qué paso del arranque corre después del pool y necesita memoria fuera de él? ¿Cómo cambia el tamaño del chunk lo que ese paso necesita?
4. El arranque default capturó el mismo paso en la misma tarjeta. ¿Cuánta memoria usó su primera forma capturada, y cuánta quedaba cuando empezó?
5. Si el equipo aún quiere un fragmento de 8192 aquí, ¿qué flag hace espacio y qué flag no debería tocar?

## Recorrido

1. **Lee hacia arriba desde el assert y para en el primer error.** Dos líneas arriba del assert de PyTorch está `torch.AcceleratorError: CUDA error: out of memory`. El assert, `markCaptureEnd called with no captures in progress`, es lo que dice el allocator después de que una captura de graph fue cortada por ese error. El planificador luego recibió un SIGQUIT de su hijo. El manual lo lee igual: el error real es la línea de out-of-memory, y el assert es la consecuencia.
2. **Revisa lo que tomó el pool.** El arranque fallido asignó un pool de 24,094 tokens, con 1.65 GB cada uno para K y V, el mismo pool que tenían los servidores del sweep en esta tarjeta. Después del pool, 2.90 GB estaban libres. Así que el pool no creció con el fragmento, y la memoria que se acabó era memoria fuera del pool.
3. **Busca el paso que falló.** La línea `Capturing prefill shape (num_tokens=8192 avail_mem=2.33 GB)` lo nombra. Como el graph rompible para prefill llegó en los builds de CUDA, el arranque captura un graph de prefill para cada forma hasta el tamaño del fragmento. La forma más grande es el chunk mismo. Una captura de 8192 tokens sostiene las activaciones de un prefill de 8192 tokens, y eso necesitó más de los 2.33 GB que quedaban.
4. **Compara con un arranque que sí funcionó.** El arranque default en esta tarjeta muestra la misma secuencia con una forma más pequeña. Su pool contenía 22,939 tokens ese día, 2.86 GB estaban libres después del pool, y la primera forma capturada fue `num_tokens=4096` con 2.28 GB disponibles. Esa captura terminó después de 48.33 s con 0.83 GB usados y 1.45 GB aún libres. El doble de tokens en la captura pidió más que el resto entero.
5. **Lee de dónde viene el valor predeterminado.** La tabla en la página de CUDA graphs da un fragmento de 4096 para una tarjeta de 20 a 35 GB, y 8192 solo desde 60 GB hacia arriba. El valor predeterminado está dimensionado a la memoria que una captura puede esperar en esa tarjeta. La página del planificador midió cambios de fragmento en la GB10 y no encontró ganancia con 1 y 2 requests por segundo, y una pérdida con 0.5 con un fragmento más pequeño. En la L4 el fragmento más grande nunca arrancó, así que no hay medición de su ganancia.

## Resolución

Cierra el report de PyTorch. El assert es un síntoma de una captura que un error de out-of-memory interrumpió, y la causa es el graph de prefill para 8192 tokens en una tarjeta con 2.33 GB restantes después del pool. El equipo mantuvo el chunk default de 4096, y ese servidor, en esa tarjeta, arrancó y sirvió cada ejecución, que es el control que afirma el registro del incidente.

Si aún se quiere un fragmento más grande en esta tarjeta, haz espacio para la captura en vez de quitarla. Baja `--mem-fraction-static` un paso, para que el pool se encoja y la captura tenga más de 2.33 GB, luego lee la línea `Capture target prefill CUDA graph end` para ver la memoria que usó la captura. La página de CUDA graphs da el orden: arregla la memoria de captura con un graph batch size más pequeño o una fracción más baja, y mantén los graphs encendidos. Luego mide el primer token a las longitudes de prompt del equipo con ambos chunks antes de que el cambio salga, porque el manual no encontró ganancia de un cambio de fragmento en la máquina donde pudo correr ambos.

## Desvíos

- "Fija un PyTorch más viejo, el assert dice que reportes un bug." El assert reporta una captura interrumpida. La línea de out-of-memory dos líneas arriba es la causa, y un PyTorch más viejo no cambia nada sobre la memoria libre.
- "Sube la fracción de memoria para que la captura reciba más memoria." La fracción le da memoria a los pesos y al pool. Subirla encoge lo que queda para la captura. Bájala.
- "Apaga los CUDA graphs y mantén el chunk grande." Un servidor sin graphs de decode paga tiempo de launch en cada token para cada usuario. Arregla la memoria de captura y mantén los graphs.
- "Un chunk más grande siempre hace el prefill más rápido, así que vale la memoria." El manual midió tamaños de fragmento en la GB10 y encontró las tres configuraciones dentro de la dispersión de la semilla entre sí con 1 y 2 requests por segundo. Mide antes de pagar.

## Generaliza

Cuando un registro de arranque termina en un assert de una librería, lee hacia arriba hasta el primer error, porque la librería suele ser la segunda víctima. Luego pregunta en qué paso cayó el error y de qué depende la memoria de ese paso. Una opción que cambia una forma, como un tamaño de fragmento o un graph batch size, cambia la memoria de la captura que usa esa forma, y el pool que dimensionó la fracción no se mueve para hacer espacio. En una tarjeta pequeña, el chunk default es una decisión de memoria, no una decisión de velocidad.

## Enseñado en

La página del scheduler de SGLang 101 registra el arranque fallido en [su parte de chunked prefill](../../../manuals/sglang-101/sections/2-2-the-scheduler-loop-and-schedule-policy.md), la sección de captura de graphs afirma [el chunk default por memoria de GPU y la regla para la memoria de captura](../../../manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md#lo-que-sglang-captura-y-cuándo-se-rinde), y la página de memoria explica [cómo la fracción reparte la memoria entre el pool y todo lo demás](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md#cómo-decide-sglang-la-división).