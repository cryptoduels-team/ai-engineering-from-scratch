## Por qué importa la capa oculta

Una unidad sigmoide dibuja una línea recta. XOR necesita dos líneas: una unidad se activa para «al menos un bit es 1» y otra para «ambos bits son 1». La unidad de salida las combina después. La lección sobre redes multicapa fija estos pesos a mano. Aquí el gradiente descendente encuentra pesos que hacen el mismo trabajo.

## Por qué importan los valores iniciales

Cuando todos los pesos empiezan en el mismo valor, cada unidad oculta recibe el mismo gradiente. Las unidades se quedan iguales para siempre, así que la red actúa como una sola unidad. Los valores iniciales aleatorios rompen esta simetría. La escala $\sqrt{2 / n_{in}}$ mantiene las primeras activaciones en el rango donde la función sigmoidee tiene una pendiente grande.

## Por qué las comprobaciones usan un conjunto reservado

Un modelo puede ajustar sus puntos de entrenamiento y fallar en puntos nuevos. Las comprobaciones construyen 2000 puntos nuevos con una semilla oculta. Solo un modelo que aprendió la regla de XOR obtiene una puntuación alta en ellos.

## Cómo seguir

El mismo paso hacia adelante, paso hacia atrás y actualización regresan en la lección del framework didáctico. Allí, cada capa es un módulo con su propio `forward` y `backward`, y un objeto optimizador aplica la actualización.