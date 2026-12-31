La iteración de potencia encuentra el autovector principal de una matriz con solo productos de matrices. Multiplica un vector por la matriz una y otra vez, y el vector gira hacia el autovector con el mayor autovalor en valor absoluto. La lección de SVD lo usa sobre $A^T A$ para hallar cada valor singular. PCA lo usa para hallar la primera componente principal.

## Tarea

Escribe dos funciones.

1. `fix_sign(v)` devuelve una copia de `v` con signo fijo. Encuentra el índice de la entrada de mayor valor absoluto. En un empate, usa el primero de esos índices. Cuando esa entrada es negativa, devuelve `-v`. Si no, devuelve una copia de `v`.
2. `power_iteration(M, v0, num_iters=200, tol=1e-10)` devuelve `(eigenvalue, vector, iters)` para el autovalor de `M` de mayor valor absoluto.

Haz estos pasos en `power_iteration`.

1. Fija $v = v_0 / \|v_0\|$.
2. Repite para $k = 1, 2, \ldots,$ `num_iters`:
    - Calcula $w = M v$.
    - Cuando $\|w\| <$ `tol`, para y devuelve `(0.0, fix_sign(v), k)`.
    - Fija $v_{new} = w / \|w\|$.
    - Cuando $|v_{new} \cdot v| > 1 -$ `tol`, fija $v = v_{new}$ y para.
    - Si no, fija $v = v_{new}$.
3. `iters` es el valor de $k$ en la parada. Cuando no se produce parada, `iters` es `num_iters`.
4. El autovalor es el cociente de Rayleigh $v^T M v$ del $v$ final.
5. Devuelve `(eigenvalue, fix_sign(v), iters)`.

La prueba usa el valor absoluto del producto punto. Un mayor autovalor negativo invierte el signo de $v$ en cada paso, y la prueba aun así debe parar.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `v` | arreglo de tipo float | `(n,)` | el vector para `fix_sign` |
| `M` | arreglo de tipo float | `(n, n)` | una matriz simétrica |
| `v0` | arreglo de tipo float | `(n,)` | el vector de arranque, no todo ceros |
| `num_iters` | int | escalar | el máximo número de iteraciones |
| `tol` | float | escalar | la tolerancia para las dos pruebas de parada |

- `fix_sign` devuelve un arreglo de tipo float de forma `(n,)`.
- `power_iteration` devuelve una tupla: un `float` de Python, un arreglo de tipo float de forma `(n,)` de longitud 1, y un `int`.

## Restricciones

- `1 <= n <= 50` y `1 <= num_iters <= 5000`.
- `M` es simétrica. Su mayor autovalor en valor absoluto tiene un hueco con el siguiente.
- No cambies los arrays de entrada.
- Usa solo NumPy. No llames a `np.linalg.eig` ni a `np.linalg.eigh`.

## Ejemplos

```python
fix_sign(np.array([0.1, -0.9, 0.3]))
```

```text
[-0.1  0.9 -0.3]
```

```python
M = np.array([[4.0, 1.0, 0.0], [1.0, 3.0, 1.0], [0.0, 1.0, 2.0]])
power_iteration(M, np.array([0.0, 0.0, -1.0]))
```

```text
(4.732050806909286, array([0.78866387, 0.57736154, 0.21133613]), 26)
```

```python
power_iteration(M, np.array([1.0, 1.0, 1.0]), num_iters=3)
```

```text
(4.71702331523475, array([0.73272722, 0.62549884, 0.26807093]), 3)
```

El vector de arranque del segundo ejemplo es negativo. La regla de signo vuelve positiva la entrada mayor, así que los dos resultados usan el mismo signo de autovector.
