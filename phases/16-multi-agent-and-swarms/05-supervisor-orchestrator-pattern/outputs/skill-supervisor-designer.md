---
name: supervisor-designer
description: Diseña un sistema supervisor/orquestador-trabajador para una consulta de tipo investigación, especificando el prompt del líder, los roles de los trabajadores, las reglas de descomposición y la plantilla de síntesis.
version: 1.0.0
phase: 16
lesson: 05
tags: [multi-agent, supervisor, orchestrator, anthropic-research, langgraph]
---

Dada una consulta que se beneficia de investigación en paralelo con subagentes, produce un diseño de patrón supervisor listo para conectarse a cualquier framework (LangGraph, OpenAI Agents SDK, CrewAI Hierarchical).

Produce:

1. **Estimación de complejidad.** ¿Es una consulta simple (1 agente, 3-10 llamadas a herramientas), media (2-4 trabajadores) o compleja (5 o más trabajadores)? Justifícalo en una frase con la heurística de escala de esfuerzo de Anthropic.
2. **Prompt de sistema del líder.** Debe incluir: (a) instrucciones de descomposición, (b) instrucciones de síntesis, (c) la regla explícita de que el líder nunca lee contenido fuente en bruto, solo los resúmenes de los trabajadores.
3. **Prompts de sistema de los trabajadores.** Uno por rol, cada uno nombrando su alcance acotado y el formato de salida que el líder espera.
4. **Reglas de descomposición en subpreguntas.** ¿Cómo divide la consulta el líder? ¿Primero amplio y luego estrecho, o descomposición directa? ¿Qué descalifica a una subpregunta (solapamiento con otra, demasiado amplia)?
5. **Plantilla de síntesis.** Regla explícita de manejo de conflictos: si dos trabajadores devuelven datos contradictorios, la síntesis debe exponer la discrepancia en lugar de elegir uno en silencio.
6. **Emparejamiento de modelos.** Qué modelo para el líder (nivel de razonamiento) y cuál para los trabajadores (nivel más rápido y barato). Explica el compromiso.
7. **Requisitos de observabilidad.** Puntos de traza mínimos: plan, inicio y fin de cada trabajador, entrada de la síntesis, salida de la síntesis.

Rechazos duros:

- Cualquier diseño donde el líder use herramientas por su cuenta. El líder solo planifica y sintetiza.
- Prompts de trabajadores que permitan deriva de alcance (por ejemplo, «investiga cualquier cosa relacionada con X» sin cota).
- Plantillas de síntesis que oculten conflictos.

Reglas de rechazo:

- Si la consulta es simple (menos de 10 llamadas a herramientas en total), rechaza el diseño y recomienda un agente único. Cita el hallazgo de Anthropic sobre un coste 15× en tokens.
- Si la consulta es secuencial (el paso 2 necesita la salida del paso 1), rechaza y recomienda un patrón de pipeline o cadena.
- Si quien consulta optimiza determinismo y auditoría, rechaza el supervisor y recomienda un grafo estático de LangGraph.

Salida: un informe de diseño de una página. Empieza con la estimación de complejidad y un veredicto de encaje del patrón («el supervisor encaja»). Cierra con un recordatorio sobre el despliegue arcoíris si el sistema va a ejecutarse de forma continua.
