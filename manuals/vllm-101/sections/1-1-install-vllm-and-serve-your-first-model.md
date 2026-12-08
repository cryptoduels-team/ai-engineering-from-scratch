# Instala vLLM y sirve tu primer modelo

> Puedes ir de una máquina vacía a un token en streaming desde tu propio servidor vLLM con tres comandos y una petición.

Tienes una GPU NVIDIA y un nombre de modelo, y quieres tu propio endpoint compatible con OpenAI. Al terminar esta sección puedes instalar vLLM, arrancar un servidor, enviarle una petición y leer el log de arranque.

Usamos vLLM 0.31.0 en cada comando. vLLM publica una versión menor cada dos semanas más o menos, así que fija la versión en tu comando de instalación.

## Revisa la GPU primero

Primero, comprueba que el driver ve tu GPU. Ejecuta este comando:

```bash
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv
```

Ves una línea por cada GPU, con su nombre y su memoria. Si el comando no se encuentra, instala el driver de NVIDIA antes de continuar. vLLM no instala el driver por ti.

Revisa el resto de tu máquina contra esta tabla. Viene de la guía de instalación de vLLM 0.31.0. No probamos los límites inferiores.

| Necesitas | Valor en 0.31.0 |
|---|---|
| Sistema operativo | Linux, o WSL en Windows, para las rutas de uv y pip. Docker necesita un host con el NVIDIA container toolkit |
| GPU | NVIDIA, compute capability 7.5 o superior, como una T4, una L4, una A100, o una H100 |
| Driver | lo bastante nuevo para CUDA 12.9 con el wheel por defecto, y R580 o más nuevo para la imagen de CUDA 13 |
| Python | 3.10 a 3.13 |
| Token de Hugging Face | solo para un modelo con acceso restringido, fijado como `HF_TOKEN` |

## Instala vLLM

Elige uno de tres caminos. Usa el primer camino salvo que tengas una razón para elegir otro.

**Camino 1, uv.** uv crea un entorno Python limpio y elige la build de PyTorch que coincide con tu driver de CUDA.

```bash
uv venv --python 3.12 --seed
source .venv/bin/activate
uv pip install vllm==0.31.0 --torch-backend=auto
```

**Camino 2, pip.** Usa un entorno virtual nuevo con Python 3.12 y luego instala la misma versión.

```bash
python3.12 -m venv .venv && source .venv/bin/activate
pip install vllm==0.31.0
```

**Camino 3, Docker.** La imagen oficial trae vLLM, PyTorch, y CUDA. Descargamos `vllm/vllm-openai:v0.31.0` en nuestro DGX Spark arm64, y corrió.

```bash
docker run --rm --gpus all --ipc=host -p 8000:8000 \
  -v ~/.cache/huggingface:/root/.cache/huggingface \
  vllm/vllm-openai:v0.31.0 Qwen/Qwen3-0.6B --reasoning-parser qwen3
```

La imagen arranca el servidor por ti, así que con Docker te saltas el siguiente paso. Monta tu caché de Hugging Face, o el contenedor descarga los pesos de nuevo en cada arranque. Lee el log con `docker logs` en el contenedor.

Comprueba la instalación con `vllm --version`. Ves `0.31.0`.

En los caminos de uv y pip, el primer arranque compila kernels de FlashInfer, así que necesita un CUDA toolkit con `nvcc`, y `CUDA_HOME` apuntando a él. La imagen Docker ya trae uno. Instalamos vLLM 0.31.0 con uv en un host que solo tenía un driver, y cada arranque paraba con `Could not find nvcc`. Instala el toolkit, fija `CUDA_HOME`, y arranca de nuevo. [La página de troubleshooting](#s-troubleshoot-by-symptom) cubre esto y un toolkit que no coincide.

## Arranca el servidor

Ahora arranca un modelo pequeño. Qwen3-0.6B tiene 0.6 mil millones de parámetros, así que sus pesos en BF16 necesitan unos 1.2 GB.

```bash
vllm serve Qwen/Qwen3-0.6B --reasoning-parser qwen3 2>&1 | tee server.log
```

El servidor escucha en el puerto 8000. El primer arranque descarga los pesos, así que toma más que el siguiente arranque.

El comando `tee` muestra el log en el terminal y también lo escribe en `server.log`. Las páginas posteriores buscan en ese archivo con `grep`, así que conserva este nombre en cada arranque.

Qwen3 es un modelo de razonamiento. Escribe su razonamiento primero, entre etiquetas `<think>`, y luego la respuesta. `--reasoning-parser qwen3` le dice a vLLM que mueva el razonamiento fuera del texto de la respuesta. Sin él, el razonamiento se queda al inicio de la respuesta. [La página de modelos de razonamiento](#s-serve-reasoning-models) explica el parser.

El log de arranque es largo. Seis líneas te dicen casi todo lo que necesitas. El listing las muestra desde nuestro DGX Spark, donde servimos el Qwen3-30B-A3B más grande. Tus líneas tienen la misma forma con números más pequeños.

```listing
title: las líneas de arranque que hay que leer, desde un DGX Spark
source: capture/gpu/out-gb10/server-load-vllm.log
lang: text
note: Seis líneas cortadas del inicio del log. Se cortaron el banner, la config completa del engine, y la lista de rutas.
---
(APIServer pid=1) INFO 10-21 10:53:02 [api_utils.py:347]  ▄▄ ▄█ █     █     █ ▀▄▀ █  version 0.31.0
(EngineCore pid=143) INFO 10-21 10:53:14 [gpu_worker.py:479] Using V2 Model Runner
(EngineCore pid=143) INFO 10-21 10:53:17 [cuda.py:526] Using FLASH_ATTN attention backend out of potential backends: ['FLASH_ATTN', 'FLASHINFER', 'TRITON_ATTN', 'FLEX_ATTENTION'].
(EngineCore pid=143) INFO 10-21 10:58:45 [model_runner.py:407] Model loading took 56.93 GiB memory and 330.542793 seconds
(EngineCore pid=143) INFO 10-21 10:59:46 [gpu_worker.py:692] Available KV cache memory: 31.32 GiB
(EngineCore pid=143) INFO 10-21 10:59:46 [kv_cache_utils.py:2464] GPU KV cache size: 234,960 tokens, Maximum concurrency for 8,192 tokens per request: 28.68x
```

Lee las líneas en este orden:

1. **La versión.** Debe coincidir con la versión que fijaste.
2. **El model runner.** vLLM 0.31.0 usa el Model Runner V2 en CUDA por defecto. Algunas funciones lo cambian de vuelta a V1, y esta línea lo muestra.
3. **El backend de atención.** vLLM elige uno para tu GPU. Un cambio en el tipo de datos de la caché KV puede cambiar esta línea.
4. **Carga del modelo.** Esta línea da la memoria que tomaron los pesos y el tiempo que tomó cargarlos.
5. **La memoria de caché KV disponible.** Esta línea da la memoria que queda para la caché KV después de los pesos y del perfil de arranque.
6. **El tamaño de la caché KV.** Esta línea da los tokens que caben en la caché y el número de peticiones de longitud completa que caben al mismo tiempo. La Parte 2 empieza desde esta línea.

El servidor está listo cuando el log muestra `Application startup complete.`. En nuestro DGX Spark eso tomó unos ocho minutos para 57 GiB de pesos. La línea de carga del modelo da 330.5 segundos, y 325 de esos segundos fueron para leer los archivos de pesos.

```figure
id: fig-1-2
kind: structure
title: las seis líneas de arranque que hay que leer
claim: Seis líneas de arranque muestran la versión, el runner, el backend de atención, la memoria de pesos, la memoria KV libre, y el tamaño del pool.
caption: Lee cada fila de izquierda a derecha: la línea del log, nuestro valor en el DGX Spark, y lo que decide. De capture/gpu/out-gb10/server-load-vllm.log.
```

## Envía la primera petición

Abre un segundo terminal. Envía una petición de chat con curl:

```bash
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model": "Qwen/Qwen3-0.6B", "messages": [{"role": "user", "content": "Name three prime numbers."}], "max_tokens": 64, "chat_template_kwargs": {"enable_thinking": false}}'
```

El campo `chat_template_kwargs` apaga el razonamiento para esta petición sola, así que 64 tokens alcanzan para la respuesta. La respuesta es un objeto JSON. El texto de la respuesta está en `choices[0].message.content`, y los conteos de tokens están en `usage`. En el log del servidor, una línea nueva muestra la ruta de la petición y `200 OK`.

Si dejas el razonamiento encendido, el modelo puede gastar los 64 tokens en él. El razonamiento va entonces al campo `reasoning`, `content` es null, y `finish_reason` es `length`. Vimos exactamente esto en una L4. Dale a una petición con razonamiento un `max_tokens` mucho más grande.

El servidor habla la API de OpenAI, así que el cliente Python de OpenAI funciona sin un cambio en tu código:

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8000/v1", api_key="EMPTY")
stream = client.chat.completions.create(
    model="Qwen/Qwen3-0.6B",
    messages=[{"role": "user", "content": "Name three prime numbers."}],
    stream=True,
    extra_body={"chat_template_kwargs": {"enable_thinking": False}},
)
for chunk in stream:
    print(chunk.choices[0].delta.content or "", end="", flush=True)
```

Los tokens se imprimen uno por uno conforme el servidor los transmite. Ese es tu primer token en streaming.

## Cuando la salida es distinta

- **El servidor se detiene con un error de falta de memoria (out-of-memory).** Otro programa usa la GPU, o el modelo es demasiado grande. Lee [la página de falta de memoria](#s-fix-out-of-memory-at-startup).
- **La respuesta empieza con un bloque `<think>` largo.** El servidor corre sin un parser de razonamiento. Arráncalo con `--reasoning-parser qwen3`, o envía `"chat_template_kwargs": {"enable_thinking": false}` en la petición.
- **La respuesta está vacía y `finish_reason` es `length`.** El razonamiento usó todo `max_tokens`. Sube `max_tokens`, o apaga el razonamiento para la petición.
- **La petición regresa 404.** El nombre del modelo en la petición debe coincidir con el nombre en `vllm serve`. Ejecuta `curl http://localhost:8000/v1/models` para verlo.
- **Las respuestas usan un muestreo distinto al que fijaste.** Por defecto, vLLM aplica la configuración de muestreo del repositorio del modelo. Arranca el servidor con `--generation-config vllm` para usar los valores por defecto de vLLM.
- **El arranque toma muchos minutos.** El primer arranque descarga los pesos. En un DGX Spark, la carga de pesos es lenta en 0.31.0 para modelos grandes.

```takeaways
- Fija la versión de vLLM en cada comando de instalación.
- Arranca el servidor con `tee server.log`, y lee las seis líneas de arranque en cada arranque.
- Envía una petición con curl antes de conectar una aplicación.
```

Sources: vLLM documentation at v0.31.0 (docs/getting_started/quickstart.md, docs/getting_started/installation/gpu.md, docs/getting_started/installation/gpu.cuda.inc.md, docs/deployment/docker.md, docs/features/reasoning_outputs.md), capture/gpu/out-gb10/server-load-vllm.log, issue 58726, capture/gpu/out-l4/livecheck-2026-10-23.txt.