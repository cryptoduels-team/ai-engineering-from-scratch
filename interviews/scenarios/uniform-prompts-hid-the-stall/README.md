---
id: uniform-prompts-hid-the-stall
title: Uniform prompt lengths that hid the stall
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth, system-design]
tags: [load-testing, prompt-lengths, p99-itl, waves, chunked-prefill, engine-choice]
minutes: 25
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [vllm-101#s-ref-lab-notes, vllm-101#s-keep-long-prompts-from-stalling-short-ones, sglang-101#s-reading-other-peoples-benchmarks, sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: [inference-load-testing, serving-engines-compared]
related: [scenarios/load-knee-and-admission-cap, scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
system:
  version: vLLM 0.31.0 against SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: una L4 con 24 GB de memoria
source:
  - manuals/vllm-101/sections/r-7-lab-notes.md
  - manuals/vllm-101/sections/3-3-keep-long-prompts-from-stalling-short-ones.md
  - manuals/sglang-101/sections/5-3-reading-other-peoples-benchmarks.md
  - manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md
  - manuals/sglang-101/capture/gpu/out-l4/waves-default-input-tokens.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-waves-default.log
  - manuals/sglang-101/capture/gpu/out-l4/server-waves-mixed-chunk.log
---

## Situación

Un equipo que sirve `Qwen/Qwen3-8B` en tarjetas L4 corre una evaluación de engines antes de una renovación de contrato. El load test es la forma default del benchmark client: 64 prompts con 16 usuarios a la vez, cada prompt 512 tokens y cada respuesta 128 tokens. El engine A lee un P99 de gap inter-token de 502 ms y una espera mediana de primer token de 1,499 ms. El engine B lee 81 ms y 1,775 ms. La salida es el mismo, 181.7 contra 182.3 tokens por segundo. La evaluación llama "unusable" al stream del engine A y agenda una migración al engine B.

Un support engineer señala que los prompts de producción van de unos pocos tokens a varios miles, y que nadie ha visto un gap de 500 ms en producción en el engine A. El equipo repite el test con el ratio de longitud del client en 0.5 y en 0, donde las longitudes varían, y los dos engines cambian de lugar en la métrica del flujo. Te preguntan qué resultado es el que hay que accionar.

## Evidencia

- [el workload de waves en la L4 por ratio de longitud, ambos engines](evidence/the-waves-table.txt)
- [cómo el ratio de longitud setea las longitudes de prompt y output](evidence/what-the-ratio-means.txt)
- [tokens de input totales enviados en cada ratio, semilla 1](evidence/input-tokens-by-ratio.txt)
- [cinco líneas de scheduler consecutivas de una corrida en ratio 1.0](evidence/one-wave-in-the-log.txt)
- [cómo el manual de SGLang lee las dos formas de tráfico](evidence/a-different-winner-per-shape.txt)
- [SGLang con el mixed chunk contra vLLM, por ratio](evidence/the-mixed-chunk-test.txt)
- [las salvedades del test de ratio y la regla para usarlo](evidence/two-settings-two-servers.txt)

## Preguntas

1. Explica, desde la definición del ratio de longitud, qué hacen las longitudes idénticas con 16 usuarios al patrón de llegadas.
2. Lee las cinco líneas de log. ¿Qué pasó en el segundo antes de la primera línea, y qué hizo el planificador en los siguientes dos?
3. ¿Por qué el engine que mantiene el flujo suave en waves pierde esa ventaja cuando las longitudes varían?
4. Las ejecuciones de longitud mixta enviaron menos tokens de entrada. ¿Qué más difiere entre las dos formas, y qué aún puedes comparar?
5. Una opción de SGLang cortó casi a la mitad su cola de longitud mixta. ¿Qué costó, y cuándo la encenderías?
6. Decide la renovación: qué resultado, qué flag, y qué test pones en el contrato.

## Recorrido

1. **Lee lo que hace el ratio.** Con un ratio de 1.0 cada solicitud tiene 512 tokens de prompt y 128 tokens de salida. Con 0, cada longitud se dibuja al random desde 1 token hasta ese tamaño. Con longitudes idénticas en un conteo de usuarios fijo, los 16 requests empiezan juntos, terminan juntos, y sus reemplazos llegan juntos. El tráfico viene en waves. Con longitudes mixtas, los requests terminan a tiempos diferentes y los prompts nuevos llegan uno por uno.
2. **Ve la wave en el log.** En la primera línea solo un request está corriendo, así que quince habían terminado justo a la vez. El planificador prefilleó sus reemplazos en dos lotes, 4096 y luego 3583 tokens nuevos, sin decode en medio. Luego los 16 decodificaron juntos: el rendimiento de generación lee 2.62 tokens por segundo en el paso que carryó el prefill, luego 231.07 y 229.85 en los pasos después de él. El prefill pasó solo entre waves, así que los pasos de decode tenían gaps limpios y el primer token de una wave entera esperó dos lotes de prefill completos.
3. **Lee la tabla en ratio 1.** Los engines empatan en salida, 181.7 contra 182.3. vLLM da el primer token antes, 1,499 contra 1,775 ms, y SGLang mantiene el flujo suave, con un P99 ITL de 81 contra 502 ms. Esa es la misma elección que los dos engines hacen con un pool lleno: uno admite los prompts nuevos en los steps que corren, el otro termina primero el prefill de la wave.
4. **Lee la tabla en ratios 0.5 y 0.** Con longitudes mixtas vLLM lideró. En 0.5 dio 169.6 contra 159.6 tokens por segundo, un TPOT mediano de 81.4 contra 87.8 ms y un P99 ITL de 191 contra 363 ms. En 0 el P99 ITL fue 202 contra 302 ms y el primer token 284 contra 283 ms. La lectura del manual de SGLang: cuando los prompts nuevos llegan uno por uno, cada prefill comparte un step con los decodes que corren, y vLLM partió ese trabajo para que el flujo se stallara menos. El manual de vLLM describe el mecanismo como el batch token budget: en cada step los flujos que corren reciben su siguiente token primero, y un prompt en espera llena el resto.
5. **Cuenta los confounds.** Las longitudes mixtas enviaron menos tokens: 32768 tokens de entrada en 1.0 en la semilla 1, 24504 en 0.5 y 17870 en 0. Las ejecuciones en 0.5 y 0 también vinieron después de la ejecución en 1.0 en el mismo servidor, así que parte de su ganancia de primer token puede ser la caché. El manual de SGLang dice que menos trabajo y la caché no explican el flujo: con longitudes mixtas su P99 ITL subió de 82 a 300 ms porque cada prefill paró los decodes que corrían. Así que compara la forma de cada fila y el ranking dentro de una fila, no el rendimiento absoluto a través de filas.
6. **Lee el test del mixed chunk.** Con `--enable-mixed-chunk`, SGLang pone los decodes que corren dentro del lote de prefill. En longitudes mixtas entonces empató con vLLM: el P99 ITL cayó de 363 a 193 ms en 0.5 y de 302 a 196 ms en 0, con cada rango de semilla overlapando, y el output subió unos 8 percent. En longitudes fijas la opción costó: el P99 ITL subió de 81 a 203 ms, con semillas de 83 a 349 ms, mientras vLLM se quedó en 502. El registro muestra un prefill de 514 tokens con 15 requests decodificando en el mismo lote.
7. **Decide qué mide cada setting.** El manual de SGLang lo declara: longitudes fijas miden ráfagas, un primer token lento y tokens suaves después de él; longitudes mixtas miden tráfico estable, un primer token rápido y stalls en el flujo. Mantén el ratio en 1.0 para comparar dos builds, porque se repite exactamente. Corre tu distribución de longitud real antes de configurar un target de latencia.

## Resolución

La decisión de migración se sentó sobre una forma de tráfico que producción nunca produce. Longitudes idénticas en un conteo de usuarios fijo sincronizan las solicitudes en waves, y en waves la elección del engine A de admitir prompts nuevos en steps que corren cuesta una cola de 502 ms que el engine B evita prefilleando entre waves. Con las longitudes que producción tiene, el engine A tuvo la cola más baja, 191 contra 363 ms en 0.5 y 202 contra 302 en 0, el mismo o mejor primer token, y más output. Sobre la evidencia del support engineer, el gap de 500 ms pertenece al test.

La renovación mantiene el engine A. Si el equipo prefiere el engine B por otras razones, `--enable-mixed-chunk` remueve su desventaja de longitud mixta a un costo en ráfagas, 81 a 203 ms, así que la elección depende de si la producción llega en ráfagas o de manera estable. El test del contrato cambia: muestrea la distribución de longitud real de los registros de producción, córrela como el test de aceptación, y mantén la ejecución de longitud fija solo como el chequeo repetible de build-a-build. Registra el clock en ambos; cada clock mediano en las parejas de longitud mixta fue 1,410 MHz o más alto, que es por qué esas filas son comparables.

## Desvíos

- "Una cola de 502 ms es un bug de scheduler en el engine A." El mismo engine leyó 202 ms con un ratio de 0 y 191 en 0.5. La cola vino de 16 prefills aterrizando en los mismos steps, que el test creó y producción no.
- "Las longitudes idénticas son el test más justo, porque nada varía." Son las más repetibles, no las más realistas. Miden ráfagas, y el manual de SGLang dice usarlas para comparaciones de build, no para targets de latencia.
- "Sube el token budget para que los prefills terminen antes." En la DGX Spark, un presupuesto de 16,384 tokens subió el P99 ITL de 574 a 798 ms con una rate baja, y la ganancia en el primer token no despejó el esparcimiento de semillas. El presupuesto troca las dos latencias; no remueve el stall.
- "Compara throughput, los engines empatan, así que no importa." El empate en output escondió una cola de 502 contra 81 ms en una forma y una cola de 363 contra 191 ms en la otra. Los usuarios sienten la cola.
- "Enciende el mixed chunk en todas partes en el engine B." En ráfagas de longitud fija subió el P99 ITL de 81 a 203 ms con semillas hasta 349. Arregla el tráfico estable y daña las ráfagas, así que mide primero tu forma de tráfico.

## Generaliza

Un load test con una longitud de prompt prueba un punto de la distribución de longitud, y con un conteo de usuarios fijo también sincroniza las solicitudes, así que mide una ráfaga que el tráfico estable nunca produce. El ranking de dos schedulers puede voltear entre esas formas. Muestrea la distribución real de longitudes para cada target de latencia, mantén la ejecución de longitud fija para repetibilidad, y lee la cola al lado de la mediana en ambas.

## Enseñado en

El manual de vLLM mantiene las tablas de waves en [las lab notes](../../../manuals/vllm-101/sections/r-7-lab-notes.md) y el mecanismo del budget en [la página del token budget](../../../manuals/vllm-101/sections/3-3-keep-long-prompts-from-stalling-short-ones.md), el manual de SGLang lee la pareja [en waves](../../../manuals/sglang-101/sections/5-3-reading-other-peoples-benchmarks.md#el-mismo-par-en-waves) y testea el ratio en [su página de benchmark](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md#probamos-las-waves-en-una-l4), y [la lección de load testing](../../../phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md) nombra la trampa de uniformidad de prompts.