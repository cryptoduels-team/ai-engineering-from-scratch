## Pista 1

`np.max(np.abs(tensor), axis=1, keepdims=True)` da la magnitud más grande de cada fila con forma `(rows, 1)`. Se difunde contra la matriz.

## Pista 2

Usa `np.where(abs_max > 0, abs_max / qmax, 1.0)` para que una fila de ceros nunca divida 0 entre 0.

## Pista 3

En `dequantize`, haz reshape de un arreglo de escala 1D a `(rows, 1)` antes de multiplicar. Una multiplicación simple lo difunde a lo largo de las columnas.

## Pista 4

Las filas con valores atípicos son solo seis de 64. Con una escala para cada fila, las otras 58 filas obtienen un paso fijado por sus propios pesos, unas diez veces más pequeño que el paso que fija el valor atípico.