Adam mantiene dos medias en ejecución para cada parámetro: la media del gradiente y la media del gradiente al cuadrado. Divide la primera por la raíz cuadrada de la segunda, así que cada parámetro tiene su propio tamaño de paso. AdamW añade un decay de pesos que no pasa por estas medias. Escribes un paso de Adam como función pura: recibe el estado y devuelve un estado nuevo.

## Tarea

Escribe dos funciones.

1. `init_adam_state(params)` devuelve el estado inicial: un dict con `"m"` y `"v"` como arrays de ceros float con la forma de `params`, y `"t"` igual al int `0`.
2. `adam_step(params, grads, state, lr, beta1, beta2, epsilon, weight_decay)` hace una actualización y devuelve `(new_params, new_state)`.

Un paso calcula, en este orden:

$$t \leftarrow t + 1$$
$$m \leftarrow \beta_1 m + (1 - \beta_1) g, \qquad v \leftarrow \beta_2 v + (1 - \beta_2) g^2$$
$$\hat m = \frac{m}{1 - \beta_1^t}, \qquad \hat v = \frac{v}{1 - \beta_2^t}$$
$$\theta \leftarrow \theta (1 - \eta \lambda) - \eta \frac{\hat m}{\sqrt{\hat v} + \epsilon}$$

El contador crece antes de la corrección de sesgo, así que el primer paso usa $t = 1$. Todas las operaciones son elemento a elemento. El factor de decay multiplica los parámetros antiguos, como en la clase `AdamW` del código de la lección. Con `weight_decay = 0` el paso es Adam plano.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `params` | arreglo de tipo float | cualquier forma | los parámetros $\theta$ antes del paso |
| `grads` | arreglo de tipo float | igual que `params` | el gradiente $g$ |
| `state` | dict | | `"m"` y `"v"`: arrays float con la forma de `params`. `"t"`: int, el número de pasos hechos |
| `lr` | float | escalar | la tasa de aprendizaje $\eta$, por defecto `0.001` |
| `beta1` | float | escalar | por defecto `0.9` |
| `beta2` | float | escalar | por defecto `0.999` |
| `epsilon` | float | escalar | por defecto `1e-8`, se añade después de la raíz cuadrada |
| `weight_decay` | float | escalar | el decay desacoplado $\lambda$, por defecto `0.0` |

- `adam_step` devuelve una tupla. El primer elemento es un arreglo de tipo float con la forma de `params`. El segundo es un dict nuevo con las claves `"m"`, `"v"` y `"t"`.

## Restricciones

- Los arrays tienen como mucho 100 elementos.
- No cambies `params`, `grads` ni los arrays de `state`. Devuelve arrays nuevos.
- Usa solo NumPy.

## Ejemplos

```python
params = np.array([1.0, -2.0, 0.5])
grads = np.array([0.1, -0.3, 2.0])
state = init_adam_state(params)
params, state = adam_step(params, grads, state, lr=0.1)
params
state
```

```text
array([ 0.90000001, -1.9       ,  0.4       ])
{'m': array([ 0.01, -0.03,  0.2 ]), 'v': array([1.e-05, 9.e-05, 4.e-03]), 't': 1}
```

```python
params, state = adam_step(params, np.array([0.2, 0.1, -1.0]), state, lr=0.1)
params
state
```

```text
array([ 0.80348181, -1.85997815,  0.3733663 ])
{'m': array([ 0.029, -0.017,  0.08 ]), 'v': array([4.999e-05, 9.991e-05, 4.996e-03]), 't': 2}
```

```python
params = np.array([1.0, -2.0, 0.5])
adam_step(params, np.array([0.1, -0.3, 2.0]), init_adam_state(params), lr=0.1, weight_decay=0.5)[0]
```

```text
array([ 0.85000001, -1.8       ,  0.375     ])
```
