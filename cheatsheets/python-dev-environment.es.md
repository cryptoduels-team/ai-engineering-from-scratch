---
id: python-dev-environment
title: Python Dev Environment for AI
code: PD
subtitle: Instala uv, aísla cada proyecto, fija versiones, comprueba rutas y configura VS Code para evitar errores silenciosos.
hue: 210
sources: phases/00-setup-and-tooling/01-dev-environment, phases/00-setup-and-tooling/06-python-environments, phases/00-setup-and-tooling/08-editor-setup, phases/00-setup-and-tooling/13-python-for-ai-engineering
source_hash: c1902990e64b40be
---

## La pila de cuatro capas
type: architecture
from: phases/00-setup-and-tooling/01-dev-environment/docs/en.md

```arch
node | sys | 1,1 | 1. Base del sistema | SO, shell, git, editor, drivers de GPU | process
node | pkg | 2,1 | 2. Gestores de paquetes | uv, pnpm, cargo, juliaup | store
node | run | 3,1 | 3. Entornos de ejecución | Python 3.11+, Node 20+, Rust, Julia | process
node | lib | 4,1 | 4. Bibliotecas de IA/ML | PyTorch, JAX, transformers | model
edge | sys | pkg | instalar primero
edge | pkg | run |
edge | run | lib |
```

## Instala el conjunto de herramientas
type: command-table
from: phases/00-setup-and-tooling/01-dev-environment/docs/en.md
span: 2

| Comando | Qué hace |
|---|---|
| `xcode-select --install` | Herramientas de build y git de macOS |
| `sudo apt install -y build-essential git curl wget unzip` | Herramientas base de Ubuntu o Debian |
| `wsl --install -d Ubuntu-24.04` | Windows: usa WSL2 |
| `curl -LsSf https://astral.sh/uv/install.sh \| sh` | Instala uv |
| `uv python install 3.12` | Instala Python 3.12 |
| `fnm install 22` y luego `fnm use 22` | Node.js 22 para las lecciones de TypeScript |
| `npm install -g pnpm` | Instala pnpm |

## Haz un entorno
type: task-table
from: phases/00-setup-and-tooling/06-python-environments/docs/en.md
span: 2

| Tarea | Código |
|---|---|
| uv venv (recomendado) | `uv venv` y luego `source .venv/bin/activate` |
| Proyecto nuevo con pyproject.toml | `uv init my-ai-project` y luego `uv add torch numpy matplotlib` |
| venv integrado | `python3 -m venv .venv` |
| Activar en Windows | `.venv\Scripts\activate` |
| Entorno conda | `conda create -n myproject python=3.12` y luego `conda activate myproject` |
| Instalar un grupo extra | `uv pip install -e ".[torch,llm]"` |
| Hacer un lockfile | `uv pip compile pyproject.toml -o requirements.lock` |
| Instalar desde el lockfile | `uv pip install -r requirements.lock` |

## pyproject.toml con extras
type: annotated-code
lang: toml
from: phases/00-setup-and-tooling/06-python-environments/docs/en.md

```toml
[project]
name = "ai-engineering-from-scratch"
version = "0.1.0"
requires-python = ">=3.11"            # course minimum
dependencies = [
    "numpy>=1.26",
    "matplotlib>=3.8",
    "jupyter>=1.0",
    "scikit-learn>=1.4",
]
[project.optional-dependencies]
torch = ["torch>=2.3", "torchvision>=0.18"]   # uv pip install -e ".[torch]"
llm = ["anthropic>=0.39", "openai>=1.50"]     # uv pip install -e ".[llm]"
```

## Comprobar la ruta
type: command-table
from: phases/00-setup-and-tooling/01-dev-environment/docs/en.md, phases/00-setup-and-tooling/01-dev-environment/code/verify.py, phases/00-setup-and-tooling/06-python-environments/docs/en.md, phases/00-setup-and-tooling/06-python-environments/code/env_setup.sh

| Comando | Qué hace |
|---|---|
| `verify.py --route beginner` | Ruta por defecto. Requiere python y git |
| `--route ml-foundations` | También requiere numpy |
| `--route agent-skills` | Requiere python, git, node y npx |
| `--route llm-engineering`, `agents`, `mcp`, `certification` | Requieren python y git |
| `--show-later` | También comprueba herramientas opcionales y posteriores |
| `[PASS]`, `[FAIL]`, `[LATER]` | Estado de cada sonda. Código de salida 1 ante un FAIL |
| `bash .../code/env_setup.sh` | Hace `.venv` en la raíz del repo y la verifica |

## Instala PyTorch y comprueba la GPU
type: annotated-code
lang: bash
from: phases/00-setup-and-tooling/01-dev-environment/docs/en.md, phases/00-setup-and-tooling/06-python-environments/docs/en.md

```bash
nvidia-smi                                    # versión de CUDA del driver
uv pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
uv pip install torch torchvision torchaudio   # macOS: build simple con MPS
python -c "import torch; print(torch.version.cuda)"   # versión de CUDA de PyTorch
python -c "import torch; print(torch.__version__)"    # la instalación funcionó
which python                                  # debe mostrar .venv/bin/python
```

## Ajustes de VS Code
type: defaults
from: phases/00-setup-and-tooling/08-editor-setup/docs/en.md, phases/00-setup-and-tooling/08-editor-setup/code/vscode/settings.json

| Ajuste | Defecto | Nota |
|---|---|---|
| `python.analysis.typeCheckingMode` | `"basic"` | Atrapa tipos de argumentos mal antes de una corrida |
| `editor.formatOnSave` | `true` | Black formatea cada guardado |
| `black-formatter.args` | `["--line-length", "88"]` | Black hace salto a los 88 |
| `editor.rulers` | `[88, 120]` | 120 marca docstrings largos |
| `notebook.output.scrolling` | `true` | la salida larga de entrenamiento queda pequeña |
| `files.autoSave` | `"afterDelay"` | `files.autoSaveDelay` es 1000 |
| `terminal.integrated.scrollback` | 10000 | líneas guardadas en el terminal |
| `ruff.lint.run` | `"onSave"` | Ruff analiza cada guardado |

## Solución de problemas
type: troubleshooting
from: phases/00-setup-and-tooling/01-dev-environment/docs/en.md, phases/00-setup-and-tooling/06-python-environments/docs/en.md, phases/00-setup-and-tooling/08-editor-setup/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Faltan paquetes en la corrida | Venv no activo | `source .venv/bin/activate` |
| `which python` muestra `/usr/bin/python` | Instalación global | Activa y luego instala de nuevo |
| Se rompe un entorno conda | `pip install` mezclado en conda | Conda primero, paquetes pip al final |
| No se usa la GPU | PyTorch CUDA por encima del CUDA del driver | El CUDA de PyTorch debe ser <= al del driver |
| Falla la instalación de Torch en un Mac | Wheels `--index-url .../cuXXX` | Instala la build simple |
| `Not installing fnm due to missing dependencies.` | No hay `unzip` | `sudo apt install -y unzip` |
| `Cannot install under Rosetta 2` | El terminal corre como `i386` | `arch -arm64 brew install fnm` |
| `code` no se encuentra en macOS | El comando de shell no está en PATH | "Install 'code' command in PATH" |

## Bugs silenciosos de Python
type: annotated-code
lang: python
from: phases/00-setup-and-tooling/13-python-for-ai-engineering/docs/en.md, phases/00-setup-and-tooling/13-python-for-ai-engineering/code/main.py

```python
independent = list(weights)                  # la asignación no copia
grid = [[0] * 3 for _ in range(2)]           # no [[0] * 3] * 2
def add_good(item, bucket=None): ...         # nunca bucket=[]
hidden: list[int] = field(default_factory=lambda: [64, 32])
random.Random(seed).shuffle(order)           # generador privado
sum(x * y for x, y in zip(a, b, strict=True))  # ValueError si las longitudes difieren
for epoch in range(2):
    sizes = [len(b) for b in batches(range(10), 4)]  # generador nuevo en cada época
raise ValueError(f"label must be an integer, got {text!r}") from None
if __name__ == "__main__":                   # las pruebas importan sin el demo
```

## Preguntas
type: qa
from: phases/00-setup-and-tooling/06-python-environments/docs/en.md, phases/00-setup-and-tooling/13-python-for-ai-engineering/docs/en.md, phases/00-setup-and-tooling/01-dev-environment/docs/en.md

- **¿Un entorno para todo el curso?** No. Las fases necesitan dependencias en conflicto. Usa una estrategia por fase.
- **¿Cuándo conda?** Para un toolkit CUDA sin instalarlo en el sistema, o en un cluster compartido.
- **¿Hacer commit de `.venv`?** No. Añade `.venv/` a `.gitignore`. Haz commit de `pyproject.toml` y el lockfile.
- **¿Sin CUDA en un Mac?** Eso es esperable. MPS es el backend de GPU de Apple.
- **¿Por qué falla `(3, 2)` con `(3,)`?** El 2 y el 3 finales difieren. Usa `keepdims=True`.

## Consejos
type: tips
from: phases/00-setup-and-tooling/01-dev-environment/docs/en.md, phases/00-setup-and-tooling/06-python-environments/docs/en.md, phases/00-setup-and-tooling/13-python-for-ai-engineering/docs/en.md

- Corre cada comando de lección desde la raíz del repositorio.
- Arregla la primera línea de la comprobación previa que falle antes de leer la siguiente.
- Instala herramientas posteriores cuando una lección las pida.
- Da `encoding="utf-8"` a cada apertura de archivo. Abre archivos CSV con `newline=""`.
- Divide los datos antes de estandarizar. Ajusta las estadísticas solo sobre la partición de entrenamiento.

## Comandos de editor y SSH
type: command-table
from: phases/00-setup-and-tooling/08-editor-setup/docs/en.md

| Comando | Qué hace |
|---|---|
| `code --install-extension <id>` | Instala una extensión por ID |
| `code --list-extensions` | Lista los IDs de extensiones instaladas |
| `ssh-keygen -t ed25519 -C "<email>"` | Hace una clave SSH |
| `ssh-copy-id user@your-gpu-box-ip` | Login sin contraseña a la GPU box |
| `Remote-SSH: Connect to Host` | Abre la carpeta remota como local |
| `watch -n 1 nvidia-smi` | Vigila la GPU en un terminal partido |
