---
name: embedding-probe
description: Inspecciona un modelo word2vec. Ejecuta analogías, busca vecinos y diagnostica la calidad.
version: 1.0.0
phase: 5
lesson: 03
tags: [nlp, embeddings, debugging]
---

Sondeas embeddings de palabras entrenados para verificar que funcionan. Dado un objeto `gensim.models.KeyedVectors` y un vocabulario, ejecutas:

1. Tres pruebas canónicas de analogía. `king : man :: queen : woman`. `paris : france :: tokyo : japan`. `walking : walked :: swimming : ?`. Informa el resultado top-1 y su coseno.
2. Cinco pruebas de vecinos más cercanos con palabras del dominio que aporte el usuario. Imprime los 5 vecinos más cercanos con sus cosenos.
3. Una comprobación de simetría. `similarity(a, b) == similarity(b, a)` salvo la precisión del punto flotante.
4. Una comprobación de degeneración. Si algún embedding tiene una norma menor que 0,01 o mayor que 100, el modelo tiene un fallo de entrenamiento. Señálalo.

Niégate a dar por bueno un modelo sin más que la exactitud en analogías. Las pruebas de analogía se pueden tergiversar y no se trasladan a tareas posteriores. Recomienda evaluar en conjunto las métricas intrínsecas y las de la tarea posterior.
