# Ejecuta rollout y entrenamiento al mismo tiempo

> El entrenamiento asíncrono deja que el rollout corra durante el entrenamiento, pero en una GPU las dos fases aún se esperan.

En un paso normal de Miles, corre el rollout, luego corre el entrenamiento, luego corre el rollout de nuevo. En muchas GPU, las GPU de rollout esperan mientras trabaja el entrenador, y el entrenador espera mientras trabajan las GPU de rollout. El entrenamiento async elimina parte de esa espera, y la paga con muestras de pesos más antiguos.

Al terminar esta sección puedes decidir si el entrenamiento async ayuda a tu layout, y qué configuraciones controlan el costo.

No hemos ejecutado entrenamiento async en nuestro GB10. Esta página viene del código fuente y la documentación de Miles.

## Dos modos async

Ambos modos empiezan desde `train_async.py` en vez de `train.py`:

| Modo | Cómo iniciarlo | Qué se solapa |
|---|---|---|
| Un paso adelante | `train_async.py` | el rollout del siguiente paso corre mientras el paso actual entrena |
| Fully async | `train_async.py --fully-async` | un worker mantiene la generación, y el entrenador toma grupos de un buffer |

En el primer modo, con el intervalo por defecto, cada muestra tiene como máximo una versión de pesos de antigüedad. En el modo fully async, la edad de una muestra depende de qué tan rápido el entrenador vacía el buffer.

## Qué da el async en una GPU

Con `--colocate`, el entrenador y el motor comparten la GPU. Miles permite la colocación solo con `--fully-async`, así que el modo de un paso adelante necesita GPU separadas. El modo fully async puede correr en una GPU con `--colocate`, pero solo con el entrenador Megatron, no el entrenador FSDP de este manual. La generación también se detiene durante toda la ventana de entrenamiento, así que las dos fases aún se turnan.

Así que en una GPU, el entrenamiento async no ahorra tiempo. Agrega el costo de las muestras antiguas sin dar solapamiento. Úsalo en una GPU solo para aprender sus configuraciones.

## Controla la edad de las muestras

En un layout con GPU de rollout separadas, estas configuraciones deciden qué tan antigua puede llegar a ser una muestra:

- `--update-weights-interval` define cuántos pasos corren entre actualizaciones de pesos al motor.
- `--max-weight-staleness` descarta las muestras más antiguas que esta cantidad de versiones de pesos. Sin definir significa sin límite.
- `--async-unused-samples-handler` decide qué pasa con una muestra descartada: `drop` o `retry`.
- `--async-max-concurrent-samples` limita el número de muestras que los motores generan a la vez.
- `--pause-generation-mode` decide qué pasa con las peticiones en curso durante una actualización de pesos: `abort`, `retract`, o `in_place`. El por defecto es `retract`. El modo fully async rechaza `abort`, y rechaza `in_place` con `--colocate`.

`--over-sampling-batch-size` no tiene efecto bajo `--fully-async`.

## Baja la learning rate a medida que las muestras envejecen

La edad de la muestra y la learning rate trabajan juntas. Un estudio de 2026 sobre GRPO async en modelos Llama de 1B y 3B parámetros cambió ambas. [Las fuentes](#s-ref-sources) lo listan como el estudio del colapso en GRPO asíncrono. La learning rate estable más grande cayó en proporción al número de pasos entre actualizaciones de pesos. El doble de pasos permitió cerca de la mitad de la learning rate.

No hemos probado esto. Úsalo como regla de partida. Al subir el intervalo o el límite de edad, baja la learning rate con el mismo factor. Luego vigila la brecha y el reward.

## Qué vigilar

- La versión de pesos de cada muestra. Las métricas de rollout reportan qué tan antiguas están las muestras.
- La porción de muestras descartadas o reintentadas. Una porción alta significa que el motor trabaja para nada.
- La brecha entre el entrenador y el motor, como en [la sección 5.2](#s-check-the-first-step). Las muestras más antiguas agregan una brecha que los kernels no causaron.

En nuestro único GB10, no podemos medir el solapamiento que da el entrenamiento async, porque no hay una segunda GPU con la que solapar.

```takeaways
- Usa entrenamiento async solo cuando el rollout y el entrenamiento corran en GPU diferentes.
- Pon un límite a la edad de las muestras, y baja la learning rate conforme envejezcan.
- En una GPU, usa el modo async solo para aprender sus configuraciones.
```

Sources: Miles fully async documentation, train_async.py, and async rollout arguments at main 08752a12; Scaling Laws for Collapse in Asynchronous GRPO, arXiv 2607.01083.