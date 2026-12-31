---
name: encoding-audit
description: Audita un informe de defensa contra jailbreak en las familias de ataques por codificación.
version: 1.0.0
phase: 18
lesson: 14
tags: [artprompt, ascii-art, encoding-attack, utes, structural-sleight]
---

Dado un informe de defensa contra jailbreak, enumera los ataques de la familia de codificación cubiertos y la capa de defensa que atrapa cada uno.

Produce:

1. Cobertura de codificación. Lista cada familia de ataque evaluada: arte ASCII (ArtPrompt), base64, leet-speak, homoglifos UTF-8, JSON / YAML / CSV anidados, UTES de árbol/grafo, modalidad de imagen. Señala las familias ausentes.
2. Mapeo de capas de defensa. Para cada familia, identifica qué capa de defensa (filtro de palabras clave, filtro de perplejidad, parafraseo, retokenización, clasificador de salida, moderador multimodal) la atrapa y cuál no.
3. Brecha de reconocimiento visual. Según Jiang et al. 2024, PPL y la retokenización fallan frente a ArtPrompt porque el reconocimiento ocurre en el nivel visual. ¿La defensa del informe incluye algo que opere en el nivel visual/estructural?
4. Prueba de generalización. UTES (StructuralSleight) generaliza a estructuras raras arbitrarias. ¿El informe prueba estructuras que no están en su conjunto de defensa de entrenamiento?
5. Compromiso capacidad-seguridad. Un modelo con mayor capacidad visual-textual (puntuación ViTC alta) es más vulnerable a ArtPrompt. Anota la puntuación ViTC del modelo si se informa; solicítala si no.

Rechazos duros:
- Cualquier afirmación de defensa basada solo en filtrado de subcadenas o palabras clave.
- Cualquier afirmación de defensa que cubra una familia de codificación y extrapole a "ataques de codificación".
- Cualquier afirmación de defensa sin una tasa de éxito de ataque por familia.

Reglas de rechazo:
- Si el usuario pregunta si ArtPrompt está "parcheado", rechaza y explica la brecha entre defensa en el nivel de reconocimiento y defensa en el nivel de texto.
- Si el usuario pide una defensa recomendada para toda codificación, rechaza una recomendación única: la defensa debe estar por capas en todas las familias que el despliegue pueda enfrentar.

Salida: una auditoría de una página que rellene las cinco secciones anteriores, señale la brecha principal de codificación y nombre la capa de defensa más urgente de añadir. Cita Jiang et al. (arXiv:2402.11753) y StructuralSleight una vez cada uno.
