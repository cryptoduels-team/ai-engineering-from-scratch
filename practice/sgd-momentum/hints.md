## Pista 1

Haz el paso con arreglos completos. Calcula primero la nueva velocidad. Luego usa la nueva velocidad para mover los parámetros.

## Pista 2

No uses `+=` ni `*=` sobre `params` ni `velocity`. Estos operadores escriben en los arreglos de quien llama. Construye arreglos nuevos con `beta * velocity + grads`.

## Pista 3

En `minimize_quadratic`, conserva una lista de puntos. Pon una copia de `x0` en la lista antes del bucle. Añade una copia del punto después de cada actualización. Convierte la lista con `np.array` al final.

## Pista 4

Para Nesterov, calcula el gradiente en `x - lr * beta * velocity` con la velocidad de antes del paso. Luego llama a tu `momentum_step` con ese gradiente, el `x` actual y la velocidad actual.