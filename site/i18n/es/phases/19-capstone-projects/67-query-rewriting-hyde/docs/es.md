# Reescritura de consultas: HyDE, Multi-Query y Descomposición

> La consulta que el usuario escribe no es la consulta que tu recuperador quiere. La reescritura cierra la brecha antes de la recuperación, de modo que el índice ve algo más cercano a la forma de la respuesta.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 11 lecciones 04 (embeddings), 06 (RAG); Fase 19 fundamentos de Track B (lecciones 20-29); Fase 19 lecciones 64 y 65
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Implementar Hypothetical Document Embeddings (HyDE): generar una respuesta falsa, obtener su embedding y recuperar con ese vector en lugar del vector de la consulta.
- Implementar la expansión multi-query: reescribir una consulta en N paráfrasis, recuperar con cada una y fusionar la unión mediante fusión de rango recíproco (RRF).
- Implementar la descomposición de consultas: dividir una pregunta compleja en subpreguntas, recuperar por cada subpregunta y fusionar.
- Comparar los tres reescritores frente a frente en un fixture y explicar cuándo gana cada estrategia.
- Cablear un LLM mock que produzca salidas deterministas sobre el fixture para que el bucle del reescritor se ejecute sin conexión.

## El problema

Un usuario escribe "what does our team do when uploads fail and the budget is gone?". El corpus contiene un documento que dice "AbortMultipartOnFail aborts an in-flight S3 multipart upload and decrements the per-bucket retry budget when the upload fails". La consulta y el documento no comparten ninguna frase nominal. BM25 falla. El bi-encoder sitúa el documento en tercera o cuarta posición porque el vector de la consulta cae en una región del espacio de embeddings que prefiere el documento sobre trabajos cancelados, no el documento sobre cargas abortadas. El rerank de dos etapas de la lección 66 puede rescatar la respuesta si esta queda dentro del top-N, pero si ni siquiera alcanza el top-N, el reranker nunca la ve.

La solución es reescribir la consulta antes de que llegue al recuperador. El artículo de 2023 "Precise Zero-Shot Dense Retrieval without Relevance Labels" (Gao et al.) introdujo HyDE: pedirle a un LLM que escriba el documento que respondería la consulta, calcular el embedding de ese documento hipotético y usar ese embedding como vector de recuperación. El documento hipotético se sitúa en la región correcta del espacio de embeddings porque está escrito con la voz del corpus. El vector de la consulta, no.

Dos técnicas hermanas se combinan con HyDE. La expansión multi-query (el término que usó el GraphRAG de Microsoft) genera N paráfrasis de la consulta y recupera con cada una, y luego fusiona. La descomposición (popularizada como "subquery decomposition" en el trabajo de DSPy de Stanford de 2024) divide "what does our team do when uploads fail and the budget is gone" en dos preguntas: "what happens when an upload fails" y "what happens when the retry budget is gone". Dos recuperaciones, un resultado fusionado, las dos partes de la respuesta alcanzables.

Esta lección implementa las tres y las ejecuta contra el mismo corpus de fixture.

## El concepto

```mermaid
flowchart LR
  Query[Consulta del usuario] --> HyDE[HyDE: generar respuesta ficticia]
  Query --> MQ[Varias consultas: N paráfrasis]
  Query --> DC[Descomponer: subpreguntas]
  HyDE --> Embed1[Embeber respuesta ficticia]
  MQ --> Embed2[Embeber cada paráfrasis]
  DC --> Embed3[Embeber cada subpregunta]
  Embed1 --> Retrieve[Recuperador híbrido]
  Embed2 --> Retrieve
  Embed3 --> Retrieve
  Retrieve --> Merge[Fusión RRF]
  Merge --> Out[Top-K]
```

### HyDE en detalle

HyDE reemplaza el vector de la consulta del usuario por un vector de documento hipotético escrito por un LLM. El prompt es breve:

```
Eres un experto en el dominio. Escribe un pasaje de un párrafo que responda la pregunta
abajo. Usa el mismo vocabulario y la misma redacción que usaría la documentación de
este dominio. No te niegues. No digas que no lo sabes.

Pregunta: {user_query}

Pasaje:
```

La respuesta del LLM es incorrecta como respuesta factual porque el LLM no conoce tu corpus. Eso está bien. Al recuperador no le importa la corrección factual, solo la distribución de tokens. El pasaje hipotético contiene las palabras "abort", "multipart", "bucket", "budget", porque eso es lo que diría un pasaje de documentación sobre este tema. Obtén el embedding de ese pasaje. El vector cae cerca del pasaje real.

En producción limitas el documento hipotético a dos o tres frases. Los hipotéticos más largos acumulan más ruido. Los más cortos pierden la señal léxica que HyDE necesita.

### Expansión multi-query en detalle

Genera N paráfrasis de la consulta del usuario. El prompt más simple:

```
Reescribe la siguiente pregunta de {N} formas distintas. Cada reescritura debe
conservar la intención original. Numéralas del 1 al {N}. No agregues explicaciones.
```

Recupera el top-k para cada paráfrasis. Fusiona las N listas ordenadas por relevancia con RRF (el mismo algoritmo de la lección 65). Barato, paralelo, determinista.

Multi-query gana cuando la redacción del usuario es una de las muchas formas igual de válidas de hacer la pregunta y cualquiera de las reescrituras la habría formulado mejor. Pierde cuando todas las reescrituras son igual de malas porque la original era mala de la misma manera.

### Descomposición en detalle

Una única recuperación no puede satisfacer una pregunta con múltiples facetas. La descomposición le pide al LLM que divida la pregunta en subpreguntas y el sistema recupera por cada subpregunta. El prompt:

```
La siguiente pregunta puede requerir información de varios temas distintos.
Descompónla en una lista de subpreguntas. Cada subpregunta debe poder responderse
por separado. Si la pregunta ya es atómica, devuélvela sin cambios.

Pregunta: {user_query}
```

Recupera por subpregunta. Fusiona. La descomposición es la herramienta correcta para preguntas que contienen conjunciones, comparaciones con múltiples cláusulas o dos temas sin relación. Es la herramienta incorrecta para preguntas atómicas; el trabajo del descomponedor ahí es devolver la pregunta única y no inventar subpreguntas falsas.

### Por qué existen las tres

Las tres son complementarias. HyDE cierra la brecha de tokens entre consulta y corpus. Multi-query cubre la varianza de paráfrasis. La descomposición cubre las consultas de múltiples temas. Un sistema de producción ejecuta las tres y elige la estrategia según la consulta (el sistema de extremo a extremo de la lección 69 muestra el selector).

## El LLM mock

La lección se ejecuta sin conexión. El LLM mock es una pequeña tabla de búsqueda indexada por la consulta del usuario, más un fallback para las consultas que no ha visto. La tabla contiene:

- Para cada consulta del fixture: un pasaje hipotético escrito, tres paráfrasis y una descomposición.
- Para una consulta desconocida: una transformación determinista: toma las palabras de contenido de la consulta, expande su significado con un mapa de sinónimos y devuelve el resultado.

Lo que importa es la forma del mock, no los datos. En producción cambias el mock por una llamada a un modelo real. El recuperador no cambia.

```figure
cd-hyde-vector
```

## Constrúyelo

`code/main.py` implementa:

- `MockLLM` - el sustituto determinista descrito arriba.
- `HyDERewriter` - llama al LLM para escribir el documento hipotético y devuelve la salida del reescritor como `RewriteResult` con el texto hipotético y la consulta que el recuperador debe usar.
- `MultiQueryRewriter` - llama al LLM para obtener N paráfrasis y devuelve una lista de consultas.
- `DecomposeRewriter` - llama al LLM para descomponer y devuelve subpreguntas.
- `retrieve_with_rewriter` - toma un reescritor y un recuperador, ejecuta las reescrituras y fusiona los resultados.
- Una demo que ejecuta los tres reescritores sobre un fixture e imprime qué estrategia devolvió primero el documento de la respuesta gold.

La forma del recuperador se reutiliza de la lección 65 (BM25 híbrido + denso). La fusión es el mismo RRF. La única forma nueva es la interfaz del reescritor, que es pequeña.

Ejecútalo:

```bash
python3 code/main.py
npx tsx code/main.ts
```

La salida es un ranking por estrategia y un resumen final. HyDE gana en la consulta con desajuste de redacción. Multi-query gana en la consulta con varianza de paráfrasis. La descomposición gana en la consulta de múltiples temas. El fallback (sin reescritor) pierde en al menos una de las tres.

## Modos de fallo que la demo ocultará

**HyDE alucina identificadores específicos del corpus de forma incorrecta.** El modelo inventa un nombre de función. La puntuación BM25 del pasaje hipotético sobre el documento correcto se derrumba, porque el nombre inventado pasa a ser un token de peso alto que no aparece en el índice. Limita la longitud del pasaje hipotético y dale a BM25 un peso menor en la fusión.

**Todas las reescrituras de Multi-query convergen.** Un modelo débil produce tres paráfrasis casi idénticas. Las N recuperaciones devuelven el mismo top-k. La fusión RRF no es mejor que una única recuperación. Añade una instrucción de diversidad explícita al prompt de reescritura y detecta los duplicados por Jaccard.

**La descomposición divide en exceso.** El descomponedor convierte una pregunta atómica en una lista. Todas las recuperaciones devuelven el mismo documento pero con un rango reducido. La fusión sale peor que la original. Detecta esto con una pasada previa de "¿son estas subpreguntas lo bastante distintas?" antes de hacer el fan-out.

**La latencia se multiplica.** HyDE cuesta una llamada al LLM. Multi-query cuesta una llamada al LLM para generar N reescrituras y luego N recuperaciones. La descomposición cuesta una llamada al LLM para descomponer y luego M recuperaciones. Las recuperaciones se ejecutan en paralelo; la llamada al LLM marca el límite inferior.

## Úsalo

Patrones de producción:

- Selección de estrategia por consulta en función de la longitud: las consultas cortas atómicas reciben multi-query, las consultas complejas con múltiples cláusulas reciben descomposición y las consultas cargadas de jerga reciben HyDE.
- Cachea la salida del reescritor por hash de la consulta. Muchas consultas se repiten.
- Ejecuta las tres en paralelo y fusiona los tres conjuntos de resultados en uno solo con RRF. El coste son tres llamadas al LLM y una fusión; la calidad es la unión de la cobertura de las tres estrategias.

## Lánzalo

La lección 69 conecta esta etapa de reescritura antes del recuperador de la lección 65 y del reranker de la lección 66. La lección 68 evalúa la mejora que el reescritor aporta al recall de la recuperación.

## Ejercicios

1. Implementa RAG-Fusion (una variante de 2024 del multi-query) en la que las paráfrasis del reescritor son deliberadamente diversas y, después, el paso de rerank (lección 66) elige la lista final.
2. Añade una cuarta estrategia: step-back prompting (pide al LLM la versión más general de la pregunta, recupera sobre esa y luego acota). Compara en el fixture.
3. Entrena al descomponedor para reconocer consultas atómicas añadiendo una cabeza "¿es la pregunta atómica?". Mide la tasa de sobredivisión antes y después.
4. Reemplaza el LLM mock por una llamada a un modelo real. Mide la latencia por estrategia en tu stack.
5. Añade una puntuación de confianza por reescritura. Descarta las reescrituras por debajo del umbral. Mide el impacto en el recall.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| HyDE | "Recuperación con documento falso" | El LLM escribe la respuesta; se obtiene su embedding y se recupera con ese vector en lugar de con la consulta |
| Multi-query | "Expansión por paráfrasis" | N reescrituras de la consulta; se recupera N veces y se fusiona por RRF |
| Decomposition | "División en subconsultas" | Las consultas de múltiples temas se dividen en subpreguntas que se recuperan por separado |
| Atomic query | "De un solo tema" | No se puede descomponer sin inventar subpreguntas falsas |
| Step-back | "Abstraer la consulta" | Pedir la versión más general de la pregunta, recuperar y luego acotar |

## Lecturas adicionales

- Gao, Ma, Lin, Callan, "Precise Zero-Shot Dense Retrieval without Relevance Labels" (HyDE), 2023
- Microsoft Research, "Multi-Query Expansion for Retrieval"
- Stanford DSPy, "Subquery Decomposition for Multi-Hop QA"
- [Documentación de transformaciones de consultas de LlamaIndex](https://docs.llamaindex.ai/en/stable/optimizing/advanced_retrieval/query_transformations/)
- Fase 11 lección 07 - patrones avanzados de RAG
- Fase 19 lección 65 - el recuperador al que alimenta este reescritor
- Fase 19 lección 68 - la evaluación que mide la mejora del reescritor