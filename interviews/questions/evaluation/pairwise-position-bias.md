---
id: pairwise-position-bias
title: The winner changed when you swapped the order
card: evaluation
kind: debug
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [llm-as-judge, pairwise, position-bias, win-rate]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks, phases/11-llm-engineering/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/judge-calibration-before-trust]
updated: 2026-11-03
---

Comparas dos versiones de prompt mostrando a un modelo judge ambas salidas y preguntando cuál es mejor. La versión B gana el 70 por ciento de los pares. Luego intercambias las dos salidas y la versión A gana la mayoría. ¿Qué salió mal, y cómo corres la comparación?

## Respuesta corta

El evaluador tiene sesgo de posición: prefiere la opción que lee primero. Tu primera ejecución midió el orden, no el prompt. Puntúa cada par en ambos órdenes, cuenta una victoria solo cuando la misma versión gana dos veces, y trata las decisiones divididas como empates. Luego reporta el win rate con un intervalo de confianza.

## Respuesta completa

### Por qué pareado en absoluto

Un evaluador pareado nunca tiene que decidir si una salida es un 3 o un 4 en una escala. Solo elige un ganador, así que evita el problema de calibración de la escala de un calificador único. Eso lo hace la herramienta correcta para un test head to head de dos versiones de prompt.

### El sesgo

Los evaluadores prefieren la primera opción presentada. La regla de la lección es corta: siempre aleatoriza el orden y corre ambos. Un orden te da un número sobre el layout del prompt.

### El protocolo

1. Para cada entrada, puntúa el par en ambos órdenes.
2. Una versión gana el par solo cuando gana en ambos órdenes.
3. Un par que voltea con el orden es un empate.
4. Reporta el win rate y su intervalo de confianza. Un win rate cerca de medio significa que el evaluador no puede separar las versiones.

También revisa la longitud. Si la versión B es más larga, el evaluador puede premiar la verbosidad. Normaliza por longitud o declara en la rúbrica que la longitud no cuenta, y mira si la preferencia sobrevive.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué una comparación pareada evita los problemas de calibración de la rúbrica? Esperado: el evaluador solo elige un ganador y nunca coloca una salida en una escala numérica.
- **Nivel 2:** La versión B también es más larga. ¿Qué más controlas? Esperado: el sesgo de verbosidad; normaliza por longitud o exclúyela en la rúbrica, luego revisa si la preferencia permanece.
- **Nivel 3:** Después de ambos órdenes, el 40 por ciento de los pares voltea con el orden. ¿Qué te dice eso? Esperado: el evaluador no puede distinguir las versiones en esos pares; cuéntalos como empates y espera un win rate cerca de medio.
- **Nivel 3:** ¿Cuántos pares hacen real un win rate del 55 por ciento? Esperado: bastantes para que el intervalo excluya medio; usa un intervalo Wilson o bootstrap, y espera necesitar cientos de pares.

## Respuestas equivocadas

- "El judge es aleatorio, así que usa otro judge." El sesgo de posición es sistemático, no aleatorio; otro judge lo tiene también, y el protocolo es la corrección.
- "Pon siempre el baseline primero." Eso arregla el sesgo en una dirección y lo esconde; corre ambos órdenes.
- "La comparación pareada es solo para evaluadores humanos." Los evaluadores hacen pareado bien una vez que el orden está aleatorizado y ambos órdenes se puntúan.

## Enseñado en

La [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) nombra el sesgo de posición y la regla de ambos órdenes, y la [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) explica por qué la comparación pareada evita la calibración de escala.