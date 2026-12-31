---
id: self-consistency-at-temperature-zero
title: Five votes, one path, five times the bill
card: prompting-structured-output
kind: debug
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, ml-depth]
tags: [self-consistency, temperature, chain-of-thought, cost]
minutes: 8
lessons: [phases/11-llm-engineering/02-few-shot-cot]
manuals: []
practice: []
cheatsheet: [prompt-engineering]
related: [prompting-structured-output/cot-when-it-hurts, prompting-structured-output/escalation-pipeline-cost]
updated: 2026-11-03
---

Un asistente de matemáticas muestrea cinco paths de razonamiento por pregunta y toma un voto de mayoría. La precisión no se movió comparada con un path solo, y la factura es cinco veces más alta. El equipo fijó la temperatura en cero para reproducibilidad. ¿Qué pasó, y qué revisas además antes de mantener el voto?

## Respuesta corta

A temperatura cero los samples deberían ser idénticos, y solo un serving stack no-determinista los hace diferir un poco, así que los cinco paths son cerca de un path counteado cinco veces y el voto cambia casi nada. La lección muestrea a 0.7 para que los paths difieran lo suficiente para que sus errores se cancelen. Luego revisa que la respuesta final salga en un formato fijo, porque sin una línea como "The answer is" seguida del número los votos no se pueden comparar, y revisa que la precisión del path solo se sitúe en el rango donde un voto ayuda, cerca de 60 a 85 por ciento.

## Respuesta completa

### Qué necesita el voto

Self-consistency funciona porque una cadena simple puede contener un error de razonamiento mientras cadenas independientes rara vez cometen el mismo. La independencia viene del sampleo. El solver de la lección corre el mismo prompt N veces a temperatura 0.7, extrae el número final de cada uno, y toma el más común. La porción de voto es la confianza.

### Dónde está el lift

En los experimentos originales sobre un modelo de 540B, el voto movió la puntuación de matemáticas de nivel escolar de 56.5 por ciento para una cadena a 74.4 por ciento con 40 samples. Sobre un modelo que ya puntúa 97 por ciento, el voto añade cerca de un punto. La técnica paga más cuando la precisión de cadena simple está entre 60 y 85 por ciento: los errores son frecuentes pero no sistemáticos.

### Cuántos samples

Cinco samples capturan la mayor parte del beneficio. Tres es el mínimo para un voto significativo. Más allá de diez los retornos disminuyen, y cada sample es una llamada completa. Los modelos de razonamiento hacen su propio sampleo interno, así que el voto añade poco allí.

### La restricción de formato

El system prompt pide la respuesta final en la última línea en una forma fija. Sin ella el extractor no tiene nada que comparar, y un voto sobre texto libre es ruido.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué 0.7 y no algo mucho más alto? Esperado: suficiente aleatoriedad para paths diversos y no tanta que el modelo produzca disparate.
- **Nivel 2:** ¿Cómo se comparan las cinco respuestas? Esperado: el prompt fuerza una última línea en una forma fija y el código extrae el número de ella; sin eso, el voto no tiene nada que countear.
- **Nivel 3:** ¿Cuándo vale el voto cinco veces el costo? Esperado: cuando la precisión de cadena simple está en el rango de 60 a 85 por ciento; sobre un modelo en 97 por ciento el lift es de cerca de un punto.
- **Nivel 3:** ¿Cómo convierte la lección el voto en una decisión? Esperado: la porción de voto es una confianza; con 4 de 5 en acuerdo, una confianza de 0.8, y un match con la respuesta determinista, acepta; de otro modo escala a una búsqueda en árbol.

## Respuestas incorrectas

- "La temperatura cero hace el voto más confiable." Hace los samples iguales o casi iguales, así que no hay voto real.
- "Usa cuarenta samples como el paper." Cinco captura la mayor parte del beneficio y más de diez muestra retornos decrecientes; cuarenta multiplica el costo por poca ganancia.
- "El voto arregla un error sistemático." Si la mayoría de los paths cometen el mismo error, la mayoría está equivocada con alta confianza; el voto cancela solo errores independientes.

## Enseñado en

La lección de [few-shot y chain-of-thought](../../../phases/11-llm-engineering/02-few-shot-cot/) construye el solver de self-consistency, fija la temperatura y la restricción de formato, y da los conteos de samples.