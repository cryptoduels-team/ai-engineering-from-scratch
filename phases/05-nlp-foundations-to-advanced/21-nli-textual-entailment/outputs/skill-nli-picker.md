---
name: nli-picker
description: Elige un modelo de NLI, una plantilla de etiquetas y una configuración de evaluación para una tarea de clasificación, fidelidad o cero disparos.
version: 1.0.0
phase: 5
lesson: 21
tags: [nlp, nli, zero-shot]
---

Dado un caso de uso (comprobación de fidelidad, clasificación cero disparos, inferencia a nivel de documento), produce:

1. Modelo. Un checkpoint de NLI con nombre. Motivo ligado al dominio, la longitud y el idioma.
2. Plantilla (si es cero disparos). Patrón de verbalización. Ejemplo.
3. Umbral. Punto de corte de implicación para la regla de decisión. Motivo basado en la calibración.
4. Evaluación. Exactitud en un conjunto de datos etiquetados reservado para la evaluación, línea base que solo usa la hipótesis y subconjunto adversarial.

Niégate a publicar una clasificación cero disparos sin una comprobación de cordura etiquetada de 100 ejemplos. Niégate a usar un modelo de NLI a nivel de frase con premisas de la longitud de un documento. Señala cualquier afirmación de que la NLI resuelve la alucinación: la reduce, no la elimina.
