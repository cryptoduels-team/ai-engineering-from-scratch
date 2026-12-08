---
id: peeking-at-an-ab-test
title: Stopping an experiment on the first good morning
card: production-mlops
kind: tradeoff
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, system-design]
tags: [ab-testing, sequential-testing, multiple-comparisons, cuped]
minutes: 12
lessons: [phases/17-infrastructure-and-production/21-ab-testing-llm-features]
manuals: []
practice: []
cheatsheet: [progressive-delivery]
related: [production-mlops/evals-or-ab-test, production-mlops/split-ratio-mismatch]
updated: 2026-11-03
---

Un product manager lee el dashboard del experimento cada mañana y quiere terminar el test en el primer día en que la variante parezca significativa. Otros veinte experimentos corren este trimestre bajo el mismo plan. ¿Qué tiene de malo, y qué le ofreces en cambio?

## Respuesta corta

Un test de muestra fija supone una sola mirada a un tamaño de muestra escogido de antemano. Mirar cada día y parar en el primer resultado significativo le da al ruido muchas oportunidades de cruzar la línea, así que la tasa de falsos positivos sube. Ofrece un test secuencial, que se mantiene válido bajo miradas repetidas y aún permite una parada temprana ante un ganador claro. A través de muchos experimentos, corrige por comparaciones múltiples, y reduce la varianza con datos pre-experimento para que cada test necesite menos samples.

## Respuesta completa

### El problema del peeking

El análisis A/B clásico supone que el tamaño de muestra está fijo antes del test. Cada mirada extra es otro test, y una parada en la primera mirada significativa selecciona el ruido. El plan del manager no está mal porque mire seguido. Está mal porque decide sobre un procedimiento que no fue construido para decisiones repetidas.

### Testing secuencial

Los procedimientos secuenciales always-valid, como el mixture sequential probability ratio test y las confidence sequences, controlan la tasa de falsos positivos bajo miradas repetidas. Puedes revisar a diario y parar temprano ante un ganador claro, y la tasa de error se queda en lo que fijaste. El simulador de la lección muestra las fronteras fija y secuencial lado a lado.

### Veinte experimentos

Con 95 por ciento de confianza, 20 experimentos producen cerca de un falso positivo por azar. Existen dos correcciones. Bonferroni divide la tasa de error por el número de tests, lo que es estricto. Benjamini-Hochberg controla la tasa de falsos descubrimientos y es menos conservadora. Elige por el costo de un lanzamiento falso contra el costo de perder una ganancia real.

### Reducción de varianza

CUPED regresa hacia afuera la varianza que explican los datos pre-experimento. La lección da una reducción típica de 30 a 70 por ciento, lo que eleva el tamaño de muestra efectivo sin costo en tráfico. Esa es la manera honesta de acortar un test.

### Dos verificaciones más

Una verificación de sample ratio mismatch atrapa una asignación rota antes de que leas cualquier resultado. El no-determinismo en la salida del modelo baja el tamaño de muestra efectivo, así que la lección multiplica la muestra requerida por unos 1.3 a 1.5.

## Preguntas de seguimiento

- **Nivel 3:** ¿Bonferroni o Benjamini-Hochberg para el trimestre? Esperado: Bonferroni cuando cualquier lanzamiento falso sea costoso, Benjamini-Hochberg cuando aceptes una porción controlada de falsos descubrimientos a cambio de potencia.
- **Nivel 3:** ¿Qué necesita CUPED, y qué da? Esperado: necesita una métrica del pre-período por unidad, y da una estimación más tensa con el mismo tráfico.
- **Nivel 4:** Un modelo nuevo necesita una muestra más grande que la que permite el trimestre. ¿Qué cambias? Esperado: escoge una métrica primaria con menor varianza, aplica CUPED, o extiende el test. No lo acortes parando temprano bajo un procedimiento de muestra fija.

## Respuestas incorrectas

- "Parar temprano está bien cuando el p-value es pequeño." Bajo un test de muestra fija, un p-value pequeño el primer día es en parte ruido seleccionado. Solo un procedimiento secuencial mantiene esa parada válida.
- "Corre todos los tests al 95 por ciento y envía los ganadores." Cerca de un ganador es un falso positivo por azar. Corrige por comparaciones múltiples.
- "Un test más largo siempre es más confiable." Más largo ayuda solo si la asignación es sound. Revisa el sample ratio primero.

## Enseñado en

La [lección de A/B testing](../../../phases/17-infrastructure-and-production/21-ab-testing-llm-features/) cubre tests secuenciales, CUPED, verificaciones SRM y correcciones por comparaciones múltiples.