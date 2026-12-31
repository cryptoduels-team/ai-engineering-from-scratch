# Extracción de relaciones y construcción de grafos de conocimiento

> NER encontró las entidades. Entity linking las ancló. La extracción de relaciones encuentra las aristas entre ellas. Un grafo de conocimiento es la suma de nodos, aristas y su procedencia.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 06 (NER), Fase 5 · 25 (Entity Linking)
**Tiempo:** ~60 minutos

## El problema

Un analista lee: "Tim Cook se convirtió en CEO de Apple en 2011." Cuatro hechos:

- `(Tim Cook, role, CEO)`
- `(Tim Cook, employer, Apple)`
- `(Tim Cook, start_date, 2011)`
- `(Apple, type, Organization)`

La extracción de relaciones (RE) convierte texto libre en tripletas estructuradas `(subject, relation, object)`. Agregue sobre un corpus y tendrá un grafo de conocimiento. Agregue y consulte, y tendrá un sustrato de razonamiento para RAG, análisis o auditorías de cumplimiento.

El problema de 2026: los LLM extraen relaciones con entusiasmo. Demasiado entusiasmo. Alucinan tripletas que el texto fuente no respalda. Sin procedencia, no se pueden distinguir las tripletas reales de la ficción plausible. La respuesta de 2026 son los pipelines de anclaje y verificación al estilo AEVS.

## El concepto

![Del texto a las tripletas y al grafo de conocimiento](../assets/relation-extraction.svg)

**Forma de tripleta.** `(subject_entity, relation_type, object_entity)`. Las relaciones provienen de una ontología cerrada (propiedades de Wikidata, FIBO, UMLS) o de un conjunto abierto (estilo OpenIE, vale cualquier cosa).

**Tres enfoques de extracción.**

1. **Basado en reglas / patrones.** Patrones de Hearst: "X such as Y" → `(Y, isA, X)`. Más regex escritas a mano. Frágil, preciso, explicable.
2. **Clasificador supervisado.** Dadas dos menciones de entidades en una oración, predecir la relación a partir de un conjunto fijo. Entrenado con TACRED, ACE, KBP. El estándar de 2015–2022.
3. **LLM generativo.** Se le pide al modelo que emita tripletas. Funciona de inmediato. Necesita procedencia, o alucina basura de apariencia plausible.

**AEVS (Anchor-Extraction-Verification-Supplement, 2026).** El marco actual de mitigación de alucinaciones:

- **Anchor (anclar).** Identificar cada span de entidad y cada span de frase relacional con posiciones exactas.
- **Extract (extraer).** Generar tripletas vinculadas a los spans de anclaje.
- **Verify (verificar).** Cotejar cada elemento de la tripleta contra el texto fuente; rechazar todo lo no respaldado.
- **Supplement (complementar).** Una pasada de cobertura asegura que ningún span anclado quede fuera.

Las alucinaciones se reducen drásticamente. Requiere más cómputo, pero es auditable.

**El trade-off abierto vs. cerrado.**

- **Ontología cerrada.** Lista fija de propiedades (p. ej., las más de 11.000 propiedades de Wikidata). Predecible. Consultable. Difícil de inventar.
- **Open IE.** Cualquier frase verbal se convierte en una relación. Alto recall. Baja precisión. Desordenado para consultar.

Los KG de producción suelen combinar ambos: open IE para el descubrimiento, y luego canonicalizar las relaciones sobre una ontología cerrada antes de fusionarlas en el grafo principal.

```figure
relation-triples
```

## Constrúyalo

### Paso 1: extracción basada en patrones

```python
PATTERNS = [
    (r"(?P<s>[A-Z]\w+) (?:is|was) (?:a|an|the) (?P<o>[A-Z]?\w+)", "isA"),
    (r"(?P<s>[A-Z]\w+) (?:is|was) born in (?P<o>\w+)", "bornIn"),
    (r"(?P<s>[A-Z]\w+) works? (?:at|for) (?P<o>[A-Z]\w+)", "worksAt"),
    (r"(?P<s>[A-Z]\w+) founded (?P<o>[A-Z]\w+)", "founded"),
]
```

Vea `code/main.py` para el extractor de juguete completo. Los patrones de Hearst siguen incluidos en pipelines específicos de dominio porque son depurables.

### Paso 2: extracción de relaciones supervisada seq2seq

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

tok = AutoTokenizer.from_pretrained("Babelscape/rebel-large")
model = AutoModelForSeq2SeqLM.from_pretrained("Babelscape/rebel-large")

text = "Tim Cook was born in Alabama. He later became CEO of Apple."
encoded = tok(text, return_tensors="pt", truncation=True)
output = model.generate(**encoded, max_length=200)
decoded = tok.batch_decode(output, skip_special_tokens=False)
```

REBEL es un extractor de relaciones seq2seq basado en BART: genera tripletas en lugar de clasificar pares de entidades. Entra texto, salen tripletas, con nombres de relación tomados de las propiedades de Wikidata. Las cadenas decodificadas aún contienen los marcadores `<triplet>`, `<subj>` y `<obj>` de REBEL, así que divida por ellos (como hace el parser de la model card) para obtener registros `(subject, relation, object)`. Con ajuste fino sobre datos de supervisión distante. El baseline estándar de pesos abiertos.

### Paso 3: extracción mediante prompts a un LLM con anclaje

```python
prompt = f"""Extract (subject, relation, object) triples from the text.
For each triple, include the exact character span in the source text.

Text: {text}

Output JSON:
[{{"subject": {{"text": "...", "span": [start, end]}},
   "relation": "...",
   "object": {{"text": "...", "span": [start, end]}}}}, ...]

Only include triples fully supported by the text. No inference beyond what is stated.
"""
```

Verifique cada span devuelto contra la fuente. Rechace todo aquello donde `text[start:end] != triple_entity`. Este es el paso "verify" de AEVS en su forma mínima.

### Paso 4: canonicalizar sobre una ontología cerrada

```python
RELATION_MAP = {
    "is the CEO of": "P169",       # "chief executive officer"
    "was born in":   "P19",         # "place of birth"
    "founded":        "P112",       # "founded by" (sujeto y objeto invertidos)
    "works at":       "P108",       # "employer"
}


def canonicalize(relation):
    rel_low = relation.lower().strip()
    if rel_low in RELATION_MAP:
        return RELATION_MAP[rel_low]
    return None   # descarta las relaciones abiertas sin correspondencia o envíalas a revisión manual
```

La canonicalización suele representar el 60-80% del trabajo de ingeniería. Resérvele presupuesto.

### Paso 5: construir un grafo pequeño y consultarlo

```python
triples = extract(text)
graph = {}
for s, r, o in triples:
    graph.setdefault(s, []).append((r, o))


def neighbors(node, relation=None):
    return [(r, o) for r, o in graph.get(node, []) if relation is None or r == relation]


print(neighbors("Tim Cook", relation="P108"))    # -> [(P108, Apple)]
```

Este es el átomo de todo sistema RAG sobre KG. Escálelo con almacenes de tripletas RDF (Blazegraph, Virtuoso), grafos de propiedades (Neo4j) o almacenes de grafos aumentados con vectores.

## Errores comunes

- **Correferencia antes de RE.** "Él fundó Apple" — RE necesita saber quién es "él". Ejecute coref primero (lección 24).
- **Canonicalización de entidades.** "Apple Inc" y "Apple" deben resolverse al mismo nodo. Entity linking primero (lección 25).
- **Tripletas alucinadas.** Los LLM emiten tripletas que el texto no respalda. Imponga la verificación de spans.
- **Deriva en la canonicalización de relaciones.** Las relaciones del open IE son inconsistentes ("was born in", "came from", "is a native of"). Colapse a ids canónicos o el grafo no se podrá consultar.
- **Errores temporales.** "Tim Cook es CEO de Apple" — cierto ahora, falso en 2005. Muchas relaciones están acotadas en el tiempo. Use calificadores (`P580` start time, `P582` end time en Wikidata).
- **Desajuste de dominio.** REBEL fue entrenado con Wikipedia. El texto legal, médico y científico a menudo necesita modelos de RE con ajuste fino de dominio.

## Úselo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Producción rápida, dominio general | REBEL o LlamaPred con canonicalización de Wikidata |
| Dominio específico (biomédico, legal) | fine-tune de dominio al estilo SciREX + ontología propia |
| Prompts a LLM, salida auditada | Pipeline AEVS: anchor → extract → verify → supplement |
| IE de noticias de alto volumen | Híbrido basado en patrones + supervisado |
| Construir un KG desde cero | Open IE + pasada manual de canonicalización |
| KG temporal | Extraer con calificadores (start/end time, point in time) |

El patrón de integración: NER → coref → entity linking → extracción de relaciones → mapeo de ontología → carga del grafo. Cada etapa es una potencial puerta de calidad.

## Póngalo en producción

Guárdelo como `outputs/skill-re-designer.md`:

```markdown
---
name: re-designer
description: Diseña un pipeline de extracción de relaciones con procedencia y canonización.
version: 1.0.0
phase: 5
lesson: 26
tags: [nlp, relation-extraction, knowledge-graph]
---

Dados un corpus (dominio, idioma, volumen) y un uso posterior (KG-RAG, analítica, cumplimiento), devuelves:

1. Extractor. Basado en patrones / supervisado / LLM / híbrido AEVS. Motivo ligado al objetivo de precisión frente a exhaustividad.
2. Ontología. Lista cerrada de propiedades (Wikidata / del dominio) o IE abierta con una pasada de canonización.
3. Procedencia. Cada triple lleva el span de caracteres del origen + el id del documento. No negociable para auditoría.
4. Estrategia de fusión. Id canónico de entidad + id de relación + calificadores temporales; política de deduplicación.
5. Evaluación. Precisión / exhaustividad en 200 triples etiquetados a mano + tasa de alucinación en una muestra extraída por LLM.

Rechaza cualquier pipeline de RE basado en LLM sin verificación de spans (procedencia del origen). Rechaza que la salida de IE abierta pase a un grafo de producción sin canonización. Señala los pipelines sin calificador temporal en relaciones acotadas en el tiempo (empleador, cónyuge, cargo).
```

## Ejercicios

1. **Fácil.** Ejecute el extractor de patrones de `code/main.py` sobre 5 oraciones de artículos de noticias. Verifique la precisión a mano.
2. **Intermedio.** Use REBEL (o un LLM pequeño) sobre las mismas oraciones. Compare las tripletas. ¿Qué extractor tiene mayor precisión? ¿Mayor recall?
3. **Difícil.** Construya el pipeline AEVS: extraer con LLM + verificar los spans contra la fuente. Mida la tasa de alucinaciones antes y después del paso verify sobre 50 oraciones estilo Wikipedia.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Tripleta | Sujeto-relación-objeto | Tupla `(s, r, o)` que es la unidad atómica de un KG. |
| Open IE | Extraer cualquier cosa | Frases de relación de vocabulario abierto; alto recall, baja precisión. |
| Ontología cerrada | Esquema fijo | Conjunto acotado de tipos de relación (Wikidata, UMLS, FIBO). |
| Canonicalización | Normalizar todo | Mapear nombres / relaciones superficiales a ids canónicos. |
| AEVS | Extracción anclada | Pipeline de Anchor-Extraction-Verification-Supplement (2026). |
| Procedencia | Enlace a la fuente de verdad | Cada tripleta lleva un id de documento + span de caracteres a su fuente. |
| Supervisión distante | Etiquetas baratas | Alinear texto con un KG existente para crear datos de entrenamiento. |

## Lecturas adicionales

- [Mintz et al. (2009). Distant supervision for relation extraction without labeled data](https://www.aclweb.org/anthology/P09-1113.pdf) — el artículo de la supervisión distante.
- [Huguet Cabot, Navigli (2021). REBEL: Relation Extraction By End-to-end Language generation](https://aclanthology.org/2021.findings-emnlp.204.pdf) — el caballo de batalla seq2seq para RE.
- [Wadden et al. (2019). Entity, Relation, and Event Extraction with Contextualized Span Representations (DyGIE++)](https://arxiv.org/abs/1909.03546) — IE conjunto.
- [AEVS — Anchor-Extraction-Verification-Supplement framework](https://www.mdpi.com/2073-431X/15/3/178) — diseño de 2026 para mitigar alucinaciones.
- [Tutorial de SPARQL de Wikidata](https://www.wikidata.org/wiki/Wikidata:SPARQL_tutorial) — consultas canónicas de grafos.