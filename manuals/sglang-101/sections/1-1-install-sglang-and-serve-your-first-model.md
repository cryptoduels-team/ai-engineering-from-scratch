# Instala SGLang y sirve tu primer modelo

> En unos diez minutos instalamos SGLang, iniciamos un servidor en una GPU, y obtenimos de él las mismas respuestas que obtuvimos en nuestra ejecución registrada.

Empezamos desde una máquina Linux con una GPU NVIDIA y su driver. Terminamos con un servidor en el puerto 30000 que responde a `curl` y al cliente Python de OpenAI.

Al terminar esta sección puedes instalar SGLang con uv o Docker e iniciar un servidor. También puedes comparar sus primeras respuestas con las nuestras y corregir los errores comunes de arranque.

## Qué necesitas

- Linux con una GPU NVIDIA y un driver para CUDA 13. SGLang 0.5.22 publica wheels e imágenes de CUDA 13 únicamente {{docs}}.
- 24 GB de memoria GPU para el modelo de esta sección, `Qwen/Qwen3-8B`. Con menos memoria, usa `Qwen/Qwen3-0.6B`. Los pasos se mantienen igual, y cambian los números de la salida.
- Unos 16 GB de disco libre para los pesos de `Qwen/Qwen3-8B`.
- Docker con el NVIDIA Container Toolkit, o Python 3.11 o más nuevo con `uv`.

Registramos cada salida de esta sección en una NVIDIA L4 con 24 GB. Los listados nombran el archivo de captura, así que puedes comparar tu ejecución con el nuestro línea por línea.

## Comprueba la GPU

Primero, comprueba que el driver ve la GPU:

```bash
nvidia-smi
```

La tabla nombra tu GPU y la versión del driver. Si el comando no aparece, instala el driver de NVIDIA antes de seguir. SGLang no puede arrancar sin él.

## Instala SGLang

Elige un camino. Usa Docker en una máquina que solo tiene el driver de GPU. Usa uv en una máquina que ya tiene el toolkit completo de CUDA, incluido `nvcc`.

En un host L4 con solo un driver, `pip install sglang==0.5.22` terminó sin error. Luego los primeros cuatro inicios del servidor fallaron, cada uno por una pieza distinta faltante del toolkit. [La sección 7.1](#s-operating-sglang) lista los cuatro errores y sus reparaciones.

### Con Docker

Descarga la imagen de la versión que este manual prueba:

```bash
docker pull lmsysorg/sglang:v0.5.22
```

Fijamos el tag. El tag `latest` se mueve a cada nueva versión, y las versiones cambian los valores por defecto.

### Con uv

Crea un entorno e instala SGLang con la versión fijada:

```bash
uv venv --python 3.12
source .venv/bin/activate
uv pip install --prerelease=allow "sglang==0.5.22"
```

Mantén `--prerelease=allow`. Algunas dependencias de SGLang publican solo prereleases. Sin el flag, una versión más vieja de uv instala SGLang 0.5.9 sin ningún aviso {{docs}}.

Ahora comprueba la versión:

```bash
sglang version
```

```listing
title: la versión instalada
source: capture/gpu/out-gb10/sglang-version.txt
lang: text
---
$ sglang version
sglang version: 0.5.22
git revision: N/A
```

Si ves otra versión, la instalación eligió otro lanzamiento. Ejecuta de nuevo el comando de instalación con la versión fijada.

## Inicia el servidor

Inicia el servidor en el entorno donde instalaste SGLang. Este es el comando de nuestra ejecución registrada en el L4:

```bash
sglang serve --model-path Qwen/Qwen3-8B --host 127.0.0.1 --port 30000 \
  --enable-cache-report --enable-metrics --mem-fraction-static 0.85
```

Con Docker, corre el mismo servidor dentro del contenedor. Monta tu caché de Hugging Face, para que los pesos se descarguen una sola vez:

```bash
docker run --rm --gpus all --ipc=host --shm-size 32g -p 127.0.0.1:30000:30000 \
  -v "$HOME/.cache/huggingface:/root/.cache/huggingface" \
  lmsysorg/sglang:v0.5.22 \
  sglang serve --model-path Qwen/Qwen3-8B --host 0.0.0.0 --port 30000 \
  --enable-cache-report --enable-metrics --mem-fraction-static 0.85
```

Nosotros corremos el camino de uv. El comando de Docker sigue la página de instalación de SGLang {{docs}}. Usa `--host 0.0.0.0` porque el puerto debe estar abierto fuera del contenedor. El prefijo `127.0.0.1:` en `-p` mantiene ese puerto en tu propia máquina. El servidor no tiene API key, así que no lo publiques en una interfaz de red.

Tres flags del comando son nuestra elección:

- `--enable-cache-report` pone `cached_tokens` en cada respuesta. Sin él, un cliente no puede ver los aciertos de caché de su propia petición.
- `--enable-metrics` activa el endpoint `/metrics`, que [la sección 1.2](#s-check-that-the-server-is-healthy) lee.
- `--mem-fraction-static 0.85` fija cuánta memoria GPU toma SGLang. [La sección 3.2](#s-mem-fraction-static-and-startup-sizing) muestra cómo elegir el valor.

El primer inicio descarga los pesos. Luego el servidor dimensiona su memoria y prepara sus kernels. Espera la última línea de este listado:

```listing
title: las líneas de arranque de nuestro servidor L4
source: capture/gpu/out-l4/server-default.log
lang: text
note: Cinco líneas del log de arranque. Las líneas de import, descarga y avisos que hay entre ellas están recortadas.
---
[2026-10-17 14:42:45] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 22939, K size: 1.58 GB, V size: 1.58 GB
…
[2026-10-17 14:43:36] max_total_num_tokens=22939, chunked_prefill_size=4096, max_prefill_tokens=16384, max_running_requests=2048, context_len=40960, available_gpu_mem=1.31 GB
…
[2026-10-17 14:43:36] Tree cache initialized: source=default impl=UnifiedRadixCache hybrid_swa=False hybrid_ssm=False hicache_attached=False
[2026-10-17 14:43:37] Engine startup timings (s): load_weight=3.73, kv_cache_allocation=0.40, scheduler_e2e=59.11, cuda_graph={prefill=48.33, decode=2.61, target_verify=0.00, draft_prefill=0.00, draft_decode=0.00, draft_extend=0.00}, tokenizer_e2e=69.10
…
[2026-10-17 14:43:38] The server is fired up and ready to roll!
```

Nuestros pesos ya estaban en disco, así que cargarlos tomó 3.73 s. El inicio tomó aun así cerca de un minuto. La mayor parte de ese minuto, 48.33 s, se fue a la captura de CUDA graphs para prefill. Un inicio posterior en la misma máquina puede reutilizar los kernels compilados de `~/.cache/sglang`.

### Si el servidor no arranca

Lee la última línea de error del log, y luego búscala aquí:

- **El log nombra `Python.h`, `nvcc`, o `-lcudart`.** El host no tiene el toolkit completo de CUDA. Usa el camino de Docker, o aplica las cuatro reparaciones de [la sección 7.1](#s-operating-sglang).
- **El log dice que la GPU se quedó sin memoria.** El modelo y su caché no caben. Baja `--mem-fraction-static`, o usa un modelo más pequeño. [La sección 3.2](#s-mem-fraction-static-and-startup-sizing) muestra la falla y la solución.
- **La descarga falla.** Revisa la red y el nombre del modelo. Con `HF_HUB_OFFLINE=1`, el modelo ya debe estar en la caché.
- **Otro programa usa el puerto 30000.** Inicia el servidor con `--port 30001`, y usa ese puerto en cada petición de abajo.

## Envía una petición con curl

Abre un segundo terminal. Envía una petición a la API nativa de SGLang:

```bash
curl -s http://127.0.0.1:30000/generate \
  -H 'Content-Type: application/json' \
  -d '{"text": "The capital of France is", "sampling_params": {"max_new_tokens": 12, "temperature": 0}}'
```

Nuestro servidor L4 respondió así:

```listing
title: la respuesta de la API nativa
source: capture/gpu/out-l4/generate.txt
lang: json
note: Recortado de la respuesta de /generate. Están recortados los ids de token, el id de la petición, y los campos de timing distintos de e2e_latency.
---
  "text": " Paris. The capital of Italy is Rome. The capital of",
…
  "meta_info": {
…
    "finish_reason": {
      "type": "length",
      "length": 12
…
    "prompt_tokens": 5,
…
    "completion_tokens": 12,
    "cached_tokens": 2,
…
    "e2e_latency": 0.7252887019421905,
```

A temperatura 0, tu texto con `Qwen/Qwen3-8B` puede coincidir con el nuestro palabra por palabra. La respuesta se detuvo tras 12 tokens porque pedimos 12, y `finish_reason` dice `length`.

Dos de los cinco tokens de prompt ya estaban en la caché. Al arrancar, el servidor se envió a sí mismo el prompt "The capital city of France is". Nuestro prompt comparte sus dos primeros tokens con ese prompt de calentamiento, así que la caché de prefijos los saltó.

## Envía la misma pregunta por la API de OpenAI

La mayoría de los clientes usan la API de chat de OpenAI, y SGLang la sirve en el mismo puerto. Primero, envía una petición de chat con curl:

```bash
curl -s http://127.0.0.1:30000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model": "default", "messages": [{"role": "user", "content": "Name one planet. Answer in one word."}], "max_tokens": 64, "temperature": 0, "chat_template_kwargs": {"enable_thinking": false}}'
```

```listing
title: la respuesta de la API de chat de OpenAI
source: capture/gpu/out-l4/generate.txt
lang: json
note: Recortado de la respuesta de /v1/chat/completions. Están recortados el id, el timestamp, y el bloque de metadata.
---
  "model": "default",
…
      "message": {
        "role": "assistant",
        "content": "Earth",
…
      "finish_reason": "stop",
…
  "usage": {
    "prompt_tokens": 21,
    "total_tokens": 23,
    "completion_tokens": 2,
    "prompt_tokens_details": {
      "cached_tokens": 0
    },
    "reasoning_tokens": 0
```

La pregunta tiene siete palabras y se convirtió en 21 tokens de prompt. El chat template agrega marcadores de rol alrededor del mensaje, así que cuéntalos cuando planees la longitud de contexto. `"enable_thinking": false` apaga el modo de pensamiento de Qwen3, así que la respuesta es una palabra, y `reasoning_tokens` es 0.

Ahora envía la misma petición desde Python con el cliente de OpenAI:

```python
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:30000/v1", api_key="none")
response = client.chat.completions.create(
    model="default",
    messages=[{"role": "user", "content": "Name one planet. Answer in one word."}],
    max_tokens=64,
    temperature=0,
    extra_body={"chat_template_kwargs": {"enable_thinking": False}},
)
print(response.choices[0].message.content)
```

El script imprime el campo `content` de la respuesta. Nuestra captura envió el mismo cuerpo JSON con la biblioteca estándar de Python y obtuvo `Earth`. Sin `--api-key` en el servidor, SGLang no verifica la API key, así que cualquier valor funciona.

## Detén el servidor

Pulsa **Ctrl+C** en el terminal del servidor para detenerlo {{docs}}. En producción, envía la señal de parada solo al proceso principal. [La sección 7.1](#s-operating-sglang) explica por qué.

## En un Mac con Apple silicon

SGLang también corre en Apple silicon a través de su backend MLX. Necesitas macOS 14 o más nuevo y unos 8 GB de disco libre. Instala SGLang desde el tag con el extra de MLX:

```bash
git clone --branch v0.5.22 --depth 1 https://github.com/sgl-project/sglang.git
cd sglang
uv venv -p 3.12 .venv && source .venv/bin/activate
cp python/pyproject_other.toml python/pyproject.toml
uv pip install -e "python[srt_mps]"
```

En nuestro Mac, la instalación tomó 3 minutos y 15 segundos. Inicia un servidor con un modelo 4-bit pequeño:

```bash
SGLANG_USE_MLX=1 sglang serve --model-path mlx-community/Qwen3-0.6B-4bit \
  --disable-cuda-graph --enable-cache-report --mem-fraction-static 0.4
```

Luego envía la misma petición `/generate` de arriba. Nuestro Mac respondió " Paris, and the capital of Germany is Berlin. The capital". El modelo más pequeño da otro texto, y los conteos de tokens se mantienen igual. Fija `--mem-fraction-static` en un Mac que también uses para otras tareas. [La sección 3.2](#s-mem-fraction-static-and-startup-sizing) muestra la falla que obtuvimos sin él.

```takeaways
- Fija la versión de SGLang en el comando de instalación y en el tag de la imagen.
- Usa la imagen de Docker en un host que solo tiene el driver de GPU.
- Inicia el servidor con --enable-cache-report y --enable-metrics.
- Espera la línea de listo antes de enviar la primera petición.
- Compara tus primeras respuestas con las registradas antes de cambiar ningún ajuste.
```

Sources: capture/gpu/out-gb10/sglang-version.txt, capture/gpu/out-l4/server-default.command.txt, capture/gpu/out-l4/server-default.log, capture/gpu/out-l4/generate.txt, capture/gpu/out-l4/environment.json, capture/one_request.py, capture/gpu/incidents/l4-toolchain-failures.txt, capture/out/generate.txt; docs/docs/get-started/install.mdx and docs/docs/get-started/quickstart.mdx at v0.5.22; docs/docs/hardware-platforms/apple_metal.mdx and python/pyproject_other.toml at v0.5.22.