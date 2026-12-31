## Por qué funciona

Cada gradiente es un producto de derivadas locales. El paso de retropropagación calcula el gradiente de una capa y luego lo reutiliza para la capa de abajo. El costo del paso de retropropagación es más o menos el mismo que el costo del paso de propagación hacia delante. Una comprobación por diferencias finitas necesita dos propagaciones hacia delante por cada parámetro, así que es solo una herramienta de prueba.

## Las formas matriciales dan el orden de los productos

El gradiente de $W_2$ debe tener la forma `(n_hidden, n_out)`. El único producto de $a_1$ y $\partial L / \partial z_2$ con esa forma es $a_1^T \, \partial L / \partial z_2$. La misma regla da todos los demás productos. Cuando las formas no encajan, el orden de un producto está mal.

## El lote suma los gradientes

El sesgo se suma a cada fila del lote. Su gradiente es una suma sobre las filas, no una media. La división por el tamaño del lote ya está en $\partial L / \partial a_2$, porque la pérdida es una media.

## El gradiente que se desvanece

La derivada de la función sigmoide es como máximo 0.25. Cada capa con activación sigmoide multiplica el gradiente por este factor o por uno menor. En una red profunda con activaciones sigmoides, el gradiente de las primeras capas se acerca a 0. La lección sobre funciones de activación reemplaza la función sigmoide por ReLU por esta razón.

## Cómo seguir

La lección construye los mismos gradientes escalar por escalar con un grafo de `Value`. La lección del framework didáctico pone cada capa en una clase con su propio `forward` y `backward`. La normalización por lotes y el dropout en los siguientes problemas usan el mismo patrón.