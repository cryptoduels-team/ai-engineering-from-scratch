## Por qué ayuda el factor

Un ejemplo fácil tiene $p_t$ cerca de 1, así que $(1 - p_t)^\gamma$ está cerca de 0. Con $\gamma = 2$, un ejemplo con $p_t = 0.9$ da 100 veces menos pérdida que con cross-entropy. Un ejemplo con $p_t = 0.1$ conserva el 81 por ciento de su pérdida. En un detector con miles de regiones de fondo fáciles por cada objeto, este cambio mueve la mayor parte del gradiente a los ejemplos difíciles.

## Alpha y gamma juntos

El artículo usa $\gamma = 2$ y $\alpha = 0.25$. Es una sorpresa que la mejor $\alpha$ da a la clase positiva rara un peso menor. El factor $(1 - p_t)^\gamma$ ya elimina la mayoría de los negativos fáciles, así que los negativos restantes necesitan un peso mayor.

## La trampa numérica

$\log \sigma(x)$ con `np.log(sigmoid(x))` da menos infinito para $x = -1000$. La forma con `np.logaddexp` da exactamente $-1000$. El mismo problema ocurre con $1 - p_t$ cuando $p_t$ está cerca de 1: calcúlalo como $\sigma(-s)$ y no como `1 - sigmoid(s)`.

## Cómo seguir

RetinaNet usa la forma binaria para cada clase y cada caja de referencia. El artículo también inicia el sesgo de la última capa en $-\log((1 - \pi)/\pi)$ con $\pi = 0.01$, para que las primeras predicciones sean positivos raros. La fase de visión por computadora usa pérdida focal para detección.