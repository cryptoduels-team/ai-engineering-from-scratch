## Pista 1

Lee `m`, `v` y `t` del estado anterior. Calcula los nuevos valores con expresiones de array completo. Devuélvelos en un dict nuevo.

## Pista 2

Suma 1 a `t` antes de calcular la corrección de sesgo. En el primer paso $1 - \beta_1^1 = 0.1$, así que $\hat m$ queda exactamente igual al gradiente.

## Pista 3

Pon `epsilon` después de la raíz cuadrada: `np.sqrt(v_hat) + epsilon`. Dentro de la raíz cuadrada es mucho mayor que un $\hat v$ pequeño y el paso se vuelve demasiado pequeño.

## Pista 4

Para AdamW, no sumes `weight_decay * params` al gradiente. Multiplica los parámetros anteriores por `1 - weight_decay * lr` y luego resta el update de Adam.