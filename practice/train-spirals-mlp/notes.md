## Por qué la profundidad ayuda aquí

Cada unidad tanh de la primera capa dibuja una línea suave en el plano. La segunda capa combina estas líneas en regiones curvas. Las espirales necesitan muchos dobleces, y dos capas de 24 unidades dan los suficientes dentro del presupuesto de pasos.

## Por qué importa el orden aleatorio

Las filas vienen ordenadas por etiqueta. Sin mezclar los datos, los lotes cercanos al inicio solo contienen la etiqueta 0 y los lotes cercanos al final solo contienen la etiqueta 1. Si se procesan así, los lotes consecutivos sesgan las predicciones hacia una sola clase. Mezclar las filas en cada pasada permite formar lotes más representativos del conjunto completo. El orden se obtiene de `rng`, por lo que se puede reproducir la ejecución.

## Por qué Adam

Adam divide cada paso por una estimación en movimiento del tamaño del gradiente. Cada peso entonces se mueve a una velocidad similar, también cuando sus gradientes son muy pequeños o muy grandes. El gradiente descendente plano con una sola tasa de aprendizaje también puede alcanzar el objetivo, pero necesita una elección cuidadosa de la tasa y más pasos.

## Cómo seguir

La lección del framework didáctico pone cada capa en un módulo con `forward` y `backward`, y el optimizador en un objeto. El mismo bucle de procesamiento por lotes, propagación hacia delante, retropropagación y actualización entrena todos los modelos de las fases posteriores.