## Pista 1

Escribe el paso primero y pruébalo a mano. Inicia cada fila con $m = -\infty$, $l = 0$ y un acumulador de ceros.

## Pista 2

La suma vieja y el acumulador viejo se calcularon relativo al máximo viejo. Cuando el máximo crece, multiplica ambos por $e^{m - m'}$ para moverlos al nuevo máximo. Olvida este factor en uno de los dos y la salida sale mal.

## Pista 3

`np.exp(-np.inf)` es exactamente 0, pero `-np.inf - (-np.inf)` es NaN. Usa `np.where(np.isneginf(m_new), 0.0, m_new)` como el máximo dentro de las exponenciales.

## Pista 4

Recorre con `range(0, Tk, block_size)` y corta `K[start:stop]` con `stop = min(start + block_size, Tk)`. Para la máscara causal, compara `np.arange(start, stop)` con los índices de consulta `np.arange(Tq)`.