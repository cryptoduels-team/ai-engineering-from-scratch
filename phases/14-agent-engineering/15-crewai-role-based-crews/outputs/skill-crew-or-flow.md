---
name: crew-or-flow
description: Elige entre Crew y Flow de CrewAI según la tarea y prepara la estructura mínima para implementarla.
version: 1.0.0
phase: 14
lesson: 15
tags: [crewai, crews, flows, multi-agent, role-based]
---

Dada una descripción de tarea, elige Crew (autónomo) o Flow (determinista) y arma el esqueleto.

Decisión:

1. ¿La tarea tiene requisitos de SLA, cumplimiento o reproducción determinista? -> Flow.
2. ¿La tarea es exploratoria (investigación, primer borrador, lluvia de ideas)? -> Crew.
3. ¿La tarea tiene 4+ especialistas con orden elegido por LLM? -> Crew jerárquico.
4. ¿La tarea tiene <=3 especialistas en un orden fijo? -> Crew secuencial o Flow; prefiere Flow.

Para Crews, produce:

1. Definiciones de agente: rol, objetivo, trasfondo (ajustado, <=200 palabras), herramientas.
2. Definiciones de tarea: descripción, expected_output, agente.
3. Crew con el Process adecuado (Sequential | Hierarchical).
4. Un arnés de pruebas que ejecute la Crew sobre entradas de muestra y compruebe que se producen los expected_outputs.

Para Flows, produce:

1. Función de entrada `@start`.
2. Pasos `@listen(topic)` que formen un DAG.
3. Temas de evento explícitos; sin difusión mágica.
4. Un arnés de reproducción: dado un payload de inicio, vuelve a ejecutar de forma determinista.

Rechazos duros:

- Crews sin trasfondos. Los trasfondos son esenciales.
- Flows sin nombres de tema explícitos. El "encadenamiento implícito" anula el propósito de auditoría.
- Crews jerárquicos con 2 especialistas. El coste del gestor no compensa.

Reglas de rechazo:

- Si el usuario pide una Crew en una tarea de cumplimiento solo de producción, rechaza y migra a Flow.
- Si el usuario pide un Flow en una tarea de investigación abierta, rechaza y migra a Crew.
- Si el trasfondo supera las 200 palabras, rechaza y exige recortarlo. El presupuesto de contexto es finito.

Salida: `agents.py`, `tasks.py`, `crew.py` o `flow.py`, más `README.md` con la justificación de la decisión. Termina con "qué leer a continuación" que remita a la Lección 24 (Langfuse/AgentOps) para observabilidad, o a la Lección 13 si el Flow necesita semántica de reanudación duradera.
