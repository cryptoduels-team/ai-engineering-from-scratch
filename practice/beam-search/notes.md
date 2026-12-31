## Por qué la búsqueda en haz ayuda

La decodificación voraz elige el mejor token en cada paso. En el modelo de juguete, el token 1 tiene la primera probabilidad más alta, pero todos los tokens después de él son improbables. El token 2 es un poco peor al principio, y el EOS después de él tiene probabilidad 0.9. Un ancho 2 mantiene ambos caminos vivos el tiempo suficiente para ver esto.

## Lo que la búsqueda en haz no promete

La búsqueda en haz es una heurística. Un haz lo bastante ancho como para mantener todas las hipótesis es una búsqueda exhaustiva, pero cualquier haz más estrecho puede perder la mejor secuencia. Un haz más ancho a menudo encuentra una secuencia mejor, pero esto no es un teorema: un candidato nuevo puede expulsar una hipótesis que un haz más estrecho conserva y que luego extiende hacia un final mejor.

## Normalización por longitud

Cada log-prob es 0 o menor, así que una puntuación sin normalizar solo baja a medida que crece la secuencia. Sin una corrección, la búsqueda en haz prefiere salidas cortas. La división por $L^{\alpha}$ elimina parte de ese sesgo. Los decoders de producción la aplican cuando clasifican hipótesis terminadas, como hace este problema. La lección de seq2seq explica por qué un ancho de haz de 3 a 5 es el estándar para traducción.

## Cómo seguir

La lección de traducción automática decodifica con `num_beams=5`. La lección de GPT compara la búsqueda en haz con muestreo y muestra por qué la salida de chat abierta usa muestreo.