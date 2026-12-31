# Terminal y Shell

> La terminal es donde viven los ingenieros de IA. Ponte cómodo aquí.

**Tipo:** Aprender
**Lenguajes:** --
**Prerrequisitos:** Fase 0, Lección 01
**Tiempo:** ~35 minutos

## Objetivos de aprendizaje

- Usar tuberías, redirecciones y `grep` para filtrar y procesar logs de entrenamiento desde la línea de comandos
- Crear sesiones de tmux persistentes con múltiples paneles para entrenamiento concurrente y monitoreo de la GPU
- Monitorear los recursos del sistema y de la GPU con `htop`, `nvtop` y `nvidia-smi`
- Transferir archivos entre máquinas locales y remotas usando SSH, `scp` y `rsync`

## El problema

Pasarás más tiempo en la terminal que en cualquier editor. Ejecuciones de entrenamiento, monitoreo de GPU, seguimiento de logs, sesiones SSH remotas, gestión de entornos. Todo flujo de trabajo de IA pasa por el shell. Si eres lento aquí, lo serás en todas partes.

Esta lección cubre las habilidades de terminal que importan para el trabajo de IA. Sin la historia de Unix. Sin entrar a fondo en scripting de Bash. Solo lo que necesitas.

## El concepto

```mermaid
graph TD
    subgraph tmux["Sesión de tmux: training"]
        subgraph top["Fila superior"]
            P1["Panel 1: entrenamiento<br/>python train.py<br/>Epoch 12/100 ..."]
            P2["Panel 2: supervisión de la GPU<br/>watch -n1 nvidia-smi<br/>GPU: 78% | Mem: 14/24G"]
        end
        P3["Panel 3: registros y experimentos<br/>tail -f logs/train.log | grep loss"]
    end
```

Tres cosas en ejecución a la vez. Una sola terminal. Puedes desasociarte, irte a casa, volver a entrar por SSH y reasociarte. El entrenamiento sigue corriendo.

```figure
s0-shell-pipeline
```

## Constrúyelo

### Paso 1: Conoce tu shell

Comprueba qué shell estás usando:

```bash
echo $SHELL
```

La mayoría de los sistemas usan `bash` o `zsh`. Ambos funcionan bien. Los comandos de este curso funcionan en cualquiera de los dos.

Puntos clave que debes conocer:

```bash
# Move around
cd ~/projects/ai-engineering-from-scratch
pwd
ls -la

# History search (most useful shortcut you'll learn)
# Ctrl+R then type part of a previous command
# Pulsa Ctrl+R de nuevo para recorrer las coincidencias

# Clear terminal
clear   # o Ctrl+L

# Cancel a running command
# Ctrl+C

# Suspende un comando en ejecución (reanúdalo con fg)
# Ctrl+Z
```

### Paso 2: Tuberías y redirecciones

Las tuberías conectan comandos entre sí. Así es como procesas logs, filtras la salida y encadenas herramientas. Lo usarás constantemente.

```bash
# Cuenta cuántas veces aparece "loss" en un registro
cat train.log | grep "loss" | wc -l

# Extrae solo los valores de pérdida de la salida del entrenamiento
grep "loss:" train.log | awk '{print $NF}' > losses.txt

# Sigue el registro en tiempo real y muestra solo los errores
tail -f train.log | grep --line-buffered "ERROR"

# Ordena los experimentos por su exactitud final
grep "final_accuracy" results/*.log | sort -t= -k2 -n -r

# Redirige stdout y stderr a archivos distintos
python train.py > output.log 2> errors.log

# Redirige ambos al mismo archivo
python train.py > train_full.log 2>&1
```

Las cuatro redirecciones y la tubería que necesitas:

| Símbolo | Qué hace |
|--------|-------------|
| `>` | Escribe stdout en un archivo (sobrescribe) |
| `>>` | Añade stdout al archivo |
| `2>` | Escribe stderr en un archivo |
| `2>&1` | Envía stderr al mismo lugar que stdout |
| `\|` | Envía el stdout de un comando como stdin al siguiente |

### Paso 3: Procesos en segundo plano

Las ejecuciones de entrenamiento tardan horas. No querrás mantener tu terminal abierta todo ese tiempo.

```bash
# Ejecuta en segundo plano (la salida sigue en la terminal)
python train.py &

# Ejecuta en segundo plano sin que el proceso termine al cerrar la terminal
nohup python train.py > train.log 2>&1 &

# Comprueba qué se ejecuta en segundo plano
jobs
ps aux | grep train.py

# Pasa una tarea de segundo plano a primer plano
fg %1

# Kill a background process
kill %1
# o busca su PID y termina ese proceso
kill $(pgrep -f "train.py")
```

La diferencia entre `&`, `nohup` y `screen`/`tmux`:

| Método | ¿Sobrevive al cierre de la terminal? | ¿Permite reasociarse? |
|--------|-------------------------|---------------|
| `command &` | No | No |
| `nohup command &` | Sí | No (consulta el archivo de log) |
| `screen` / `tmux` | Sí | Sí |

Para cualquier cosa que dure más de unos minutos, usa tmux.

### Paso 4: tmux

tmux te permite crear sesiones de terminal persistentes con múltiples paneles. Es, con diferencia, la herramienta más útil para gestionar ejecuciones de entrenamiento.

```bash
# Instala
# macOS
brew install tmux
# Ubuntu
sudo apt install tmux

# Start a named session
tmux new -s training

# Split horizontally
# Ctrl+B then "

# Split vertically
# Ctrl+B then %

# Navigate between panes
# Ctrl+B then arrow keys

# Detach (session keeps running)
# Ctrl+B then d

# Reattach
tmux attach -t training

# List sessions
tmux ls

# Kill a session
tmux kill-session -t training
```

Una sesión típica del flujo de trabajo de IA:

```bash
tmux new -s train

# Pane 1: start training
python train.py --epochs 100 --lr 1e-4

# Ctrl+B, " para dividir el panel; después inicia el monitor de la GPU
watch -n1 nvidia-smi

# Ctrl+B, % para dividir el panel en vertical y seguir los registros
tail -f logs/experiment.log

# Ahora desconéctate de la sesión con Ctrl+B, d
# SSH out, go get coffee, come back
# tmux attach -t train
```

### Paso 5: Monitoreo con htop y nvtop

```bash
# System processes (better than top)
htop

# Procesos de la GPU (si tienes una GPU NVIDIA)
# Instalación: sudo apt install nvtop (Ubuntu) o brew install nvtop (macOS)
nvtop

# Comprobación rápida de la GPU sin nvtop
nvidia-smi

# Actualiza el uso de la GPU cada segundo
watch -n1 nvidia-smi

# Identifica qué procesos usan la GPU
nvidia-smi --query-compute-apps=pid,name,used_memory --format=csv
```

Atajos de teclado de `htop` que usarás:
- `F6` o `>` para ordenar por columna (ordena por memoria para encontrar fugas de memoria)
- `F5` para alternar la vista de árbol (ver procesos hijos)
- `F9` para matar un proceso
- `/` para buscar un proceso por nombre

### Paso 6: SSH para máquinas GPU remotas

Cuando alquilas una GPU en la nube (Lambda, RunPod, Vast.ai), te conectas vía SSH.

```bash
# Basic connection
ssh user@gpu-box-ip

# Con una clave específica
ssh -i ~/.ssh/my_gpu_key user@gpu-box-ip

# Copia archivos al equipo remoto
scp model.pt user@gpu-box-ip:~/models/

# Copia archivos desde el equipo remoto
scp user@gpu-box-ip:~/results/metrics.json ./

# Sincroniza un directorio completo (más rápido si hay muchos archivos)
rsync -avz ./data/ user@gpu-box-ip:~/data/

# Port forward (access remote Jupyter/TensorBoard locally)
ssh -L 8888:localhost:8888 user@gpu-box-ip
# Abre localhost:8888 en el navegador

# Configuración para simplificar el uso de SSH
# Add to ~/.ssh/config:
# Host gpu
#     HostName 192.168.1.100
#     User ubuntu
#     IdentityFile ~/.ssh/gpu_key
#
# Then just:
# ssh gpu
```

### Paso 7: Alias útiles para el trabajo de IA

Añade estos a tu `~/.bashrc` o `~/.zshrc`:

```bash
source phases/00-setup-and-tooling/10-terminal-and-shell/code/shell_aliases.sh
```

O copia los que quieras. Los alias clave:

```bash
# GPU status at a glance
alias gpu='nvidia-smi --query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu --format=csv,noheader'

# Termina todos los procesos de entrenamiento de Python
alias killtraining='pkill -f "python.*train"'

# Quick virtual environment activate
alias ae='source .venv/bin/activate'

# Watch training loss
alias watchloss='tail -f logs/*.log | grep --line-buffered "loss"'
```

Consulta `code/shell_aliases.sh` para el conjunto completo.

### Paso 8: Patrones de terminal comunes en IA

Estos aparecen una y otra vez en la práctica:

```bash
# Ejecuta el entrenamiento, guarda el registro completo y avisa al terminar
python train.py 2>&1 | tee train.log; echo "DONE" | mail -s "Training complete" you@email.com

# Compara en paralelo los registros de dos experimentos
diff <(grep "accuracy" exp1.log) <(grep "accuracy" exp2.log)

# Busca los archivos de modelos más grandes para liberar espacio en disco
find . -name "*.pt" -o -name "*.safetensors" | xargs du -h | sort -rh | head -20

# Descarga un modelo de Hugging Face
wget https://huggingface.co/model/resolve/main/model.safetensors

# Untar a dataset
tar xzf dataset.tar.gz -C ./data/

# Cuenta las líneas de todos los archivos de Python para medir el tamaño del proyecto
find . -name "*.py" | xargs wc -l | tail -1

# Comprueba el espacio en disco (los datos de entrenamiento pueden agotarlo pronto)
df -h
du -sh ./data/*

# Comprueba las variables de entorno antes de entrenar
env | grep -i cuda
env | grep -i torch
```

## Úsalo

Esto es cuándo entra en juego cada herramienta durante este curso:

| Herramienta | Cuándo la usas |
|------|----------------|
| tmux | Cada ejecución de entrenamiento (Fases 3+) |
| `tail -f` + `grep` | Monitorear los logs de entrenamiento |
| `nohup` / `&` | Tareas rápidas en segundo plano |
| `htop` / `nvtop` | Depurar entrenamientos lentos, errores OOM |
| SSH + `rsync` | Trabajar en GPUs en la nube |
| Tuberías + redirecciones | Procesar resultados de experimentos |
| Alias | Ahorrar tiempo en comandos repetitivos |

## Ejercicios

1. Instala tmux, crea una sesión con tres paneles y ejecuta `htop` en uno, `watch -n1 date` en otro y un script de Python en el tercero. Desasóciate y reasóciate.
2. Añade los alias de `code/shell_aliases.sh` a la configuración de tu shell y recarga con `source ~/.zshrc` (o `~/.bashrc`).
3. Crea un log de entrenamiento falso con `for i in $(seq 1 100); do echo "epoch $i loss: $(echo "scale=4; 1/$i" | bc)"; sleep 0.1; done > fake_train.log` y luego usa `grep`, `tail` y `awk` para extraer solo los valores de loss.
4. Configura una entrada de configuración SSH para un servidor al que tengas acceso (o usa `localhost` para practicar la sintaxis).

### Pistas

**Ejercicio 1.** Empieza con `tmux new -s practice`, luego divide con el prefijo `Ctrl+B` seguido de `"` y `%`, y muévete entre paneles con `Ctrl+B` y una tecla de flecha. Desasóciate con `Ctrl+B` y luego `d`, ejecuta `tmux ls` y reasóciate con `tmux attach -t practice`; los tres programas deben seguir en ejecución.

**Ejercicio 2.** Copia las líneas de `code/shell_aliases.sh` al final de `~/.zshrc` o `~/.bashrc`, y luego ejecuta `source` sobre ese archivo. Ejecuta `alias` o `type <name>` con uno de los alias nuevos para confirmar que el shell lo reconoce.

**Ejercicio 3.** Primero ejecuta `tail -5 fake_train.log` para ver el formato de las líneas. Luego filtra con `grep loss` e imprime solo el último campo con `awk '{print $NF}'`; la salida deben ser 100 números que se hacen cada vez más pequeños.

**Ejercicio 4.** Copia el bloque `Host gpu` de la lección en `~/.ssh/config` y cambia `HostName` y `User` por tu servidor, o por `localhost` y tu nombre de usuario. Ejecuta `ssh -G gpu` para imprimir la configuración que SSH usará. Si tienes un servidor SSH accesible que acepte tu clave, ejecuta `ssh gpu` para conectarte.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| Shell | "La terminal" | El programa que interpreta tus comandos (bash, zsh, fish) |
| tmux | "Multiplexor de terminal" | Un programa que te permite ejecutar varias sesiones de terminal dentro de una misma ventana, y desasociarte/reasociarte |
| Pipe | "La cosa de la barra" | El operador `\|` que envía la salida de un comando como entrada a otro |
| PID | "ID de proceso" | Un número único asignado a cada proceso en ejecución, que se usa para monitorearlo o matarlo |
| nohup | "No hangup" | Ejecuta un comando inmune a la señal de hangup, de modo que cerrar la terminal no lo mata |
| SSH | "Conectarse al servidor" | Secure Shell, un protocolo cifrado para ejecutar comandos en una máquina remota |