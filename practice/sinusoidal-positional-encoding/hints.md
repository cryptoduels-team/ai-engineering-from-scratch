## Pista 1

Empieza con un arreglo de ceros de forma `(max_len, d_model)`. Los ceros dan la última columna para un `d_model` impar.

## Pista 2

Haz una columna de posiciones de forma `(max_len, 1)` y una fila de índices de pares de forma `(1, d_model // 2)`. El broadcasting da la tabla de ángulos de forma `(max_len, d_model // 2)`.

## Pista 3

El exponente es `2 * i / d_model`. Divide por `d_model`, también cuando sea impar.

## Pista 4

Escribe los senos en las columnas `0, 2, 4, ...` y los cosenos en las columnas `1, 3, 5, ...`. Con `half = d_model // 2`, los slices `0:2 * half:2` y `1:2 * half:2` seleccionan exactamente estas columnas.