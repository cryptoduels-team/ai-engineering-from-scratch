# Resumen de textos

> Los sistemas extractivos te dicen qué dijo el documento. Los sistemas abstractivos te dicen qué quiso decir el autor. Tareas distintas, riesgos distintos.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 02 (BoW + TF-IDF), Fase 5 · 11 (Traducción automática)
**Tiempo:** ~75 minutos

## El problema

Un artículo de noticias de 2.000 palabras llega a tu feed. Necesitas 120 palabras que lo capturen. Puedes escoger las tres oraciones más importantes del artículo (extractivo) o reescribir el contenido con tus propias palabras (abstractivo). Ambos reciben el nombre de resumen. Son problemas completamente distintos.

El resumen extractivo es un problema de ranking. Puntúa cada oración y devuelve el top-`k`. La salida siempre es gramatical porque se toma textualmente del original. El riesgo es dejar fuera contenido distribuido a lo largo del artículo.

El resumen abstractivo es un problema de generación. Un transformer produce texto nuevo condicionado por la entrada. La salida es fluida y compresiva, pero puede alucinar hechos que no estaban en la fuente. El riesgo es la fabricación de hechos con total seguridad.

Esta lección construye ambos, con el modo de fallo que le es propio a cada uno.

## El concepto

![Resumen extractivo con TextRank frente a resumen abstractivo con un transformer](../assets/summarization.svg)

**Extractivo.** Trata el artículo como un grafo donde los nodos son oraciones y las aristas son similitudes. Ejecuta PageRank (o algo parecido) sobre el grafo para puntuar las oraciones según su conexión con todo lo demás. Las oraciones con mayor puntuación forman el resumen. La implementación canónica es **TextRank** (Mihalcea y Tarau, 2004).

**Abstractivo.** Haz un ajuste fino de un transformer encoder-decoder (BART, T5, Pegasus) sobre pares de documento y resumen. En inferencia, el modelo lee el documento y genera el resumen token a token mediante cross-attention. Pegasus en particular usa un objetivo de preentrenamiento de gap-sentences que lo hace excelente para resumir sin mucho ajuste fino.

Evaluación con **ROUGE** (Recall-Oriented Understudy for Gisting Evaluation). ROUGE-1 y ROUGE-2 miden el solapamiento de unigramas y bigramas. ROUGE-L mide la subsecuencia común más larga. Más alto es mejor, pero 40 de ROUGE-L es "bueno" y 50 es "excepcional". Todos los artículos reportan las tres. Usa el paquete `rouge-score`.

```figure
summarize-collapse
```

## Constrúyelo

### Paso 1: TextRank (extractivo)

```python
import math
import re
from collections import Counter


def sentence_split(text):
    return re.split(r"(?<=[.!?])\s+", text.strip())


def similarity(s1, s2):
    w1 = Counter(s1.lower().split())
    w2 = Counter(s2.lower().split())
    intersection = sum((w1 & w2).values())
    denom = math.log(len(w1) + 1) + math.log(len(w2) + 1)
    if denom == 0:
        return 0.0
    return intersection / denom


def textrank(text, top_k=3, damping=0.85, iterations=50, epsilon=1e-4):
    sentences = sentence_split(text)
    n = len(sentences)
    if n <= top_k:
        return sentences

    sim = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i != j:
                sim[i][j] = similarity(sentences[i], sentences[j])

    scores = [1.0] * n
    for _ in range(iterations):
        new_scores = [1 - damping] * n
        for i in range(n):
            total_out = sum(sim[i]) or 1e-9
            for j in range(n):
                if sim[i][j] > 0:
                    new_scores[j] += damping * sim[i][j] / total_out * scores[i]
        if max(abs(s - ns) for s, ns in zip(scores, new_scores)) < epsilon:
            scores = new_scores
            break
        scores = new_scores

    ranked = sorted(range(n), key=lambda k: scores[k], reverse=True)[:top_k]
    ranked.sort()
    return [sentences[i] for i in ranked]
```

Dos cosas que conviene destacar. La función de similitud usa solapamiento de palabras con normalización logarítmica, que es la variante original de TextRank. El coseno de vectores TF-IDF también funciona. El factor de amortiguación de 0.85 y el número de iteraciones son los valores por defecto de PageRank.

### Paso 2: abstractivo con BART

```python
from transformers import pipeline

summarizer = pipeline("summarization", model="facebook/bart-large-cnn")

article = """(long news article text)"""

summary = summarizer(article, max_length=120, min_length=60, do_sample=False)
print(summary[0]["summary_text"])
```

BART-large-CNN fue ajustado con ajuste fino sobre el corpus CNN/DailyMail. Produce resúmenes de estilo noticioso listos para usar. Para otros dominios (artículos científicos, diálogo, legal), usa el checkpoint de Pegasus correspondiente o haz un ajuste fino con tus datos objetivo.

### Paso 3: evaluación con ROUGE

```python
from rouge_score import rouge_scorer

scorer = rouge_scorer.RougeScorer(["rouge1", "rouge2", "rougeL"], use_stemmer=True)
scores = scorer.score(reference_summary, generated_summary)
print({k: round(v.fmeasure, 3) for k, v in scores.items()})
```

Usa siempre stemming. Sin él, "running" y "run" cuentan como palabras distintas y ROUGE subestima el conteo.

### Más allá de ROUGE (evaluación de resumen en 2026)

ROUGE ha sido la métrica dominante para resumen durante veinte años y en 2026 es insuficiente por sí sola. Un metaanálisis a gran escala de artículos de NLG mostró:

- **BERTScore** (similitud de embeddings contextuales) ganó terreno hasta 2023 y ahora se reporta junto a ROUGE en la mayoría de los artículos de resumen.
- **BARTScore** trata la evaluación como generación: puntúa el resumen según la probabilidad que un BART preentrenado le asigna dado el texto fuente.
- **MoverScore** (Earth Mover's Distance sobre embeddings contextuales) alcanzó el primer puesto en los benchmarks de resumen de 2025 porque captura el solapamiento semántico mejor que ROUGE.
- **FactCC** y la **fidelidad basada en QA** eran comunes en 2021-2023; ahora suelen ser reemplazados por **G-Eval** (una cadena de prompts con GPT-4 que puntúa coherencia, consistencia, fluidez y relevancia con razonamiento chain-of-thought).
- **G-Eval** y enfoques similares de LLM como juez coinciden con el juicio humano ~80% de las veces cuando las rúbricas están bien diseñadas.

Recomendación para producción: reporta ROUGE-L para comparaciones legacy, BERTScore para solapamiento semántico y G-Eval para coherencia y factualidad. Calibra contra 50-100 resúmenes etiquetados por humanos.

### Paso 4: el problema de la factualidad

Los resúmenes abstractivos son propensos a la alucinación. Los resúmenes extractivos conllevan un riesgo de alucinación mucho menor porque la salida se toma textualmente de la fuente, aunque pueden inducir a error si las oraciones de la fuente están descontextualizadas, desactualizadas o se citan fuera de orden. Esta es, por mucho, la principal razón por la que los sistemas de producción siguen prefiriendo métodos extractivos para contenido vinculado al cumplimiento normativo.

Tipos de alucinación que conviene nombrar:

- **Intercambio de entidad.** La fuente dice "John Smith". El resumen dice "John Brown".
- **Desvío numérico.** La fuente dice "25.000". El resumen dice "25 millones".
- **Inversión de polaridad.** La fuente dice "rechazó la oferta". El resumen dice "aceptó la oferta".
- **Invención de hechos.** La fuente no menciona al CEO. El resumen dice que el CEO lo aprobó.

Enfoques de evaluación que funcionan:

- **FactCC.** Un clasificador binario entrenado con entailment entre oraciones de la fuente y oraciones del resumen. Predice factual / no factual.
- **Factualidad basada en QA.** Hazle a un modelo de QA preguntas cuyas respuestas están en la fuente. Si el resumen sostiene respuestas distintas, márcalo.
- **F1 a nivel de entidad.** Compara las entidades nombradas de la fuente frente a las del resumen. Las entidades presentes solo en el resumen son sospechosas.

Para todo lo orientado al usuario donde la factualidad importa (noticias, medicina, legal, finanzas), lo extractivo es el valor por defecto más seguro. Lo abstractivo necesita una verificación de factualidad en el bucle.

## Úsalo

El stack de 2026:

| Caso de uso | Recomendado |
|---------|-------------|
| Noticias, resumen de 3-5 oraciones, inglés | `facebook/bart-large-cnn` |
| Artículos científicos | `google/pegasus-pubmed` o un T5 ajustado |
| Multi-documento, formato largo | Cualquier LLM con contexto de 32k+, con prompting |
| Resumen de diálogos | `philschmid/bart-large-cnn-samsum` |
| Extractivo, bajo riesgo de alucinación por construcción | TextRank o el LSA / LexRank de `sumy` |

Los LLM con contexto largo suelen superar a los modelos especializados en 2026 cuando el cómputo no es una restricción. El tradeoff es costo y reproducibilidad; los modelos especializados dan salidas más consistentes.

## Ponlo en producción

Guarda como `outputs/skill-summary-picker.md`:

```markdown
---
name: summary-picker
description: Elige extractivo o abstractivo, biblioteca concreta y comprobación de factualidad.
version: 1.0.0
phase: 5
lesson: 12
tags: [nlp, summarization]
---

Dada una tarea (tipo de documento, requisito de cumplimiento, longitud, presupuesto de cómputo), devuelves:

1. Enfoque. Extractivo o abstractivo. Explica en una frase por qué.
2. Modelo inicial / biblioteca. Nómbralo. `sumy.TextRankSummarizer`, `facebook/bart-large-cnn`, `google/pegasus-pubmed` o un prompt de LLM.
3. Plan de evaluación. ROUGE-1, ROUGE-2, ROUGE-L (usa rouge-score con stemming). Además, comprobación de factualidad si es abstractivo.
4. Un modo de fallo que sondear. El intercambio de entidades es el más común en el resumen abstractivo de noticias; señala las muestras en las que las entidades del origen no aparecen en el resumen.

Rechaza el resumen abstractivo para contenido médico, legal, financiero o regulado sin una barrera de factualidad. Señala que una entrada que supera la ventana de contexto del modelo necesita resumen map-reduce por fragmentos (no solo truncamiento).
```

## Ejercicios

1. **Fácil.** Ejecuta TextRank sobre 5 artículos de noticias. Compara el top-3 de oraciones con un resumen de referencia. Mide ROUGE-L. Deberías ver 30-45 de ROUGE-L en artículos estilo CNN/DailyMail.
2. **Medio.** Implementa factualidad a nivel de entidad: extrae entidades nombradas de la fuente y del resumen (spaCy), calcula el recall de las entidades de la fuente en el resumen y la precisión de las entidades del resumen frente a la fuente. Precisión alta y recall bajo significa seguro pero escueto; precisión baja significa entidades alucinadas.
3. **Difícil.** Compara BART-large-CNN contra un LLM (Claude o GPT-4) en 50 artículos de CNN/DailyMail. Reporta ROUGE-L, factualidad (por F1 de entidades) y costo por resumen. Documenta en qué gana cada uno.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|-----------------------|
| Extractivo | Escoger oraciones | Devuelve oraciones textuales de la fuente. Nunca alucina. |
| Abstractivo | Reescribir | Genera texto nuevo condicionado a la fuente. Puede alucinar. |
| ROUGE | Métrica de resumen | Solapamiento de n-gramas / LCS entre la salida del sistema y la referencia. |
| TextRank | Extractivo basado en grafos | PageRank sobre un grafo de similitud de oraciones. |
| Factualidad | ¿Es correcto? | Si las afirmaciones del resumen están respaldadas por la fuente. |
| Alucinación | Contenido inventado | Contenido del resumen que la fuente no respalda. |

## Lecturas adicionales

- [Mihalcea y Tarau (2004). TextRank: Bringing Order into Texts](https://aclanthology.org/W04-3252/) — el artículo canónico del resumen extractivo.
- [Lewis et al. (2019). BART: Denoising Sequence-to-Sequence Pre-training](https://arxiv.org/abs/1910.13461) — el artículo de BART.
- [Zhang et al. (2019). PEGASUS: Pre-training with Extracted Gap-sentences](https://arxiv.org/abs/1912.08777) — Pegasus y el objetivo de gap-sentence.
- [Lin (2004). ROUGE: A Package for Automatic Evaluation of Summaries](https://aclanthology.org/W04-1013/) — el artículo de ROUGE.
- [Maynez et al. (2020). On Faithfulness and Factuality in Abstractive Summarization](https://arxiv.org/abs/2005.00661) — el artículo sobre el panorama de la factualidad.