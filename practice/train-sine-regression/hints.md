## Pista 1

Reformatea `x` y `y` a vectores columna de forma `(N, 1)` con `reshape`. Eso crea una vista nueva y deja los arreglos de quien llama como están. Luego `X @ W1` tiene forma `(N, 16)`.

## Pista 2

Saca `W1` de `rng.normal` con la escala 1, para que las 16 unidades tanh se doblen en valores distintos de $x$. Saca `W2` con la escala `sqrt(1 / 16)`. Empieza los sesgos en cero. Los pesos en cero no dan gradiente a la primera capa.

## Pista 3

El gradiente del error cuadrático medio en la salida es `2 * (out - t) / N`. Envíalo de vuelta con `@ W2.T` y multiplica por `1 - h ** 2`, la derivada de tanh.

## Pista 4

Usa Adam sobre los cuatro arreglos: conserva `m` y `v` para cada uno, corrígelos con `1 - beta ** (step + 1)`, y haz el paso con `lr * m_hat / (sqrt(v_hat) + eps)`. La tasa de aprendizaje 0.01 alcanza el objetivo en unos 1000 pasos.