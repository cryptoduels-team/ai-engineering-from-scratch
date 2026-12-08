## Por qué los ranks y no las puntuaciones

Las puntuaciones de BM25 no tienen límite superior y cambian con el corpus. Las similitudes de coseno van de -1 a 1. Una suma ponderada de las dos puntuaciones crudas necesita un peso nuevo para cada corpus. RRF (fusión de rangos) usa solo los ranks, así que no necesita ajuste para combinar dos recuperadores (retrievers).

## Qué hace k

Con $k = 60$, el rank 1 aporta $1/61$ y el rank 10 aporta $1/70$. Los valores caen lentamente, así que un documento muy abajo en una lista aún cuenta. Un $k$ pequeño da la mayor parte del peso a los ranks altos. El valor 60 viene del paper de 2009 que introdujo RRF.

## Un documento en solo una lista

Un documento que un recuperador no encuentra no recibe puntuación de esa lista. Puede quedar bien posicionado igualmente cuando la otra lista lo pone cerca del top. Esta es la ganancia principal de la búsqueda híbrida: cada recuperador cubre las consultas que el otro pierde.

## Regla de desempate

El código de la lección ordena solo por puntuación. El orden de Python es estable, así que los empates conservan el orden en que los ids aparecen primero. Este problema fija que el id de documento más bajo va primero, así que la salida no depende del orden de las listas.

## Hacia dónde va esto

El capstone envía los documentos top de la lista fusionada a un reranker. La lección de evaluación mide después el recall de la lista fusionada contra cada recuperador por separado.