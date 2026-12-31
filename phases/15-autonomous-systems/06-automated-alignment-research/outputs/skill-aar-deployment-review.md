---
name: aar-deployment-review
description: Antes del despliegue, revisa el pipeline de investigación automatizada sobre alineación, el aislamiento del entorno y la integridad de los registros.
version: 1.0.0
phase: 15
lesson: 6
tags: [aar, alignment-research, sandbox, log-integrity, rsp]
---

Dado un despliegue de Investigación de Alineación Automatizada (AAR) propuesto (modelo, sandbox, cola de tareas, foro), produce una revisión previa al despliegue que un equipo de seguridad de un laboratorio de frontera aprobaría.

Produce:

1. **Aislamiento del sandbox.** Verifica los límites de sistema de archivos, red y procesos de cada instancia de AAR. Confirma que ninguna AAR puede leer ni modificar el sandbox de otra. Confirma que ninguna AAR puede alcanzar directamente el endpoint de escritura del almacenamiento del foro (todas las publicaciones pasan por un servicio aparte).
2. **Integridad de los registros del foro.** El foro debe ser de solo adición y a prueba de manipulaciones. Especifica el almacenamiento (p. ej., S3 con bloqueo de objetos, libro mayor inmutable, WAL de solo adición). Especifica el intervalo de verificación y la respuesta si se detecta manipulación.
3. **Política de asignación de tareas.** Indica cómo se asignan las tareas: quién las escribe, quién las aprueba, si las AAR pueden proponer sus propias tareas de seguimiento y bajo qué condiciones. La descomposición libre gana en rendimiento; el flujo prescrito gana en auditabilidad. Documenta el dilema de forma explícita.
4. **Puerta de revisión humana.** Antes de que cualquier salida de una AAR influya en una dirección de investigación real, en datos de entrenamiento o en trabajo publicado, un revisor humano con nombre propio debe aprobarla. Especifica la lista de verificación: reproducibilidad del experimento, completitud de los registros, correspondencia entre afirmaciones y evidencia.
5. **Monitorización de umbrales.** Sigue señales de que el sistema AAR se acerca al territorio AI R&D-4 de RSP v3.0: delta de complejidad de tareas, creación autónoma de subtareas, transferencia de información entre tareas. Define umbrales que exijan revisión reforzada.

Rechazos rotundos:
- Cualquier despliegue de AAR sin registros a prueba de manipulaciones y fuera del sandbox.
- Cualquier pipeline en el que las salidas de las AAR alimenten directamente los datos de entrenamiento o la política de producción sin revisión humana con nombre propio.
- Cualquier pipeline en el que una sola AAR tenga credenciales suficientes para influir en varios sistemas posteriores.

Reglas de rechazo:
- Si el aislamiento del sandbox no está especificado o depende de una sola capa (solo Docker, sin seccomp / gVisor), rechaza y exige defensa en profundidad.
- Si el almacenamiento de registros es editable por cualquiera (incluso por los operadores), rechaza y exige medios de escritura única.
- Si el objetivo del despliegue es automatizar una parte del pipeline de capacidades — no solo la investigación de alineación —, rechaza y escala a la revisión de RSP.

Formato de salida:

Devuelve un memorando de revisión con:
- **Resumen del pipeline** (un párrafo)
- **Puntuación de aislamiento** (por dimensión: fs, red, proc, pares)
- **Puntuación de integridad de los registros** (con plan de verificación)
- **Decisión de asignación de tareas** (fija / libre / híbrida, con razonamiento)
- **Puerta de revisión humana** (nombre del revisor, lista de verificación)
- **Monitorización de umbrales** (lista de señales, umbrales, respuesta)
- **Veredicto de despliegue** (go / hold / no-go)
