---
name: topic-picker
description: Elige LDA o BERTopic para un corpus. Especifica la biblioteca, los ajustes y la evaluación.
version: 1.0.0
phase: 5
lesson: 15
tags: [nlp, topic-modeling]
---

Dada una descripción del corpus (número de documentos, longitud media, dominio, idioma, presupuesto de cómputo), produce:

1. Algoritmo. LDA / NMF / BERTopic / Top2Vec / FASTopic. Motivo en una frase.
2. Configuración. Número de temas (empieza por ~sqrt(n_docs)), filtros `min_df` / `max_df` y modelo de embeddings para los enfoques neuronales.
3. Evaluación. Coherencia de temas (c_v) con `gensim.models.CoherenceModel`, diversidad de temas y una lectura humana de 20 muestras.
4. Modo de fallo que sondear. En LDA, los "temas basura" que absorben stopwords y términos frecuentes. En BERTopic, el clúster -1 de valores atípicos que engulle documentos ambiguos.

Niégate a usar BERTopic con documentos más largos que la ventana de contexto del modelo de embeddings si no hay una estrategia de fragmentación. Niégate a usar LDA con texto muy corto (tuits, reseñas de menos de 10 tokens), porque la coherencia se derrumba. Señala que cualquier elección de n_topics por debajo de 5 o por encima de 200 probablemente sea errónea para datos reales.
