## Qué muestra el barrido

Los grados 1 y 2 tienen un sesgo al cuadrado superior a 0.42. Una línea no puede seguir el seno. A partir del grado 3 el sesgo cae, y en el grado 5 es 0.0022. El grado 5 tiene el menor error de prueba, 0.302. A partir del grado 9 la varianza crece rápido: en el grado 12 es 27.7. Con 30 puntos, un polinomio de grado 12 sigue el ruido de cada conjunto de entrenamiento y oscila mucho entre los puntos de entrenamiento.

El cruce está en el grado 4. El mejor grado está un paso después del cruce, donde el sesgo ha caído y la varianza todavía es pequeña.

## Por qué la identidad es exacta

Para cada punto de prueba, $\frac{1}{B} \sum_b (p_b - f)^2 = (\bar p - f)^2 + \frac{1}{B} \sum_b (p_b - \bar p)^2$. El término cruzado suma 0 porque las desviaciones respecto a la media suman 0. Esto solo se sostiene cuando la varianza divide por $B$. Con $B - 1$, las partes no suman el error.

## Hacia dónde va esto

El mismo tradeoff controla la regularización, el tamaño de una red neuronal y el early stopping. La lección de regularización añade una penalización que baja la varianza y sube el sesgo, y puedes ejecutar este barrido de nuevo para ver mover la curva.