---
id: sequence-labeling
title: NER, POS Tagging and Coreference
code: NP
subtitle: BIO tags, CRF and HMM taggers, Viterbi, dependency parses, coreference clusters and entity linking to a KB.
hue: 160
sources: phases/05-nlp-foundations-to-advanced/06-named-entity-recognition, phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing, phases/05-nlp-foundations-to-advanced/24-coreference-resolution, phases/05-nlp-foundations-to-advanced/25-entity-linking
source_hash: 7dc1ba47e8b7fdac
---

## Pipeline de extracción
type: architecture
from: phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md

```arch
node | text | 1,1 | Document | | client
node | ner | 2,1 | NER | BIO token labels to spans | model
node | coref | 3,1 | Coref | mention clusters | model
node | cand | 3,2 | Candidate generation | alias index, 10-30 per mention | store
node | dis | 2,2 | Disambiguation | prior + context or embeddings | process
node | kb | 1,2 | KB id per entity | or NIL | store
edge | text | ner | tokens
edge | ner | coref | mentions
edge | coref | cand | each mention
edge | cand | dis | candidates
edge | dis | kb | top-1
```

## Ideas centrales
type: concepts
from: phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md, phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/docs/en.md, phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md

- **BIO**: `B-X` comienza, `I-X` continúa, `O` es exterior. `New B-GPE`, `York I-GPE`.
- **BILOU**: añade `L-X` (last) y `U-X` (unit) para fronteras más limpias.
- **HMM**: $P = \prod_i P(t_i \mid t_{i-1}) \, P(w_i \mid t_i)$. Transición por emisión.
- **CRF**: discriminativo. Mezcla forma de palabra, case y features de vecinos. Impone secuencias de tags válidas.
- **Viterbi**: programación dinámica para la mejor secuencia de tags sobre la red de tags.
- **Parseo de dependencias**: cada palabra tiene una head y una etiqueta de relación.
- **Tipos de mención**: entidad nombrada, nominal, pronominal, appositive.
- **Prior + contexto**: `P(entity | mention) × similitud-de-contexto(entity, texto)`.

## Resolutor de pronombres por reglas
type: flow
from: phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md, phases/05-nlp-foundations-to-advanced/24-coreference-resolution/code/main.py

1. **extract_mentions**: spans capitalizados, pronombres por lookup, frases definidas "the X".
2. **resolve**: para cada pronombre, toma las menciones nombradas y nominales anteriores.
3. **agreement_score**: +1 por coincidencia de número. El choque de género cuesta 2.
4. **recency_score**: los candidatos más cercanos puntúan más.
5. **resolve**: enlaza el candidato con la suma más alta.
6. **clusters**: union-find sobre los enlaces da un cluster por entidad.

## Tareas en código
type: task-table
span: 2
from: phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/code/main.py, phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/code/main.py, phases/05-nlp-foundations-to-advanced/25-entity-linking/code/main.py

| Tarea | Código |
|---|---|
| Spans a etiquetas BIO | `spans_to_bio(tokens, spans)` |
| Etiquetas BIO de vuelta a spans | `bio_to_spans(tokens, labels)` |
| Forma de capitalización | `word_shape(word)` |
| Línea base de gazetteer | `rule_based_ner(tokens)` |
| Línea base del tag más frecuente | `predict_mft(tokens, word_best, default_tag)` |
| Entrenar el HMM bigrama | `train_hmm(examples, alpha=0.01)` |
| Decodificar tags | `viterbi(tokens, transitions, emissions, tags, vocab, alpha=0.01)` |
| Enlazar una mención | `disambiguate(mention, context, use_prior=True)` |

## NER con CRF y transformer
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md

```python
crf = sklearn_crfsuite.CRF(algorithm="lbfgs",
    c1=0.1, c2=0.1,                   # L1 and L2 regularization
    max_iterations=100,
    all_possible_transitions=True)    # learns I-ORG after O is unlikely
X_train = [to_features(s) for s in sentences_tokenized]
crf.fit(X_train, bio_labels_train)    # ~84 F1 on CoNLL-2003
ner = pipeline("ner", model="dslim/bert-base-NER",
               aggregation_strategy="simple")  # merges B-X, I-X into spans
print(ner("Apple sued Google over its iPhone in the US."))
```

## spaCy: tags, parse, entidades, clusters
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/docs/en.md, phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md, phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md

```python
nlp = spacy.load("en_core_web_sm")
doc = nlp("The cats were running at 3pm.")
for token in doc:
    print(token.tag_, token.pos_, token.dep_, token.head.text)  # Penn, UD, relation
for ent in doc.ents:
    print(f"{ent.text:20s} {ent.label_}")   # iPhone comes out ORG in sm
nlp = spacy.load("en_coreference_web_trf")   # experimental model
doc = nlp("<text>")                          # rerun with the coref model
for cluster in doc._.coref_clusters:
    print(cluster, "->", [m.text for m in cluster])
```

## Números que puedes esperar
type: defaults
from: phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/docs/en.md, phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Tag más frecuente sobre Brown | ~85% | El piso de cualquier tagger |
| HMM bigrama sobre Brown | ~93% | La ganancia viene de las transiciones |
| CRF con features | ~97% | BiLSTM-CRF o transformer ~98%+ |
| Acuerdo de anotadores, PTB | 97% | Pasado 98% es probable overfitting |
| Tagsets | 36 | PTB tiene 36 tags. UD tiene 17 |
| Coref SOTA, CoNLL-2012 | ~83 F1 | Media de MUC, B³, CEAF |
| Candidatos por mención | 10-30 | Del índice de alias |
| Latencia de NER clásico | 50ms | Por debajo, gana el NER clásico |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md, phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El modelo CoNLL falla en contratos | Cambio de dominio | Fine-tune en tu dominio |
| ORG y FACILITY se solapan | BIO no puede anidar spans | NER por spans o multi-pase |
| Una entidad larga partida en dos | Etiquetas a nivel de token | `aggregation_strategy` o post-proceso |
| El F1 parece demasiado alto | F1 a nivel de token | F1 a nivel de entidad con `seqeval` |
| Cada mención su propio cluster | Explosión de singletons | Comprueba MUC, B³ y CEAF juntos |
| El coref cae en docs largos | ~15 F1 de pérdida sobre 2 000 tokens | Ventana deslizante más merge |
| Se elige la entidad famosa equivocada | Sesgo de popularidad | Fine-tune de dominio, comprueba NIL |
| El recall de EL cae | El NER cortó el span corto | Arregla las fronteras de mención aguas arriba |

## Cuándo usar X
type: qa
from: phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md, phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/docs/en.md, phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md

- **¿NER clásico o un LLM?** El clásico por debajo de 50ms, con 98%+ de F1, o on-prem. Si no, empieza con un baseline LLM zero-shot.
- **¿PTB o UD?** PTB para pipelines legacy solo inglés. UD para trabajo multilingüe.
- **¿Qué parser?** spaCy para la mayoría de producción, stanza para multilingüe, trankit para la mejor exactitud UD.
- **¿Qué método de EL?** BLINK o REL para Wikipedia en inglés. Prior de exact-match para la menor latencia.
- **¿Coref con LLM?** Solo casos fáciles. Sobre-mergea y pierde menciones en docs largos.

## Abreviaturas
type: glossary
from: phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md, phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/docs/en.md, phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md

- **NER**: named entity recognition. Etiqueta spans de tokens con tipos.
- **CRF**: Conditional Random Field. Modela transiciones de etiquetas.
- **PTB / UD**: tagsets Penn Treebank y Universal Dependencies.
- **EL**: entity linking. Mapea una mención a una entrada de la KB.
- **NIL**: ninguna entrada de la KB casa con la mención.
- **F1 CoNLL**: media del F1 de MUC, B³ y CEAF-φ4.
- **Catáfora**: el pronombre viene antes que su referente.

## Consejos
type: tips
from: phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md, phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/docs/en.md

- Reporta recall de menciones y exactitud de desambiguación. 99% con 80% de recall es un pipeline del 80%.
- Fusiona clusters de coref en entidades de NER. Emite un KB id por entidad, no por mención.
- Restringe el entity linking de LLM a ids de KB válidos.
- Prueba la ambigüedad sustantivo-verbo (`saw`, `book`, `can`) en 20 salidas muestreadas.