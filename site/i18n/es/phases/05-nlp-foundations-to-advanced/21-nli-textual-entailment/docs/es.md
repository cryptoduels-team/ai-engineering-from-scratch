# Inferencia de Lenguaje Natural — Implicación Textual

> «t implica h» significa que un humano que lea t concluiría que h es verdadera. NLI es la tarea de predecir implicación / contradicción / neutral. Aburrida en apariencia, fundamental en producción.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 05 (Análisis de Sentimiento), Fase 5 · 13 (Respuesta a Preguntas)
**Tiempo:** ~60 minutos

## El Problema

Construiste un resumidor. Produjo un resumen. ¿Cómo sabes que el resumen no contiene una alucinación?

Construiste un chatbot. Respondió «sí». ¿Cómo sabes que la respuesta está respaldada por el pasaje recuperado?

Necesitas clasificar 10.000 artículos de noticias por tema. No tienes etiquetas de entrenamiento. ¿Puedes reutilizar un modelo?

Los tres problemas se reducen a Inferencia de Lenguaje Natural. NLI pregunta: dada una premisa `t` y una hipótesis `h`, ¿está `h` implicada por `t`, contradicha o es neutral (sin relación)?

- **Comprobación de alucinaciones:** `t` = documento fuente, `h` = afirmación del resumen. No implicación = alucinación.
- **QA fundamentado:** `t` = pasaje recuperado, `h` = respuesta generada. No implicación = fabricación.
- **Clasificación zero-shot:** `t` = documento, `h` = etiqueta verbalizada («Esto trata de deportes»). Implicación = etiqueta predicha.

Una tarea, tres usos en producción. Por eso todo framework de evaluación de RAG incluye un modelo NLI bajo el capó.

## El Concepto

![Inferencia de lenguaje natural: clasificación de la relación entre premisa e hipótesis en tres categorías](../assets/nli.svg)

**Las tres etiquetas.**

- **Implicación.** `t` → `h`. «El gato está en la alfombra» implica «Hay un gato».
- **Contradicción.** `t` → ¬`h`. «El gato está en la alfombra» contradice «No hay ningún gato».
- **Neutral.** No hay inferencia en ningún sentido. «El gato está en la alfombra» es neutral respecto a «El gato tiene hambre».

**No es implicación lógica.** NLI es inferencia de lenguaje *natural* — lo que un lector humano típico inferiría, no lógica estricta. «John paseó a su perro» implica «John tiene un perro» en NLI, pero la lógica de primer orden estricta solo lo admitiría si axiomatizas la posesión.

**Conjuntos de datos.**

- **SNLI** (2015). 570 mil pares anotados por humanos, con descripciones de imágenes como premisas. Dominio estrecho.
- **MultiNLI** (2017). 433 mil pares en 10 géneros. El corpus de entrenamiento estándar en 2026.
- **ANLI** (2019). NLI adversarial. Humanos escribieron ejemplos diseñados específicamente para romper los modelos existentes. Más difícil.
- **DocNLI, ConTRoL** (2020–21). Premisas a nivel de documento. Prueba la inferencia multi-hop y de largo alcance.

**La arquitectura.** Un codificador transformer (BERT, RoBERTa, DeBERTa) lee `[CLS] premise [SEP] hypothesis [SEP]`. La representación `[CLS]` alimenta un softmax de 3 clases. Entrena en MNLI, evalúa en benchmarks held-out y obtén más del 90% de exactitud en pares in-distribution.

**Zero-shot vía NLI.** Dado un documento y etiquetas candidatas, transforma cada etiqueta en una hipótesis («Este texto trata de deportes»). Calcula la probabilidad de implicación de cada una. Elige el máximo. Este es el mecanismo detrás del pipeline `zero-shot-classification` de Hugging Face.

```figure
nli-router
```

## Constrúyelo

### Paso 1: ejecutar un modelo NLI preentrenado

```python
from transformers import pipeline

nli = pipeline("text-classification",
               model="facebook/bart-large-mnli",
               top_k=None)  # devuelve todas las etiquetas; sustituye al parámetro obsoleto return_all_scores=True

premise = "The cat is sleeping on the couch."
hypothesis = "There is a cat in the room."

result = nli({"text": premise, "text_pair": hypothesis})[0]
print(result)
# [{'label': 'entailment', 'score': 0.97},
#  {'label': 'neutral', 'score': 0.02},
#  {'label': 'contradiction', 'score': 0.01}]
```

Para NLI en producción, `facebook/bart-large-mnli` y `MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli` son los modelos abiertos por defecto. DeBERTa-v3 encabeza los rankings.

### Paso 2: clasificación zero-shot

```python
zs = pipeline("zero-shot-classification", model="facebook/bart-large-mnli")

text = "The stock market rallied after the central bank cut interest rates."
labels = ["finance", "sports", "politics", "technology"]

result = zs(text, candidate_labels=labels)
print(result)
# {'labels': ['finance', 'politics', 'technology', 'sports'],
#  'scores': [0.92, 0.05, 0.02, 0.01]}
```

Por defecto, la plantilla es «This example is about {label}.». Personalízala con `hypothesis_template`. No requiere datos de entrenamiento. Sin ajuste fino. Funciona de inmediato.

### Paso 3: comprobación de fidelidad para RAG

```python
def is_faithful(answer, context, threshold=0.5):
    result = nli({"text": context, "text_pair": answer})[0]
    entail = next(s for s in result if s["label"] == "entailment")
    return entail["score"] > threshold
```

Este es el núcleo de la métrica faithfulness de RAGAS. Divide la respuesta generada en afirmaciones atómicas. Comprueba cada afirmación contra el contexto recuperado. Reporta la fracción de afirmaciones que se implican.

### Paso 4: clasificador NLI artesanal (conceptual)

Consulta `code/main.py` para ver un juguete que usa solo la stdlib: la premisa y la hipótesis se comparan mediante superposición léxica + detección de negación. No es competitivo frente a los modelos transformer — pero muestra la forma de la tarea: dos textos de entrada, una etiqueta de 3 clases de salida, pérdida = entropía cruzada sobre `{entail, contradict, neutral}`.

## Peligros

- **Atajos de solo hipótesis.** Los modelos pueden predecir la etiqueta a partir de la hipótesis sola con ~60% en SNLI porque «not», «nobody», «never» se correlacionan con la contradicción. Un baseline sólido para detectar fuga de etiquetas.
- **Heurística de superposición léxica.** La heurística de subsecuencias («cada subsecuencia está implicada») pasa SNLI pero falla en HANS/ANLI. Usa benchmarks adversariales.
- **Degradación en documentos largos.** Los modelos NLI de una sola oración pierden más de 20 puntos de F1 en premisas a nivel de documento. Usa modelos entrenados con DocNLI para contexto largo.
- **Sensibilidad a la plantilla zero-shot.** «This example is about {label}» vs «{label}» vs «The topic is {label}» pueden variar la exactitud en más de 10 puntos. Ajusta la plantilla.
- **Desajuste de dominio.** MNLI entrena sobre inglés general. El texto legal, médico y científico necesita modelos NLI específicos del dominio (p. ej., SciNLI, MedNLI).

## Úsalo

El stack de 2026:

| Caso de uso | Modelo |
|---------|-------|
| NLI de propósito general | `MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli` |
| Rápido / edge | `cross-encoder/nli-deberta-v3-base` |
| Clasificación zero-shot (ligera) | `facebook/bart-large-mnli` |
| NLI a nivel de documento | `MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli` |
| Multilingüe | `MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli` |
| Detección de alucinaciones en RAG | Capa NLI dentro de RAGAS / DeepEval |

El meta-patrón de 2026: NLI es la cinta adhesiva de la comprensión de texto. Siempre que necesites responder «¿A respalda a B?» o «¿A contradice a B?» — recurre a NLI antes de recurrir a otra llamada a un LLM.

## Publícalo

Guarda como `outputs/skill-nli-picker.md`:

```markdown
---
name: nli-picker
description: Elige un modelo de NLI, una plantilla de etiquetas y una configuración de evaluación para una tarea de clasificación, fidelidad o cero-shot.
version: 1.0.0
phase: 5
lesson: 21
tags: [nlp, nli, zero-shot]
---

Dado un caso de uso (comprobación de fidelidad, clasificación cero-shot, inferencia a nivel de documento), devuelves:

1. Modelo. Checkpoint de NLI con nombre. Motivo ligado al dominio, la longitud y el idioma.
2. Plantilla (si es cero-shot). Patrón de verbalización. Ejemplo.
3. Umbral. Punto de corte de implicación para la regla de decisión. Motivo basado en la calibración.
4. Evaluación. Exactitud en un conjunto etiquetado reservado, línea base solo con la hipótesis, subconjunto adversario.

Rechaza publicar una clasificación cero-shot sin una comprobación de sensatez con 100 ejemplos etiquetados. Rechaza usar un modelo de NLI a nivel de frase sobre premisas de longitud de documento. Señala cualquier afirmación de que la NLI resuelve la alucinación: la reduce, pero no la elimina.
```

## Ejercicios

1. **Fácil.** Ejecuta `facebook/bart-large-mnli` sobre 20 triples (premisa, hipótesis, etiqueta) hechos a mano que cubran las tres clases. Mide la exactitud. Añade trampas adversariales de «heurística de subsecuencia» («I did not eat the cake» vs «I ate the cake») y comprueba si se rompe.
2. **Medio.** Compara la plantilla zero-shot `"This text is about {label}"` frente a `"The topic is {label}"` y `"{label}"` sobre 100 titulares de AG News. Reporta la variación de exactitud.
3. **Difícil.** Construye un verificador de fidelidad para RAG: descomposición en afirmaciones atómicas + NLI por afirmación. Evalúa sobre 50 respuestas generadas por RAG con contexto gold. Mide las tasas de falsos positivos y falsos negativos frente a etiquetas hechas a mano.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| NLI | Natural Language Inference | Clasificación de 3 clases de la relación premisa-hipótesis. |
| RTE | Recognizing Textual Entailment | Nombre antiguo de NLI; la misma tarea. |
| Implicación | «t implica h» | Un lector típico concluiría que h es verdadera dado t. |
| Contradicción | «t descarta h» | Un lector típico concluiría que h es falsa dado t. |
| Neutral | «indeciso» | No hay inferencia de t a h en ningún sentido. |
| Clasificación zero-shot | NLI como clasificador | Verbaliza las etiquetas como hipótesis y elige la implicación máxima. |
| Faithfulness | ¿Está respaldada la respuesta? | NLI sobre (contexto recuperado, respuesta generada). |

## Lecturas complementarias

- [Bowman et al. (2015). A large annotated corpus for learning natural language inference](https://arxiv.org/abs/1508.05326) — SNLI.
- [Williams, Nangia, Bowman (2017). A Broad-Coverage Challenge Corpus for Sentence Understanding through Inference](https://arxiv.org/abs/1704.05426) — MultiNLI.
- [Nie et al. (2019). Adversarial NLI](https://arxiv.org/abs/1910.14599) — el benchmark ANLI.
- [Yin, Hay, Roth (2019). Benchmarking Zero-shot Text Classification](https://arxiv.org/abs/1909.00161) — NLI como clasificador.
- [He et al. (2021). DeBERTa: Decoding-enhanced BERT with Disentangled Attention](https://arxiv.org/abs/2006.03654) — el caballo de batalla de NLI en 2026.