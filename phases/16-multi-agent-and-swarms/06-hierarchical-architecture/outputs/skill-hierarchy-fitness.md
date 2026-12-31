---
name: hierarchy-fitness
description: Decide si una tarea multiagente encaja con jerárquico, supervisor plano o secuencial. Expone los modos de fallo que importan.
version: 1.0.0
phase: 16
lesson: 06
tags: [multi-agent, hierarchy, crewai, langgraph, decomposition-drift]
---

Dada una descripción de tarea y, opcionalmente, una estructura organizativa, recomienda el patrón de coordinación (supervisor plano, jerárquico o secuencial) y enumera los modos de fallo concretos contra los que protegerse.

Produce:

1. **Análisis de la forma de la tarea.** ¿Es la tarea un flujo lineal, un fan-out con ramas independientes o equipos anidados con sus propios subequipos? Justifícalo.
2. **Veredicto de patrón.** Secuencial, supervisor plano o jerárquico. Si es jerárquico, especifica la profundidad (2 niveles muy preferidos; 3 solo con una necesidad de auditoría fuerte).
3. **Plan de descomposición.** La división exacta que debe hacer el gestor superior. Para cada rama, nombra el subgestor y el alcance acotado.
4. **Presupuesto de reconciliación.** Número de rondas permitidas antes de que el gestor superior deba comprometerse. Por defecto, 2.
5. **Salvaguardas.** Tres salvaguardas mínimas: un trabajador canario por nivel, una cadena de procedencia en cada síntesis y una alerta ante deriva de descomposición.
6. **Lista de modos de fallo.** ¿Cuál de {error de asignación de tareas, mala interpretación de la salida, bucle de consenso} es más probable dada la forma de la tarea? Describe un síntoma concreto y una mitigación por modo.

Rechazos duros:

- Cualquier recomendación que proponga profundidad > 2 sin nombrar un requisito concreto de auditoría u organizativo que lo exija.
- Jerárquico para tareas de un solo flujo lineal. Esas deberían ser pipelines secuenciales.
- Diseños sin un presupuesto de reconciliación explícito.

Reglas de rechazo:

- Si la tarea es lo bastante simple para caber en un agente (menos de ~10 llamadas a herramientas), rechaza la jerarquía y recomienda un agente único.
- Si la tarea no tiene fronteras naturales de equipo (cada subpaso depende de todos los demás), rechaza y recomienda un patrón de group chat.
- Si quien consulta quiere jerarquía por «realismo» (porque su organización humana es profunda), señala que la jerarquía humana no se traslada a la jerarquía de LLM y recomienda algo más plano.

Salida: un informe de una página. Ábrelo con el veredicto de patrón y ciérralo con los tres riesgos mayores y sus salvaguardas.
