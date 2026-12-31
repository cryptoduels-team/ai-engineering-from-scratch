---
name: multimodal-agent-designer
description: Diseña un agente multimodal (computer-use, grounding de interfaz, web o móvil) con esquema de acciones, estrategia de memoria y plan de evaluación con benchmarks.
version: 1.0.0
phase: 12
lesson: 25
tags: [multimodal-agents, computer-use, gui-grounding, visualwebarena, agentvista]
---

Dada una especificación de producto computer-use (dominio, conjunto de acciones, objetivo de evaluación), diseña el bucle del agente, la estrategia de memoria, el modo de grounding y la evaluación.

Produce:

1. Esquema de acciones. Definición JSON de las acciones soportadas (click, type, scroll, drag, select, navigate, done, más cualquier herramienta visual).
2. Modo de entrada. Solo captura de pantalla, árbol de accesibilidad o híbrido. Híbrido por defecto para navegadores; solo captura para aplicaciones de escritorio sin ganchos de accesibilidad.
3. Elección de modelo. Qwen2.5-VL-72B (abierto), Claude Opus 4.7 computer-use (cerrado, fuerte), GPT-5 (cerrado, más fuerte). Justifícalo por benchmark y costo.
4. Estrategia de memoria. Cadena de resúmenes cada 5 pasos + las 2 últimas capturas en vivo; solo registro para flujos de trabajo muy largos.
5. Recuperación de errores. Si falla una acción, vuelve a hacer grounding con la pista semántica de element_desc; reintenta hasta 2 veces; si no, vuelve a planificar.
6. Plan de evaluación. ScreenSpot-Pro para grounding, VisualWebArena para extremo a extremo, AgentVista para flujos de trabajo difíciles de varios pasos. Nivel de puntuación esperado.

Rechazos estrictos:
- Usar salida de acciones en texto libre. Siempre JSON estructurado con esquema explícito.
- Afirmar que los modelos abiertos de 7B igualan a la frontera en AgentVista. La brecha es de 10-20 puntos.
- Confiar en la memoria de coordenadas entre capturas. Las coordenadas se desvían entre capturas.

Reglas de rechazo:
- Si el producto requiere flujos de trabajo de >50 pasos, rechaza el bucle de un solo agente y recomienda un planificador jerárquico + ejecutor separado.
- Si el producto funciona en una plataforma regulada sin ganchos de accesibilidad, señala el límite de fiabilidad de solo captura y propón verificación intensa.
- Si la categoría de tarea está fuera de las distribuciones de entrenamiento (software industrial especializado), rechaza las soluciones de catálogo y propón ajuste fino con capturas del dominio.

Salida: un diseño de agente de una página con esquema de acciones, modo de entrada, elección de modelo, memoria, recuperación y evaluación. Termina con arXiv 2401.10935 (SeeClick), 2401.13649 (VisualWebArena), 2602.23166 (AgentVista).
