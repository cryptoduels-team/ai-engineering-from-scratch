## Por qué se divide por la raíz cuadrada de d_k

Cada puntuación es una suma de $d_k$ productos. Cuando las entradas de $q$ y $k$ tienen varianza 1, la puntuación tiene varianza $d_k$. Las puntuaciones grandes empujan el softmax hacia un vector one-hot, y el gradiente de un softmax one-hot es casi 0. La división por $\sqrt{d_k}$ devuelve la varianza de las puntuaciones a 1.

## Por qué la máscara va antes del softmax

El softmax divide por la suma sobre la fila. Cuando pones un peso a 0 después del softmax, la suma de la fila es menor que 1. Cuando pones menos infinito en la puntuación, el softmax le da a esa clave un peso de exactamente 0, y los demás pesos siguen sumando 1.

## La trampa numérica

Las filas enmascaradas y las puntuaciones grandes necesitan la misma corrección: resta el máximo de la fila antes de `np.exp`. Una fila sin ninguna clave permitida tiene un máximo de menos infinito, y el resultado es NaN. Los modelos reales evitan esas filas. Algunas implementaciones usan en su lugar un número negativo grande como `-1e9` en vez de menos infinito por esta razón.

## Hacia dónde va esto

La atención multi-cabeza ejecuta esta función una vez por cada cabeza. El cache KV la ejecuta para una query nueva a la vez. En las lecciones de BERT y GPT, la única diferencia entre los dos modelos es la máscara.