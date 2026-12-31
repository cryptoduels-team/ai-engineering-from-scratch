# Haz que quepa un modelo más grande con pesos FP8

> Los pesos FP8 liberan memoria para la caché KV, y el cambio de velocidad depende de lo que tu GPU soporte.

Tu modelo cabe, pero solo con un pool KV pequeño. Al terminar esta sección puedes decidir entre un checkpoint BF16 y uno FP8 con el mismo presupuesto de memoria.

**Nuestro resultado:** en nuestra L4 con clock fijo, el checkpoint FP8 dio un 36 por ciento más de salida que BF16. Fue a 32 usuarios y con el mismo pool.

## Elige un checkpoint

Un checkpoint FP8 guarda la mayoría de los pesos en 1 byte en vez de 2. Muchos creadores de modelos publican uno junto al modelo BF16. Para `Qwen/Qwen3-8B`, el checkpoint FP8 es `Qwen/Qwen3-8B-FP8`, y lo sirves como cualquier otro modelo:

```bash
vllm serve Qwen/Qwen3-8B-FP8
```

vLLM lee la cuantización de la config del checkpoint, así que no fijas ningún flag extra. Si no existe un checkpoint FP8, vLLM puede cuantizar un modelo BF16 al cargarlo, con `--quantization fp8_per_tensor`. No probamos ese camino.

## Conoce lo que corre tu GPU

La L4 es una GPU Ada, SM 8.9, y tiene matemática FP8. Así que vLLM hace la matemática de matrices del modelo en FP8, y pueden subir tanto la velocidad como la memoria libre.

Las GPUs anteriores a Ada, como la A100, no tienen matemática FP8. En esas, vLLM mantiene los pesos en FP8 y corre un kernel weight-only. Te quedas con el ahorro de memoria, pero espera menos ganancia de velocidad. No probamos una GPU así.

## Cuenta la memoria que libera

Los pesos ocupan casi la mitad de la memoria en FP8. vLLM entrega al pool KV la memoria que libera. Para `Qwen/Qwen3-8B`, cada GiB de pool KV contiene unos 7,300 tokens en BF16, como muestra [la página de caché KV FP8](#s-fit-more-users-with-an-fp8-kv-cache).

En nuestras ejecuciones mantuvimos el pool en 24,096 tokens como un [pool fijo](#s-count-the-memory-before-you-pick-a-gpu), para que ambas ejecuciones tuvieran el mismo espacio. Así que no medimos el pool más grande. La ganancia de espacio viene de los bytes, no de una ejecución.

## Ve lo que muestran nuestras ejecuciones

**Medimos** `Qwen/Qwen3-8B-FP8` contra `Qwen/Qwen3-8B` en nuestra L4 el 2026-10-22, en [la sesión con el clock fijado a 900 MHz](#l4-sessions). Corrimos 1 y 32 usuarios con dos semillas cada uno.

```figure
id: fig-2-5
kind: chart
title: pesos FP8 contra BF16 a 32 usuarios
claim: Con el clock fijo y el mismo pool KV, los pesos FP8 dieron 284.7 contra 208.8 tokens de salida por segundo a 32 usuarios.
caption: Cada barra es la mediana de dos semillas. El run BF16 tuvo un clock mediano de 881 MHz y el run FP8, 900 MHz. De capture/gpu/summary/l4.json.
```

| Usuarios, sesión L4 con clock fijo | TPOT mediano, BF16 / FP8 | Salida tok/s, BF16 / FP8 | Clock SM mediano, BF16 / FP8 |
|---|---|---|---|
| 32 | 119.9 / 83.8 ms | 208.8 / 284.7 | 881 / 900 MHz |
| 1 | no comparado / 35.3 ms | no comparado / 25.4 | 210 / 900 MHz |

A 32 usuarios, FP8 dio un 36 por ciento más de salida y recortó un 30 por ciento el tiempo por token. Los rangos de las semillas no overlapaban en ninguno de los dos números. El clock de BF16 estuvo unos 2 por ciento más bajo, mucho menos que la brecha.

Con un usuario, la ejecución BF16 cayó a 210 MHz, por debajo del clock fijado, porque la GPU hizo throttle. Así que no comparamos los dos con un usuario.

## Usa un checkpoint de 4 o 8 bits

FP8 reduce los pesos a la mitad. Un checkpoint de 4 bits guarda la mayoría de los pesos en medio byte. Así puede caber un modelo con el doble de parámetros. En una GPU de 24 GB como la L4, un checkpoint de 4 bits es una forma común de servir un modelo de 14B.

vLLM 0.31.0 lee estos formatos de la config del checkpoint, así que no fijas ningún flag para un checkpoint ya publicado:

| Formato | Qué guarda | Notas en 0.31.0 |
|---|---|---|
| AWQ y GPTQ | pesos de 4 bits, matemática de 16 bits | corre desde las GPUs Turing en adelante, con los kernels Marlin rápidos en Ampere, Ada, y Hopper |
| compressed-tensors W4A16 o W8A8 | pesos de 4 u 8 bits, hechos con la biblioteca LLM Compressor | el proyecto vLLM sugiere esta biblioteca para hacer tu propio checkpoint |
| bitsandbytes | pesos de 4 bits, hechos cuando el servidor carga el modelo | necesita el paquete aparte `vllm-bnb-plugin`, y luego fija `--quantization bitsandbytes` en un modelo que no esté cuantizado |
| GGUF | el formato de archivo de llama.cpp | necesita el paquete aparte `vllm-gguf-plugin`, y la documentación de vLLM lo llama experimental |

Por ejemplo, Qwen publica un checkpoint AWQ de 4 bits de Qwen3-14B:

```bash
vllm serve Qwen/Qwen3-14B-AWQ --max-model-len 8192
```

Arrancamos este checkpoint AWQ una vez en una L4, sin el flag `--quantization`. El log mostró `quantization=auto_awq` y el kernel Marlin. Los pesos tomaron 9.44 GiB, y el pool contuvo 36,272 tokens. No medimos su velocidad ni su accuracy.

También arrancamos dos de los otros formatos en la segunda GPU compartida de nuestro nodo L4 el 2026-10-23. Esa GPU hizo throttle, así que no damos velocidades.

- **bitsandbytes.** Sin el plugin, `--quantization bitsandbytes` se para al arrancar con `Unknown quantization method: bitsandbytes`. Instala primero el plugin, con `uv pip install vllm-bnb-plugin`, o `pip install vllm-bnb-plugin` en el camino de pip. Con él, `Qwen/Qwen3-1.7B` cargó en 1.33 GiB contra 3.22 GiB en BF16, que es un 41 por ciento. El pool creció de 92,960 a 108,512 tokens.
- **GGUF.** Con el plugin instalado, `vllm serve unsloth/Qwen3-0.6B-GGUF:Q4_K_M --tokenizer Qwen/Qwen3-0.6B` cargó 0.55 GiB de pesos, y una petición de chat devolvió HTTP 200.

El 41 por ciento es de un modelo pequeño. Incluye los embeddings y la capa de salida, que se quedan en 16 bits. Por eso la proporción puede diferir en un modelo más grande. No medimos la accuracy de ninguno de los dos formatos.

Un modelo de 4 bits puede perder más accuracy que uno FP8, y la pérdida depende del modelo y del método. Prueba ambos formatos con tus propios prompts.

## Comprueba la accuracy

El 2026-10-23 corrimos las primeras 500 preguntas de GSM8K, 8-shot y greedy, en nuestra L4, con `Qwen/Qwen3-8B` contra `Qwen/Qwen3-8B-FP8`:

```listing
title: accuracy GSM8K, 500 preguntas, 8-shot, Qwen3-8B en vLLM 0.31.0
source: capture/gpu/out-l4/gsm8k-fp8-accuracy.txt
lang: text
note: Las filas de vLLM. Las filas de SGLang del mismo archivo están cortadas.
---
engine   config                     correct   accuracy   Wilson 95% interval
…
vLLM     BF16                       459/500   91.8%      89.1 to 93.9
vLLM     FP8 weights                453/500   90.6%      87.7 to 92.9
vLLM     FP8 KV cache               454/500   90.8%      87.9 to 93.0
vLLM     FP8 weights + FP8 KV       453/500   90.6%      87.7 to 92.9
```

Los pesos FP8 puntuaron 1.2 puntos más abajo, y los dos intervalos overlapan. Así que esta ejecución no mostró diferencia, y no puede descartar una pérdida de unos pocos puntos. Es un modelo y un benchmark. Corre tus propios prompts en los dos checkpoints, y compara las respuestas antes de pasar a producción. No corrimos este chequeo en los formatos de 4 bits.

```takeaways
- Sirve un checkpoint FP8 ya publicado, sin ningún flag extra.
- Usa un checkpoint de 4 bits cuando el modelo no quepa en FP8.
- Comprueba la calidad de la salida con tus propios prompts antes de producción.
```

Sources: capture/gpu/summary/l4.json (load.vllm-lock-b, load.vllm-lock-fp8), the vLLM source at v0.31.0 (vllm/model_executor/layers/quantization/fp8.py), vLLM documentation at v0.31.0 (docs/features/quantization/online.md, docs/features/quantization/README.md, docs/features/quantization/auto_awq.md, docs/features/quantization/gptqmodel.md, docs/features/quantization/bnb.md, docs/features/quantization/gguf.md, docs/features/quantization/llm_compressor/), capture/gpu/out-l4/livecheck-2026-10-22.txt, capture/gpu/out-l4/livecheck-2026-10-23.txt, vLLM documentation at v0.31.0 (docs/features/quantization/bnb.md), capture/gpu/out-l4/gsm8k-fp8-accuracy.txt.
