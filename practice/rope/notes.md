## Por qué el score depende solo de la diferencia

Cada par es un punto en un plano. RoPE gira el par de la query por $m\theta_i$ y el par de la key por $n\theta_i$. El producto punto de dos puntos en un plano depende de sus longitudes y del ángulo entre ellos. El ángulo entre los puntos girados cambia en $(m - n)\theta_i$. Así que el score solo ve la diferencia $m - n$. El modelo obtiene posiciones relativas, pero cada token solo necesita su propia posición absoluta.

## Por qué la norma se mantiene igual

Una matriz de rotación es ortogonal. Conserva la longitud de cada par. Así que RoPE no cambia el tamaño de los scores. Solo cambia su dirección.

## La convención de emparejamiento

Esta lección empareja coordenadas adyacentes `(2i, 2i+1)`. Algunas librerías emparejan la coordenada `i` con `i + d/2`. Ambas convenciones dan la propiedad relativa. Pero los pesos de un modelo entrenado esperan una convención. Si cargas pesos con la otra convención, el modelo da salidas incorrectas y no aparece ningún error.

## Hacia dónde va esto

La lección completa del transformer aplica RoPE a las queries y keys de cada cabeza antes de los scores de atención. Los métodos de contexto largo cambian la base o escalan las posiciones, para que los pares lentos no den la vuelta completa.