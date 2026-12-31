---
id: paired-difference-interval
title: Three models, fifty tasks, one leaderboard
card: evaluation
kind: design
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [system-design, design-review]
tags: [leaderboard, bootstrap, win-rate, paired-comparison]
minutes: 10
lessons: [phases/19-capstone-projects/74-leaderboard-aggregation, phases/11-llm-engineering/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/wilson-or-bootstrap]
updated: 2026-11-03
---

Corres tres modelos candidatos sobre las mismas cincuenta tareas y tienes que publicar un leaderboard con un ganador. Las medias son 0.78, 0.75 y 0.10. El segundo equipo dice que su modelo está empatado con el primero. Diseña la agregación y las estadísticas que lo zanja.

## Respuesta corta

Reporta una media con un intervalo bootstrap, un win rate, y un intervalo pareado sobre la diferencia para cada par de modelos. Remuestrea las tareas con reemplazo para obtener el intervalo de cada media. Para la afirmación de empate, bootstrap la diferencia por tarea entre los dos primeros modelos; si ese intervalo incluye cero, el leaderboard los muestra empatados.

## Respuesta completa

### La entrada

Un registro por modelo y tarea: id de modelo, id de tarea, nombre de la métrica, una puntuación en el rango unitario, y una categoría. El agregador rechaza cualquier score fuera del rango unitario, porque una tarea que reporta 0 a 100 dominaría la media en silencio. La normalización pertenece a la métrica, aguas arriba.

### Dos rankings

- **Score medio** es el titular. Es sensible a outliers y al desequilibrio de tareas.
- **Win rate** cuenta las tareas donde el modelo tiene el mejor score; un empate le da una victoria completa a cada modelo empatado. Es menos sensible a outliers y a la escala, y pierde la información de magnitud.

Reporta ambos. Ordena por media por defecto y conserva la columna de win rate.

### Los intervalos

Bootstrap sobre ids de tarea: remuestrea las cincuenta tareas con reemplazo, computa la media, repite, y toma el intervalo de percentil al nivel 0.05. Los helpers de nivel bajo usan 1000 remuestreos por defecto y los agregadores públicos 500. Para un par de modelos, bootstrap la diferencia por tarea y lee si el intervalo excluye cero. Esa es la prueba para la afirmación de empate, y es pareada porque ambos modelos corrieron las mismas tareas.

### Categorías y renderizado

Si cada tarea lleva una categoría, reporta una media por categoría. Un modelo que es bueno en general y débil en code se muestra allí y en ningún otro lugar. Renderiza una tabla ordenada por media con rank, modelo, media, intervalo a dos decimales, win rate y conteo de tareas.

### Lo que esto deja fuera

La ponderación de tareas; cada tarea cuenta igual. Y la independencia: diez ítems aritméticos que comparten un patrón de error no son cincuenta muestras independientes. Un bootstrap jerárquico que remuestrea familias de tareas, luego tareas, es el seguimiento.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué bootstrap sobre tareas y no sobre predicciones dentro de una tarea? Esperado: la unidad de replicación es la tarea; remuestrear dentro de una tarea subestima la varianza entre tareas.
- **Nivel 3:** ¿Cuándo el win rate ordena distinto que la media? Esperado: cuando un modelo gana muchas tareas por poco y pierde unas pocas por mucho; la media castiga las pérdidas grandes, el win rate cuenta las victorias.
- **Nivel 4:** Las tareas vienen en familias que comparten patrones de error. ¿Qué se rompe? Esperado: las tareas no son independientes, así que el intervalo es demasiado estrecho; remuestrea familias primero, luego tareas.
- **Nivel 4:** La métrica de una tarea retorna 0 a 100 en vez de 0 a 1. ¿Qué debería hacer el agregador? Esperado: rechazar la ejecución; un rescale silencioso escondería el bug, y la métrica debe retornar una fracción.

## Respuestas equivocadas

- "Dos medias con intervalos solapados están empatadas." La diferencia pareada es la prueba; los intervalos separados pueden solaparse mientras la diferencia excluye cero.
- "Ordena por win rate, es robusto." Pierde magnitud; un modelo que gana cada tarea por un pelo y pierde una de forma marcada parece perfecto. Reporta ambos.
- "Pondera las tareas por importancia ahora." El capstone cuenta cada tarea igual; agrega pesos solo con una razón documentada y mantén la tabla sin ponderar.

## Enseñado en

El [capstone de agregación de leaderboards](../../../phases/19-capstone-projects/74-leaderboard-aggregation/) construye la media, el win rate y los intervalos bootstrap, y la [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) explica por qué una comparación pareada decide.