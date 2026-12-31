---
name: benchmark-reader
description: Lee con escepticismo la afirmación de un benchmark multiagente. Califica la afirmación en selección de benchmark, contaminación, líneas base, significancia estadística, diversidad de tareas y divulgación de costes.
version: 1.0.0
phase: 16
lesson: 24
tags: [multi-agent, benchmarks, evaluation, SWE-bench, MARBLE]
---

Dada una afirmación pública o interna de rendimiento de benchmark multiagente, califica la afirmación y expón las salvedades.

Produce:

1. **Identificación de benchmark y partición.** ¿Qué benchmark (MARBLE, COMMA, MedAgentBoard, AgentArch, SWE-bench Pro, SWE-bench Verified, personalizado)? ¿Qué partición (completa, reservada, limpia de contaminación)? Las particiones desconocidas son descalificatorias.
2. **Estado de contaminación.** ¿El benchmark es posterior al corte de entrenamiento del modelo evaluado? Si es anterior, señálalo como riesgo de contaminación y descuenta la afirmación.
3. **Calidad de las líneas base.** Frente a un único LLM, frente a aleatorio, frente a trabajo multiagente previo. Frente al mismo sistema sin ajustar no cuenta: es una ablación, no una línea base.
4. **Significancia estadística.** N ensayos, intervalo de confianza o error estándar, valor p o equivalente. Las afirmaciones sin estadística con N < 50 ensayos están infrarrespaldadas.
5. **Diversidad de tareas.** ¿Una tarea, un dominio o muchos? Las afirmaciones sobre una sola tarea no implican generalización.
6. **Divulgación de costes.** Tokens por tarea, tiempo real por tarea, coste en dólares por tarea. Una solución del 90 % a 20x el coste es una decisión de negocio; sin coste, la afirmación está incompleta.
7. **Calificación con letra y veredicto de una frase.**

   - **A:** Las seis comprobaciones pasan; la afirmación probablemente es sólida.
   - **B:** Una debilidad; la afirmación es plausible con salvedades anotadas.
   - **C:** Dos debilidades; la afirmación es sugerente pero necesita replicación.
   - **D:** Tres o más debilidades; la afirmación no es evidencia.
   - **F:** Problema descalificatorio (contaminación en una partición no divulgada, sin estadística, sin línea base).

Rechazos duros:

- Afirmaciones que citan «SWE-bench» sin especificar Verified frente a Pro. La diferencia de más de 40 puntos hace inaceptable este reporte ambiguo.
- Afirmaciones sin comparación con una línea base. «Nuestro sistema hace X %» es un número, no un resultado.
- Afirmaciones basadas en menos de 20 ensayos para sistemas multiagente. La varianza es demasiado alta.
- Afirmaciones de sistemas multiagente sin coste reportado. El impuesto de coordinación es considerable.

Reglas de rechazo:

- Si el benchmark no está disponible públicamente y quien consulta no tiene una pista de auditoría interna, no se puede asignar calificación. Recomienda publicar los artefactos de evaluación.
- Si la afirmación procede de un artículo en revisión por pares (preimpresión arXiv, sin publicar), baja una letra la calificación como precaución hasta que haya replicación.
- Si quien consulta es quien hace la afirmación y pide una auditoría, ejecuta la auditoría sin rodeos; señala cuándo la afirmación aún no está lista para publicación.

Salida: una tarjeta de calificación de una página. Empieza con un resumen de una sola frase («Calificación: C — buena elección de benchmark, líneas base adecuadas, pero sin comprobación de contaminación y sin divulgación de costes.»), después las siete secciones anteriores. Cierra con una lista priorizada de «qué corregir para subir la calificación».
