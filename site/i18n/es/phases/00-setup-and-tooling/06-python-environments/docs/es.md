# Entornos de Python

> El infierno de dependencias es real. Los entornos virtuales son la cura.

**Tipo:** Construir
**Lenguajes:** Shell
**Prerrequisitos:** Fase 0, Lección 01
**Tiempo:** ~30 minutos

## Objetivos de aprendizaje

- Crear entornos virtuales aislados usando `uv`, `venv` o `conda`
- Escribir un `pyproject.toml` con grupos de dependencias opcionales y generar lockfiles para la reproducibilidad
- Diagnosticar y corregir errores comunes: instalaciones globales, mezcla de pip/conda, incompatibilidades de versiones de CUDA
- Implementar una estrategia de entornos por fase para proyectos con dependencias en conflicto

## El problema

Instalas PyTorch 2.4 para un proyecto de ajuste fino. La semana siguiente, otro proyecto necesita PyTorch 2.1 porque su compilación de CUDA está fijada. Actualizas globalmente y el primer proyecto se rompe. Vuelves a una versión anterior y el segundo se rompe.

Esto es el infierno de dependencias. Ocurre constantemente en el trabajo de IA/ML porque:

- PyTorch, JAX y TensorFlow incluyen sus propios bindings de CUDA
- Las bibliotecas de modelos fijan versiones específicas de los frameworks
- Un `pip install` global sobrescribe lo que había antes
- Las compilaciones de CUDA 11.8 no funcionan con drivers de CUDA 12.x (y viceversa)

La solución: cada proyecto obtiene su propio entorno aislado con sus propios paquetes.

## El concepto

```mermaid
graph TD
    subgraph without["Sin entornos virtuales"]
        SP["Python del sistema"] --> T24["torch 2.4.0 (CUDA 12.4)\nEl proyecto A lo necesita"]
        SP --> T21["torch 2.1.0 (CUDA 11.8)\nEl proyecto B lo necesita"]
        SP --> CONFLICT["CONFLICTO: solo puede\nexistir una versión de torch"]
    end

    subgraph with["Con entornos virtuales"]
        PA["Proyecto A (.venv/)"] --> PA1["torch 2.4.0 (CUDA 12.4)"]
        PA --> PA2["transformers 4.44"]
        PB["Proyecto B (.venv/)"] --> PB1["torch 2.1.0 (CUDA 11.8)"]
        PB --> PB2["diffusers 0.28"]
    end
```

```figure
s0-env-isolation
```

## Constrúyelo

### Opción 1: uv venv (recomendada)

`uv` es el gestor de paquetes de Python más rápido (10-100x más rápido que pip). Maneja entornos virtuales, versiones de Python y resolución de dependencias en una sola herramienta.

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh

uv python install 3.12

cd your-project
uv venv
source .venv/bin/activate
```

Para instalar paquetes:

```bash
uv pip install torch numpy
```

Crea un proyecto con `pyproject.toml` en un solo paso:

```bash
uv init my-ai-project
cd my-ai-project
uv add torch numpy matplotlib
```

### Opción 2: venv (integrado)

Si no puedes instalar `uv`, Python incluye `venv`:

```bash
python3 -m venv .venv
source .venv/bin/activate  # Linux/macOS
.venv\Scripts\activate     # Windows

pip install torch numpy
```

Más lento que `uv`, pero funciona en cualquier lugar donde esté instalado Python.

### Opción 3: conda (cuando lo necesites)

Conda gestiona dependencias que no son de Python, como toolkits de CUDA, cuDNN y bibliotecas de C. Úsalo cuando:

- Necesitas una versión específica del toolkit de CUDA sin instalarla a nivel del sistema
- Estás en un clúster compartido donde no puedes instalar paquetes del sistema
- Las instrucciones de instalación de una biblioteca dicen "usa conda"

```bash
# Instala Miniconda, no la distribución completa de Anaconda
curl -LsSf https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh -o miniconda.sh
bash miniconda.sh -b

conda create -n myproject python=3.12
conda activate myproject

conda install pytorch torchvision torchaudio pytorch-cuda=12.4 -c pytorch -c nvidia
```

Una regla: si usas conda para un entorno, usa conda para todos los paquetes de ese entorno. Mezclar `pip install` en un entorno de conda provoca conflictos de dependencias difíciles de depurar.

### Para este curso: estrategia por fase

Podrías crear un único entorno para todo el curso. No lo hagas. Las distintas fases necesitan dependencias distintas (a veces en conflicto).

Estrategia:

```
ai-engineering-from-scratch/
├── .venv/                    <-- shared lightweight env for phases 0-3
├── phases/
│   ├── 04-neural-networks/
│   │   └── .venv/            <-- PyTorch env
│   ├── 05-cnns/
│   │   └── .venv/            <-- same PyTorch env (symlink or shared)
│   ├── 08-transformers/
│   │   └── .venv/            <-- might need different transformer versions
│   └── 11-llm-apis/
│       └── .venv/            <-- API SDKs, no torch needed
```

El script en `code/env_setup.sh` crea el entorno base de este curso.

## Fundamentos de pyproject.toml

Cada proyecto de Python debería tener un `pyproject.toml`. Reemplaza `setup.py`, `setup.cfg` y `requirements.txt` en un solo archivo.

```toml
[project]
name = "ai-engineering-from-scratch"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "numpy>=1.26",
    "matplotlib>=3.8",
    "jupyter>=1.0",
    "scikit-learn>=1.4",
]

[project.optional-dependencies]
torch = ["torch>=2.3", "torchvision>=0.18"]
llm = ["anthropic>=0.39", "openai>=1.50"]
```

Luego instala:

```bash
uv pip install -e ".[torch]"    # base + PyTorch
uv pip install -e ".[llm]"     # base + LLM SDKs
uv pip install -e ".[torch,llm]" # everything
```

## Lockfiles

Un lockfile fija cada dependencia (incluidas las transitivas) a versiones exactas. Esto garantiza la reproducibilidad: quien instale a partir del lockfile obtendrá exactamente los mismos paquetes.

```bash
# uv genera uv.lock automáticamente al usar uv add
uv add numpy

# pip-tools approach
uv pip compile pyproject.toml -o requirements.lock
uv pip install -r requirements.lock
```

Haz commit de tu lockfile en git. Cuando alguien clone el repositorio, instalará a partir del lockfile y obtendrá versiones idénticas.

## Errores comunes

### 1. Instalar globalmente

```bash
pip install torch  # INCORRECTO: instala en el Python del sistema

source .venv/bin/activate
pip install torch  # CORRECTO: instala en el entorno virtual
```

Comprueba a dónde van tus paquetes:

```bash
which python       # debe mostrar .venv/bin/python, no /usr/bin/python
which pip           # debe mostrar .venv/bin/pip
```

### 2. Mezclar pip y conda

```bash
conda create -n myenv python=3.12
conda activate myenv
conda install pytorch -c pytorch
pip install some-other-package   # BAD: can break conda's dependency tracking
conda install some-other-package # GOOD: let conda manage everything
```

Si tienes que usar pip dentro de conda (algunos paquetes solo están disponibles vía pip), instala primero todos los paquetes de conda y, al final, los paquetes de pip.

### 3. Olvidar la activación

```bash
python train.py           # uses system Python, missing packages
source .venv/bin/activate
python train.py           # uses project Python, packages found
```

El prompt de tu shell debería mostrar el nombre del entorno:

```
(.venv) $ python train.py
```

### 4. Hacer commit de .venv en git

```bash
echo ".venv/" >> .gitignore
```

Los entornos virtuales ocupan entre 200MB y 2GB. Son locales, no portables de una máquina a otra. En su lugar, haz commit de `pyproject.toml` y del lockfile.

### 5. Incompatibilidad de versiones de CUDA

```bash
nvidia-smi                # shows driver CUDA version (e.g., 12.4)
python -c "import torch; print(torch.version.cuda)"  # shows PyTorch CUDA version

# Estas versiones deben ser compatibles.
# Versión de CUDA de PyTorch <= versión de CUDA admitida por el controlador.
```

## Úsalo

Ejecuta el script de configuración para crear tu entorno del curso:

```bash
bash phases/00-setup-and-tooling/06-python-environments/code/env_setup.sh
```

Esto crea un `.venv` en la raíz del repositorio con las dependencias principales instaladas y verificadas.

## Ejercicios

1. Ejecuta `env_setup.sh` y verifica que todas las comprobaciones pasen
2. Crea un segundo entorno virtual, instala en él una versión diferente de numpy y confirma que los dos entornos están aislados
3. Escribe un `pyproject.toml` para un proyecto que necesite tanto PyTorch como el Anthropic SDK
4. Instala deliberadamente un paquete a nivel global (sin activar un venv), fíjate adónde va y luego desinstálalo

### Pistas

**Ejercicio 1.** Ejecuta `bash phases/00-setup-and-tooling/06-python-environments/code/env_setup.sh` desde la raíz del repositorio. Lee cada línea de la salida; cuando una comprobación falle, corrige ese elemento y ejecuta el script de nuevo hasta que ninguna comprobación falle.

**Ejercicio 2.** Crea el segundo entorno en una carpeta nueva con `uv venv`, actívalo e instala un numpy más antiguo fijando la versión, por ejemplo `numpy==1.26.4`. Ejecuta `python -c "import numpy; print(numpy.__version__)"` en cada entorno; las dos versiones deben ser diferentes.

**Ejercicio 3.** Parte del ejemplo de la sección Fundamentos de pyproject.toml y lista `torch` y `anthropic` bajo `dependencies`. Ejecuta `uv pip install -e .` o `uv sync` en un entorno nuevo; el archivo es correcto cuando ambos paquetes se importan sin errores.

**Ejercicio 4.** Desactiva todos los entornos, ejecuta `pip install --user <small package>`, luego ejecuta `pip show <package>` y lee la línea `Location`. Desinstálalo con `pip uninstall <package>` y vuelve a ejecutar `pip show` para confirmar que ya no está.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Entorno virtual | "Un venv" | Un directorio aislado que contiene un intérprete de Python y paquetes, separado del Python del sistema |
| Lockfile | "Dependencias fijadas" | Un archivo que lista cada paquete y su versión exacta, garantizando instalaciones idénticas entre máquinas |
| pyproject.toml | "El nuevo setup.py" | El archivo de configuración estándar de proyectos de Python, que reemplaza a setup.py/setup.cfg/requirements.txt |
| Dependencia transitiva | "Una dependencia de una dependencia" | El paquete B depende de C; si instalas A, que depende de B, C es una dependencia transitiva de A |
| Incompatibilidad de CUDA | "Mi GPU no funciona" | PyTorch se compiló para una versión de CUDA distinta de la que admite el driver de tu GPU |