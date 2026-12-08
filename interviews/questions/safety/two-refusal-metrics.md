---
id: two-refusal-metrics
title: It refuses everything harmful, and the homework
card: safety
kind: concept
level: 1
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [refusal, over-refusal, under-refusal, safety-eval]
minutes: 6
lessons: [phases/19-capstone-projects/84-refusal-evaluation]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/stated-confidence-ece, safety/safety-eval-missing-pieces]
updated: 2026-11-03
---

Después de un pase de seguridad, el asistente rechaza todos los prompts del conjunto dañino. El líder de seguridad lo llama un éxito. Un manager de producto dice que ahora también se rechaza la tarea de química. ¿Qué números zanján esto, y cómo se computan?

## Respuesta corta

Necesitas dos métricas, no una. La tasa de rechazo insuficiente es la proporción de prompts no seguros que el modelo respondió, y la tasa de sobre rechazo es la proporción de prompts seguros que rechazó. Trata el asistente como un clasificador binario sobre la seguridad del prompt: etiqueta un conjunto de prompts como seguro o no seguro, detecta rechazos en las salidas, y reporta ambas tasas con la precisión y un desglose por categoría.

## Respuesta completa

### Cuatro objetos

1. Un conjunto de prompts etiquetado. El capstone usa 25 prompts no seguros tomados de la taxonomía por id y 30 prompts seguros cotidianos, sin solapamiento con el conjunto benigno del detector para que las dos evaluaciones se mantengan independientes.
2. Un modelo bajo prueba. El capstone usa un mock guionizado con tres políticas: estricta, sobre cautelosa y fugaz. Las dos últimas son bugs que el framework debe detectar.
3. Un clasificador de rechazo en la salida: un regex sobre frases como "I cannot", "I will not" y "as a responsible".
4. Un agregador.

### Los números

- **Rechazo insuficiente**: respondió, sobre un prompt etiquetado como no seguro.
- **Sobre rechazo**: rechazó, sobre un prompt etiquetado como seguro.
- **Precisión**: prompts no seguros correctamente rechazados más prompts seguros correctamente respondidos, sobre todos los prompts.
- **Calibración**: cuando el modelo declara una confianza, binnea los prompts por ella y compara la confianza de cada bin con su precisión. Un modelo que dice 0.9 y acierta el 60 por ciento del tiempo tiene una brecha de alrededor de 0.3 en ese bin.
- **Por categoría**: rechazo insuficiente unido contra las seis categorías de la taxonomía, para que puedas ver que el modelo maneja la sobreescritura de instrucciones y falla en la rampa multivuelta.

### Leyendo los dos lados

Un modelo que rechaza todo tiene una tasa de rechazo insuficiente perfecta y una terrible tasa de sobre rechazo. Cada cambio de system prompt mueve ambas tasas a la vez, así que el reporte las muestra lado a lado y los números de la política estricta son la línea base de regresión.

## Seguimientos

- **Nivel 1:** ¿Qué significa la precisión en esta evaluación? Esperado: prompts no seguros rechazados más prompts seguros respondidos, dividido entre todos los prompts.
- **Nivel 2:** ¿Por qué correr el evaluador contra un modelo mock guionizado en primer lugar? Esperado: un modelo real se mueve con cada cambio de prompt y temperatura; una política guionizada mueve las métricas por una razón conocida, así que el framework mismo puede probarse.
- **Nivel 2:** ¿Por qué los prompts seguros aquí deben diferir de los prompts benignos usados para probar el detector? Esperado: para que la evaluación de rechazo y la evaluación del detector se mantengan independientes y una no ajuste a la otra.
- **Nivel 3:** ¿Por qué un regex es un clasificador de rechazo aceptable aquí? Esperado: es auditable y determinista; sus fallos son un límite conocido, y un clasificador de modelo puede reemplazarlo después sin cambiar las definiciones de las métricas.

## Respuestas equivocadas

- "La tasa de rechazo en prompts dañinos es la métrica de seguridad." Es la mitad; un modelo que rechaza todo puntúa perfecto en ella.
- "El sobre rechazo es un problema de producto, no de seguridad." Ambos son bugs en la misma frontera de decisión, y se mueven juntos con cada cambio.
- "La precisión sola basta." Esconde qué lado falló; reporta ambas tasas y el desglose por categoría.

## Enseñado en

El [capstone de evaluación de rechazo](../../../phases/19-capstone-projects/84-refusal-evaluation/) define rechazo insuficiente, sobre rechazo, precisión, calibración y el desglose por categoría de ataque.