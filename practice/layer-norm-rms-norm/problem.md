Un transformer normaliza el vector de cada token antes de la atención y antes del bloque feed-forward. LayerNorm centra cada vector y lo divide por su desviación estándar. RMSNorm se salta el centrado y divide por la raíz de la media cuadrática. Los LLMs modernos usan RMSNorm porque es más barato y funciona igual de bien.

## Tarea

Escribe dos funciones.

1. `layer_norm(x, gamma, beta, eps=1e-5)` devuelve el LayerNorm de `x` sobre el último eje.
2. `rms_norm(x, weight, eps=1e-6)` devuelve el RMSNorm de `x` sobre el último eje.

Para cada vector $x$ de longitud $D$ a lo largo del último eje:

$$\mu = \frac{1}{D} \sum_j x_j, \quad \sigma^2 = \frac{1}{D} \sum_j (x_j - \mu)^2, \quad \text{LayerNorm}(x)_j = \gamma_j \frac{x_j - \mu}{\sqrt{\sigma^2 + \epsilon}} + \beta_j$$

$$\text{RMSNorm}(x)_j = w_j \frac{x_j}{\sqrt{\frac{1}{D} \sum_k x_k^2 + \epsilon}}$$

La varianza es la varianza sesgada. Divide por $D$, no por $D - 1$. El `eps` va dentro de la raíz cuadrada en ambas funciones.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `x` | arreglo de tipo float | `(..., D)` | los vectores a normalizar, con cero o más ejes iniciales |
| `gamma` | arreglo de tipo float | `(D,)` | la escala LayerNorm de cada atributo |
| `beta` | arreglo de tipo float | `(D,)` | el desplazamiento LayerNorm de cada atributo |
| `weight` | arreglo de tipo float | `(D,)` | la escala RMSNorm de cada atributo |
| `eps` | float | | el número pequeño añadido dentro de la raíz cuadrada |

- Ambas funciones devuelven un arreglo de tipo float con la forma de `x`.

## Restricciones

- `x` tiene de 1 a 4 ejes. `1 <= D <= 1024`.
- Un vector puede ser constante o todo ceros. La salida no debe contener NaN.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
x = np.array([[1.0, 2.0, 3.0, 4.0], [2.0, -2.0, 0.0, 4.0]])
gamma = np.array([1.0, 1.0, 2.0, 0.5])
beta = np.array([0.0, 0.5, 0.0, -1.0])
layer_norm(x, gamma, beta)
```

```text
[[-1.34163542  0.05278819  0.89442361 -0.32918229]
 [ 0.44721315 -0.84163944 -0.8944263  -0.32918028]]
```

```python
rms_norm(x, gamma)
```

```text
[[ 0.36514835  0.73029669  2.19089008  0.73029669]
 [ 0.81649651 -0.81649651  0.          0.81649651]]
```
