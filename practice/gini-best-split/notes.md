## Por qué la impureza ponderada

Una partición debe hacer que todo el nodo sea más puro, no solo un hijo. Un hijo con 1 ejemplo siempre es puro. Sin los pesos, una partición que separa un ejemplo se ve muy buena. Los pesos $n_L / n$ y $n_R / n$ le dan a cada hijo una proporción de la puntuación que coincide con su tamaño. Minimizar la impureza ponderada equivale a maximizar la ganancia de información de la lección, porque la impureza del padre es la misma para cada candidato.

## Por qué los puntos medios

Cualquier umbral entre dos valores vecinos da la misma partición de los datos de entrenamiento. El punto medio es la elección más segura para datos nuevos, porque tiene la misma distancia a ambos lados. Un umbral en un valor de los datos también funciona en los datos de entrenamiento, pero desplaza la frontera junto a uno de los puntos.

## Por qué una regla de desempate

Los empates son comunes. Las etiquetas son discretas, así que muchas particiones dan los mismos conteos. Sin una regla fija, dos árboles correctos pueden diferir solo en el orden del bucle. La tolerancia de `1e-12` evita que el error de redondeo rompa un empate en una dirección aleatoria.

## Costo y hacia dónde va esto

Esta búsqueda cuesta $O(d \cdot m \cdot n)$ para $m$ valores únicos. Las bibliotecas ordenan cada característica una vez y actualizan los conteos de clase a medida que se mueve el umbral, lo que da $O(d \cdot n \log n)$. Los bosques aleatorios ejecutan la misma búsqueda sobre un subconjunto aleatorio de las características en cada nodo. Los árboles potenciados por gradiente usan el mismo bucle con una puntuación diferente.