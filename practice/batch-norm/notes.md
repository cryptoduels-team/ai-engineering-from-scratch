## Por qué dx tiene tres términos

El primer término es la ruta directa a través de $\hat{x}$. El segundo término elimina la media de $g$ sobre el lote, porque cada $x_{ij}$ también mueve $\mu_j$. El tercer término elimina la parte de $g$ a lo largo de $\hat{x}$, porque cada $x_{ij}$ también mueve $\sigma^2_j$. Por esta razón, cada columna de `dx` suma 0, y `dx` es ortogonal a $\hat{x}$ en cada columna.

## Por qué eps va dentro de la raíz cuadrada

$\sqrt{\sigma^2 + \epsilon}$ es al menos $\sqrt{\epsilon}$, así que la división es segura cuando una característica es constante. $\sqrt{\sigma^2} + \epsilon$ también evita una división por 0, pero da una salida diferente cuando la varianza está cerca de $\epsilon$. Los frameworks usan la primera forma.

## Varianza sesgada o insesgada

La lección y este problema usan la varianza sesgada para las estadísticas running. Algunos frameworks guardan la varianza insesgada, con $N - 1$, en las estadísticas running. En ambos casos, la normalización del lote usa la varianza sesgada. Verifica este detalle al cargar pesos de otro framework.

## Entrenamiento e inferencia

La propagación hacia delante depende del modo. Un modelo que se queda en modo de entrenamiento durante la evaluación da salidas que cambian con los otros ejemplos del lote. Este es un error común. Las llamadas `model.train()` y `model.eval()` en la lección cambian este modo.

## Cómo seguir

LayerNorm usa la misma fórmula sobre el eje de características de cada ejemplo. No necesita estadísticas running, así que el entrenamiento y la inferencia son iguales. Los transformers usan LayerNorm o RMSNorm por esta razón.