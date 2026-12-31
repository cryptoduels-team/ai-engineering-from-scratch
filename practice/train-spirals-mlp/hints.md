## Pista 1

Conserva seis arreglos: `W1` de forma `(2, 24)`, `b1`, `W2` de forma `(24, 24)`, `b2`, `W3` de forma `(24, 1)` y `b3`. Saca cada matriz de pesos de `rng.normal` con la escala `sqrt(1 / fan_in)`. Empieza los sesgos en cero.

## Pista 2

El paso hacia adelante es `h1 = tanh(X @ W1 + b1)`, `h2 = tanh(h1 @ W2 + b2)` y `z = h2 @ W3 + b3`. Para una salida sigmoide con entropía cruzada binaria, el gradiente de la pérdida media con respecto a `z` es `(p - t) / B` para un lote de `B` filas.

## Pista 3

La derivada de `tanh` es `1 - h ** 2`. Envía el gradiente de vuelta por cada capa: multiplica por los pesos transpuestos, y luego por `1 - h ** 2` de esa capa.

## Pista 4

Haz un nuevo orden con `rng.permutation(N)` cada vez que llegues al final de los datos, y córtalo en lotes de 64. Para Adam, conserva `m` y `v` para cada arreglo, actualízalos con el gradiente, divide cada uno por `1 - beta ** (step + 1)`, y resta `lr * m_hat / (sqrt(v_hat) + eps)`.