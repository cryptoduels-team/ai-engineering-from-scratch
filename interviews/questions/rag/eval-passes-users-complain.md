---
id: eval-passes-users-complain
title: Every metric is high and one unit still gets wrong answers
card: rag
kind: design
level: 4
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [rag-eval, qrels, drift, golden-set, slicing]
minutes: 15
lessons: [phases/19-capstone-projects/68-rag-eval-precision-recall, phases/19-capstone-projects/08-production-rag-chatbot, phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag]
manuals: []
practice: []
cheatsheet: [llm-evaluation, rag-production]
related: [rag/diagnose-from-the-metric-table, rag/take-home-stratified-eval]
updated: 2026-11-03
---

Tu sistema RAG obtiene valores altos de exhaustividad, MRR, fidelidad y pertinencia de las respuestas. El panel semanal tampoco muestra cambios en la distribución de los datos. Sin embargo, el equipo de soporte sigue recibiendo informes de respuestas incorrectas en una unidad de negocio. Como responsable técnico del sistema, ¿qué conclusión sacas y cómo cambiarías el proceso de evaluación?

## Respuesta corta

Concluye que el conjunto de evaluación no representa el tráfico de esa unidad: las cuatro métricas pueden estar altas en consultas que nadie hace. Añade sus consultas reales a los qrels, divide cada métrica por clase de consulta y tipo de documento, y revisa si sus documentos están troceados por un divisor que cuadre con su formato. Luego cambia el programa: reparte los qrels en niveles, revísalos con un calendario para que no se pudran, y trata una caída por corte como un bloqueo de release.

## Respuesta completa

### La fila en la tabla

La lección de evaluación termina su tabla de diagnóstico con este patrón exacto: las cuatro métricas altas, los usuarios aún se quejan, causa probable un conjunto de evaluación no representativo, arreglo expandiendo los qrels con consultas reales de usuarios. Un panel que sigue el mismo conjunto cada semana se queda plano por la misma razón.

### Por qué los promedios lo esconden

Un recall promedio de 90 por ciento puede esconder una clase de consulta que siempre falla. La regla de la lección es dividir los qrels por clase, como literal, parafraseada y multitema, y reportar cada corte. La lección de chunking añade el otro eje: un conjunto estratificado por tipo de consulta, porque las consultas multi-hop revelan ganadores distintos que las factoides.

### Los cambios al programa

1. **Expande los qrels con las consultas reales de esa unidad**, etiquetadas por un experto de dominio con ids de referencia y respuestas, como hace el capstone de producción para su conjunto de referencia de 200 pares con citaciones.
2. **Etiqueta cada qrel** con clase de consulta y tipo de documento, y reporta cada métrica por corte.
3. **Guarda la traza por consulta** en cada corrida, para que cuando llegue una queja puedas buscar el qrel que coincide y ver si la evaluación lo habría atrapado.
4. **Agenda una revisión de qrels.** Las respuestas de referencia derivan conforme el corpus cambia; la lección agenda una revisión trimestral.
5. **Fija el troceador en la cabecera de los qrels**, y revisa que el divisor en producción cuadre con el formato de documentos de esa unidad.
6. **Reparte los conjuntos en niveles**: 20 consultas en CI, 200 de noche, 2000 semanalmente, y haz de una caída por corte un bloqueo de release.

### Lo que el panel debería haber mostrado

El panel de deriva del capstone sigue la calidad de recuperación semanalmente y alerta sobre una caída de 5 por ciento. Solo puede alertar sobre el tráfico que contiene. Una vez que las consultas de la unidad estén en el conjunto, la misma alerta empieza a significar algo para ellos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué pueden estar todas las métricas altas mientras las respuestas están mal? Esperado: las métricas se calculan sobre el conjunto de evaluación, y ese conjunto carece de las consultas y documentos donde las fallas ocurren.
- **Nivel 4:** ¿Cuál es el primer cambio concreto a los qrels? Esperado: añade las consultas reales de esa unidad con ids de referencia y respuestas etiquetadas por experto, con etiqueta de clase de consulta y tipo de documento para el recorte.
- **Nivel 4:** ¿Cómo mantienes los qrels honestos con el tiempo? Esperado: una revisión programada, trimestral en la lección, porque las respuestas de referencia derivan conforme el corpus cambia, más una verificación de que el troceador en la cabecera de los qrels es el de producción.
- **Nivel 4:** ¿Por qué el panel de deriva estaba plano mientras la calidad caía? Esperado: sigue el mismo conjunto no representativo cada semana; una alerta sobre ese conjunto no dice nada sobre el tráfico que no contiene.

## Respuestas incorrectas

- "Las métricas están altas, así que las quejas son error de usuario." Las métricas califican el conjunto de evaluación, no el tráfico; las quejas son el dato faltante.
- "Sube los umbrales." Umbrales más tensos sobre las consultas equivocadas aún miden las consultas equivocadas.
- "Reemplaza la evaluación con un benchmark público más grande." Un conjunto público no tiene nada de esa unidad; el arreglo son sus consultas reales, etiquetadas.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) nombra el conjunto no representativo, el reporte por corte, la podredumbre de qrels y los niveles, el capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) fija el conjunto de referencia y la alerta de deriva, y la lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) estratifica las consultas por tipo.
