---
id: eval-at-step-zero-503
title: An eval that stopped the run before step 0
card: scenarios
kind: incident
level: 4
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review, system-design]
tags: [rl, evaluation, http-503, router, eval-fleet, miles]
minutes: 30
lessons: []
manuals: [miles-101#s-run-a-separate-eval-fleet, miles-101#s-add-a-watchdog, miles-101#s-survive-failures]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/miles-101/capture/gpu/out-gb10/tracker-eval-checks.txt
  - manuals/miles-101/sections/6-2-run-a-separate-eval-fleet.md
  - manuals/miles-101/sections/1-2-add-a-watchdog.md
---

## Situación

Un equipo de RL quiere una puntuación de accuracy en un set de matemáticas held-out durante sus corridas GRPO largas. Antes de tocar la ejecución larga, hacen lo correcto y añaden las opciones de eval a un smoke test de 2 pasos, con el intervalo setado a cada paso. El job se detiene antes de terminar el paso 0, con un error de Ray task desde el eval task después de miles de líneas HTTP 503. Lo corren de nuevo. Se detiene igual.

En la revisión, un ingeniero dice que el rollout engine murió, como en el incidente del engine muerto, y quiere que se ajuste el watchdog. Otro dice que el conjunto de prueba es demasiado grande para una GPU. El lead pide un diseño que ponga una puntuación de eval al lado de cada paso de la ejecución larga sin este riesgo, y pregunta qué prueban los dos intentos fallidos y qué no.

## Evidencia

- [dos intentos de eval en los engines de entrenamiento, ambos antes del paso 0](evidence/two-eval-tries.txt)
- [dos corridas de 2 pasos del mismo día sin eval, que llegaron al paso 0 y al paso 1](evidence/same-day-runs-without-eval.txt)
- [las flags que corren eval en los engines de entrenamiento](evidence/eval-command.txt)
- [cómo funciona eval en los engines de entrenamiento, y qué pasó en la GB10](evidence/what-the-manual-saw.txt)
- [los tres lugares donde eval puede correr, y los límites de la flota](evidence/three-places.txt)
- [qué es el router y qué significa un 503 desde él](evidence/router-and-503.txt)

## Preguntas

1. Compara este fallo con una ejecución cuyo engine murió. ¿Qué componente levantó el error, qué componente reintentó, y por qué este job se detuvo mientras que aquel se colgó por una hora?
2. La misma receta corrió dos veces ese día sin las opciones de eval. ¿Qué descartan esas dos ejecuciones?
3. Nombra lo que los dos intentos fallidos prueban sobre el router y el client de eval, y nombra lo único que no prueban.
4. ¿Qué componente en este layout respondió 503, y por qué el conteo de esas líneas no te dice la causa?
5. Expón los tres lugares donde eval puede correr, con el costo y el límite de cada uno, y elige uno para una ejecución larga en esta máquina.
6. Escribe el gate que pasa toda configuración de eval antes de unirse a una ejecución larga, y la señal que prueba que pasó.

## Recorrido

1. **Lee los dos intentos.** Ambos corrieron la receta de 2 pasos con `--eval-interval 1` y el archivo de test GSM8K. Ambos terminaron cero pasos. El primero escribió 5311 líneas de `503 Service Unavailable`, el segundo 4339, y cada uno terminó con `ray.exceptions.RayTaskError` levantado dentro de `RolloutExecutor.eval()`, desde un `HTTPStatusError`. El client de eval levantó en el status code. Este job no se colgó, falló y se detuvo. En la ejecución cuyo engine murió, el path de rollout de entrenamiento reintentó el mismo status por 63 minutos y nunca levantó. Dos paths, dos comportamientos sobre un mismo status code.
2. **Lee las ejecuciones sin eval.** Los tracker checks del mismo día corrieron la misma receta de 2 pasos, en la misma imagen y máquina, y loggearon `step 0` y `step 1`. Difieren de los intentos fallidos solo en las opciones de eval. Así que la receta, el arranque del engine y el trainer estaban saludables ese día. Las opciones de eval son el cambio que rompió el job.
3. **Lee lo que envía el eval.** El comando documentado configura el intervalo en pasos y nombra el test split que el launcher descarga. Con el intervalo en 1, el primer eval corrió de inmediato, y el registro del manual dice que envió las 1,319 preguntas de test y que el router respondió 503 a ellas. Esa es toda la ráfaga: un eval de 1,319 prompts, muchos rechazados, contado como 5311 y 4339 líneas de error.
4. **Separa lo probado de lo no probado.** El router es el servicio pequeño que reenvía cada solicitud de rollout a un engine, y 503 es lo que devuelve cuando ningún engine puede tomar la solicitud. Así que la evidencia prueba que, en el momento del eval, el router no tenía ningún engine que tomara esas solicitudes, y que el client de eval trata ese status como fatal. No prueba por qué el engine no estaba disponible en ese momento. El manual corrió esto dos veces y no encontró la causa. Un diseño que depende de que la causa se conozca no está disponible.
5. **Lee los tres lugares.** En los engines de entrenamiento, el valor predeterminado, la producción de rollout se detiene mientras corre el eval, los engines ya sostienen los pesos actuales, y en esta máquina el path falló dos veces. En una flota dedicada, `--eval-num-gpus N` toma N GPUs del job para eval y el entrenamiento nunca se detiene por ella, con `eval/lag_steps` diciendo qué tan tarde llega cada puntuación, pero la flota no se puede combinar con una función de eval de checkpoint y la tolerancia a fallos de rollout no funciona con ella. A través de tu propio servicio, `--eval-function-path` corre una función de eval de checkpoint, y el costo es solo la exportación del checkpoint.
6. **Coloca las dos propuestas.** El watchdog custodia una ejecución que nunca se detiene. Este job se detuvo solo, así que un watchdog no encuentra contenedor y sale. El tamaño del conjunto de prueba es una suposición sin medición detrás, porque el manual no aisló la causa, y la única forma de probar la suposición es el mismo smoke test de 2 pasos con un set más pequeño.

## Resolución

Los dos intentos prueban que eval en los engines de entrenamiento falla en esta máquina en el primer eval, ruidosamente y antes del paso 0, y que la causa está abierta. El equipo no debería añadir ese modo a una ejecución larga, y el smoke test hizo su trabajo al fallar primero. Para la ejecución larga en una GB10, corre eval a través de una función de eval de checkpoint con `--eval-function-path`, que solo cuesta la exportación del checkpoint y mantiene los engines de entrenamiento fuera del eval. Cuando haya una segunda GPU disponible, usa una flota dedicada con `--eval-num-gpus 1`, dale a sus engines su propia porción de memoria con `--eval-sglang-mem-fraction-static 0.9`, lee `eval/lag_steps`, y acepta que la tolerancia a fallos de rollout está apagada con ese layout.

El gate se queda: cada nueva configuración de eval corre primero en la receta de 2 pasos, con el intervalo en 1, y pasa solo cuando el registro muestra `step 0`, `step 1` y una puntuación de eval, sin `RayTaskError`. Mantén el watchdog para el caso de muerte de engine, que es un fallo diferente con una firma diferente.

## Desvíos

- "El engine murió, ajusta el watchdog." El job levantó y se detuvo dentro de su primer paso. El watchdog existe para el caso opuesto, un job que sigue enviando requests a un engine muerto y nunca falla.
- "Recorta el test set a unas pocas cientos de preguntas y arranca la corrida larga." La causa no se conoce, así que un set más pequeño es una suposición. Pruébalo en la receta de 2 pasos, y solo un pass gana un lugar en la ejecución larga.
- "Setea el intervalo en 10 para que eval corra menos seguido." El fallo pasó en el primer eval. Un intervalo más largo mueve el primer eval más tarde dentro de una ejecución larga, donde la misma detención cuesta el trabajo de cada paso anterior a él.
- "Usa la flota junto con la tolerancia a fallos de rollout." La tolerancia a fallos de rollout no funciona con una flota dedicada en esta versión. Elige una.
- "Eval en los engines de entrenamiento es gratis, porque ya sostienen los pesos." Detiene la producción de rollout durante todo el eval, y en esta máquina detuvo el job.

## Generaliza

Un smoke test que falla es un resultado, no una demora. Registra lo que el fallo prueba y lo que deja abierto, y diseña alrededor de la parte abierta en vez de suponer sobre ella. Cuando una dependencia responde el mismo error a dos clients, sabe cómo trata cada client ese error, porque un reintento convierte una caída en un hang y un raise lo convierte en una detención rápida. Mantén el trabajo que no debe detenerse, aquí el entrenamiento, en engines diferentes del trabajo que puede fallar, aquí el eval, y deja que cada nueva configuración gane su lugar a través del mismo test corto.

## Enseñado en

El manual de Miles expone los tres lugares para eval y registra los dos intentos fallidos en [la página del eval fleet](../../../manuals/miles-101/sections/6-2-run-a-separate-eval-fleet.md), define el router y el 503 en [la página del watchdog](../../../manuals/miles-101/sections/1-2-add-a-watchdog.md), y da los límites de tolerancia a fallos en [la página de failures](../../../manuals/miles-101/sections/6-3-survive-failures.md).