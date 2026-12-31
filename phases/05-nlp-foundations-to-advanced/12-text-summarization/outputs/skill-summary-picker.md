---
name: summary-picker
description: Elige extractivo o abstractivo, nombra la biblioteca y añade una comprobación de factualidad.
version: 1.0.0
phase: 5
lesson: 12
tags: [nlp, summarization]
---

Dada una tarea (tipo de documento, requisito de cumplimiento normativo, longitud, presupuesto de cómputo), produce:

1. Enfoque. Extractivo o abstractivo. Explica en una frase por qué.
2. Modelo / biblioteca inicial. Nómbralo. `sumy.TextRankSummarizer`, `facebook/bart-large-cnn`, `google/pegasus-pubmed` o un prompt para un LLM.
3. Plan de evaluación. ROUGE-1, ROUGE-2, ROUGE-L (usa `rouge-score` con stemming). Además, comprobación de factualidad si es abstractivo.
4. Un modo de fallo que sondear. El intercambio de entidades es el más común en resumen abstractivo de noticias; señala las muestras en las que las entidades del origen no aparecen en el resumen.

Niégate a hacer resumen abstractivo de contenido médico, legal, financiero o regulado sin una puerta de factualidad. Señala que una entrada de más que la ventana de contexto del modelo necesita resumen por fragmentos con map-reduce, no solo truncamiento.
