---
id: miles-rl
title: RL Post-Training with Miles
code: PM
subtitle: Run GRPO on one GPU, watch the run, stop a dead engine and fix the common failures.
hue: 205
sources: manuals/miles-101
source_hash: b3fd372636af8146
---

## Layout de la corrida en una GPU
type: architecture
from: manuals/miles-101/front.md, manuals/miles-101/capture/gpu/miles_grpo.py, manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh

```arch
node | host | 1,1 | Host | docker run | client
node | box | 2,1 | Container | radixark/miles | process
node | eng | 3,1 | Rollout engine | SGLang, mem 0.4 | gpu
node | trn | 4,1 | Trainer | FSDP on one GPU | gpu
node | guard | 1,2 | Heat guard | pause at 84 C | process
node | wd | 2,2 | Watchdog | 10 checks | queue
node | launch | 3,2 | Launcher | execute_train | process
node | log | 4,2 | Run log | step lines | store
edge | host | box | run
edge | box | eng | rollout
edge | eng | trn | samples
edge | trn | log | lines
edge | wd | box | stop
edge | guard | host | pause
edge | launch | eng | start
```

## Un paso GRPO
type: flow
from: manuals/miles-101/capture/gpu/miles_grpo.py, manuals/miles-101/capture/gpu/watchdog.sh

1. **Rollout**: el engine escribe 8 respuestas para cada uno de 32 prompts.
2. **Reward**: `--rm-type math` puntúa cada respuesta.
3. **Train**: un update sobre 256 muestras.
4. **Observa**: el watchdog cuenta errores 503 cada 30 s.

## Primera corrida, cuatro comandos
type: annotated-code
lang: bash
from: manuals/miles-101/front.md

```bash
docker pull radixark/miles:latest                 # the tag moves, so record the digest
mkdir -p ~/miles-lab/runs ~/.cache/huggingface    # lab folder and model cache
docker run --rm --name miles-plain --gpus all     # start the container with the GPUs
grep -o "'rollout/raw_reward': [0-9.]*" runs/plain.log   # reward of each step
```

## Corre y verifica un paso
type: task-table
from: manuals/miles-101/front.md, manuals/miles-101/capture/gpu/miles_grpo.py

| Tarea | Código |
|---|---|
| Baja la imagen | `docker pull radixark/miles:latest` |
| Crea la carpeta del lab | `mkdir -p ~/miles-lab/runs ~/.cache/huggingface` |
| Arranca una corrida | `docker run --rm --name miles-plain --gpus all` |
| Lee el reward | `grep -o "'rollout/raw_reward': [0-9.]*" runs/plain.log` |
| Fija el conteo de pasos | `-e MILES_NUM_ROLLOUT=<steps>` |
| Nombra la corrida | `-e MILES_RUN=<name>` |
| Fija el seed | `-e MILES_SEED=<seed>` |
| Agrega flags de Miles | `-e MILES_EXTRA_ARGS="<flags>"` |

## Para y protege
type: command-table
from: manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh

| Comando | Qué hace |
|---|---|
| `docker stop "$name"` | El watchdog detiene la corrida al alcanzar el conteo de strikes. |
| `docker pause "$c"` | El heat guard pausa el container a 84 C. |

## Valores por defecto que importan
type: defaults
from: manuals/miles-101/capture/gpu/miles_grpo.py, manuals/miles-101/capture/gpu/watchdog.sh

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `MILES_NUM_ROLLOUT` | 12 | Pasos en una corrida |
| `MILES_MODEL` | Qwen3-0.6B | Modelo que descarga el launcher |
| `--rollout-batch-size` | 32 | Prompts por paso |
| `--n-samples-per-prompt` | 8 | Respuestas por prompt |
| `--sglang-mem-fraction-static` | 0.4 | Porción del engine de la memoria GPU |
| `--update-weight-buffer-size` | 536870912 | Tamaño del bucket en bytes |
| Límite del watchdog | 100 | Errores en 60 s que cuentan como strike |
| Checks del watchdog | 10 | Strikes seguidos antes de parar |

## Señales en los scripts
type: concepts
from: manuals/miles-101/capture/gpu/heat-guard.sh, manuals/miles-101/capture/gpu/watchdog.sh

- **Heat guard**: pausa el container cuando la GPU llega a 84 C.
- **Regla de resume**: el guard reanuda a 74 C o menos tras 45 s, o máximo tras 120 s.
- **Strike**: un check que cuenta más de 100 líneas de `503 Service Unavailable`.
- **Errores**: las líneas 503 contadas en los últimos 60 s del log del container.
- **Archivo done**: el guard para cuando existe `queue2.done`.

## Arregla los fallos comunes
type: troubleshooting
from: manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh, manuals/miles-101/capture/gpu/miles_grpo.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| El watchdog sale con 2 | Docker ps falló, el watchdog no ve la corrida | Arranca Docker, luego reinicia el watchdog |
| El watchdog imprime docker logs failed | Un check no pudo leer los logs | El check no cuenta. Confirma el nombre del container |
| La corrida sigue con errores 503 | El rollout engine murió y el trainer sigue enviando requests | El watchdog lo para tras 10 strikes. Lee las líneas del engine sobre el primer 503 |
| El heat guard nunca pausa | La imagen del container no es radixark/miles:latest | Arranca la corrida con radixark/miles:latest |
| El heat guard sale de inmediato | El archivo done existe de una sesión anterior | Elimina queue2.done si ninguna queue lo usa |
| El container queda pausado | El guard se detuvo mientras sostenía un pause | El guard reanuda el container al salir. Arranca el guard de nuevo |
| El heat guard no reanuda | La GPU sigue sobre 74 C | Reanuda máximo tras 120 s. Checa la temperatura de la GPU |
| El arranque falla con un error de memoria | La porción de memoria del engine es muy alta para la GPU | Baja `--sglang-mem-fraction-static` |

## Preguntas
type: qa
from: manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh

- **¿Por qué el límite es 100?** Es el default de errores por 60 s. Los errores sobre eso cuentan como strike.
- **¿Por qué 10 checks?** Diez strikes seguidos paran la corrida.
- **¿Por qué 30 s?** Cada check del watchdog espera 30 s.
- **¿Por qué el guard espera antes de reanudar?** Reanuda a 74 C tras 45 s, o máximo tras 120 s.

## Consejos
type: tips
from: manuals/miles-101/capture/gpu/miles_grpo.py, manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh

- Dale a cada corrida un nombre `MILES_RUN` único.
- Mantén 32 prompts por 8 respuestas igual al batch global de 256.
- Fija `MILES_SEED` para corridas repetibles.
- Arranca el watchdog con el mismo nombre de container que la corrida.
- Elimina `queue2.done` antes de arrancar el guard, si ninguna queue lo usa.