---
id: grpo-groups-teach-nothing
title: A flat GRPO reward and the groups that teach nothing
card: post-training
kind: debug
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [grpo, dynamic-sampling, zero-variance, reward, miles]
minutes: 12
lessons: []
manuals: [miles-101#s-train-with-the-dapo-filter, miles-101#s-read-your-first-ten-steps, miles-101#s-train-math-on-gsm8k, miles-101#s-write-a-custom-reward, miles-101#s-read-the-run]
practice: [grpo-advantages]
cheatsheet: [miles-rl]
related: [post-training/rl-custom-reward-take-home, post-training/logprob-gap-at-step-zero]
updated: 2026-11-03
---

Una ejecución de GRPO entrena un modelo pequeño en matemáticas de primaria con una reward binaria. La reward por paso salta de un lado a otro, y la tendencia a lo largo de muchos pasos parece plana. El equipo quiere subir la tasa de aprendizaje. ¿Qué lees primero, y qué sospechas?

## Respuesta corta

Lee las estadísticas de los grupos antes de tocar la tasa de aprendizaje. GRPO puntúa cada respuesta contra la media de su grupo, así que un grupo donde todas las respuestas son correctas o todas son incorrectas tiene advantage cero para cada miembro y no enseña nada. En las ejecuciones del manual, 10 de los 32 grupos del primer paso tenían una reward para las 8 respuestas, y cerca de la mitad de los grupos lo hizo a lo largo de 12 pasos. Si la mayoría de los grupos son así, la señal es flaca, y el arreglo es el mix de prompts o el filtro de dynamic sampling, no un paso más grande.

## Respuesta completa

### Lee cinco números, no la reward

La reward de un paso se movió hasta 0.14 entre pasos en los primeros diez pasos de las ejecuciones del manual, y hasta 0.21 a lo largo de una ejecución larga, así que lee una media sobre cinco o más pasos. Al lado lee la longitud de las respuestas, la proporción de respuestas cortadas en el límite de longitud, la brecha de log-probabilidad entre el trainer y el engine, y el KL entre ellos. Una reward plana con una brecha plana y una longitud normal apunta a la señal, no a los kernels.

### Cuenta los grupos que no llevan advantage

La línea `perf` del rollout cuenta grupos con desviación estándar cero: `rollout/zero_std/count_1` para todos correctos y `rollout/zero_std/count_0` para todos incorrectos. En el primer paso de la referencia del manual, 7 grupos eran todos correctos y 3 todos incorrectos, 10 de 32. A lo largo de 12 pasos con una semilla, 191 de 384 grupos tenían una reward para cada respuesta, y 142 de esos eran todos correctos: prompts fáciles que el modelo ya resolvía.

### El filtro y su costo

El filtro de dynamic sampling descarta esos grupos y le pide al engine más prompts hasta que el paso tenga suficientes grupos con dispersión. Con lotes de 48 prompts para 32 grupos conservados, los pasos del manual descartaron de 16 a 48 grupos cada uno, mediana 36, y la mayoría de los grupos descartados eran todos correctos. El rollout tomó 1.5 veces más cuando bastó un lote extra y 2.8 veces cuando se necesitó un segundo lote. La suma de los doce tiempos de paso pasó de 60 minutos a 113.

### Lee la reward con el filtro activado

`rollout/raw_reward` ya no incluye los grupos descartados, así que compara `rollout/raw_reward_unfiltered` en su lugar. Incluso ese número sesgaba alto en la ejecución del manual, 0.686 contra 0.657, porque las respuestas más lentas y más largas se detuvieron antes de contar, y una respuesta cortada usualmente puntúa 0. Trata una ganancia dentro de la dispersión de tus semillas baseline como ruido.

### Qué haría una tasa de aprendizaje más alto

Un paso más grande sobre una señal flaca eleva la norma del gradiente y la varianza del update sin añadir información. La regla del manual para una norma de gradiente que crece paso tras paso es la opuesta: baja la tasa.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué un grupo con una reward da advantage cero? Esperado: GRPO resta la media del grupo y divide por la desviación estándar del grupo; rewards iguales dan un numerador cero para cada respuesta.
- **Nivel 2:** ¿Qué más hace que una reward de matemáticas puntúe 0 además de una respuesta incorrecta? Esperado: una respuesta cortada en el límite de longitud antes de su línea final; lee la proporción cortada al lado de la reward.
- **Nivel 3:** La ejecución con filtro muestra una reward media más alta que la referencia. ¿Cómo decides si aprendió más? Esperado: compara la reward sin filtrar, cuenta el sesgo de las respuestas largas detenidas, y corre una segunda semilla contra la dispersión de las semillas de la referencia.
- **Nivel 3:** Tu reward devuelve fracciones, y un grupo con rewards idénticas aún muestra advantages pequeños no cero. ¿Por qué? Esperado: el redondeo float32 de la media del grupo deja un residuo que la división por una desviación estándar cercana a cero explota; redondea las rewards a valores que un float32 sostiene exactamente.

## Respuestas incorrectas

- "Sube el learning rate; la reward está plana porque los pasos son pequeños." La señal es flaca porque muchos grupos no llevan advantage; un paso más grande amplifica ruido y eleva la norma del gradiente.
- "Samplea más respuestas por prompt para conseguir dispersión." En las ejecuciones del manual, 4, 8 y 16 respuestas por prompt dieron ganancias de reward dentro de un rango de una semilla, y más respuestas hicieron cada rollout más largo.
- "Lee la reward del último paso." Un paso se mueve hasta en una quinta parte de la escala; lee la media sobre cinco o más pasos.

## Enseñado en

La [sección 3.2 de Miles 101](../../../manuals/miles-101/sections/3-2-train-with-the-dapo-filter.md) mide los grupos descartados y el costo del filtro, la [sección 1.3](../../../manuals/miles-101/sections/1-3-read-your-first-ten-steps.md) cuenta los grupos que no enseñan nada, y la [sección 3.1](../../../manuals/miles-101/sections/3-1-train-math-on-gsm8k.md) compara tamaños de grupo.