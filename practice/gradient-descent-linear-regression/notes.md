## Por qué el gradiente tiene un factor de 2

El costo es un promedio de cuadrados. La derivada de $(\hat{y}_i - y_i)^2$ con respecto a $\hat{y}_i$ es $2(\hat{y}_i - y_i)$. La regla de la cadena luego multiplica por $x_{ij}$ para el peso $j$ y por 1 para el sesgo. Algunos textos definen el costo con un factor de $\frac{1}{2}$ para que el 2 se cancele. Ambas opciones son correctas, pero el gradiente debe coincidir con el costo que tú calculas.

## Por qué la actualización es simultánea

El descenso de gradiente da un paso desde un punto. Ambos gradientes describen la pendiente en ese punto. Si actualizas `w` y luego calculas `db` con el nuevo `w`, das un paso desde una mezcla de dos puntos. El bucle aun así suele converger, pero es un algoritmo distinto y su camino no es el camino del gradiente.

## La tasa de aprendizaje

Para este costo, el paso es estable cuando $\eta$ es menor que $1 / \lambda_{\max}$, donde $\lambda_{\max}$ es el autovalor más grande de $\frac{1}{n} X^\top X$ con una columna de unos añadida. Un paso más grande hace que el costo crezca en cada época. Estandariza las características primero, como hace la lección, para que una sola tasa de aprendizaje funcione para todos los pesos.

## Hacia dónde va esto

El mismo bucle de predecir, costo, gradiente y actualización entrena la regresión logística en la siguiente lección. Solo cambian la predicción y el costo. Las lecciones del optimizador reemplazan la actualización simple con momentum y Adam.