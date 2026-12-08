## Por qué se sostiene la cota de error

Después de la división, cada valor está en $[-127, 127]$. El redondeo lo mueve a lo más 0.5, y el recorte no lo cambia. La multiplicación por la escala da un error de a lo más $\text{scale} / 2$ en cada entrada. Una escala más pequeña da un error más pequeño. Esta es la razón por la que la forma por fila es más precisa: cada fila obtiene una escala que se ajusta a su propio rango.

## Por qué 127 y no 128

int8 guarda valores de -128 a 127. La forma simétrica usa $[-127, 127]$, para que 0 esté en el centro y $x$ y $-x$ se mapeen a $q$ y $-q$. El valor -128 no se usa.

## El problema de los valores atípicos

Un valor grande en un tensor hace grande la escala por tensor. Todos los valores pequeños entonces se redondean a unos pocos enteros o a 0. Los pesos y activaciones de LLM tienen tales valores atípicos. Las escalas por fila, las escalas por grupo y métodos como AWQ en la lección reducen esta pérdida.

## Hacia dónde va esto

La lección también construye cuantización asimétrica con un punto cero, un barrido sobre anchos de bits, y GPTQ simulado, que corrige el error de redondeo de una columna con las columnas siguientes. Los motores de inferencia guardan pesos int8 o int4 en esta forma y multiplican por la escala dentro del producto matricial.