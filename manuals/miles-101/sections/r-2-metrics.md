# Métricas

> Las métricas que lee este manual, con su rango en nuestra configuración.

Los rangos vienen de nuestras ejecuciones de laboratorio: Qwen3-0.6B en GSM8K en un GB10. Usamos 32 prompts con 8 respuestas cada uno y un límite de 1,024 tokens. Se sostienen para esa configuración. Construye tus propios rangos desde dos o tres semillas tuyas.

## Rollout

| Métrica | Significado | Nuestro rango |
|---|---|---|
| `rollout/raw_reward` | el reward medio del paso | 0.53 a 0.87 por paso sobre 48 pasos |
| `rollout/response_lengths` | la longitud media de respuesta en tokens | 396 a 787 |
| `rollout/truncated` | la porción de respuestas que golpean el límite de longitud | 0.02 a 0.43 |

## Entrenamiento

| Métrica | Significado | Nuestro rango |
|---|---|---|
| `train/train_rollout_logprob_abs_diff` | la brecha absoluta media entre las log probabilidades del entrenador y del motor, por token | 0.0136 a 0.0164 con sampling normal |
| `train/train_rollout_kl` | la KL entre las distribuciones del motor y del entrenador en los tokens muestreados | 0.00063 a 0.00076 |
| `train/grad_norm` | la norma del gradiente | 0.35 a 4.95 |
| `train/pg_clipfrac` | la porción de tokens donde la actualización golpeó el límite de clip | 0 en cada paso |
| `train/ppo_kl` | la KL entre las probabilidades viejas y nuevas del entrenador | 0 en el paso 0 en una ejecución correcta |
| `train/entropy_loss` | el término de entropía de la loss | 0 en nuestras ejecuciones |

## Tiempo

| Métrica | Significado | Nuestro valor |
|---|---|---|
| `perf/step_time` | el paso completo | 152.6 s de mediana sobre 48 pasos, en una ejecución hecha antes del guard de calor |
| `perf/rollout_time` | la fase de rollout | 47.5 s de mediana sobre 48 pasos, en una ejecución hecha antes del guard de calor |
| `perf/log_probs_time` | la puntuación de las muestras por el entrenador | 23.4 s de mediana sobre 48 pasos, en una ejecución hecha antes del guard de calor |
| `perf/train_time` | la fase de entrenamiento, con la puntuación | 100.3 s de mediana sobre 48 pasos, en una ejecución hecha antes del guard de calor |
| `perf/update_weights_time` | la copia de pesos nuevos dentro del motor | 0.63 a 0.65 s para Qwen3-0.6B |
| `perf/sleep_time` | el entrenador moviendo su estado a memoria del host tras entrenar | 0.76 s de mediana sobre 48 pasos para Qwen3-0.6B, y 1.9 a 3.7 s en los primeros dos pasos de la misma ejecución de 48 pasos |
| `perf/wake_up_time` | el entrenador moviendo su estado de vuelta antes de las log probabilidades | 0.87 s de mediana sobre 48 pasos para Qwen3-0.6B |
| `perf/train_wait_time` | el tiempo que el entrenador espera muestras | registrado en cada paso |

Los valores de tiempo se sostienen solo para pasos que ninguna pausa del guard de calor tocó. [Las notas de laboratorio](#s-ref-lab-notes) dan la regla.

## Evaluación y async

| Métrica | Significado |
|---|---|
| `eval/lag_steps` | cuántos pasos de retraso terminó una eval en una flota dedicada |
| las estadísticas de versión de pesos en las métricas de rollout | qué tan antiguas son las muestras de una ejecución async |

No ejecutamos evaluación ni entrenamiento async, así que esta tabla no tiene rangos.

Sources: capture/gpu/summary/miles-gb10-lab.json (runs.plain-48, runs.plain-48-s2, runs.plain-48-s3, runs.e4-0.6b); capture/gpu/out-gb10/thermostat.log; Miles loss, metric, and evaluation code at main 08752a12.