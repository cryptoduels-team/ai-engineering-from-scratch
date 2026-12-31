## Pista 1

`predictions.mean(axis=0)` da la predicción media en cada punto de prueba. Tiene forma `(T,)`.

## Pista 2

`np.var` divide por $B$ de forma predeterminada. Esa elección hace que el error se separe exactamente en sesgo al cuadrado más varianza más ruido. Prueba la identidad con tus propios arreglos aleatorios.

## Pista 3

En `sweep_degrees`, llena un arreglo de forma `(n_rounds, X_TEST.size)` para cada grado. Usa la semilla `seed + b` para la ronda `b`, para que cada grado vea los mismos conjuntos de entrenamiento.

## Pista 4

Para los empates en `best_degree`, visita los grados en orden creciente y conserva el primer mínimo.