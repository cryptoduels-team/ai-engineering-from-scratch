## Por qué para

La inercia es la suma de las distancias al cuadrado desde cada punto hasta su centroide. El paso de asignación no puede aumentarla, porque cada punto elige su centroide más cercano. El paso de actualización no puede aumentarla, porque la media es el punto con la menor suma de distancias al cuadrado hacia un conjunto. Solo hay un número finito de maneras de asignar los puntos. Así que la ejecución debe parar, a menudo después de unas cuantas pasadas.

## Un mínimo local

La parada no da los mejores clústeres. El ejemplo de la línea en el problema para con un clúster en 0, uno en 1.5 y uno en 13.25. Una mejor respuesta pone un centroide cerca de 11 y uno en 20. Los centroides iniciales deciden el resultado. La lección elige puntos aleatorios como inicio. K-means++ elige puntos de inicio que están lejos entre sí, y las bibliotecas ejecutan varios inicios y conservan el que tiene la inercia más baja.

## Clústeres vacíos

Un centroide puede perder todos sus puntos. La media de ningún punto no está definida, y numpy devuelve NaN. Conservar el centroide viejo es la regla más simple. La lección mueve el centroide a un punto aleatorio. Algunas bibliotecas lo mueven al punto que está más lejos de su centroide.

## Hacia dónde va esto

El paso de asignación es la matriz de distancias por pares y un argmin. La cuantización vectorial, la cuantización de producto para búsqueda vectorial, y los codebooks de algunos tokenizadores de audio e imagen usan los mismos dos pasos.