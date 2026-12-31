## Pista 1

Mantén un dict del id del documento a su puntuación. Un `collections.defaultdict(float)` inicia cada id nuevo en 0.

## Pista 2

Las posiciones empiezan en 1. `enumerate(ranking, start=1)` da la posición de cada id.

## Pista 3

Empareja cada lista con su peso con `zip`. Comprueba primero la longitud de `weights`, porque `zip` se detiene en la entrada más corta sin dar error.

## Pista 4

Ordena los pares `(doc_id, score)` con la clave `(-score, doc_id)`. El signo menos pone primero las puntuaciones altas, y el id del documento desempata.