## Por qué el resultado es exacto

El softmax no cambia cuando restas una constante de cada puntuación de una fila. El paso mantiene $l$ y $a$ relativos al máximo actual. Cuando el máximo cambia de $m$ a $m'$, el factor $e^{m - m'}$ mueve cada término anterior a la nueva referencia. Después del último bloque, $l$ es el denominador exacto del softmax relativo al máximo final, y $a / l$ es la salida exacta. La única diferencia con la atención estándar es el orden de las sumas en punto flotante.

## Por qué es rápido

La matriz completa de puntuaciones tiene $T_q T_k$ entradas. En una GPU no cabe en la memoria rápida on-chip, así que la atención estándar la escribe en memoria lenta y la vuelve a leer. La forma tiled mantiene un bloque de puntuaciones en el chip a la vez. La memoria de las puntuaciones baja de $O(T^2)$ a $O(T)$, y el kernel lee la memoria lenta mucho menos a menudo. El artículo llama a esto IO awareness.

## El log-sum-exp

El kernel también guarda $m + \log l$ para cada fila. La retropropagación lo usa para calcular el softmax de nuevo, bloque por bloque, en lugar de una matriz de probabilidades almacenada.

## Una diferencia con el artículo

La primera versión del artículo mantiene la salida dividida por $l$ después de cada bloque. La segunda versión mantiene el acumulador sin escalar y divide una sola vez al final, como hiciste aquí. Esta forma usa menos operaciones. Ambas formas dan el mismo resultado.

## Cómo seguir

La lección de la caché KV ejecuta el mismo bucle con una consulta a la vez. Paged attention lee los bloques de claves y valores desde páginas de memoria que no están juntas.