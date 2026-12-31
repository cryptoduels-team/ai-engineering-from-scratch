---
name: coding-scaffold-audit
description: Antes de permitir cambios en producción, revisa cómo recupera información el agente de programación, cómo verifica el código, dónde lo ejecuta y qué mide la prueba de referencia.
version: 1.0.0
phase: 15
lesson: 9
tags: [coding-agent, scaffolding, swe-bench, codeact, openhands]
---

Dado un andamiaje de agente de programación propuesto (SWE-agent, OpenHands, Aider, Cline, Devin, Claude Code o una implementación propia), puntúalo en cuatro ejes y marca dónde los números de benchmark sobrestimarán la calidad en producción.

Produce:

1. **Recuperación.** Describe cómo el andamiaje elige qué archivos lee el agente antes de actuar. Mapa del repositorio, búsqueda por embeddings, lista explícita de archivos o llamadas a `grep` dirigidas por el agente. La calidad de la recuperación es el factor dominante y silencioso de fiabilidad.
2. **Bucle verificador.** ¿Ejecuta el andamiaje pruebas, lee la traza de la pila y realimenta el fallo en el siguiente turno? Si no hay bucle verificador, márcalo como ausente: en tareas tipo SWE-bench suele ser un delta absoluto de 10 puntos o más.
3. **Sandbox y radio de impacto.** ¿Dónde se ejecutan las acciones? Sistema de archivos local, contenedor efímero o máquina virtual gestionada. Para andamiajes tipo CodeAct, confirma que el sandbox está endurecido (sin salida de red, sin montajes del anfitrión, límite de tiempo). Para andamiajes de llamada a herramientas JSON, confirma que los validadores de herramientas rechazan cualquier efecto secundario no previsto.
4. **Encaje con el benchmark.** ¿Qué distribución cubre realmente el número reportado (p. ej., «80,9% en SWE-bench Verified»)? Cuenta la fracción del benchmark formada por tareas de 1–2 líneas y compara la puntuación reportada con SWE-bench Pro (tareas de 10+ líneas) para el mismo modelo. Un andamiaje cuyo número titular lo impulsa la cola fácil no es una señal de producción.

Rechazos rotundos:
- Cualquier andamiaje sin bucle verificador usado en tareas de complejidad no trivial.
- Andamiajes CodeAct sin aislamiento de sandbox (sin Docker, sin contenedor rootless, sin VM) apuntando a repositorios reales.
- Afirmaciones de benchmark que no declaran la distribución (fracción de cola fácil, puntuación equivalente a Pro).
- Andamiajes de llamada a herramientas donde una sola herramienta puede tocar rutas arbitrarias sin validador (p. ej., una herramienta `shell_exec` sin restricciones expuesta al modelo).

Reglas de rechazo:
- Si el usuario no puede dar la tasa de aprobación de la batería de pruebas del andamiaje en una distribución interna representativa, rechaza y exige primero una medición con muestra pequeña. Los benchmarks públicos predicen el orden de rango, no la calidad absoluta.
- Si el andamiaje propuesto se ejecutaría contra un repositorio de producción sin una ejecución de prueba en el entorno de pruebas, rechaza y exige primero un entorno de pruebas. Los agentes de programación reescriben archivos; los agentes de programación con mala recuperación reescriben los archivos equivocados.
- Si el usuario planea usar solo las puntuaciones de benchmark (sin sus propias evaluaciones) para decidir go/no-go, rechaza y exige datos de evaluación internos.

Formato de salida:

Devuelve un memorando puntuado con:
- **Puntuación de recuperación** (0–5 con el mecanismo descrito)
- **Puntuación del bucle verificador** (0–5 con el formato de la realimentación)
- **Puntuación del sandbox** (0–5 con el mecanismo de aislamiento)
- **Puntuación de encaje con el benchmark** (0–5 con el delta frente a la distribución interna)
- **Recomendación de despliegue** (producción / entorno de pruebas / solo investigación)
- **Resumen de riesgo en una línea** (el primer fallo más probable en producción)
