---
id: summarization-qa-nli
title: Summarization, QA, NLI and Multilingual NLP
code: SQ
subtitle: Resume, responde preguntas, comprueba implicaciones y transfiere conocimiento entre idiomas. Modelos y métricas.
hue: 285
sources: phases/05-nlp-foundations-to-advanced/12-text-summarization, phases/05-nlp-foundations-to-advanced/13-question-answering, phases/05-nlp-foundations-to-advanced/18-multilingual-nlp, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment
source_hash: 452c3d3b36b29868
---

## Respuestas basadas en evidencia con control NLI
type: architecture
from: phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

```arch
node | q | 1,1 | Pregunta | | client
node | retr | 2,1 | Recuperador | k mejores pasajes | process
node | read | 3,1 | Lector | fragmento o respuesta del LLM | model
node | nli | 4,1 | Verificación NLI | ¿se deduce del contexto? | model
node | corpus | 2,2 | Corpus | BM25, denso o híbrido | store
node | out | 4,2 | Respuesta | o «No lo sé» | client
edge | q | retr |
edge | corpus | retr | busca
edge | retr | read | pasajes
edge | read | nli | respuesta
edge | nli | out | implicación
```

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/code/main.py, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

| Tarea | Código |
|---|---|
| Resumen extractivo | `textrank(text, top_k=3, damping=0.85, iterations=50, epsilon=1e-4)` |
| Resumen abstractivo | `pipeline("summarization", model="facebook/bart-large-cnn")` |
| Generar el resumen | `summarizer(article, max_length=120, min_length=60, do_sample=False)` |
| ROUGE con stemming | `rouge_scorer.RougeScorer(["rouge1", "rouge2", "rougeL"], use_stemmer=True)` |
| QA extractivo | `pipeline("question-answering", model="deepset/roberta-base-squad2")` |
| Permitir respuesta vacía | pasa `handle_impossible_answer=True` a la llamada del pipeline |
| Métricas SQuAD | `exact_match(pred, gold)` y `token_f1(pred, gold)` |
| Etiquetas de tema zero-shot | `zs(text, candidate_labels=labels)` |

## TextRank, paso a paso
type: flow
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/code/main.py, phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md

1. **Partir**: `sentence_split` corta tras `.`, `!` o `?`. Pocas frases: devuelve todas.
2. **Grafo**: `similarity` es solapamiento de palabras sobre el log de ambas longitudes.
3. **Iterar**: cada score es `1 - damping` más los scores de vecinos amortiguados.
4. **Parar**: cambio por debajo de `epsilon`, o se pasan `iterations`.
5. **Salida**: las `top_k` frases mejores, en orden del documento.

## Métricas
type: concepts
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/code/main.py

- **ROUGE-1, ROUGE-2**: solapamiento de unigramas y bigramas con la referencia.
- **ROUGE-L**: subsecuencia común más larga. 40 es bueno. 50 es excepcional.
- **EM**: exact match tras normalización. Si no, el score es 0.
- **Token F1**: $F_1 = \frac{2PR}{P + R}$ sobre solapamiento de tokens. Da crédito parcial.
- **BERTScore**: similitud de embeddings contextuales. Repórtalo junto a ROUGE.
- **G-Eval**: juez LLM con chain-of-thought. Coincide con humanos ~80% de las veces.
- **F1 a nivel de entidad**: las entidades que solo aparecen en el resumen son sospechosas.
- **RAGAS**: faithfulness, answer relevance, context precision, context recall.

## Preguntas
type: qa
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

- **¿Extractivo o abstractivo?** Extractivo para texto de noticias, médico, legal y financiero. El abstractivo necesita un chequeo de factualidad.
- **¿Cómo funciona la clasificación zero-shot?** Cada etiqueta se convierte en una hipótesis. Elige la etiqueta con mayor implicación.
- **¿Qué idioma fuente para la transferencia?** Prueba primero un pariente cercano de altos recursos. Hindi para destinos indios.
- **¿Por qué exactitud por idioma?** El agregado esconde la cola larga.
- **¿RAGAS necesita respuestas de referencia?** No. Puntúa cuatro dimensiones sin referencias.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

- Usa siempre stemming en ROUGE. Si no, "running" y "run" no casan.
- Reporta ROUGE-L, BERTScore y G-Eval. Calibra con 50-100 resúmenes etiquetados por humanos.
- Dile al modelo que use solo el contexto y que diga "I don't know."
- Comprueba siempre el campo `score` del pipeline de QA.
- Ejecuta una comprobación básica etiquetada de 100 ejemplos antes de enviar clasificación zero-shot.
- Para entradas por encima de la ventana de contexto, usa map-reduce por chunks, no truncación.

## NLI y faithfulness
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

```python
nli = pipeline("text-classification",
               model="facebook/bart-large-mnli",
               top_k=None)                       # devuelve las tres etiquetas
result = nli({"text": premise, "text_pair": hypothesis})[0]
zs = pipeline("zero-shot-classification", model="facebook/bart-large-mnli")
result = zs(text, candidate_labels=labels)       # etiquetas por puntuación

def is_faithful(answer, context, threshold=0.5):
    result = nli({"text": context, "text_pair": answer})[0]
    entail = next(s for s in result if s["label"] == "entailment")
    return entail["score"] > threshold           # el contexto respalda la afirmación
```

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El resumen dice "John Brown" | Intercambio de entidad en salida abstractiva | Marca entidades que no están en la fuente |
| "25,000" se vuelve "25 million" | Deriva numérica | Usa extractivo o un control de factualidad |
| Span devuelto para pregunta sin respuesta | Puntuación nula ignorada por defecto | Fija `handle_impossible_answer=True` |
| El reader parece malo | El retriever perdió el pasaje | Mide el recall de recuperación en el top-`k` |
| ~60% solo con la hipótesis | "not", "never" filtran la etiqueta | Línea base de hipótesis sola, ANLI |
| Caída de 20+ F1 en premisas largas | Modelo NLI a nivel de frase | Usa un modelo entrenado con DocNLI |
| El zero-shot oscila 10+ puntos | Sensibilidad a la plantilla | Ajusta `hypothesis_template` |
| Salida hindi sutilmente incorrecta | 3-5x tokens por palabra | Comprueba la fertilidad, `byte_fallback=True` |

## Valores por defecto y números
type: defaults
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/code/main.py, phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `damping` de TextRank | 0.85 | Valor por defecto de PageRank |
| `iterations` de TextRank | 50 | Para temprano por debajo de `epsilon` 1e-4 |
| `max_length` de BART | 120 | Con `min_length=60` |
| `threshold` de rechazo | 0.3 | Mejor puntuación de recuperación por debajo: rechazar |
| Umbral de `is_faithful` | 0.5 | La puntuación de implicación debe superarlo |
| Ejemplos de pocos disparos | 100-500 | Idioma objetivo. 95-98% del inglés |
| `learning_rate` | 2e-5 | Tasas más altas colapsan la alineación |
| `num_train_epochs` | 5 | Seguro para 100-500 ejemplos |

## Abreviaturas
type: glossary
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

- **ROUGE**: Recall-Oriented Understudy for Gisting Evaluation. Solapamiento de n-gramas y LCS.
- **SQuAD**: Stanford Question Answering Dataset. Métricas EM y F1.
- **NLI**: Natural Language Inference. Entailment, contradicción o neutral.
- **RTE**: Recognizing Textual Entailment. El nombre viejo de NLI.
- **MultiNLI**: 433k pares en 10 géneros. El corpus estándar de entrenamiento NLI.
- **ANLI**: Adversarial NLI. Humanos escribieron pares para romper modelos.
- **XLM-R**: RoBERTa de 100 idiomas sobre CommonCrawl. Base 270M, Large 550M.
- **NLLB**: No Language Left Behind. 200 idiomas, 55 de bajos recursos.

## Normalización SQuAD
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/13-question-answering/code/main.py

```python
def normalize(text):
    text = text.lower()
    text = re.sub(r"\b(a|an|the)\b", " ", text)  # elimina artículos
    text = re.sub(r"[^\w\s]", " ", text)         # quita la puntuación
    return " ".join(text.split())

exact_match("June 29th, 2007", "June 29, 2007")  # 0.0
token_f1("June 29th, 2007", "June 29, 2007")     # 0.67
token_f1("29 June 2007", "June 29, 2007")        # 1.00, EM vale 0
refusal_from_score(top_retrieval_score, threshold=0.3)  # True indica rechazo
```

## Elegir un modelo
type: command-table
from: phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md, phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md, phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md, phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md

| Comando | Qué hace |
|---|---|
| `facebook/bart-large-cnn` | Resumen de noticias de 3 a 5 frases, inglés |
| `google/pegasus-pubmed` | Resúmenes de papers científicos |
| `philschmid/bart-large-cnn-samsum` | Resúmenes de diálogos |
| `deepset/roberta-base-squad2` | Span de respuesta de un pasaje dado |
| `facebook/bart-large-mnli` | Clasificación zero-shot ligera |
| `cross-encoder/nli-deberta-v3-base` | NLI rápida en el dispositivo |
| `joeddav/xlm-roberta-large-xnli` | Clasificación zero-shot en muchos idiomas |
| `facebook/nllb-200-distilled-600M` | Traducción, 200 idiomas |