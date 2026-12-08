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

Tu eval de RAG reporta recall alto, MRR alto, faithfulness alta y relevancia de respuesta alta, y el dashboard semanal de drift está plano. Soporte aún forward-ea un stream de respuestas equivocadas de una unidad de negocio. Como ingeniero staff del sistema, ¿qué concluyes, y qué cambias en el programa de eval mismo?

## Respuesta corta

Concluye que el set de eval no representa el tráfico de esa unidad: las cuatro métricas pueden estar altas en queries que nadie hace. Añade sus queries reales a los qrels, shortea cada métrica por clase de query y tipo de documento, y revisa si sus documentos están chunkeados por un splitter que calce con su formato. Luego cambia el programa: tier-ea los qrels, revísalos en un schedule para que no se podran, y trata una caída por slice como un release blocker.

## Respuesta completa

### La fila en la tabla

La lección de eval termina su tabla de diagnóstico con este patrón exacto: las cuatro métricas altas, los usuarios aún se quejan, causa probable un set de eval no representativo, arreglo expandiendo los qrels con queries reales de usuarios. Un dashboard que trackea el mismo set cada semana se queda plano por la misma razón.

### Por qué los promedios lo escon

Un recall promedio de 90 por ciento puede esconder una clase de query que siempre falla. La regla de la lección es shortear los qrels por clase, como literal, parafraseada y multi-tema, y reportar cada slice. La lección de chunking añade el otro eje: un set estratificado por tipo de query, porque las queries multi-hop revelan ganadores distintos que las factoides.

### Los cambios al programa

1. **Expande los qrels con las queries reales de esa unidad**, etiquetadas por un experto de dominio con gold ids y respuestas, como hace el capstone de producción para su golden set de 200 pares con citaciones.
2. **Etiqueta cada qrel** con clase de query y tipo de documento, y reporta cada métrica por slice.
3. **Persiste el trace por query** por run, para que cuando llegue una queja puedas buscar el qrel que matchea y ver si el eval lo habría atrapado.
4. **Agenda una revisión de qrels.** Las respuestas gold derivan conforme el corpus cambia; la lección agenda una revisión trimestral.
5. **Lockea el chunker en el header de los qrels**, y revisa que el splitter en producción calce con el formato de documentos de esa unidad.
6. **Tier-ea los sets**: 20 queries en CI, 200 nightly, 2000 semanalmente, y haz de una caída por slice un release blocker.

### Lo que el dashboard debería haber mostrado

El dashboard de drift del capstone trackea calidad de recuperación semanalmente y alerta sobre una caída de 5 por ciento. Solo puede alertar sobre el tráfico que contiene. Una vez que las queries de la unidad estén en el set, la misma alerta empieza a significar algo para ellos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué pueden estar todas las métricas altas mientras las respuestas están mal? Esperado: las métricas se computan sobre el set de eval, y ese set carece de las queries y documentos donde las fallas ocurren.
- **Nivel 4:** ¿Cuál es el primer cambio concreto a los qrels? Esperado: añade las queries reales de esa unidad con gold ids y respuestas etiquetadas por experto, con tag de clase de query y tipo de documento para el slicing.
- **Nivel 4:** ¿Cómo mantienes los qrels honestos con el tiempo? Esperado: una revisión programada, trimestral en la lección, porque las respuestas gold derivan conforme el corpus cambia, más una verificación de que el chunker en el header de los qrels es el de producción.
- **Nivel 4:** ¿Por qué el dashboard de drift estaba plano mientras la calidad caía? Esperado: trackea el mismo set no representativo cada semana; una alerta sobre ese set no dice nada sobre el tráfico que no contiene.

## Respuestas incorrectas

- "Las métricas están altas, así que las quejas son error de usuario." Las métricas califican el set de eval, no el tráfico; las quejas son el dato faltante.
- "Sube los umbrales." Umbrales más tensoos sobre las queries equivocadas aún miden las queries equivocadas.
- "Reemplaza el eval con un benchmark público más grande." Un set público no tiene nada de esa unidad; el arreglo son sus queries reales, etiquetadas.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) nombra el set no representativo, el reporte por slice, la podredumbre de qrels y los tiers, el capstone de [RAG de producción](../../../phases/19-capstone-projects/08-production-rag-chatbot/) fija el golden set y la alerta de drift, y la lección de [chunking strategies](../../../phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/) estratifica las queries por tipo.