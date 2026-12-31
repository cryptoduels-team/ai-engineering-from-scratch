# Comparación de estrategias de fragmentación

> El chunking decide qué puede llegar a mostrar tu retriever. Si te equivocas en los límites, ningún modelo de embeddings, ningún reranker ni ningún LLM puede reparar el daño aguas abajo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** lecciones 04 (embeddings), 06 (RAG) y 07 (RAG avanzado) de la Fase 11; fundamentos del Track B de la Fase 19 (lecciones 20-29)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Implementar desde cero cinco estrategias de chunking: ventana fija, por oraciones, división recursiva, clustering semántico y encabezados estructurales de markdown.
- Medir recall@k en un corpus fixture con spans de respuesta etiquetados como gold y explicar por qué una estrategia gana en prosa y una estrategia distinta gana en documentos técnicos.
- Leer una distribución de longitudes de chunk y reconocer los modos de fallo que cada estrategia introduce: oraciones huérfanas, cortes a mitad de símbolo, chunks de solo encabezado y deriva semántica.
- Elegir un valor por defecto para un corpus nuevo sin ejecutar el benchmark, inspeccionando tres propiedades: el tipo de documento, la longitud media de los párrafos y si el formato lleva estructura explícita.

## El problema

Toda pipeline de RAG empieza cortando los documentos fuente en piezas lo bastante pequeñas para que un modelo de embeddings las procese y lo bastante grandes para que cada pieza contenga una idea autocontenida. La elección de dónde cortar no es un hiperparámetro. Es el límite superior de lo que el retriever puede llegar a devolver.

Una consulta que pregunta "cómo se ve el umbral de aborto del presupuesto" solo puede tener éxito si el chunk que contiene el umbral de aborto es alcanzable. Si el divisor de ventana fija separó el valor del umbral de su contexto circundante, el embedding pasa a un cluster distinto, la puntuación BM25 cae, los rerankers ven ruido y la respuesta que genera el LLM es incorrecta. El artículo de 2024 "LongRAG: Enhancing Retrieval-Augmented Generation with Long-context LLMs" midió una oscilación absoluta del 35 por ciento en el recall de recuperación atribuible puramente a la elección de chunking. El trabajo posterior de 2025 sobre encabezados de chunk contextuales redujo la brecha, pero no la cerró.

Esta lección construye cinco estrategias lado a lado, las ejecuta contra un corpus fixture con spans de respuesta etiquetados como gold y te permite leer tú mismo los números de recall.

## El concepto

```mermaid
flowchart LR
  Doc[Documento fuente] --> S1[Ventana fija]
  Doc --> S2[Oración]
  Doc --> S3[División recursiva]
  Doc --> S4[Clúster semántico]
  Doc --> S5[Markdown estructural]
  S1 --> Chunks1[Fragmentos]
  S2 --> Chunks2[Fragmentos]
  S3 --> Chunks3[Fragmentos]
  S4 --> Chunks4[Fragmentos]
  S5 --> Chunks5[Fragmentos]
  Chunks1 --> Index[Índice de embeddings]
  Chunks2 --> Index
  Chunks3 --> Index
  Chunks4 --> Index
  Chunks5 --> Index
  Index --> Eval["Exhaustividad en los primeros k resultados<br/>frente a los pasajes de referencia"]
```

### Ventana fija

La línea base de fuerza bruta. Cortar cada N caracteres. Opcionalmente con solapamiento, para que una oración cortada en la posición N aparezca completa dentro del chunk que empieza en la posición N - solapamiento. Rápido, determinista, pésimo en los límites. Úsalo como control, no como valor por defecto.

### Por oraciones

Dividir por los límites de oración con una regex o una máquina de estados simple. Empaquetar una o más oraciones en un chunk hasta alcanzar un presupuesto de caracteres objetivo. Evita cortar a mitad de palabra. Aún corta a mitad de párrafo y a mitad de sección. Es el valor por defecto en muchas pipelines de RAG tempranas y una elección razonable para prosa sin otra estructura.

### División recursiva

La estrategia jerárquica popularizada por las bibliotecas de la era 2023. Intenta dividir primero por el separador más fuerte (doble salto de línea, párrafo), retrocede al siguiente (salto de línea simple), luego a las oraciones y, por último, a los caracteres. La recursión termina cuando el chunk cabe en el presupuesto. Fuerte en documentos con estructura inconsistente porque se adapta región por región.

### Clustering semántico

Calcular el embedding de cada oración. Agrupar en clusters las oraciones contiguas que comparten un centroide temático. Cortar cada vez que la similitud acumulada respecto al centroide cae por debajo de un umbral. Los límites reflejan el significado, no los caracteres. Más lento de construir y dependiente del modelo de embeddings, pero resistente frente a documentos que cambian de tema dentro de un párrafo.

### Encabezados estructurales de markdown

Para documentos que llevan estructura explícita (markdown, reStructuredText, secciones numeradas al estilo RFC), cortar en los límites de los encabezados. Cada chunk se convierte en el encabezado más todo lo que hay debajo de él hasta el siguiente encabezado del mismo nivel o superior. Los chunks más pequeños por tema, pero solo disponible cuando el corpus está bien formado.

### Cómo mide recall@k la elección de límites

Una consulta etiquetada como gold lleva los desplazamientos de caracteres exactos del span de respuesta dentro del documento fuente. Después del chunking, preguntas: ¿alguno de los top-k chunks que devolvió el retriever se solapa con el span gold? Si sí, el recall@k de esa consulta es 1. Si no, es 0. Haz el promedio sobre el conjunto de consultas. Ejecuta la misma evaluación para cada estrategia y la dispersión te muestra qué política de límites sobrevive con el corpus que tienes.

```figure
ci-chunk-boundaries
```

## Constrúyelo

`code/main.py` implementa:

- `fixed_window(text, size, overlap)` - la línea base.
- `sentence_chunks(text, target)` - empaquetador de oraciones simple.
- `recursive_split(text, separators, target)` - recursión jerárquica.
- `semantic_chunks(text, similarity_threshold)` - clustering basado en centroides sobre un embedding simulado determinista.
- `structural_markdown(text)` - divisor consciente de encabezados.
- `mock_embed(text, dim)` - un embedding basado en hash para que el bucle funcione sin conexión.
- `DenseIndex` - la misma estructura que se usa en la lección de recuperación híbrida del Track B de la Fase 19.
- `eval_recall(strategy, corpus, queries, k)` - el bucle de comparación.
- Un `main()` que ejecuta cada estrategia sobre el corpus fixture e imprime una tabla de recall@k.

Ejecútalo:

```bash
python3 code/main.py
npx tsx code/main.ts
```

La salida es una tabla pequeña con una fila por estrategia y una columna por k. La estrategia por oraciones pierde en el fixture estructurado. Markdown estructural gana en el fixture markdown. La división recursiva se mantiene en el fixture mixto porque la recursión se adapta. El clustering semántico gana en el fixture de prosa, donde no hay pistas estructurales útiles.

## Modos de fallo que la tabla no va a ocultar

**Oraciones huérfanas.** El empaquetado de oraciones produce chunks que pierden la oración temática. El embedding apunta entonces al cluster equivocado.

**Cortes a mitad de símbolo.** La ventana fija dentro de código o YAML partirá un identificador por la mitad. Las dos mitades se convierten en embeddings que son ruido.

**Chunks de solo encabezado.** El markdown estructural emite un chunk que no contiene nada más que `## Title`. Filtra esos chunks o adjunta el primer párrafo del chunk siguiente.

**Deriva semántica.** El clustering semántico corta de menos cuando el corpus es uniformemente temático. Un chunk de 5000 caracteres empaqueta muchas respuestas específicas en un solo embedding difuso. Combina el método semántico con un límite duro de caracteres.

**Embeddings obsoletos.** El clustering semántico usa un modelo de embeddings. Si cambias el modelo, también cambias los chunks. Fija el modelo de chunking por separado del modelo de recuperación, o reconstruye el índice con los dos a la vez.

## Elegir un valor por defecto sin ejecutar el benchmark

Tres propiedades deciden el chunker por defecto para un corpus nuevo.

| Propiedad | Valor | Por defecto |
|----------|-------|---------|
| Tipo de documento | Prosa sin estructura | División recursiva, objetivo 800 |
| Tipo de documento | Markdown / RFC / documentación de API | Markdown estructural |
| Tipo de documento | Código | Consciente del AST (fuera de alcance; ver la lección 02 de la Fase 19) |
| Longitud de párrafo | Largo, de un solo tema | Por oraciones, objetivo 500 |
| Longitud de párrafo | Corto, temas mezclados | Semántico, umbral 0.6 |

Ante la duda, elige la división recursiva. Es la línea base más fuerte entre las estrategias individuales.

## Úsalo

Patrones de producción:

- Ejecuta la evaluación antes de publicar una pipeline nueva; no confíes en la estrategia que tu biblioteca usa por defecto.
- Vuelve a ejecutar la evaluación cada vez que cambies el modelo de embeddings o la mezcla del corpus; el ganador depende del corpus.
- Persiste el nombre de la estrategia en los metadatos de cada chunk para poder atribuir regresiones más adelante.

## Ponlo en producción

El sistema RAG de extremo a extremo del Track F en la lección 69 usa el chunker seleccionado aquí como su primera etapa. El harness de evaluación de la lección 68 lee el recall@k de la misma estructura que `eval_recall` devuelve en esta lección. Elige la estrategia que gana en tu corpus y pásala a las etapas siguientes.

## Ejercicios

1. Añade una sexta estrategia: ventana de tokens usando `tiktoken` en lugar de recuentos de caracteres. Compárala con la ventana fija en el mismo fixture.
2. Inyecta una fracción del 30 por ciento de bloques de código en el fixture de prosa. Vuelve a generar la tabla. Explica por qué todas las estrategias excepto el markdown estructural pierden recall.
3. Reemplaza el embedding determinista por el de tu proveedor real del proyecto. Mide la diferencia de recall del clustering semántico. Informa si la dispersión entre estrategias se amplía o se reduce.
4. Añade un campo `summary` por chunk: una descripción del centroide en una sola oración. Vuelve a ejecutar la evaluación con el resumen añadido al cuerpo del chunk. Mide la mejora de recall.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| Recall@k | "¿Obtuvimos el chunk correcto?" | Fracción de consultas en las que alguno de los chunks top-k se solapa con el span de respuesta gold |
| Solapamiento de chunks | "Ventana deslizante" | Re-incluir los últimos N caracteres del chunk anterior en el chunk siguiente |
| Divisor estructural | "Chunks conscientes de encabezados" | Cortar en los límites H1/H2/H3; el texto del encabezado es parte del chunk |
| Chunker semántico | "Chunks conscientes del tema" | Calcular embeddings de oraciones, agrupar por similitud al centroide y cortar al detectar deriva |
| Deriva del centroide | "Cambio de tema" | La similitud coseno entre la media acumulada y la siguiente oración cae por debajo de un umbral |

## Lecturas adicionales

- [LongRAG: Enhancing Retrieval-Augmented Generation with Long-context LLMs (arXiv 2406.15319)](https://arxiv.org/abs/2406.15319)
- [Anthropic, Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval)
- [LlamaIndex, Chunking strategies for production RAG](https://docs.llamaindex.ai/en/stable/optimizing/production_rag/)
- Fase 11, lección 06 - fundamentos de RAG
- Fase 11, lección 07 - RAG avanzado
- Fase 19, lección 65 - recuperación híbrida que ordena por relevancia los fragmentos generados aquí
- Fase 19, lección 68 - el harness de evaluación que puntúa la elección de estrategia en producción