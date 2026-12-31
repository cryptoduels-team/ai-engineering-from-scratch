## Por qué el merge no debe solaparse

El par `(a, a)` en `[a, a, a]` hace match en la posición 0 y en la posición 1. Ambos matches usan el símbolo del medio. Un símbolo no puede formar parte de dos símbolos nuevos, así que el escaneo salta más allá de un match. El resultado `[new, a]` conserva cada símbolo original exactamente una vez. La decodificación devuelve después los mismos bytes.

## Por qué una regla de desempate fija

Los conteos de pares empatan a menudo en un corpus pequeño. El `max` de Python sobre un dict devuelve la primera clave con el conteo más alto, y esa clave depende del orden en que entraron las palabras. Una regla de desempate sobre el par mismo hace que el entrenamiento sea determinista. Dos ejecuciones sobre el mismo corpus dan entonces la misma tabla de merges, y el mismo texto da los mismos ids.

## Por qué el conteo mínimo es 2

Un par que aparece una sola vez ahorra un símbolo en una palabra. Agrega al vocabulario un id que el modelo casi nunca ve. El proyecto final detiene el entrenamiento en ese punto.

## Velocidad

Este bucle cuenta todos los pares de nuevo después de cada merge. Un trainer de producción mantiene los conteos de pares y actualiza solo las palabras que contienen el par fusionado. El resultado es el mismo.

## Cómo seguir

El encoder aplica la lista de merges en orden de entrenamiento a texto nuevo. La lección del tokenizador en la fase de LLM agrega pre-tokenización y tokens especiales alrededor de este mismo paso de merge.