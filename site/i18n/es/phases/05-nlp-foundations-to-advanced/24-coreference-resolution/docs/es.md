# Resolución de coreferencia

> "Ella lo llamó. Él no respondió. El doctor estaba almorzando." Tres referencias a dos personas y nadie es nombrado. La resolución de coreferencia averigua quién es quién.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 06 (NER), Fase 5 · 07 (POS y parsing)
**Tiempo:** ~60 minutos

## El problema

Extrae todas las menciones de Apple Inc. de un artículo de 300 palabras. Fácil cuando el artículo dice "Apple". Difícil cuando dice "la compañía", "ellos", "el gigante tecnológico de Cupertino" o "la empresa de Jobs". Sin resolver estas menciones hacia la misma entidad, tu pipeline de NER pierde el 60-80 % de las menciones.

La resolución de coreferencia agrupa en un único clúster toda expresión que remite a la misma entidad del mundo real. Es el pegamento entre el NLP de superficie (NER, parsing) y la semántica aguas abajo (IE, QA, sumarización, KG).

Por qué importa en 2026:

- Sumarización: "El CEO anunció..." frente a "Tim Cook anunció..." — el resumen debería nombrar al CEO.
- Respuesta a preguntas: "¿A quién llamó ella?" requiere resolver "ella".
- Extracción de información: un grafo de conocimiento con "PER1 fundó Apple" y "Jobs fundó Apple" como entradas separadas está mal.
- IE multi-documento: fusionar menciones entre artículos sobre el mismo evento es coreferencia multi-documento.

## El concepto

![Resolución de correferencias: agrupación de menciones por entidad](../assets/coref.svg)

**La tarea.** Entrada: un documento. Salida: una agrupación de menciones (spans) en clústeres donde cada clúster se refiere a una entidad.

**Tipos de mención.**

- **Entidad nombrada.** "Tim Cook"
- **Nominal.** "el CEO", "la compañía"
- **Pronominal.** "él", "ella", "ellos", "ello"
- **Apositivo.** "Tim Cook, el CEO de Apple,"

**Arquitecturas.**

1. **Basada en reglas (Hobbs, 1978).** Resolución de pronombres basada en el árbol sintáctico mediante reglas gramaticales. Buen baseline. Sorprendentemente difícil de superar en pronombres.
2. **Clasificador de pares de menciones.** Para cada par de menciones $(m_i, m_j)$, predice si corefieren. Agrupa por cierre transitivo. Estándar antes de 2016.
3. **Ranking de menciones.** Para cada mención, ordena los antecedentes candidatos (incluyendo "sin antecedente"). Elige el mejor.
4. **Extremo a extremo basado en spans (Lee et al., 2017).** Codificador Transformer. Enumera todos los spans candidatos hasta un límite de longitud. Predice puntuaciones de mención. Predice la probabilidad de antecedente para cada span. Agrupa de forma voraz. La opción por defecto actual.
5. **Generativa (2024+).** Se hace un prompt a un LLM: "Enumera cada pronombre de este texto y su antecedente". Funciona bien en los casos fáciles y tiene dificultades con documentos largos y referentes poco frecuentes.

**Las métricas de evaluación.** Cinco métricas estándar (MUC, B³, CEAF, BLANC, LEA) porque ninguna métrica por sí sola captura la calidad del clustering. Se reporta el promedio de las tres primeras como CoNLL F1. Estado del arte en 2026 sobre CoNLL-2012: ~83 F1.

**Casos difíciles conocidos.**

- Descripciones definidas que remiten a entidades introducidas páginas atrás.
- Anáfora puente ("las ruedas" → un coche mencionado anteriormente).
- Anáfora cero en lenguas como el chino y el japonés.
- Catáfora (el pronombre precede al referente): "Cuando **ella** entró, Mary sonrió."

```figure
coref-links
```

## Constrúyelo

### Paso 1: coreferencia neuronal preentrenada (AllenNLP / spaCy-experimental)

```python
import spacy
nlp = spacy.load("en_coreference_web_trf")   # modelo experimental
doc = nlp("Apple announced new products. The company said it would ship them soon.")
for cluster in doc._.coref_clusters:
    print(cluster, "->", [m.text for m in cluster])
```

En un documento más largo, obtienes algo como:
- Clúster 1: [Apple, The company, it]
- Clúster 2: [new products, them]

### Paso 2: resolutor de pronombres basado en reglas (didáctico)

Consulta `code/main.py` para una implementación que usa solo la stdlib:

1. Extrae menciones: entidades nombradas (spans con mayúscula inicial), pronombres (búsqueda en dict), descripciones definidas ("the X").
2. Para cada pronombre, revisa las K menciones anteriores y puntuálalas según:
   - concordancia de género/número (heurística)
   - recencia (gana la más cercana)
   - rol sintáctico (se prefieren los sujetos)
3. Vincula el antecedente con la puntuación más alta.

No compite con los modelos neuronales. Pero muestra el espacio de búsqueda y las decisiones que un modelo extremo a extremo debe tomar.

### Paso 3: uso de LLMs para coreferencia

```python
prompt = f"""Text: {text}

List every pronoun and noun phrase that refers to a person or company.
Cluster them by what they refer to. Output JSON:
[{{"entity": "Apple", "mentions": ["Apple", "the company", "it"]}}, ...]
"""
```

Dos modos de fallo a vigilar. Primero, los LLMs sobre-fusionan ("él" y "ella" refiriéndose a dos personas distintas). Segundo, los LLMs descartan menciones silenciosamente en documentos largos. Verifica siempre con comprobaciones de los offsets de los spans.

### Paso 4: evaluación

El script estándar de conll-2012 calcula MUC, B³, CEAF-φ4 y reporta el promedio. Para una evaluación interna, empieza con precisión y recall a nivel de span sobre tu conjunto de prueba anotado, y luego añade el F1 de vinculación de menciones.

## Errores comunes

- **Explosión de singletons.** Algunos sistemas reportan cada mención como su propio clúster. B³ es laxa. MUC penaliza esto. Revisa siempre las tres métricas.
- **Pronombres en contexto largo.** El rendimiento cae ~15 F1 en documentos de más de 2.000 tokens. Particiona en chunks con cuidado.
- **Supuestos de género.** Las reglas de género hard-coded fallan con referentes no binarios, organizaciones y animales. Usa modelos aprendidos o puntuación neutra.
- **Deriva de los LLMs en documentos largos.** Una única llamada a la API no puede agrupar menciones de forma fiable a lo largo de más de 50 párrafos. Usa sliding-window + merge.

## Úsalo

El stack de 2026:

| Situación | Elección |
|-----------|------|
| Inglés, documento único | `en_coreference_web_trf` (spaCy-experimental) o coreferencia neuronal de AllenNLP |
| Multilingüe | SpanBERT / XLM-R entrenados en OntoNotes o Multilingual CoNLL |
| Coreferencia de eventos entre documentos | Modelos especializados extremo a extremo (SOTA 2025–26) |
| Baseline rápido con LLM | GPT-4o / Claude con un prompt de coreferencia con salida estructurada |
| Sistemas de diálogo en producción | Fallback basado en reglas + modelo neuronal principal + revisión manual para los slots críticos |

El patrón de integración habitual en 2026: ejecuta primero NER, luego coreferencia, y fusiona los clústeres de coreferencia en las entidades de NER. Las tareas posteriores ven una entidad por clúster, no una entidad por mención.

## Ponlo en producción

Guarda como `outputs/skill-coref-picker.md`:

```markdown
---
name: coref-picker
description: Elige un enfoque de correferencia, un plan de evaluación y una estrategia de integración.
version: 1.0.0
phase: 5
lesson: 24
tags: [nlp, coref, information-extraction]
---

Dado un caso de uso (un documento / varios documentos, dominio, idioma), devuelves:

1. Enfoque. Basado en reglas / neuronal basado en spans / con prompting de LLM / híbrido. Motivo en una frase.
2. Modelo. Checkpoint con nombre si es neuronal.
3. Integración. Orden de las operaciones: tokenizar → NER → correferencia → tarea posterior.
4. Evaluación. F1 de CoNLL (media de MUC + B³ + CEAF-φ4) en un conjunto reservado + revisión manual de clústeres en 20 documentos.

Rechaza la correferencia solo con LLM para documentos de más de 2000 tokens sin fusión por ventana deslizante. Rechaza cualquier pipeline que ejecute correferencia sin un informe de precisión y exhaustividad a nivel de mención. Señala los sistemas con heurísticas de género desplegados en texto demográficamente diverso.
```

## Ejercicios

1. **Fácil.** Ejecuta el resolutor basado en reglas de `code/main.py` sobre 5 párrafos escritos a mano. Mide la exactitud de vinculación de menciones contra el ground truth.
2. **Intermedio.** Usa un modelo de coref neuronal preentrenado sobre un artículo de noticias. Compara los clústeres con tu propia anotación manual. ¿Dónde falló?
3. **Difícil.** Construye un pipeline de NER mejorado con coref: primero NER, luego fusión mediante clústeres de coreferencia. Mide la mejora de cobertura de entidades frente a NER solo, sobre 100 artículos.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| Mención | Una referencia | Un span de texto que remite a una entidad (nombre, pronombre, sintagma nominal). |
| Antecedente | A qué remite "ello" | La mención anterior con la que corefiere una posterior. |
| Clúster | Las menciones de la entidad | Conjunto de menciones que remiten todas a la misma entidad del mundo real. |
| Anáfora | Referencia hacia atrás | La mención posterior remite a una anterior ("él" → "John"). |
| Catáfora | Referencia hacia adelante | La mención anterior remite a una posterior ("Cuando él llegó, John..."). |
| Bridging | Referencia implícita | "Compré un coche. Las ruedas eran malas." (las ruedas de ESE coche.) |
| CoNLL F1 | El número de los leaderboards | Promedio de las puntuaciones F1 de MUC, B³, CEAF-φ4. |

## Lecturas adicionales

- [Jurafsky & Martin, SLP3 cap. 26 — Coreference Resolution and Entity Linking](https://web.stanford.edu/~jurafsky/slp3/26.pdf) — el capítulo canónico del libro de texto.
- [Lee et al. (2017). End-to-end Neural Coreference Resolution](https://arxiv.org/abs/1707.07045) — extremo a extremo basado en spans.
- [Joshi et al. (2020). SpanBERT](https://arxiv.org/abs/1907.10529) — preentrenamiento que mejora el coref.
- [Pradhan et al. (2012). CoNLL-2012 Shared Task](https://aclanthology.org/W12-4501/) — el benchmark.
- [Hobbs (1978). Resolving Pronoun References](https://www.sciencedirect.com/science/article/pii/0024384178900064) — el clásico basado en reglas.