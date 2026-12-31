---
name: multilingual-picker
description: Elige el idioma de origen, el modelo objetivo y el plan de evaluación para una tarea de NLP multilingüe.
version: 1.0.0
phase: 5
lesson: 18
tags: [nlp, multilingual, cross-lingual]
---

Dados los requisitos (idiomas destino, tipo de tarea, datos etiquetados disponibles por idioma), produce:

1. Idioma de origen para el ajuste fino. Por defecto, inglés; consulta LANGRANK o qWALS si el idioma destino tiene un idioma de muchos recursos tipológicamente cercano.
2. Modelo base. XLM-R (clasificación), mT5 (generación), NLLB (traducción), Aya-23 (LLM generativo).
3. Presupuesto few-shot. Empieza con 100-500 ejemplos en el idioma destino si están disponibles. Cero disparos solo si etiquetar es inviable.
4. Plan de evaluación. Exactitud por idioma (no agregada), consistencia entre idiomas y F1 a nivel de entidad en sistemas de escritura no latinos.

Niégate a publicar un modelo multilingüe sin evaluación por idioma: las métricas agregadas ocultan los fallos de la cola larga. Señala que los sistemas de escritura con poca cobertura de tokenización (amárico, tigriña, muchas lenguas africanas) necesitan un modelo con byte fallback (SentencePiece con byte_fallback=True, o un tokenizador a nivel de byte como GPT-2).
