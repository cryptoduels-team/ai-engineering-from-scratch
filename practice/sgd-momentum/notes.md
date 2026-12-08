## Por qué ayuda el momentum

Con un gradiente constante $g$, la velocidad después de $k$ pasos es $g (1 - \beta^k) / (1 - \beta)$. Para $\beta = 0.9$, el paso crece hasta 10 veces el paso de gradiente plano en una dirección consistente. Cuando el gradiente cambia de signo de un paso a otro, los términos se cancelan y la velocidad se queda pequeña. Por esto el momentum se mueve rápido a lo largo de un valle y despacio a través de él.

## Dos convenciones

La lección suma el gradiente crudo: $v \leftarrow \beta v + g$. Algunos textos usan un promedio: $v \leftarrow \beta v + (1 - \beta) g$. Los dos dan la misma dirección, pero el segundo tiene un paso $1 - \beta$ veces más pequeño. Cuando copies una tasa de aprendizaje de un paper o un framework, comprueba qué convención usa.

## Nesterov

El momentum de Nesterov mira hacia adelante. Calcula el gradiente en el punto donde la velocidad va a llevar los parámetros. Cuando la velocidad apunta más allá del mínimo, el gradiente de mira adelante ya apunta de regreso, así que el método corrige antes. En el ejemplo cuadrático, la trayectoria de Nesterov se pasa menos del objetivo.

## Hacia dónde va esto

Adam conserva el mismo primer momento, pero como un promedio con el factor $1 - \beta_1$ y una corrección de sesgo. La lección de las programaciones de la tasa de aprendizaje cambia `lr` de un paso a otro alrededor de la misma actualización.