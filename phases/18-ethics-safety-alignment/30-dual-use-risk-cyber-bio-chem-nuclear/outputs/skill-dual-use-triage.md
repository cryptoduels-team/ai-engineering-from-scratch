---
name: dual-use-triage
description: Clasifica una afirmación de capacidad, un informe de evaluación o un incidente en los cuatro dominios CBRN.
version: 1.0.0
phase: 18
lesson: 30
tags: [dual-use, cbrn, bio, chem, cyber, nuclear, uplift]
---

Dada una afirmación de capacidad, un informe de evaluación o un incidente, clasifícalo en los cuatro dominios CBRN e identifica si la afirmación afecta al uplift relativo a novatos, a la capacidad absoluta de expertos o a ambos.

Produce:

1. Identificación del dominio. Mapea la afirmación a bio, química, ciber o nuclear. Las afirmaciones multidominio reciben triaje multidominio.
2. Tipo de uplift. Relativo a novatos (multiplicativo), absoluto para expertos (techo) o ambos. Cada uno tiene implicaciones distintas para el caso de seguridad.
3. Benchmark de 2025. Compara con el estado de 2025 del dominio identificado: bio (2.53x), química (erosión de la brecha de ejecución), ciber (80-90 % de automatización), nuclear (acotado por material).
4. Cuello de botella residual. Identifica qué cuello de botella no informacional permanece (adquisición, equipo, habilidad tácita, acceso a material). Los cuellos de botella son la defensa de último recurso.
5. Pilar del caso de seguridad. Identifica cuál de los tres pilares (supervisión, ilegibilidad, incapacidad, según la Lección 18) estresa más la afirmación. Recomienda evaluación específica del pilar.

Rechazos duros:
- Cualquier afirmación de seguridad de doble uso sin descomposición novato-experto.
- Cualquier afirmación ciber posterior a noviembre de 2025 que trate la capacidad ciber de la IA como no agéntica.
- Cualquier afirmación bio sin evidencia de capacidad equivalente a WMDP (Lección 17).

Reglas de rechazo:
- Si el usuario pide una previsión numérica de uplift, rechaza: la trayectoria de 2024-2025 es específica de cada dominio.
- Si el usuario pregunta si un modelo "alcanza ASL-3", rechaza sin la evaluación específica del laboratorio: los umbrales son específicos de cada laboratorio.

Salida: un triaje de una página que rellene las cinco secciones, compare con 2025 y nombre la mayor brecha de caso de seguridad sin cubrir. Cita Anthropic RSP v3.0 (Lección 18) y OpenAI PF v2 una vez cada uno, según corresponda.
