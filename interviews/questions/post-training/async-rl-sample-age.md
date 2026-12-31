---
id: async-rl-sample-age
title: Design async RL rollout and control the sample age
card: post-training
kind: design
level: 4
roles: [inference-engineer]
rounds: [system-design]
tags: [async-rl, staleness, grpo, weight-update, miles]
minutes: 15
lessons: []
manuals: [miles-101#s-run-rollout-and-training-at-once, miles-101#s-read-the-run, miles-101#s-split-rollout-and-training, miles-101#s-the-correction-methods, miles-101#s-handle-long-responses, miles-101#s-run-a-separate-eval-fleet]
practice: []
cheatsheet: [miles-rl, async-disaggregated-inference]
related: [post-training/gap-remove-before-reweight]
updated: 2026-11-03
---

Mueves un job de RL de una GPU a un cluster donde los rollout engines y los trainers corren en dispositivos separados. El equipo quiere que generación y entrenamiento corran al mismo tiempo, para que ningún lado espere al otro. Diseña el setup async: qué perillas importan, qué falla nueva aparece, y qué vigilas en los registros.

## Respuesta corta

El entrenamiento async permite a los engines generar el siguiente batch mientras el trainer actualiza, al precio de muestras que vienen de pesos más antiguos. Existen dos modos: un paso adelante, donde cada muestra tiene como máximo una versión de pesos de antigüedad con el intervalo de update por defecto, y fully async, donde un worker sigue generando y el trainer vacía un buffer, de modo que la antigüedad depende de qué tan rápido el trainer lo vacía. Fija un límite a la antigüedad de las muestras, decide qué pasa con las solicitudes en marcha en cada update de pesos, y baja la tasa de aprendizaje a medida que permites muestras más antiguas. Vigila la versión de pesos de cada muestra, la proporción de muestras descartadas, el clip fraction, y la brecha entre los dos lados.

## Respuesta completa

### Por qué el async solo rinde en un layout separado

Con ambos lados en una GPU se turnan, y la generación se detiene durante toda la ventana de entrenamiento; el modo fully async colocalizado existe solo para aprender las settings. En dispositivos separados el trainer está ocioso durante el rollout y los engines están ociosos durante el entrenamiento a menos que los dos se solapen. El async elimina parte de esa espera.

### Las perillas

| Setting | Qué decide |
|---|---|
| `--update-weights-interval` | cuántos pasos corren entre updates de pesos hacia los engines |
| `--max-weight-staleness` | la versión de pesos más antigua de la que puede venir una muestra; sin fijar significa sin límite |
| `--async-unused-samples-handler` | descarta o reintenta una muestra demasiado antigua |
| `--async-max-concurrent-samples` | cuántas muestras generan los engines a la vez |
| `--pause-generation-mode` | qué pasa con las solicitudes en marcha en un update de pesos: abort, retract, o in place; retract es el valor predeterminado |

El tamaño de lote de over-sampling no tiene efecto en el modo fully async.

### La falla nueva: muestras staleness

Una muestra generada bajo pesos dos versiones más antiguos es off-policy para el trainer. La razón de probabilidad del trainer sobre la del engine ahora lleva una brecha que los kernels no causaron. Dos señales lo muestran. El clip fraction, `train/pg_clipfrac`, es 0 en una ejecución con un update de optimizer por rollout, porque la política que entrena es la que muestreó; un clip fraction mayor que 0 en tal run significa que las muestras no vinieron de los pesos actuales. La brecha de log-probabilidad crece con la antigüedad por la misma razón.

### La tasa de aprendizaje sigue a la antigüedad

Un estudio de GRPO asíncrono en modelos pequeños cambió los pasos entre updates de pesos y el learning rate juntos, y el learning rate estable más grande cayó en proporción a los pasos entre updates: el doble de pasos, cerca de la mitad de tasa. El manual no lo ha probado y lo ofrece como regla de partida. Cuando subas el intervalo de update o el límite de antigüedad, baja la tasa de aprendizaje por el mismo factor, y luego vigila la brecha y la reward.

### Qué vigilar

- Las estadísticas de versión de pesos en las métricas de rollout: qué tan antiguas son las muestras.
- La proporción de muestras descartadas o reintentadas. Una proporción alta significa que los engines trabajan para nada.
- `train/pg_clipfrac` y la brecha, leídas contra los rangos de tus ejecuciones sincrónicas.
- `perf/update_weights_time` contra el tiempo de paso. En un layout separado el update es una transferencia por la red, no una copia dentro de una GPU, y el método de transferencia es una elección por su cuenta.

### Correcciones para lo que queda

Un límite de antigüedad de muestras descarta las peores. Para el resto, la corrección de importance sampling truncado re-pesea cada token por la razón de las dos probabilidades con un techo. Remueve la staleness antes de re-pesarla.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el clip fraction es exactamente 0 en una ejecución sincrónica con un update por rollout? Esperado: la política en el trainer sigue siendo la política que produjo las muestras, así que cada razón es 1 y nada toca el rango de clip.
- **Nivel 4:** ¿Qué modo de pausa eliges, y qué cuesta el equivocado? Esperado: retract conserva el trabajo de las solicitudes en marcha y las continúa bajo pesos nuevos, lo que mezcla versiones de pesos dentro de una respuesta; abort tira el trabajo; in place cambia los pesos bajo una solicitud en marcha; el modo fully async rechaza algunos de estos, así que lee la ayuda del flag de tu versión.
- **Nivel 4:** Una respuesta parcial empezó bajo la versión 5 y terminó bajo la versión 7. ¿Dónde se ve eso? Esperado: en la brecha, porque parte de sus tokens vienen de pesos más antiguos que los que tiene el trainer; vigila la brecha después de activar el partial rollout o de subir el límite de staleness.
- **Nivel 4:** ¿Cómo encaja una flota de evaluación dedicada en este diseño? Esperado: carga snapshots de checkpoints y nunca toma parte en los updates de pesos de entrenamiento, así que su retraso se reporta en pasos; en la versión que leyó el manual no se combina con la tolerancia a fallos de rollout.

## Respuestas incorrectas

- "Corre fully async también en la GPU única; es el mismo código." Con una GPU los dos lados aún se turnan y la generación se detiene durante el entrenamiento, así que pagas el costo de staleness y no obtienes solapamiento.
- "Deja el límite de staleness sin fijar, para que no se desperdicie ninguna muestra." Sin fijar significa sin límite; las muestras muy antiguas tiran el update en la dirección equivocada, y la brecha crece sin una causa en los kernels.
- "Mantén el learning rate del run sincrónico." La tasa estable cae con la antigüedad de las muestras; sube el intervalo de update y bajas la tasa por cerca del mismo factor.

## Enseñado en

La [sección 4.1 de Miles 101](../../../manuals/miles-101/sections/4-1-run-rollout-and-training-at-once.md) lista los modos y settings async, la [sección 5.1](../../../manuals/miles-101/sections/5-1-read-the-run.md) lee el clip fraction como señal de staleness, y la [sección 6.1](../../../manuals/miles-101/sections/6-1-split-rollout-and-training.md) cubre el layout separado y la transferencia de pesos.