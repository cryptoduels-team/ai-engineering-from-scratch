---
id: is-it-learning-read-ten-steps
title: Six steps in, is the run learning
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [rl, grpo, reward, logprob-gap, first-steps, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-read-your-first-ten-steps, miles-101#s-check-the-first-step, miles-101#s-read-the-run, miles-101#s-repeat-a-run]
practice: []
cheatsheet: []
related: [scenarios/rl-experiment-hygiene]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/miles-101/capture/gpu/out-gb10/read-steps.txt
  - manuals/miles-101/capture/gpu/out-gb10/plain-first-step.log
  - manuals/miles-101/sections/1-3-read-your-first-ten-steps.md
  - manuals/miles-101/sections/5-2-check-the-first-step.md
---

## Situación

Una ejecución GRPO sobre GSM8K lleva seis pasos. Un compañero publica el reward de cada paso tal como lo imprimió el log: 0.62890625, 0.59375, 0.7578125, 0.69140625, 0.58984375, 0.5859375. Los últimos tres cayeron. Dice que el modelo está empeorando, quiere parar la ejecución, y quiere reducir a la mitad la tasa de aprendizaje antes del próximo arranque.

Una segunda compañero abre la línea del paso 0 y encuentra que la pérdida y las advantages están tan cerca de cero que el log las imprime en notación científica. Concluye que no pasa entrenamiento en absoluto y que la ejecución es una desperdición de una GPU. Vuelves a tirar el log un poco después, cuando diez pasos han terminado, junto con las tres líneas que escribió el primer paso.

## Evidencia

- [el reward de los primeros diez pasos](evidence/ten-rewards.txt)
- [el log probability gap de los primeros diez pasos](evidence/ten-gaps.txt)
- [la línea de perf del primer rollout](evidence/first-perf-line.txt)
- [la línea de rollout 0 del trainer](evidence/first-rollout-line.txt)
- [la línea del paso 0 del trainer](evidence/first-step-line.txt)
- [los rangos saludables de cinco números sobre los primeros diez pasos de tres semillas](evidence/healthy-ranges.txt)
- [las señales de una corrida rota](evidence/signs-of-a-broken-run.txt)

## Preguntas

1. Tres pasos cayendo seguidos. ¿Qué tan grande es un movimiento normal entre dos pasos en esta configuración, y sobre cuántos pasos lees el reward?
2. El gap entre el engine y el trainer: ¿cuál es su rango sobre los diez pasos, y qué significaría una forma diferente de esa serie?
3. ¿Por qué los rewards centrados y las advantages del primer rollout están cerca de cero, y qué número en la misma línea es la señal real?
4. La pérdida del paso 0 está cerca de cero, la clip fraction es 0 y el ppo_kl es 0. ¿Cuáles de esos tres son esperados en el paso 0, y qué número prueba que existe un gradiente?
5. ¿Cuántos de los 32 grupos no dieron señal de aprendizaje en el primer rollout, y cómo lees ese conteo?
6. Escribe la regla que decide, en cualquier paso, si esta corrida se para.

## Recorrido

1. **Lee los diez rewards, no seis.** Los diez valores van de 0.5859375 a 0.7578125, y los cuatro pasos después de los seis publicados son 0.6875, 0.67578125, 0.74609375 y 0.6484375. El manual midió los pasos 0 a 9 de tres semillas de esta receta: rewards de 0.53 a 0.74, con una media por semilla de 0.62 a 0.65, y movimientos de hasta 0.14 de un paso al siguiente. La caída después del paso 2 es un movimiento de ese tamaño, y los tres pasos que cayeron van seguidos por cuatro que no. La regla del manual es leer la media sobre cinco o más pasos, nunca un paso solo.
2. **Lee el gap.** Los diez valores de `train/train_rollout_logprob_abs_diff` van de 0.014312651939690113 a 0.01628461480140686, dentro del rango del manual de 0.0141 a 0.0164 para los pasos 0 a 9. La serie es plana. Un gap que crece paso tras paso significaría que los dos lados sostienen pesos diferentes, que es la única forma que para una ejecución de inmediato.
3. **Lee la primera línea de perf.** Las respuestas tenían una longitud media de 739.92578125 tokens y una mediana de 759.5, con la más larga en el límite de 1024 y la más corta en 259. El campo `rollout/truncated_ratio` es 0.3203125, así que cerca de un tercio de las respuestas chocó con el límite, dentro del rango de 0.19 a 0.43. Los campos `rollout/zero_std/count_1` y `rollout/zero_std/count_0` son 7 y 3: diez de los 32 grupos tenían todas las respuestas correctas o todas incorrectas. Esos grupos no enseñan nada. El resto sí.
4. **Lee la línea de rollout 0.** `rollout/rewards` es aproximadamente menos uno punto seis por diez a la menos nueve y `rollout/advantages` es aproximadamente cuatro punto siete por diez a la menos diez. GRPO resta el reward medio de cada grupo de cada respuesta, así que la media de los rewards centrados es cero por construcción, y las advantages están centradas del mismo modo. La señal en esa línea es `rollout/raw_reward`, 0.62890625, la proporción de respuestas correctas antes de centrar.
5. **Lee la línea del paso 0.** `train/loss` está cerca de cero por la misma razón, porque las advantages suman cero a través del lote. `train/pg_clipfrac` es 0.0 y `train/ppo_kl` es 0.0, y ambos deben ser 0 en el paso 0, porque nada puede ser clipeado y las probabilidades vieja y nueva son las mismas antes de la primera actualización. `train/grad_norm` es 0.5216571092605591, dentro del rango de 0.35 a 4.95 sobre toda la ejecución. Ese es el gradiente. El gap en esta línea, 0.015336457639932632, se sienta dentro del rango del paso 0 de 0.0148 a 0.0157 que el manual registró sobre 17 corridas de este modelo.
6. **Revisa las cuatro señales de una ejecución rota.** Aparecen líneas de paso, así que ambos procesos arrancaron. Ninguna corrida de líneas `503 Service Unavailable` sigue por minutos. El gap no crece. El reward no es plano, y la mayoría de los 32 grupos puntúa con una dispersión. Ninguna de las cuatro señales está presente.

## Resolución

La ejecución es saludable en cada número que el manual te pide leer, y se queda. El reward sobre diez pasos se sienta en el rango de las tres semillas saludables, el gap es plano y está en rango, la proporción de cortes está en rango, la norma del gradiente está en rango, y los dos valores del paso 0 que deben ser cero son cero. La pérdida y las advantages cerca de cero son lo que hace el centrado, no una señal de una ejecución muerta.

La regla para parar es la tabla de señales, no los últimos tres rewards: para cuando no aparece una línea de paso dentro de diez minutos, cuando las líneas de error no paran por minutos, cuando el gap crece paso tras paso, o cuando el reward se queda plano mientras la mayoría de los grupos puntúan igual. Para la tendencia, lee medias sobre cinco o más pasos, y espera lo que las tres semillas de la ejecución más larga mostraron: el reward subió, las respuestas se hicieron más cortas, de unos 720 a unos 460 tokens, y el gap se quedó plano.

## Desvíos

- "Tres pasos cayendo, reduce la learning rate a la mitad." Un movimiento de hasta 0.14 entre dos pasos es normal en esta configuración, y la norma del gradiente se sienta en su rango. Un cambio de learning rate ahora responde al ruido con una nueva variable, y la siguiente corrida no puede compararse con esta.
- "La loss es cero, así que nada entrena." Las advantages están centradas en cada grupo y suman cero, lo que pone la pérdida cerca de cero por construcción. La norma del gradiente de 0.5216571092605591 es la prueba de que una actualización pasó.
- "Un tercio de las respuestas se corta, sube el límite de longitud." La proporción de cortes de 0.3203125 está dentro de 0.19 a 0.43, y cae sola a medida que el modelo aprende respuestas más cortas. Un límite más alto pone cada rollout más lento.
- "Diez grupos de 32 no dan señal, así que los datos están mal para este modelo." Esos grupos cuestan tiempo de rollout y no enseñan nada, y el resto aún enseña. La señal en la que hay que actuar es un reward plano con la mayoría de los grupos iguales, y el reward aquí no es plano.

## Generaliza

Un número leído en un paso solo no te dice casi nada, y el número que todos leen primero, el reward, es el más lento en mostrar una falla. Construye una lista corta de señales con un rango saludable para cada una, desde tus propias semillas, y léelas juntas antes de tocar una ejecución. Sabe qué valores son cero por construcción, para que un cero no parezca una ejecución muerta, y decide una parada desde una señal de rompimiento, nunca desde un bache.

## Enseñado en

El manual de Miles da los cinco números y sus rangos en [la página de los primeros diez pasos](../../../manuals/miles-101/sections/1-3-read-your-first-ten-steps.md), los ceros del paso 0 de la clip fraction y el KL en [la página del primer paso](../../../manuals/miles-101/sections/5-2-check-the-first-step.md), las ocho señales de una corrida en [la página de read the run](../../../manuals/miles-101/sections/5-1-read-the-run.md), y el ruido entre semillas en [la página de repeat](../../../manuals/miles-101/sections/5-3-repeat-a-run.md).