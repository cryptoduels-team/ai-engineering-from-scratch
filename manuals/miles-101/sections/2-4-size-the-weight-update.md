# Dimensiona la actualización de pesos

> En una GPU la actualización de pesos es un costo pequeño y fijo, así que no es el paso que debes ajustar primero.

Después de cada fase de entrenamiento, el entrenador copia sus nuevos pesos dentro del motor de rollout. En una GPU esta copia se queda dentro de la GPU, y toma menos de un segundo para los modelos que ejecutamos.

Al terminar esta sección puedes medir la actualización de pesos y decidir si importa para tu ejecución.

**Nuestro resultado:** la actualización de pesos tomó 0.64 s para Qwen3-0.6B y 0.91 s para Qwen3-1.7B. Eso es menos de un uno por ciento de un paso.

## Lee el tiempo de actualización

Cada paso registra `perf/update_weights_time` en segundos. Léelo junto a `perf/step_time`. Ejecutamos 4 pasos cortos para dos tamaños de modelo, con respuestas cortadas en 256 tokens:

| Modelo | Actualización de pesos, 4 pasos | Trainer offload, pasos 2 y 3 | Trainer onload, pasos 2 y 3 |
|---|---|---|---|
| Qwen3-0.6B | 0.63 a 0.66 s | 1.08 a 1.20 s | 0.77 a 0.86 s |
| Qwen3-1.7B | 0.89 a 0.95 s | 2.63 a 3.20 s | 1.42 a 1.45 s |

Los pasos 0 y 1 son pasos de calentamiento. En estas ejecuciones de 4 pasos, su trainer offload tomó hasta 4.1 s para 0.6B y 11.8 s para 1.7B. La tabla los deja fuera.

**Trainer offload:** el tiempo que toma al entrenador mover sus pesos y el estado del optimizer a memoria del host después de entrenar. Se registra como `perf/sleep_time`. **Trainer onload:** el tiempo que toma moverlos de vuelta antes de las siguientes log probabilidades, registrado como `perf/wake_up_time`.

El modelo más grande es unas 2.8 veces más grande, y su actualización tomó unas 1.4 veces más. El trainer offload y el onload crecieron más rápido que la actualización. Una razón probable: la actualización envía solo los pesos. El offload también mueve los gradientes y el estado del optimizer.

Las respuestas cortas cortaron casi toda respuesta, así que el reward en estas ejecuciones se quedó cerca de 0. Estas ejecuciones miden la copia, no el entrenamiento.

```figure
id: fig-2-4
kind: chart
title: A un modelo más grande le cuesta más offload que update
claim: De 0.6B a 1.7B, la actualización de pesos creció 1.4 veces, y el trainer offload creció 2.6 veces.
caption: Segundos promedio de los pasos 2 y 3, después de dos pasos de calentamiento, para cada modelo.
```

## Compárala con el paso

En nuestra ejecución de 48 pasos con Qwen3-0.6B, un paso completo tomó 152.6 s en la mediana, y la actualización tomó 0.64 s. Eso es menos de medio uno por ciento del paso. El modelo 1.7B dio una porción similar.

Así que ajusta primero el rollout y la fase de entrenamiento. Vuelve a la actualización solo cuando pase unos pocos por ciento del paso.

## Cambia el tamaño del bucket solo con una razón

El entrenador envía los pesos en buckets. `--update-weight-buffer-size` define el tamaño del bucket en bytes. Nuestras ejecuciones usaron 536870912, que son 512 MiB.

Un bucket más grande significa menos transferencias y un pico de memoria más alto durante la actualización. En una GPU, con actualizaciones bajo un segundo, lo dejamos en 512 MiB.

```takeaways
- Lee perf/update_weights_time junto a perf/step_time para cada tamaño de modelo.
- Ajusta el rollout y la fase de entrenamiento antes que la actualización de pesos.
- Vigila también el trainer offload y el onload, porque crecieron más rápido que la actualización.
```

Sources: capture/gpu/summary/miles-gb10-lab.json (runs.e4-0.6b, runs.e4-1.7b, runs.plain-48); capture/gpu/miles_grpo.py.