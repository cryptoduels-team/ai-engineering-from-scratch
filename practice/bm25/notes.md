## Qué hace k1

El peso del término $f (k_1 + 1) / (f + k_1)$ crece con $f$ pero nunca pasa $k_1 + 1$. La décima ocurrencia de un término suma mucho menos que la primera. Un $k_1$ pequeño satura rápido. Un $k_1$ grande se comporta más como la frecuencia cruda del término.

## Qué hace b

Con $b = 1$, un documento con el doble de la longitud media necesita aproximadamente el doble de ocurrencias del término para el mismo peso. Con $b = 0$, la longitud no tiene efecto. El valor por defecto $b = 0.75$ se sitúa entre los dos.

## Por qué el 1 + en el idf

El idf clásico de Robertson $\ln((N - n + 0.5) / (n + 0.5))$ es negativo cuando un término aparece en más de la mitad de los documentos. Un peso negativo deja que una palabra común hunda un buen documento. El 1 + mantiene todos los idf por encima de 0. Lucene usa la misma forma.

## Regla de desempate

La lección ordena tuplas `(score, index)` con `reverse=True`, así que con empates de puntuación el índice mayor va primero. Este problema fija el índice menor primero, para coincidir con los otros problemas de recuperación. Los empates son comunes en BM25, porque todo documento sin un término de la consulta puntúa exactamente 0.

## Cómo seguir

En el proyecto final de recuperación híbrida se consulta este índice en paralelo con una búsqueda densa. Las dos listas se combinan mediante la fusión de posiciones recíprocas.