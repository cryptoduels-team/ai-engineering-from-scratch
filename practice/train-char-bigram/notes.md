## Lo que encuentra el gradiente descendente

La pérdida para la fila $a$ es una entropía cruzada entre los siguientes caracteres observados después de $a$ y $\mathrm{softmax}(W_a)$. Su mínimo está en las frecuencias observadas, $P(b \mid a) = C_{ab} / \sum_c C_{ac}$. Estos son los conteos de la lección sobre generación de texto antes de los transformers. El gradiente descendente se mueve hacia ellos pero se detiene después de 300 pasos. Un par que nunca ocurre conserva una probabilidad pequeña y finita. La parada temprana actúa como el suavizado que la lección añade a los conteos.

## Por qué el texto reservado

La pérdida de entrenamiento premia un modelo que copia el texto de entrenamiento. El texto reservado tiene el mismo tipo de inglés pero otras palabras. La comprobación mide qué tan bien predice el modelo caracteres que no vio. Un modelo con demasiada libertad para los pares raros obtiene una pérdida de entrenamiento baja y una pérdida reservada alta.

## Por qué el truco de los conteos es exacto

Todos los pares con el mismo contexto y objetivo tienen el mismo gradiente. Sumarlos es lo mismo que multiplicar un gradiente por el conteo. La forma de conteos es rápida porque su costo depende de $V^2$, no de la longitud del texto.

## Hacia dónde va esto

La lección de pre-entrenamiento de GPT usa la misma pérdida. Reemplaza la tabla $W$ con un embedding, bloques de atención y una capa de salida, así el contexto puede medir muchos tokens. La primera pérdida de ese modelo también está cerca de $\log V$.