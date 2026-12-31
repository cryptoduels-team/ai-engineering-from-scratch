## Cómo las unidades tanh construyen una curva

Cada unidad oculta da un escalón suave $\tanh(w x + b)$. Su centro está en $x = -b / w$ y su ancho depende de $w$. La capa de salida suma los escalones con los pesos $W_2$. Una curva seno entre $-\pi$ y $\pi$ necesita unos tres dobleces, así que 16 unidades sobran.

## Por qué la comprobación usa la curva verdadera

Los objetivos de entrenamiento tienen ruido con varianza 0.01. Un modelo que copia cada punto de entrenamiento obtiene una pérdida de entrenamiento por debajo de 0.01 pero una curva incorrecta entre los puntos. La comprobación reservada compara con $\sin(x)$ mismo, así que solo pasa un ajuste suave.

## Por qué tanh y no una función escalón

La derivada de tanh, $1 - \tanh^2$, nunca es 0, así que cada unidad siempre recibe algún gradiente. La lección de las funciones de activación compara esto con la función sigmoide y ReLU. Una red ReLU también ajusta un seno, pero construye la curva con piezas rectas.

## Cómo seguir

El mismo bucle de entrenamiento con otra pérdida entrena todos los modelos de regresión del curso. La lección del framework didáctico pone las capas, la pérdida y Adam en módulos reutilizables.