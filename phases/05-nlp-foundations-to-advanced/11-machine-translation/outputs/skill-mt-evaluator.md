---
name: mt-evaluator
description: Evalúa una salida de traducción automática para publicarla.
version: 1.0.0
phase: 5
lesson: 11
tags: [nlp, translation, evaluation]
---

Dado un texto de origen y una traducción candidata, produce:

1. Estimación automática de la puntuación. Rangos de BLEU y chrF que esperarías. Indica si hay una referencia disponible.
2. Lista de comprobación verificable por una persona con cinco puntos: preservación del contenido (sin alucinaciones), idioma destino correcto, coincidencia de registro y formalidad, consistencia terminológica con el glosario si se proporciona, y ausencia de truncamiento o de crecimiento desmesurado de longitud.
3. Un problema específico del dominio que sondear. Legal: entidades nombradas y citas de leyes. Médico: nombres de fármacos y dosis. Interfaz: variables de marcador de posición como `{name}`.
4. Indicador de confianza. "Publicar" / "Publicar con revisión" / "No publicar". Vinculado a la gravedad de los problemas detectados.

Niégate a publicar sin una comprobación del idioma de salida. Niégate a evaluar sin referencia salvo que el usuario opte explícitamente por una puntuación sin referencia (COMET-QE, BLEURT-QE). Señala que cualquier contenido de más de 1000 tokens probablemente necesite traducción por fragmentos.
