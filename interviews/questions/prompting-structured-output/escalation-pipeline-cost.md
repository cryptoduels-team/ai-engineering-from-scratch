---
id: escalation-pipeline-cost
title: Make each reasoning stage earn its cost
card: prompting-structured-output
kind: tradeoff
level: 4
roles: [applied-ai-engineer, agentic-ai-engineer]
rounds: [system-design, ml-depth]
tags: [self-consistency, tree-of-thought, cost, latency, escalation]
minutes: 15
lessons: [phases/11-llm-engineering/02-few-shot-cot]
manuals: []
practice: []
cheatsheet: [prompt-engineering]
related: [prompting-structured-output/self-consistency-at-temperature-zero, prompting-structured-output/cot-when-it-hurts]
updated: 2026-11-03
---

Un equipo corre cada pregunta por el pipeline de escalación completo de la lección: una cadena determinista, luego cinco cadenas sampleadas con un voto, luego una búsqueda en árbol cuando el voto es débil. La latencia y el costo son ahora la queja principal. Como staff engineer, ¿cómo reestructuras el pipeline, y qué mides para defender la nueva shape?

## Respuesta corta

Haz que el pipeline gane cada etapa. La mayoría de las preguntas debería terminar en la etapa barata, así que arranca el voto en el mínimo de tres samples y ámploialo solo ante desacuerdo, y reserva la búsqueda en árbol, que cuesta hasta 39 llamadas con un branching factor de 3 y una profundidad de 3, para las preguntas donde el voto falla. Mide la precisión contra el costo por pregunta de cada etapa en un set reservado, y reporta la porción de preguntas que cada etapa resuelve.

## Respuesta completa

### Qué hace el pipeline de la lección

La cadena determinista corre una vez. El voto corre cinco samples a temperatura 0.7 y acepta cuando 4 de 5 coinciden, una confianza de 0.8, y la mayoría calza con la respuesta determinista. Cualquier otra cosa va a la búsqueda en árbol, donde cada nodo es una llamada al modelo.

### Dónde se va el dinero

| Etapa | Llamadas | Overhead de tokens |
|---|---|---|
| Una cadena few-shot | 1 | 300 a 600 tokens |
| Voto sobre cinco cadenas | 5 | cinco veces los tokens |
| Búsqueda en árbol | 10 a 40 o más | 10 a 40 veces los tokens |
| Un modelo de razonamiento | 1 | oculto, 2 a 10 veces interno |

Corrido en cada pregunta, el voto solo multiplica la factura por cinco, y la búsqueda en árbol es ilimitada en la cola.

### La reestructura

1. **Dirige por tarea primero.** El recall simple y la clasificación de paso único reciben una llamada zero-shot simple; la cadena y el voto son para problemas multi-paso.
2. **Vota pequeño, ámplialo ante la duda.** Tres samples es el mínimo para un voto significativo y cinco captura la mayor parte del beneficio; empieza en tres y añade samples solo cuando los tres discrepan.
3. **Acota el árbol.** Consérvalo para problemas con un espacio de búsqueda grande pero evaluables, fija un presupuesto de llamadas por pregunta, y reporta con qué frecuencia se golpea el presupuesto.
4. **Prueba un modelo de razonamiento como drop-in.** Corre la cadena internamente y subsume el voto en muchas tareas; su costo oculto pertenece a la misma curva que las otras etapas.

### Qué lo defiende

- La curva de precisión contra tokens totales de un sweep de N sobre 1, 3, 5, 7 y 10 en un set reservado, con la rodilla marcada.
- La porción de preguntas resueltas en cada etapa, y la precisión de cada etapa sobre las preguntas que resolvió.
- La porción de preguntas que solo la búsqueda en árbol acierta, contra su porción de la factura.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué cuesta la búsqueda en árbol con los valores predeterminados de la lección? Esperado: cada nodo es una llamada al modelo, así que un branching factor de 3 y una profundidad de 3 significa hasta 39 llamadas.
- **Nivel 4:** ¿Dónde encaja un modelo de razonamiento en la nueva shape? Esperado: como drop-in de la cadena y el voto en muchas tareas, una llamada con razonamiento interno oculto a 2 a 10 veces los tokens, comparado en la misma curva de precisión contra costo.
- **Nivel 4:** ¿Cómo escoges el tamaño del voto? Esperado: haz un sweep de N sobre 1, 3, 5, 7 y 10 en un set reservado y plotea la precisión contra los tokens totales; la lección pone la rodilla cerca de 5 y el voto mínimo significativo en 3.
- **Nivel 4:** ¿Qué número solo justifica mantener la búsqueda en árbol en absoluto? Esperado: la porción de preguntas que solo la búsqueda en árbol acierta, contra su porción de la factura; si esa porción es cercana a cero, corta la etapa.

## Respuestas incorrectas

- "Corre la búsqueda en árbol sobre todo para la mejor precisión." Cuesta 10 a 40 llamadas o más por pregunta, y la lección la conserva para espacios de búsqueda grandes y evaluables.
- "Suelta el voto y mantén una cadena a temperatura cero." Una cadena es barata pero no lleva señal de confianza; la porción de voto es lo que te dice cuándo parar o escalar.
- "Fija la puerta de confianza en 1.0 para estar seguro." Entonces cualquier desacuerdo único dispara la búsqueda en árbol; la lección acepta 4 de 5.

## Enseñado en

La lección de [few-shot y chain-of-thought](../../../phases/11-llm-engineering/02-few-shot-cot/) construye el pipeline de escalación y da el costo de cada técnica.