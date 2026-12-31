# Contén más usuarios con una caché KV FP8

> Una caché KV FP8 duplica los tokens que caben, y en una L4 también cambia el attention backend sin avisar.

Tu servidor encola peticiones porque la caché KV está llena. Al terminar esta sección puedes duplicar el pool KV y medir el costo en velocidad y accuracy.

**Nuestro resultado:** en nuestra L4, el primer arranque FP8 falló, y el backend Triton lo arregló. Con el pool mantenido fijo, con un usuario, cada token salió un 2.3 por ciento más rápido.

## Enciéndelo

La caché KV guarda dos valores por cada capa, head, y token. Por defecto, vLLM los guarda en el tipo de dato del modelo, BF16 para `Qwen/Qwen3-8B`, a 2 bytes por valor. FP8 guarda cada valor en 1 byte:

```bash
vllm serve Qwen/Qwen3-8B --kv-cache-dtype fp8
```

Los pesos se quedan en BF16. Solo cambia la caché KV.

## Cuenta lo que te da

Usa la fórmula de [la página de memoria](#s-count-the-memory-before-you-pick-a-gpu) con 1 byte por valor. Para `Qwen/Qwen3-8B`, un token necesita 144 KiB en BF16 y 72 KiB en FP8.

```figure
id: fig-2-4
kind: chart
title: los tokens de KV en un GiB
claim: Para Qwen3-8B, un GiB de caché KV contiene unos 7,300 tokens en BF16 y unos 14,600 tokens en FP8.
caption: Los números vienen de los bytes por token, no de un run. De la config del modelo de Qwen/Qwen3-8B.
```

La misma memoria contiene el doble de tokens. Así caben el doble de usuarios a la misma longitud, o cada usuario puede tener un contexto el doble de largo.

## Arregla el arranque en una L4

En nuestra L4, el primer arranque con `--kv-cache-dtype fp8` falló. La causa es el attention backend:

1. vLLM intenta FlashAttention primero en la L4.
2. FlashAttention en vLLM 0.31.0 lee una caché KV FP8 solo en GPUs de data center Hopper y Blackwell. La L4 es una GPU Ada, SM 8.9.
3. vLLM se pasa a FlashInfer, el siguiente backend de su lista.
4. FlashInfer construye sus kernels en el primer arranque. En nuestro nodo, esa construcción falló.

```listing
title: el error de construcción de FlashInfer en nuestra L4
source: capture/gpu/incidents/l4-vllm-kv-fp8-flashinfer-attention-jit.txt
lang: text
note: Nuestro arranque FP8 del 2026-10-22. vLLM escogió FlashInfer entre dos backends válidos. La construcción de su kernel de prefill FP8 falló, porque el compilador CUDA y los headers CUDA venían de releases diferentes.
---
(EngineCore pid=814129) INFO 10-22 09:11:03 [cuda.py:526] Using FLASHINFER attention backend out of potential backends: ['FLASHINFER', 'TRITON_ATTN'].
(EngineCore pid=814129) ERROR 10-22 09:11:53 [core.py:1433] /data/vllm/.venv/lib/python3.12/site-packages/flashinfer/data/cccl/libcudacxx/include/cuda/std/__cccl/cuda_toolkit.h:41:8: error: #error "CUDA compiler and CUDA toolkit headers are incompatible, please check your include paths"
RuntimeError: Engine core initialization failed. See root cause above. Failed core proc(s): {}
```

El sampler de FlashInfer también falla al construirse en este nodo. Por eso nuestra herramienta de barridas arranca vLLM con `VLLM_USE_FLASHINFER_SAMPLER=0`.

Escoge el backend Triton. Lee una caché KV FP8 y no usa la construcción de FlashInfer. También apaga el sampler de FlashInfer, como hace nuestra herramienta de barridas:

```bash
VLLM_USE_FLASHINFER_SAMPLER=0 vllm serve Qwen/Qwen3-8B --kv-cache-dtype fp8 --attention-backend TRITON_ATTN
```

[La página de attention backend](#s-change-the-attention-backend-only-for-a-reason) explica cómo vLLM escoge un backend.

## Ve lo que muestra nuestra ejecución

**Medimos** la caché KV FP8 con el backend Triton contra el default BF16 en nuestra L4 con `Qwen/Qwen3-8B`, el 2026-10-22. Ambos corrieron en [la sesión con throttle](#l4-sessions), a 1 y 32 usuarios.

Mantuvimos el pool en 24,096 tokens en ambas ejecuciones, como un [pool fijo](#s-count-the-memory-before-you-pick-a-gpu). Así que esta ejecución no muestra el pool más grande. Solo muestra el cambio de velocidad.

| Usuarios, sesión L4 con throttle | TPOT mediano, BF16 / FP8 | Salida tok/s, BF16 / FP8 | Reloj SM mediano, BF16 / FP8 | Semillas, BF16 / FP8 |
|---|---|---|---|---|
| 1 | 104.1 / 101.8 ms | 10.59 / 10.75 | 210 / 210 MHz | 3 / 2 |
| 32 | 142.7 / 138.0 ms | 186.68 / 192.00 | 450 / 480 MHz | 3 / 2 |

A un usuario, FP8 fue un 2.3 por ciento más rápido por token con el mismo clock. Los rangos de las semillas no overlapaban. A 32 usuarios, los rangos de las semillas overlapaban, y la ejecución FP8 tenía el clock más alto. Así que no reclamamos ganancia alguna a 32 usuarios.

Dos cosas cambiaron a la vez: el tipo de dato de la KV y el backend. La tabla no muestra cuál de las dos dio la ganancia. La GPU hizo throttle en ambas ejecuciones, así que lee la razón, no los tiempos.

## Comprueba la accuracy

El 2026-10-23 corrimos las primeras 500 preguntas de GSM8K, 8-shot y greedy, en nuestra L4. Qwen3-8B no tiene KV scales, así que las ejecuciones de KV FP8 usaron un scale de 1.0. Las ejecuciones de KV FP8 usaron el backend Triton, como arriba.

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

Cada intervalo overlapa con el de BF16, así que esta ejecución no mostró diferencia alguna. Con 500 preguntas no puede descartar una pérdida de unos pocos puntos. Es un modelo y un benchmark, así que corre el mismo chequeo en tu modelo y en tu tarea. Un modelo con un layout de atención diferente puede perder más.

El post "The State of FP8 KV-Cache and Attention Quantization in vLLM", del blog de vLLM de abril de 2026, probó cachés KV FP8 sin calibrar. Sus autores son de AWS y Red Hat. En sus pruebas, la mayoría de los modelos se mantuvo cerca de BF16. Algunos no. Nombran a Kimi-K2.5, que usa el backend FlashMLA, como un modelo que no funcionó bien con scales sin calibrar. Nosotros no medimos esos resultados.

### Comprueba que tus scales cargan

Un checkpoint con scales calibrados no siempre los usa. En 0.31.0, el issue 54623 reporta que la familia de modelos Qwen3.5 nunca carga sus KV scales. El issue 60333 reporta lo mismo para un loader de draft MTP. Ambos issues están abiertos.

Primero, busca los scales en el checkpoint. Busca en el weight index de la caché de Hugging Face nombres de tensor que terminen en `k_scale` o `v_scale`. Cambia el nombre de la carpeta del modelo por el del tuyo:

```bash
grep -oE '"[^"]*(k|v)_scale"' ~/.cache/huggingface/hub/models--Qwen--Qwen3-8B/snapshots/*/model.safetensors.index.json | head
```

Sin salida significa que el checkpoint no tiene scales.

Un checkpoint con un solo archivo de pesos no tiene index. Para él, lista los nombres de tensor con el package Python `safetensors`.

Luego lee el log de arranque. El warning `Using KV cache scaling factor 1.0` significa que vLLM usa una escala de 1.0. Si el checkpoint tiene scales y el log aun muestra el warning, el loader los descartó.

Por último, corre tus propios prompts con y sin FP8, y compara las respuestas antes de pasar a producción.

## Qué cambió después de 0.31.0

La versión 0.32.0 agrega una caché KV NVFP4 en GPUs SM 8.x y SM 12.x, que incluyen la L4 y la GB10. Guarda menos bytes por token que FP8. No lo probamos.

```takeaways
- Lee la línea del attention backend después de cambiar el tipo de dato de la KV.
- Si la construcción de FlashInfer falla, arranca con --attention-backend TRITON_ATTN.
- Busca el warning del scale 1.0 y prueba la calidad con tus propios prompts.
```

Sources: capture/gpu/summary/l4.json (load.vllm-fast-b, load.vllm-kv-fp8-triton), capture/gpu/incidents/l4-vllm-kv-fp8-flashinfer-attention-jit.txt, capture/gpu/incidents/l4-vllm-flashinfer-jit.txt, the vLLM source at v0.31.0 (vllm/platforms/cuda.py, vllm/v1/attention/backends/fa_utils.py, vllm/v1/attention/backends/triton_attn.py), vLLM documentation at v0.31.0 (docs/features/quantization/quantized_kvcache.md), the vLLM blog post The State of FP8 KV-Cache and Attention Quantization in vLLM (2026-04-22), vLLM issues 54623 and 60333, the release notes for v0.32.0 (NVFP4 KV cache), capture/gpu/out-l4/gsm8k-fp8-accuracy.txt.
