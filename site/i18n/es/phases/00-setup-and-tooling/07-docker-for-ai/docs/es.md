# Docker para IA

> Los contenedores hacen que el "funciona en mi máquina" sea cosa del pasado.

**Tipo:** Construir
**Lenguajes:** Docker
**Prerrequisitos:** Fase 0, Lecciones 01 y 03
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Crear una imagen de Docker con soporte de GPU que incluya CUDA, PyTorch y bibliotecas de IA a partir de un Dockerfile
- Montar directorios del host como volúmenes para persistir modelos, datasets y código entre reconstrucciones del contenedor
- Configurar el NVIDIA Container Toolkit para exponer GPUs dentro de los contenedores
- Orquestar aplicaciones de IA multi-servicio (servidor de inferencia + base de datos vectorial) con Docker Compose

## El problema

Entrenaste un modelo en tu portátil con PyTorch 2.3, CUDA 12.4 y Python 3.12. Tu colega tiene PyTorch 2.1, CUDA 11.8 y Python 3.10. Tu modelo falla en su máquina. Tu Dockerfile funciona en ambas.

Los proyectos de IA son una pesadilla de dependencias. Un stack típico incluye Python, PyTorch, drivers de CUDA, cuDNN, bibliotecas C del sistema y paquetes especializados como flash-attn que requieren versiones exactas del compilador. Docker empaqueta todo esto en una única imagen que se ejecuta de forma idéntica en cualquier parte.

## El concepto

Docker encapsula tu código, tu runtime, tus bibliotecas y tus herramientas del sistema en una unidad aislada llamada contenedor. Piénsalo como una máquina virtual ligera, salvo que comparte el kernel del sistema operativo del host en lugar de ejecutar el suyo propio, por lo que arranca en segundos en lugar de minutos.

```mermaid
graph TD
    subgraph without["Sin Docker"]
        A1["Tu máquina<br/>Python 3.12<br/>CUDA 12.4<br/>PyTorch 2.3"] -->|falla| X1["???"]
        A2["La máquina de otro<br/>Python 3.10<br/>CUDA 11.8<br/>PyTorch 2.1"] -->|falla| X2["???"]
        A3["El servidor<br/>Python 3.11<br/>CUDA 12.1<br/>PyTorch 2.2"] -->|falla| X3["???"]
    end

    subgraph with_docker["Con Docker: la misma imagen en todas partes"]
        B1["Tu máquina<br/>Python 3.12 | CUDA 12.4<br/>PyTorch 2.3 | Tu código"]
        B2["La máquina de otro<br/>Python 3.12 | CUDA 12.4<br/>PyTorch 2.3 | Tu código"]
        B3["El servidor<br/>Python 3.12 | CUDA 12.4<br/>PyTorch 2.3 | Tu código"]
    end
```

### Por qué los proyectos de IA necesitan Docker más que la mayoría

1. **Los drivers de GPU son frágiles.** El código de CUDA 12.4 no se ejecuta en CUDA 11.8. Docker aísla el toolkit de CUDA dentro del contenedor mientras comparte el driver de GPU del host mediante el NVIDIA Container Toolkit.

2. **Los pesos de los modelos son grandes.** Un modelo de 7B parámetros ocupa 14 GB en fp16. No quieres volver a descargarlo cada vez que reconstruyes. Los volúmenes de Docker permiten montar un directorio de modelos desde el host.

3. **Las arquitecturas multi-servicio son comunes.** Una aplicación de IA real no es solo un script de Python. Es un servidor de inferencia, una base de datos vectorial para RAG, quizás un frontend web. Docker Compose orquesta todo esto con un solo comando.

### Vocabulario clave

| Término | Qué significa |
|------|---------------|
| Imagen | Una plantilla de solo lectura. Tu receta. Se construye a partir de un Dockerfile. |
| Contenedor | Una instancia en ejecución de una imagen. Tu cocina. |
| Dockerfile | Instrucciones para construir una imagen. Capa por capa. |
| Volumen | Almacenamiento persistente que sobrevive a los reinicios del contenedor. |
| docker-compose | Una herramienta para definir aplicaciones multi-contenedor en YAML. |

### Patrones de contenedores comunes en IA

```
Contenedor de desarrollo
  Kit completo. Soporte de editor. Jupyter. Herramientas de depuración.
  Se usa durante el desarrollo y la experimentación.

Contenedor de entrenamiento
  Mínimo. Solo el script de entrenamiento y sus dependencias.
  Se ejecuta en clústeres de GPU. Sin editor, sin Jupyter.

Contenedor de inferencia
  Optimizado para servir. Imagen pequeña. Inicio en frío rápido.
  Se ejecuta detrás de un balanceador de carga en producción.
```

```figure
s0-image-layers
```

## Constrúyelo

### Paso 1: Instalar Docker

```bash
# macOS
brew install --cask docker
open /Applications/Docker.app

# Ubuntu
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Cierra la sesión y vuelve a entrar para aplicar el cambio de grupo
```

Verifica:

```bash
docker --version
docker run hello-world
```

### Paso 2: Instalar NVIDIA Container Toolkit (Linux con GPU NVIDIA)

Esto permite que los contenedores de Docker accedan a tu GPU. Los usuarios de macOS y Windows (WSL2) pueden saltarse este paso; Docker Desktop maneja el passthrough de GPU de forma diferente en esas plataformas.

```bash
distribution=$(. /etc/os-release;echo $ID$VERSION_ID)
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
curl -s -L https://nvidia.github.io/libnvidia-container/$distribution/libnvidia-container.list | \
    sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' | \
    sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list

sudo apt-get update
sudo apt-get install -y nvidia-container-toolkit
sudo nvidia-ctk runtime configure --runtime=docker
sudo systemctl restart docker
```

Prueba el acceso a la GPU dentro de un contenedor:

```bash
docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi
```

Si ves la información de tu GPU, el toolkit funciona.

### Paso 3: Entender las imágenes base

Elegir la imagen base adecuada ahorra horas de depuración.

```
nvidia/cuda:12.4.1-devel-ubuntu22.04
  Kit CUDA completo. Incluye compiladores.
  Úsala para: compilar paquetes que necesitan nvcc (flash-attn, bitsandbytes)
  Tamaño: ~4 GB

nvidia/cuda:12.4.1-runtime-ubuntu22.04
  Solo el runtime de CUDA. Sin compiladores.
  Úsala para: ejecutar código ya compilado
  Tamaño: ~1.5 GB

pytorch/pytorch:2.6.0-cuda12.4-cudnn9-runtime
  PyTorch preinstalado sobre CUDA.
  Úsala para: saltarte el paso de instalar PyTorch
  Tamaño: ~6 GB

python:3.12-slim
  Sin CUDA. Solo CPU.
  Úsala para: inferencia en CPU, herramientas ligeras
  Tamaño: ~150 MB
```

### Paso 4: Escribir un Dockerfile para desarrollo de IA

Aquí está el Dockerfile en `code/Dockerfile`. Repásalo:

```dockerfile
FROM --platform=linux/amd64 nvidia/cuda:12.4.1-devel-ubuntu22.04

ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    software-properties-common \
    git \
    curl \
    build-essential \
    && add-apt-repository -y ppa:deadsnakes/ppa \
    && apt-get update && apt-get install -y --no-install-recommends \
    python3.12 \
    python3.12-venv \
    python3.12-dev \
    && rm -rf /var/lib/apt/lists/*

RUN update-alternatives --install /usr/bin/python python /usr/bin/python3.12 1

RUN curl -sSL https://raw.githubusercontent.com/pypa/get-pip/3b73145063be545b649ad9ca83ea8da5fc915a4f/public/get-pip.py -o /tmp/get-pip.py \
    && echo "a341e1a43e38001c551a1508a73ff23636a11970b61d901d9a1cad2a18f57055  /tmp/get-pip.py" | sha256sum -c - \
    && python /tmp/get-pip.py \
    && rm /tmp/get-pip.py \
    && update-alternatives --install /usr/bin/pip pip /usr/local/bin/pip3.12 1

RUN python -m pip install --no-cache-dir --upgrade pip setuptools wheel

RUN python -m pip install --no-cache-dir \
    torch==2.6.0+cu124 \
    torchvision==0.21.0+cu124 \
    torchaudio==2.6.0+cu124 \
    --index-url https://download.pytorch.org/whl/cu124

RUN python -m pip install --no-cache-dir \
    numpy \
    pandas \
    scikit-learn \
    matplotlib \
    jupyter \
    transformers \
    datasets \
    accelerate \
    safetensors

WORKDIR /workspace

VOLUME ["/workspace", "/models"]

EXPOSE 8888

CMD ["python"]
```

Constrúyelo:

```bash
docker build -t ai-dev -f phases/00-setup-and-tooling/07-docker-for-ai/code/Dockerfile .
```

Esto tarda un poco la primera vez (descarga de la imagen base de CUDA + PyTorch). Las construcciones posteriores usan capas en caché.

**macOS / Apple Silicon (M1/M2/M3/M4):** El `--platform=linux/amd64` en la línea `FROM` es lo que hace que esta build tenga éxito en una Mac. La imagen base de CUDA también incluye una variante arm64 y Docker Desktop la elige automáticamente en Apple Silicon, pero PyTorch publica sus wheels `cu124` solo para x86_64, por lo que la capa `pip install torch==2.6.0+cu124` falla con `No matching distribution found for torch==2.6.0+cu124`. Fijar la plataforma descarga la imagen x86_64 y la ejecuta bajo emulación: la build es más lenta y el contenedor no tiene GPU (tampoco hay CUDA en una Mac de todos modos). En una Mac, omite `--gpus all` de los comandos `docker run` de abajo. Para trabajo con GPU en Apple Silicon, ejecuta las lecciones de forma nativa con la build de MPS de la Lección 01 y reserva esta imagen para hosts Linux x86_64 con GPU NVIDIA.

Ejecútalo:

```bash
docker run --rm -it --gpus all \
    -v $(pwd):/workspace \
    -v ~/models:/models \
    ai-dev python -c "import torch; print(f'PyTorch {torch.__version__}, CUDA: {torch.cuda.is_available()}')"
```

Ejecuta Jupyter dentro del contenedor:

```bash
docker run --rm -it --gpus all \
    -v $(pwd):/workspace \
    -v ~/models:/models \
    -p 8888:8888 \
    ai-dev jupyter notebook --ip=0.0.0.0 --port=8888 --no-browser --allow-root
```

### Paso 5: Montajes de volúmenes para datos y modelos

Los montajes de volúmenes son críticos para el trabajo de IA. Sin ellos, tus descargas de modelos de 14 GB desaparecen cuando el contenedor se detiene.

```bash
# Monta el directorio de tu código
-v $(pwd):/workspace

# Mount a shared models directory
-v ~/models:/models

# Mount datasets
-v ~/datasets:/data
```

Dentro de tu script de entrenamiento, carga desde la ruta montada:

```python
from transformers import AutoModel

model = AutoModel.from_pretrained("/models/llama-7b")
```

El modelo vive en el sistema de archivos de tu host. Reconstruye el contenedor tantas veces como quieras sin volver a descargar el modelo.

### Paso 6: Docker Compose para aplicaciones de IA multi-servicio

Una aplicación RAG real necesita un servidor de inferencia y una base de datos vectorial. Docker Compose ejecuta ambos con un solo comando.

Consulta `code/docker-compose.yml`:

```yaml
services:
  ai-dev:
    build:
      context: .
      dockerfile: Dockerfile
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
    volumes:
      - ../../../:/workspace
      - ~/models:/models
      - ~/datasets:/data
    ports:
      - "8888:8888"
    stdin_open: true
    tty: true
    command: jupyter notebook --ip=0.0.0.0 --port=8888 --no-browser --allow-root

  qdrant:
    image: qdrant/qdrant:v1.12.5
    ports:
      - "6333:6333"
      - "6334:6334"
    volumes:
      - qdrant_data:/qdrant/storage

volumes:
  qdrant_data:
```

Inicia todo:

```bash
cd phases/00-setup-and-tooling/07-docker-for-ai/code
docker compose up -d
```

Ahora tu contenedor de desarrollo de IA puede alcanzar la base de datos vectorial en `http://qdrant:6333` por el nombre de servicio. Docker Compose crea una red compartida automáticamente.

Prueba la conexión desde dentro del contenedor de IA:

```python
from qdrant_client import QdrantClient

client = QdrantClient(host="qdrant", port=6333)
print(client.get_collections())
```

Detén todo:

```bash
docker compose down
```

Añade `-v` para eliminar también el volumen de qdrant:

```bash
docker compose down -v
```

### Paso 7: Comandos de Docker útiles para el trabajo con IA

```bash
# List running containers
docker ps

# Enumera todas las imágenes y sus tamaños
docker images

# Remove unused images (reclaim disk space)
docker system prune -a

# Comprueba el uso de la GPU dentro de un contenedor en ejecución
docker exec -it <container_id> nvidia-smi

# Copia un archivo del contenedor al equipo anfitrión
docker cp <container_id>:/workspace/results.csv ./results.csv

# View container logs
docker logs -f <container_id>
```

## Úsalo

Ahora tienes un entorno de desarrollo de IA reproducible. Para el resto de este curso:

- Usa `docker compose up` para iniciar a la vez tu entorno de desarrollo y la base de datos vectorial
- Monta tu código, tus modelos y tus datos como volúmenes para que no se pierda nada entre reconstrucciones
- Cuando una lección requiera un nuevo paquete de Python, añádelo al Dockerfile y reconstruye
- Comparte tu Dockerfile con tus compañeros de equipo. Ellos obtienen exactamente el mismo entorno.

### ¿Sin GPU?

Elimina el flag `--gpus all` y el bloque deploy de NVIDIA. El contenedor sigue funcionando para las lecciones basadas en CPU. PyTorch detecta la ausencia de CUDA y recurre a la CPU automáticamente.

## Ejercicios

1. Construye el Dockerfile y ejecuta `python -c "import torch; print(torch.__version__)"` dentro del contenedor
2. Inicia el stack de docker-compose y verifica que Qdrant sea accesible desde el contenedor de IA en `http://qdrant:6333/collections`
3. Añade `flask` al Dockerfile, reconstruye y ejecuta un servidor de API simple en el puerto 5000. Mapea el puerto con `-p 5000:5000`
4. Mide el tamaño de la imagen con `docker images`. Prueba cambiar la imagen base de `devel` a `runtime` y compara los tamaños

### Pistas

**Ejercicio 1.** Construye con el comando `docker build -t ai-dev -f phases/00-setup-and-tooling/07-docker-for-ai/code/Dockerfile .` de la lección y luego ejecuta el import dentro de `docker run --rm ai-dev`. En una Mac, omite `--gpus all`, como explica la lección. El contenedor debe imprimir una versión que empiece por `2.6.0`.

**Ejercicio 2.** Ejecuta `docker compose up -d` en la carpeta `code/`, luego abre una shell en el servicio `ai-dev` con `docker compose exec ai-dev bash`. Dentro de él, ejecuta `curl http://qdrant:6333/collections`; una respuesta JSON significa que el nombre del servicio se resuelve en la red de compose.

**Ejercicio 3.** Añade una línea `RUN pip install flask` al Dockerfile, reconstruye y arranca el servidor con `host="0.0.0.0"`, porque un servidor ligado a localhost dentro del contenedor no es accesible desde fuera. Abre `http://localhost:5000` en tu máquina para confirmar que el mapeo de puertos funciona.

**Ejercicio 4.** Ejecuta `docker images ai-dev` y anota la columna SIZE. Cambia `devel` por `runtime` en la línea `FROM`, construye con una etiqueta nueva y compara los dos tamaños; la imagen de runtime deja fuera los compiladores y los headers.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Contenedor | "VM ligera" | Un proceso aislado que usa el kernel del host, con su propio sistema de archivos y su propia red |
| Capa de imagen | "Paso cacheado" | Cada instrucción del Dockerfile crea una capa. Las capas sin cambios se cachean, por lo que las reconstrucciones son rápidas. |
| NVIDIA Container Toolkit | "GPU en Docker" | Un hook de runtime que expone las GPUs del host a los contenedores mediante el flag `--gpus` |
| Montaje de volumen | "Carpeta compartida" | Un directorio del host mapeado en el contenedor. Los cambios persisten después de que el contenedor se detiene. |
| Imagen base | "Punto de partida" | La imagen `FROM` sobre la que se construye tu Dockerfile. Determina qué viene preinstalado. |