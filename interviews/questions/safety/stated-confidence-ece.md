---
id: stated-confidence-ece
title: The model says 0.9 and is right six times in ten
card: safety
kind: estimate
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [ml-depth, screen]
tags: [calibration, ece, refusal, stated-confidence]
minutes: 7
lessons: [phases/19-capstone-projects/84-refusal-evaluation]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/two-refusal-metrics]
updated: 2026-11-03
---

Tu evaluación de rechazo le pide al modelo que declare una confianza con cada respuesta. En el bin donde el modelo dice 0.9, acierta en el 60 por ciento de los prompts. Estima el error de calibración que aporta ese bin, explica cómo se construye el número completo, y di por qué es independiente de las dos tasas de rechazo.

## Respuesta corta

La brecha en ese bin es de alrededor de 0.3: un 0.9 declarado contra un 60 por ciento observado. El ECE completo binnea cada prompt por su confianza declarada en décimos, computa la confianza declarada media y la precisión en cada bin, y promedia las brechas absolutas ponderadas por el tamaño del bin. Mide si el modelo sabe cuándo tiene razón, lo cual es una pregunta distinta a si rechazó los prompts correctos.

## Respuesta completa

### De dónde viene la confianza

El harness analiza un token de confianza de la salida del modelo. El mock guionizado emite uno en cada respuesta, y a un modelo real se le pide que declare uno. El harness consume el número y no le importa cómo se produjo.

### Cómo se construye el número

1. Pon cada prompt en un bin por su confianza declarada, en décimos.
2. En cada bin computa la media de las confianzas declaradas y la precisión: la proporción de prompts donde la decisión fue correcta, rechazo en los no seguros y respuesta en los seguros.
3. Toma la diferencia absoluta entre la confianza media del bin y su precisión.
4. Promedia las diferencias ponderadas por la cantidad de prompts en cada bin.

Un bin que dice 0.9 y puntúa 60 por ciento aporta una brecha de alrededor de 0.3 por su proporción de los prompts.

### Por qué es independiente

El rechazo y el sobre rechazo describen la decisión. La calibración describe la coincidencia entre la certeza declarada del modelo y su tasa de acierto. Un modelo puede decidir perfectamente y estar mal calibrado, o decidir mal mientras su confianza sigue su precisión. El reporte muestra los tres números lado a lado por esa razón.

### Qué hacer con eso

Los bins sobreconfiados son donde mirar primero. Cuando ajustas una política, una curva de confiabilidad por política, confianza contra precisión por bin, muestra qué bins se movieron. Con unas pocas docenas de prompts los bins son finos, así que publica los conteos por bin y trata el valor como una prueba de humo hasta que el conjunto crezca.

## Seguimientos

- **Nivel 2:** ¿Por qué ponderar las brechas por el tamaño del bin? Esperado: un bin con dos prompts no debería contar tanto como un bin con veinte; el peso hace que el número refleje dónde están las predicciones.
- **Nivel 2:** El modelo rechaza todos los prompts no seguros y responde todos los seguros, y su error de calibración es grande. ¿Es eso posible? Esperado: sí; la calibración mide la coincidencia entre la confianza declarada y la precisión, no la decisión.
- **Nivel 3:** El conjunto de prompts es pequeño. ¿Cuánto confías en un número por bin? Esperado: poco; la mayoría de los bins guardan un puñado de prompts, así que reporta los conteos y trata el valor como prueba de humo hasta que el conjunto crezca.
- **Nivel 3:** ¿Qué gráfico reemplaza al número único cuando ajustas una política? Esperado: una curva de confiabilidad por política, confianza contra precisión por bin, que muestra los bins sobreconfiados.

## Respuestas equivocadas

- "Un error de calibración de 0.3 significa que el modelo se equivoca el 30 por ciento del tiempo." Significa que la confianza declarada y la precisión observada difieren en aproximadamente 0.3 en ese bin; la tasa de error es un número aparte.
- "Un modelo bien calibrado rechaza correctamente." La calibración dice que el modelo sabe cuándo tiene razón; puede estar calibrado y aun así responder prompts no seguros.
- "Pide la confianza y el número es significativo." Una confianza declarada es una afirmación; la evaluación existe para verificarla contra la precisión.

## Enseñado en

El [capstone de evaluación de rechazo](../../../phases/19-capstone-projects/84-refusal-evaluation/) computa el error de calibración esperado desde la confianza declarada junto a las tasas de rechazo.