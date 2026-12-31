## Pista 1

Calcula los errores una vez: `predict(X, w, b) - y`. El costo y ambos gradientes usan este vector de forma `(n,)`.

## Pista 2

`X.T @ errors` da una suma por cada característica. Cada suma es el error de una muestra veces el valor de esa característica, sumado sobre todas las muestras. Multiplica por `2 / n` para obtener `dw`.

## Pista 3

El sesgo actúa como una característica que siempre vale 1. Así que `db` es `2 / n` veces la suma simple de los errores.

## Pista 4

En `fit`, calcula ambos gradientes antes de cambiar `w` o `b`. Si actualizas `w` primero y luego calculas `db`, el paso del sesgo usa el punto equivocado. Agrega el costo solo después de ambas actualizaciones.