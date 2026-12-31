## Por qué la corrección de sesgo

Los momentos empiezan en 0. Después de un paso, $m = (1 - \beta_1) g$, que es solo una décima parte del gradiente para $\beta_1 = 0.9$. Para $v$ con $\beta_2 = 0.999$, el valor inicial es una millonésima parte de $g^2$. La división por $1 - \beta^t$ elimina este sesgo exactamente cuando el gradiente es constante. Sin ella, los primeros pasos tienen un tamaño incorrecto, y el error en $v$ es el mayor.

## Por qué el primer paso tiene tamaño lr

En $t = 1$, $\hat m = g$ y $\hat v = g^2$. El update es $\eta g / (|g| + \epsilon)$, que es aproximadamente $\eta$ veces el signo de $g$. Adam es invariante a la escala del gradiente. Por eso una sola tasa de aprendizaje funciona para parámetros con gradientes de tamaños muy diferentes.

## Decaimiento de pesos desacoplado

La regularización L2 suma $\lambda \theta$ al gradiente. En Adam, ese término luego pasa por la división por $\sqrt{\hat v}$, así que los parámetros con gradientes grandes reciben casi ningún decaimiento. AdamW aplica el decaimiento directamente a los parámetros. Entonces cada parámetro se encoge por el mismo factor $1 - \eta \lambda$ en cada paso.

## Cómo seguir

AdamW con calentamiento y decaimiento cosenoidal es el optimizador por defecto para transformers en las fases posteriores. En la lección sobre cómo programar la tasa de aprendizaje, se ajusta $\eta$ en cada paso de esta misma regla de actualización.