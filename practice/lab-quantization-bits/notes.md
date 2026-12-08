## Qué muestra el barrido

Con una escala para la matriz, el valor atípico cerca de 0.29 fija el paso. A 4 bits el paso es de unos 0.04, el doble de la desviación estándar de los pesos normales, así que la mayoría de los pesos se redondea a 0 o a un paso. El error relativo es 0.563. Con una escala para cada fila es 0.183, unas 3.1 veces más pequeño. Para bajar de un 5 por ciento de error, el método por tensor necesita 8 bits y el método por fila necesita 6 bits.

## Por qué ayudan las escalas por fila

Cada escala de fila es como máximo la escala del tensor, así que cada fila obtiene el mismo paso o uno más fino. Solo las filas con un valor atípico conservan un paso grueso. Esta es la razón por la que los cuantizadores de pesos en la práctica usan una escala por canal de salida o por grupo de 64 a 128 pesos.

## El error se reduce a la mitad con cada bit

Por encima de los anchos de bits más bajos, cada bit extra reduce el paso a la mitad, así que el error relativo cae por un factor de aproximadamente 2. De 6 a 7 a 8 bits, el error por fila pasa por 0.041, 0.020, 0.010.

## Hacia dónde va esto

GPTQ y AWQ en la lección de cuantización van más lejos. No se detienen en una escala más fina: cambian qué error minimizar, el error de la salida de la capa sobre entradas reales.