## Por qué el resultado es exacto

El softmax no cambia cuando restas una constante de cada score de una fila. El paso mantiene $l$ y $a$ relativos al máximo actual. Cuando el máximo cambia de $m$ a $m'$, el factor $e^{m - m'}$ mueve cada término anterior a la nueva referencia. Después del último bloque, $l$ es el denominador exacto del softmax relativo al máximo final, y $a / l$ es la salida exacta. La única diferencia con la atención estándar es el orden de las sumas en punto flotante.

## Por qué es rápido

La matriz completa de scores tiene $T_q T_k$ entradas. En una GPU no cabe en la memoria rápida on-chip, así que la atención estándar la escribe en memoria lenta y la vuelve a leer. La forma tiled mantiene un bloque de scores en el chip a la vez. La memoria de los scores baja de $O(T^2)$ a $O(T)$, y el kernel lee la memoria lenta mucho menos a menudo. El paper llama a esto IO awareness.

## El log-sum-exp

El kernel también guarda $m + \log l$ para cada fila. El backward lo usa para calcular el softmax de nuevo, bloque por bloque, en lugar de una matriz de probabilidades almacenada.

## Una diferencia con el paper

La primera versión del paper mantiene la salida dividida por $l$ después de cada bloque. La segunda versión mantiene el acumulador sin escalar y divide una sola vez al final, como hiciste aquí. Esta forma usa menos operaciones. Ambas formas dan el mismo resultado.

## Hacia dónde va esto

La lección del KV cache ejecuta el mismo loop con una query a la vez. Paged attention lee los bloques de keys y values desde páginas de memoria que no están juntas.