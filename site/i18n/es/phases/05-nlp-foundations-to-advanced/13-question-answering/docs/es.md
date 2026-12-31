# Sistemas de pregunta y respuesta

> Tres sistemas dieron forma al QA moderno. El extractivo encontraba spans. El aumentado con recuperación los anclaba en documentos. El generativo producía respuestas. Todo asistente de IA moderno es una mezcla de los tres.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 11 (Traducción automática), Fase 5 · 10 (Mecanismos de atención)
**Tiempo:** ~75 minutos

## El problema

Un usuario escribe "¿Cuándo se lanzó el primer iPhone?" y espera "June 29, 2007". No "La historia de Apple es larga y variada". Ni "2007" aislado, sin una frase. Una respuesta directa, fundamentada y correcta.

Tres arquitecturas han dominado el QA en la última década.

- **QA extractivo.** Dada una pregunta y un pasaje que se sabe que contiene la respuesta, encontrar los índices de inicio y fin del span de la respuesta en el pasaje. SQuAD es el benchmark canónico.
- **QA de dominio abierto.** El pasaje no se proporciona. Primero recupera el pasaje relevante y luego extrae o genera una respuesta. Es la base de todo pipeline de RAG actual.
- **QA generativo / closed-book.** Un modelo de lenguaje grande responde desde su memoria paramétrica. Sin recuperación. El más rápido en inferencia, el menos fiable en hechos.

La tendencia en 2026 es híbrida: recuperar los mejores pasajes y luego dar un prompt a un modelo generativo para que responda fundamentándose en ellos. Eso es RAG, y la lección 14 cubre en profundidad la mitad de recuperación. Esta lección construye la mitad de QA.

## El concepto

![Arquitecturas de respuesta a preguntas: extractiva, con recuperación y generativa](../assets/qa.svg)

**Extractivo.** Codifica la pregunta y el pasaje juntos con un transformer (familia BERT). Entrena dos cabezas que predicen los índices de los tokens de inicio y fin de la respuesta. La pérdida es entropía cruzada sobre posiciones válidas. La salida es un span del pasaje. Nunca alucina (por construcción), nunca maneja preguntas que el pasaje no puede responder (por construcción).

**Con recuperación aumentada (RAG).** Dos etapas. Primero, un retriever encuentra los `k` mejores pasajes de un corpus. Segundo, un reader (extractivo o generativo) produce la respuesta usando esos pasajes. La separación retriever-reader permite entrenarlos y evaluarlos de forma independiente. El RAG moderno suele añadir un reranker entre ambos.

**Generativo.** Un LLM decoder-only (GPT, Claude, Llama) responde a partir de sus pesos aprendidos. Sin paso de recuperación. Excelente en conocimiento común, catastrófico en hechos raros o recientes. La tasa de alucinación está inversamente correlacionada con la frecuencia del hecho en los datos de preentrenamiento.

```figure
qa-span
```

## Constrúyelo

### Paso 1: QA extractivo con un modelo preentrenado

```python
from transformers import pipeline

qa = pipeline("question-answering", model="deepset/roberta-base-squad2")

passage = (
    "Apple Inc. released the first iPhone on June 29, 2007. "
    "The device was announced by Steve Jobs at Macworld in January 2007."
)
question = "When was the first iPhone released?"

answer = qa(question=question, context=passage)
print(answer)
```

```python
{'score': 0.98, 'start': 57, 'end': 70, 'answer': 'June 29, 2007'}
```

`deepset/roberta-base-squad2` está entrenado en SQuAD 2.0, que incluye preguntas sin respuesta. Por defecto, el pipeline `question-answering` devuelve el span con la puntuación más alta incluso cuando la puntuación nula del modelo gana — *no* devuelve automáticamente una respuesta vacía. Para obtener un comportamiento explícito de "no answer", pasa `handle_impossible_answer=True` a la llamada del pipeline: entonces devuelve una respuesta vacía solo cuando la puntuación nula supera todas las puntuaciones de span. En cualquier caso, comprueba siempre el campo `score`.

### Paso 2: un pipeline con recuperación aumentada (esquema)

```python
from sentence_transformers import SentenceTransformer
import numpy as np

encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

corpus = [
    "Apple Inc. released the first iPhone on June 29, 2007.",
    "Macworld 2007 featured the iPhone announcement by Steve Jobs.",
    "Android launched in 2008 as Google's mobile operating system.",
    "The first iPod was released in 2001.",
]
corpus_embeddings = encoder.encode(corpus, normalize_embeddings=True)


def retrieve(question, top_k=2):
    q_emb = encoder.encode([question], normalize_embeddings=True)
    sims = (corpus_embeddings @ q_emb.T).squeeze()
    order = np.argsort(-sims)[:top_k]
    return [corpus[i] for i in order]


def answer(question):
    passages = retrieve(question, top_k=2)
    combined = " ".join(passages)
    return qa(question=question, context=combined)


print(answer("When was the first iPhone released?"))
```

Pipeline de dos etapas. Un retriever denso (Sentence-BERT) encuentra pasajes relevantes por similitud semántica. Un reader extractivo (RoBERTa-SQuAD) extrae el span de respuesta de los mejores pasajes combinados. Funciona con corpus pequeños. Para un corpus de un millón de documentos, usa FAISS o una base de datos vectorial.

### Paso 3: generativo con RAG

```python
def rag_generate(question, llm):
    passages = retrieve(question, top_k=3)
    prompt = f"""Context:
{chr(10).join('- ' + p for p in passages)}

Question: {question}

Answer using only the context above. If the context does not contain the answer, say "I don't know."
"""
    return llm(prompt)
```

El patrón de prompt importa. Indicarle explícitamente al modelo que se fundamente en el contexto y devuelva "I don't know" cuando el contexto es insuficiente recorta las tasas de alucinación un 40-60% en comparación con un prompt ingenuo. Los patrones más elaborados añaden citas, puntuaciones de confianza y extracción estructurada.

### Paso 4: una evaluación que refleja el mundo real

SQuAD usa **Exact Match (EM)** y **F1 a nivel de token**. EM es una coincidencia estricta tras la normalización (minúsculas, quitar puntuación, eliminar artículos) — o la predicción coincide exactamente o puntúa 0. El F1 se calcula sobre el solapamiento de tokens entre predicción y referencia y da crédito parcial. Ambos infravaloran las paráfrasis: "June 29, 2007" frente a "June 29th, 2007" suele obtener 0 de EM (el ordinal rompe la normalización) pero aún gana un F1 sustancial por los tokens que coinciden.

Para QA en producción:

- **Exactitud de la respuesta** (juzgada por LLM o por humanos, ya que las métricas no capturan la equivalencia semántica).
- **Exactitud de las citas.** ¿El pasaje citado realmente respalda la respuesta? Trivial de comprobar automáticamente por coincidencia de cadenas entre las citas generadas y los pasajes recuperados.
- **Calibración del rechazo.** Cuando la respuesta no está en los pasajes recuperados, ¿dice correctamente el sistema "I don't know"? Mide la tasa de confianza falsa.
- **Recall de la recuperación.** Antes de evaluar el reader, mide si el retriever consigue que el pasaje correcto entre en el top-`k`. Un reader no puede arreglar un pasaje que falta.

### RAGAS: el framework de evaluación de producción en 2026

`RAGAS` está diseñado expresamente para sistemas RAG y es la opción por defecto en producción en 2026. Puntúa cuatro dimensiones sin requerir respuestas de referencia (gold):

- **Fidelidad.** ¿Cada afirmación de la respuesta proviene del contexto recuperado? Se mide mediante entailment basado en NLI. Tu métrica principal de alucinación.
- **Relevancia de la respuesta.** ¿La respuesta aborda la pregunta? Se mide generando preguntas hipotéticas a partir de la respuesta y comparándolas con la pregunta real.
- **Precisión del contexto.** De los chunks recuperados, ¿qué fracción era realmente relevante? Precisión baja = ruido en el prompt.
- **Recall del contexto.** ¿El conjunto recuperado contenía toda la información necesaria? Recall bajo = el reader no puede tener éxito.

La puntuación sin referencias permite evaluar sobre tráfico real de producción sin respuestas gold curadas. Añade LLM-as-judge encima para preguntas abiertas donde las métricas exact-match son inútiles.

`pip install ragas`. Conecta tu retriever + reader. Obtén cuatro escalares por consulta. Alerta ante regresiones.

## Úsalo

El stack de 2026.

| Caso de uso | Recomendado |
|---------|-------------|
| Pasaje dado, encontrar el span de respuesta | `deepset/roberta-base-squad2` |
| Sobre un corpus fijo, closed-book no es aceptable | RAG: retriever denso + reader LLM |
| En tiempo real sobre un almacén de documentos | RAG con retriever híbrido (BM25 + denso) + reranker (lección 14) |
| QA conversacional (preguntas de seguimiento) | LLM con historial de conversación + RAG en cada turno |
| Dominios muy factuales y regulados | Extractivo sobre un corpus autoritativo; nunca generativo solo |

El QA extractivo está pasado de moda en 2026 porque el RAG con LLMs cubre más casos. Aun así se sigue usando en contextos donde se exige cita literal: investigación jurídica, cumplimiento normativo, herramientas de auditoría.

## Ponlo en producción

Guarda como `outputs/skill-qa-architect.md`:

```markdown
---
name: qa-architect
description: Elige la arquitectura de QA, la estrategia de recuperación y el plan de evaluación.
version: 1.0.0
phase: 5
lesson: 13
tags: [nlp, qa, rag]
---

Dados los requisitos (tamaño del corpus, tipo de pregunta, restricción de factualidad, presupuesto de latencia), devuelves:

1. Arquitectura. Extractiva, RAG con lector extractivo, RAG con lector generativo o LLM sin recuperación. Motivo en una frase.
2. Recuperador. Ninguno, BM25, denso (nombra el codificador) o híbrido.
3. Lector. Modelo ajustado en SQuAD, LLM con nombre o "DistilBERT ajustado al dominio".
4. Evaluación. EM + F1 para benchmarks extractivos; exactitud de la respuesta + exactitud de la cita + calibración del rechazo para producción. Nombra qué mides y cómo lo mides.

Rechaza respuestas de un LLM sin recuperación para preguntas regulatorias o sensibles al cumplimiento. Rechaza cualquier sistema de QA sin una línea base de recuperación (no puedes evaluar al lector sin saber si el recuperador encontró el pasaje correcto). Señala que las preguntas que exigen razonamiento multi-salto necesitan recuperadores especializados en multi-salto, como sistemas entrenados en HotpotQA.
```

## Ejercicios

1. **Fácil.** Monta el pipeline extractivo de SQuAD de arriba sobre 10 pasajes de Wikipedia. Escribe a mano 10 preguntas. Mide con qué frecuencia la respuesta es correcta. Deberías obtener 7-9 correctas si los pasajes y las preguntas están limpios.
2. **Intermedio.** Añade un clasificador de rechazo. Cuando la puntuación superior de recuperación esté por debajo de un umbral (por ejemplo 0.3 de coseno), devuelve "I don't know" en lugar de llamar al reader. Ajusta el umbral en un conjunto held-out.
3. **Difícil.** Construye un pipeline RAG sobre un corpus de 10.000 documentos a tu elección. Implementa recuperación híbrida (BM25 + denso) con fusión RRF (ver lección 14). Mide la exactitud de las respuestas con y sin el paso híbrido. Documenta qué tipos de pregunta se benefician más.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| QA extractivo | Encontrar el span de la respuesta | Predecir los índices de inicio y fin de la respuesta dentro de un pasaje dado. |
| QA de dominio abierto | QA sobre un corpus | No hay pasaje dado; hay que recuperar y luego responder. |
| RAG | Recuperar y luego generar | Generación aumentada por recuperación. Pipeline retriever + reader. |
| SQuAD | Benchmark canónico | Stanford Question Answering Dataset. Métricas EM + F1. |
| Alucinación | Respuesta inventada | Salida del reader no respaldada por el contexto recuperado. |
| Calibración del rechazo | Saber cuándo callarse | El sistema dice correctamente "I don't know" cuando no puede responder. |

## Lecturas recomendadas

- [Rajpurkar et al. (2016). SQuAD: 100,000+ Questions for Machine Comprehension of Text](https://arxiv.org/abs/1606.05250) — el artículo del benchmark.
- [Karpukhin et al. (2020). Dense Passage Retrieval for Open-Domain QA](https://arxiv.org/abs/2004.04906) — DPR, el retriever denso canónico para QA.
- [Lewis et al. (2020). Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks](https://arxiv.org/abs/2005.11401) — el artículo que le dio nombre a RAG.
- [Gao et al. (2023). Retrieval-Augmented Generation for Large Language Models: A Survey](https://arxiv.org/abs/2312.10997) — una revisión exhaustiva de RAG.