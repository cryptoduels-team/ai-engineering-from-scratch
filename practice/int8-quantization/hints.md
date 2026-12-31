## Pista 1

La escala usa la magnitud. Toma `np.max(np.abs(tensor))`, no `np.max(tensor)`. Un tensor con un valor negativo grande todavía debe caber en el rango.

## Pista 2

Divide por la escala, redondea con `np.round`, recorta a `[-127, 127]`, y solo entonces convierte con `.astype(np.int8)`. Una conversión sin el redondeo corta la fracción.

## Pista 3

Para el caso por fila, toma el máximo sobre `axis=1` con `keepdims=True`. Las escalas entonces tienen forma `(R, 1)` y se difundan contra el tensor `(R, C)`.

## Pista 4

Usa `np.where` para poner `1.0` en lugar de la escala de una fila cuyo máximo es 0. Devuelve las escalas con `reshape(-1)`, para que una fila dé forma `(1,)` y no un escalar.