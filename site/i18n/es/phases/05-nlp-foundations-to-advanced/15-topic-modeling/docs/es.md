# Modelado de temas — LDA y BERTopic

> LDA: los documentos son mezclas de temas, los temas son distribuciones sobre palabras. BERTopic: los documentos se agrupan en el espacio de embeddings, los clústeres son temas. Mismo objetivo, distintas descomposiciones.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 02 (BoW + TF-IDF), Fase 5 · 03 (Word2Vec)
**Tiempo:** ~45 minutos

## El problema

Tienes 10.000 tickets de soporte al cliente, 50.000 artículos de prensa o 200.000 tuits. Necesitas saber de qué trata la colección sin leerla. No tienes categorías etiquetadas. Ni siquiera sabes cuántas categorías existen.

El modelado de temas responde a eso sin supervisión. Le entregas un corpus y obtienes un conjunto pequeño de temas coherentes y, para cada documento, una distribución sobre esos temas.

Dominan dos familias algorítmicas. LDA (2003) trata cada documento como una mezcla de temas latentes y cada tema como una distribución sobre palabras. La inferencia es bayesiana. Sigue desplegándose en producción donde necesitas asignaciones de temas con membresía mixta y distribuciones de probabilidad explicables a nivel de palabra.

BERTopic (2020) codifica los documentos con BERT, reduce la dimensionalidad con UMAP, agrupa con HDBSCAN y extrae las palabras de cada tema mediante TF-IDF basado en clases. Gana en texto corto, redes sociales y cualquier caso donde la similitud semántica importa más que el solapamiento de palabras. Cada documento recibe un solo tema, lo cual es una limitación para contenido extenso.

Esta lección desarrolla la intuición de ambos e indica cuál elegir para un corpus dado.

## El concepto

![Modelo de mezcla de LDA frente al agrupamiento de BERTopic](../assets/topic-modeling.svg)

**Historia generativa de LDA.** Cada tema es una distribución sobre palabras. Cada documento es una mezcla de temas. Para generar una palabra en un documento, se muestrea un tema de la mezcla del documento y luego se muestrea una palabra de la distribución de ese tema. La inferencia invierte el proceso: dadas las palabras observadas, se infiere la distribución de temas por documento y la distribución de palabras por tema. El muestreo de Gibbs colapsado o el Bayes variacional se encargan del cálculo.

Salidas clave de LDA:

- `doc_topic`: matriz `(n_docs, n_topics)`, cada fila suma 1 (mezcla de temas del documento).
- `topic_word`: matriz `(n_topics, vocab_size)`, cada fila suma 1 (distribución de palabras del tema).

**Pipeline de BERTopic.**

1. Codifica cada documento con un sentence transformer (p. ej., `all-MiniLM-L6-v2`). Vectores de 384 dimensiones.
2. Reduce la dimensionalidad con UMAP a ~5 dimensiones. Los embeddings de BERT tienen una dimensionalidad demasiado alta para el clustering.
3. Agrupa con HDBSCAN. Basado en densidad, produce clústeres de tamaño variable y una etiqueta de "outlier".
4. Para cada clúster, calcula TF-IDF basado en clases sobre los documentos del clúster para extraer las palabras principales.

La salida es un tema por documento (más una etiqueta de outlier -1). Opcionalmente, una membresía suave mediante el vector de probabilidades de HDBSCAN.

```figure
topic-drift
```

## Constrúyelo

### Paso 1: LDA con scikit-learn

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.decomposition import LatentDirichletAllocation
import numpy as np


def fit_lda(documents, n_topics=5, max_features=1000):
    cv = CountVectorizer(
        max_features=max_features,
        stop_words="english",
        min_df=2,
        max_df=0.9,
    )
    X = cv.fit_transform(documents)
    lda = LatentDirichletAllocation(
        n_components=n_topics,
        random_state=42,
        max_iter=50,
        learning_method="online",
    )
    doc_topic = lda.fit_transform(X)
    feature_names = cv.get_feature_names_out()
    return lda, cv, doc_topic, feature_names


def print_top_words(lda, feature_names, n_top=10):
    for idx, topic in enumerate(lda.components_):
        top_idx = np.argsort(-topic)[:n_top]
        words = [feature_names[i] for i in top_idx]
        print(f"topic {idx}: {' '.join(words)}")
```

Ten en cuenta: se eliminan las stopwords, min_df y max_df filtran términos raros y ubicuos, CountVectorizer (no TfidfVectorizer) porque LDA espera conteos crudos.

### Paso 2: BERTopic (producción)

```python
from bertopic import BERTopic

topic_model = BERTopic(
    embedding_model="sentence-transformers/all-MiniLM-L6-v2",
    min_topic_size=15,
    verbose=True,
)

topics, probs = topic_model.fit_transform(documents)
info = topic_model.get_topic_info()
print(info.head(20))
valid_topics = info[info["Topic"] != -1]["Topic"].tolist()
for topic_id in valid_topics[:5]:
    print(f"topic {topic_id}: {topic_model.get_topic(topic_id)[:10]}")
```

El filtro sobre `Topic != -1` descarta el grupo de outliers de BERTopic (los documentos que HDBSCAN no pudo agrupar). `min_topic_size` controla el tamaño mínimo de clúster de HDBSCAN; el valor por defecto de la biblioteca es 10. Este ejemplo lo fija explícitamente en 15 por la escala de la lección. Para corpus de más de 10.000 documentos, auméntalo a 50 o 100.

### Paso 3: evaluación

Ambos métodos producen las palabras de cada tema. La pregunta es si esas palabras son coherentes entre sí.

- **Coherencia de temas (c_v).** Combina la NPMI (información mutua puntual normalizada) de pares de palabras principales sobre contextos de ventana deslizante, agrega las puntuaciones en vectores de tema y compara esos vectores mediante similitud coseno. A mayor valor, mejor. Usa `gensim.models.CoherenceModel` con `coherence="c_v"`.
- **Diversidad de temas.** Fracción de palabras únicas entre las palabras principales de todos los temas. A mayor valor, mejor (los temas no se solapan).
- **Inspección cualitativa.** Lee las palabras principales de cada tema. ¿Nombran algo real? El juicio humano sigue siendo la última línea de defensa.

## Cuándo elegir cuál

| Situación | Elección |
|-----------|------|
| Texto corto (tuits, reseñas, titulares) | BERTopic |
| Documentos largos con mezclas de temas | LDA |
| Sin GPU / cómputo limitado | LDA o NMF |
| Necesitas distribuciones multi-tema a nivel de documento | LDA |
| Integración con LLM para etiquetar temas | BERTopic (soporte directo) |
| Despliegue en el borde con recursos limitados | LDA |
| Máxima coherencia semántica | BERTopic |

La mayor consideración práctica es la longitud del documento. Los embeddings de BERT truncan; los conteos de LDA funcionan con cualquier longitud. Para documentos más largos que el contexto del modelo de embeddings, o troceas + agregas, o usas LDA.

## Úsalo

El stack de 2026:

- **BERTopic.** Por defecto para texto corto y cualquier caso donde la semántica importa.
- **`gensim.models.LdaModel`.** LDA clásico para producción, maduro, probado en combate.
- **`sklearn.decomposition.LatentDirichletAllocation`.** LDA sencillo para experimentos.
- **NMF.** Factorización de matrices no negativas. Alternativa rápida a LDA, de calidad comparable en texto corto.
- **Top2Vec.** Diseño similar al de BERTopic. Comunidad más pequeña, pero bueno en algunos benchmarks.
- **FASTopic.** Más reciente, más rápido que BERTopic en corpus muy grandes.
- **Etiquetado con LLM.** Ejecuta cualquier clustering y luego dale un prompt a un modelo para que nombre cada clúster.

## Despliégalo

Guarda como `outputs/skill-topic-picker.md`:

```markdown
---
name: topic-picker
description: Elige LDA o BERTopic para un corpus. Especifica biblioteca, parámetros y evaluación.
version: 1.0.0
phase: 5
lesson: 15
tags: [nlp, topic-modeling]
---

Dada una descripción del corpus (número de documentos, longitud media, dominio, idioma, presupuesto de cómputo), devuelves:

1. Algoritmo. LDA / NMF / BERTopic / Top2Vec / FASTopic. Motivo en una frase.
2. Configuración. Número de temas: `recommended = max(5, round(sqrt(n_docs)))`, limitado a 200 para corpus de menos de 40 000 documentos; permite >200 solo cuando el corpus sea realmente grande (>40k) e indica el mayor coste de cómputo. Los filtros `min_df` / `max_df` y el modelo de embeddings para enfoques neuronales también van aquí.
3. Evaluación. Coherencia de temas (c_v) mediante `gensim.models.CoherenceModel`, diversidad de temas y una lectura humana de 20 muestras.
4. Modo de fallo que sondear. En LDA, los "temas basura" que absorben stopwords y términos frecuentes. En BERTopic, el clúster de valores atípicos -1 que se traga documentos ambiguos.

Rechaza BERTopic en documentos más largos que la ventana de contexto del modelo de embeddings sin una estrategia de fragmentación. Rechaza LDA en texto muy corto (tuits, reseñas de menos de 10 tokens), ya que la coherencia se desploma. Señala como probablemente errónea cualquier elección de n_topics por debajo de 5, y como probable sobre-división >200 en corpus de menos de 40k documentos.
```

## Ejercicios

1. **Fácil.** Ajusta LDA con 5 temas sobre el conjunto de datos 20 Newsgroups. Imprime las 10 palabras principales por tema. Etiqueta cada tema a mano. ¿Encontró el algoritmo las categorías reales?
2. **Intermedio.** Ajusta BERTopic sobre el mismo subconjunto de 20 Newsgroups. Compara con LDA el número de temas encontrados, las palabras principales y la coherencia cualitativa. ¿Cuál revela las categorías reales con más claridad?
3. **Difícil.** Calcula la coherencia c_v tanto para LDA como para BERTopic en tu corpus. Ejecuta cada uno con 5, 10, 20 y 50 temas. Grafica la coherencia frente al número de temas. Informa qué método es más estable entre los distintos números de temas.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|-----------------|-----------------------|
| Tema | Algo de lo que trata el corpus | Una distribución de probabilidad sobre palabras (LDA) o un clúster de documentos similares (BERTopic). |
| Membresía mixta | El doc es varios temas | LDA asigna a cada documento una distribución sobre todos los temas. |
| UMAP | Reducción de dimensionalidad | Aprendizaje de variedades que preserva la estructura local; se usa en BERTopic. |
| HDBSCAN | Clustering por densidad | Encuentra clústeres de tamaño variable; produce la etiqueta "noise" (-1) para los outliers. |
| Coherencia c_v | Métrica de calidad de temas | NPMI de las palabras principales del tema sobre ventanas deslizantes, convertidas en vectores de contexto y comparadas con similitud coseno. |

## Lecturas adicionales

- [Blei, Ng, Jordan (2003). Latent Dirichlet Allocation](https://www.jmlr.org/papers/volume3/blei03a/blei03a.pdf) — el artículo de LDA.
- [Grootendorst (2022). BERTopic: Neural topic modeling with a class-based TF-IDF procedure](https://arxiv.org/abs/2203.05794) — el artículo de BERTopic.
- [Röder, Both, Hinneburg (2015). Exploring the Space of Topic Coherence Measures](https://svn.aksw.org/papers/2015/WSDM_Topic_Evaluation/public.pdf) — el artículo que introdujo c_v y sus variantes.
- [Documentación de BERTopic](https://maartengr.github.io/BERTopic/) — la referencia para producción. Ejemplos excelentes.