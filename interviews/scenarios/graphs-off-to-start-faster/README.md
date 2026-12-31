---
id: graphs-off-to-start-faster
title: CUDA graphs turned off to start faster
card: scenarios
kind: incident
level: 2
roles: [inference-engineer]
rounds: [debugging, ml-breadth, design-review]
tags: [cuda-graphs, cold-start, startup, decode, tpot, autoscaling]
minutes: 20
lessons: []
manuals: [sglang-101#s-forwardmode-and-cuda-graphs, sglang-101#s-operating-sglang]
practice: []
cheatsheet: [sglang-serving]
related: [scenarios/cold-start-on-gb10, scenarios/thermal-throttle-voided-ab-test]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/sglang-101/capture/gpu/out-gb10/server-no-cuda-graph.command.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.command.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.log
  - manuals/sglang-101/capture/gpu/out-gb10/server-no-cuda-graph.log
  - manuals/sglang-101/capture/gpu/out-gb10/bench-random-c1.txt
  - manuals/sglang-101/capture/gpu/out-gb10/no-cuda-graph-bench-random-c1.txt
  - manuals/sglang-101/capture/gpu/out-gb10/bench-random-c8.txt
  - manuals/sglang-101/capture/gpu/out-gb10/no-cuda-graph-bench-random-c8.txt
  - manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situación

Un equipo ejecuta `Qwen/Qwen3-30B-A3B-Instruct-2507` en nodos GB10 detrás de un autoscaler. Los pods nuevos tardan más de seis minutos en estar listos, así que el autoscaler inicia pods extra durante cada ramp y la factura crece. Un ingeniero lee el registro de arranque, ve que captura CUDA graphs dos veces, y propone deshabilitar ambos graph backends: "capture es puro costo de arranque, y la captura de prefill sola toma medio minuto". Un reviewer bloquea el cambio: "graphs son lo que hace rápido el decode, vas a duplicar el tiempo por token".

Ambos han leído el mismo log y ninguno ha medido. El pod ha sido reiniciado con cada configuración, y la salida del kit para ambos servidores está en el drive compartido.

## Evidencia

- [el comando del servidor con ambos graph backends deshabilitados](evidence/the-change.txt)
- [el final del arranque en el servidor default, con la línea de timings](evidence/startup-with-graphs.txt)
- [las fases de arranque del servidor sin graphs](evidence/startup-without-graphs.txt)
- [TPOT mediano y output con y sin graphs, tres semillas, 1 a 64 usuarios](evidence/decode-on-the-gb10.txt)
- [una corrida del kit con un usuario y graphs encendidos](evidence/one-user-with-graphs.txt)
- [la misma corrida del kit con un usuario y graphs apagados](evidence/one-user-without-graphs.txt)
- [la posición del manual sobre graphs, memoria y arranque](evidence/the-position.txt)

## Preguntas

1. De la línea de timings de arranque, ¿adónde van los seis minutos, y cuánto de eso es captura de graphs?
2. ¿Qué elimina un CUDA graph de un paso de decode, y en qué modelo y GPU esa eliminación vale más?
3. Lee las dos ejecuciones del kit con un usuario. ¿Qué cambiaron los graphs en el gap típico de token, y qué cambiaron en el peor?
4. La tabla de tres semillas muestra un resultado de GB10 que difiere del resultado de la L4 en el manual. ¿Por qué dos tarjetas discreparían sobre la misma feature?
5. ¿Deshabilitar graphs arregla el autoscaler? ¿Qué lo arregla?
6. ¿Cuándo el reviewer tendría razón? Nombra la forma del modelo y la carga.

## Recorrido

1. **Lee la línea de timings del servidor default.** Lee `load_weight=323.61`, `kv_cache_allocation=2.09`, `scheduler_e2e=369.03`, `cuda_graph={prefill=35.06, decode=4.61, ...}` y `tokenizer_e2e=373.52`. La carga de pesos es 323.61 s de un arranque de 373.52 s. La captura de prefill tomó 35.06 s y la captura de decode 4.61 s. Las capturas también costaron memoria: la sección da 2.14 GB para prefill y 1.73 GB para decode.
2. **Lee el arranque sin graphs.** El servidor registró que el graph de prefill fue deshabilitado porque la configuración resolvió el backend a `disabled`, asignó un pool de 258017 tokens contra 227243 con graphs, y terminó con `scheduler_e2e=341.39` y `tokenizer_e2e=346.34`, con cada campo de graph en 0.00. Su carga de pesos fue 322.24 s. Así que el cambio salvó el tiempo de captura y compró un pool más grande, y el arranque aún tomó 346.34 s, porque 322.24 s de carga de pesos están dentro de él.
3. **Sabe lo que ahorra un graph.** Un paso de decode son cientos de launches pequeños de kernel, un token por solicitud cada uno. Un graph los registra una vez y los replaya con una llamada de CPU. El ahorro es tiempo de launch, un costo fijo por paso que importa cuando el paso mismo es corto: un modelo denso pequeño en una GPU rápida con batch 1 es el caso para el que se construyó el mecanismo.
4. **Lee la tabla de tres semillas.** En este modelo mixture-of-experts en la GB10, el TPOT mediano fue 32.52 ms con graphs contra 33.09 sin graphs con un usuario, 102.21 contra 104.77 con 8 usuarios, y 254.06 contra 253.77 con 64. El output fue 29.14 contra 28.72, 74.11 contra 73.46, y 235.38 contra 235.79. La lectura del manual: un paso de este modelo toma unos 32 ms con batch 1, el ancho de banda de memoria fija ese tiempo, y el tiempo de launch que un graph quita es pequeño al lado.
5. **Lee las ejecuciones simples del kit.** Con un usuario y graphs: un TPOT mediano de 30.84 ms, un ITL mediano de 30.79 y un P99 ITL de 32.21. Sin graphs: 31.29, 31.40 y 41.72. Las medianas coinciden con la tabla de tres semillas. El P99 ITL se movió más, de 32.21 a 41.72 ms, pero estas son corridas simples sin registro de clock, así que la cola es una pista para medir, no un resultado. Con 8 usuarios el kit leyó 97.30 contra 100.03 ms. No uses la columna de primer token de estas corridas para la comparación, porque el kit nunca hizo flush a la caché entre corridas.
6. **Lee la posición.** Mantén los graphs encendidos y dimensiona según tu tráfico. No los apagues para arreglar memoria; baja `--cuda-graph-max-bs-decode` o `--mem-fraction-static` en vez de eso. En la GB10 los graphs cambiaron el decode en 3 percent o menos, y en la L4 con un modelo denso 8B ahorraron cerca de 1 percent de cada paso. La opción vieja `--disable-cuda-graph` aún funciona en v0.5.22 y está deprecada a favor de las dos flags por fase en el comando.

## Resolución

Ningún engineer tenía razón sobre el tamaño. Deshabilitar los graphs salvó la captura, 35.06 s para prefill y 4.61 s para decode, y el arranque aún tomó 346.34 s en vez de 373.52, porque 322.24 s de carga de pesos dominan el arranque. Del lado del decode el miedo del reviewer no se materializó en este modelo y tarjeta: el tiempo mediano por token cambió en 3 percent o menos de 1 a 64 usuarios, y la salida se quedó dentro de la dispersión de las semillas.

Así que el cambio no resuelve el ramp, y la carga de pesos es el problema en el que trabajar. Mantén los pesos en un drive local, mantén el servidor corriendo entre ramps, monta las caches de kernel y la caché del modelo en volúmenes que sobrevivan al pod, y fija la sonda de readiness y la política de scale-up desde los 373.52 s medidos, como describe la página de operación. Mantén los graphs encendidos, porque un servidor sin graphs de decode paga tiempo de launch en cada token para cada usuario, y ese costo se ve en modelos densos más pequeños donde el paso es corto. Si el equipo quiere la memoria de vuelta, la palanca es `--cuda-graph-max-bs-decode`, no la captura misma. Antes de cualquier cambio de este tipo, mide la pareja con un registro de clock y tres semillas, como hizo la tabla, y lee la cola tanto como la mediana.

## Desvíos

- "Capture es puro costo de arranque, así que quítalo." Son 35.06 más 4.61 s de un arranque que gasta 323.61 s cargando pesos. Quitarlo movió el arranque de 373.52 a 346.34 s y dejó el problema del ramp en su lugar.
- "Sin graphs el tiempo por token se duplica." En este modelo mixture-of-experts en la GB10, el TPOT mediano se movió de 32.52 a 33.09 ms con un usuario y de 254.06 a 253.77 con 64. El paso está limitado por el ancho de banda de memoria, no por los launches.
- "El resultado de la GB10 lo zanja para todo modelo." En la L4 con un modelo denso 8B los graphs ahorraron cerca de 1 percent de cada paso, y en un modelo pequeño en una GPU rápida la porción de launch es aún más grande. El ahorro es una propiedad de la longitud del paso.
- "Apaga los graphs para recuperar el pool KV." El pool creció de 227243 a 258017 tokens, pero el manual dice que bajes el graph batch size o la fracción de memoria en vez de eso, para que decode mantenga sus graphs.
- "Lee la columna de primer token del kit para zanjear la cola." El kit nunca hizo flush a la caché entre corridas, así que el primer token no es comparable. El gap de P99 ITL con un usuario, 32.21 contra 41.72 ms, necesita primero una ejecución con semillas y un registro de clock.

## Generaliza

Lee adónde va el tiempo antes de quitar una fase. Un arranque, como un paso de decode, es una suma de partes de tamaños muy diferentes, y la parte que es fácil de quitar rara vez es la parte que domina. Mide el costo y la ganancia de una característica en tu propio modelo y GPU, a tu carga, con semillas y un registro de clock, porque un ahorro que es real en una longitud de paso es ruido en otra.

## Enseñado en

El manual de SGLang mide la pareja en la GB10 y en la L4 en [la página de CUDA graphs](../../../manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md#lo-que-medimos-en-un-gb10) y descompone un cold start en sus fases en [la página de operación](../../../manuals/sglang-101/sections/7-1-operating-sglang.md#el-arranque-en-frío-son-pesos-más-compiladores).