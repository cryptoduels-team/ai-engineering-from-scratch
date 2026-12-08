---
id: gpu-cloud-docker-keys
title: GPUs, Cloud, Docker and API Keys
code: GC
subtitle: Check the GPU, size a model for VRAM, run CUDA in Docker, store API keys and fix API errors.
hue: 135
sources: phases/00-setup-and-tooling/03-gpu-setup-and-cloud, phases/00-setup-and-tooling/04-apis-and-keys, phases/00-setup-and-tooling/07-docker-for-ai
source_hash: e45710fb5dcd7c6b
---

## Dónde correr
type: defaults
from: phases/00-setup-and-tooling/03-gpu-setup-and-cloud/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| GPU NVIDIA local | $0 | Instala CUDA + cuDNN. Uso regular, datasets grandes |
| Google Colab (free tier) | $0 | Runtime > Change runtime type > T4 GPU |
| GPU en la nube (Lambda, RunPod, Vast.ai) | $0.20-2.00/hr | SSH + instalación. Entrenamiento serio |
| CPU | fases 1-3 | La mayoría de lecciones corre bien en CPU |
| Regla práctica de fp16 | 2 bytes por parámetro | Mantén margen para activaciones |

## Checa la GPU
type: annotated-code
lang: python
from: phases/00-setup-and-tooling/03-gpu-setup-and-cloud/docs/en.md, phases/00-setup-and-tooling/03-gpu-setup-and-cloud/code/gpu_check.py

```python
torch.cuda.is_available()                     # False means no GPU
torch.version.cuda                            # PyTorch CUDA version
torch.cuda.get_device_name(0)                 # GPU name
props = torch.cuda.get_device_properties(0)
vram_gb = props.total_memory / 1e9            # VRAM in GB
params_fp16 = vram_gb * 1e9 / 2               # max parameters in fp16
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
torch.cuda.synchronize()                      # before and after a GPU timing
```

## Guarda y usa una API key
type: flow
from: phases/00-setup-and-tooling/04-apis-and-keys/docs/en.md, phases/00-setup-and-tooling/04-apis-and-keys/code/first_api_call.py, phases/00-setup-and-tooling/04-apis-and-keys/code/first_api_call.ts

1. **Shell**: `export ANTHROPIC_API_KEY="sk-ant-..."`. Nunca pongas keys en el código.
2. **Archivo .env**: `ANTHROPIC_API_KEY=sk-ant-...`. Agrega `.env` a `.gitignore`.
3. **SDK**: `anthropic.Anthropic()` lee la key del environment.
4. **Request**: endpoint, key, y un body con `model`, `max_tokens`, `messages`.
5. **Response**: JSON con `content`, `usage` y `stop_reason`.

## Primera llamada con el SDK
type: annotated-code
lang: python
from: phases/00-setup-and-tooling/04-apis-and-keys/docs/en.md, phases/00-setup-and-tooling/04-apis-and-keys/code/first_api_call.py

```python
client = anthropic.Anthropic()
MODEL = os.environ.get("LLM_MODEL", "claude-sonnet-5")   # model id
response = client.messages.create(
    model=MODEL,
    max_tokens=256,
    messages=[{"role": "user", "content": "<prompt>"}]
)
print(response.content[0].text)                          # reply text
response.usage.input_tokens, response.usage.output_tokens  # billed tokens
```

## Llamada HTTP cruda
type: defaults
from: phases/00-setup-and-tooling/04-apis-and-keys/docs/en.md, phases/00-setup-and-tooling/04-apis-and-keys/code/first_api_call.py, phases/00-setup-and-tooling/04-apis-and-keys/code/first_api_call.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Endpoint | `https://api.anthropic.com/v1/messages` | `method="POST"` |
| `x-api-key` | `ANTHROPIC_API_KEY` | Header de la key |
| `anthropic-version` | `2023-06-01` | Header de versión |
| `LLM_MODEL` | `claude-sonnet-5` | Alias de Sonnet sin fecha |
| `max_tokens` | 256 | Valor de la lección |
| `MOCK` | `"1"` | El puerto TypeScript entonces omite la red |

## Errores de API
type: troubleshooting
from: phases/00-setup-and-tooling/04-apis-and-keys/outputs/prompt-api-troubleshooter.md, phases/00-setup-and-tooling/04-apis-and-keys/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| 401 Unauthorized | Key incorrecta o faltante | `echo $ANTHROPIC_API_KEY \| head -c 10` |
| 403 Forbidden | Sin permiso para endpoint o modelo | Revisa los permisos de la key |
| 429 Too Many Requests | Rate limited | Espera y reintenta, o reduce la frecuencia |
| 400 Bad Request | Body malformado | Revisa campos, nombre de modelo, formato de mensajes |
| 500/502/503 | Problema del servidor | Espera un minuto y reintenta |
| Timeout | La request tardó demasiado | Reduce max_tokens o usa streaming |
| Connection refused | Base URL o red incorrecta | `curl -I https://api.anthropic.com` |

## Instala Docker y acceso a GPU
type: command-table
from: phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md
span: 2

| Comando | Qué hace |
|---|---|
| `curl -fsSL https://get.docker.com \| sh` | Instala Docker en Ubuntu |
| `sudo usermod -aG docker $USER` | Docker sin sudo. Cierra sesión y vuelve a entrar |
| `docker run hello-world` | Verifica la instalación |
| `sudo apt-get install -y nvidia-container-toolkit` | Acceso a GPU para contenedores (Linux) |
| `sudo nvidia-ctk runtime configure --runtime=docker` | Registra el runtime, luego `sudo systemctl restart docker` |
| `docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi` | Prueba la GPU en un contenedor |

## Imágenes base
type: defaults
from: phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `nvidia/cuda:12.4.1-devel-ubuntu22.04` | ~4 GB | nvcc para flash-attn, bitsandbytes |
| `nvidia/cuda:12.4.1-runtime-ubuntu22.04` | ~1.5 GB | Código pre-construido. Sin compiladores |
| `pytorch/pytorch:2.6.0-cuda12.4-cudnn9-runtime` | ~6 GB | PyTorch ya instalado |
| `python:3.12-slim` | ~150 MB | Sin CUDA. Solo CPU |

## Construye y corre la imagen de dev
type: annotated-code
lang: bash
from: phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md, phases/00-setup-and-tooling/07-docker-for-ai/code/Dockerfile

```bash
docker build -t ai-dev -f phases/00-setup-and-tooling/07-docker-for-ai/code/Dockerfile .
docker run --rm -it --gpus all \
    -v $(pwd):/workspace \               # your code
    -v ~/models:/models \                # models survive rebuilds
    -p 8888:8888 \                       # Jupyter port
    ai-dev jupyter notebook --ip=0.0.0.0 --port=8888 --no-browser --allow-root
```

## Stack de Compose
type: architecture
from: phases/00-setup-and-tooling/07-docker-for-ai/code/docker-compose.yml, phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md

```arch
node | host | 1,1 | Host folders | ~/models, ~/datasets, repo | store
node | dev | 2,1 | ai-dev | Jupyter on 8888, nvidia GPU | gpu
node | qd | 3,1 | qdrant | qdrant/qdrant:v1.12.5 | store
node | vol | 3,2 | qdrant_data | /qdrant/storage | store
edge | host | dev | volumes
edge | dev | qd | http://qdrant:6333
edge | qd | vol | volume
```

## Tareas de Docker
type: task-table
from: phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md

| Tarea | Código |
|---|---|
| Inicia el stack | `docker compose up -d` |
| Detén y borra el volumen | `docker compose down -v` |
| Shell en un servicio | `docker compose exec ai-dev bash` |
| Tamaños de imágenes | `docker images` |
| Recupera disco | `docker system prune -a` |
| GPU en un contenedor | `docker exec -it <container_id> nvidia-smi` |
| Sigue logs | `docker logs -f <container_id>` |

## Arreglos de Docker
type: troubleshooting
from: phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `No matching distribution found for torch==2.6.0+cu124` | Mac elige la imagen arm64 | `FROM --platform=linux/amd64` |
| Sin GPU en una Mac o box de CPU | No hay CUDA allí | Quita `--gpus all` y el bloque deploy de NVIDIA |
| Modelo de 14 GB desaparece tras parar | Sin volume mount | `-v ~/models:/models` |
| El servidor no es alcanzable desde el host | Bind a localhost | `host="0.0.0.0"` y `-p 5000:5000` |

## Consejos
type: tips
from: phases/00-setup-and-tooling/03-gpu-setup-and-cloud/docs/en.md, phases/00-setup-and-tooling/04-apis-and-keys/docs/en.md, phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md

- Cronometra el segundo run de GPU. El primero incluye costo de arranque.
- Corre `!nvidia-smi` en Colab antes de confiar en un benchmark.
- Configura cada API key cuando una lección la necesite.
- Lee la llamada HTTP cruda cuando falle una llamada del SDK.
- Agrega paquetes nuevos al Dockerfile y reconstruye. Las capas sin cambios vienen del cache.