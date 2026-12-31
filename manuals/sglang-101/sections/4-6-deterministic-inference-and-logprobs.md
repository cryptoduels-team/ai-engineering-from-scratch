# --enable-deterministic-inference y logprobs

> El mismo prompt puede dar tokens distintos cuando cambia el batch que lo rodea, y SGLang fija el orden de reducción para cada modelo y backend que ha probado.

Corres una evaluación dos veces con temperatura 0 y los puntajes difieren. Envías un prompt solo y luego dentro de un batch ocupado, y la segunda respuesta diverge después de cuarenta tokens. Nada en tu petición cambió. El servidor cambió el batch en el que corrió tu petición, y el batch cambió la aritmética.

Al terminar esta sección puedes explicar por qué el batching cambia la salida y qué enciende el modo determinista. También puedes leer las logprobs que devuelve SGLang y probar si tu modelo es determinista.

## El costo: el orden de la suma depende del batch

La suma de punto flotante no es asociativa. Sumar los mismos números en otro orden puede cambiar los últimos bits del resultado. Una multiplicación de matrices, un softmax, o una normalización parte sus sumas en tiles. Muchos kernels eligen la partición de tiles desde el tamaño de batch. Una petición en un batch de 1 y la misma petición en un batch de 37 pasan por particiones distintas.

Una diferencia en el último bit puede cambiar qué token tiene el logit más alto. Después de un token distinto, cada token posterior queda condicionado a un texto distinto. Thinking Machines describió este efecto en un post de 2025 sobre no determinismo en inference {{field Thinking Machines 2025-09}}, y SGLang construyó su modo determinista sobre el mismo enfoque.

**Invariancia de batch:** una propiedad de un kernel. El resultado de una fila no depende de las otras filas del batch, porque el orden de reducción está fijo.

## Lo que enciende el flag

`--enable-deterministic-inference` está apagado por defecto. `--rl-on-policy-target fsdp` también lo enciende. Cuando está encendido, el arranque hace lo siguiente:

1. Reemplaza los operadores de PyTorch `aten::mm`, `addmm`, `_log_softmax`, `mean.dim`, `rms_norm`, y `bmm` con kernels invariantes al batch.
2. Fuerza el backend de muestreo `pytorch`.
3. Con paralelismo tensorial en CUDA, fija `NCCL_ALGO=allreduce:tree`, así que el all-reduce suma en un orden fijo. En AMD usa un all-reduce de una etapa.
4. Solo acepta los backends de atención `ascend`, `fa3`, `fa4`, `flashinfer`, `intel_xpu`, y `triton`.
5. Apaga la radix cache salvo que el backend de atención sea `ascend`, `fa3`, `fa4`, o `triton`.
6. Da a cada petición sin `sampling_seed` la semilla 42.

```figure
id: fig-4-9
kind: comparison
title: una fila reducida en dos batches
claim: Un kernel por defecto parte la misma fila de manera distinta en dos batches, y un kernel invariante al batch usa una sola partición para cada batch.
caption: Lee cada columna de arriba abajo. La fila es una petición, y los tiles son sumas parciales. De los overrides de operador invariante al batch en v0.5.22.
```

El quinto punto importa más para un servidor. Con `flashinfer`, el modo determinista apaga el prefix caching. Cada prefijo repetido paga todo su prefill de nuevo. [La sección 3.3](#s-radixcache) explica qué ahorra esa caché.

## Las logprobs llevan escala de temperatura

**Logprob:** la probabilidad logarítmica de un token bajo la distribución desde la que muestreó el servidor. SGLang la devuelve cuando una petición fija `return_logprob` o el campo `logprobs` de OpenAI.

El muestreador computa las logprobs devueltas como `log_softmax(logits / temperature)` cuando el batch no es todo greedy. Devuelve `log_softmax(logits)` sin la temperatura solo para lotes todo greedy o cuando la variable de entorno `SGLANG_RETURN_ORIGINAL_LOGPROB` está fijada. Una petición con temperatura 0.7 recibe logprobs de la distribución afilada.

En nuestra prueba, top-p no cambió el valor devuelto. La prueba usó `return_logprob` con temperatura 1 y top-p 0.9. La corrimos en la segunda GPU de nuestro nodo L4 el 2026-10-23, con `Qwen/Qwen3-0.6B` en BF16. Enviamos 16 prompts de 48 tokens. Comparamos cada logprob devuelta con un pase de Transformers en float32 sobre el vocabulario completo.

```listing
title: la logprob devuelta menos la referencia de vocabulario completo
source: capture/gpu/out-l4/logprobs-top-p.txt
lang: text
note: Las dos filas de SGLang. Las filas de vLLM están recortadas. ORIGINAL_LOGPROB es la forma corta de SGLANG_RETURN_ORIGINAL_LOGPROB.
---
engine and mode                                  returned minus reference, median   median absolute
…
SGLang return_logprob, ORIGINAL_LOGPROB=0        0.0000                             0.0066
SGLang return_logprob, ORIGINAL_LOGPROB=1        0.0000                             0.0066
```

SGLang devolvió la logprob de antes de top-p, con la variable de entorno en 0 o en 1. Con temperatura 1 los dos ajustes computan el mismo valor. En los mismos prompts, la logprob después de top-p era más alta por menos el logaritmo de la masa conservada. La mediana fue unos 0.053. Así que un entrenador que renormaliza sobre los tokens conservados no debe comparar con este valor directamente. La GPU era compartida y no tenía reloj fijado, lo cual no cambia estos valores.

Con una temperatura distinta de 1, el valor escalado es correcto para el muestreo. Sorprende a quien compare esos números con un modelo corrido con temperatura 1. Un entrenador de aprendizaje por refuerzo que computa logprobs desde los logits crudos ve una diferencia en cada token. La diferencia parece un bug numérico. [La sección 7.2](#s-sglang-as-an-rl-rollout-engine) muestra por qué eso importa para el entrenamiento.

## En Apple silicon

Nuestra captura corrió en el runtime MLX, y MLX trata el muestreo de otra manera. El texto de ayuda de `--mlx-enable-sampling` dice qué cambia.

```listing
title: el flag de muestreo de MLX en sglang serve --help
source: capture/out/serve-help.txt
lang: text
note: Recortado de la lista de flags. Tres líneas sobre el overlap scheduler están recortadas.
---
  --mlx-enable-sampling
                        MLX backend only: sample decode tokens (temperature /
                        top-k / top-p / min-p) instead of greedy argmax.
…
                        exact argmax behavior. Also enables on the MLX path:
                        grammar vocab masks and custom logit processors (these
                        break decode chaining per step; custom processors run
                        on pure-decode steps only), logit_bias, output
                        logprobs (sampled token / top-k / token_ids; prompt
                        input logprobs are not computed), NaN sanitization
                        (SGLANG_SANITIZE_NAN_LOGITS), and per-request
                        sampling_seed under --enable-deterministic-inference
                        (deterministic within MLX only). Penalties are not
                        applied.
```

Sin ese flag, cada paso de decode en MLX toma el token con el logit más alto, sea la temperatura que pida. Las máscaras de gramática y las logprobs de salida también necesitan el flag, y los penaltis nunca se aplican en MLX. Nuestro kit de captura envía temperatura 0, así que sus resultados no dependen de este flag.

## Qué medir

SGLang incluye una prueba que envía un prompt en tamaños de batch aleatorios y cuenta salidas distintas. Tiene tres modos: `single`, `prefix` para prefijos compartidos, y `radix_cache` para prefill en caché contra prefill sin caché.

```bash
python3 -m sglang.test.test_deterministic --n-trials 50 --test-mode single
python3 -m sglang.test.test_deterministic --n-start 1 --n-trials 50 --test-mode prefix
```

Corre contra tu modelo, tu backend de atención, y tu layout de paralelismo. Una salida distinta por prompt es la condición de aprobada. Luego mide el rendimiento con el flag encendido y apagado, porque los kernels invariantes al batch ceden algo de velocidad.

## Lo que medimos en un GB10

Nuestra sonda envía un prompt con temperatura 0 y 128 tokens nuevos. Envía el prompt cinco veces solo, luego cinco veces dentro de un batch de 16 con 15 otros prompts. Lo corrimos contra `Qwen/Qwen3-30B-A3B-Instruct-2507` en un solo NVIDIA GB10, primero en el servidor por defecto y luego con `--enable-deterministic-inference`.

**Medimos** dos respuestas distintas del servidor por defecto. La primera petición sola y las cinco peticiones en batch escribieron un texto. Las siguientes cuatro peticiones sola escribieron otro texto, que se separó del primero a los 238 caracteres. Nada en la petición cambió entre esas ejecuciones.

Nuestra lectura es que la primera petición computó su prompt desde cero. Las cuatro posteriores encontraron ese prompt en la radix cache y corrieron otra ruta de prefill. El modo `radix_cache` de la prueba de arriba comprueba ese caso.

Con el flag encendido, las diez peticiones escribieron el mismo texto. El log de arranque muestra los interruptores de la lista de arriba:

```listing
title: lo que el modo determinista encendió en el GB10
source: capture/gpu/out-gb10/server-deterministic.log
lang: text
note: Tres líneas del log de arranque. Los timestamps y el final de la segunda línea están recortados.
---
… Sampling backend is set to pytorch for deterministic inference.
… Attention backend not specified. Falling back to 'flashinfer' for deterministic inference. You can explicitly set --attention-backend to one of ['ascend', 'fa3', 'fa4', 'flashinfer', 'intel_xpu', 'tri…
… Currently radix cache is not compatible with flashinfer attention backend for deterministic inference. It will be supported in the future.
```

En una ejecución por servidor, el precio con concurrencia 8 fue el 18 por ciento del rendimiento. La salida cayó de 78.92 a 64.83 tok/s, y el tiempo mediano por token subió de 97.30 a 117.43 ms. La radix cache estaba apagada, así que una carga de trabajo con prefijos compartidos paga más de lo que muestra esta prueba.

## Lo que medimos en una L4

En una L4 con `Qwen/Qwen3-8B` en BF16, las cuatro peticiones posteriores sola también coincidieron entre sí y no con la primera. Las peticiones en batch escribieron dos textos más ahí, así que el servidor por defecto dio cuatro respuestas distintas a un prompt. Con el flag encendido, las diez coincidieron en la L4 también.

Una comprobación posterior usó `Qwen/Qwen3-8B-FP8` en la segunda GPU del mismo nodo L4. La primera petición sola volvió a diferir de las cuatro posteriores. Esta vez el batch agregó un texto más, no dos. Con el flag encendido, las diez coincidieron de nuevo.

Esa comprobación también mostró un cambio de backend. Con el flag encendido y sin `--attention-backend`, SGLang eligió `fa3` en la L4, que es SM 8.9. El servidor por defecto en la misma GPU usa `flashinfer`.

```listing
title: el backend de atención que el modo determinista eligió en la L4
source: capture/gpu/out-l4/livecheck-2026-10-23.txt
lang: text
note: Una línea del log de arranque, y la nota debajo.
---
Attention backend not specified. Falling back to 'fa3' for deterministic inference
The server ran on fa3 on SM 8.9 with no error. The default server on this GPU uses flashinfer.
```

Así que en esta GPU el flag cambia también el backend de atención. Con `fa3`, el quinto punto de la lista de arriba mantiene la radix cache encendida.

## Lo que cambiaron la caché, el batch, y el dtype

Contamos cuántas salidas greedy cambiaron entre dos ejecuciones. Los prompts fueron preguntas de ShareGPT después de un system prompt compartido de unos 170 tokens, con 128 tokens de salida y thinking apagado. Esto fue en la segunda GPU de nuestro nodo L4 con `Qwen/Qwen3-0.6B`, que su dueño comparte y que no tenía reloj fijado. Un reloj cambia la velocidad y no los tokens greedy.

```listing
title: salidas que difieren con una concurrencia de 1, de 32
source: capture/gpu/out-l4/greedy-output-cache-batch-dtype.txt
lang: text
note: El número entre paréntesis es la posición mediana del primer token que difiere. La columna de vLLM viene de la misma sonda en vLLM 0.31.0.
---
comparison                     SGLang 0.6B   vLLM 0.6B
flushed repeat against fresh   0 of 32       0 of 32
cache off against cache off    0 of 32       0 of 32
fresh against warm cache       21 of 32 (45) 11 of 32 (57)
cache on against cache off     25 of 32 (26) 21 of 32 (48)
```

- **Una petición a la vez, el mismo estado de caché.** Un repetido después de un flush, o un repetido con la radix cache apagada, dio el mismo texto para los 32 prompts.
- **Una petición a la vez, una caché caliente.** Los mismos prompts contra una caché caliente cambiaron 21 de 32 salidas. La caché encendida contra la apagada cambió 25 de 32.
- **64 peticiones a la vez.** Dos ejecuciones con la caché apagada difirieron en 27 de 64 salidas. El batch solo cambió muchas salidas, así que el efecto de la caché no pudo separarse con esa carga.
- **El dtype.** Enviamos 64 preguntas con una concurrencia de 1 y la caché apagada. BF16 contra FP16 cambió 51 de 64 salidas para Qwen3-0.6B y 57 de 64 para Qwen3-1.7B. El primer token diferente llegó en una posición mediana de 41 y 54. Un repetido en el mismo dtype no cambió ninguno.

Un estudio de 2026 sobre dos motores de serving encontró la misma separación de caché. Nuestros conteos vienen de modelos pequeños en una GPU, así que prueba tu propio modelo del mismo modo.

## Conoce los límites de nuestro resultado

Nuestro 18 por ciento es una ejecución con una concurrencia en un modelo. Otros equipos midieron el costo y las brechas de los modos deterministas. No medimos estos resultados nosotros mismos:

- **El costo de velocidad.** Thinking Machines Lab corrió 1,000 peticiones de Qwen3-8B en vLLM en 26 s por defecto y en 55 s con kernels invariantes al batch. Un kernel de atención mejor lo llevó a 42 s.
- **Un costo mayor bajo carga.** Un estudio de 2026, CoRun, midió kernels invariantes al batch con más del doble de latencia y hasta 74 por ciento menos rendimiento.
- **Otros cambios en la ejecución.** Un estudio de verificación de 2026, Vosti, probó cambios como el chunking de prompts y la reutilización de la caché KV. El modo determinista de SGLang dio logits distintos bajo algunos de ellos.

Así que mide el costo con la concurrencia a la que sirves. Prueba la configuración exacta: modelo, backend de atención, layout de paralelismo, tamaño de chunk, y ajuste de la caché.

## Nuestra posición

Trata `--enable-deterministic-inference` como una promesa para un modelo en un backend, y prueba esa promesa. Enciéndelo para rollouts de aprendizaje por refuerzo y para evaluaciones que quieras reproducir. Déjalo apagado para tráfico de producción, donde el prefix caching y los kernels rápidos valen más que bits idénticos. No asumas que la temperatura 0 sola da texto idéntico. En el GB10 no lo dio.

Fija `sampling_seed` en cada petición que deba reproducirse. La semilla 42 para todos hace que cada petición muestreada saque los mismos números aleatorios.

Corre la misma evaluación dos veces y compara las salidas token por token, no solo el puntaje. Entre las dos ejecuciones, llama a `POST /flush_cache` o reinicia el servidor, como muestra [la sección 5.1](#s-sglang-benchmark-serving). Escribe el ajuste de la caché y los tokens en caché junto al resultado.

## Incidentes

**El flag fue aceptado y la salida aun varió.** Issue #43055 (2026-10-08): gpt-oss-20b dio varias salidas greedy distintas para un prompt en modo prefix. Los comentarios lo trazaron al kernel Triton extend determinista en capas de ventana deslizante. Alineaba los tiles KV al prefijo recortado y no a posiciones absolutas. El issue estaba abierto cuando se verificó este manual.

**Algunas arquitecturas aún no están cubiertas.** El issue #43413 reportó que un modelo híbrido Mamba2 no era invariante al batch. Los issues #36174 y #31261 listan DeepSeek-V4 y Qwen3.5 como aún no soportados en modo determinista.

**Un reinicio cambió la salida greedy.** Issue #39597 (2026-09-15): con el algoritmo especulativo DFLASH, el mismo prompt dio texto distinto después de un reinicio. El autotuning de FlashInfer elegía tácticas de kernel distintas en cada arranque. El workaround era `--disable-flashinfer-autotune` o el modo determinista.

```takeaways
- Corre sglang.test.test_deterministic en tu modelo y backend antes de depender de una salida reproducible.
- Espera que el modo determinista apague el prefix caching en flashinfer. Elige triton, o fa3 y fa4 donde tu GPU los soporte.
- Envía un prompt solo y en un batch, y cuenta salidas distintas, antes de confiar en la temperatura 0.
- Limpia la caché entre dos evaluaciones que compares, y registra los tokens en caché.
- Mide el costo del modo determinista con la concurrencia a la que sirves, no en un solo punto.
- Fija SGLANG_RETURN_ORIGINAL_LOGPROB cuando muestres con una temperatura distinta de 1 y el entrenador puntúe con 1.
- Mantén el dtype igual entre dos runs que compares.
- Pasa --mlx-enable-sampling en Apple silicon cuando las peticiones necesiten temperatura o logprobs.
```

Sources: capture/gpu/out-gb10/determinism.txt, deterministic-determinism.txt, server-deterministic.log, bench-random-c8.txt, deterministic-bench-random-c8.txt, capture/gpu/out-l4/determinism.txt, deterministic-determinism.txt, capture/gpu/out-l4/livecheck-2026-10-23.txt, capture/gpu/out-l4/greedy-output-cache-batch-dtype.txt, capture/gpu/out-l4/logprobs-top-p.txt, capture/gpu/determinism_probe.py, python/sglang/srt/batch_invariant_ops/batch_invariant_ops.py (enable_batch_invariant_mode), arg_groups/attention_hook.py (handle_deterministic_inference), arg_groups/choices.py (DETERMINISTIC_ATTENTION_BACKEND_CHOICES, RADIX_SUPPORTED_DETERMINISTIC_ATTENTION_BACKEND), sampling/sampling_batch_info.py, layers/sampler.py, and python/sglang/test/test_deterministic.py at v0.5.22; capture/out/serve-help.txt; issues #43055, #43413, #36174, #31261, and #39597; Thinking Machines, Defeating Nondeterminism in LLM Inference (2025-09), the 1,000 Qwen3-8B requests on vLLM; python/sglang/srt/entrypoints/http_server.py (flush_cache) at v0.5.22; Patodiya, Same Request, Different Answer: Quantization Amplifies Cache-Induced Divergence in LLM Serving, arXiv 2609.04748 (2026-09, revised 2026-10); Zhao and others, CoRun: Padding is Simple and Efficient for Deterministic LLM Inference, arXiv 2608.14376 (2026-08); Qin and others, Vosti: Specifying, Implementing, and Verifying Deterministic LLM Inference, arXiv 2609.38981 (2026-09).
