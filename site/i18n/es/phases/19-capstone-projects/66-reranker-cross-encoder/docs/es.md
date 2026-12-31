# Reordenación de resultados con un codificador cruzado

> Un bi-encoder incrusta la consulta y el documento de forma independiente. Un cross-encoder los concatena y los lee a la vez. El cross-encoder es el lector más inteligente y el más lento. Usado como segunda etapa sobre el top-k del bi-encoder, se amortiza.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 11 lección 06 (RAG), Fase 11 lección 07 (RAG avanzado); fundamentos de la Track B de la Fase 19 (lecciones 20-29); Fase 19 lección 65 (recuperación híbrida que alimenta esta etapa)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Distinguir un retriever bi-encoder de un reranker cross-encoder por su forma de entrada, su número de parámetros y su costo por consulta.
- Implementar un cross-encoder pequeño desde cero como un bloque transformer que consume una secuencia (consulta, documento) empaquetada y emite un único escalar de relevancia.
- Conectar un pipeline de dos etapas recuperar-luego-reordenar: recuperar el top-N con un retriever barato, reordenar de N a top-K con el cross-encoder y devolver K.
- Medir el compromiso latencia-calidad sobre un corpus fixture pequeño y elegir el N adecuado para un presupuesto de latencia dado.

## El problema

Un bi-encoder mapea la consulta y el documento al mismo espacio vectorial y ordena por coseno. Las dos codificaciones nunca se ven entre sí. El modelo tiene que comprimir todo lo útil de un documento en un único vector, a ciegas ante la consulta. Esto es rápido - un embedding por documento en tiempo de indexación y uno por consulta en tiempo de consulta - y es la única forma de ordenar a escala de corpus.

El costo es la precisión. Dos documentos con el mismo tema general pueden tener embeddings casi idénticos incluso cuando uno de ellos responde a la consulta y el otro no. El bi-encoder no puede distinguirlos.

Un cross-encoder resuelve esto leyendo la consulta y el documento juntos. El modelo recibe `[query] [SEP] [document]` como una única secuencia, aplica atención completa sobre la unión y produce un único escalar de relevancia. Cada token del documento puede atender a cada token de la consulta. El modelo decide la puntuación con contexto completo.

El costo es el rendimiento. Mientras el bi-encoder computa los embeddings una vez y consulta indefinidamente, el cross-encoder se ejecuta una vez por par (consulta, documento). Para un corpus de 10 millones de documentos eso son 10 millones de pases forward por consulta. Inejecutable dentro de un presupuesto de petición.

La solución es el escalonamiento. Usa el bi-encoder para recuperar el top-N. Usa el cross-encoder para reordenar el N a un top-K. N es pequeño (de 50 a 200) y la mejora de calidad del cross-encoder se concentra donde importa. La latencia total se mantiene dentro del presupuesto de petición. La calidad total es la calidad del cross-encoder, limitada por el recall del bi-encoder a N.

## El concepto

```mermaid
flowchart LR
  Query[Consulta] --> Bi[Recuperador con codificador dual]
  Corpus[Corpus] --> Bi
  Bi --> TopN[Candidatos top-N]
  TopN --> Cross[Codificador cruzado]
  Query --> Cross
  Cross --> TopK[Top-K reranked]
```

### La forma de entrada del cross-encoder

El empaquetado estándar es `[CLS] query_tokens [SEP] document_tokens [SEP]`. La salida de la posición CLS se introduce en una única cabeza lineal que produce el escalar de relevancia. Algunas implementaciones usan mean-pooling en lugar de CLS; la diferencia es pequeña. La clave es que el modelo produce un número por par.

Un cross-encoder de 22M de parámetros (la clase de pesos publicada de `ms-marco-MiniLM-L-6-v2`) es el punto típico de producción. Los modelos más pequeños pierden calidad más rápido de lo que ahorran en latencia. Los modelos más grandes (p. ej. `bge-reranker-v2-m3` con 568M de parámetros) se reservan para reranking offline o para el reranking de la primera página donde K es pequeño.

### Por qué esta lección entrena uno diminuto

Un cross-encoder real es un transformer encoder con ajuste fino. En producción cargas un checkpoint y lo ejecutas. En esta lección el objetivo es mostrarte la forma del modelo y la forma de la curva latencia-calidad, no entrenar un ranker de última generación. Así que construimos un pequeño `nn.Module` con un bloque transformer, multi-head attention (4 cabezas por defecto) y una cabeza de regresión. Se inicializa de forma determinista a partir de una semilla para que la demo sea reproducible sin pesos en disco.

El modelo de juguete aprende la forma correcta del corpus fixture: los pares consulta-documento relevantes tienen puntuaciones predichas más altas que los pares irrelevantes. El pipeline end-to-end reordena la salida del bi-encoder y el top-k del rerank correlaciona con las etiquetas gold.

### Latencia vs calidad

El pipeline de dos etapas tiene un solo parámetro ajustable: N. Barre N de 5 a 100 sobre un conjunto de consultas held-out y obtienes la curva.

| N | Recall@1 de la etapa 2 | Pases forward del cross-encoder por consulta | Latencia |
|---|--------------------|---------------------------------------|---------|
| 5 | 0.62 | 5 | baja |
| 20 | 0.81 | 20 | media |
| 50 | 0.86 | 50 | alta |
| 100 | 0.86 | 100 | muy alta |

Los números de arriba ilustran la forma, no son mediciones de este fixture. La forma es real. Siempre hay una rodilla alrededor de las 20 a 50 candidatos donde la mejora del rerank se satura. Más allá de la rodilla estás pagando por nada.

Elige N a partir de la curva de eval más el presupuesto de latencia. El cross-encoder no puede elevar el recall por encima del recall del bi-encoder a N, de modo que un N bajo limita la calidad, no solo la latencia.

```figure
rerank-funnel
```

## Constrúyelo

`code/main.py` implementa:

- `CrossEncoder` - un pequeño `torch.nn.Module`: embedding de tokens, un bloque transformer con multi-head attention y feedforward, cabeza con mean-pooling que produce un escalar.
- `tokenize_pair(query, document)` - empaqueta las dos cadenas en una única secuencia de ids con type ids que marcan la frontera, determinista y con la stdlib.
- `train_tiny(pairs)` - una pasada de entrenamiento supervisado sobre una lista de tripletas (consulta, documento, relevancia) etiquetadas a mano, de modo que el modelo produzca puntuaciones sensatas sobre el fixture.
- `rerank(query, candidates, top_k)` - la interfaz de producción.
- `pipeline(query, retriever, top_n, top_k)` - el flujo de dos etapas.
- Una demo `main()` que carga el corpus siguiendo el patrón de la lección 65, recupera el top-N, reordena a top-K, imprime ambas listas lado a lado e informa de la latencia de cada etapa.

Ejecútalo:

```bash
python3 code/main.py
```

La salida muestra el top-N del bi-encoder, el top-K del cross-encoder y un resumen de tiempos. El cross-encoder tarda más por llamada pero no se ejecuta sobre el corpus completo. El total de dos etapas se mantiene dentro del presupuesto de petición mientras elige la respuesta que el bi-encoder clasificó en segundo o tercer lugar.

## Modos de fallo que la demo ocultará

**El cross-encoder no es simétrico.** `rerank(q, d)` y `rerank(d, q)` son puntuaciones distintas. Introduce siempre la consulta primero. Si los intercambias por accidente, el recall se desploma.

**N es demasiado bajo para exponer el bug.** Si fijas N = K, el cross-encoder puede reordenar los K candidatos pero no puede traer uno nuevo al top K. El recall a K no puede moverse, así que la mejora parece cero. Elige N al menos tres veces K.

**Los datos de entrenamiento se filtran en el eval.** Si los pares de entrenamiento etiquetados a mano incluyen las consultas del eval, el rerank parece mágico. Separa estrictamente entrenamiento y eval, incluso en un fixture.

**Los pesos de producción son densos.** Un cross-encoder de 22M de parámetros ocupa 88MB en float32. Planifica la memoria del servidor de modelos antes de prometer un p95 por debajo de 100ms.

**El batching importa.** Un cross-encoder real ejecuta los N candidatos en un solo batch. Esta lección lo hace en `_batch_encode`, que construye los tensores batcheados de ids y type-ids con `torch.tensor(...)` y ejecuta un único pase forward. Omite el batching y la latencia se multiplica por N.

## Úsalo

Patrones de producción:

- Fija el bi-encoder, el cross-encoder y N como un conjunto. Cambiar cualquiera de los tres invalida el eval.
- Cachea la salida del reranker por el hash de (query, document_id). La misma consulta contra un corpus estable reordena al mismo orden; los aciertos de cache te dan una reducción de latencia gratuita.
- Registra la puntuación rank-1 del cross-encoder. Una consulta cuya puntuación top-1 está por debajo de un umbral específico del corpus es un resultado fuera de dominio; preséntalo al LLM como "No estoy seguro".

## Ponlo en producción

La lección 68 evalúa este pipeline de dos etapas de extremo a extremo. La lección 69 conecta este reranker detrás del retriever híbrido de la lección 65 y delante del generador de respuestas. El reranker es la segunda etapa del sistema end-to-end.

## Ejercicios

1. Barre N de 5 a 50 y grafica el recall@1 de la salida reordenada. Encuentra la rodilla en este fixture.
2. Entrena el cross-encoder durante diez épocas en lugar de una. Mide el margen de puntuación entre pares positivos y negativos en cada época.
3. Sustituye el mean-pooling por una cabeza sobre el token CLS. Compara la convergencia en este fixture.
4. Añade una segunda cabeza al cross-encoder que prediga una etiqueta binaria "¿está esta respuesta en el documento?". Usa ambas cabezas en inferencia; una para ordenar, otra para aplicar el umbral.
5. Sustituye el bi-encoder mock determinista por el de la lección 65 y encadena las dos etapas. Mide el cambio en el top-K frente al bi-encoder solo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Bi-encoder | "Retriever vectorial" | Codifica consulta y documento de forma independiente; el coseno los ordena |
| Cross-encoder | "Reranker" | Codifica (consulta, documento) conjuntamente; produce un único escalar de relevancia |
| Pipeline de dos etapas | "Recuperar y reordenar" | Un retriever barato devuelve N, un reranker caro conserva K |
| N (presupuesto de candidatos) | "Pool de rerank" | El número de candidatos que el cross-encoder puntúa por consulta |
| Cabeza de mean-pooling | "Media del último hidden" | Promediar las salidas de la última capa del encoder en un vector |

## Lecturas adicionales

- Nogueira, Cho, "Passage Re-ranking with BERT", 2019 - el artículo canónico del ranker cross-encoder
- Reimers, Gurevych, "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks", 2019 - sobre bi-encoders vs cross-encoders
- [Documentación de Cross-Encoders de SentenceTransformers](https://www.sbert.net/examples/applications/cross-encoder/README.html)
- [Model card de BGE Reranker v2](https://huggingface.co/BAAI/bge-reranker-v2-m3)
- Fase 19 lección 65 - el retriever híbrido que alimenta esta etapa de rerank
- Fase 19 lección 68 - el eval que mide la mejora que este rerank entrega