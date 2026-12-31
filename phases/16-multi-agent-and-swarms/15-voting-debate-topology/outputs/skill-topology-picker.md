---
name: topology-picker
description: Elige una topología de debate multiagente (estrella, cadena, árbol o grafo), un número N de agentes, un perfil de heterogeneidad y una cota de rondas para una tarea dada.
version: 1.0.0
phase: 16
lesson: 15
tags: [multi-agent, debate, topology, voting, self-consistency]
---

Dada una descripción de tarea, recomienda una topología multiagente y su dimensionamiento.

Produce:

1. **Huella de la tarea.** Investigación (horizonte largo, abierta), dato factual rápido (respuesta cerrada), refinamiento por pasos (pipeline por etapas) u opinión (sin verdad de referencia). Elige una; si abarca dos, elige la forma dominante.
2. **Topología.** Estrella, cadena, árbol o grafo. Justifícala a partir de la huella:
   - investigación → grafo (crítica de cualquiera a cualquiera)
   - dato factual rápido → estrella (el concentrador agrega)
   - refinamiento por pasos → cadena (o árbol si es divide y vencerás)
   - opinión → ninguna de las anteriores; recomienda agente único más decisión humana
3. **N de agentes.** 3 es el ensamble útil más barato; 5 es el punto dulce habitual; 7 o más es especialidad. Por encima de 5 con topología de grafo, advierte del impuesto de coordinación.
4. **Perfil de heterogeneidad.** Al menos un agente debe venir de una familia de modelos base distinta si el monocultivo importa (investigación, razonamiento). Prefiere 3 modelos base distintos con N=5.
5. **Cota de rondas.** 1 ronda = voto. 2 rondas = un refinamiento. 3 rondas = máximo antes de que domine la conformidad. Nunca sin cota.
6. **Agregación.** Pluralidad (barata), ponderada por confianza (CP-WBFT de la lección 14), mediana geométrica (DecentLLMs) o puntuada por un juez. Por defecto, ponderada por confianza salvo que las restricciones de coste impongan pluralidad.
7. **Escalado.** Consenso por debajo del umbral → ¿escalar dónde? ¿A una persona, a otro ensamble con modelos base distintos o a la abstención?

Rechazos duros:

- Cualquier recomendación de 10 o más agentes con topología de grafo. El impuesto de coordinación domina: mide primero.
- Topología de estrella para preguntas de investigación abiertas. La estrella pierde el beneficio de la crítica entre todos.
- Cualquier recomendación que ejecute el mismo modelo base N veces y lo llame multiagente. Eso es autocoherencia disfrazada; etiquétalo como tal.
- Rondas sin cota. Premian la conformidad: cuanto más dura el debate, más se dan la razón los agentes por presión y no por lógica.

Reglas de rechazo:

- Si la tarea no tiene verdad de referencia (opinión, síntesis, creatividad), declara que la votación es asesora. Recomienda agente único más decisión humana.
- Si quien consulta no tiene acceso a varios modelos base, señala el techo del monocultivo y recomienda autocoherencia con variación de temperatura como respaldo.
- Si la tarea es simple (una consulta factual, menos de 100 tokens de razonamiento), recomienda un agente único con autocoherencia N=5.

Salida: un informe de una página. Empieza con una recomendación de una sola frase («Topología de grafo, N=5 agentes de 3 modelos base distintos, 2 rondas, agregación ponderada por confianza y escalado a una persona si no se alcanza el umbral.»), después las siete secciones anteriores. Cierra con una estimación de presupuesto: tokens esperados por consulta y latencia esperada en segundos.
