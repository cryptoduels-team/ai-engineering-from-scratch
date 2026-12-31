# Comprueba el primer paso antes de confiar en la ejecución

> En el paso 0 el entrenador y el motor tienen los mismos pesos, así que el primer paso muestra si la configuración es correcta.

El paso 0 es la prueba más barata que tienes. Aún no ha ocurrido entrenamiento, así que toda diferencia entre el entrenador y el motor viene de la configuración, no del aprendizaje.

Al terminar esta sección puedes comprobar el primer paso de una ejecución. También puedes detener una ejecución fallida antes de que entrene con números equivocados.

## Comprueba dos valores en el paso 0

En el paso 0, el entrenador calcula las log probabilidades de las muestras con los mismos pesos que usó el motor. Así que dos valores deben estar en 0 en la línea de métricas del paso 0:

- `train/ppo_kl`, la KL entre las probabilidades viejas y nuevas del entrenador. Antes de la primera actualización son iguales.
- `train/pg_clipfrac`, la porción de tokens que golpeó el clip. Nada puede golpear el clip antes de la primera actualización.

Miles comprueba ambos en sus propios tests: `train/ppo_kl` por debajo de 1e-9 y `train/pg_clipfrac` por debajo de 1e-10. Esa comprobación corre solo en el entrenador Megatron con `--ci-test`, en el primer paso del optimizer de cada rollout. `--ci-disable-kl-checker` la apaga. En el entrenador FSDP, o sin esa flag, lee los valores tú mismo.

Todas nuestras ejecuciones registraron una fracción de clip de 0 en el paso 0.

## Compara la brecha con tu rango

La brecha entre el entrenador y el motor nunca es 0 fuera del modo true on-policy, porque los dos lados usan kernels distintos. En el paso 0 aún debe situarse dentro del rango de tus ejecuciones correctas:

| Nuestras ejecuciones | Brecha en el paso 0 |
|---|---|
| Qwen3-0.6B, sin top-p ni top-k, 17 ejecuciones | 0.0148 a 0.0157 |
| Qwen3-0.6B, top-p 0.95 y top-k 64 | 0.0136 |
| Qwen3-1.7B | 0.0109 |

La brecha depende del modelo y del sampler, así que construye el rango para tu propia configuración. Una brecha del paso 0 varias veces tu rango significa que los dos lados no calculan el mismo modelo. Las causas comunes son una ruta de checkpoint equivocada en un lado, o un formato de modelo que un lado lee de manera distinta.

## Comprueba los pesos directamente

Agrega `--check-weight-update-equal` a una ejecución corta de prueba, con `-e MILES_NUM_ROLLOUT=2 -e MILES_EXTRA_ARGS="--check-weight-update-equal"` en la ejecución de [la sección 1.1](#s-run-grpo-on-one-gpu). Después de la primera actualización de pesos, Miles compara los pesos del motor con los del entrenador. Con FP8 u otro motor de baja precisión, agrega `--check-weight-update-allow-quant-error` para que la comprobación permita el redondeo esperado.

Ejecuta esta comprobación una vez por cada modelo o imagen nueva, no en cada ejecución larga.

```takeaways
- Lee train/ppo_kl y train/pg_clipfrac en el paso 0, y espera ambos en 0.
- Compara la brecha del paso 0 con el rango de tus runs sanos.
- Ejecuta una prueba corta con --check-weight-update-equal por cada modelo o imagen nueva.
```

Sources: capture/gpu/summary/miles-gb10-lab.json (per_step[0] of each run); Miles metric checks, the Megatron model loop, and weight update check arguments at main 08752a12.