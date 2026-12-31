---
id: read-a-benchmark-claim
title: Read a multi-agent benchmark claim before you believe it
card: multi-agent
kind: concept
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, ai-developer-relations-engineer]
rounds: [ml-breadth, screen]
tags: [benchmarks, contamination, baseline, cost-disclosure, topology]
minutes: 8
lessons: [phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks]
manuals: []
practice: []
cheatsheet: [agent-benchmarks, multi-agent]
related: [multi-agent/five-agents-and-a-vote]
updated: 2026-11-03
---

Un paper reporta que su sistema de coding multi-agent le gana a los agents únicos por un amplio margen en un benchmark conocido de ingeniería de software. Tu equipo quiere adoptar la arquitectura. ¿Qué preguntas antes de creer el número?

## Respuesta corta

Pregunta cuál benchmark y qué split, si el benchmark se lanzó después del cutoff de entrenamiento del modelo, cuál fue la referencia de comparación, cuántos trials se corrieron, cuántos tipos de tarea se cubrieron, y cuánto costó el resultado en tokens y wall-clock. El split importa más: los modelos frontier puntúan cerca de 23 por ciento en el split sin contaminación de ese benchmark contra más de 70 por ciento en el split viejo, así que un número sin su split no dice nada.

## Respuesta completa

### La lista de verificación

| Pregunta | Por qué importa |
|---|---|
| Cuál benchmark, qué split | El split más nuevo se construyó para resistir contaminación, y los scores difieren por un factor de tres entre splits |
| Contaminación | Un benchmark lanzado antes del cutoff del modelo puede haber filtrado al entrenamiento, así que la puntuación puede estar inflado |
| Baseline | Contra una referencia de agent único, aleatoria, y trabajo multi-agent previo, no contra una versión sin sintonizar del mismo sistema |
| Significancia | Número de trials y un intervalo de confianza, porque los modelos frontier tienen alta varianza y las ejecuciones únicas engañan |
| Diversidad de tareas | Una tarea o muchas, porque producción necesita generalización |
| Divulgación de costo | Tokens por tarea y wall-clock, porque un resultado fuerte a 20 veces el costo es una decisión de negocio |

### Lo que enseñan los otros benchmarks

La lección revisa cinco familias de benchmarks, y dos de ellas son advertencias. En un benchmark de coordinación multimodal con información asimétrica, los modelos frontier batallan por ganarle a una baseline aleatoria. En un benchmark médico con cuatro categorías de tarea, los sistemas multi-agent no dominaron a un modelo único en la mayoría de las categorías; la descomposición ayudó donde las subtareas eran separables y perjudicó donde el costo de coordinación excedió la ganancia de especialización. Un benchmark de topología encontró que el grafo es mejor para investigación, la cadena para coding paso a paso, la estrella para trabajo factual rápido, y un impuesto de coordinación pasado unos 4 agents; la planeación cognitiva agregó unos 3 por ciento de logro de milestones.

### Lo que puede significar el número del enunciado

Si es en el split sin contaminación, el scaffolding de agent-team ha producido un delta medible ahí, en el rango de 30 a 40 puntos, y ese es uno de los argumentos empíricos más fuertes a favor de la coordinación. Si es en el split viejo, el resultado ya no es evidencia de capacidad.

### Lo que ningún benchmark mide bien

La coordinación de horizonte largo a lo largo de días, la resiliencia a un agent malicioso, la deriva bajo despliegue, y el desempeño normalizado por costo. Para el eje que te importa, construye un benchmark interno desde tu distribución de producción, incluye una baseline aleatoria en cada comparación, reporta costo junto a precisión, y reconstrúelo trimestralmente.

## Seguimientos

- **Nivel 2:** ¿Por qué se compara un sistema de coordinación contra adivinación aleatoria? Esperado: si el sistema no le puede ganar a lo aleatorio por un amplio margen, la tarea puede estar mal planteada, como mostraron los resultados de coordinación multimodal.
- **Nivel 2:** ¿Qué mide el logro de milestones que no mide el éxito final? Esperado: el progreso parcial, así que se distingue un sistema que llega mayormente al final de uno que falla al inicio.
- **Nivel 3:** ¿Cómo compruebas la contaminación tú mismo? Esperado: compara la fecha de lanzamiento del benchmark con el cutoff de entrenamiento del modelo, y reserva una porción de tareas fuera de cualquier set de sintonización en tus propias evaluaciones.
- **Nivel 3:** La puntuación del paper se reporta sin una fuente primaria del vendor del modelo. ¿Cómo lo tratas? Esperado: como preliminar, y no tomas una decisión de producción sobre él hasta que una ejecución independiente lo reproduzca.

## Respuestas incorrectas

- "Un amplio margen en un benchmark conocido basta para adoptar." Sin el split, la referencia, los trials y el costo, el margen es un titular, no evidencia.
- "Multi-agent siempre ayuda en tareas de coding." Los resultados médico y multimodal muestran dominios donde no ayudó, y la ganancia de coding depende del split y del scaffolding.
- "Nuestro benchmark interno es menos riguroso que uno público." Un benchmark público informa, y solo uno interno refleja tu distribución de producción y tus restricciones de costo.

## Enseñado en

La [lección de benchmarks de evaluación y coordinación](../../../phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/) lista las cinco familias de benchmarks y el checklist de escrutinio.