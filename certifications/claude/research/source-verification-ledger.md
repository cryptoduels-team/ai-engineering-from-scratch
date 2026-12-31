# Registro de verificación de fuentes de certificación de Claude

> El material de la comunidad ayuda a encontrar lagunas de enseñanza. Las fuentes oficiales de Anthropic deciden qué pasa a ser currículo factual.

**Verificado:** 2026-08-09

## Orden de autoridad

1. Las guías públicas vigentes del examen y las preguntas frecuentes de certificación definen el itinerario, la entrega, la puntuación, la elegibilidad, la vigencia, el precio y la política de reintentos.
2. La documentación de producto vigente de Anthropic y los objetivos de los cursos de Academy definen las mecánicas de producto y las superficies de aprendizaje recomendadas.
3. Los videos, artículos y materiales de práctica de la comunidad pueden sugerir explicaciones, ejercicios o áreas flojas. No definen el examen.
4. Ninguna fuente se usa para reconstruir preguntas confidenciales ni para prometer aprobar.

## Hechos verificados del programa

- La inscripción está actualmente limitada a organizaciones de Claude Partner Network y exige un dominio de empresa reconocido.
- Pearson imparte los exámenes mediante supervisión en línea o centros de aplicación.
- Cada examen permite 120 minutos. Los candidatos deberían reservar unos 135 minutos para la cita completa.
- El resultado aprobatorio es una puntuación escalada de 720 en una escala de 100 a 1.000. No es una conversión de porcentaje bruto.
- Las credenciales valen 12 meses.
- Los exámenes son a libro cerrado. No se permiten documentación, notas, asistentes de IA ni herramientas de traducción del navegador.
- Las esperas para reintentos son de 14 días, 30 días y después 90 días, con un máximo de cuatro intentos por examen en 12 meses móviles.
- El examen de práctica oficial anterior se retiró. Las guías vigentes del examen incluyen preguntas de muestra.
- Los precios de lista vigentes son $99 para Associate Foundations, $125 para Developer Foundations, $125 para Architect Foundations y $175 para Architect Professional.
- Architect Foundations no es requisito previo de Architect Professional y no se convierte automáticamente en ella.

Fuentes: [preguntas frecuentes oficiales de certificación](https://anthropic-partners.skilljar.com/page/faq-certifications),
[índice oficial de cursos de preparación](https://anthropic-partners.skilljar.com/page/claude-certification-exam-prep-courses),
[guía CCAO-F](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542847%2FClaude+Certified+Associate+%E2%80%93+Foundations+Exam+Guide.pdf),
[guía CCDV-F](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542875%2FClaude+Certified+Developer+%E2%80%93+Foundations+Exam+Guide.pdf),
[guía CCAR-F](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542750%2FClaude+Certified+Architect+%E2%80%93+Foundations+Exam+Guide.pdf) y
[guía CCAR-P](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542810%2FClaude+Certified+Architect+%E2%80%93+Professional+Exam+Guide.pdf).

## Tratamiento de afirmaciones de la comunidad

### Artículo de un candidato

La reseña adjunta de un candidato es útil para priorizar mecánicas exactas y
criterio de escenario. Su cronología publicada, sus puntuaciones, sus estimaciones
de finalización de cursos, su clasificación de dificultad del examen, su orden de
examen recomendado y la mezcla de ítems que recuerda siguen siendo experiencia de
primera mano.

Dos afirmaciones no deben convertirse en hechos oficiales del currículo:

- Los exámenes no son solo en línea. Pearson también ofrece aplicación en centro de exámenes.
- La especificación publicada de CCAR-P enumera ítems de opción múltiple y de respuesta múltiple. Una interfaz de emparejamiento o de lista desplegable observada por un candidato no es un tercer tipo oficial de pregunta.

### PDF de práctica

El paquete de práctica de 60 preguntas de Associate suministrado sigue los siete
pesos públicos de dominio y sus claves de respuesta son defendibles. Sigue siendo
una fuente de práctica independiente y no se copia la redacción de ninguna de sus
preguntas.

Tres advertencias informan las explicaciones propias de este currículo:

- Un flujo de trabajo con notas internas debe declarar que el contenido no es sensible y está aprobado según la política de la organización.
- El conocimiento del proyecto es contexto recuperable, no verdad automática. Las afirmaciones siguen necesitando validación.
- Una meta de práctica de 75 por ciento es una heurística de estudio, no una conversión a la puntuación escalada oficial.

### Videos y lista de reproducción

El tratamiento completo por fuente se mantiene en
[`youtube-source-review.md`](youtube-source-review.md). En todo el conjunto
auditado, las señales duraderas fueron las construcciones prácticas, la consulta
de mecánicas exactas, los compromisos de escenario, el diagnóstico de errores y
la repetición espaciada de la revisión. Las puntuaciones personales, las horas de
estudio, los conteos de catálogo, las clasificaciones de producto, las preguntas
recordadas y la aparición garantizada de un tema se rechazaron como insumos
factuales.

El video de clasificación de Academy nombra mal la cuarta competencia de AI
Fluency como "Dialogue". El marco oficial de Anthropic usa **Diligence**. Este
currículo enseña Delegation, Description, Discernment y Diligence.

## Controles de deriva de mecánicas de producto

- Trata stdio y Streamable HTTP como transportes vigentes de MCP. Marca HTTP+SSE heredado como obsoleto cuando sea necesario el contexto histórico.
- Prefiere salidas estructuradas nativas o esquemas de herramientas estrictos antes que JSON solo por prompt cuando se necesita un contrato de máquina.
- Enseña velocidad, esfuerzo, pensamiento y selección de modelo mediante un proceso de decisión con fecha, no mediante una tabla de compatibilidad permanente.
- Verifica los indicadores, las rutas, la precedencia de ajustes, los hooks y los campos de ciclo de vida del Agent SDK exactos de Claude Code contra la documentación vigente antes de publicar.
- Mantén Claude directo, Amazon Bedrock, Google Vertex AI y Microsoft Foundry como opciones de despliegue cuya idoneidad depende de adquisición, identidad, cumplimiento, compromisos de nube, control operativo y costo.

## Regla de publicación

Antes de publicar una versión del currículo, vuelve a comprobar las preguntas
frecuentes, las cuatro guías del examen, los objetivos oficiales de los cursos y
cada mecánica exacta de producto citada en una lección. Los cambios de fuentes de
la comunidad por sí solos nunca justifican cambiar un itinerario, una puntuación,
una regla de elegibilidad ni un formato de evaluación.
