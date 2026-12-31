# Configuración del editor

> Tu editor es tu copiloto. Configúralo una sola vez para que no te estorbe y empiece a aportar.

**Tipo:** Construir
**Lenguajes:** --
**Prerrequisitos:** Fase 0, Lección 01
**Tiempo:** ~20 minutos

## Objetivos de aprendizaje

- Instalar VS Code con las extensiones esenciales para Python, Jupyter, linting y SSH remoto
- Configurar el formato al guardar, la comprobación de tipos y el desplazamiento de la salida de notebooks para flujos de trabajo de IA
- Preparar Remote SSH para editar y depurar código en máquinas remotas con GPU como si fueran locales
- Evaluar alternativas de editores (Cursor, Windsurf, Neovim) y sus ventajas e inconvenientes para el trabajo con IA

## El problema

Pasarás miles de horas dentro de tu editor escribiendo Python, ejecutando notebooks, depurando bucles de entrenamiento y conectándote por SSH a máquinas con GPU. Un editor mal configurado convierte cada sesión en fricción: sin autocompletado, sin sugerencias de tipos, sin errores en línea, formato manual y un flujo de trabajo de terminal torpe.

La configuración correcta lleva 20 minutos. Omitirla te cuesta 20 minutos cada día.

## El concepto

Una configuración de editor para ingeniería de IA necesita cinco cosas:

```mermaid
graph TD
    L5["5. Desarrollo remoto<br/>SSH a máquinas GPU, VM en la nube"] --> L4
    L4["4. Integración de terminal<br/>Ejecuta scripts, depura, monitorea la GPU"] --> L3
    L3["3. Ajustes de IA<br/>Formateo automático, verificación de tipos, reglas"] --> L2
    L2["2. Extensiones<br/>Python, Jupyter, Pylance, GitLens"] --> L1
    L1["1. Editor base<br/>VS Code — gratis, extensible, universal"]
```

```figure
s0-lsp-roundtrip
```

## Constrúyelo

### Paso 1: Instalar VS Code

VS Code es el editor recomendado. Es gratuito, funciona en todos los sistemas operativos, tiene soporte de primera clase para notebooks de Jupyter y su ecosistema de extensiones cubre todo lo que necesitas para el trabajo con IA.

Descárgalo desde [code.visualstudio.com](https://code.visualstudio.com/).

Verifica desde la terminal:

```bash
code --version
```

Si `code` no se encuentra en macOS, abre VS Code, pulsa `Cmd+Shift+P`, escribe "Shell Command" y selecciona "Install 'code' command in PATH".

### Paso 2: Instalar las extensiones esenciales

Abre la terminal integrada en VS Code (`` Ctrl+` `` en todas las plataformas) e instala las extensiones que importan para el trabajo con IA:

```bash
code --install-extension ms-python.python
code --install-extension ms-python.vscode-pylance
code --install-extension ms-toolsai.jupyter
code --install-extension eamodio.gitlens
code --install-extension ms-vscode-remote.remote-ssh
code --install-extension ms-python.debugpy
code --install-extension ms-python.black-formatter
code --install-extension charliermarsh.ruff
```

Qué hace cada una:

| Extensión | Por qué |
|-----------|-----|
| Python | Soporte del lenguaje, detección de entornos virtuales, ejecución/depuración |
| Pylance | Comprobación de tipos rápida, autocompletado, resolución de importaciones |
| Jupyter | Ejecutar notebooks dentro de VS Code, explorador de variables |
| GitLens | Ver quién cambió qué, git blame en línea |
| Remote SSH | Abrir una carpeta en una máquina remota con GPU como si fuera local |
| Debugpy | Depuración paso a paso para Python |
| Black Formatter | Formato automático al guardar, estilo consistente |
| Ruff | Linting rápido, detecta errores comunes |

El archivo `code/vscode/extensions.json` de esta lección contiene la lista completa de recomendaciones. Cópialo a `.vscode/extensions.json` en la carpeta de tu proyecto y VS Code te pedirá instalarlas cuando abras esa carpeta.

### Paso 3: Configurar los ajustes

Copia los ajustes de `code/vscode/settings.json` de esta lección, o aplícalos manualmente a través de `Settings > Open Settings (JSON)`.

Los ajustes clave para el trabajo con IA:

```jsonc
{
    "python.analysis.typeCheckingMode": "basic",
    "editor.formatOnSave": true,
    "editor.rulers": [88, 120],
    "notebook.output.scrolling": true,
    "files.autoSave": "afterDelay"
}
```

Por qué importan:

- **Comprobación de tipos en basic**: Detecta tipos de argumento incorrectos antes de ejecutar. Ahorra tiempo de depuración en discrepancias de formas de tensores y parámetros de API incorrectos.
- **Formato al guardar**: Deja de pensar en el formato para siempre. Black se encarga.
- **Reglas en 88 y 120**: Black ajusta las líneas a 88. El marcador de 120 muestra cuándo los docstrings y los comentarios se vuelven demasiado largos.
- **Desplazamiento de la salida de notebooks**: Los bucles de entrenamiento imprimen miles de líneas. Sin desplazamiento, el panel de salida se desborda.
- **Autoguardado**: Olvidarás guardar. Tu script de entrenamiento ejecutará código obsoleto. El autoguardado lo evita.

### Paso 4: Integración de la terminal

La terminal integrada de VS Code es donde ejecutas los scripts de entrenamiento, supervisas las GPU y gestionas los entornos.

Configúrala bien:

```jsonc
{
    "terminal.integrated.defaultProfile.osx": "zsh",
    "terminal.integrated.defaultProfile.linux": "bash",
    "terminal.integrated.fontSize": 13,
    "terminal.integrated.scrollback": 10000
}
```

Atajos útiles:

| Acción | macOS | Linux/Windows |
|--------|-------|---------------|
| Alternar terminal | `` Ctrl+` `` | `` Ctrl+` `` |
| Nueva terminal | `` Ctrl+Shift+` `` | `` Ctrl+Shift+` `` |
| Dividir terminal | `Cmd+\` | `Ctrl+Shift+5` |

Las terminales divididas son útiles: una para ejecutar tu script y otra para supervisar la GPU con `nvidia-smi -l 1` o `watch -n 1 nvidia-smi`.

### Paso 5: Desarrollo remoto (SSH a máquinas con GPU)

Esta es la extensión más importante para el trabajo con IA. Ejecutarás el entrenamiento en máquinas remotas (VMs en la nube, servidores de laboratorio, Lambda, Vast.ai). Remote SSH te permite abrir el sistema de archivos remoto, editar archivos, ejecutar terminales y depurar como si todo fuera local.

Configuración:

1. Instala la extensión Remote SSH (ya instalada en el Paso 2).
2. Pulsa `Ctrl+Shift+P` (o `Cmd+Shift+P`), escribe "Remote-SSH: Connect to Host".
3. Introduce `user@your-gpu-box-ip`.
4. VS Code instala automáticamente su componente de servidor en la máquina remota.

Para acceso sin contraseña, configura las claves SSH:

```bash
ssh-keygen -t ed25519 -C "your-email@example.com"
ssh-copy-id user@your-gpu-box-ip
```

Añade el host a `~/.ssh/config` por comodidad:

```
Host gpu-box
    HostName 203.0.113.50
    User ubuntu
    IdentityFile ~/.ssh/id_ed25519
    ForwardAgent yes
```

Ahora `Remote-SSH: Connect to Host > gpu-box` se conecta al instante.

## Alternativas

### Cursor

[cursor.com](https://cursor.com) es un fork de VS Code con generación de código por IA integrada. Usa el mismo ecosistema de extensiones y el mismo formato de ajustes. Si usas Cursor, todo lo de esta lección sigue aplicando. Importa los mismos `settings.json` y `extensions.json`.

### Windsurf

[windsurf.com](https://windsurf.com) es otro fork de VS Code centrado en la IA. Lo mismo: las mismas extensiones, el mismo formato de ajustes y el mismo soporte de Remote SSH.

### Vim/Neovim

Si ya usas Vim o Neovim y eres productivo con ellos, quédate ahí. La configuración mínima para el trabajo de Python con IA:

- **pyright** o **pylsp** para la comprobación de tipos (vía Mason o instalación manual)
- **nvim-lspconfig** para la integración de servidores de lenguaje
- **jupyter-vim** o **molten-nvim** para ejecución estilo notebook
- **telescope.nvim** para búsqueda de archivos/símbolos
- **none-ls.nvim** con black y ruff para formato/linting

Si todavía no usas Vim, no empieces ahora. La curva de aprendizaje competirá con el aprendizaje de la ingeniería de IA. Usa VS Code.

## Úsalo

Con esta configuración, tu flujo de trabajo diario queda así:

1. Abre la carpeta del proyecto en VS Code (o conéctate vía Remote SSH a una máquina con GPU).
2. Escribe Python en el editor con autocompletado, sugerencias de tipos y errores en línea.
3. Ejecuta notebooks de Jupyter en línea con la extensión Jupyter.
4. Usa la terminal integrada para scripts de entrenamiento, `uv pip install` y supervisión de la GPU.
5. Revisa los cambios con GitLens antes de hacer commit.

## Ejercicios

1. Instala VS Code y todas las extensiones listadas en el Paso 2
2. Copia el `settings.json` de esta lección a la configuración de VS Code
3. Abre un archivo Python y verifica que Pylance muestra las sugerencias de tipos y que Black formatea al guardar
4. Si tienes acceso a una máquina remota, configura Remote SSH y abre una carpeta en ella

### Pistas

**Ejercicio 1.** Instala las extensiones de la tabla del Paso 2, o instala cada ID de `code/vscode/extensions.json` con `code --install-extension <id>`. Ejecuta `code --list-extensions` y verifica cada ID contra el archivo.

**Ejercicio 2.** Abre Settings > Open Settings (JSON) y copia el contenido de `code/vscode/settings.json` dentro. Si el archivo ya tiene ajustes, fusiona las claves y mantén un JSON válido; VS Code marca un archivo dañado con una línea roja.

**Ejercicio 3.** Escribe una función con una anotación de tipo y luego pasa el cursor sobre una llamada a ella; Pylance muestra el tipo inferido. Añade espacios extra en una línea y guarda el archivo; Black debe reformatear la línea al guardar.

**Ejercicio 4.** Añade primero el servidor a `~/.ssh/config` y confirma que `ssh <host>` funciona en una terminal. Luego usa el comando Remote SSH para conectarte; la barra de estado muestra el nombre del host cuando VS Code se ejecuta en la máquina remota.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| LSP | "Motor de autocompletado" | Language Server Protocol: un estándar para que los editores obtengan información de tipos, autocompletado y diagnósticos de un servidor específico del lenguaje |
| Pylance | "El plugin de Python" | Servidor de lenguaje de Python de Microsoft que usa Pyright para la comprobación de tipos y IntelliSense |
| Remote SSH | "Trabajar en el servidor" | Extensión de VS Code que ejecuta un servidor ligero en una máquina remota y transmite la UI a tu editor local |
| Formato al guardar | "Auto-prettier" | El editor ejecuta un formateador (Black, Ruff) cada vez que guardas, de modo que el estilo del código siempre es consistente |