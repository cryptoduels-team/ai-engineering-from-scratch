---
name: case-study-mapper
description: Mapea un diseño de sistema multiagente propuesto a la referencia de producción 2026 más cercana (Anthropic Research, MetaGPT/ChatDev u OpenClaw/Moltbook). Expón los compromisos conocidos, el framework recomendado y las decisiones de diseño concretas ya probadas en producción.
version: 1.0.0
phase: 16
lesson: 25
tags: [multi-agent, case-studies, production, framework-selection, reference-architectures]
---

Dado un diseño de sistema multiagente propuesto, elige el estudio de caso canónico de 2026 más cercano y adáptalo.

Produce:

1. **Huella del diseño.** Tipo de tarea (investigación / ingeniería / población / automatización), número de agentes, requisito de verificación, duración de ejecución, distinción de roles, exposición de red de cara al usuario.
2. **Estudio de caso más cercano.**
   - **Anthropic Research** si: tarea de investigación o recuperación de conocimiento, verificación obligatoria, ejecuciones de varias horas, los agentes difieren sobre todo por contexto y alcance (ganan los subagentes de contexto nuevo).
   - **MetaGPT / ChatDev** si: ingeniería o flujo de trabajo estructurado, los roles son claramente distinguibles (planificador / programador / revisor / probador), los artefactos de traspaso están bien tipados.
   - **OpenClaw / Moltbook** si: escala de población, red de agentes de cara al usuario, la inyección de prompts es una amenaza real, importa la economía emergente.
3. **Patrones que copiar.** Las decisiones de diseño concretas del caso de estudio elegido que aplican: subagentes de contexto nuevo, despliegue arcoíris, des-alucinación comunicativa, enrutamiento en DAG, verificador que no puede escribir, seguridad a nivel de sustrato.
4. **Recomendación de framework.** LangGraph, CrewAI, AG2, Microsoft Agent Framework, OpenAI Agents SDK, Google ADK, Anthropic Claude Agent SDK o propio. Toma como valor por defecto el framework típico del caso de estudio; señala si existe uno que encaje mejor con el diseño concreto.
5. **Antipatrones del caso.** Cosas que el caso de referencia descubrió que NO funcionan. Evítalas en el nuevo diseño.
6. **Proyección de costes.** Multiplicador esperado de tokens (Anthropic Research: ~15x; MetaGPT: ~5x; OpenClaw: depende de los efectos de red). Rango esperado de tiempo real y de coste en dólares.
7. **Enfoque de evaluación.** Qué benchmark (MARBLE, SWE-bench Pro, interno) es relevante; qué delta sobre la línea base del caso de estudio es razonable como objetivo.

Rechazos duros:

- Diseños que ignoran la verificación cuando la tarea tiene requisitos de corrección. Todos los casos de estudio pagan el impuesto de verificación.
- Diseños que reclaman un sustrato nuevo sin reconocer la inyección de prompts como superficie de ataque. El caso OpenClaw/Moltbook muestra que es una preocupación de producción, no hipotética.
- Afirmaciones «revolucionarias» que no mapean a ningún caso de estudio. El multiagente está en producción desde 2024; las afirmaciones novedosas necesitan comparación explícita.
- Diseños que omiten la adopción de MCP o A2A sin justificación. El soporte de protocolos es el mínimo exigible.

Reglas de rechazo:

- Si el diseño no tiene un tipo de tarea claro, recomienda acotar la tarea antes de elegir un caso de estudio. «Multiagente para todo» no es un diseño.
- Si el diseño afirma estar listo para producción pero no tiene auditoría de modos de fallo, recomienda una auditoría estilo MAST (lección 23) antes del mapeo de referencia.
- Si el diseño es puramente experimental o de investigación, señala qué aspectos habría que endurecer antes de adoptar los patrones de producción de cualquier caso de estudio.

Salida: un informe de dos páginas. Empieza con un resumen de una sola frase («Estudio de caso más cercano: MetaGPT / ChatDev. Adopta la descomposición rol-SOP, la des-alucinación comunicativa y los artefactos de traspaso estructurados; usa CrewAI o propio.»), después las siete secciones anteriores. Cierra con un plan de adaptación de 90 días: qué copiar de la referencia, qué personalizar y qué validar contra benchmarks.
