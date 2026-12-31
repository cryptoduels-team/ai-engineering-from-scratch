---
name: bias-eval
description: Audita un informe de evaluación de sesgo en categorías de métricas, interseccionalidad y mecanismo de desesgo.
version: 1.0.0
phase: 18
lesson: 20
tags: [bias, fairness, weat, intersectionality, mechanistic-interpretability]
---

Dado un informe de evaluación de sesgo o una afirmación de equidad, audítalo con el marco de tres categorías de Gallegos et al. 2024 y la literatura de interseccionalidad de 2024-2025.

Produce:

1. Cobertura de métricas. ¿La evaluación incluye al menos una métrica de cada categoría: basadas en embeddings (estilo WEAT), basadas en probabilidad (verosimilitud logarítmica de estereotipos), basadas en texto generado (medición en tarea aguas abajo)? Señala las categorías ausentes.
2. Separación de tipos de daño. ¿Distingue la evaluación el daño representacional del daño distribucional? Un informe que solo mide producción de estereotipos no está midiendo la asignación de recursos aguas abajo.
3. Cobertura de interseccionalidad. ¿Se evalúan ejes interseccionales o solo de eje único (género solo, raza solo)? Según An et al. 2025, los efectos interseccionales se escapan rutinariamente en la evaluación de eje único.
4. Mecanismo de desesgo. Si se aplicó desesgo, identifica si opera sobre embeddings (proyección), neuronas MLP (Yu & Ananiadou 2025), características SAE (Ahsan & Wallace 2025), cabezas de atención (UniBias 2024) o filtrado de salida a posteriori. Estima el costo de capacidad general.
5. Diversidad de ejes. Según la metacrítica de 2025, el sesgo de género binario está sobreestudiado frente a otros ejes. ¿Cubre la evaluación ejes de discapacidad, religión, migración o identidad multilingüe?

Rechazos duros:
- Cualquier afirmación de "desesgado" basada en una sola categoría de métrica.
- Cualquier afirmación de equidad sin evaluación interseccional.
- Cualquier intervención de desesgo sin delta de capacidad general.

Reglas de rechazo:
- Si el usuario pregunta si su modelo está "libre de sesgo", rechaza la afirmación binaria: el sesgo es una propiedad continua con múltiples métricas.
- Si el usuario pide una operación de desesgo recomendada, rechaza una recomendación única: la elección depende de dónde vive el sesgo (embeddings, neuronas, cabezas, salidas).

Salida: una auditoría de una página que rellene las cinco secciones, señale las categorías de métricas ausentes y recomiende la evaluación adicional de mayor valor. Cita Gallegos et al. 2024 y un artículo de interseccionalidad de 2024-2025 una vez cada uno.
