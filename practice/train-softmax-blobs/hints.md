## Pista 1

Calcula la media y la desviación estándar de cada columna de `X` una vez, antes del bucle. Construye un arreglo nuevo escalado a partir de ellas. Conserva ambas estadísticas en el modelo, porque `predict_proba` debe escalar los puntos nuevos del mismo modo.

## Pista 2

Empieza `W` y `b` en cero. Para la regresión softmax la pérdida es convexa, así que cero es un buen inicio y no necesitas números aleatorios.

## Pista 3

El gradiente de la entropía cruzada media con respecto a las puntuaciones es `(P - T) / N`, donde `T` es la matriz one-hot de los objetivos. `np.eye(4)[y]` construye `T`.

## Pista 4

El gradiente de los pesos es la entrada escalada transpuesta por esa matriz de error. El gradiente del sesgo es la suma del error sobre las filas. Actualiza ambos. Con las características reescaladas, una tasa de aprendizaje de alrededor de 2 alcanza bien los objetivos dentro de 500 pasos.