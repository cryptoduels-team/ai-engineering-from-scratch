# Cómo elige vLLM un backend de atención

> Esta página explica el orden de selección para cada clase de GPU y qué elige vLLM cuando la primera opción no puede correr.

El kernel de atención es la parte del forward pass que más cambia entre GPUs. Al terminar esta sección puedes predecir el backend que elige vLLM en tu GPU. También puedes explicar por qué un cambio de un flag puede intercambiarlo.

## Una lista para cada clase de GPU

vLLM 0.31.0 tiene más de 30 backends de atención. En una GPU CUDA, recorre una lista ordenada y toma el primer backend que puede correr el modelo con tu configuración. Para un modelo con atención estándar, la lista es:

| GPU | Orden |
|---|---|
| GPUs de datacenter Blackwell, como la B200 | FlashInfer, FlashAttention, Triton, FlexAttention, TurboQuant |
| Toda otra GPU CUDA, que incluye la L4 y la GB10 | FlashAttention, FlashInfer, Triton, FlexAttention, TurboQuant |

Los modelos con atención latente multi-cabeza, como la familia DeepSeek, tienen sus propias listas.

FlashAttention mismo tiene versiones. vLLM usa la versión 3 en GPUs Hopper y la 4 en GPUs de datacenter Blackwell donde está soportada. Toda otra GPU recibe la versión 2, así que tanto nuestra L4 como nuestra GB10 corrieron FlashAttention 2. Nuestro log de GB10 nombra la elección y la lista:

```listing
title: la línea del backend desde un arranque de GB10
source: capture/gpu/out-gb10/server-load-vllm.log
lang: text
note: vLLM tomó la primera entrada de la lista.
---
(EngineCore pid=143) INFO 10-21 10:53:17 [cuda.py:526] Using FLASH_ATTN attention backend out of potential backends: ['FLASH_ATTN', 'FLASHINFER', 'TRITON_ATTN', 'FLEX_ATTENTION'].
```

## Por qué un flag cambia el backend

Cada backend declara qué soporte: el tipo de datos de la caché KV, el tamaño de cabeza y el tamaño de bloque. También declara los modos de CUDA graphs. Si tu configuración pide algo que el primer backend no puede hacer, vLLM pasa al siguiente.

La caché KV en FP8 es el caso común. En una L4, FlashAttention 2 no puede leer una caché FP8. Con `--kv-cache-dtype fp8`, vLLM la salta y elige FlashInfer si está instalado, o Triton si no lo está. Tu resultado FP8 mide entonces un tipo de datos nuevo y un kernel nuevo al mismo tiempo. En nuestra L4 la build de FlashInfer falló, como muestra [la página de caché KV en FP8](#s-fit-more-users-with-an-fp8-kv-cache).

## Por qué el orden difiere

Nuestra lectura: el orden refleja qué kernels fueron los más rápidos y mejor probados en cada clase cuando se escribió la lista. FlashInfer tiene kernels afinados para las GPUs de datacenter Blackwell, así que va primero ahí. En clases más antiguas, FlashAttention tiene el historial más largo. La lista es un juicio que cambia entre releases, no una ley.

Por eso el manual te dice que leas la línea del backend tras cada arranque, y tras cada cambio de flag. Si dos ejecuciones usaron backends distintos, comparaste kernels, no configuraciones. `--attention-backend` fija un backend por su nombre de enum, como `TRITON_ATTN`.

```takeaways
- vLLM toma el primer backend de una lista para tu clase de GPU que soporte tu configuración.
- Una caché KV en FP8 en una L4 intercambia FlashAttention 2 por FlashInfer o Triton.
- Lee la línea del backend tras cada arranque, y fija el backend cuando compares configuraciones.
```

Sources: the vLLM source at v0.31.0 (vllm/platforms/cuda.py, vllm/v1/attention/backends/registry.py, vllm/v1/attention/backends/fa_utils.py), vLLM documentation at v0.31.0 (docs/design/attention_backends.md), vLLM issue 60262, capture/gpu/out-gb10/server-load-vllm.log.