# Recuperación híbrida con BM25 y embeddings densos

> La recuperación léxica y la semántica fallan en distribuciones de consulta opuestas. La recuperación híbrida con fusión de rangos recíprocos no interpola, vota - y el voto gana en cada clase de consulta.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 11, lecciones 04 (embeddings), 06 (RAG); fundamentos del Track B de la Fase 19 (lecciones 20-29); lección 64 de la Fase 19 (estrategias de chunking)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Implementar BM25 desde cero a partir de la formulación de Robertson y Sparck Jones, con ponderación de campos, normalización por longitud de documento y k1 y b ajustables.
- Construir un recuperador denso sobre un embedding simulado determinista para que el bucle funcione sin conexión.
- Implementar la fusión de rangos recíprocos exactamente como la publicaron Cormack, Clarke y Buettcher en 2009, y explicar por qué domina a la interpolación ponderada por puntuaciones.
- Ajustar la constante k de RRF y los pesos por modalidad, y valorar los trade-offs en un corpus de prueba pequeño.

## El problema

La búsqueda léxica gana cuando la consulta lleva un identificador literal que el corpus contiene textualmente. Una consulta por `AbortMultipartOnFail` devuelve la función Go correcta vía BM25 en microsegundos. La misma consulta, convertida en embedding, queda en el límite de tres clústeres de similitud y un recuperador denso clasifica primero el archivo equivocado.

La búsqueda densa gana cuando la consulta está parafraseada lejos de los tokens literales del corpus. Un usuario que pregunta "cómo manejamos uploads cancelados" nunca escribió la palabra abort ni multipart. BM25 devuelve el chunk de documentación sobre "subir archivos grandes" porque esa página contiene la palabra uploads. La recuperación densa encuentra la función abort cuyo resumen menciona la cancelación.

La elección entre los dos no es estática. La distribución de consultas es la variable. Un sistema RAG de producción atiende ambas clases desde el mismo endpoint, así que la recuperación tiene que manejar ambas a la vez. Eso es la recuperación híbrida. El paso de fusión es la parte que tiene que estar bien.

## El concepto

```mermaid
flowchart LR
  Query[Consulta] --> BM25[Índice BM25]
  Query --> Dense[Índice denso]
  BM25 --> RanksA[Lista ordenada A]
  Dense --> RanksB[Lista ordenada B]
  RanksA --> RRF[Fusión de rango recíproco]
  RanksB --> RRF
  RRF --> Top[Fragmentos top-k]
```

### BM25 en un párrafo

BM25 puntúa un par consulta-documento sumando, sobre los términos de la consulta, un factor de frecuencia inversa de documento multiplicado por un factor de frecuencia de término con saturación que incluye una corrección de normalización por longitud. Dos parámetros. `k1` controla la saturación de la frecuencia de término; el valor por defecto 1.5 es la recomendación publicada y no deberías moverlo sin un benchmark. `b` controla cuánto importa la longitud del documento; el valor por defecto 0.75 dice que los documentos más largos se penalizan, pero no de forma lineal.

La fórmula del IDF usa la definición suavizada de Robertson y Sparck Jones, que es `log((N - df + 0.5) / (df + 0.5) + 1)`. El más uno dentro del logaritmo mantiene el IDF positivo cuando un término aparece en más de la mitad del corpus. Esto importa para las stopwords, que aparecen en la mayoría de los documentos, y en corpus pequeños donde un término común puede cruzar la línea de la mitad del corpus.

La ponderación de campos permite decirle a BM25 que una coincidencia en el nombre del símbolo cuenta más que una coincidencia en el cuerpo. La implementación es un multiplicador sobre los conteos de términos durante la indexación, no en el momento de puntuar. Eso mantiene la matemática idéntica y evita una puntuación separada por campo.

### Recuperación densa en un párrafo

Convierte cada chunk en un vector de dimensión fija con un modelo de embeddings. En el momento de la consulta, genera el embedding de la consulta, ordena por similitud coseno todos los chunks y devuelve el top-k. El modelo es la variable que decide la calidad. El algoritmo de recuperación en sí son dos líneas: producto escalar y ordenamiento.

Esta lección usa un embedding determinista basado en hashes para que puedas leer la matemática de la fusión sin una llamada de red. El hash suma offsets indexados por token en un vector de 96 dimensiones y normaliza. Los rangos por coseno son deterministas entre ejecuciones, que es lo que la suite de pruebas exige.

### Fusión de rangos recíprocos, la fórmula publicada

Dos listas ordenadas. Para cada candidato que aparezca en cualquiera de las listas, suma sus contribuciones de rango recíproco. El artículo de 2009 usó `1 / (k + rank)` con k igual a 60 por defecto. Ordena por puntuación total. Ese es el algoritmo completo.

La constante publicada k = 60 no es arbitraria. Con k = 60 la contribución del rango 1 es 1 / 61 y la del rango 10 es 1 / 70. La contribución decae lentamente, así que los candidatos profundos siguen votando. Un k más pequeño hace que los resultados de arriba dominen. Un k más grande aplana la curva de contribución.

Dos parámetros ajustables en nuestra implementación. La constante `k`. Un par de pesos por modalidad para que puedas potenciar BM25 o el denso cuando tienes evidencia previa de que uno es mejor en tu corpus. Multiplicar la contribución de rango por el peso es la implementación con principios más simple; preserva la forma de decaimiento del rango y permanece libre de escala.

### Por qué la fusión supera a la interpolación ponderada por puntuaciones

Las puntuaciones de BM25 son ilimitadas y dependen del corpus. Las similitudes coseno están acotadas entre -1 y 1. Una combinación lineal `alpha * bm25 + (1 - alpha) * cosine` requiere ajustar alpha por corpus y se rompe cada vez que reindexas. La fusión basada en rangos no. Dos rangos son comparables entre modalidades. El baseline publicado de RRF supera a la interpolación de puntuaciones en todas las pistas públicas de TREC desde 2010.

Es el mismo argumento que oyes sobre RankFusion vs RRF en la documentación de Vespa y Weaviate. Llegaron a la misma conclusión: mantente basado en rangos a menos que tengas evidencia muy fuerte para interpolar puntuaciones.

```figure
rrf-fusion
```

## Constrúyelo

`code/main.py` implementa:

- `tokenize(text)` - un tokenizador regex rápido.
- `BM25Index` - ponderado por campos, con `add` y `search` y k1, b ajustables.
- `mock_embed`, `DenseIndex` - el mismo embedding determinista que la lección 64, para que los chunks sean comparables.
- `rrf(rankings, k, weights)` - la fusión publicada con pesos multi-modalidad.
- `HybridRetriever` - combina BM25 y el denso.
- Una demo `main()` que carga un corpus de prueba pequeño, ejecuta tres consultas que apuntan a la fortaleza y la debilidad de cada recuperador, e imprime los rankings que produjo cada modalidad más la lista fusionada.

Ejecútalo:

```bash
python3 code/main.py
npx tsx code/main.ts
```

Lee la salida de la demo lado a lado. La consulta con identificador literal queda en el rango 1 de BM25, rango 4 del denso, rango 1 de RRF. La consulta parafraseada queda en el rango 6 de BM25, rango 1 del denso, rango 1 de RRF. La consulta ambigua queda en el rango 3 de BM25, rango 3 del denso, rango 1 de RRF. La fusión no es un desempate; es el sistema que gana en cada clase de consulta.

## Ajuste de los parámetros

| Parámetro | Por defecto | Súbelo cuando | Bájalo cuando |
|------|---------|----------------|------------------|
| BM25 k1 | 1.5 | Los términos se repiten en los documentos y quieres que la frecuencia importe más | Los documentos son cortos y la repetición de términos es ruido |
| BM25 b | 0.75 | Los documentos largos realmente dicen menos por palabra | La longitud del documento no está correlacionada con el tema |
| RRF k | 60 | Los candidatos profundos deberían seguir votando | El top-1 debería dominar |
| Peso de BM25 | 1.0 | Tu corpus contiene identificadores literales y las consultas coinciden con ellos | Tus consultas son paráfrasis de usuarios |
| Peso denso | 1.0 | Las consultas están parafraseadas | Las consultas son literales |

Ajusta volviendo a ejecutar el eval harness de la lección 68 sobre tu conjunto de consultas held-out, no por intuición.

## Modos de fallo que la demo ocultará

**Tokens fuera de vocabulario.** El IDF de BM25 se calcula desde el corpus, así que los términos que están solo en la consulta contribuyen cero. Los embeddings densos alucinan un vector para el mismo término. Con identificadores fuera del corpus, la modalidad densa devuelve vecinos con aspecto plausible pero incorrectos. La fusión absorbe esto porque BM25 no devuelve nada y la contribución de rango se elimina, pero solo si deduplicas por documento, no por chunk.

**Dominio de stop tokens.** BM25 contra la palabra "the" produce un ranking uniforme sobre el corpus. Filtra los stop tokens en el indexador o acepta que los términos de IDF alto dominan naturalmente.

**Contenido idéntico entre modalidades.** Si tu corpus es lo bastante pequeño para que el top-1 de BM25 sea también el top-1 del denso, RRF te da el mismo top-1 con los mismos vecinos. Es el comportamiento correcto, no un fallo, pero hace que la fusión parezca invisible. Añade un par de consultas adversarias en tu eval para verificar que la fusión realmente funciona.

## Úsalo

Patrones de producción:

- Indexa BM25 en el proceso; el cuello de botella es el diccionario de frecuencias de término, no los vectores.
- Indexa los vectores densos en un almacén separado (en esta lección usamos una lista plana; en producción usarías HNSW).
- Ejecuta ambas consultas en paralelo; la fusión es una mezcla de tiempo constante sobre la unión.
- Persiste la modalidad de cada hit recuperado para que un reranker posterior pueda ver qué modalidad votó por él.

## A producción

La lección 66 toma el top-k fusionado de esta lección y lo reordena con un cross-encoder. La lección 68 evalúa todo el pipeline con precisión, recall, MRR y nDCG. El recuperador híbrido de esta lección es la primera etapa del sistema de extremo a extremo de la lección 69.

## Ejercicios

1. Reemplaza `mock_embed` por un modelo real de tu proveedor. Vuelve a ejecutar la demo e informa cómo cambia el ranking solo denso en la consulta parafraseada.
2. Añade una tercera modalidad: resúmenes de chunks indexados por separado y fusionados como una tercera lista ordenada. Mide la ganancia.
3. Haz un barrido de RRF k sobre 10, 30, 60, 100, 200. Grafica la curva de recall@k de la lección 68. Informa el valor de k donde la curva alcanza su máximo en tu corpus.
4. Implementa BM25F correctamente (normalización de longitud por campo en lugar del truco del multiplicador) y compáralo en un corpus donde las coincidencias de símbolos importan más.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| BM25 | "Búsqueda léxica" | Ranking probabilístico con idf x tf con saturación x normalización de longitud |
| RRF | "Fusión de rangos" | Suma de 1 / (k + rank) sobre las listas ordenadas; k = 60 por defecto |
| k1 | "Saturación de TF" | Controla cuán rápido un término repetido deja de añadir puntuación |
| b | "Penalización por longitud" | 0 significa ignorar la longitud del documento, 1 significa normalización completa |
| Ponderación de campos | "Boost de símbolos" | Repetir tokens durante la indexación para potenciar las coincidencias en ese campo |
| Fusión por rangos vs por puntuaciones | "Por qué RRF supera a la lineal" | Los rangos son comparables entre modalidades; las puntuaciones no |

## Lecturas adicionales

- Cormack, Clarke, Buettcher, "Reciprocal Rank Fusion outperforms Condorcet and individual rank learning methods", SIGIR 2009
- Robertson, Walker, Beaulieu, Gatford, Payne, "Okapi at TREC-3" (el artículo original de BM25)
- [Vespa: Hybrid Retrieval with BM25 and Embeddings](https://docs.vespa.ai/en/tutorials/hybrid-search.html)
- [Weaviate: Hybrid Search](https://weaviate.io/developers/weaviate/search/hybrid)
- Fase 11, lección 06 - fundamentos de RAG
- Fase 19, lección 64 - chunkers cuya salida se indexa aquí
- Fase 19, lección 66 - reranker con cross-encoder que consume el top-k fusionado