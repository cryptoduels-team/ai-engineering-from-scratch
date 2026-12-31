---
name: gradient-accumulation
description: Entrena con un lote efectivo más grande que la memoria del dispositivo escalando las pérdidas del microlote y dando un paso del optimizador por ventana.
version: 1.0.0
phase: 19
lesson: 46
tags: [training, batch-size, distributed, scaling]
---

## Cuándo usarlo

El lote efectivo es la palanca que suaviza el gradiente y lo alinea con el planificador de tasa de aprendizaje. Cuando no puedes pagarlo en una sola pasada hacia adelante, esta es la receta.

## Receta

1. Elige `micro_batch` como el tamaño más grande que cabe en memoria y satura el acelerador.
2. Elige `effective_batch` a partir del planificador de tasa de aprendizaje.
3. Define `accum_steps = effective_batch // (micro_batch * world_size)` y verifica que la división sea exacta.
4. Por cada microlote: `loss = criterion(model(x), y) / accum_steps; loss.backward()`.
5. En los microlotes que no son el último, entra en `model.no_sync()` para omitir el all-reduce de gradientes en DDP.
6. Tras el último microlote, ejecuta `optimizer.step()` una vez. Pon los gradientes a cero antes de la siguiente ventana.
7. El estado del optimizador avanza una vez por lote efectivo; el planificador de tasa de aprendizaje avanza una vez por lote efectivo.

## Registro

Emite un pequeño registro JSON por cada paso efectivo con `samples_per_sec`, `median_step_ms`, `sync_calls`, `accum_steps` y `effective_batch`. Sin esto, el compromiso de costo es invisible.

## Modos de fallo

- Olvidar el escalado `/ accum_steps`: los gradientes se multiplican por N.
- Dar un paso a mitad de ventana: los parámetros se desvían.
- Sincronizar en cada microlote: quedas limitado por la red sin ganancia estadística.
- Mezclar esto con la desescalada de precisión mixta: escala solo la pérdida sin escalar.
