# Elige qué se hace offload entre fases

> En una GPU, el entrenador y el motor se turnan, y las configuraciones de offload deciden qué devuelve cada lado.

Al terminar esta sección puedes decidir qué memoria devuelve cada lado mientras corre el otro. También puedes verificar un cambio de offload sin que las pausas de calor te engañen.

**Nuestro resultado:** mantener el motor cargado ahorró 0.6 a 1.8 s en un rollout de alrededor de un minuto. Un par anterior mostró 12 por ciento, pero respuestas más cortas causaron esa brecha.

## Conoce los dos interruptores

`--colocate` activa el offload en los dos lados. Dos flags desactivan cada lado:

- `--no-offload-rollout` mantiene los pesos del motor y su caché KV en la GPU mientras trabaja el entrenador. El motor inicia sin su ahorrador de memoria.
- `--no-offload-train` mantiene los pesos del entrenador y su estado del optimizer en la GPU mientras trabaja el motor.

`--offload-rollout-level kv_cache` devuelve la caché KV y la memoria de los CUDA graphs, y conserva los pesos del motor.

Agrega un interruptor a la ejecución de [la sección 1.1](#s-run-grpo-on-one-gpu) con `MILES_EXTRA_ARGS`:

```bash
-e MILES_EXTRA_ARGS="--no-offload-rollout --sglang-mem-fraction-static 0.25"
```

El lado del entrenador tiene sus propios timers. `perf/sleep_time` es el tiempo que tarda el entrenador en mover su estado a la memoria del host después de entrenar. Miles lo registra con el siguiente paso. `perf/wake_up_time` es el tiempo que tarda en mover el estado de vuelta antes de las log probabilidades. La liberación del motor antes del entrenamiento no tiene timer. La reanudación del motor después de la actualización de pesos está en `perf/finalize_and_resume_engines_time`.

## Compara un cambio a la vez, sobre los mismos pasos

Ejecutamos un par del mismo día: semilla 1, 12 pasos, con la fracción de memoria del motor en 0.25 en ambas ejecuciones. La única diferencia fue `--no-offload-rollout`.

| Configuración | Pasos de rollout limpios | Mediana de rollout limpia | Offload del entrenador, todos los pasos | Onload del entrenador, todos los pasos | Actualización de pesos, todos los pasos |
|---|---|---|---|---|---|
| offload por defecto | 4 de 12 | 60.7 s | 0.73 s | 0.76 s | 0.62 s |
| motor mantenido cargado | 3 de 12 | 56.7 s | 0.75 s | 0.82 s | 0.64 s |

La tabla cuenta pasos limpios, como los define [cómo lo probamos](#s-front-how-we-tested-it).

Las dos medianas cubren pasos distintos, y el tiempo de rollout sigue la longitud de respuesta. Los pasos tempranos escriben respuestas de unos 800 tokens y los posteriores, de unos 690. Así que compara los pasos que fueron limpios en ambas ejecuciones:

```figure
id: fig-2-2
kind: chart
title: Mantener el motor cargado ahorra uno o dos segundos
claim: En los pasos limpios de ambos runs, mantener el motor cargado ahorró 0.6 a 1.8 s por rollout.
caption: Cada par de barras es un paso del par del mismo día, con longitud de respuesta casi igual en los dos runs.
```

**Medimos** una ganancia pequeña en los pasos 0, 1 y 8: 69.4 contra 68.0 s, 58.5 contra 56.7 s y 55.8 contra 55.2 s. La ganancia es de 1 a 3 por ciento. Ninguna fase de entrenamiento escapó una pausa en ninguno de las dos ejecuciones, así que la fase de entrenamiento no tiene comparación limpia. Sus medianas sobre los 12 pasos fueron 240.3 y 239.1 s, con las pausas incluidas.

Nuestro primer par de ejecuciones mostró una ganancia mayor, 52.0 s contra 59.1 s. Ese par también cambió la fracción de memoria, y sus pasos limpios fueron pasos distintos. [Las notas de laboratorio](#s-ref-lab-notes-results-from-one-run) explican por qué no se sostiene.

Una sola semilla no basta para clasificar las dos configuraciones. Una ganancia de uno o dos segundos cabe dentro del ruido entre pasos de nuestro GB10 bajo pausas de calor.

## Decide

Conserva las configuraciones de offload por defecto. Apaga el offload del motor solo si tienes memoria de sobra. Con la fracción en 0.25, el motor conserva cerca de un cuarto de la memoria de la GPU mientras el entrenador corre. En un GB10, el entrenador necesita esa misma memoria. [La sección 2.1](#s-pick-a-model-size) muestra qué poco espacio deja un modelo 4B.

```takeaways
- Conserva las configuraciones de offload por defecto hasta medir una razón para cambiarlas.
- Compara configuraciones de offload sobre los mismos números de paso. El tiempo de rollout sigue la longitud de respuesta.
- Mantén la fracción de memoria igual al probar una flag de offload.
```

Sources: capture/gpu/summary/miles-gb10-lab.json (runs.e3e-base-frac025, runs.e3f-no-offload-rollout-frac025, runs.e6a-base, runs.e3c-no-offload-rollout, runs.e3b-offload-kv, runs.e3d-no-offload-train); capture/gpu/summarize_miles.py; Miles torch_native actor sleep and wake_up at main 08752a12.