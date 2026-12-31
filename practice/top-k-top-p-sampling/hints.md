## Pista 1

Empieza con un softmax que reste el máximo antes de `np.exp`. `np.exp(-np.inf)` es 0, así que el mismo softmax funciona sobre logits filtrados.

## Pista 2

`np.argsort(-logits, kind="stable")` da los índices desde el logit más grande hasta el más pequeño. Un orden estable mantiene los valores iguales en orden de índice, así que el índice menor viene primero.

## Pista 3

Para top-p, toma la suma acumulada de las probabilidades ordenadas. Encuentra la primera posición donde la suma es al menos `p`. Conserva los tokens hasta e incluyendo esa posición.

## Pista 4

Construye el resultado como un arreglo nuevo lleno de `-np.inf` y copia los logits conservados dentro. Así el arreglo de entrada no cambia. Para el sorteo, compara un `u = rng.random()` con la suma acumulada de las probabilidades finales en orden de vocabulario.