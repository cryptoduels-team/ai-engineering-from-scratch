# Mantén las ejecuciones comparables

> Una ejecución que no puedes comparar con otro no te enseña nada, así que registra lo que cada ejecución usó antes de iniciarlo.

Tras dos semanas de trabajo, quizá quieras saber por qué el modelo aprendió más rápido el martes pasado que hoy. Solo podrás averiguarlo si registraste los mismos datos en ambas ejecuciones.

Al terminar esta sección puedes registrar cada ejecución para poder compararlo después. También puedes reproducir un paso para depurarlo.

## Registra estos hechos para cada ejecución

| Hecho | Cómo lo registramos |
|---|---|
| El digest de la imagen | `docker image inspect`, como en [la sección 1.1](#s-run-grpo-on-one-gpu-pull-the-image-and-record-what-you-pulled) |
| El commit de Miles y la versión de SGLang | leído desde dentro de la imagen |
| El comando completo | el lanzador lo imprime, y nosotros conservamos el script |
| La semilla | `--seed` y `--rollout-seed` |
| El log del entrenador y el log del motor | un archivo de log por ejecución, sin mezclar con otras ejecuciones |
| La temperatura de la GPU y las pausas | el log del guard de calor, como en [la sección 1.2](#s-add-a-watchdog-guard-the-gpu-heat) |
| El código de salida | una línea de estado por ejecución |

Mantén el log del motor junto al log del entrenador. De las cuatro fallas que encontramos, una empezó en el motor y tres empezaron en el entrenador, así que necesitas ambos.

## Cambia una cosa por ejecución

Compara dos ejecuciones solo cuando una configuración difiere. Nuestra primera ejecución de offload cambió la configuración de offload y la fracción de memoria del motor a la vez. Mostró un rollout un 12 por ciento más rápido. Un par del mismo día que cambió solo la configuración de offload mostró 1 a 3 por ciento. [La sección 2.2](#s-choose-what-to-offload) tiene ambos.

Compara tiempos sobre los mismos números de paso. El tiempo de rollout sigue la longitud de respuesta, y las respuestas se hacen más cortas a medida que el modelo aprende. Una mediana sobre pasos distintos puede diferir solo por esa razón, como muestra [la sección 5.3](#s-repeat-a-run).

## Guarda lo que necesitas para reproducir un paso

Miles puede guardar los datos de una ejecución para que puedas reproducir una parte sin la otra:

- `--save-debug-event-data` escribe los eventos de cada paso. Nuestras ejecuciones los conservaron para cada ejecución.
- `--save-debug-rollout-data` escribe las muestras de rollout. Cárgalas con `--load-debug-rollout-data` y `--debug-train-only` para entrenar otra vez con las mismas muestras, sin motor.
- `--debug-rollout-only` ejecuta el lado del motor solo.

Reproducir es la forma más rápida de probar un cambio de loss o de reward. Cada reproducción ve las mismas muestras, así que una diferencia viene de tu cambio y no del sampler.

```takeaways
- Registra el digest de la imagen, el commit, el comando, la semilla y ambos logs para cada run.
- Cambia una configuración por run, y conserva una base de la misma sesión.
- Guarda datos de rollout cuando planees probar un cambio de entrenamiento, y reprodúcelos con --debug-train-only.
```

Sources: capture/gpu/out-gb10/image-identity.txt; capture/gpu/miles_grpo.py; capture/gpu/heat-guard.sh; Miles debug arguments at main 08752a12.