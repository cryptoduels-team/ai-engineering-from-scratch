## Pista 1

Compara `rng.random(x.shape)` con `p`. El resultado es un arreglo bool con la forma de `x`. Una entrada se conserva cuando el número aleatorio es al menos `p`.

## Pista 2

Multiplica `x` por la máscara. numpy trata `True` como 1 y `False` como 0. Luego divide por `1 - p`, no por `p`.

## Pista 3

El paso de retropropagación aplica la misma operación al gradiente: la misma máscara y la misma escala. No generes una máscara nueva.

## Pista 4

En modo inferencia retorna temprano, antes de cualquier llamada a `rng`. Usa `x.copy()` para que quien llama reciba un arreglo nuevo.