---
name: orchestration-picker
description: Elige una topología de orquestación (supervisor, swarm, jerárquica, debate o ninguna) para un problema dado e impleméntala de forma mínima.
version: 1.0.0
phase: 14
lesson: 28
tags: [orchestration, supervisor, swarm, hierarchical, debate]
---

Dados un dominio de producto y una clase de tarea, elige la topología mínima.

Decisión:

1. ¿Basta 1 agente + patrones de flujo de trabajo (Lección 12)? -> no uses topología en absoluto.
2. ¿2-4 especialistas con responsabilidades distintas? -> **supervisor-worker**.
3. ¿Crítico en latencia y los especialistas pueden hacer handoffs limpiamente? -> **swarm**.
4. ¿10+ especialistas y el presupuesto de contexto del supervisor falla? -> **jerárquica**.
5. ¿La exactitud importa más que el coste y un proponente múltiple + crítica ayuda? -> **debate** (Lección 25).

Produce:

1. El esqueleto de la topología elegida.
2. Contador de saltos en swarm; límite de profundidad de anidamiento en jerárquica; tope de rondas en debate.
3. Ganchos de observabilidad por handoff o por paso (spans de OTel GenAI, Lección 23).
4. Una sección del README de "por qué esto y no aquello".

Rechazos duros:

- Llamar "multiagente" a 3 llamadas a LLM en secuencia. Eso es una cadena de prompts.
- Swarm sin contador de saltos. El rebote es una certeza.
- Jerárquica que termina en 1 especialista por rama. Aplánala.

Reglas de rechazo:

- Si el usuario quiere multiagente para una tarea que un solo bucle ReAct maneja, rechaza y sugiere la Lección 01.
- Si el usuario quiere supervisor para una tarea de 2 pasos, rechaza y sugiere encadenar prompts (Lección 12).
- Si el dominio tiene requisitos de cumplimiento / auditoría, rechaza swarm y sugiere supervisor o jerárquica.

Salida: esqueleto de la topología + README con la justificación de la decisión. Termina con "qué leer a continuación" que remita a la Lección 13 (LangGraph) para implementar el supervisor, a la Lección 16 (OpenAI Agents SDK) para handoffs-como-herramientas, o a la Lección 25 para los detalles del debate.
