---
id: metric-layers-churn-auc
title: A churn model with a good AUC that nobody uses
card: system-design
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, screen]
tags: [metrics, offline-online, guardrails, baselines]
minutes: 8
lessons: [phases/02-ml-fundamentals/19-ml-system-design]
manuals: []
practice: []
cheatsheet: [ml-system-design, ml-evaluation-metrics]
related: [system-design/churn-model-system, system-design/when-not-ml]
updated: 2026-11-03
---

Un científico de datos reporta un clasificador de churn con un AUC de 0.91. Tres meses después del lanzamiento, nadie del equipo de retención usa los puntajes. El algoritmo estaba bien. Nombra las decisiones de diseño que faltaron, y di qué métrica debió reportarse en su lugar.

## Respuesta corta

Las fallas ocurrieron antes del entrenamiento: nadie nombró la acción que inicia un puntaje, los puntajes llegaban semanalmente mientras el equipo llamaba a clientes a diario, una característica filtraba la etiqueta a través de la razón de cancelación, y nadie comparó el modelo con la regla que el equipo ya usaba. El AUC promedia sobre todos los umbrales incluyendo los que nunca se usan; la decisión era contactar al 5 por ciento superior cada noche, así que el número offline correcto era la precisión en ese 5 por ciento superior, emparejada con métricas online, de negocio y de guardrail.

## Respuesta completa

### Las cuatro capas de métricas

| Capa | Cuándo se mide | Ejemplo de churn |
|---|---|---|
| Offline | Antes del lanzamiento, en datos del pasado sellados | Precisión en el 5 por ciento superior en el umbral de oferta |
| Online | Durante el lanzamiento, en tráfico live | Tasa de aceptación de ofertas, parte de usuarios puntuados |
| Negocio | Semanas después, con un experimento | Churn a 30 días en el grupo tratado contra un holdout |
| Guardrail | Todo el tiempo | Costo de oferta por usuario salvado, tasa de baja, latencia p99 |

Las capas discrepan a menudo. El puntaje offline viene de un pasado que no contenía el modelo. La métrica online depende de cómo reaccionan las personas a la decisión. La métrica de negocio se mueve lento y porta ruido de todo lo demás en la empresa. Los guardrails no deben empeorar.

### Elige la métrica offline desde la decisión

El trabajo contacta una parte fija de usuarios, así que la métrica es la precisión de esa parte. El AUC ordena cada par de usuarios, la mayoría de los cuales nunca llega a la decisión. La guía de reglas citada en la lección lo pone primero: diseña las métricas antes de decidir qué hace el sistema.

### Líneas base

Un F1 de 0.56 es bueno contra una mejor alternativa de 0.30 y pobre contra una regla que alcanza 0.60. Se necesitan tres líneas base: la trivial, una heurística como la regla de días inactivo que usaba el equipo de soporte, y el sistema actual. El lift se mide contra la más fuerte, y se fija un lift mínimo antes de ver los resultados.

### Las otras tres fallas

- Frescura: puntajes semanales para un proceso diario significa que el equipo actuó sobre números viejos.
- Filtración: una característica escrita después del outcome contenía la respuesta, así que el puntaje offline se infló.
- Decisión: un puntaje sin acción adjunta no puede cambiar una métrica de negocio.

## Seguimientos

- **Nivel 1:** ¿Por qué una etiqueta de churn a 30 días es lenta de evaluar? Esperado: la etiqueta llega al final del horizonte, así que la métrica de negocio se retrasa respecto del lanzamiento al menos ese tiempo.
- **Nivel 2:** ¿Qué guardrail atraparía a un modelo que salva usuarios a cualquier precio? Esperado: costo de oferta por usuario salvado.
- **Nivel 2:** La línea base heurística gana al modelo por un margen pequeño. ¿Qué se lanza? Esperado: la regla, porque es más barata de correr y de explicar, salvo que el modelo supere el lift mínimo.

## Respuestas equivocadas

- "Un AUC más alto habría arreglado la adopción." La adopción falló en frescura, acción y confianza, no en calidad de ranking.
- "Las métricas de negocio bastan; sáltate la offline." La métrica de negocio llega semanas después y es ruidosa; la métrica offline hace de gate del lanzamiento.
- "Los guardrails son preocupación de producto, no del modelo." Un modelo que mueve un guardrail en la dirección equivocada se hace rollback sin importar su puntaje offline.

## Enseñado en

La [lección de diseño de sistemas ML](../../../phases/02-ml-fundamentals/19-ml-system-design/) abre con el modelo de churn que nadie usó y define las cuatro capas de métricas y las líneas base.