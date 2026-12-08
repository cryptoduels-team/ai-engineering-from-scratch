## Por qué la expansión es rápida

El bucle calcula $N \cdot M$ diferencias de longitud $D$ en Python. La expansión mueve todo ese trabajo a un solo producto matricial `A @ B.T`. Un producto matricial se ejecuta en código compilado optimizado. Para unos pocos cientos de puntos, suele ser 100 veces más rápido que el bucle.

## La trampa numérica

La expansión resta dos números grandes para obtener uno pequeño. Cuando $a$ y $b$ son iguales y están lejos del origen, $\|a\|^2 + \|b\|^2$ y $2 a \cdot b$ son ambos grandes y casi iguales. El error de redondeo en los últimos dígitos puede dar un resultado por debajo de 0. La raíz cuadrada de ese valor es NaN, y un solo NaN puede romper una ejecución completa de k-means. El recorte en 0 elimina el problema. Cuando necesites distancias pequeñas muy exactas, calcula $a - b$ directamente para los pares cercanos.

## La regla del cero

El coseno de un vector de ceros no tiene valor definido, porque su dirección no está definida. La lección devuelve 0.0 en ese caso. Esta regla da "no hay similitud" y mantiene la matriz finita.

## Hacia dónde va esto

La misma matriz es el paso de asignación de k-means y el paso de búsqueda de los k vecinos más cercanos. La búsqueda de embeddings en las lecciones de retrieval usa la matriz de coseno. Cuando normalizas todas las filas primero, la matriz de coseno es solo `A @ B.T`.