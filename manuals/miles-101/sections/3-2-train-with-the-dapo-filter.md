# Entrena con el filtro DAPO

> El filtro DAPO descarta los grupos donde todas las respuestas puntuaron igual, así que cada paso entrena solo con grupos que enseñan algo.

En un paso GRPO normal, alrededor de la mitad de nuestros grupos tenían todas las respuestas correctas o todas incorrectas. Esos grupos no dan señal de aprendizaje. El filtro los descarta y le pide al motor más prompts hasta que el paso tenga suficientes grupos que sí den señal.

Al terminar esta sección puedes activar el filtro de varianza cero y comprobar cuántos grupos descarta. También puedes medir cuánto cuestan los prompts extra.

**Nuestro resultado:** el filtro descartó 16 a 48 grupos en cada paso, y la mayoría tenían todas las respuestas correctas. El rollout tomó 1.5 a 2.8 veces más. En 12 pasos con una semilla, el reward contado antes del filtro leía más alto que la ejecución sin él. Leemos eso como un sesgo de la métrica, no como aprendizaje.

## Actívalo

Agrega dos flags a la ejecución de [la sección 1.1](#s-run-grpo-on-one-gpu) con `MILES_EXTRA_ARGS`:

```bash
-e MILES_EXTRA_ARGS="--dynamic-sampling-filter-path miles.rollout.filter_hub.common_filters.apply_reward_nonzero_std_filter --over-sampling-batch-size 48"
```

Las ejecuciones de nuestro laboratorio usaron una ruta más antigua para el mismo filtro, que Miles marca como deprecated. En la versión que ejecutamos, la ruta antigua llama al filtro mostrado aquí, así que los resultados son los mismos.

**Over-sampling batch:** el número de prompts que el rollout envía al motor a la vez. Debe ser al menos `--rollout-batch-size`.

El rollout envía 48 prompts. A medida que cada grupo termina, el filtro lo conserva o lo descarta. Cuando los grupos conservados y los en espera no alcanzan 32, el rollout envía 48 prompts más. Cuando se conservan 32 grupos, detiene el resto de las peticiones. Las respuestas de las peticiones detenidas no se usan.

## Cuenta los grupos descartados

El rollout escribe tres números del filtro en su línea `perf N`:

| Nombre en el log | Qué cuenta |
|---|---|
| `rollout/dynamic_filter/drop_zero_std_0` | grupos descartados donde todas las respuestas fueron incorrectas |
| `rollout/dynamic_filter/drop_zero_std_1` | grupos descartados donde todas las respuestas fueron correctas |
| `rollout/raw_reward_unfiltered` | el reward medio de cada respuesta terminada, antes del filtro |

Sin el filtro, los mismos grupos se quedan en el batch. Lee `rollout/zero_std/count_0` y `rollout/zero_std/count_1` para ver cuántos hay.

**Medimos** estos conteos sobre 12 pasos con la semilla 1, con y sin el filtro:

| Run | Grupos con un reward para todas las respuestas | De esos, todas las respuestas correctas |
|---|---|---|
| sin filtro, entrenó con | 191 de 384 | 142 |
| filtro DAPO, descartó | 399, junto a 384 conservados | 306 |

Sin el filtro, la mitad de los grupos que usó el entrenador no enseñaban nada. Con el filtro, el paso descartó 16 a 48 grupos, con una mediana de 36. La mayoría de los grupos descartados eran prompts fáciles que el modelo ya respondía correcto cada vez.

## Mide el costo del over-sampling

En la ejecución con filtro, cada generación de trayectorias coincidió con una pausa de protección térmica. Ningún paso quedó libre de pausas. Para comparar la duración de las trayectorias descontamos las pausas de cada una. La ejecución sin filtro consta de 12 pasos con la semilla 1. Al descontar las pausas obtuvimos una mediana de 58.0 s, cercana a los 59.1 s de los 6 pasos sin pausas.

```figure
id: fig-3-2
kind: chart
title: El filtro cuesta uno o dos batches extra de prompts
claim: Un paso que descartó 16 grupos o menos necesitó un batch de 48 prompts, y un paso que descartó más necesitó dos.
caption: Segundos de rollout por paso con el tiempo de pausa quitado, 12 pasos con la semilla 1.
```

Tres pasos descartaron 16 grupos o menos, así que un batch de 48 prompts fue suficiente. Sus rollouts tomaron una mediana de 88.7 s, 1.5 veces los 58.0 s sin el filtro. Los otros nueve pasos necesitaron un segundo batch y tomaron una mediana de 164.4 s, 2.8 veces más.

Un batch de 48 prompts es 1.5 veces el trabajo de 32 prompts, lo que coincide con la primera razón. Un segundo batch agrega más, y el paso debe esperar a los grupos más lentos que conserva. La suma de los 12 tiempos de paso fue 113 minutos con el filtro y 60 sin él. Ambos incluyen las pausas de calor.

## Compara el reward

El filtro cambia lo que significa `rollout/raw_reward`, porque los grupos descartados no están en él. Para comparar las dos ejecuciones, lee `rollout/raw_reward_unfiltered` en la ejecución con filtro.

```figure
id: fig-3-2b
kind: chart
title: El reward antes del filtro leía más alto
claim: Sobre 12 pasos con una semilla, el reward contado antes del filtro fue más alto en 8 de los 12 pasos.
caption: Reward medio por paso sobre cada respuesta terminada, 12 pasos con la semilla 1.
```

La media sobre 12 pasos fue 0.686 con el filtro y 0.657 sin él. Nuestras cinco ejecuciones de línea base dieron medias de 12 pasos de 0.638 a 0.660, así que 0.686 está por encima de todas. La media de los primeros cuatro pasos también fue más alta, 0.672 contra 0.625. Aún no había tiempo para que el filtro cambiara mucho el modelo.

Creemos que la razón está en lo que cuenta el número. El reward antes del filtro cuenta solo los grupos que terminaron antes de que el rollout se detuviera. Las peticiones detenidas son las más lentas, con las respuestas más largas. Una respuesta cortada en el límite de longitud normalmente puntúa 0, como muestra [la sección 4.2](#s-handle-long-responses). Así que este número puede inclinarse hacia arriba, y leemos la media más alta como ese sesgo, no como un efecto de aprendizaje.

Esta es una semilla de 12 pasos. La ejecución con filtro terminó los 12 pasos. Luego el límite de tiempo de nuestra cola de ejecuciones detuvo el contenedor mientras se apagaba. Para ver un efecto de reward, ejecuta más pasos y una segunda semilla. Compara contra la dispersión de tus semillas de línea base.

## Decide

Usa el filtro cuando muchos grupos puntuen igual para todas las respuestas, y cuando puedas pagar un rollout más largo. Define el over-sampling batch desde tu tasa de descarte. Con la mitad de los grupos descartados, un batch de 48 prompts para 32 conservados quedó corto en casi todos nuestros pasos.

```takeaways
- Activa el filtro cuando muchos grupos puntuen igual para todas las respuestas.
- Cuenta los grupos descartados en cada paso, y sepáralos en todas correctas y todas incorrectas.
- Espera que cada batch extra de prompts agregue al tiempo de rollout.
- Compara el reward antes del filtro, y ejecuta una segunda semilla antes de reportar una ganancia.
```

Sources: Miles filter hub, common_filters and dynamic_sampling_filters, at main 08752a12; capture/gpu/summary/miles-gb10-lab.json (runs.e2b-dapo-filter, runs.e6a-base, runs.plain, runs.plain-48, runs.plain-48-s2, runs.plain-48-s3); capture/gpu/summarize_miles.py; Miles rollout loop and filter metrics at main 08752a12.