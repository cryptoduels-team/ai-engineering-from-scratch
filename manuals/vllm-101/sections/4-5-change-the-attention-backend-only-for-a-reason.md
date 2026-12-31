# Cambia el attention backend solo por una razón

> vLLM escoge el attention backend para tu GPU, y tienes dos razones para sobreescribirlo.

Un post de foro dice que un attention backend diferente es más rápido. Al terminar esta sección puedes leer el backend que escogió vLLM y decidir cuándo sobreescribirlo.

**Nuestro resultado:** en nuestra L4, un backend Triton forzado arregló un arranque que fallaba en el backend que escogió vLLM.

## Lee el backend que escogió vLLM

vLLM escribe una línea al arranque que nombra el backend y los otros backends que podrían correr. Búscala en el log:

```bash
grep "attention backend" server.log
```

En nuestro DGX Spark, con `Qwen3-30B-A3B` y las opciones por defecto, la línea fue:

```listing
title: la línea del attention backend en nuestro DGX Spark
source: capture/gpu/out-gb10/server-load-vllm.log
lang: text
note: La lista contiene solo los backends que pueden correr con este modelo y estas opciones, en el orden en que vLLM los intenta.
---
(EngineCore pid=143) INFO 10-21 10:53:17 [cuda.py:526] Using FLASH_ATTN attention backend out of potential backends: ['FLASH_ATTN', 'FLASHINFER', 'TRITON_ATTN', 'FLEX_ATTENTION'].
```

## Conoce el orden en que vLLM los intenta

vLLM tiene una lista de backends para cada clase de GPU. Quita cada backend que no puede correr con tu modelo y tus opciones, y escoge el primero que queda. Para un modelo estándar en vLLM 0.31.0, el orden es:

| GPU | Ejemplos | Orden |
|---|---|---|
| SM 10.x | B200, GB200 | FlashInfer, FlashAttention, Triton, FlexAttention, TurboQuant |
| otras GPUs NVIDIA | L4 (SM 8.9), H100 (SM 9.0), DGX Spark (SM 12.1) | FlashAttention, FlashInfer, Triton, FlexAttention, TurboQuant |

Las razones de cada exclusión van al log de debug, no al log de info. Para verlas, compara la lista de la línea de arranque con la tabla. Un backend que falta en la lista fue excluido.

## Conoce el cambio que hace una caché KV FP8

En vLLM 0.31.0, FlashAttention lee una caché KV FP8 solo en SM 9.0 y en la familia SM 10.x. Así que en una L4 o un DGX Spark, `--kv-cache-dtype fp8` cambia el backend sin warning. [La página de caché KV FP8](#s-fit-more-users-with-an-fp8-kv-cache) cuenta qué pasó en nuestra L4.

## Fuerza un backend

Fija el backend con `--attention-backend`:

```bash
vllm serve Qwen/Qwen3-8B --kv-cache-dtype fp8 --attention-backend TRITON_ATTN
```

Si el backend que fijas no puede correr con tu modelo y tus opciones, vLLM se detiene en el arranque. El error da la razón. No se mueve a otro backend. Así que un backend forzado es seguro de probar: o corre, o falla al instante.

`--block-size` también excluye backends. Si excluye un backend que está más arriba en la lista, vLLM escribe un warning que lo nombra.

## Ve lo que muestra nuestra ejecución

Nuestra única ejecución con backend forzado cambió el backend y el tipo de dato KV juntos. Así que [su resultado](#s-fit-more-users-with-an-fp8-kv-cache) no muestra qué backend es más rápido. No hemos comparado backends con un solo tipo de dato KV en ninguna de nuestras GPUs.

## Decide

Deja el backend a vLLM. Sobreescribeselo por una de dos razones:

- El arranque falla en el backend que escogió vLLM, como pasó con FlashInfer en nuestra L4.
- Mediste una caída de velocidad en tu propia carga, y un backend diferente la arregló con la misma carga.

Un post de foro que dice que un backend es más rápido probó otra GPU, otro modelo, u otra carga. Mide en la tuya antes de cambiarlo.

```takeaways
- Lee la línea del attention backend en el log de arranque antes de cambiarlo.
- Sobreescribe el backend solo para arreglar un fallo de arranque o una caída de velocidad medida.
- Espera que un backend forzado que no puede correr detenga el arranque con una razón.
```

Sources: capture/gpu/out-gb10/server-load-vllm.log, capture/gpu/incidents/l4-vllm-kv-fp8-flashinfer-attention-jit.txt, capture/gpu/summary/l4.json (load.vllm-fast-b, load.vllm-kv-fp8-triton), the vLLM source at v0.31.0 (vllm/platforms/cuda.py, vllm/v1/attention/backends/fa_utils.py, vllm/v1/attention/backends/flash_attn.py).
