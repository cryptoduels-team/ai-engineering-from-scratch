---
id: vllm-serving
title: LLM Serving with vLLM
code: LV
subtitle: Instala, inicia y ajusta un servidor vLLM 0.31.0. Calcula recursos y revisa opciones, valores iniciales y fallos.
hue: 210
sources: manuals/vllm-101
source_hash: c5e8d324d6b0c26b
---

## Infraestructura de inferencia
type: architecture
from: manuals/vllm-101/sections/8-1-why-vllm-runs-three-kinds-of-process.md, manuals/vllm-101/sections/8-3-how-the-block-pool-manages-kv-memory.md, manuals/vllm-101/sections/1-1-install-vllm-and-serve-your-first-model.md, manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md

```arch
node | client | 1,1 | Cliente | curl o SDK de OpenAI | client
node | api | 2,1 | Servidor de API | HTTP y tokenizador | process
node | engine | 3,1 | Núcleo del motor | planificador | process
node | gpu | 4,1 | Proceso de GPU | pesos y paso hacia delante | gpu
node | kv | 3,2 | Bloques KV | 16 tokens por bloque | store
node | metrics | 2,2 | Métricas | ruta /metrics | store
edge | client | api | HTTP
edge | api | engine | solicitudes
edge | engine | gpu | un paso
edge | engine | kv | asigna
edge | api | metrics | lee
```

## Una request
type: flow
from: manuals/vllm-101/sections/8-2-why-one-token-budget-replaces-a-prefill-phase.md

1. **Presupuesto**: cada step tiene un presupuesto de tokens definido por `--max-num-batched-tokens`.
2. **Requests corriendo**: cada una recibe los tokens que necesita, hasta el presupuesto.
3. **Requests esperando**: se admiten mientras queden presupuesto y hueco. `--max-num-seqs` las limita.
4. **Memoria llena**: una request corriendo se detiene y se vuelve a computar más tarde.

## Arranca el servidor
type: annotated-code
lang: bash
from: manuals/vllm-101/sections/1-1-install-vllm-and-serve-your-first-model.md, manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md

```bash
uv venv --python 3.12 --seed                       # clean Python 3.12 environment
source .venv/bin/activate                          # use it in this shell
uv pip install vllm==0.31.0 --torch-backend=auto   # pinned install
vllm serve Qwen/Qwen3-0.6B --reasoning-parser qwen3 2>&1 | tee server.log  # start and keep a log
curl http://localhost:8000/v1/models               # run in a second terminal
```

## Tareas
type: task-table
from: manuals/vllm-101/sections/1-1-install-vllm-and-serve-your-first-model.md, manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md

| Tarea | Código |
|---|---|
| Instala vLLM 0.31.0 | `uv pip install vllm==0.31.0 --torch-backend=auto` |
| Arranca un servidor con el parser de reasoning | `vllm serve Qwen/Qwen3-0.6B --reasoning-parser qwen3` |
| Comprueba la ruta de salud | `curl -i http://localhost:8000/health` |
| Lista el nombre del modelo | `curl http://localhost:8000/v1/models` |
| Apaga el thinking en una request | `"chat_template_kwargs": {"enable_thinking": false}` |

## Comandos
type: command-table
from: manuals/vllm-101/sections/1-1-install-vllm-and-serve-your-first-model.md

| Comando | Qué hace |
|---|---|
| `vllm --version` | Imprime la versión instalada. Debe leer `0.31.0`. |
| `docker logs` | Lee el log del contenedor que corre el servidor. |
| `nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv` | Imprime el nombre de la GPU, la memoria y el driver. |

## Valores por defecto
type: defaults
from: manuals/vllm-101/sections/r-1-flags-and-defaults.md

| Ajuste | Defecto | Nota |
|---|---|---|
| `--host` | todas las interfaces de red | Pon `127.0.0.1` para una prueba local |
| `--port` | 8000 | Puerto HTTP del servidor |
| `--gpu-memory-utilization` | 0.92 | Fracción de la memoria GPU total para una instancia |
| `--max-num-batched-tokens` | 2048 | Por debajo de 70 GiB de memoria GPU. 8192 desde 70 GiB |
| `--max-num-seqs` | 256 | Por debajo de 70 GiB de memoria GPU. 1024 desde 70 GiB |
| `--block-size` | 16 | Tokens por bloque KV |
| `--kv-cache-dtype` | `auto` | Tipo de datos del modelo. `fp8` reduce a la mitad los bytes por token |
| `-O0` hasta `-O3` | `-O2` | Nivel de compilación y CUDA graph |

## Términos clave
type: concepts
from: manuals/vllm-101/sections/8-3-how-the-block-pool-manages-kv-memory.md, manuals/vllm-101/sections/8-2-why-one-token-budget-replaces-a-prefill-phase.md

- **Prefix hash**: un hash de un bloque y el bloque anterior, para que un solo hash nombre a todo un prefijo.
- **Preemption**: vLLM detiene una request para liberar sus bloques y la vuelve a computar más tarde.

## Solución de problemas
type: troubleshooting
from: manuals/vllm-101/sections/7-1-troubleshoot-by-symptom.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El arranque se detiene por KV cache y longitud máxima | Una request a `--max-model-len` necesita más KV cache del que queda | Pon `--max-model-len` a tu request más larga |
| El arranque se detiene por nvcc ausente | FlashInfer compila en el primer arranque y el host no tiene el toolkit CUDA | Instala el toolkit, pon `CUDA_HOME` y arranca de nuevo |
| El servidor cae tras un KV cache FP8 | La cache FP8 elige FlashInfer, que no puede compilar aquí | Añade `--attention-backend TRITON_ATTN` |
| La respuesta empieza con un bloque largo de thinking | Un modelo reasoning corre sin parser | Arranca con `--reasoning-parser qwen3` |
| HTTP 400 por longitud máxima de contexto | Los tokens del prompt más `max_tokens` exceden `--max-model-len` | Envía un prompt más corto o un `max_tokens` menor |
| La segunda corrida del benchmark va más rápido | Una seed fija repite prompts y la prefix cache los sirve | Reinicia la prefix cache y usa una seed nueva |

## Glosario
type: glossary
from: manuals/vllm-101/sections/8-1-why-vllm-runs-three-kinds-of-process.md, manuals/vllm-101/sections/8-3-how-the-block-pool-manages-kv-memory.md, manuals/vllm-101/sections/8-2-why-one-token-budget-replaces-a-prefill-phase.md

- **API server**: el proceso que sirve HTTP, tokeniza y transmite la respuesta en streaming.
- **Engine core**: el proceso que corre el scheduler y el gestor de la cache KV.
- **Block**: un grupo fijo de 16 tokens en la cache KV.
- **Preemption**: detener una request corriendo para liberar sus bloques y luego volver a computarla.

## Preguntas
type: qa
from: manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md, manuals/vllm-101/sections/1-1-install-vllm-and-serve-your-first-model.md, manuals/vllm-101/sections/8-2-why-one-token-budget-replaces-a-prefill-phase.md, manuals/vllm-101/sections/8-3-how-the-block-pool-manages-kv-memory.md

- **¿Un 200 de /health prueba que una request se completa?** No. La ruta no genera un token.
- **¿Por qué la respuesta está vacía con `finish_reason` en length?** El thinking usó todo el `max_tokens`. Sube `max_tokens` o apaga el thinking.
- **¿Por qué el scheduler sirve el decode primero?** Cada request corriendo toma sus tokens del presupuesto primero, así el stream se mantiene suave.
- **¿Por qué los bloques no se reservan por request?** No hay memoria reservada para una longitud que la request nunca alcanza.

## Consejos
type: tips
from: manuals/vllm-101/sections/1-1-install-vllm-and-serve-your-first-model.md, manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md, manuals/vllm-101/sections/7-1-troubleshoot-by-symptom.md

- Guarda el log con `tee server.log` y lee las líneas de arranque en cada inicio.
- En la vía pip, instala el toolkit CUDA antes del primer arranque.
- Usa la ruta de salud para liveness y una request real para readiness.
- Lee la sección de síntomas antes de cambiar un flag.
