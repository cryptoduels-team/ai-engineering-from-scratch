## Pista 1

Calcula las razones (ratios) a partir de la diferencia de las log-probabilidades. No calcules `np.exp(logp_new) / np.exp(logp_old)`, porque ambas exponenciales pueden ser 0.

## Pista 2

`np.clip(r, 1 - eps, 1 + eps)` da la razón recortada. `np.minimum` toma el término menor para cada muestra. PPO maximiza la media del min, así que la pérdida es menos esa media.

## Pista 3

Crea una máscara booleana para las muestras recortadas. Úsala tanto para la fracción recortada como para el gradiente. La fracción es la media de la máscara.

## Pista 4

En una muestra sin recorte, el término es $r A$, y $dr / d\log\pi_{new} = r$. En una muestra recortada, el término es una constante. Así que el gradiente es $-r A / N$ o 0. `np.where` elige entre los dos.