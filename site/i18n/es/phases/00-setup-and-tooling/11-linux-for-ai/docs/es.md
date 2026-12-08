# Linux para IA

> La mayoría de la IA se ejecuta en Linux. Necesitas saber lo suficiente para no quedarte atascado.

**Type:** Aprender
**Languages:** --
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~30 minutos

## Objetivos de aprendizaje

- Navegar por el sistema de archivos de Linux y realizar operaciones esenciales con archivos desde la línea de comandos
- Gestionar permisos de archivos con `chmod` y `chown` para resolver los errores «Permission denied»
- Instalar paquetes del sistema con `apt` y preparar una máquina GPU nueva para trabajo de IA
- Identificar las diferencias entre macOS y Linux que suelen confundir a los desarrolladores que trabajan en máquinas remotas

## El problema

Desarrollas en macOS o Windows. Pero en cuanto te conectas por SSH a una máquina GPU en la nube, alquilas una instancia Lambda o creas una máquina EC2, aterrizas en Ubuntu. La terminal es tu única interfaz. No hay Finder, no hay Explorer, no hay GUI. Si no puedes navegar por el sistema de archivos, instalar paquetes y gestionar procesos desde la línea de comandos, acabarás pagando horas de GPU inactivas mientras buscas en Google «cómo descomprimir un archivo en Linux».

Esto es una guía de supervivencia. Cubre exactamente lo que necesitas para operar en una máquina Linux remota para trabajo de IA. Nada más.

## Estructura del sistema de archivos

Linux organiza todo bajo una única raíz `/`. No hay `C:\` ni `/Volumes`. Los directorios que realmente vas a tocar:

```mermaid
graph TD
    root["/"] --> home["home/your-username/<br/>Your files — clone repos, run training"]
    root --> tmp["tmp/<br/>Temporary files, cleared on reboot"]
    root --> usr["usr/<br/>System programs and libraries"]
    root --> etc["etc/<br/>Config files"]
    root --> varlog["var/log/<br/>Logs — check when something breaks"]
    root --> mnt["mnt/ or /media/<br/>External drives and volumes"]
    root --> proc["proc/ and /sys/<br/>Virtual files — kernel and hardware info"]
```

Tu directorio home es `~` o `/home/your-username`. Casi todo lo que hagas ocurre aquí.

## Comandos esenciales

Estos son los 13 comandos que cubren la mayor parte de lo que harás en una máquina GPU remota.

### Moverse

```bash
pwd                         # Where am I?
ls                          # What's here?
ls -la                      # What's here, including hidden files with details?
cd /path/to/dir             # Go there
cd ~                        # Go home
cd ..                       # Go up one level
```

### Archivos y directorios

```bash
mkdir my-project            # Create a directory
mkdir -p a/b/c              # Create nested directories in one shot

cp file.txt backup.txt      # Copy a file
cp -r src/ src-backup/      # Copy a directory (recursive)

mv old.txt new.txt          # Rename a file
mv file.txt /tmp/           # Move a file

rm file.txt                 # Delete a file (no trash, it's gone)
rm -rf my-dir/              # Delete a directory and everything inside
```

`rm -rf` es permanente. No hay forma de deshacer. Verifica la ruta dos veces antes de pulsar Intro.

### Leer archivos

```bash
cat file.txt                # Print entire file
head -20 file.txt           # First 20 lines
tail -20 file.txt           # Last 20 lines
tail -f log.txt             # Follow a log file in real time (Ctrl+C to stop)
less file.txt               # Scroll through a file (q to quit)
```

### Buscar

```bash
grep "error" training.log           # Find lines containing "error"
grep -r "learning_rate" .           # Search all files in current directory
grep -i "cuda" config.yaml          # Case-insensitive search

find . -name "*.py"                 # Find all Python files under current dir
find . -name "*.ckpt" -size +1G     # Find checkpoint files larger than 1GB
```

## Permisos

Cada archivo en Linux tiene un propietario y bits de permisos. Te toparás con esto cuando un script no se ejecute o no puedas escribir en un directorio.

```bash
ls -l train.py
# -rwxr-xr-- 1 user group 2048 Mar 19 10:00 train.py
#  ^^^             owner permissions: read, write, execute
#     ^^^          group permissions: read, execute
#        ^^        everyone else: read only
```

Soluciones habituales:

```bash
chmod +x train.sh           # Make a script executable
chmod 755 deploy.sh         # Owner: full, others: read+execute
chmod 644 config.yaml       # Owner: read+write, others: read only

chown user:group file.txt   # Change who owns a file (needs sudo)
```

Cuando algo dice «Permission denied», casi siempre es un problema de permisos. `chmod +x` o `sudo` resuelven la mayoría de los casos.

## Gestión de paquetes (apt)

Ubuntu usa `apt`. Así se instala software a nivel de sistema.

```bash
sudo apt update             # Refresh the package list (always do this first)
sudo apt install -y htop    # Install a package (-y skips confirmation)
sudo apt install -y build-essential  # C compiler, make, etc. Needed by many Python packages
sudo apt install -y tmux    # Terminal multiplexer (keep sessions alive after disconnect)

apt list --installed        # What's installed?
sudo apt remove htop        # Uninstall
```

Paquetes habituales que instalarás en una máquina GPU recién creada:

```bash
sudo apt update && sudo apt install -y \
    build-essential \
    git \
    curl \
    wget \
    tmux \
    htop \
    unzip \
    python3-venv
```

## Usuarios y sudo

Normalmente estás conectado como usuario regular. Algunas operaciones requieren acceso root (administrador).

```bash
whoami                      # What user am I?
sudo command                # Run a single command as root
sudo su                     # Become root (exit to go back, use sparingly)
```

En las instancias GPU en la nube, normalmente eres el único usuario y ya tienes acceso sudo. No ejecutes todo como root. Usa sudo solo cuando sea necesario.

## Procesos y systemd

Cuando tu entrenamiento se cuelga o necesitas comprobar qué se está ejecutando:

```bash
htop                        # Interactive process viewer (q to quit)
ps aux | grep python        # Find running Python processes
kill 12345                  # Gracefully stop process with PID 12345
kill -9 12345               # Force kill (use when graceful doesn't work)
nvidia-smi                  # GPU processes and memory usage
```

systemd gestiona servicios (demonios en segundo plano). Lo usarás si ejecutas servidores de inferencia:

```bash
sudo systemctl start nginx          # Start a service
sudo systemctl stop nginx           # Stop it
sudo systemctl restart nginx        # Restart it
sudo systemctl status nginx         # Check if it's running
sudo systemctl enable nginx         # Start automatically on boot
```

## Espacio en disco

Las máquinas GPU suelen tener espacio en disco limitado. Los modelos y los datasets lo llenan rápido.

```bash
df -h                       # Disk usage for all mounted drives
df -h /home                 # Disk usage for /home specifically

du -sh *                    # Size of each item in current directory
du -sh ~/.cache             # Size of your cache (pip, huggingface models land here)
du -sh /data/checkpoints/   # Check how big your checkpoints are

# Find the biggest space hogs
du -h --max-depth=1 / 2>/dev/null | sort -hr | head -20
```

Formas habituales de ahorrar espacio:

```bash
# Clear pip cache
pip cache purge

# Clear apt cache
sudo apt clean

# Remove old checkpoints you don't need
rm -rf checkpoints/epoch_01/ checkpoints/epoch_02/
```

## Redes

Descargarás modelos, transferirás archivos y harás peticiones a APIs desde la línea de comandos.

```bash
# Download files
wget https://example.com/model.bin                   # Download a file
curl -O https://example.com/data.tar.gz              # Same thing with curl
curl -s https://api.example.com/health | python3 -m json.tool  # Hit an API, pretty-print JSON

# Transfer files between machines
scp model.bin user@remote:/data/                     # Copy file to remote machine
scp user@remote:/data/results.csv .                  # Copy file from remote to local
scp -r user@remote:/data/checkpoints/ ./local-dir/   # Copy directory

# Sync directories (faster than scp for large transfers, resumes on failure)
rsync -avz --progress ./data/ user@remote:/data/
rsync -avz --progress user@remote:/results/ ./results/
```

Para cualquier transferencia grande, usa `rsync` en lugar de `scp`. Solo transfiere los bytes que han cambiado y gestiona bien las conexiones interrumpidas.

## tmux: mantener sesiones activas

Cuando te conectas por SSH a una máquina remota, cerrar el portátil mata tu entrenamiento. tmux evita esto.

```bash
tmux new -s train           # Start a new session named "train"
# ... start your training, then:
# Ctrl+B, then D            # Detach (training keeps running)

tmux ls                     # List sessions
tmux attach -t train        # Reattach to session

# Inside tmux:
# Ctrl+B, then %            # Split pane vertically
# Ctrl+B, then "            # Split pane horizontally
# Ctrl+B, then arrow keys   # Switch between panes
```

Ejecuta siempre los entrenamientos largos dentro de tmux. Siempre.

## WSL2 para usuarios de Windows

Si estás en Windows, WSL2 te da un entorno Linux real sin necesidad de hacer dual-boot.

```bash
# In PowerShell (admin)
wsl --install -d Ubuntu-24.04

# After restart, open Ubuntu from Start menu
sudo apt update && sudo apt upgrade -y
```

WSL2 ejecuta un kernel de Linux real. Todo lo de esta lección funciona dentro de él. Tus archivos de Windows están en `/mnt/c/Users/YourName/` desde dentro de WSL.

El GPU passthrough funciona con los drivers de NVIDIA instalados en el lado de Windows. Instala el driver de NVIDIA de Windows (no el de Linux) y CUDA estará disponible dentro de WSL2.

## Errores comunes: de macOS a Linux

Cosas que te harán tropezar si vienes de macOS:

| macOS | Linux | Notas |
|-------|-------|-------|
| `brew install` | `sudo apt install` | A veces los nombres de los paquetes son distintos. `brew install htop` vs `sudo apt install htop` funciona igual, pero `brew install readline` vs `sudo apt install libreadline-dev` no. |
| `open file.txt` | `xdg-open file.txt` | Pero en una máquina remota no tendrás GUI. Usa `cat` o `less`. |
| `pbcopy` / `pbpaste` | No disponible | Hacer pipe hacia/desde el portapapeles no existe por SSH. |
| `~/.zshrc` | `~/.bashrc` | macOS usa zsh por defecto. La mayoría de los servidores Linux usan bash. |
| `/opt/homebrew/` | `/usr/bin/`, `/usr/local/bin/` | Los binarios están en ubicaciones distintas. |
| `sed -i '' 's/a/b/' file` | `sed -i 's/a/b/' file` | El sed de macOS necesita una cadena vacía después de `-i`. El de Linux no. |
| Sistema de archivos insensible a mayúsculas | Sistema de archivos sensible a mayúsculas | `Model.py` y `model.py` son dos archivos distintos en Linux. |
| Finales de línea `\n` | Finales de línea `\n` | Igual. Pero Windows usa `\r\n`, que rompe los scripts de bash. Ejecuta `dos2unix` para arreglarlo. |

## Tarjeta de referencia rápida

```
Navigation:     pwd, ls, cd, find
Files:          cp, mv, rm, mkdir, cat, head, tail, less
Search:         grep, find
Permissions:    chmod, chown, sudo
Packages:       apt update, apt install
Processes:      htop, ps, kill, nvidia-smi
Services:       systemctl start/stop/restart/status
Disk:           df -h, du -sh
Network:        curl, wget, scp, rsync
Sessions:       tmux new/attach/detach
```

```figure
s0-process-fork
```

## Ejercicios

1. Conéctate por SSH a cualquier máquina Linux (o abre WSL2) y navega hasta tu directorio home. Crea una carpeta de proyecto, crea tres archivos vacíos dentro de ella con `touch` y luego lista los archivos con `ls -la`.
2. Instala `htop` con apt, ejecútalo e identifica qué proceso está usando más memoria.
3. Inicia una sesión de tmux, ejecuta `sleep 300` dentro de ella, haz detach, lista las sesiones y vuelve a hacer attach.
4. Usa `df -h` para comprobar el espacio en disco disponible y luego usa `du -sh ~/.cache/*` para averiguar qué ocupa espacio en tu caché.
5. Transfiere un archivo desde tu máquina local a una remota usando `scp` y luego haz la misma transferencia con `rsync` y compara la experiencia.

### Pistas

**Ejercicio 1.** Usa `cd ~`, `mkdir` y `cd` para entrar en la nueva carpeta, y luego ejecuta `touch` con tres nombres de archivo. En la salida de `ls -la`, comprueba que los tres archivos muestran un tamaño de 0 y tu nombre de usuario como propietario.

**Ejercicio 2.** Instala con `sudo apt install -y htop`, arráncalo y pulsa `F6` (o haz clic en el nombre de la columna) para ordenar por `MEM%`. El proceso que está al principio de la lista es el que más memoria usa.

**Ejercicio 3.** Usa `tmux new -s train` de la lección, ejecuta `sleep 300` y haz detach con `Ctrl+B` y luego `d`. Ejecuta `tmux ls` para ver la sesión y después `tmux attach -t train`; `sleep` debe seguir en ejecución.

**Ejercicio 4.** Ejecuta `df -h` y lee la columna `Avail` del sistema de archivos que contiene tu carpeta home. Luego ejecuta `du -sh ~/.cache/* | sort -h` de forma que la carpeta más grande quede en la última línea.

**Ejercicio 5.** Copia un archivo con `scp file.txt user@host:~/` y luego ejecuta `rsync -avP file.txt user@host:~/` para el mismo archivo. Ejecuta el comando `rsync` una segunda vez: apenas envía nada, porque el archivo en el lado remoto no cambió.