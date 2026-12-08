## Por qué la caché da la misma respuesta

En un decodificador causal, el paso $t$ solo atiende a los pasos 0 a $t$. Las claves y los valores de esos pasos no cambian cuando llegan tokens nuevos. Así que la caché puede almacenarlos una vez. La salida del paso $t$ con la caché equivale a la fila $t$ de la atención causal completa. La comprobación que compara las dos es la prueba principal de cualquier caché.

## Por qué una capacidad fija

Un motor de serving asigna la memoria de la caché antes de ejecutar una petición. No hace crecer un arreglo en cada paso, porque una copia de una caché grande en cada paso es lenta. Así que la caché tiene un `max_len` fijo, y un append más allá del final es un error. La comprobación antes de la escritura mantiene la caché válida después del error.

## El costo de la caché

Cada capa almacena una clave y un valor por cada token y por cada cabezal de clave y valor. La memoria es $2 \times N \times \text{layers} \times \text{heads}_{kv} \times d_{head} \times \text{bytes}$. En contexto largo esta memoria a menudo es mayor que los pesos. La atención de consulta agrupada reduce el número de cabezales de clave y valor por esta razón.

## Hacia dónde va esto

La misma lección muestra la atención tileada con un máximo en marcha. Calcula el mismo softmax un bloque de claves a la vez. Las cachés paged dividen el arreglo fijo en bloques, para que muchas peticiones puedan compartir una piscina de memoria.