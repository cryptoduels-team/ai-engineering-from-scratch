# Conoce qué arregla la inferencia determinista

> La inferencia determinista hace que el motor se repita a sí mismo, y no hace que el motor concuerde con el entrenador.

Activamos la inferencia determinista para cerrar la brecha entre el entrenador y el motor. La brecha no se movió. Lo que cambió fue que dos ejecuciones con la misma semilla dieron ahora el mismo rollout en el paso 0.

Al terminar esta sección puedes decidir cuándo la inferencia determinista vale su costo.

**Nuestro resultado:** con y sin inferencia determinista, la brecha mediana se mantuvo entre 0.0151 y 0.0153. Dos ejecuciones deterministas repitieron exactamente el rollout del paso 0.

## Activarla

Agrega la flag del motor y un attention backend que la soporte a la ejecución de [la sección 1.1](#s-run-grpo-on-one-gpu), ambos por `MILES_EXTRA_ARGS`:

```bash
-e MILES_EXTRA_ARGS="--sglang-enable-deterministic-inference --sglang-attention-backend triton"
```

El lanzador también lee `MILES_SGLANG_ATTENTION`, pero solo en modo true on-policy con `MILES_TRUE_ON_POLICY=1`. En una ejecución normal, esa variable no cambia nada.

En nuestro GB10, tanto `triton` como `flashinfer` iniciaron con la flag. El motor también cambia su sampler, y el log lo dice:

```listing
title: el motor cambia su sampler para el modo determinista
source: capture/gpu/out-gb10/deterministic-sampler.log
lang: text
note: Una línea del run con Triton y una del run con FlashInfer.
---
[2026-10-21 13:45:36] Sampling backend is set to pytorch for deterministic inference.
[2026-10-21 14:55:18] Sampling backend is set to pytorch for deterministic inference.
```

## La brecha se queda igual

Ejecutamos cuatro ejecuciones de 12 pasos con la semilla 1 en Qwen3-0.6B:

| Run | Brecha mediana | Brecha en el paso 0 |
|---|---|---|
| Motor por defecto | 0.01526 | 0.015271 |
| Determinista, Triton | 0.01518 | 0.015404 |
| Determinista, FlashInfer | 0.01520 | 0.015320 |
| Determinista, Triton, segunda ejecución | 0.01515 | 0.015404 |

**Medimos** la misma brecha con y sin inferencia determinista. Las cuatro medianas están a menos de 0.0002 entre sí.

Esto señala a los kernels como la causa: los dos lados calculan con kernels distintos. La inferencia determinista hace que el motor dé el mismo resultado para la misma entrada, sea cual sea el lote a su alrededor. No hace que el motor calcule como el entrenador.

## El primer paso se repite

Las dos ejecuciones con Triton dieron la misma brecha en el paso 0, hasta seis decimales: 0.015404. Desde el paso 1 se separaron.

El motor se repitió a sí mismo, y el entrenador con alta probabilidad no. Estas ejecuciones no activaron el modo determinista del entrenador, así que los pesos después de la primera actualización pueden diferir entre las ejecuciones. No lo hemos probado con las flags del entrenador activas.

Así que usa la inferencia determinista cuando necesites repetir un experimento, por ejemplo para probar una función de reward sobre las mismas muestras. No la uses para bajar la brecha.

```figure
id: fig-4-5
kind: chart
title: La inferencia determinista se repite, y la brecha se queda
claim: Los dos runs deterministas con Triton dieron la misma brecha en el paso 0, y los cuatro runs mantuvieron una brecha cerca de 0.015.
caption: La brecha de logprob por paso para cuatro runs de 12 pasos con la semilla 1.
```

## El costo

Los kernels deterministas son más lentos. Cuatro pasos no tuvieron pausa del guard de calor en las cuatro ejecuciones: los pasos 0, 1, 4 y 10. En esos cuatro pasos, el rollout mediano tomó 56.5 s con el motor por defecto. Los 59.1 s de [la sección 5.3](#s-repeat-a-run) son la misma ejecución por defecto sobre sus 6 pasos limpios. Tomó 79.1 a 82.0 s en las tres ejecuciones deterministas, con respuestas de longitud casi igual.

Eso es un 40 a 45 por ciento más de tiempo de rollout. Es una sola ejecución de cada configuración en una GPU bajo pausas de calor. Trátalo como un resultado sin confirmar. Mide el costo en tu propia GPU antes de dejar la flag activa para una ejecución larga.

```takeaways
- Usa la inferencia determinista para repetir un experimento.
- No uses la inferencia determinista para cerrar la brecha con el entrenador.
- Mide el costo de rollout en tu GPU antes de un run largo.
```

Sources: capture/gpu/miles_grpo.py; capture/gpu/summary/miles-gb10-lab.json (runs.e6a-base, runs.e6b-det-triton, runs.e6c-det-flashinfer, runs.e6d-det-triton-repeat, median_unpaused); capture/gpu/out-gb10/deterministic-sampler.log; capture/gpu/out-gb10/engine-settings.txt; capture/gpu/out-gb10/unpaused-timing.txt.