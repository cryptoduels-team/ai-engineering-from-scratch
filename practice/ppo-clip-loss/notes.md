## Por qué el min

El recorte elimina la recompensa por moverse más allá de $1 \pm \epsilon$ en la buena dirección. El min conserva la penalización completa por moverse en la mala dirección. Así que el objetivo recortado es una cota inferior del objetivo simple. PPO mejora una estimación pesimista, y un paso grande no puede parecer mejor de lo que es.

## Por qué el gradiente es 0 en una muestra recortada

Un término recortado es $(1 \pm \epsilon) A$, y este valor no depende de la nueva política. Así que la muestra deja de empujar. Las otras muestras sí actualizan la política. Así es como PPO puede ejecutar muchas épocas sobre un mismo batch.

## Las trampas

El bug más común es un signo invertido. PPO maximiza la función sustituta (surrogate), así que la pérdida para el descenso por gradiente es menos el surrogate. La segunda trampa es la razón. Toma siempre la exponencial de la diferencia de las log-probabilidades. La tercera trampa es la fracción recortada. Cuenta solo las muestras donde el recorte cambia el gradiente, no toda razón fuera del intervalo.

## Hacia dónde va esto

Una pérdida PPO completa añade una pérdida de valor y un bono de entropía. La lección normaliza las ventajas en cada minibatch antes de este paso. GRPO y otros métodos RLHF usan la misma razón recortada con otras ventajas.