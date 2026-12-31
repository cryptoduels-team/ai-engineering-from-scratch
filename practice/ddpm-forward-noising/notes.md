## Por qué existe una forma cerrada

Cada paso hacia adelante escala los datos por $\sqrt{\alpha_t}$ y agrega ruido gaussiano con varianza $\beta_t$. Una suma de gaussianas independientes es gaussiana. Después de $t$ pasos, la escala es $\sqrt{\bar{\alpha}_t}$ y la varianza del ruido es $1 - \bar{\alpha}_t$. Los cuadrados de los dos coeficientes suman 1, así que los datos con varianza unitaria conservan la varianza unitaria. El entrenamiento usa esto para muestrear cualquier $t$ en un solo paso.

## Por qué importa la posterior

El paso inverso $q(x_{t-1} \mid x_t)$ es desconocido, pero $q(x_{t-1} \mid x_t, x_0)$ es una gaussiana con la media y la varianza de este problema. El modelo no conoce $x_0$. Predice el ruido $\epsilon$, y el artículo sustituye $x_0 = (x_t - \sqrt{1 - \bar{\alpha}_t}\,\epsilon) / \sqrt{\bar{\alpha}_t}$. La media posterior entonces se convierte en $(x_t - \beta_t \epsilon / \sqrt{1 - \bar{\alpha}_t}) / \sqrt{\alpha_t}$. Ese es el update del sampler de la lección.

## La trampa del indexado

Con timesteps que empiezan en 0, el paso anterior a $t = 0$ son los datos limpios, con $\bar{\alpha} = 1$. Un índice negativo en numpy lee la última entrada, así que el código corre igual pero da la posterior equivocada. El artículo cuenta desde 1. Elige una convención y mantenla en el schedule, el sampler y la pérdida.

## Cómo seguir

La lección entrena una red pequeña para predecir $\epsilon$ con un error cuadrático medio y ejecuta la cadena inversa. DDIM, la difusión latente y el guiado sin clasificador reutilizan la misma programación del ruido. En la lección sobre emparejamiento de flujos se sustituye por una trayectoria recta entre los datos y el ruido.