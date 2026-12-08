## Por qué la profundidad ayuda aquí

Cada unidad tanh de la primera capa dibuja una línea suave en el plano. La segunda capa combina estas líneas en regiones curvas. Las espirales necesitan muchos dobleces, y dos capas de 24 unidades dan los suficientes dentro del presupuesto de pasos.

## Por qué importa el shuffle

Las filas vienen ordenadas por etiqueta. Sin shuffle, los batches cercanos al inicio solo contienen la etiqueta 0 y los batches cercanos al final solo contienen la etiqueta 1. Cada serie de esos batches tira de la salida hacia una clase. Un nuevo orden aleatorio por cada pasada sobre los datos da batches que se parecen al conjunto completo. El orden sale de `rng`, así que la ejecución se queda reproducible.

## Por qué Adam

Adam divide cada paso por una estimación en movimiento del tamaño del gradiente. Cada peso entonces se mueve a una velocidad similar, también cuando sus gradientes son muy pequeños o muy grandes. El gradiente descendente plano con una sola tasa de aprendizaje también puede alcanzar el objetivo, pero necesita una elección cuidadosa de la tasa y más pasos.

## Hacia dónde va esto

La lección del mini framework pone cada capa en un módulo con `forward` y `backward`, y el optimizador en un objeto. El mismo bucle de batch, forward, backward y paso entrena todos los modelos de las fases posteriores.