## Por qué el objetivo es x1 menos x0

La trayectoria $x_t = (1 - t) x_0 + t x_1$ es una línea recta con velocidad constante. Su derivada respecto a $t$ es $x_1 - x_0$ en todo punto. El artículo muestra que el minimizador de esta pérdida es la media condicional de $x_1 - x_0$ dado $x_t$. Ese campo mueve la distribución de origen hacia la distribución objetivo.

## Por qué las trayectorias rectas necesitan pocos pasos

Los pasos de Euler siguen la tangente de la trayectoria. En una línea recta la tangente no cambia, así que un paso es exacto. El campo aprendido no es exactamente recto, porque muchas líneas se cruzan en el mismo $x_t$. El paso de reflow del artículo reentrena sobre pares que el propio modelo genera. Las nuevas trayectorias se cruzan menos y el sampler necesita menos pasos.

## La convención de dirección

Este problema pone el origen en $t = 0$ e integra hacia adelante, como en el artículo. La lección pone los datos en $t = 0$ y el ruido en $t = 1$, e integra hacia atrás desde $t = 1$. La matemática es la misma con los roles de $x_0$ y $x_1$ intercambiados. Revisa la convención de un modelo antes de reutilizar su sampler.

## Cómo seguir

La lección del diffusion transformer en la fase 4 entrena un DiT con esta pérdida. Stable Diffusion 3 y Flux usan rectified flow con una distribución logit-normal de $t$.