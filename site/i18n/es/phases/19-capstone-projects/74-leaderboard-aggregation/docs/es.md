# Agregación de leaderboards

> Las puntuaciones por tarea son fáciles. Los rankings por modelo entre tareas heterogéneas son más difíciles. La significación estadística sobre un leaderboard de mil predicciones es la parte que todos omiten. Esta lección no la omite.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fundamentos de la Fase 19 Track B, lecciones 70, 71, 73
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Agregar las puntuaciones por tarea de varios modelos y varias tareas en una fila ordenada por modelo.
- Normalizar las puntuaciones heterogéneas para que las tasas de aprobación y los valores BLEU no influyan en exceso sobre el agregado.
- Clasificar los modelos por media y por tasa de victorias, y explicar cuándo cada una es el resumen adecuado.
- Calcular intervalos de confianza por bootstrap sobre la media de puntuación por modelo y sobre las diferencias por pares.
- Generar el leaderboard como informe JSON y como tabla markdown que el runner de la lección 75 pueda pegar en un comentario de CI.

```figure
ci-leaderboard-ci
```

## La forma de la entrada

El agregador consume una lista de registros `EvalRun`:

```python
@dataclass
class EvalRun:
    model_id: str
    task_id: str
    metric_name: str
    score: float          # en [0, 1]
    category: str
```

El runner de la lección 75 emite un registro por cada par `(model, task)`. Al agregador no le importa cómo se produjo la puntuación. Espera que la normalización ya se haya realizado: cada puntuación está en `[0, 1]`.

## La salida

Se generan tres tablas:

```mermaid
flowchart LR
    A[lista de EvalRun] --> B[pivote por tarea modelo x tarea]
    B --> C[media por modelo]
    B --> D[tasa de victoria por modelo]
    C --> E[IC bootstrap de la media]
    D --> F[IC pareado de la diferencia]
    E --> G[filas de la tabla de posiciones]
    F --> G
    G --> H[JSON + tabla markdown]
```

La fila del leaderboard contiene: `model_id`, `mean_score`, `mean_ci_lo`, `mean_ci_hi`, `win_rate`, `tasks_completed` y un mapa opcional `categories` para la media por categoría.

## Normalización

Si una tarea puntúa en `[0, 1]` y otra en `[0, 100]`, la segunda domina silenciosamente la media. El agregador valida que cada puntuación de entrada esté en `[0, 1]` y rechaza la ejecución en caso contrario. La corrección vive aguas arriba: la métrica ya debería devolver una fracción. Las lecciones 71 a 73 hacen cumplir ese contrato.

## Media y tasa de victorias

Los dos esquemas de clasificación sirven a objetivos distintos.

La media de puntuación es el promedio de las puntuaciones por tarea de un modelo. Es la cifra principal que los leaderboards reportan. Es sensible a los valores atípicos y al desequilibrio entre tareas.

La tasa de victorias cuenta con qué frecuencia un modelo supera a todos los demás modelos en la misma tarea. En cada tarea, gana el modelo con la puntuación más alta (un empate otorga una victoria completa a cada modelo empatado). La tasa de victorias es igual a las victorias divididas por el número de tareas en las que el modelo tiene puntuación. Es menos sensible a los valores atípicos y a las diferencias de escala, pero pierde información.

```python
def win_rate(model_id, runs_by_task, all_models):
    wins, total = 0, 0
    for task_id, runs in runs_by_task.items():
        scores = {r.model_id: r.score for r in runs if r.model_id in all_models}
        if model_id not in scores:
            continue
        total += 1
        best = max(scores.values())
        if scores[model_id] >= best:
            wins += 1
    return wins / total if total else 0.0
```

El harness reporta ambas. El runner de la lección 75 clasifica por media por defecto; la columna markdown de la tasa de victorias está ahí mismo por si el usuario la prefiere.

## Intervalos de confianza por bootstrap

Las medias por modelo vienen acompañadas de un intervalo de confianza estimado mediante remuestreo bootstrap sobre las tareas. Remuestreamos los identificadores de tarea con reemplazo, calculamos la media sobre el conjunto remuestreado, repetimos `B` veces y tomamos el intervalo percentil al nivel `alpha`.

```mermaid
flowchart TD
    A[puntuaciones por tarea para el modelo M] --> B[bucle B veces]
    B --> C[muestrear N tareas con reemplazo]
    C --> D[media de las puntuaciones muestreadas]
    D --> E[registrar media bootstrap]
    E --> B
    E --> F[ordenar B medias]
    F --> G[tomar percentiles alpha/2 y 1 - alpha/2]
    G --> H[IC bajo, IC alto]
```

Para las comparaciones por pares hacemos bootstrap sobre la diferencia por tarea `score_A - score_B`, tomamos el intervalo percentil y lo reportamos. El usuario comprueba si el intervalo excluye el cero. Si lo excluye, la diferencia es significativa al nivel alpha. Si no lo excluye, el leaderboard trata los modelos como empatados.

Los helpers de bajo nivel (`bootstrap_mean_ci`, `bootstrap_pairwise_diff`) usan `B=1000` por defecto; los agregadores públicos (`aggregate`, `pairwise_diffs`) usan `b=500` por defecto para que la demo y las pruebas sigan siendo rápidas. El alpha por defecto es 0.05. La lección mantiene el bootstrap con numpy puro, sin scipy.

## Categorías

Si `EvalRun.category` está activado, el agregador también reporta la media por categoría. Es la columna presente en cada leaderboard que dice `math`, `reasoning`, `code`, `safety`. Permite al runner detectar si un modelo es bueno en general pero débil en código, información que la media principal oculta.

## Renderizado en markdown

El leaderboard se renderiza como una tabla markdown:

```text
| Rank | Model | Mean | 95% CI | Win rate | Tasks |
|------|-------|------|--------|----------|-------|
| 1    | gpt   | 0.78 | 0.74-0.82 | 0.62 | 50 |
| 2    | claude| 0.75 | 0.71-0.79 | 0.34 | 50 |
| 3    | random| 0.10 | 0.07-0.13 | 0.04 | 50 |
```

La tabla se ordena por la media de puntuación. El intervalo de confianza se renderiza con dos decimales. Los identificadores de modelo largos se truncan a veinte caracteres.

## Lo que esta lección no hace

No ejecuta modelos. No llama a la capa de métricas. No implementa ECE adaptativa ni otras variantes de calibración; eso corresponde a la lección 73. No implementa ponderación de tareas. Aquí todas las tareas cuentan lo mismo. Los leaderboards de producción ponderan las tareas; dejamos ese gancho abierto mediante el campo `weight` pero lo ignoramos en el agregador. Añade la ponderación en una lección posterior si la necesitas.

## Cómo leer el código

`main.py` define `EvalRun`, `LeaderboardRow`, `aggregate`, `bootstrap_mean_ci`, `bootstrap_pairwise_diff` y `render_markdown`. La demo construye una batería sintética de tres modelos y doce tareas, agrega y muestra por pantalla el leaderboard más la tabla de diferencias por pares. Las pruebas en `code/tests/test_leaderboard.py` fijan el comportamiento del bootstrap, del renderizado markdown, de los casos límite de la tasa de victorias y de la entrada vacía.

Lee `main.py` de arriba a abajo. Primero viene la forma de los datos (EvalRun, LeaderboardRow), después el agregador, a continuación el bootstrap y al final el renderizado. Cada función tiene un contrato bien delimitado.

## Para ir más allá

Los intervalos por modelo no están emparejados, pero las comparaciones entre modelos deberían serlo. Si los modelos A y B ejecutaron ambos las mismas cien tareas, la prueba apropiada es el bootstrap emparejado sobre las diferencias tarea a tarea, que `bootstrap_pairwise_diff` ya implementa. Más allá de eso, se necesita un bootstrap jerárquico que respete las familias de tareas (los problemas de matemáticas no son independientes entre sí; un patrón de error aritmético afecta a diez de ellos). Eso queda para una lección posterior. El punto de esta lección es dejar bien puesto ese suelo para que la evaluación reporte un número que puedas defender.