## Pista 1

Calcula `avgdl` una sola vez a partir de las longitudes de todos los documentos. Cuenta los tokens de cada documento con `collections.Counter`.

## Pista 2

Para `n(t)`, cuenta documentos, no ocurrencias. Un documento que contiene el término tres veces suma 1 a `n(t)`.

## Pista 3

Recorre la lista de la consulta tal cual. No la conviertas en un set, porque un término repetido en la consulta debe sumar su peso de nuevo.

## Pista 4

El factor de longitud es `1 - b + b * dl / avgdl`. Vale 1 para un documento de longitud media. Multiplícalo por `k1` y suma `f` para obtener el denominador. Para clasificar los resultados, ordena los índices por la clave `(-score, index)`.