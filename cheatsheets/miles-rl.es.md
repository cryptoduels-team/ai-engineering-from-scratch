---
id: miles-rl
title: RL Post-Training with Miles
code: PM
subtitle: Ejecuta GRPO en una GPU, supervisa el proceso, detén motores que no responden y resuelve errores habituales.
hue: 205
sources: manuals/miles-101
source_hash: b3fd372636af8146
---

## Layout de la corrida en una GPU
type: architecture
from: manuals/miles-101/front.md, manuals/miles-101/capture/gpu/miles_grpo.py, manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh

```arch
node | host | 1,1 | Host | docker run | client
node | box | 2,1 | Contenedor | radixark/miles | process
node | eng | 3,1 | Motor de rollout | SGLang, mem 0.4 | gpu
node | trn | 4,1 | Entrenador | FSDP en una GPU | gpu
node | guard | 1,2 | Guarda térmica | pausa a 84 C | process
node | wd | 2,2 | Perro guardián | 10 comprobaciones | queue
node | launch | 3,2 | Lanzador | execute_train | process
node | log | 4,2 | Log de la corrida | líneas de paso | store
edge | host | box | run
edge | box | eng | rollout
edge | eng | trn | samples
edge | trn | log | lines
edge | wd | box | detener
edge | guard | host | pausa
edge | launch | eng | arranque
```

## Un paso GRPO
type: flow
from: manuals/miles-101/capture/gpu/miles_grpo.py, manuals/miles-101/capture/gpu/watchdog.sh

1. **Rollout**: el motor escribe 8 respuestas para cada uno de 32 prompts.
2. **Reward**: `--rm-type math` puntúa cada respuesta.
3. **Train**: un update sobre 256 muestras.
4. **Observa**: el watchdog cuenta errores 503 cada 30 s.

## Primera corrida, cuatro comandos
type: annotated-code
lang: bash
from: manuals/miles-101/front.md

```bash
docker pull radixark/miles:latest                 # la etiqueta cambia, así que anota el digest
mkdir -p ~/miles-lab/runs ~/.cache/huggingface    # carpeta del lab y caché de modelos
docker run --rm --name miles-plain --gpus all     # arranca el contenedor con las GPUs
grep -o "'rollout/raw_reward': [0-9.]*" runs/plain.log   # recompensa de cada paso
```

## Corre y verifica un paso
type: task-table
from: manuals/miles-101/front.md, manuals/miles-101/capture/gpu/miles_grpo.py

| Tarea | Código |
|---|---|
| Baja la imagen | `docker pull radixark/miles:latest` |
| Crea la carpeta del lab | `mkdir -p ~/miles-lab/runs ~/.cache/huggingface` |
| Arranca una corrida | `docker run --rm --name miles-plain --gpus all` |
| Lee la recompensa | `grep -o "'rollout/raw_reward': [0-9.]*" runs/plain.log` |
| Fija el conteo de pasos | `-e MILES_NUM_ROLLOUT=<steps>` |
| Nombra la corrida | `-e MILES_RUN=<name>` |
| Fija la semilla | `-e MILES_SEED=<seed>` |
| Agrega flags de Miles | `-e MILES_EXTRA_ARGS="<flags>"` |

## Para y protege
type: command-table
from: manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh

| Comando | Qué hace |
|---|---|
| `docker stop "$name"` | El watchdog detiene la corrida al alcanzar el conteo de strikes. |
| `docker pause "$c"` | El resguardo térmico pausa el contenedor a 84 C. |

## Valores por defecto que importan
type: defaults
from: manuals/miles-101/capture/gpu/miles_grpo.py, manuals/miles-101/capture/gpu/watchdog.sh

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `MILES_NUM_ROLLOUT` | 12 | Pasos en una corrida |
| `MILES_MODEL` | Qwen3-0.6B | Modelo que descarga el lanzador |
| `--rollout-batch-size` | 32 | Prompts por paso |
| `--n-samples-per-prompt` | 8 | Respuestas por prompt |
| `--sglang-mem-fraction-static` | 0.4 | Porción del motor sobre la memoria GPU |
| `--update-weight-buffer-size` | 536870912 | Tamaño del bucket en bytes |
| Límite del watchdog | 100 | Errores en 60 s que cuentan como strike |
| Chequeos del watchdog | 10 | Strikes seguidos antes de parar |

## Señales en los scripts
type: concepts
from: manuals/miles-101/capture/gpu/heat-guard.sh, manuals/miles-101/capture/gpu/watchdog.sh

- **Resguardo térmico**: pausa el contenedor cuando la GPU llega a 84 C.
- **Regla de reanudación**: el guard reanuda a 74 C o menos tras 45 s, o máximo tras 120 s.
- **Strike**: un chequeo que cuenta más de 100 líneas de `503 Service Unavailable`.
- **Errores**: las líneas 503 contadas en los últimos 60 s del log del contenedor.
- **Archivo done**: el guard para cuando existe `queue2.done`.

## Arregla los fallos comunes
type: troubleshooting
from: manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh, manuals/miles-101/capture/gpu/miles_grpo.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| El watchdog sale con 2 | Docker ps falló, el watchdog no ve la corrida | Arranca Docker, luego reinicia el watchdog |
| El watchdog imprime docker logs failed | Un chequeo no pudo leer los logs | El chequeo no cuenta. Confirma el nombre del contenedor |
| La corrida sigue con errores 503 | El motor de rollout murió y el entrenador sigue enviando peticiones | El watchdog lo para tras 10 strikes. Lee las líneas del motor por encima del primer 503 |
| El resguardo térmico nunca pausa | La imagen del contenedor no es radixark/miles:latest | Arranca la corrida con radixark/miles:latest |
| El resguardo térmico sale de inmediato | El archivo done existe de una sesión anterior | Elimina queue2.done si ninguna cola lo usa |
| El contenedor queda pausado | El guard se detuvo mientras sostenía una pausa | El guard reanuda el contenedor al salir. Arranca el guard de nuevo |
| El resguardo térmico no reanuda | La GPU sigue sobre 74 C | Reanuda como máximo tras 120 s. Verifica la temperatura de la GPU |
| El arranque falla con un error de memoria | La porción de memoria del motor es muy alta para la GPU | Baja `--sglang-mem-fraction-static` |

## Preguntas
type: qa
from: manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh

- **¿Por qué el límite es 100?** Es el valor por defecto de errores por 60 s. Los errores sobre eso cuentan como strike.
- **¿Por qué 10 chequeos?** Diez strikes seguidos paran la corrida.
- **¿Por qué 30 s?** Cada chequeo del watchdog espera 30 s.
- **¿Por qué el guard espera antes de reanudar?** Reanuda a 74 C tras 45 s, o máximo tras 120 s.

## Consejos
type: tips
from: manuals/miles-101/capture/gpu/miles_grpo.py, manuals/miles-101/capture/gpu/watchdog.sh, manuals/miles-101/capture/gpu/heat-guard.sh

- Dale a cada corrida un nombre `MILES_RUN` único.
- Mantén 32 prompts por 8 respuestas igual al lote global de 256.
- Fija `MILES_SEED` para corridas repetibles.
- Arranca el watchdog con el mismo nombre de contenedor que la corrida.
- Elimina `queue2.done` antes de arrancar el guard, si ninguna cola lo usa.