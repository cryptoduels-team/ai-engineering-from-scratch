# Evaluación de LLMs — RAGAS, DeepEval, G-Eval

> Exact match y F1 no capturan la equivalencia semántica. La revisión humana no escala. LLM-as-judge es la respuesta en producción — con la calibración suficiente para confiar en el número.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 13 (Question Answering), Fase 5 · 14 (Information Retrieval)
**Tiempo:** ~75 minutos

## El problema

Tu sistema RAG responde: "June 29th, 2007."
La referencia gold es: "June 29, 2007."
Exact Match puntúa 0. F1 puntúa ~75%. Un humano puntuaría 100%.

Ahora multiplica por 10.000 casos de prueba. Multiplica otra vez por cada cambio en el retriever, el chunking, el prompt o el modelo. Necesitas un evaluador que entienda el significado, que sea barato de ejecutar a escala, que no mienta sobre las regresiones y que saque a la luz los modos de fallo correctos.

En 2026 hay tres frameworks que dominan este problema.

- **RAGAS.** Retrieval-Augmented Generation ASsessment. Cuatro métricas de RAG (fidelidad, relevancia de la respuesta, precisión del contexto, recall del contexto) con backends NLI + LLM-judge. Con respaldo de investigación, ligero.
- **DeepEval.** Pytest para LLMs. Métricas G-Eval, task-completion, hallucination, bias. Nativo de CI/CD.
- **G-Eval.** Un método (y una métrica de DeepEval): LLM-as-judge con chain-of-thought, criterios personalizados y puntuación 0-1.

Los tres se apoyan en LLM-as-judge. Esta lección desarrolla la intuición sobre el método y la capa de confianza que lo rodea.

## El concepto

![Cuatro dimensiones de evaluación y arquitectura con un LLM como juez](../assets/llm-evaluation.svg)

**LLM-as-judge.** Sustituye una métrica estática por un LLM que puntúa las salidas dada una rúbrica. Dado `(query, context, answer)`, envía un prompt a un LLM juez: "Puntúa de 0 a 1 la fidelidad." Devuelve la puntuación.

Por qué funciona: los LLM aproximan el juicio humano a una fracción mínima del coste. GPT-4o-mini a ~$0.003 per scored case enables 1000-sample regression eval runs for under $5.

Por qué falla en silencio:

1. **Sesgo del juez.** Los jueces prefieren respuestas más largas, respuestas de su propia familia de modelos, respuestas que encajan con el estilo del prompt.
2. **Fallos de parseo de JSON.** JSON malformado → puntuación NaN → excluida en silencio del agregado. Los usuarios de RAGAS conocen este dolor. Blinda con try/except + un modo de fallo explícito.
3. **Deriva entre versiones del modelo.** Actualizar el juez cambia todas las métricas. Congela modelo del juez + versión.

**Las cuatro métricas de RAG.**

| Métrica | Pregunta | Backend |
|--------|----------|---------|
| Fidelidad | ¿Cada afirmación de la respuesta proviene del contexto recuperado? | Entailment basado en NLI |
| Relevancia de la respuesta | ¿La respuesta responde a la pregunta? | Genera preguntas hipotéticas a partir de la respuesta; compáralas con la pregunta real |
| Precisión del contexto | De los chunks recuperados, ¿qué fracción eran relevantes? | LLM-judge |
| Recall del contexto | ¿La recuperación devolvió todo lo necesario? | LLM-judge contra la respuesta gold |

**G-Eval.** Define un criterio personalizado: "¿La respuesta citó la fuente correcta?" El framework lo expande automáticamente en pasos de evaluación con chain-of-thought y después puntúa de 0 a 1. Útil para dimensiones de calidad específicas del dominio que RAGAS no cubre.

**Calibración.** Nunca confíes en la puntuación cruda del juez hasta tener una correlación frente a etiquetas humanas. Ejecuta 100 ejemplos etiquetados a mano. Grafica juez frente a humano. Calcula el rho de Spearman. Si rho < 0.7, tu rúbrica del juez necesita trabajo.

```figure
n5-judge-gauge
```

## Constrúyelo

### Paso 1: fidelidad con NLI (estilo RAGAS)

```python
from typing import Callable
from transformers import pipeline

nli = pipeline("text-classification",
               model="MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli",
               top_k=None)

# `llm` es cualquier objeto invocable que recibe el prompt como str y devuelve el texto generado como str.
# Ejemplo: llm = lambda p: client.messages.create(model="claude-haiku-4-5", ...).content[0].text
LLM = Callable[[str], str]


def atomic_claims(answer: str, llm: LLM) -> list[str]:
    prompt = f"""Break this answer into simple factual claims (one per line):
{answer}
"""
    return llm(prompt).splitlines()


def faithfulness(answer: str, context: str, llm: LLM) -> float:
    claims = atomic_claims(answer, llm)
    if not claims:
        return 0.0
    supported = 0
    for claim in claims:
        result = nli({"text": context, "text_pair": claim})[0]
        entail = next((s for s in result if s["label"] == "entailment"), None)
        if entail and entail["score"] > 0.5:
            supported += 1
    return supported / len(claims)
```

Descompón la respuesta en afirmaciones atómicas. Verifica cada afirmación con NLI contra el contexto recuperado. Fidelidad = fracción respaldada.

### Paso 2: relevancia de la respuesta

```python
import numpy as np
from sentence_transformers import SentenceTransformer

# encoder: cualquier modelo que implemente .encode(texts, normalize_embeddings=True) -> ndarray
# e.g., encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")

def answer_relevance(question: str, answer: str, encoder, llm: LLM, n: int = 3) -> float:
    prompt = f"Write {n} questions this answer could be the answer to:\n{answer}"
    generated = [line for line in llm(prompt).splitlines() if line.strip()][:n]
    if not generated:
        return 0.0
    q_emb = np.asarray(encoder.encode([question], normalize_embeddings=True)[0])
    g_embs = np.asarray(encoder.encode(generated, normalize_embeddings=True))
    sims = [float(q_emb @ g_emb) for g_emb in g_embs]
    return sum(sims) / len(sims)
```

Si la respuesta implica preguntas distintas a la que se hizo, la relevancia cae.

### Paso 3: métrica personalizada con G-Eval

```python
from deepeval.metrics import GEval
from deepeval.test_case import LLMTestCaseParams, LLMTestCase

metric = GEval(
    name="Correctness",
    criteria="The answer should be factually accurate and match the expected output.",
    evaluation_steps=[
        "Read the expected output.",
        "Read the actual output.",
        "List factual claims in the actual output.",
        "For each claim, mark supported or unsupported by the expected output.",
        "Return score = fraction supported.",
    ],
    evaluation_params=[LLMTestCaseParams.INPUT, LLMTestCaseParams.ACTUAL_OUTPUT, LLMTestCaseParams.EXPECTED_OUTPUT],
)

test = LLMTestCase(input="When was the first iPhone released?",
                   actual_output="June 29th, 2007.",
                   expected_output="June 29, 2007.")
metric.measure(test)
print(metric.score, metric.reason)
```

Los pasos de evaluación son la rúbrica. Los pasos explícitos son más estables que los prompts implícitos de "puntúa 0-1".

### Paso 4: compuerta de CI

```python
import deepeval
from deepeval.metrics import FaithfulnessMetric, ContextualRelevancyMetric


def test_rag_system():
    cases = load_regression_cases()
    faith = FaithfulnessMetric(threshold=0.85)
    rel = ContextualRelevancyMetric(threshold=0.7)
    for case in cases:
        faith.measure(case)
        assert faith.score >= 0.85, f"faithfulness regression on {case.id}"
        rel.measure(case)
        assert rel.score >= 0.7, f"relevancy regression on {case.id}"
```

Envíalo como un archivo de pytest. Ejecútalo en cada PR. Bloquea los merges ante regresiones.

### Paso 5: evaluación de juguete desde cero

Véase `code/main.py`. Aproximaciones solo con stdlib de la fidelidad (solapamiento de las afirmaciones de la respuesta con el contexto) y de la relevancia (solapamiento de los tokens de la respuesta con los tokens de la pregunta). No es para producción. Muestra la forma.

## Trampas frecuentes

- **Sin calibración.** Un juez con correlación 0.3 frente a etiquetas humanas es ruido. Exige una ejecución de calibración antes de ponerlo en producción.
- **Autoevaluación.** Usar el mismo LLM para generar y juzgar infla las puntuaciones un 10-20%. Usa otra familia de modelos para el juez.
- **Sesgo posicional en la evaluación por pares.** Los jueces prefieren la primera opción presentada. Aleatoriza siempre el orden y ejecuta ambas.
- **El agregado crudo oculta fallos.** Una puntuación media de 0.85 suele ocultar un 5% de fallos catastróficos. Inspecciona siempre el cuantil inferior.
- **Deterioro del dataset golden.** Los conjuntos de evaluación sin versionar que derivan con el tiempo rompen la comparación longitudinal. Etiqueta el dataset con cada cambio.
- **Coste de LLM.** A escala, las llamadas al juez dominan el coste. Usa el modelo más barato que cumpla el umbral de calibración. GPT-4o-mini, Claude Haiku, Mistral-small.

## Úsalo

El stack de 2026:

| Caso de uso | Framework |
|---------|-----------|
| Monitorización de calidad de RAG | RAGAS (4 métricas) |
| Compuertas de regresión en CI/CD | DeepEval + pytest |
| Criterios personalizados del dominio | G-Eval dentro de DeepEval |
| Monitorización online del tráfico en vivo | RAGAS en modo sin referencia |
| Comprobaciones puntuales con intervención humana | LangSmith o Phoenix con UI de anotación |
| Red-teaming / evaluación de seguridad | Promptfoo + DeepEval |

Stack típico: RAGAS para monitorización, DeepEval para CI, G-Eval para dimensiones nuevas. Ejecuta los tres; discrepan de forma útil.

## Lánzalo

Guarda como `outputs/skill-eval-architect.md`:

```markdown
---
name: eval-architect
description: Diseña un plan de evaluación de LLM con juez calibrado y controles en CI.
version: 1.0.0
phase: 5
lesson: 27
tags: [nlp, evaluation, rag]
---

Dado un caso de uso (RAG / agente / tarea generativa), devuelves:

1. Métricas. Fidelidad / relevancia / precisión de contexto / recall de contexto + cualquier métrica G-Eval personalizada con sus criterios.
2. Modelo juez. Modelo con nombre + versión, justificación de coste frente a exactitud.
3. Calibración. Tamaño del conjunto etiquetado a mano, objetivo de rho de Spearman frente a humans > 0.7.
4. Versionado del conjunto de datos. Estrategia de etiquetas, registro de cambios, estratificación.
5. Control en CI. Umbrales por métrica, lógica de ventana de regresión, alerta por cuantil inferior.

Rechaza confiar en un juez no probado contra ≥50 ejemplos etiquetados a mano. Rechaza la autoevaluación (el mismo modelo genera y juzga). Rechaza informar solo del agregado sin sacar a la luz el 10% inferior. Señala cualquier pipeline en el que una actualización del juez llega sin una evaluación paralela de línea base.
```

## Ejercicios

1. **Fácil.** Usa RAGAS sobre 10 ejemplos de RAG con alucinaciones conocidas. Verifica que la métrica de fidelidad detecta cada una.
2. **Medio.** Etiqueta a mano 50 respuestas de QA con una puntuación de corrección de 0 a 1. Puntúa con G-Eval. Mide el rho de Spearman entre juez y humano.
3. **Difícil.** Construye una compuerta de CI de pytest con DeepEval. Introduce deliberadamente una regresión en el retriever. Verifica que la compuerta falla. Añade alertas del cuantil inferior mediante una comprobación de umbral sobre el 10% más bajo.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|-----------------------|
| LLM-as-judge | Puntuar con un LLM | Envía un prompt a un modelo juez para que puntúe salidas de 0 a 1 dada una rúbrica. |
| RAGAS | La biblioteca de métricas de RAG | Framework de evaluación open-source con 4 métricas de RAG sin referencia. |
| Fidelidad | ¿Está fundamentada la respuesta? | Fracción de las afirmaciones de la respuesta que el contexto recuperado implica. |
| Precisión del contexto | ¿Eran relevantes los chunks recuperados? | Fracción de los chunks del top-K que de verdad importaban. |
| Recall del contexto | ¿La recuperación encontró todo? | Fracción de las afirmaciones de la respuesta gold respaldadas por los chunks recuperados. |
| G-Eval | Juez LLM personalizado | Rúbrica + pasos de evaluación con chain-of-thought + puntuación 0-1. |
| Calibración | Confía, pero verifica | Correlación de Spearman entre la puntuación del juez y la humana. |

## Lecturas adicionales

- [Es et al. (2023). RAGAS: Automated Evaluation of Retrieval Augmented Generation](https://arxiv.org/abs/2309.15217) — el paper de RAGAS.
- [Liu et al. (2023). G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment](https://arxiv.org/abs/2303.16634) — el paper de G-Eval.
- [Documentación de DeepEval](https://deepeval.com/docs/metrics-introduction) — stack de producción abierto.
- [Zheng et al. (2023). Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena](https://arxiv.org/abs/2306.05685) — sesgos, calibración, límites.
- [MLflow GenAI Scorer](https://mlflow.org/blog/third-party-scorers) — framework unificador que integra RAGAS, DeepEval, Phoenix.