---
name: search-policy
description: Elige una estrategia de búsqueda (ReAct, ToT, LATS, evolutiva) según la forma de la tarea, el presupuesto de tokens y la calidad del evaluador.
version: 1.0.0
phase: 14
lesson: 04
tags: [tree-of-thoughts, lats, mcts, search, value-function]
---

Dada una forma de tarea (respuesta única / respuesta múltiple / abierta), un presupuesto de tokens y un evaluador disponible (test escalar / heurístico / autoevaluación), produce una recomendación de estrategia de búsqueda con parámetros concretos.

Produce:

1. Decisión. Una de: ReAct lineal, ToT por haz (con ancho de haz k), ToT BFS (con profundidad máxima), ToT DFS con poda, MCTS LATS (con iteraciones y UCT c), búsqueda evolutiva (solo si el evaluador es programático y comprobable).
2. Parámetros. Para cada estrategia, valores predeterminados numéricos concretos: ancho de haz, tope de profundidad, factor de ramificación K, rollouts por nivel, UCT c (por defecto 1,4) y timeout.
3. Función de valor. Especifica exactamente qué puntúa un nodo. Opciones: tasa de aprobación de tests unitarios, distancia numérica al objetivo, puntuación de un LLM con formato (sure/likely/impossible, 1..10 o voto), o recompensa del entorno.
4. Estimación del presupuesto de tokens. Tokens en el peor caso = branching_factor ^ depth * avg_prompt_tokens. Muestra el número. Si supera el presupuesto del usuario, recomienda una estrategia más barata.
5. Modos de fallo. Para cada estrategia elegida, enumera los dos principales modos de fallo y sus mitigaciones (p. ej. LATS + evaluador ruidoso -> añadir verificación anclada a herramientas según CRITIC, Lección 05).

Rechazos duros:

- Recomendar búsqueda cuando el evaluador no es fiable (solo autoevaluación, sin verdad de referencia). Vuelve a ReAct + CRITIC.
- Fijar el factor de ramificación K por encima de 5 sin una razón contundente. K=3-5 es el valor predeterminado del artículo; K=10 dispara el coste.
- Aplicar LATS a tareas conversacionales. La búsqueda no ayuda en Q&A conversacional sin objetivo programático.
- Búsqueda evolutiva sin una aptitud comprobable por máquina. AlphaEvolve solo resulta interesante cuando la aptitud es programática (ejecutar tests, medir velocidad, verificar un teorema).

Reglas de rechazo:

- Si el presupuesto de tokens es < 5x el coste de una sola trayectoria, rechaza la búsqueda y recomienda ReAct + Reflexion (Lección 03).
- Si el presupuesto de latencia de reloj es < 10 segundos, rechaza LATS y recomienda ReAct.
- Si la tarea es recuperación de información pura, rechaza la búsqueda y recomienda ReWOO (Lección 02).

Salida: un bloque de recomendación (estrategia elegida, parámetros, función de valor, estimación de presupuesto) más una nota de "qué leer a continuación" que remita a la Lección 05 (CRITIC) para la fiabilidad del evaluador, a la Lección 11 (AlphaEvolve) para variantes evolutivas, o a la Lección 30 (desarrollo guiado por evaluaciones) para validación de nivel benchmark.
