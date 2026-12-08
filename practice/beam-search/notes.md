## Por qué beam search ayuda

El decoding greedy se compromete con el mejor token en cada paso. En el modelo de juguete, el token 1 tiene la primera probabilidad más alta, pero todos los tokens después de él son improbables. El token 2 es un poco peor al principio, y el EOS después de él tiene probabilidad 0.9. Un ancho 2 mantiene ambos caminos vivos el tiempo suficiente para ver esto.

## Lo que beam search no promete

Beam search es una heurística. Un beam lo bastante ancho como para mantener todas las hipótesis es una búsqueda exhaustiva, pero cualquier beam más estrecho puede perder la mejor secuencia. Un beam más ancho a menudo encuentra una secuencia mejor, pero esto no es un teorema: un candidato nuevo puede expulsar una hipótesis que un beam más estrecho conserva y que luego extiende hacia un final mejor.

## Normalización por longitud

Cada log-prob es 0 o menor, así que un score sin normalizar solo baja a medida que crece la secuencia. Sin una corrección, beam search prefiere salidas cortas. La división por $L^{\alpha}$ elimina parte de ese sesgo. Los decoders de producción la aplican cuando clasifican hipótesis terminadas, como hace este problema. La lección de seq2seq explica por qué un ancho de beam de 3 a 5 es el estándar para traducción.

## Hacia dónde va esto

La lección de traducción automática decodifica con `num_beams=5`. La lección de GPT compara beam search con muestreo y muestra por qué la salida de chat abierta usa muestreo.