## Qué muestra el barrido

En la temperatura 1.0 la distribución tiene 2.53 bits de entropía, aproximadamente tanto como una elección uniforme entre 5.8 tokens. En 0.7 el token principal "the" tiene una probabilidad de 0.497. La entropía cruza los 2 bits en $T = 0.694$, así que la primera temperatura de la cuadrícula por encima del objetivo es 0.7.

Top p con $p = 0.9$ conserva 4 tokens en $T = 0.7$, 6 en $T = 1.0$ y 8 en $T = 1.5$. Top p no fija el número de tokens. Se adapta a la forma que da la temperatura. Una temperatura más alta aplana la distribución, así que top p debe conservar más tokens para alcanzar la misma masa.

## Por qué la entropía sube con la temperatura

Cuando $T \to 0$ el softmax pone toda la masa en el logit más grande y la entropía va a 0. Cuando $T \to \infty$ cada logit dividido entre $T$ va a 0 y la distribución se vuelve uniforme, con entropía $\log_2 V$. Entre los dos extremos la entropía sube con $T$, así que una bisección sobre $T$ encuentra cualquier objetivo intermedio.

## Hacia dónde va esto

El problema de muestreo top k y top p construye el muestreador completo que extrae un token. Min p, que la lección de GPT también cubre, conserva los tokens con $p_i \ge p_{min} \cdot \max_j p_j$, así que su corte también se mueve con la temperatura.