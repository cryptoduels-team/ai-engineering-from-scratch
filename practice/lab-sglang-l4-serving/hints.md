## Pista 1

Convierte `ys` a un arreglo de NumPy en coma flotante. El corte `values[1:]` conserva cada valor nuevo y el corte `values[:-1]` conserva el valor anterior a él.

## Pista 2

En `saturation_point`, el paso `i` va de `xs[i]` a `xs[i + 1]`. Cuando ese paso tiene una ganancia baja, el nivel útil es `xs[i]`, no `xs[i + 1]`.

## Pista 3

Usa `column(rows, key)` de `support.py` para obtener una lista por cada métrica. Para las filas `MIXED`, lee `row["median_ttft_ms"]["median"]` para el valor y pasa el diccionario interno completo a `ranges_overlap`.

## Pista 4

La pregunta del SLO usa el TTFT p99, no el TTFT mediano. El goodput cuenta las peticiones que cumplen el SLO, así que su mejor nivel puede ser más alto que el nivel donde el p99 todavía cumple el SLO.