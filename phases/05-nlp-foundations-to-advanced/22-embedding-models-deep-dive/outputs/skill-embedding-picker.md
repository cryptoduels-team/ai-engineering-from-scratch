---
name: embedding-picker
description: Elige el modelo de embeddings, la dimensión y el modo de recuperación para un corpus y un despliegue dados.
version: 1.0.0
phase: 5
lesson: 22
tags: [nlp, embeddings, retrieval]
---

Dado un corpus (tamaño, idiomas, dominio, longitud media), un destino de despliegue (nube / borde / local), un presupuesto de latencia y un presupuesto de almacenamiento, produce:

1. Modelo. Un checkpoint o una API con nombre. Motivo en una frase.
2. Dimensión. Completa / truncada con Matryoshka / cuantizada a int8. Motivo ligado al presupuesto de almacenamiento.
3. Modo. Denso / disperso / multi-vector / híbrido. Motivo.
4. Prefijo o plantilla de consulta si la ficha del modelo lo exige.
5. Plan de evaluación. Tareas de MTEB relevantes para el dominio + evaluación con datos del dominio reservados para la prueba con nDCG@10.

Niégate a recomendar truncar Matryoshka a menos de 64 dimensiones sin validación en el dominio. Niégate a usar ColBERTv2 con corpus de menos de 10 000 pasajes (el coste no se justifica). Señala los corpus de documentos largos (más de 8k tokens) enviados a modelos con ventanas de 512 tokens.
