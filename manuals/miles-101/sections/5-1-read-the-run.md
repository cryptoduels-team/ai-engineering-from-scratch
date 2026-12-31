# Lee la ejecución desde sus señales

> Ocho señales del log te dicen en unos minutos si una ejecución está sano.

El reward es la señal que todos leen primero, y es la más lenta para decirte que algo anda mal. Otras siete señales muestran una ejecución fallida antes.

Al terminar esta sección puedes decidir si una ejecución está sano a partir de las señales que registró. También puedes saber qué cambios requieren acción.

## Las ocho señales

Estos son los rangos sobre los 48 pasos de nuestras tres semillas base. Las ejecuciones entrenaron Qwen3-0.6B en GSM8K, con 32 prompts de 8 respuestas cada uno y un límite de 1,024 tokens.

| Señal | Nombre en el log | Rango en nuestras ejecuciones | Una ejecución correcta |
|---|---|---|---|
| reward | `rollout/raw_reward` | 0.53 a 0.87 por paso | sube a lo largo de la ejecución, con altibajos de un paso a otro |
| longitud de respuesta | `rollout/response_lengths` | 396 a 787 tokens | baja a medida que el modelo aprende respuestas más cortas |
| porción truncada | `rollout/truncated` | 0.02 a 0.43 | baja con la longitud |
| brecha | `train/train_rollout_logprob_abs_diff` | 0.0136 a 0.0164 | se mantiene plana |
| KL hacia el motor | `train/train_rollout_kl` | 0.00063 a 0.00076 | se mantiene plana |
| norma del gradiente | `train/grad_norm` | 0.35 a 4.95 | se mantiene en un rango, con picos raros |
| fracción de clip | `train/pg_clipfrac` | 0 | se queda en 0 con una actualización por rollout |
| tiempo de rollout | `perf/rollout_time` | varía con la longitud y el calor | baja con la longitud |

**Fracción de clip:** la porción de tokens donde la actualización golpeó el límite de clip. Nuestras ejecuciones hicieron una actualización del optimizer por rollout. Así que la política del entrenador quedó siendo la que puntuó las muestras, y nada golpeó el clip.

Nuestras ejecuciones registraron `train/entropy_loss` en 0 en cada paso, así que esta configuración no muestra la entropía del modelo.

## Lee tendencias, no pasos

De un paso al siguiente, el reward se movió hasta 0.21 en nuestras ejecuciones. Un solo paso te dice poco. Lee la media de cinco o más pasos.

Las tres semillas mostraron la misma tendencia: el reward subió y las respuestas se hicieron más cortas. [La sección 5.3](#s-repeat-a-run) da los números de cada semilla.

## Envía las señales a un dashboard

El log basta para diez pasos. Para una ejecución larga, un dashboard es más fácil de leer. Miles puede escribir las mismas métricas de `train/`, `rollout/` y `perf/` en Weights & Biases o en TensorBoard. Leímos todos los números de este manual desde el log. Probamos los dos rastreadores con una ejecución de 2 pasos en nuestro GB10.

Para Weights & Biases sin cuenta ni red, escribe la ejecución a una carpeta local:

```bash
-e MILES_EXTRA_ARGS="--use-wandb --wandb-mode offline --wandb-project miles-lab --wandb-group plain --wandb-dir /root/lab/runs/plain/wandb"
```

Mantén `--wandb-group`. Sin él, la ejecución se detiene al iniciar con `TypeError: unsupported operand type(s) for +: 'NoneType' and 'str'`. El log debería mostrar `W&B offline mode enabled. Data will be saved locally.`, y aparece una carpeta `offline-run-` debajo de `~/miles-lab/runs/plain/wandb/wandb/`.

Para una ejecución online, omite `--wandb-mode offline`. Mantén la key fuera de la línea de comandos, porque los comandos van al historial del shell y a la lista de procesos. Pon `WANDB_API_KEY=<tu key>` en un archivo que solo tú puedas leer, como `~/miles-lab/wandb.env` con modo 600, y agrega `--env-file ~/miles-lab/wandb.env` a la línea de `docker run`. No pongas la key en `MILES_EXTRA_ARGS`, porque el launcher imprime el comando completo en el log.

Para TensorBoard, dale a Miles una carpeta y activa el writer:

```bash
-e TENSORBOARD_DIR=/root/lab/runs/plain/tb -e MILES_EXTRA_ARGS="--use-tensorboard"
```

El log debería mostrar `Saving tensorboard log to /root/lab/runs/plain/tb.` Luego abre la carpeta en el host con `tensorboard --logdir ~/miles-lab/runs/plain/tb`.

## Actúa ante estos cambios

| Cambio | Causa probable | Primera comprobación |
|---|---|---|
| La brecha salta y se queda alta | el motor y el entrenador ya no usan los mismos pesos | los logs de actualización de pesos, y [la sección 5.2](#s-check-the-first-step) |
| La norma del gradiente crece paso a paso | la learning rate es demasiado alta para este lote | baja la learning rate y repite |
| El reward baja y la longitud sube | el modelo aprendió a hablar más largo en vez de mejor | la función de reward, y la porción truncada |
| La fracción de clip está por encima de 0 con una actualización por rollout | las muestras no vinieron de los pesos actuales | el intervalo de actualización y las configuraciones async |
| El tiempo de rollout crece con la longitud plana | el motor o la GPU es más lento | el log de calor y el log del motor |

Conserva tus propios rangos. Estos números se sostienen para nuestro modelo, nuestros datos y nuestra máquina. Ejecuta dos o tres semillas de tu propia configuración, y usa sus rangos en su lugar.

```takeaways
- Lee la brecha, la KL y la norma del gradiente antes que el reward.
- Lee la media de cinco o más pasos, no la de un solo paso.
- Construye los rangos sanos desde tus propias semillas.
- Envía un run largo a Weights & Biases o TensorBoard, y conserva también el log.
```

Sources: capture/gpu/summary/miles-gb10-lab.json (runs.plain-48, runs.plain-48-s2, runs.plain-48-s3); Miles main 08752a12 files miles/backends/training_utils/loss/hub/losses.py, miles/backends/training_utils/metrics/log_utils.py, miles/ray/rollout/metrics.py, miles/utils/arguments.py, miles/utils/tracking_utils/tracking.py, miles/utils/tracking_utils/wandb_utils.py, miles/utils/tracking_utils/tensorboard_utils.py, docs/user-guide/monitoring.md; capture/gpu/out-gb10/tracker-eval-checks.txt (live check, 2026-10-23).