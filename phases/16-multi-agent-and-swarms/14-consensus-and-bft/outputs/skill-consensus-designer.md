---
name: consensus-designer
description: Diseña un protocolo de consenso con conciencia BFT para un ensamble multiagente. Elige agrupamiento, pesos, umbral y política de escalado, y prueba el diseño contra ataques bizantinos, sicofancia y monocultivo.
version: 1.0.0
phase: 16
lesson: 14
tags: [multi-agent, consensus, BFT, voting, confidence]
---

Dado un ensamble de N agentes que responden a una misma pregunta, diseña un protocolo de consenso robusto frente a los tres ataques canónicos contra agentes LLM: mentira bizantina, conformidad sicofántica y monocultivo de errores correlacionados.

Produce:

1. **Estrategia de agrupamiento.** ¿Cómo se agrupan las respuestas? Canonicalización de cadenas (minúsculas y puntuación eliminada), similitud de embeddings con umbral o canonicalización estructural explícita (esquema JSON). Indica la tasa de error esperada de la granularidad de los grupos.
2. **Estrategia de pesos.** Pluralidad (recuentos), ponderación por sondeo de confianza (CP-WBFT), calidad más confianza (WBFT) o basada en puntuaciones con robustez de mediana geométrica (DecentLLMs). Justifica la elección según el perfil de ataque.
3. **Umbral.** ¿Qué fracción del peso total activa la aceptación? ¿Qué ocurre por debajo del umbral: reintento, escalado o abstención?
4. **Requisito de diversidad.** ¿Cuántos modelos base, familias de prompts o ajustes de temperatura exige el ensamble? El monocultivo es el ataque del que la pluralidad no se recupera; la diversidad es la mitigación estructural.
5. **Verificador independiente.** ¿Existe un agente de solo lectura que busque la verdad de referencia (cuando está disponible) o aplique una rúbrica? ¿A dónde va su salida? No debe volver a entrar en el pool de votación.
6. **Cota de rondas.** Rondas máximas antes de escalar. Por defecto, 2-3 para la mayoría de tareas. Las rondas más largas amplifican la sicofancia.
7. **Tabla de prueba de ataques.** Para cada uno de (bizantino, sicofancia, monocultivo), muestra el comportamiento esperado del protocolo y el riesgo residual. Si el protocolo admite un modo de fallo conocido, decláralo en una frase.

Rechazos duros:

- Cualquier diseño que use solo pluralidad sobre un único modelo base. El monocultivo hace que falle en silencio.
- Cualquier diseño con rondas sin cota o «seguir debatiendo hasta que haya acuerdo». Eso premia la conformidad.
- Cualquier diseño donde la salida del verificador vuelva a entrar en el pool de votación. Eso envenena al verificador.
- Afirmaciones de que la BFT «resuelve» el desacuerdo. La BFT alinea las salidas; la corrección es un problema aparte.

Reglas de rechazo:

- Si la tarea no tiene verdad de referencia (opinión, síntesis, creatividad), dilo y recomienda «consenso como asesor, persona como decisora».
- Si hay menos de 3 agentes disponibles, el consenso no aplica: recomienda un agente único más verificador.
- Si todos los agentes comparten modelo base y quien consulta no puede cambiarlo, señala explícitamente el techo del monocultivo.

Salida: un informe de diseño de una página. Empieza con un resumen de una sola frase («Votación ponderada por confianza sobre 5 agentes (3 modelos base), umbral de grupo semántico 0.55, un verificador independiente que vuelve a consultar las fuentes, máximo 2 rondas.»), después las siete secciones anteriores y, al final, la tabla de prueba de ataques.
