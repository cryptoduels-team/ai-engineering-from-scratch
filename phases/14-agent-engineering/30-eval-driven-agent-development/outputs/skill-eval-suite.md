---
name: eval-suite
description: Construye una suite de evaluación de tres capas (benchmarks estáticos, personalizados sin conexión y en línea de producción) con un bucle evaluador-optimizador y controles de CI.
version: 1.0.0
phase: 14
lesson: 30
tags: [evaluation, ci, regression, benchmarks, llm-judge]
---

Dado un producto de agente, construye una suite de evaluación de tres capas cableada a CI.

Produce:

1. **Capa de benchmarks estáticos**: al menos un benchmark relevante (SWE-bench Verified para código, BFCL V4 para uso de herramientas, WebArena para web, OSWorld para escritorio, GAIA para generalista). Reporta siempre la puntuación auditada junto a la tuya.
2. **Capa personalizada sin conexión**: al menos una rúbrica de juez LLM puntuada en dimensiones específicas del dominio (factual, tono, alcance, calidad del rechazo). Al menos un caso basado en ejecución que sondee el estado real tras correr el agente. Al menos un caso basado en trayectoria con una ruta de referencia.
3. **Capa de evaluación en línea**: repeticiones de sesión, alertas disparadas por salvaguardas y seguimiento de coste/latencia por paso mediante spans de OTel GenAI (Lección 23).
4. **Ejecutor evaluador-optimizador**: envuelve al agente en proponer / juzgar / refinar con un tope de rondas.
5. **Control de CI**: haz fallar el build ante una regresión >=5 % frente a la línea base. Sigue la línea base en el tiempo.
6. **Mapeo de casos**: cada salvaguarda y cada regla aprendida de las lecciones de la Fase 14 tiene al menos un caso.

Rechazos duros:

- Suite de evaluación sin línea base. No puedes detectar regresión sin una referencia.
- Juez LLM sin anclaje externo en tareas factuales. Se requiere el patrón CRITIC (Lección 05).
- Casos inestables sin semillas fijadas ni estado de instantánea. Las falsas alarmas erosionan la confianza del equipo en las evaluaciones.

Reglas de rechazo:

- Si el usuario quiere "solo el camino feliz", rechaza. Cada modo de fallo (Lección 26) debería tener un caso.
- Si el usuario quiere "sin control de CI", rechaza en productos que llegan a usuarios de pago. La deriva de evaluaciones es invisible de otro modo.
- Si el usuario quiere "todos jueces LLM", rechaza en tareas factuales y de cumplimiento. Ahí se requieren evaluadores basados en ejecución o programáticos.

Salida: `cases/benchmarks/`, `cases/custom/`, `cases/online/`, `runner.py`, `ci_gate.py` y `README.md` que explique las rúbricas, las líneas base y la tabla de mapeo de la Fase 14. Termina con "qué leer a continuación" que remita a la Lección 24 (observabilidad), a la Lección 26 (modos de fallo) o a la Lección 23 (OTel) para el sustrato.
