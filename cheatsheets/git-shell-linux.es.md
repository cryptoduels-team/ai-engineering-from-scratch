---
id: git-shell-linux
title: Git, Shell and Linux for AI Work
code: GS
subtitle: Commit and branch, pipe and filter logs, keep runs alive in tmux, move files to a GPU box and fix Linux errors.
hue: 25
sources: phases/00-setup-and-tooling/02-git-and-collaboration, phases/00-setup-and-tooling/10-terminal-and-shell, phases/00-setup-and-tooling/11-linux-for-ai
source_hash: 33bae92371a3e28d
---

## Dónde git mueve tu trabajo
type: architecture
from: phases/00-setup-and-tooling/02-git-and-collaboration/docs/en.md

```arch
node | wd | 1,1 | Working Directory | your files | client
node | sa | 2,1 | Staging Area | next commit | queue
node | lr | 3,1 | Local Repo | commits | store
node | r | 4,1 | Remote (GitHub) | your fork | store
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

## Pipes y redirecciones
type: command-table
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md

| Comando | Qué hace |
|---|---|
| `>` | Escribe stdout a un archivo (sobrescribe) |
| `>>` | Añade stdout a un archivo |
| `2>` | Escribe stderr a un archivo |
| `2>&1` | Manda stderr al mismo lugar que stdout |
| `\|` | Manda stdout como stdin al siguiente comando |
| `python train.py > train_full.log 2>&1` | Ambos streams a un archivo |
| `python train.py 2>&1 \| tee train.log` | Loggea y muestra el output |

## Filtra logs de entrenamiento
type: annotated-code
lang: bash
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md

```bash
cat train.log | grep "loss" | wc -l                   # count loss lines
grep "loss:" train.log | awk '{print $NF}' > losses.txt  # last field only
tail -f train.log | grep --line-buffered "ERROR"      # live errors
grep "final_accuracy" results/*.log | sort -t= -k2 -n -r  # best run first
diff <(grep "accuracy" exp1.log) <(grep "accuracy" exp2.log)
find . -name "*.py" | xargs wc -l | tail -1           # project size
env | grep -i cuda                                    # check before a run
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
| Desconéctate, el run sigue | `Ctrl+B` y luego `d` |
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
| `rm -rf my-dir/` | Borra un directorio. No hay undo |
| `find . -name "*.ckpt" -size +1G` | Checkpoints mayores a 1GB |
| `grep -r "learning_rate" .` | Busca en todos los archivos de aquí |
| `chmod +x train.sh` | Hace ejecutable un script |
| `chmod 755 deploy.sh` | Owner completo, otros read+execute |
| `sudo apt update && sudo apt install -y build-essential git curl wget tmux htop unzip python3-venv` | Paquetes para una GPU box nueva |
| `sudo systemctl status nginx` | Revisa un servicio. También `start`, `stop`, `restart`, `enable` |

## Trabaja en una GPU box remota
type: annotated-code
lang: bash
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md

```bash
ssh -i ~/.ssh/my_gpu_key user@gpu-box-ip       # connect with a key
scp model.pt user@gpu-box-ip:~/models/          # copy to remote
scp user@gpu-box-ip:~/results/metrics.json ./   # copy from remote
rsync -avz --progress ./data/ user@remote:/data/  # changed bytes only
ssh -L 8888:localhost:8888 user@gpu-box-ip      # remote Jupyter on localhost:8888
# ~/.ssh/config: Host gpu, HostName, User, IdentityFile
ssh -G gpu                                      # print the settings SSH uses
ssh gpu                                         # connect by the short name
```

## Solución de problemas
type: troubleshooting
from: phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md, phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Permission denied" | Bits de permiso | `chmod +x` o `sudo` |
| El run muere al cerrar la laptop | La sesión SSH termina | Corre dentro de tmux |
| `sed -i 's/a/b/' file` falla en macOS | El sed de macOS necesita `''` tras `-i` | `sed -i '' 's/a/b/' file` |
| Un script de bash se rompe | Finales de línea `\r\n` de Windows | Corre `dos2unix` |
| File not found solo en Linux | Filesystem sensible a mayúsculas | `Model.py` y `model.py` son distintos |
| `pbcopy` not found | No está disponible sobre SSH | Usa `cat` o `less` |
| Sin CUDA en WSL2 | Driver de Linux en WSL | Instala el driver NVIDIA de Windows |
| Disco lleno | Modelos y datasets | `du -sh *`, luego limpia caches |

## Aliases del curso
type: concepts
from: phases/00-setup-and-tooling/10-terminal-and-shell/code/shell_aliases.sh, phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md

- **Cárgalos**: `source phases/00-setup-and-tooling/10-terminal-and-shell/code/shell_aliases.sh`
- **`gpu`, `gpumem`, `gpuprocs`**: estado de GPU, memoria y procesos como CSV.
- **`ae`, `uvvenv`**: activa `.venv`, o crea uno con uv y actívalo.
- **`watchloss`, `taillog <pattern>`**: sigue `logs/*.log` para un patrón.
- **`trainenv <name>`**: sesión tmux con paneles de `nvidia-smi` y `htop`.
- **`syncto <host> <remote_path>`**: rsync hacia arriba. `syncfrom` jala de vuelta.
- **`bigmodels`, `memhogs`**: archivos de modelo más grandes, procesos que más memoria usan.

## Preguntas
type: qa
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md, phases/00-setup-and-tooling/02-git-and-collaboration/docs/en.md

- **¿`&`, `nohup` o tmux?** `nohup` y tmux sobreviven a un terminal cerrado. Solo tmux permite reconectar.
- **¿`rsync` o `scp`?** `rsync` para cualquier cosa grande. Retoma y envía solo bytes cambiados.
- **¿Por qué forkear el repo del curso?** Solo los maintainers pueden hacer push. Tu fork es `origin`.
- **¿Rebase o submodules?** El curso no los necesita.
- **¿Correr como root?** No. Usa `sudo` solo cuando sea necesario.

## Consejos
type: tips
from: phases/00-setup-and-tooling/02-git-and-collaboration/docs/en.md, phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md

- Agrega `*.pt`, `*.pth` y `*.safetensors` a `.gitignore`.
- Corre `sudo apt update` antes de cada install.
- Usa tmux para cualquier cosa más larga que unos minutos.
- Doble checa la ruta antes de `rm -rf`.
- macOS usa por defecto `~/.zshrc`. La mayoría de servidores Linux usan `~/.bashrc`.

## Corre, monitorea y libera disco
type: command-table
from: phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md, phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md
span: 2

| Comando | Qué hace |
|---|---|
| `watch -n1 nvidia-smi` | Uso de GPU cada segundo |
| `nvidia-smi --query-compute-apps=pid,name,used_memory --format=csv` | Procesos en la GPU |
| `htop` | `F6` ordena, `F5` árbol, `F9` mata, `/` busca |
| `nohup python train.py > train.log 2>&1 &` | Run en background que sobrevive al cierre del terminal |
| `df -h` | Uso de disco de todas las unidades |
| `du -sh ~/.cache` | Aquí aterrizan modelos de pip y huggingface |
| `du -h --max-depth=1 / 2>/dev/null \| sort -hr \| head -20` | Los que más espacio comen |
| `pip cache purge` y `sudo apt clean` | Limpia caches |