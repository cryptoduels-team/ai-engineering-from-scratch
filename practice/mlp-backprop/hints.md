## Hint 1

Guarda en la cache la activación oculta $a_1$ y la salida $a_2$. El paso backward las necesita, y la derivada de la sigmoid usa solo su salida: $\sigma'(z) = \sigma(z)(1 - \sigma(z))$.

## Hint 2

Empieza en la pérdida. La media corre sobre todos los elementos de la salida, así que $\partial L / \partial a_2 = 2 (a_2 - y) / (N \cdot n_{out})$. Usa `a2.size` para el conteo.

## Hint 3

Multiplica por la derivada local para pasar de $a_2$ a $z_2$. Luego $\partial L / \partial W_2 = a_1^T \, \partial L / \partial z_2$. El sesgo se suma a cada fila, así que su gradiente es la suma de $\partial L / \partial z_2$ sobre el eje del batch.

## Hint 4

Devuelve el gradiente a través de los pesos con $\partial L / \partial a_1 = (\partial L / \partial z_2) W_2^T$. Luego repite los mismos tres pasos para la capa oculta, con $x$ en lugar de $a_1$.

## Hint 5

La sigmoid de un número muy negativo llama a `np.exp` con un número muy grande. Recorta la pre-activación a un rango como $[-500, 500]$ antes de `np.exp`, para que no ocurra ningún aviso de desbordamiento.