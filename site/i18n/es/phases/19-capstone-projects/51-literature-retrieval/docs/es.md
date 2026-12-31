# Recuperación de literatura

> Una hipótesis es barata. Saber si alguien ya la demostró es la parte cara. Construye la capa de recuperación que responde a esa pregunta antes de que el runner levante un sandbox.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 19, pista A, lecciones 20-29
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Modelar un registro breve del artículo con los campos que leerá el bucle posterior.
- Construir un índice BM25 sobre los abstracts usando solo estructuras de datos de la stdlib.
- Recorrer un grafo de citas para descubrir papers que la búsqueda léxica pasó por alto.
- Deduplicar los hits de las pasadas léxica y de grafo mediante un paper id estable.
- Envolver dos APIs externas mock detrás de un único cliente de modo que el punto de llamada aguas arriba no cambie cuando lleguen los endpoints reales.

## Por qué dos pasadas de recuperación

Una búsqueda por palabras clave sobre los abstracts devuelve papers que comparten vocabulario con la consulta. Eso cubre la mayor parte de la superficie. Se pierden dos casos. El primero es cuando el paper fundacional usa vocabulario distinto; por ejemplo, una consulta por "sparse attention" no encuentra un paper titulado "block selection in transformer routing." El segundo es cuando el paper relevante es un trabajo posterior que cita un ancla conocida; es más eficiente encontrar el ancla y avanzar a partir de ella que atacar por fuerza bruta el pool de abstracts.

La lección construye ambas pasadas. BM25 sobre los abstracts captura los hits léxicos. Un recorrido del grafo de citas expande un conjunto semilla hacia adelante y hacia atrás uno o dos saltos. La union se deduplica por paper id y se ordena por una pequeña puntuación combinada.

## La estructura del Paper

```text
Paper
  id          : str           (identificador estable, «p001» para the mock corpus)
  title       : str
  abstract    : str
  year        : int
  authors     : list[str]
  references  : list[str]     (paper ids this paper cites)
  citations   : list[str]     (paper ids that cite this paper)
  source      : str           (which mock api supplied it, "arxiv" or "s2")
```

Los campos references y citations forman el grafo de citas dirigido. Las dos APIs mock devuelven campos que se superponen pero no son idénticos, por lo que el cargador del corpus hace la union sobre `id`.

```figure
cg-citation-hops
```

## Arquitectura

```mermaid
flowchart TD
    Q[cadena de consulta] --> A[cliente simulado de arXiv]
    Q --> S[cliente simulado de Semantic Scholar]
    A --> L[cargar corpus]
    S --> L
    L --> B[índice bm25]
    L --> G[grafo de citas]
    Q --> B
    B --> R1[aciertos léxicos]
    R1 --> H[expandir saltos 1 a 2]
    G --> H
    H --> R2[aciertos del grafo]
    R1 --> M[fusionar y deduplicar]
    R2 --> M
    M --> O[lista de papers ordenada]
```

El cliente de recuperación realiza ambas pasadas y combina los resultados. Recibe una consulta y devuelve los artículos ordenados por relevancia. Cada artículo incluye campos de puntuación (`bm25_score`, `graph_distance`, `recency_score`, `final_score`) que explican su posición.

## BM25 desde cero

La implementación es el Okapi BM25 estándar con los parámetros por defecto `k1=1.5`, `b=0.75`. El índice son dos diccionarios: `term -> doc_frequency` y `term -> list of (doc_id, term_count)`. La longitud del documento es el número de tokens del abstract. La longitud media del documento se calcula una vez, al construir el índice. Puntuar una consulta es una suma, sobre los términos de la consulta, de `idf * tf_norm`, donde `tf_norm` es la frecuencia de término normalizada por longitud estándar de BM25.

El tokenizador es `lower` seguido de un split por caracteres no alfanuméricos. No se aplica stemming. Un sistema en producción usaría un stemmer pequeño. La interfaz se mantiene igual.

```math
\begin{aligned}
\text{idf}(t) &= \log\!\left(\frac{N - \text{df} + 0.5}{\text{df} + 0.5} + 1.0\right) \\
\text{tf\_norm}(t) &= \frac{f \cdot (k_1 + 1)}{f + k_1 \cdot \left(1 - b + b \cdot \text{dl} / \text{avgdl}\right)} \\
\text{puntuación}(d, q) &= \sum_{t \in q} \text{idf}(t) \cdot \text{tf\_norm}(t)
\end{aligned}
```

## Recorrido del grafo de citas

El grafo se construye una vez a partir del corpus. Las aristas hacia adelante van de un paper a sus references. Las aristas hacia atrás van de un paper a sus citations. El recorrido es una búsqueda en anchura sembrada con los primeros hits de BM25, con un tope de dos saltos.

Dos saltos es un límite deliberado. Un salto es demasiado superficial; el agente muchas veces quiere el ancestro o el descendiente inmediato. Tres saltos hace explotar el tamaño del resultado en un grafo conexo y tiende a desviarse del tema. La lección expone el límite de saltos como un parámetro de configuración para que un bucle posterior pueda hacerlo más estricto.

## Deduplicación y ranking

Las dos pasadas devuelven conjuntos que se superponen. El merge usa el paper id como clave. Para cada paper, la puntuación final es una combinación ponderada.

```text
final_score = w_bm25 * bm25_score_norm
            + w_graph * graph_score
            + w_recency * recency_score
```

`bm25_score_norm` es la puntuación BM25 dividida por la puntuación BM25 máxima del conjunto fusionado (de modo que el campo queda entre cero y uno). `graph_score` vale uno para los hits léxicos directos, luego `0.6` para un salto, `0.3` para dos saltos, y cero en cualquier otro caso. `recency_score` es una rampa lineal desde cero en el año mínimo del corpus hasta uno en el máximo.

Los pesos por defecto son `0.5`, `0.3`, `0.2`. Los pesos son configuración; para un tema estancado se podría bajar la recencia, mientras que un tema en rápida evolución la sube.

## Corpus mock

El corpus es de cien papers, generados por `build_corpus()`. Cada paper tiene un título y un abstract escritos a mano sobre uno de cinco temas: dispersión de atención, aumentación con recuperación, adaptadores de bajo rango, destilación de datasets y harness de evaluación. Las references y las citations están conectadas de modo que cada tema forme un subgrafo conexo con unas pocas aristas entre temas distintos.

Los dos clientes de API mock (`ArxivMockClient`, `SemanticScholarMockClient`) leen del mismo corpus pero exponen campos distintos. Arxiv devuelve title, abstract, year y authors. Semantic Scholar añade references y citations. El cliente de recuperación hace la union sobre id; el manejo de discrepancias de campos entre clientes se deja para una lección posterior.

## Lo que leen las lecciones 52 y 53

El runner de la lección cincuenta y dos lee `paper.id`, `paper.title` y las tres primeras oraciones del abstract como contexto para el experimento. El evaluador de la lección cincuenta y tres lee `paper.year` y `paper.references` para atribuir un baseline a un paper concreto.

El cliente de recuperación devuelve un `RetrievalResult` con la lista ordenada y las métricas de cada consulta: cantidad de resultados, puntuación media, puntuación máxima y tiempo total transcurrido. El ejecutor las registra para que el sistema de observabilidad pueda mostrar cómo evoluciona la calidad.

## Cómo leer el código

`code/main.py` define `Paper`, `ArxivMockClient`, `SemanticScholarMockClient`, `BM25Index`, `CitationGraph`, `RetrievalClient` y una demo determinista. Los clientes mock y el corpus están en el mismo archivo para que la lección siga siendo portátil. La implementación de BM25 es una sola clase, de sesenta líneas. El recorrido del grafo es un único método.

`code/tests/test_retrieval.py` cubre el camino léxico, el camino del grafo, el merge, la deduplicación y la consulta vacía.

## Dónde encaja esto

La lección cincuenta produce una hipótesis. La lección cincuenta y una busca en la literatura para ver si esa hipótesis ya está resuelta. La lección cincuenta y dos ejecuta el experimento si no lo está. La lección cincuenta y tres lee tanto el resultado de la recuperación como las métricas del experimento para escribir el veredicto. El cliente de recuperación es la etapa más barata de las cuatro y se ejecuta primero en el orquestador.