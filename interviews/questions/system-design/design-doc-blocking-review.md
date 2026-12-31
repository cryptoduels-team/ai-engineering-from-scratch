---
id: design-doc-blocking-review
title: Review an ML design document and name the blockers
card: system-design
kind: design
level: 4
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer, inference-engineer]
rounds: [system-design, design-review]
tags: [design-review, design-document, blocking-items, serving-fit]
minutes: 20
lessons: [phases/02-ml-fundamentals/19-ml-system-design]
manuals: []
practice: []
cheatsheet: [ml-system-design]
related: [system-design/when-not-ml, system-design/ab-test-prompt-rollout, system-design/churn-model-system]
updated: 2026-11-03
---

Eres el revisor de documentos de diseño ML antes de que empiece cualquier entrenamiento. Un equipo te entrega un documento para un chequeo de fraude de pagos que propone scoring batch, donde un job toma una hora, con un límite de staleness de tres minutos, reporta un AUC offline, lista una línea base de clase mayoritaria, y no tiene sección de rollout. Recórreme tu revisión: las secciones que esperas, qué brechas bloquean, cómo lo puntúas, y qué le dices al equipo.

## Respuesta corta

El documento necesita nueve secciones, y seis puntos bloquean una revisión porque cada uno hace al sistema inseguro o inútil: la decisión que usa la predicción, una métrica de negocio, una línea base heurística o del sistema actual, la confirmación de que cada feature existe en tiempo de predicción, una etapa shadow o canary con rollback, y una acción por defecto para cada falla. Este documento falla al menos tres de ellos: la única línea base es trivial, no hay rollout ni rollback, y la elección de serving falla el chequeo de ajuste porque batch no puede cumplir un límite de tres minutos cuando un job toma una hora. Lo devuelvo con la lista de bloqueos primero, y pido precisión en el umbral de decisión en vez de AUC.

## Respuesta completa

### Las nueve secciones

| Sección | Pregunta que responde | Punto bloqueante |
|---|---|---|
| Problema | Qué se predice, qué decisión lo usa, por qué las reglas no bastan | La decisión |
| Métricas | Métricas offline, online, de negocio y de guardrail | La métrica de negocio |
| Líneas base | Líneas base trivial, heurística y del sistema actual | Una heurística o línea base actual |
| Datos | Fuente de etiquetas, retraso, disponibilidad de características en tiempo de predicción | Sin filtración |
| Presupuestos y serving | Latencia, QPS de pico, costo, staleness, y el modo que encaja | Ninguno |
| Rollout | Shadow, canary, A/B y el rollback | Shadow o canary más rollback |
| Loops de feedback | Cómo las decisiones del modelo alteran sus futuros datos de entrenamiento | Ninguno |
| Modos de falla | La acción por defecto para cada falla | Un valor predeterminado para cada falla |
| Monitoreo | Qué se vigila después del lanzamiento | Ninguno |

### Puntuación

Cada punto del checklist tiene un peso, una bandera de bloqueo y un chequeo. Los puntos bloqueantes pesan 2. El puntaje es la suma de los pesos aprobados sobre el total, y el veredicto es listo para revisión solo cuando el puntaje alcanza 0.85 y ningún punto bloqueante falla. Un documento puede puntuar alto en los puntos no bloqueantes y aun así ser devuelto por un solo bloqueo; ese es el punto de la bandera.

### El chequeo de ajuste de serving

Este chequeo reutiliza el modelo de costos. Lee los números de carga del documento, precia el modo elegido, y falla cuando ese modo incumple el límite de staleness, el presupuesto de latencia o el presupuesto de costo diario. Un job batch que toma una hora no puede cumplir un límite de tres minutos a ningún precio, así que un documento que dice batch con ese límite falla el chequeo. Para una decisión de pagos hecha en tiempo de solicitud el ajuste es online, y el documento debe enunciar el QPS de pico y el presupuesto p99 que lo dimensionan.

### Qué le digo al equipo

1. Bloqueos primero: nombra la acción que inicia cada puntaje; agrega la regla que usa hoy el equipo de fraude como línea base heurística y fija el lift mínimo; agrega etapas shadow y canary con un rollback de configuración; escribe un valor predeterminado para un tiempo de espera, un feature faltante, una tarjeta nueva y un cambio súbito de puntaje.
2. Luego la sección de serving: cambia a online, da los presupuestos, precialo.
3. Luego la métrica: el AUC promedia umbrales que nadie usa; reporta precisión y recall en los umbrales de aprobar, revisar y bloquear, y nombra la métrica de negocio y los guardrails.
4. Al final el bucle de feedback y el monitoreo, que no bloquean pero decidirán el segundo trimestre.

### Por qué la revisión ocurre antes del entrenamiento

Cada falla en la historia de churn al inicio de la lección de diseño ocurrió antes del entrenamiento: sin decisión, cadencia vieja, un feature filtrado, sin comparación con la regla existente. Un documento de una página pregunta por cada uno, y la revisión cuesta un día donde las fallas cuestan un trimestre.

## Seguimientos

- **Nivel 3:** El equipo dice que la línea base de la mayoría basta porque puntúa cero en F1. ¿Por qué es la línea base equivocada? Esperado: es la trivial y usualmente débil; la heurística o el sistema actual es el competidor real y contra el que se mide el lift.
- **Nivel 4:** ¿Por qué el chequeo de ajuste de serving pertenece a una revisión de documento y no a pruebas de carga? Esperado: es aritmética sobre presupuestos y precios enunciados, así que atrapa un diseño inviable antes de que exista una línea de código de serving.
- **Nivel 4:** El documento propone un modo de serving híbrido. ¿Qué hace el verificador y qué haces tú? Esperado: el modelo de costos de la lección no tiene plan híbrido, así que el chequeo falla hasta que se agregue un plan híbrido; pídele al equipo que precie las partes batch y online y agregue el plan.
- **Nivel 4:** ¿Cuál es la única sección no bloqueante que aun te negarías a saltar para un sistema de fraude? Esperado: los bucles de feedback, porque los pagos bloqueados nunca reciben etiqueta y el modelo deriva hacia sus propias decisiones sin una muestra limpia.

## Respuestas equivocadas

- "Una métrica offline fuerte compensa un rollout faltante." Un modelo sin etapa shadow ni rollback llega a los usuarios sin camino de vuelta; por eso rollout bloquea.
- "Puntúa el documento y apruébalo con un total lo suficientemente alto." Un bloqueo fallido falla la revisión sin importar el total.
- "El modo de serving es un detalle de implementación para después." El chequeo de ajuste muestra que batch no puede cumplir el límite en absoluto, lo cual cambia la arquitectura y el costo.

## Enseñado en

La [lección de diseño de sistemas ML](../../../phases/02-ml-fundamentals/19-ml-system-design/) define el documento de diseño, sus seis puntos bloqueantes, el umbral de puntaje y el chequeo de ajuste de serving.