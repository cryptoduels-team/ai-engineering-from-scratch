# Enlace de entidades y desambiguación

> NER encontró "Paris". El enlace de entidades decide: ¿París, Francia? ¿Paris Hilton? ¿París, Texas? ¿París (el príncipe troyano)? Sin enlazar, tu grafo de conocimiento queda ambiguo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 06 (NER), Fase 5 · 24 (Resolución de correferencias)
**Tiempo:** ~60 minutos

## El problema

Una frase dice: "Jordan venció a la prensa". Tu NER etiqueta "Jordan" como PERSON. Bien. Pero ¿*cuál* Jordan?

- ¿Michael Jordan (baloncesto)?
- ¿Michael B. Jordan (actor)?
- ¿Michael I. Jordan (profesor de ML en Berkeley — sí, esta confusión es real en papers de ML)?
- ¿Jordan (el país)?
- ¿Jordan (nombre propio hebreo)?

El enlace de entidades (EL) resuelve cada mención a una entrada única en una base de conocimiento: Wikidata, Wikipedia, DBpedia o la KB de tu dominio. Dos subtareas:

1. **Generación de candidatos.** Dado "Jordan", ¿qué entradas de la KB son plausibles?
2. **Desambiguación.** Dado el contexto, ¿cuál candidato es el correcto?

Ambos pasos pueden aprenderse. Ambos se miden en benchmarks. El pipeline combinado lleva una década estable — lo que cambia es la calidad del desambiguador.

## El concepto

![Enlace de entidades: de la mención a los candidatos y a la entidad identificada](../assets/entity-linking.svg)

**Generación de candidatos.** Dada la forma superficial de la mención ("Jordan"), se buscan candidatos en un índice de alias. Los diccionarios de alias de Wikipedia cubren la mayoría de las entidades nombradas: "JFK" → John F. Kennedy, Jacqueline Kennedy, aeropuerto JFK, JFK (película). Un índice típico devuelve 10-30 candidatos por mención.

**Desambiguación: tres enfoques.**

1. **Prior + contexto (Milne & Witten, 2008).** `P(entity | mention) × context-similarity(entity, text)`. Funciona bien, rápido, sin entrenamiento.
2. **Basado en embeddings (ESS / REL / Blink).** Codifica mención + contexto. Codifica la descripción de cada candidato. Elige el de mayor similitud coseno. El estándar por defecto de 2020-2024.
3. **Generativo (GENRE, 2021; basado en LLM, 2023+).** Decodifica el nombre canónico de la entidad token por token. Restringido a un trie de nombres de entidad válidos, así la salida está garantizada de ser un id de KB válido.

**End-to-end vs pipeline.** Los modelos modernos (ELQ, BLINK, ExtEnD, GENRE) ejecutan NER + generación de candidatos + desambiguación en una sola pasada. Los sistemas pipeline siguen dominando en producción porque puedes intercambiar componentes.

### Las dos métricas

- **Recall de menciones (generación de candidatos).** Fracción de las menciones gold en las que la entrada correcta de la KB aparece en la lista de candidatos. Es el límite inferior de todo el pipeline.
- **Exactitud / F1 de desambiguación.** Dados los candidatos correctos, con qué frecuencia el top-1 acierta.

Reporta siempre ambas. Un sistema con 99% de desambiguación sobre un 80% de recall de candidatos es un pipeline del 80%.

```figure
gx-entity-linking
```

## Constrúyelo

### Paso 1: construye un índice de alias a partir de las redirecciones de Wikipedia

```python
alias_to_entities = {
    "jordan": ["Q41421 (Michael Jordan)", "Q810 (Jordan, country)", "Q254110 (Michael B. Jordan)"],
    "paris":  ["Q90 (Paris, France)", "Q663094 (Paris, Texas)", "Q55411 (Paris Hilton)"],
    "apple":  ["Q312 (Apple Inc.)", "Q89 (apple, fruit)"],
}
```

Datos de alias de Wikipedia: ~18M de pares (alias, entidad). Descárgalos de los dumps de Wikidata. Almacénalos como índice invertido.

### Paso 2: desambiguación basada en contexto

```python
def disambiguate(mention, context, alias_index, entity_desc):
    candidates = alias_index.get(mention.lower(), [])
    if not candidates:
        return None, 0.0
    context_words = set(tokenize(context))
    best, best_score = None, -1
    for entity_id in candidates:
        desc_words = set(tokenize(entity_desc[entity_id]))
        union = len(context_words | desc_words)
        score = len(context_words & desc_words) / union if union else 0.0
        if score > best_score:
            best, best_score = entity_id, score
    return best, best_score
```

El solapamiento Jaccard es un juguete. Reemplázalo con similitud coseno sobre embeddings (mira el paso 2 de `code/main.py` para la versión con transformer).

### Paso 3: basado en embeddings (estilo BLINK)

```python
from sentence_transformers import SentenceTransformer
encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

def embed_mention(text, mention_span):
    start, end = mention_span
    marked = f"{text[:start]} [MENTION] {text[start:end]} [/MENTION] {text[end:]}"
    return encoder.encode([marked], normalize_embeddings=True)[0]

def embed_entity(entity_id, description):
    return encoder.encode([f"{entity_id}: {description}"], normalize_embeddings=True)[0]
```

En tiempo de indexación, calcula el embedding de cada entidad de la KB una vez. En tiempo de consulta, calcula el embedding de mención + contexto una vez, haz el producto punto contra el pool de candidatos y elige el máximo.

### Paso 4: enlace de entidades generativo (concepto)

GENRE decodifica el título de Wikipedia de la entidad carácter por carácter. La decodificación restringida (ver la lección 20) garantiza que solo puedan salir títulos válidos. Integración estrecha con un trie respaldado por la KB. El descendiente moderno es REL-GEN y el EL mediante prompts a LLM con salida estructurada.

```python
prompt = f"""Text: {text}
Mention: {mention}
List the best Wikipedia title for this mention.
Respond with JSON: {{"title": "..."}}"""
```

Combinado con una whitelist (Outlines `choice`), este es el pipeline de EL más simple de desplegar en 2026.

### Paso 5: evalúa en AIDA-CoNLL

AIDA-CoNLL es el benchmark estándar de EL: 1.393 artículos de Reuters, 34k menciones, entidades de Wikipedia. Reporta la exactitud in-KB (`P@1`) y la tasa de detección de NIL fuera de la KB.

## Errores comunes

- **Manejo de NIL.** Algunas menciones no están en la KB (entidades emergentes, personas poco conocidas). Los sistemas deben predecir NIL en lugar de adivinar la entidad equivocada. Se mide por separado.
- **Errores de frontera de mención.** El NER aguas arriba produce spans parciales ("Bank of America" etiquetado solo como "Bank"). El recall del EL baja.
- **Sesgo de popularidad.** Los sistemas entrenados sobre-predicen las entidades frecuentes. Una mención de "Michael I. Jordan" en un paper de ML suele enlazar al Jordan del baloncesto.
- **EL cross-lingual.** Mapear menciones en texto chino a entidades de Wikipedia en inglés. Requiere un encoder multilingüe o un paso de traducción.
- **Obsolescencia de la KB.** Las empresas, eventos y personas nuevas no están en el dump de Wikipedia del año pasado. Los pipelines de producción necesitan un ciclo de refresco.

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Inglés de propósito general + Wikipedia | BLINK o REL |
| Cross-lingual, KB = Wikipedia | mGENRE |
| Compatible con LLM, pocas menciones/día | Prompt a Claude/GPT-4 con lista de candidatos + JSON restringido |
| KB específica del dominio (médica, legal) | BERT custom con retrieval consciente de la KB + fine-tune sobre un set tipo AIDA del dominio |
| Latencia extremadamente baja | Solo prior por coincidencia exacta (baseline Milne-Witten) |
| SOTA de investigación | GENRE / ExtEnD / EL generativo con LLM |

Patrón de producción que se despliega en 2026: NER → coref → EL sobre cada mención → colapsar los clusters a una entidad canónica por cluster. Salida: un id de KB por entidad en el documento, no uno por mención.

## Despliégalo

Guarda como `outputs/skill-entity-linker.md`:

```markdown
---
name: entity-linker
description: Diseña un pipeline de enlazado de entidades: base de conocimiento, generador de candidatos, desambiguador y evaluación.
version: 1.0.0
phase: 5
lesson: 25
tags: [nlp, entity-linking, knowledge-graph]
---

Dado un caso de uso (base de conocimiento del dominio, idioma, volumen, presupuesto de latencia), devuelves:

1. Base de conocimiento. Wikidata / Wikipedia / base propia. Fecha de la versión. Cadencia de actualización.
2. Generador de candidatos. Índice de alias, embeddings o híbrido. Recall objetivo de menciones @ K.
3. Desambiguador. Prior + contexto, basado en embeddings, generativo o con prompting de LLM.
4. Estrategia NIL. Umbral sobre la puntuación máxima, clasificador o candidato NIL explícito.
5. Evaluación. Recall de menciones @ 30, exactitud top-1, F1 de detección de NIL en un conjunto reservado.

Rechaza cualquier pipeline de EL sin una línea base de recall de menciones (no puedes evaluar un desambiguador sin saber si el generador de candidatos encontró la entidad correcta). Rechaza cualquier pipeline que use EL con prompting de LLM sin salida restringida a ids válidos de la base de conocimiento. Señala los sistemas en los que el sesgo de popularidad afecta a entidades minoritarias (por ejemplo, colisiones de nombres) sin ajuste al dominio.
```

## Ejercicios

1. **Fácil.** Implementa el desambiguador prior+contexto en `code/main.py` sobre 10 menciones ambiguas (Paris, Jordan, Apple). Etiqueta a mano la entidad correcta. Mide la exactitud.
2. **Media.** Codifica 50 menciones ambiguas con un sentence transformer. Calcula el embedding de la descripción de cada candidato. Compara la desambiguación basada en embeddings con el solapamiento de contexto Jaccard.
3. **Difícil.** Construye una KB de dominio de 1k entidades (p. ej., empleados + productos de tu empresa). Implementa NER + EL end-to-end. Mide precisión y recall en 100 frases held-out.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Enlace de entidades (EL) | Enlazar con Wikipedia | Mapear una mención a una entrada única de la KB. |
| Generación de candidatos | ¿Quién podría ser? | Devolver una lista corta de entradas de la KB plausibles para una mención. |
| Desambiguación | Elegir el correcto | Puntuar los candidatos usando el contexto y elegir al ganador. |
| Índice de alias | La tabla de búsqueda | Mapa de forma superficial → entidades candidatas. |
| NIL | No está en la KB | Predicción explícita de que ninguna entrada de la KB coincide. |
| KB | Base de conocimiento | Wikidata, Wikipedia, DBpedia o la KB de tu dominio. |
| AIDA-CoNLL | El benchmark | 1.393 artículos de Reuters con enlaces de entidad gold. |

## Lecturas adicionales

- [Milne, Witten (2008). Learning to Link with Wikipedia](https://researchcommons.waikato.ac.nz/entities/publication/b9a0b520-abc5-47c5-a86a-da6c579893ab) — el enfoque fundacional de prior+contexto.
- [Wu et al. (2020). Zero-shot Entity Linking with Dense Entity Retrieval (BLINK)](https://arxiv.org/abs/1911.03814) — el caballo de batalla basado en embeddings.
- [De Cao et al. (2021). Autoregressive Entity Retrieval (GENRE)](https://arxiv.org/abs/2010.00904) — EL generativo con decodificación restringida.
- [Hoffart et al. (2011). Robust Disambiguation of Named Entities in Text (AIDA)](https://www.aclweb.org/anthology/D11-1072.pdf) — el paper del benchmark.
- [REL: An Entity Linker Standing on the Shoulders of Giants (2020)](https://arxiv.org/abs/2006.01969) — el stack de producción abierto.