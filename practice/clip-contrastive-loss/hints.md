## Pista 1

`np.linalg.norm(x, axis=-1, keepdims=True)` da la longitud de cada fila con forma `(N, 1)`. Divide por eso para obtener filas unitarias.

## Pista 2

La pérdida de texto es la pérdida de imagen aplicada a la transpuesta de los logits. Cada columna de $S$ se convierte en una fila de $S^\top$.

## Pista 3

Escribe un log-softmax sobre el último eje que reste primero el máximo de la fila. La diagonal del log-softmax da la log-probabilidad de cada match correcto.

## Pista 4

El gradiente del término de imagen es $(R - I_N) / N$. El gradiente del término de texto es $(C - I_N) / N$, donde $C$ es la transpuesta del softmax por fila de $S^\top$. La pérdida es la media de los dos términos, así que sumarlos y dividir entre 2.