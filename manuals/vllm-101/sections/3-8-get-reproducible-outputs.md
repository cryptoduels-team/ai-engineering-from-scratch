# Obtén salidas reproducibles

> Una semilla sola no da la misma salida en un lote ocupado, y la invariancia de lote cuesta velocidad.

Corres evals y los puntajes cambian entre ejecuciones. Al terminar esta sección puedes obtener la misma salida para la misma petición.

## Conoce por qué cambian las salidas

La documentación de vLLM dice que vLLM no promete la misma salida por defecto, en favor de la velocidad. Cuatro cosas cambian el resultado de una petición:

- **El lote.** Los kernels parten sus sumas por el tamaño del lote. La misma petición suma sus números en un orden distinto en un lote de 3 que en un lote de 30. Las sumas de punto flotante dependen del orden. Una pequeña diferencia en un logit puede cambiar un token muestreado, y todos los tokens posteriores difieren.
- **El schedule.** En el servidor multiprocess por defecto, el timing de las peticiones decide a cuál lote se une cada una.
- **La caché de prefijos.** Una petición que reusa bloques en caché calcula su prompt de otra manera que una petición sin acierto de caché. En nuestras ejecuciones en 0.31.0, una caché caliente cambió la salida greedy de 11 de 32 prompts. El paper de 2026 "Same Request, Different Answer" encontró el mismo efecto en vLLM 0.11.
- **El dtype.** BF16 y FP16 redondean cada número de forma distinta, así que el mismo modelo en los dos dtypes escribe texto diferente.

La semilla viene en 0 por defecto en el engine actual, y no puedes quitarla. El speculative decoding necesita que cada worker muestree los mismos tokens. Así que una semilla siempre está, y por sola no basta.

## Elige el arreglo para tu caso

| Caso | Arreglo | Costo |
|---|---|---|
| Evals offline con la clase `LLM` | fija `VLLM_ENABLE_V1_MULTIPROCESSING=0`, usa la misma semilla, y envía los mismos prompts en el mismo orden | el engine corre en tu proceso, así que el schedule se repite |
| Un servidor con tráfico vivo | enciende el modo batch-invariant, como muestra la siguiente sección | kernels más lentos para cada petición |
| Evals greedy que deben coincidir exactamente | combina el muestreo greedy con uno de los dos arreglos de arriba | como arriba |

Cada arreglo también necesita el mismo hardware, la misma versión de vLLM, y las mismas opciones. Una versión nueva o una GPU nueva cambia los kernels, y las salidas cambian con ellos.

## Enciende el modo batch-invariant

Fija una variable de entorno cuando arrankes el servidor:

```bash
VLLM_BATCH_INVARIANT=1 vllm serve Qwen/Qwen3-8B 2>&1 | tee server.log
```

El modo necesita una GPU NVIDIA con compute capability 8.0 o superior, lo que incluye la L4 y la GB10. La documentación de vLLM lista Qwen3-8B entre los modelos que probó en este modo. El modo apaga algunas funciones de velocidad que cambian el orden de las sumas, como el custom all-reduce con paralelismo de tensores.

Corrimos una prueba con el pequeño Qwen3-0.6B en una L4. Con el modo encendido, un prompt greedy dio el mismo texto solo y dentro de un lote de 32 peticiones. Con el modo apagado, los dos textos diferían. Un prompt en un modelo pequeño prueba poco para el tuyo. Corre la prueba del final de esta página en tu propio modelo.

## Ve qué cambió la salida en nuestras ejecuciones

Enviamos preguntas de ShareGPT después de un system prompt compartido de unos 170 tokens, greedy, con 128 tokens de salida y el thinking apagado. Comparamos cada salida con la salida de una segunda ejecución, token por token. Fue en la segunda GPU de nuestro nodo L4 el 2026-10-22 y 2026-10-23, con `Qwen/Qwen3-0.6B`. Esa GPU se comparte con su dueño y no tenía clock lock.

Un clock cambia la velocidad de una ejecución. No cambia los tokens greedy. Cada conteo sigue siendo una sesión en una GPU.

```listing
title: salidas que difieren con un usuario, de 32
source: capture/gpu/out-l4/greedy-output-cache-batch-dtype.txt
lang: text
note: La tabla para concurrencia 1. El número entre paréntesis es la posición mediana del primer token que difiere. La columna de SGLang viene de la misma prueba en SGLang 0.5.22.
---
comparison                     SGLang 0.6B   vLLM 0.6B
flushed repeat against fresh   0 of 32       0 of 32
cache off against cache off    0 of 32       0 of 32
fresh against warm cache       21 of 32 (45) 11 of 32 (57)
cache on against cache off     25 of 32 (26) 21 of 32 (48)
```

- **Un usuario, el mismo estado de caché.** Una repetición después de un reinicio de caché, o una repetición con la caché apagada, dio el mismo texto. Fue así para los 32 prompts.
- **Un usuario, una caché caliente.** Los mismos prompts contra una caché caliente cambiaron 11 de 32 salidas. La caché encendida contra la apagada cambió 21 de 32.
- **Muchos usuarios.** Con 64 usuarios enviados a la vez, dos ejecuciones con la caché apagada diferían en 50 de 64 salidas. El lote solo cambió la mayoría de las salidas, así que el efecto de la caché no pudo separarse con esa carga.
- **El dtype.** Enviamos 64 preguntas con un usuario con la caché apagada. BF16 contra FP16 cambió 48 de 64 salidas para Qwen3-0.6B y 56 de 64 para Qwen3-1.7B. El primer token diferente llegó en una posición mediana de 51 y 56. Una repetición en el mismo dtype no cambió ninguna.

Así que con un usuario, un reinicio de caché basta para repetir exactamente una salida greedy. Bajo carga, un reinicio no bastó en nuestras ejecuciones. Para un servidor vivo, el modo batch-invariant es el arreglo que cubre esta página, y no lo probamos con esa carga. Nuestros conteos vienen de modelos pequeños y una GPU, así que prueba tu propio modelo.

## Conoce lo que el modo batch-invariant no cubre

En 0.31.0 el modo está en beta. Trabajo de otros equipos muestra tres límites. Nosotros no los medimos:

- **El costo de velocidad.** En el post "Defeating Nondeterminism in LLM Inference" de septiembre de 2025, Thinking Machines Lab corrió 1,000 peticiones de Qwen3-8B en vLLM. Tomaron 26 s por defecto y 55 s con kernels batch-invariant, y 42 s con un mejor kernel de atención. El paper CoRun de 2026 reporta que los kernels batch-invariant más que duplican la latencia y recortan el rendimiento hasta un 74 por ciento.
- **Otros cambios en la ejecución.** El paper de 2026 "Vosti: Specifying, Implementing, and Verifying Deterministic LLM Inference" probó cambios como el chunking de prompts y la reutilización de la caché KV. El modo batch-invariant de vLLM dio logits diferentes bajo algunos de ellos.
- **Algunos caminos del modelo.** En 0.31.0, un modelo que escoge su propio attention backend se salta la comprobación del modo. Así que su salida aún puede depender del lote. La versión 0.32.0 comprueba el backend de cada capa de atención. Un arreglo para modelos MoE con paralelismo de datos, tensores, y expertos bajo torch.compile no está en 0.32.0.

Prueba el setup exacto que sirves: el modelo, el layout de paralelismo, la opción de la caché de prefijos y el presupuesto de tokens.

## Comprueba el resultado

Corre el mismo eval dos veces y compara las salidas token por token, no solo el puntaje. Entre las dos ejecuciones, reinicia la caché de prefijos o reinicia el servidor, como muestra [la página de benchmark](#s-benchmark-your-server-in-15-minutes). Si las salidas difieren, envía dos veces solo el prompt que falla. Si las dos respuestas coinciden cuando va solo, el lote causa la diferencia.

## Conoce el costo de velocidad en nuestra L4

Medimos el costo en nuestra L4 el 2026-10-23 con la frecuencia fijada en 900 MHz. Probamos la configuración predeterminada, la variante independiente del lote y de nuevo la predeterminada. Usamos dos semillas por configuración y vaciamos la caché antes de cada ejecución.

```listing
title: el modo batch-invariant contra el default, Qwen3-0.6B en vLLM 0.31.0
source: capture/gpu/out-l4/batch-invariant-cost.txt
lang: text
note: Las filas de Qwen3-0.6B, donde cada run tuvo un clock mediano de 900 MHz. Las líneas de setup antes de ellas y las filas de Qwen3-8B después están cortadas.
---
…
users   median TPOT default / batch-invariant   output tok/s default / batch-invariant
1       6.9 / 16.9 ms (2.4x)                    140.6 / 58.7 (58% lower)
8       9.9 / 18.2 ms (1.8x)                    755 / 420 (44% lower)
32      18.8 / 25.9 ms (1.4x)                   1,565 / 1,154 (26% lower)
…
```

En `Qwen/Qwen3-8B` a 8 usuarios, el tiempo por token fue 1.4 veces más largo y la salida tok/s 27 por ciento más baja. A 32 usuarios fueron 1.3 veces más largos y 23 por ciento más bajos. Las ejecuciones de 1 usuario del modelo 8B corrieron por debajo del lock, así que los dejamos fuera. El costo relativo cayó a medida que más usuarios compartían cada paso, y fue mayor en el modelo pequeño. Mídelo en tu modelo antes de encender el modo para un servidor vivo.

```takeaways
- Una semilla no basta, porque el lote cambia el orden de las sumas.
- Offline, corre el engine en un proceso con la misma semilla y el mismo orden.
- Online, el modo batch-invariant es el arreglo principal, pero cuesta velocidad y se salta algunos caminos.
- Reinicia la caché de prefijos entre los dos runs que compares.
- Mantén el mismo dtype entre los dos runs que compares.
```

Sources: vLLM documentation at v0.31.0 (docs/usage/reproducibility.md, docs/features/batch_invariance.md), the vLLM source at v0.31.0 (vllm/envs.py), Same Request, Different Answer: Quantization Amplifies Cache-Induced Divergence in LLM Serving (arXiv 2609.04748, 2026), Defeating Nondeterminism in LLM Inference by Horace He and Thinking Machines Lab (2025-09-10), CoRun: Padding is Simple and Efficient for Deterministic LLM Inference (arXiv 2608.14376, 2026), Vosti: Specifying, Implementing, and Verifying Deterministic LLM Inference (arXiv 2609.38981, 2026), the release notes for v0.32.0 (attention backend check for the batch-invariant mode), vLLM pull request 61118 (inductor batch-invariant mode, merged on 2026-10-17 and not in v0.32.0), capture/gpu/out-l4/livecheck-2026-10-22.txt, capture/gpu/out-l4/greedy-output-cache-batch-dtype.txt, capture/gpu/out-l4/batch-invariant-cost.txt.
