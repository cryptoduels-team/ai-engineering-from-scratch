## Por qué la pérdida es simétrica

El término de imagen le pide a cada imagen encontrar su texto entre $N$ textos. El término de texto le pide a cada texto encontrar su imagen entre $N$ imágenes. Ambos encoders reciben un gradiente de las dos direcciones. El artículo de CLIP usa esta media de las dos cross-entropías. Un modelo aleatorio da una pérdida cercana a $\log N$, porque cada softmax está cerca de ser uniforme.

## Por qué normalizar y dividir por una temperatura

Después de la normalización, cada entrada de $\hat{I} \hat{T}^\top$ es una similitud de coseno en $[-1, 1]$. Un softmax sobre valores en ese rango tan pequeño es casi plano. Dividir por una $\tau$ pequeña, por ejemplo 0.07, hace el softmax lo bastante afilado como para aprender de él. CLIP aprende $\log(1 / \tau)$ como parámetro y lo recorta para que $1 / \tau$ se mantenga en 100 o menos.

## La trampa numérica

Los logits pueden ser grandes cuando $\tau$ es pequeña o cuando el código trabaja con puntuaciones sin normalizar. Resta el máximo antes de `np.exp` tanto en el softmax por fila como en el por columna.

## Cómo seguir

Cada entrada fuera de la diagonal es un ejemplo negativo, así que un lote más grande da más negativos gratis. SigLIP reemplaza los dos términos de softmax con una pérdida sigmoide independiente por cada entrada de $S$. La fase multimodal del curso usa esta pérdida para preentrenar un modelo de visión y lenguaje.