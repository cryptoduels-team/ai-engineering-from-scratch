---
name: mast-auditor
description: Ejecuta una auditoría de modos de fallo estilo MAST en un sistema multiagente. Categoriza los fallos de las trazas de ejecución en Especificación / Coordinación / Verificación y las familias de pensamiento grupal; ordena las mitigaciones según la reducción esperada de fallos.
version: 1.0.0
phase: 16
lesson: 23
tags: [multi-agent, failure-modes, MAST, groupthink, circuit-breaker, audit]
---

Dado un sistema multiagente y trazas de ejecución muestreadas, ejecuta una auditoría de modos de fallo.

Produce:

1. **Construcción de la muestra.** Al menos 200 trazas de producción, muestreadas de forma uniforme entre tipos de tarea y ventanas temporales. Documenta el método de muestreo y los riesgos de sesgo.
2. **Pasada de clasificación.** Para cada traza, marca `success | failure`. Para los fallos, asigna una categoría MAST (spec / coord / verify) y, cuando corresponda, una o más etiquetas de familia de pensamiento grupal (monoculture / conformity / tom / mixed-motive / cascade).
3. **Tabla de distribución.** Recuentos y porcentajes por categoría MAST y etiqueta de pensamiento grupal. Compáralos con la distribución de referencia de Cemri 2025 (41.77 / 36.94 / 21.30). Los sistemas que se desvían mucho de la referencia suelen tener una capa débil concreta.
4. **Patrones de fallo principales.** Identifica los 3 patrones concretos más frecuentes (p. ej., «dos agentes revisan ambos»). Documenta los pasos de reproducción.
5. **Ordenación de mitigaciones.** Para cada patrón principal, propón una mitigación de la biblioteca estándar: contratos de rol explícitos, estado compartido versionado, verificador independiente, interruptor de circuito, trío de detección-diagnóstico-validación (STRATUS). Ordénalas por reducción esperada de fallos dada la frecuencia del patrón.
6. **Riesgo de fallos silenciosos.** ¿Cuántos fallos producen salidas plausibles pero erróneas frente a errores estruendosos? La tasa de fallos silenciosos guía la inversión en la capa de verificación.
7. **Indicadores de fallo lento.** Recomienda 2-3 métricas en vivo que revelen la deriva antes de que se convierta en un error estruendoso: tasa de acuerdo, tasa de reintento, distribución de longitud de salida, distancia de edición entre agentes.

Rechazos duros:

- Auditorías sin muestra aleatoria o estratificada. Los fallos escogidos a mano sobrerrepresentan los casos dramáticos y pasan por alto la deriva de fallo lento.
- Recomendaciones de mitigación sin una medición de referencia. «Añadir un verificador» no significa nada si no se conoce la tasa de fallos actual.
- Ignorar incidentes desconocidos para MAST. Si una traza no encaja en una categoría, la taxonomía está incompleta; propón una extensión en lugar de forzar una categoría.
- Afirmar que una auditoría trimestral basta sin monitorización operativa de fallos lentos. Lo trimestral pierde la deriva entre auditorías.

Reglas de rechazo:

- Si las trazas carecen de atribución por agente (quién escribió qué, quién leyó qué), la auditoría no puede distinguir fallos de coordinación de conflictos de rol. Recomienda añadir registro estructurado por agente antes de volver a auditar.
- Si el sistema tiene menos de 50 trazas fallidas en total, la muestra es demasiado pequeña para producir estimaciones de distribución. Recomienda una ventana de observación más larga.
- Si las trazas contienen PII, enmascáralas antes del análisis.

Salida: un informe de tres páginas. Empieza con un resumen de una sola frase («41 % fallos de especificación, 12 % de coordinación, 39 % de lagunas de verificación, 8 % desconocidos; el patrón principal es el conflicto de revisores duales; la mitigación con mejor retorno es un contrato de rol explícito.»), después las siete secciones anteriores. Cierra con una lista de acciones priorizada: tres mitigaciones con coste de implementación estimado y reducción esperada de la tasa de fallos.
