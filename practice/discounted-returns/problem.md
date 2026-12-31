REINFORCE escala el gradiente de cada acción por el retorno que la sigue. Este retorno es la recompensa por venir: la suma descontada de las recompensas de ese paso hasta el final del episodio. Un búfer de trayectorias suele guardar varios episodios en un array, con un indicador que marca el final de cada episodio.

## Tarea

Escribe tres funciones.

1. `returns_to_go(rewards, gamma)` devuelve la recompensa por venir de un episodio. Para un episodio de longitud $T$, $G_{T-1} = r_{T-1}$ y $G_t = r_t + \gamma G_{t+1}$ para $t < T - 1$.
2. `batch_returns(rewards, dones, gamma)` devuelve la recompensa por venir para un lote de episodios unidos en un array. Cuando `dones[t]` es `True`, el paso $t$ es el último de su episodio, así que $G_t = r_t$. Si no, $G_t = r_t + \gamma G_{t+1}$. El último paso del lote no tiene paso siguiente. Usa $G_{t+1} = 0$ ahí, también cuando su indicador de fin de episodio es `False`.
3. `normalize(returns)` devuelve $(G - \mu) / (\sigma + 10^{-8})$. Aquí $\mu$ es la media y $\sigma$ la desviación estándar poblacional (`ddof = 0`). Cuando el array tiene menos de 2 valores, devuelve una copia de los valores sin cambios.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `rewards` | arreglo de tipo float | `(T,)` | la recompensa en cada paso |
| `dones` | array bool | `(T,)` | `True` en el último paso de cada episodio |
| `gamma` | float | escalar | el factor de descuento, de 0 a 1 |
| `returns` | arreglo de tipo float | `(T,)` | retornos a normalizar |

Cada función devuelve un arreglo de tipo float de forma `(T,)`.

## Restricciones

- `1 <= T <= 1000` y `0 <= gamma <= 1`.
- No cambies los arrays de entrada.
- Usa solo NumPy.

## Ejemplos

```python
returns_to_go(np.array([1.0, 0.0, 2.0]), 0.9)
```

```text
[2.62 1.8  2.  ]
```

```python
rewards = np.array([1.0, 1.0, 1.0, 1.0, 1.0])
dones = np.array([False, True, False, False, True])
batch_returns(rewards, dones, 0.5)
```

```text
[1.5  1.   1.75 1.5  1.  ]
```

```python
normalize(np.array([1.0, 2.0, 3.0, 4.0]))
```

```text
[-1.34164077 -0.44721359  0.44721359  1.34164077]
```
