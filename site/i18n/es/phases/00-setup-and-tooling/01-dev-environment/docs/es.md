# Entorno de desarrollo

> Tus herramientas dan forma a tu manera de pensar. Configúralas una vez, configúralas bien.

**Tipo:** Construir
**Lenguajes:** Python, Node.js, Rust
**Prerrequisitos:** Ninguno
**Tiempo:** ~45 minutos

## Objetivos de Aprendizaje

- Configurar desde cero las cadenas de herramientas de Python 3.11+, Node.js 20+ y Rust
- Configurar entornos virtuales y gestores de paquetes para compilaciones reproducibles
- Verificar el acceso a GPU con CUDA/MPS y ejecutar una operación tensorial de prueba
- Entender la pila de cuatro capas: sistema, paquetes, runtimes, bibliotecas de IA

## El Problema

Estás a punto de aprender ingeniería de IA a lo largo de más de 500 lecciones usando Python, TypeScript, Rust y Julia. Si tu entorno está roto, cada lección se convierte en una lucha contra las herramientas en lugar de en aprendizaje.

La mayoría de la gente se salta la configuración del entorno. Luego pasan horas depurando errores de importación, conflictos de versiones y controladores CUDA faltantes. Vamos a hacer esto una sola vez, y como es debido.

## El Concepto

Un entorno de ingeniería de IA tiene cuatro capas:

```mermaid
graph TD
    A["4. Bibliotecas de IA y aprendizaje automático\nPyTorch, JAX, transformers, etc."] --> B["3. Entornos de ejecución\nPython 3.11+, Node 20+, Rust, Julia"]
    B --> C["2. Gestores de paquetes\nuv, pnpm, cargo, juliaup"]
    C --> D["1. Sistema base\nSistema operativo, terminal, Git,<br/>editor y controladores de GPU"]
```

Instalamos de abajo hacia arriba. Cada capa depende de la capa inferior.

```figure
s0-env-stack
```

## Constrúyelo

### Paso 1: Base del Sistema

Comprueba tu sistema e instala lo básico.

```bash
# macOS
xcode-select --install
brew install git curl wget

# Ubuntu/Debian
sudo apt update && sudo apt install -y build-essential git curl wget unzip

# Windows (usa WSL2)
wsl --install -d Ubuntu-24.04
```

### Paso 2: Python con uv

Usamos `uv` — es entre 10 y 100 veces más rápido que pip y gestiona los entornos virtuales automáticamente.

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh

uv python install 3.12

uv venv
source .venv/bin/activate  # o .venv\Scripts\activate en Windows

uv pip install numpy matplotlib jupyter
```

Verifica:

```python
import sys
print(f"Python {sys.version}")

import numpy as np
print(f"NumPy {np.__version__}")
a = np.array([1, 2, 3])
print(f"Vector: {a}, dot product with itself: {np.dot(a, a)}")
```

### Paso 3: Node.js con pnpm

Para las lecciones de TypeScript (agentes, servidores MCP, aplicaciones web).

```bash
curl -fsSL https://fnm.vercel.app/install | bash
fnm install 22
fnm use 22

npm install -g pnpm

node -e "console.log('Node', process.version)"
```

El instalador de fnm comprueba primero `unzip` y termina con `Not installing fnm due to missing dependencies.` cuando está ausente: en Linux desempaqueta un archivo zip, en macOS lo instala a través de Homebrew. macOS incluye `unzip`; Ubuntu, Debian y WSL2 lo obtienen de la línea de apt del Paso 1 (`sudo apt install -y unzip` si te saltaste ese paso).

**macOS / Apple Silicon (M1/M2/M3/M4):** Si el instalador se detiene con `Error: Cannot install under Rosetta 2 in ARM default prefix (/opt/homebrew)`, tu terminal se está ejecutando bajo Rosetta 2 (`arch` muestra `i386`) mientras que Homebrew es una compilación arm64 nativa. Instala fnm forzando arm64, conéctalo a tu shell y luego vuelve a ejecutar los comandos anteriores desde `fnm install 22`:

```bash
arch -arm64 brew install fnm
echo 'eval "$(fnm env --use-on-cd)"' >> ~/.zshrc
source ~/.zshrc
```

### Paso 4: Rust

Para las lecciones críticas de rendimiento (inferencia, sistemas).

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

rustc --version
cargo --version
```

### Paso 5: Julia (Opcional)

Para las lecciones con mucha matemática donde Julia brilla.

```bash
curl -fsSL https://install.julialang.org | sh

julia -e 'println("Julia ", VERSION)'
```

### Paso 6: Configuración de GPU (Si Tienes Una)

**NVIDIA (Linux / Windows):**

```bash
nvidia-smi

# Instala PyTorch con CUDA
uv pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
```

**macOS / Apple Silicon (M1/M2/M3/M4):** No hay CUDA en un Mac — eso es lo esperado, no un fallo. **No** pases `--index-url .../cuXXX` (esos wheels son solo para Linux/Windows, por lo que la instalación falla). Instala la versión básica, que incluye el backend de GPU MPS (Metal) de Apple:

```bash
uv pip install torch torchvision torchaudio
```

Verifica (funciona en cualquier plataforma):

```python
import torch
print(f"CUDA available: {torch.cuda.is_available()}")           # False en macOS, como se esperaba
print(f"MPS available:  {torch.backends.mps.is_available()}")   # True en Apple Silicon
if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")
```

¿No tienes GPU? No hay problema. La mayoría de las lecciones funcionan en CPU. Para las lecciones con mucho entrenamiento, usa Google Colab o GPUs en la nube.

### Paso 7: Verifica la ruta que quieres empezar

Ejecuta todos los comandos de esta lección desde la raíz del repositorio, el directorio que contiene `README.md` y `phases/`. La comprobación previa solo verifica lo que necesitas para iniciar la ruta seleccionada. Por defecto omite las herramientas de lecciones posteriores para que un nuevo estudiante vea una sola respuesta clara en lugar de un muro de advertencias.

Inicia la secuencia completa de principiante:

```bash
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route beginner
```

O comprueba solo la ruta que quieras:

```bash
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route ml-foundations
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route llm-engineering
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route agents
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route mcp
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route agent-skills
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route certification
```

Añade `--show-later` cuando quieras que la misma comprobación previa inspeccione las herramientas opcionales y las dependencias que usan las lecciones posteriores. Una herramienta posterior faltante nunca bloquea la ruta seleccionada.

Cada comprobación obligatoria que falla incluye la ruta detectada o el error de importación, y un comando correctivo exacto. Las rutas de Agent Skills y de certificación también muestran comprobaciones manuales del host, porque un script de Python no puede demostrar que un host de IA ha descubierto una skill o que el ámbito de skills que elegiste es escribible.

Cuando la comprobación previa de principiante pasa, imprime la primera lección ejecutable exacta:

```text
Ready to start Beginner course.
Next: python3 phases/01-math-foundations/01-linear-algebra-intuition/code/vectors.py
```

## Úsalo

Tu entorno está listo para iniciar la ruta que verificaste. Instala las herramientas posteriores cuando una lección las pida, en lugar de bloquear tu primera lección con toda la pila. Esto es lo que usarás a lo largo del plan de estudios:

| Lenguaje | Se Usa En | Gestor de Paquetes |
|----------|-----------|--------------------|
| Python | Fases 1-12 (ML, DL, NLP, Visión, Audio, LLMs) | uv |
| TypeScript | Fases 13-17 (Herramientas, Agentes, Swarms, Infra) | pnpm |
| Rust | Fases 12, 15-17 (Sistemas de rendimiento crítico) | cargo |
| Julia | Fase 1 (Fundamentos de matemáticas) | Pkg |

## Publícalo

Esta lección produce un script de verificación que cualquiera puede ejecutar para comprobar su configuración.

Consulta `outputs/prompt-env-check.md` para ver un prompt que ayuda a los asistentes de IA a diagnosticar problemas del entorno.

## Ejercicios

1. Ejecuta el script de verificación y corrige cualquier fallo
2. Crea un entorno virtual de Python para este curso e instala PyTorch
3. Escribe un "hello world" en los cuatro lenguajes y ejecuta cada uno

### Pistas

**Ejercicio 1.** Ejecuta `python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route beginner` desde la raíz del repositorio y corrige la primera línea fallida antes de mirar la siguiente. La comprobación termina cuando ejecutas el script de nuevo y todas las pruebas obligatorias pasan.

**Ejercicio 2.** Crea el entorno con `uv venv` en la raíz del repositorio, actívalo y luego instala PyTorch con el comando del Paso 6 que coincida con tu hardware. Ejecuta `python -c "import torch; print(torch.__version__)"` dentro del entorno; si muestra un número de versión, la instalación funcionó.

**Ejercicio 3.** Usa los cuatro runtimes de la pila descrita en El Concepto: Python, TypeScript sobre Node.js, Rust y Julia. Escribe un archivo pequeño para cada uno y ejecútalo con `python3`, `npx tsx` (Node.js no puede ejecutar directamente un archivo `.ts`), `cargo run` o `rustc`, y `julia`. Cada ejecución debe imprimir tu mensaje y salir con código 0.