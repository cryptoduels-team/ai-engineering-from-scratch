# Sistema RAG de extremo a extremo

> Seis lecciones de componentes. Un pipeline. Un bucle de evaluación. Una demo auto-terminante. Este es el sistema que pones en producción.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 06 (RAG) y 10 (evaluación) de la Fase 11; fundamentos del Track B de la Fase 19 (lecciones 20-29); lecciones 64, 65, 66, 67, 68 de la Fase 19
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Componer el chunker, el retriever híbrido, el rewriter de consultas, el reranker de cross-encoder y el generador de respuestas en un único pipeline de extremo a extremo.
- Implementar un generador de respuestas que cite sus afirmaciones mediante anclas de chunk, con un fallback refuse-on-low-confidence.
- Ejecutar el eval de la lección 68 contra el pipeline ensamblado y demostrar que la construcción por etapas gana en todas las métricas a los mismos componentes en aislamiento.
- Construir una demo CLI auto-terminante que ingiera un corpus fixture, ejecute un conjunto fijo de consultas y salga con código cero junto con un informe resumen.

## El problema

Probar seis componentes por separado no demuestra que funcionen juntos. Una estrategia de segmentación puede mejorar la exhaustividad (recall@5) en el corpus y empeorarla en el sistema si el recuperador no ordena bien los fragmentos generados. El reordenador puede mejorar el MRR con candidatos sintéticos y fallar con los del codificador dual si este recupera pocos documentos relevantes dentro del límite de candidatos. El reformulador de consultas puede destacar el documento de referencia en una única consulta y fallar en la siguiente porque el mock del LLM devuelve un documento hipotético degenerado.

La prueba de integración es el pipeline completo ejecutado de extremo a extremo contra los mismos qrels del fixture, con la misma métrica, con un único archivo orquestador que conecta todo. Eso es lo que construye esta lección. Si las métricas del pipeline integrado superan las métricas de la demo aislada de cada etapa, has demostrado el sistema.

## El concepto

```mermaid
flowchart LR
  Corpus[Documentos fuente] --> Chunk[Chunker]
  Chunk --> Index[Índice híbrido]
  Query[Consulta del usuario] --> Rewrite[Reescritor de consultas]
  Rewrite --> Retrieve[Recuperador híbrido]
  Index --> Retrieve
  Retrieve --> Rerank[Reordenador con codificador cruzado]
  Rerank --> Gen[Generador de respuestas]
  Query --> Gen
  Gen --> Answer[Respuesta con citas]
  Answer --> Eval[Evaluación]
  Eval --> Report[Reporte de demo autoterminante]
```

### Decisiones de cableado

El pipeline es un grafo pequeño. Cada etapa es una función con una firma clara.

| Etapa | Entrada | Salida |
|-------|-------|--------|
| Chunker | Texto del documento | Lista de registros Chunk |
| Retriever | Cadena de consulta | Top-N registros Chunk |
| Rewriter (opcional) | Cadena de consulta | Lista de reescrituras + documento hipotético |
| Reranker | Consulta, candidatos | Top-K registros Chunk con puntuaciones del cross-encoder |
| Generador | Consulta, top-K registros Chunk | Cadena de respuesta con citas |

La composición es sencilla cuando cada firma es estable. La clase `Pipeline` de la lección contiene las cinco etapas y un método `query` que las ejecuta en orden. Cada etapa es intercambiable: pasa un chunker, retriever, rewriter, reranker o generador distinto y el pipeline sigue ejecutándose.

### Generador de respuestas con citas

El generador es la última etapa y la más fácil de romper. La lección incluye un generador mock determinista que:

1. Toma los K primeros fragmentos tras la reordenación.
2. Selecciona hasta dos chunks cuyo texto contiene el mayor solapamiento de tokens de contenido con la consulta.
3. Emite una respuesta que es la concatenación de una frase de cada chunk seleccionado, con cada frase seguida de un ancla `[doc_id:chunk_index]`.
4. Si ningún chunk tiene un solapamiento por encima de un umbral de rechazo, emite "No lo sé" sin ninguna cita.

En producción sustituyes el mock por una llamada real al LLM con la plantilla de prompt:

```
Estás respondiendo una pregunta usando solo los fragmentos de abajo.
Cita cada afirmación con el ancla entre paréntesis.
Si los fragmentos no responden la pregunta, di "I do not know".

Pregunta: {query}

Fragmentos:
{chunks enumerados con anclas}

Respuesta:
```

La ruta refuse-on-low-confidence es precisamente la razón por la que se registra la puntuación rank-1 del cross-encoder. Si queda por debajo del umbral del corpus, el generador rechaza. Es la válvula de seguridad contra las respuestas alucinadas.

### La demo auto-terminante

La demo ejecuta todo de extremo a extremo. Imprime un desglose por etapa de una consulta, ejecuta el eval sobre los cuatro qrels del fixture, imprime una tabla de métricas y sale con estado cero si todas las métricas de la lección 68 cumplen los umbrales definidos en la demo. Si alguna métrica queda por debajo del umbral, la demo sale con un estado distinto de cero y un mensaje que nombra la métrica que falla.

Esta es la forma que toma un smoke test de CI. El pipeline corre offline, rápido, determinista. Los umbrales son deliberadamente estrictos sobre el fixture para que una regresión en cualquiera de las seis lecciones haga fallar la demo.

```figure
rag-pipeline-flow
```

## Constrúyelo

`code/main.py` implementa:

- `Chunk` - el registro que atraviesa todas las etapas (extiende la forma de la lección 64 con un chunk_index y el doc_id del documento fuente).
- `Chunker` - selecciona una estrategia de la lección 64 (por defecto, la división recursiva).
- `HybridIndex` - combina BM25 + denso + RRF de la lección 65.
- `Rewriter` (opcional) - elige una de HyDE, multi-query o descomposición de la lección 67 según la longitud de la consulta y la presencia de conjunciones.
- `Reranker` - el cross-encoder entrenado de la lección 66, con un conjunto de entrenamiento fixture más pequeño para que converja en segundos.
- `Generator` - el generador mock determinista con citas y refuse-on-low-confidence.
- `Pipeline` - compone las cinco etapas con un método `query(question)` que devuelve `Result(answer, top_k, latency_ms_per_stage)`.
- `run_demo()` - ingiere el corpus, ejecuta tres consultas del fixture, ejecuta el eval, imprime los resultados y fija el código de salida según el umbral.

Ejecútalo:

```bash
python3 code/main.py
```

La salida es una traza de consulta impresa, la tabla completa del eval y un estado final de pass/fail. Devuelve el código de salida 0 con el fixture.

## Modos de fallo que la demo ocultará

**Deriva en los límites del chunker.** Si cambias la estrategia del chunker entre la pasada de etiquetado de los qrels del eval y la demo, los ids de documentos gold dejan de coincidir. Fija la estrategia del chunker en el archivo de qrels. La demo incluye una cabecera que nombra el chunker.

**Los datos de entrenamiento del reordenador se filtran en la evaluación.** Los 14 triples de entrenamiento de la lección 66 incluyen consultas que se parecen a las consultas del eval. En producción, mantén las consultas del eval estrictamente apartadas. Las consultas del eval de la demo son deliberadamente disjuntas del conjunto de entrenamiento del rerank.

**El generador mock oculta el riesgo de alucinación.** El mock no puede alucinar porque solo emite texto de los chunks recuperados. La lección lo señala y marca la ruta de sustitución en producción hacia un modelo real.

**Sin streaming.** El pipeline devuelve la respuesta completa al final de cada etapa. Un sistema en producción haría streaming de la salida del generador. El streaming queda fuera del alcance; las métricas de calificación de respuestas funcionan sobre la cadena final de todos modos.

**La latencia es offline.** Las llamadas mock al LLM son de tiempo constante. Las llamadas reales al LLM dominan. Planifica un presupuesto de latencia en el ámbito de la petición; el cronometraje por etapa de la lección solo mide trabajo de CPU.

## Úsalo

Patrones de producción:

- Despliega el archivo del pipeline bajo un único orquestador con interfaces de etapa explícitas. Evita esparcir el cableado por el repositorio.
- Ejecuta el eval antes de cada merge que toque una etapa. Si el eval empeora, el merge no se integra.
- Persiste la traza de métricas por cada ejecución de CI para poder atribuir las regresiones a un cambio de etapa.
- Añade un smoke set de 20 consultas (subconjunto del conjunto de regresión) que se ejecute en menos de 30 segundos; el conjunto de regresión completo corre cada noche.

## Despliégalo

El archivo del pipeline de esta lección es la forma que asume el resto de las lecciones del Track F de la Fase 19. Las lecciones siguientes añadirían automatización de ingesta, reindexado incremental, telemetría y una capa de serving por encima. Las mitades de retrieval, rerank, rewrite y eval están completas aquí.

## Ejercicios

1. Añade un selector de estrategia por consulta dentro del rewriter: las heurísticas de la lección 67 (longitud, conjunciones, proporción de jerga) eligen HyDE, multi-query o descomposición.
2. Añade una llamada real al LLM para el generador detrás de una flag de entorno. Por defecto, usa el mock. Mide la diferencia de latencia.
3. Extiende la demo para que acepte una flag `--corpus path` que cargue un corpus real. Vuelve a ejecutar el eval y la comprobación de umbrales.
4. Añade una flag `--strategy` al chunker. Mide la contribución de cada estrategia al recall de extremo a extremo.
5. Añade una interfaz de generador con streaming y pásala al eval. Confirma que faithfulness se calcula sobre la cadena final y no sobre el prefijo transmitido en streaming.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Pipeline | "RAG pipeline" | Las etapas compuestas desde la ingesta hasta la respuesta citada |
| Ancla de cita | "Enlace de la fuente" | La referencia (doc_id, chunk_index) adjunta a cada afirmación |
| Refuse-on-low-confidence | "No lo sé" | El generador no devuelve respuesta cuando la puntuación top-1 del reranker queda por debajo del umbral |
| Smoke set | "Eval de CI" | El subconjunto mínimo de qrels que se ejecuta en cada verificación de PR |
| Interfaz de etapa | "Firma de función" | El tipo estable de entrada y salida de cada etapa del pipeline |

## Lecturas adicionales

- [Anthropic, Construcción de búsqueda y recuperación](https://www.anthropic.com/news/contextual-retrieval)
- [Pinterest, Búsqueda interna con MCP](https://medium.com/pinterest-engineering) - arquitectura de producción de referencia
- [Ragas: Evaluación automatizada de pipelines RAG](https://docs.ragas.io)
- Fase 11, lección 06 - Fundamentos de RAG
- Fase 19, lecciones 64-68 - los componentes compuestos aquí