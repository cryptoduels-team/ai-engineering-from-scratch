## Pista 1

Conserva los pesos en arreglos de numpy: `W1` de forma `(2, 4)`, `b1` de forma `(4,)`, `W2` de forma `(4, 1)` y `b2` de forma `(1,)`. Saca `W1` y `W2` de `rng`. No empieces todos los pesos en cero. Pesos iguales dan unidades ocultas iguales, y unidades iguales no pueden dividir el plano en dos formas.

## Pista 2

El paso hacia adelante para todo el lote son dos productos matriciales. `h = sigmoid(X @ W1 + b1)` y `p = sigmoid(h @ W2 + b2)`. Reformatea `y` a `(N, 1)` para que `p - t` tenga la forma de `p`.

## Pista 3

Para el error cuadrático medio, el gradiente en la salida antes dla función sigmoidee es `2 * (p - t) / N * p * (1 - p)`. Envíalo de vuelta con `@ W2.T` y multiplica por `h * (1 - h)`, la derivada dla función sigmoidee oculto.

## Pista 4

El gradiente de los pesos de una capa es su entrada transpuesta por el gradiente después de la capa, por ejemplo `h.T @ dz2`. El gradiente del sesgo es la suma sobre las filas. Resta la tasa de aprendizaje por cada gradiente. Una tasa de aprendizaje cercana a 2 alcanza el objetivo bien dentro de 2000 pasos.