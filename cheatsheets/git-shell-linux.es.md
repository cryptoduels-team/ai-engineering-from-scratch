---
id: git-shell-linux
title: Git, Shell and Linux for AI Work
code: GS
subtitle: Crea commits y ramas, filtra registros, conserva sesiones en tmux y copia archivos a un equipo con GPU.
hue: 25
sources: phases/00-setup-and-tooling/02-git-and-collaboration, phases/00-setup-and-tooling/10-terminal-and-shell, phases/00-setup-and-tooling/11-linux-for-ai
source_hash: 33bae92371a3e28d
---

## Dónde git mueve tu trabajo
type: architecture
from: phases/00-setup-and-tooling/02-git-and-collaboration/docs/en.md

```arch
node | wd | 1,1 | Directorio de trabajo | tus archivos | client
node | sa | 2,1 | Área de preparación | próximo commit | queue
node | lr | 3,1 | Repositorio local | commits | store
node | r | 4,1 | Remoto (GitHub) | tu fork | store
edge | wd | sa | git add
edge | sa | lr | git commit
edge | lr | r | git push
edge | r | lr | git fetch
edge | lr | wd | git pull
```

## Tareas de git
type: task-table
from: phases/00-setup-and-tooling/02-git-and-collaboration/docs/en.md
span: 2

| Tarea | Código |
|---|---|
| Define tu identidad | `git config --global user.name "Your Name"` |
| Guarda trabajo | `git add file.py` y luego `git commit -m "<message>"` |
| Respalda | `git push origin main` |
| Rama para un experimento | `git checkout -b experiment/new-optimizer` |
| Mézcla de vuelta | `git checkout main` y luego `git merge experiment/new-optimizer` |
| Trabaja en tu fork | `git checkout -b my-progress` y luego `git push -u origin my-progress` |
| Historial de una fase | `git log --oneline -- phases/00-setup-and-tooling` |
| Archivos de un commit | `git show --stat <hash>` |

## Canalizaciones y redirecciones
type: command-table
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md

| Comando | Qué hace |
|---|---|
| `>` | Escribe stdout a un archivo (sobrescribe) |
| `>>` | Añade stdout a un archivo |
| `2>` | Escribe stderr a un archivo |
| `2>&1` | Manda stderr al mismo lugar que stdout |
| `\|` | Manda stdout como stdin al siguiente comando |
| `python train.py > train_full.log 2>&1` | Ambos flujos a un archivo |
| `python train.py 2>&1 \| tee train.log` | Registra y muestra la salida |

## Filtra los registros de entrenamiento
type: annotated-code
lang: bash
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md

```bash
cat train.log | grep "loss" | wc -l                   # cuenta líneas de pérdida
grep "loss:" train.log | awk '{print $NF}' > losses.txt  # solo el último campo
tail -f train.log | grep --line-buffered "ERROR"      # errores en tiempo real
grep "final_accuracy" results/*.log | sort -t= -k2 -n -r  # mejor ejecución primero
diff <(grep "accuracy" exp1.log) <(grep "accuracy" exp2.log)
find . -name "*.py" | xargs wc -l | tail -1           # tamaño del proyecto
env | grep -i cuda                                    # comprueba antes de ejecutar
```

## Sesiones tmux
type: task-table
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md

| Tarea | Código |
|---|---|
| Inicia una sesión con nombre | `tmux new -s training` |
| Divide horizontalmente | `Ctrl+B` y luego `"` |
| Divide verticalmente | `Ctrl+B` y luego `%` |
| Muévete entre paneles | `Ctrl+B` y luego las teclas de flecha |
| Desconéctate sin interrumpir la ejecución | `Ctrl+B` y luego `d` |
| Reconéctate | `tmux attach -t training` |
| Lista sesiones | `tmux ls` |
| Mata una sesión | `tmux kill-session -t training` |

## Archivos Linux, permisos, paquetes
type: command-table
from: phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md
span: 2

| Comando | Qué hace |
|---|---|
| `mkdir -p a/b/c` | Crea directorios anidados |
| `rm -rf my-dir/` | Borra un directorio. No hay deshacer |
| `find . -name "*.ckpt" -size +1G` | Puntos de control de más de 1 GB |
| `grep -r "learning_rate" .` | Busca en todos los archivos de aquí |
| `chmod +x train.sh` | Hace ejecutable un script |
| `chmod 755 deploy.sh` | Propietario completo, otros lectura y ejecución |
| `sudo apt update && sudo apt install -y build-essential git curl wget tmux htop unzip python3-venv` | Paquetes para una GPU box nueva |
| `sudo systemctl status nginx` | Revisa un servicio. También `start`, `stop`, `restart`, `enable` |

## Trabaja en una GPU box remota
type: annotated-code
lang: bash
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md

```bash
ssh -i ~/.ssh/my_gpu_key user@gpu-box-ip       # conexión con clave
scp model.pt user@gpu-box-ip:~/models/          # copia al equipo remoto
scp user@gpu-box-ip:~/results/metrics.json ./   # copia desde el equipo remoto
rsync -avz --progress ./data/ user@remote:/data/  # solo bytes modificados
ssh -L 8888:localhost:8888 user@gpu-box-ip      # Jupyter remoto en localhost:8888
# ~/.ssh/config: Host gpu, HostName, User, IdentityFile
ssh -G gpu                                      # muestra la configuración de SSH
ssh gpu                                         # conecta con el nombre corto
```

## Solución de problemas
type: troubleshooting
from: phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md, phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Permission denied" | Bits de permiso | `chmod +x` o `sudo` |
| El proceso termina al cerrar el portátil | Se cierra la sesión SSH | Ejecútalo dentro de tmux |
| `sed -i 's/a/b/' file` falla en macOS | El sed de macOS necesita `''` tras `-i` | `sed -i '' 's/a/b/' file` |
| Un script de bash se rompe | Finales de línea `\r\n` de Windows | Corre `dos2unix` |
| File not found solo en Linux | Sistema de archivos sensible a mayúsculas | `Model.py` y `model.py` son distintos |
| `pbcopy` not found | No está disponible sobre SSH | Usa `cat` o `less` |
| Sin CUDA en WSL2 | Driver de Linux en WSL | Instala el driver NVIDIA de Windows |
| Disco lleno | Modelos y datasets | `du -sh *`, luego limpia cachés |

## Alias del curso
type: concepts
from: phases/00-setup-and-tooling/10-terminal-and-shell/code/shell_aliases.sh, phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md

- **Cárgalos**: `source phases/00-setup-and-tooling/10-terminal-and-shell/code/shell_aliases.sh`
- **`gpu`, `gpumem`, `gpuprocs`**: estado de GPU, memoria y procesos como CSV.
- **`ae`, `uvvenv`**: activa `.venv`, o crea uno con uv y actívalo.
- **`watchloss`, `taillog <pattern>`**: sigue `logs/*.log` para un patrón.
- **`trainenv <name>`**: sesión tmux con paneles de `nvidia-smi` y `htop`.
- **`syncto <host> <remote_path>`**: rsync hacia arriba. `syncfrom` trae de vuelta.
- **`bigmodels`, `memhogs`**: archivos de modelo más grandes, procesos que más memoria usan.

## Preguntas
type: qa
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md, phases/00-setup-and-tooling/02-git-and-collaboration/docs/en.md

- **¿`&`, `nohup` o tmux?** `nohup` y tmux sobreviven a un terminal cerrado. Solo tmux permite reconectar.
- **¿`rsync` o `scp`?** `rsync` para cualquier cosa grande. Retoma y envía solo bytes cambiados.
- **¿Por qué bifurcar el repo del curso?** Solo los mantenedores pueden hacer push. Tu fork es `origin`.
- **¿Rebase o submodules?** El curso no los necesita.
- **¿Ejecutar como root?** No. Usa `sudo` solo si es necesario.

## Consejos
type: tips
from: phases/00-setup-and-tooling/02-git-and-collaboration/docs/en.md, phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md

- Agrega `*.pt`, `*.pth` y `*.safetensors` a `.gitignore`.
- Corre `sudo apt update` antes de cada instalación.
- Usa tmux para cualquier cosa más larga que unos minutos.
- Verifica dos veces la ruta antes de `rm -rf`.
- macOS usa por defecto `~/.zshrc`. La mayoría de servidores Linux usan `~/.bashrc`.

## Ejecuta, supervisa y libera espacio
type: command-table
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md
span: 2

| Comando | Qué hace |
|---|---|
| `watch -n1 nvidia-smi` | Uso de GPU cada segundo |
| `nvidia-smi --query-compute-apps=pid,name,used_memory --format=csv` | Procesos en la GPU |
| `htop` | `F6` ordena, `F5` árbol, `F9` mata, `/` busca |
| `nohup python train.py > train.log 2>&1 &` | Ejecución en segundo plano que sobrevive al cierre del terminal |
| `df -h` | Uso de disco de todas las unidades |
| `du -sh ~/.cache` | Aquí aterrizan los modelos de pip y huggingface |
| `du -h --max-depth=1 / 2>/dev/null \| sort -hr \| head -20` | Los que más espacio ocupan |
| `pip cache purge` y `sudo apt clean` | Limpia las cachés |