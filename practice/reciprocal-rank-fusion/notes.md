## Por qué las posiciones y no las puntuaciones

Las puntuaciones de BM25 dependen del corpus y no tienen un límite superior universal. La similitud del coseno va de -1 a 1. Para combinar directamente ambas puntuaciones con una suma ponderada, puede hacer falta ajustar los pesos a cada corpus. La fusión de posiciones recíprocas (RRF) evita ese problema porque solo utiliza las posiciones de los documentos.

## Qué hace k

Con $k = 60$, la posición 1 aporta $1/61$ y la posición 10 aporta $1/70$. Los valores caen lentamente, así que un documento muy abajo en una lista aún cuenta. Un $k$ pequeño da la mayor parte del peso a las primeras posiciones. El valor 60 viene del artículo de 2009 que introdujo RRF.

## Un documento en solo una lista

Un documento que un recuperador no encuentra no recibe puntuación de esa lista. Puede quedar bien posicionado igualmente cuando la otra lista lo pone en las primeras posiciones. Esta es la ganancia principal de la búsqueda híbrida: cada recuperador cubre las consultas que el otro pierde.

## Regla de desempate

El código de la lección ordena solo por puntuación. El orden de Python es estable, así que los empates conservan el orden en que los ids aparecen primero. Este problema fija que el id de documento más bajo va primero, así que la salida no depende del orden de las listas.

## Cómo seguir

El proyecto final envía los primeros documentos de la lista combinada a un reordenador. La lección de evaluación compara la exhaustividad de esa lista con la que consigue cada método de recuperación por separado.