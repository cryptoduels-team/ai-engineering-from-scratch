## Por qué la exactitud no basta

La exactitud cuenta solo la clase con la probabilidad más alta. La pérdida logarítmica también mide qué tan seguro está el modelo. Un modelo que da 0.4 a la clase correcta puede acertar y tener aun así una pérdida logarítmica alta. El objetivo sobre la pérdida logarítmica se asegura de que el entrenamiento corrió el tiempo suficiente para hacer que las probabilidades sean definidas.

## Por qué las características necesitan escalado

El gradiente descendente toma un mismo tamaño de paso para cada peso. Cuando las características tienen una media grande, el sesgo y los pesos tiran el uno contra el otro, y la superficie de la pérdida es un valle largo y estrecho. Las características escaladas dan un valle redondo, así que una sola tasa de aprendizaje funciona para todos los parámetros. Las estadísticas salen solo del conjunto de entrenamiento, así que ninguna información del conjunto reservado llega al modelo.

## Por qué importan los sesgos

Con frecuencias de clase iguales y características escaladas, los sesgos se quedan cerca de cero. Cuando una clase tiene el 85 por ciento de los puntos, los sesgos deben almacenar las frecuencias de clase. Un modelo sin actualización de sesgo da demasiada probabilidad a las clases raras.

## Cómo seguir

La capa de salida de cada clasificador de la fase de aprendizaje profundo es este mismo modelo: una capa lineal y un softmax. La lección de las funciones de pérdida estudia la entropía cruzada y su gradiente con más detalle.