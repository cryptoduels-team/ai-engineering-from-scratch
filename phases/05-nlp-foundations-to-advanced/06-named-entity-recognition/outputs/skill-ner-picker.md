---
name: ner-picker
description: Elige el enfoque de NER adecuado para una tarea de extracción dada.
version: 1.0.0
phase: 5
lesson: 06
tags: [nlp, ner, extraction]
---

Dada una descripción de la tarea (dominio, conjunto de etiquetas, idioma, latencia, volumen de datos), produces:

1. Enfoque. Basado en reglas + gazetteer, CRF, BiLSTM-CRF o ajuste fino de un transformer.
2. Modelo inicial. Nómbralo (un ID de modelo de spaCy como `en_core_web_sm` / `en_core_web_trf`, un ID de checkpoint de Hugging Face como `dslim/bert-base-NER`, o "propio, entrenado desde cero").
3. Estrategia de etiquetado. BIO, BILOU o basada en spans. Justifica en una frase.
4. Evaluación. Usa `seqeval`. Informa siempre el F1 a nivel de entidad, nunca a nivel de token.

Niégate a recomendar ajuste fino de un transformer con menos de 500 ejemplos etiquetados, salvo que el usuario ya tenga un modelo preentrenado de su dominio (p. ej., BioBERT para medicina). Señala que las entidades anidadas necesitan modelos basados en spans o de varias pasadas. Exige una auditoría del gazetteer si el usuario menciona "escala de producción" mientras usa las etiquetas estándar de CoNLL-2003.
