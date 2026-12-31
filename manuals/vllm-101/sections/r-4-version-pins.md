# Versiones fijadas

> Esta página lista las versiones de vLLM, PyTorch, CUDA, y las imágenes que usaron nuestras ejecuciones.

Usa esta página para igualar tu setup al nuestro antes de comparar un número.

## vLLM

| Elemento | Valor |
|---|---|
| Versión | 0.31.0 |
| Commit del tag | `db9527a46873454610df6dbedf79a36d6bf1a7f6`, de fecha 2026-10-02 |
| Release de GitHub | publicada 2026-10-05 |
| PyTorch que requiere el wheel de CUDA | 2.13.0 |
| CUDA de la imagen por defecto | 13.0 |
| Python de la imagen por defecto | 3.12 |

## Las máquinas

| Elemento | NVIDIA L4 | DGX Spark |
|---|---|---|
| GPU | NVIDIA L4, compute capability 8.9 | NVIDIA GB10, compute capability 12.1 |
| Memoria | 24 GB GDDR6, 22.1 GiB visibles | LPDDR5x unificada vendida como 128 GB, 121.69 GiB visibles para la GPU |
| Arquitectura de CPU | x86_64 | aarch64 |
| Driver | 615.71.09 | 580.159.03 |
| Cómo corrió vLLM | el wheel de pip en un entorno virtual | la imagen `vllm/vllm-openai:v0.31.0` |
| Attention backend | FlashAttention 2, por la regla de selección para esta GPU | FlashAttention 2, nombrado en el log de arranque como `FLASH_ATTN` |

## Los modelos

| Modelo | Máquina | Uso |
|---|---|---|
| `Qwen/Qwen3-8B` | L4 | todas las ejecuciones de L4 excepto la ejecución de pesos FP8 |
| `Qwen/Qwen3-8B-FP8` | L4 | la ejecución de pesos FP8 |
| `Tengyunw/qwen3_8b_eagle3` | L4 | el draft EAGLE3 |
| `Qwen/Qwen3-30B-A3B-Instruct-2507` | DGX Spark | todas las ejecuciones de GB10 |

## El engine de comparación y el client

| Elemento | Valor |
|---|---|
| SGLang | 0.5.22, para las ejecuciones cara a cara |
| Benchmark client | `sglang.benchmark.serving` de SGLang 0.5.22, con `--backend vllm` para las ejecuciones de vLLM |
| PyTorch del entorno del client | 2.14.1 con CUDA 13.0 |

Sources: the vLLM source at v0.31.0 (requirements/cuda.txt, docker/Dockerfile), the GitHub release list of vllm-project/vllm (fetched 2026-10-21), capture/gpu/summary/l4.json and gb10.json (environment), capture/gpu/out-gb10/server-load-vllm.log.
