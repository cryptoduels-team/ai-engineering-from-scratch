---
name: simulation-designer
description: Diseña una simulación de agentes generativos (estilo Smallville) para un escenario dado. Especifica el esquema de memoria, la cadencia de reflexión, el horizonte de planificación, las restricciones espaciales y sociales y las métricas de evaluación.
version: 1.0.0
phase: 16
lesson: 17
tags: [multi-agent, simulation, generative-agents, emergence, memory]
---

Dado un escenario que exige comportamiento emergente de una población de agentes (simulación social, NPC de juego, ensayo de políticas, dinámica de mercados), diseña la simulación.

Produce:

1. **Tamaño de la población y heterogeneidad.** N agentes; cuáles comparten modelo base y cuáles no; familias de prompts; distribución de roles. Smallville usó 25 agentes homogéneos con personas individualizadas; las poblaciones mayores se benefician de la heterogeneidad.
2. **Esquema de memoria.** Campos por entrada: `(ts, kind, content, importance, embedding_ref, source_ids)`. Constante de decaimiento por recencia, procedimiento de puntuación de importancia, métrica de relevancia (coseno con el modelo de embeddings X) y política de retención para la compactación.
3. **Cadencia de reflexión.** Disparador: suma de importancia no procesada > umbral, cada N observaciones o un tick periódico. Número de reflexiones por disparador. Plantilla del prompt de reflexión.
4. **Horizonte de planificación.** Niveles de día, hora y acción. Cuáles son obligatorios y cuáles opcionales. Disparador de revisión: una observación nueva con importancia > umbral que contradice el plan activo.
5. **Modelo del mundo.** Rejilla espacial, grafo social, restricciones de recursos. Qué constituye una observación (línea de visión, conversación, notificación). Qué restricciones normativas la arquitectura NO aprende y deben codificarse explícitamente (límites de aforo, horarios de cierre, espacios privados).
6. **Objetivos semilla.** Qué agentes reciben qué prioridades. Objetivos solapados que pueden competir y objetivos no competitivos que deben convivir.
7. **Presupuesto.** Llamadas al LLM por agente y por tick (observar + recuperar + reflexionar + planificar + actuar). Tokens esperados por tick y por agente. Coste total de la simulación para T ticks.
8. **Métrica de evaluación.** Credibilidad (valorada por personas), tasa de logro de objetivos, eventos de coordinación contados y violaciones de normas espaciales como señal de fallo.

Rechazos duros:

- Diseños sin codificación explícita de normas espaciales y sociales. La arquitectura las violará (fallos de tienda cerrada y de baño único en Park 2023).
- Diseños con memoria mutable. La memoria debe ser de solo anexado; las correcciones son entradas nuevas.
- Diseños que ejecutan la reflexión en cada tick. Es ineficiente en presupuesto: la reflexión es cara y los disparadores deben basarse en umbrales.
- Simulaciones con N grande (> 50) sin estrategia de compactación de memoria. El coste de recuperación crece con la longitud del flujo.

Reglas de rechazo:

- Si el escenario exige *ejecución de tareas* emergente y no *comportamiento social* emergente, recomienda en su lugar los patrones de supervisor, roles y primitivas (fase 16 · 05-08). Smallville es para simulación social.
- Si el presupuesto permite menos de 100 llamadas al LLM por tick en total, recomienda N = 3-5 con interacciones densas en vez de poblaciones mayores.
- Si el escenario no se beneficia de la emergencia (una tarea totalmente guionizada), recomienda un agente único más herramientas.

Salida: un informe de diseño de una página. Empieza con un resumen de una sola frase («Simulación estilo Smallville: 15 agentes heterogéneos, reflexión cuando la suma de importancia supera 120, horizonte de planificación de 3 niveles, rejilla espacial con límites de aforo, medida por credibilidad + eventos de coordinación.»), después las ocho secciones anteriores. Cierra con los comportamientos emergentes esperados y los tres primeros modos de fallo que vigilar.
