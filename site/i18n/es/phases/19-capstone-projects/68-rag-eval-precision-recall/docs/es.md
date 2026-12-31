# Evaluación de RAG: Precision, Recall, MRR, nDCG, Faithfulness, Answer Relevance

> Si no se puede calificar a la vez la recuperación y la respuesta, no se puede poner el sistema en producción. Las dos no son la misma métrica, y el mismo prompt falla en ejes distintos.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 11 lecciones 06 (RAG), 10 (evaluación); Fase 19 fundamentos del Track B (lecciones 20-29); Fase 19 lecciones 64, 65, 66, 67
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Calcular cuatro métricas de recuperación a partir de qrels gold: precision@k, recall@k, MRR (mean reciprocal rank) y nDCG@k.
- Calcular dos métricas sobre la calidad de la respuesta: faithfulness (cada afirmación fundamentada en el contexto recuperado) y answer relevance (la respuesta responde a la pregunta).
- Construir un archivo fixture de qrels (consultas, ids de documentos gold, texto de la respuesta gold) que el eval lee de extremo a extremo.
- Leer los valores de las métricas para diagnosticar dónde falla un pipeline: la recuperación, el ranking, la generación o el grounding.

## El problema

Un sistema RAG tiene al menos cuatro piezas móviles: chunker, retriever, reranker y generador. Cualquiera de ellas puede ser la causa de una respuesta incorrecta. Sin métricas por etapa, se vuela a ciegas.

Un usuario reporta una respuesta incorrecta. ¿Es porque el chunker cortó el fragmento de la respuesta? ¿Porque el retriever no incluyó el chunk en el top-k? ¿Porque el reranker empujó el chunk correcto más allá de la posición 1? ¿Porque el generador ignoró el chunk e inventó algo? No se puede saber con mirar solo la respuesta. Se necesita:

- Métricas de recuperación para calificar lo que salió del retriever.
- Métricas de ranking para calificar en qué posición del orden quedó el chunk correcto.
- Faithfulness para calificar si el generador se mantuvo dentro del contexto recuperado.
- Answer relevance para calificar si la respuesta responde siquiera a la pregunta.

Esta lección construye las seis sobre un archivo fixture de qrels. El eval es offline y determinista; en producción se sustituye el LLM-as-judge mock por uno real.

## El concepto

```mermaid
flowchart LR
  Qrels[Qrels: consulta, documentos y respuesta de referencia] --> Retriever[Retriever]
  Retriever --> Top[Docs top-K]
  Top --> Retrieval[Precisión / exhaustividad / MRR / nDCG]
  Qrels --> Gen[Generador de respuestas]
  Top --> Gen
  Gen --> Answer[Respuesta generada]
  Answer --> Faithful[Fidelidad]
  Top --> Faithful
  Answer --> Relevant[Relevancia de la respuesta]
  Qrels --> Relevant
```

### Precision@k

De los documentos top-k que devolvió el retriever, ¿qué fracción está en el conjunto gold? Si el gold tiene tres documentos y el top-3 devuelve dos de ellos y uno incorrecto, precision@3 es 2 / 3. Se usa precision cuando el costo de recuperar un chunk irrelevante es alto (el generador desperdicia tokens en él, o el chunk contamina la respuesta).

### Recall@k

De los documentos gold, ¿qué fracción está en el top-k? Si el gold tiene tres documentos y el top-5 contiene los tres, recall@5 es 1.0. Se usa recall cuando el costo de perder la respuesta es alto (se prefiere ver un chunk incorrecto de más a perder por completo el chunk de la respuesta).

En RAG en producción, la métrica que suele citarse es recall@k. La generación puede descartar chunks irrelevantes con facilidad; no puede inventar una respuesta a partir de un chunk que nunca vio.

### MRR (Mean Reciprocal Rank)

Para cada consulta, se busca la posición del primer documento relevante en la lista ordenada. El rango recíproco es 1 / posición. Se promedia sobre el conjunto de consultas. MRR es un resumen en un solo número de qué tan bien el retriever coloca la mejor respuesta arriba.

MRR pondera con mucha fuerza la posición 1. Una consulta cuyo documento gold está en el rango 1 aporta 1.0. El rango 2 aporta 0.5. El rango 10 aporta 0.1. La métrica está dominada por la parte superior de la lista.

### nDCG@k

Normalized Discounted Cumulative Gain. La fórmula completa asigna una ganancia a cada documento recuperado (a menudo 1 para relevante, 0 para no relevante), descuenta por el logaritmo de la posición, suma y divide por el DCG ideal (el DCG que se tendría con un orden perfecto). Rango de 0 a 1.

nDCG admite relevancia graduada: el gold puede decir "el doc A vale 3, el doc B vale 2, el doc C vale 1". MRR y recall@k aplanan todo a binario. Se usa nDCG cuando el corpus tiene varios documentos parcialmente relevantes por consulta.

### Faithfulness

Para cada afirmación de la respuesta generada, se comprueba si la afirmación está respaldada por el contexto recuperado. La implementación estándar usa un prompt de LLM-as-judge que recibe (claim, context) y devuelve sí o no. La métrica es la fracción de afirmaciones que pasan.

Faithfulness detecta el modo de fallo del generador en el que el modelo inventa contenido. Aunque el retriever haya devuelto los chunks correctos, un generador que alucina está roto. Faithfulness también se llama groundedness, support o attribution.

Esta lección implementa la faithfulness con un juez mock determinista que comprueba si los tokens de cada afirmación se solapan con el contexto recuperado por encima de un umbral. En producción se cambia por una llamada real a un modelo. La forma de la métrica es la misma.

### Answer relevance

¿La respuesta realmente responde a la pregunta? Faithfulness pregunta "¿está la respuesta fundamentada en el contexto?". Answer relevance pregunta "¿está la respuesta fundamentada en la pregunta?". Una respuesta fiel pero fuera de tema puntúa alto en faithfulness y bajo en relevance. Una respuesta corta, dentro del tema, que ignora el contexto puntúa alto en relevance y bajo en faithfulness.

La implementación estándar también usa LLM-as-judge: se toman (question, answer) y se pregunta si la respuesta responde a la pregunta. Esta lección implementa un sustituto basado en solapamiento de tokens más juez.

## El fixture de qrels

```python
{
  "qid": "q1",
  "query": "what is the abort threshold for multipart uploads",
  "gold_doc_ids": ["d1", "d3"],
  "gold_answer_substring": "three failed parts",
  "graded_relevance": {"d1": 3, "d3": 2},
}
```

Cada consulta lleva:
- la cadena de la consulta,
- un conjunto de ids de documentos gold (para precision / recall / MRR),
- un dict de relevancia graduada (para nDCG),
- la subcadena de la respuesta gold (guardada como metadato de referencia en cada qrel; la faithfulness en esta lección se calcula juzgando las afirmaciones extraídas contra el contexto recuperado, no contra esta subcadena).

En producción se etiquetan. Esta lección incluye un fixture construido a mano para que el eval funcione de inmediato.

```figure
ci-rag-metric-ladder
```

## Constrúyelo

`code/main.py` implementa:

- `precision_at_k(retrieved, gold, k)` - la definición literal.
- `recall_at_k(retrieved, gold, k)` - la definición literal.
- `mean_reciprocal_rank(retrieved_list_of_lists, gold_list)` - la media sobre las consultas.
- `ndcg_at_k(retrieved, graded_relevance, k)` - DCG / IDCG con ganancias binarias o graduadas.
- `extract_claims(answer)` - divide una respuesta en afirmaciones con forma de oración.
- `faithfulness(claims, context_texts, judge)` - fracción de afirmaciones juzgadas como respaldadas.
- `answer_relevance(question, answer, judge)` - juez que determina si la respuesta responde a la pregunta.
- `MockJudge` - juez determinista por solapamiento de tokens para que el eval funcione offline.
- `evaluate_pipeline(pipeline_fn, qrels, ks)` - el orquestador que ejecuta todas las métricas.
- Una demo que ejecuta tres variantes del pipeline (baseline de chunker, recuperación híbrida, híbrida + rerank) contra los qrels e imprime una tabla de métricas.

Ejecútalo:

```bash
python3 code/main.py
npx tsx code/main.ts
```

La salida muestra precision@k, recall@k, MRR, nDCG@k, faithfulness y answer relevance de cada variante en una única tabla de métricas. La fila de recuperación híbrida supera al baseline de chunker en recall; la fila de rerank supera a la híbrida en MRR.

## Leer las métricas para diagnosticar fallos

| Síntoma | Causa probable | Qué corregir |
|---------|-------------|-------------|
| recall@k y precision@k bajos | El chunker cortó la respuesta o el retriever no la encuentra | Fronteras del chunker (lección 64) o modalidad del retriever (lección 65) |
| recall@k decente, MRR bajo | El chunk correcto está en el top-k pero no en la posición 1 | Reranker (lección 66) |
| MRR alto, faithfulness baja | El generador inventa contenido pese a tener el contexto correcto | Prompt de generación; force-cite-or-refuse |
| Faithfulness alta, relevance baja | La respuesta está fundamentada pero fuera de tema | Reescritor de consultas (lección 67) o prompt de generación |
| Las cuatro altas, los usuarios siguen quejándose | El conjunto de eval no es representativo | Ampliar los qrels con consultas reales de usuarios |

## Modos de fallo que la demo ocultará

**Sesgo del LLM-as-judge.** Un modelo juzga sus propias salidas como más fieles de lo que son. Usa una familia de modelos distinta para el juez que para el generador, o califica a mano una muestra.

**Qrels obsoletos.** Las respuestas gold se desvían a medida que cambia el corpus. Un doc que era gold para q1 en enero de 2024 deja de ser la respuesta correcta en octubre de 2024 porque el equipo renombró la función. Programa una revisión trimestral de los qrels.

**Los micro-chequeos de faithfulness pasan por alto las macro-afirmaciones.** La faithfulness por oración puede salir bien mientras la estructura general de la respuesta induce a error. Añade una revisión cualitativa a nivel de muestra además de la métrica automatizada.

**Recall@k enmascara fallos por consulta.** Un recall medio del 90% puede ocultar que una clase de consultas siempre falla. Segmenta los qrels por clase de consulta (literal, paraphrased, multi-topic) y reporta por segmento.

## Úsalo

Patrones de producción:

- Ejecuta el eval con cada cambio de retriever o de generador. Trata una regresión de recall@k como un fallo de test.
- Persiste la traza de métricas por consulta. Cuando un usuario se queja, busca la entrada de qrels que coincida y comprueba si se habría detectado.
- Estratifica los qrels: un conjunto smoke de 20 consultas que corre en CI; un conjunto de regresión de 200 que corre cada noche; un conjunto profundo de 2000 que corre semanalmente.

## Lánzalo

La lección 69 conecta el pipeline completo (chunker, retriever, reranker, generador) y ejecuta este eval contra el sistema de extremo a extremo.

## Ejercicios

1. Añade una quinta métrica de recuperación: hit-rate@k. Compárala con recall@k. Explica cuándo difieren.
2. Implementa una faithfulness graduada: 0 (no respaldada), 1 (parcialmente respaldada), 2 (totalmente respaldada). Actualiza la métrica en consecuencia.
3. Sustituye el juez mock por una llamada real a un modelo. Mide el desacuerdo entre el juez mock y el juez real sobre el fixture.
4. Añade un segmento por clase de consulta ("literal", "paraphrased", "multi-topic"). Reporta las métricas por segmento.
5. Añade una métrica de "answer length" (longitud de la respuesta) y correlaciónala con la faithfulness. Traza la curva.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Precision@k | "Hit rate sobre lo recuperado" | Fracción del top-k que son gold |
| Recall@k | "Hit rate sobre el gold" | Fracción del gold que está en el top-k |
| MRR | "Posición del primer acierto" | Media de 1 / rango del primer documento relevante |
| nDCG@k | "Calidad de ranking graduada" | DCG sobre el top-k dividido por el DCG ideal |
| Faithfulness | "Groundedness" | Fracción de las afirmaciones de la respuesta respaldadas por el contexto recuperado |
| Answer relevance | "¿Respondió a la pregunta?" | Si la respuesta coincide con la intención de la pregunta |
| Qrels | "Etiquetas gold" | El conjunto etiquetado de consultas con sus documentos y respuestas gold |

## Lecturas adicionales

- Buckley, Voorhees, "Evaluating Evaluation Measure Stability", SIGIR 2000 - el artículo canónico sobre métricas de ranking
- Jarvelin, Kekalainen, "Cumulated Gain-based Evaluation of IR Techniques" - el artículo original de nDCG
- [Ragas: Automated Evaluation of RAG Pipelines](https://docs.ragas.io)
- [Anthropic, Introducing Contextual Retrieval](https://www.anthropic.com/engineering/contextual-retrieval) - puntúa la recuperación con 1 menos recall@20
- Fase 11 lección 10 - fundamentos del framework de evaluación
- Fase 19 lecciones 64-67 - los componentes evaluados aquí
- Fase 19 lección 69 - el pipeline de extremo a extremo que este eval califica