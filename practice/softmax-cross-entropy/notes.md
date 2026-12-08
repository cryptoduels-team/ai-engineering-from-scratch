## Por qué funciona el desplazamiento

Para cualquier constante $c$, $e^{z_i - c} / \sum_j e^{z_j - c} = e^{z_i} / \sum_j e^{z_j}$. Con $c = \max_j z_j$, cada exponente es 0 o menor, así que cada término está en $(0, 1]$ y la suma es al menos 1. El desbordamiento no puede ocurrir, y la suma nunca es 0.

## Por qué log-softmax y no logaritmo del softmax

Cuando la clase correcta tiene una probabilidad por debajo de aproximadamente $10^{-308}$, el softmax la redondea a 0 y `np.log` devuelve menos infinito. La forma $z_y - c - \log \sum_j e^{z_j - c}$ nunca calcula ese número tan pequeño, así que la pérdida se queda finita. Este es el truco de log-sum-exp.

## El gradiente

La derivada de $-\log p_y$ con respecto a $z_i$ es $p_i - [i = y]$. El Jacobiano completo del softmax se cancela, y por eso los frameworks fusionan el softmax y la entropía cruzada en una sola operación. La lección construye el mismo gradiente para un ejemplo en `cce_gradient`.

## Hacia dónde va esto

El mismo patrón regresa en las lecciones de atención: los pesos de atención son un softmax sobre cada fila de puntuaciones, con una máscara aplicada antes del desplazamiento.