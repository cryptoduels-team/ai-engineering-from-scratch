## Pista 1

Los contextos son `ids[:-1]` y los objetivos son `ids[1:]`. Cada par añade un término a la pérdida. Empieza `W` con valores aleatorios pequeños de `rng`, por ejemplo con la escala 0.01.

## Pista 2

Para un par con contexto $a$ y objetivo $b$, el gradiente de $-\log P(b \mid a)$ con respecto a la fila $W_a$ es $\mathrm{softmax}(W_a) - \mathrm{onehot}(b)$. Las otras filas no reciben gradiente de ese par. Divide por el número de pares para la media.

## Pista 3

Puedes sumar los gradientes de todos los pares a la vez. Una matriz one-hot de los contextos, de forma `(T - 1, V)`, por `W` da los logits de cada par, y su transpuesta por el gradiente por par da el gradiente de `W`. Un camino más rápido cuenta cada par una vez: con una matriz de conteos `C`, el gradiente es `(C.sum(axis=1, keepdims=True) * softmax(W) - C) / (T - 1)`.

## Pista 4

Una fila de un carácter raro recibe un gradiente pequeño, porque hay pocos pares que empiezan con él. Usa una tasa de aprendizaje grande, por ejemplo 50, para que esas filas también aprendan dentro de 300 pasos. En `next_log_probs`, aplica un log softmax estable a las filas de `W`.