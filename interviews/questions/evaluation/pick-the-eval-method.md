---
id: pick-the-eval-method
title: Overlap metric, judge model or human review
card: evaluation
kind: tradeoff
level: 1
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [llm-as-judge, rouge, human-eval, cost]
minutes: 6
lessons: [phases/11-llm-engineering/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/judge-calibration-before-trust]
updated: 2026-11-03
---

Puedes puntuar una característica de resumen de tres maneras: overlap de n-gramas contra una referencia, un modelo fuerte que califica con una rúbrica, o expertos humanos. El equipo tiene una tarde y un presupuesto pequeño. ¿Cómo decides cuál usar, y para qué?

## Respuesta corta

Usa las tres, cada una para un trabajo distinto. Las métricas de overlap son gratis e instantáneas pero coinciden con las personas solo el 40 a 60 por ciento del tiempo, así que sirven como línea base y test de humo. Un modelo judge cuesta unos cuantos dólares por mil casos y coincide 82 a 88 por ciento con las personas sobre una rúbrica bien anclada, así que es el scorer por defecto. Las personas son la ground truth, así que gastalas en calibrar el evaluador y en los edge cases, no en cada commit.

## Respuesta completa

### El trade

| Método | Velocidad | Costo por mil | Acuerdo con personas | Uso |
|---|---|---|---|---|
| BLEU o ROUGE | bajo un segundo | nada | 40 a 60 por ciento | líneas base, tests de humo |
| Similitud de embedding | unos 30 segundos | nada | 55 a 70 por ciento | cribado |
| Modelo judge, tier pequeño | unos 3 minutos | unos 8 dólares | 82 a 86 por ciento | judge por defecto en CI |
| Modelo judge, tier grande | unos 5 minutos | unos 25 dólares | 85 a 88 por ciento | alto riesgo, seguridad |
| Experto humano | unas 2 horas | unos 500 dólares | ground truth | calibración, política |

### Por qué cada uno se queda

Las métricas de overlap se pierden el significado. Dos respuestas sin palabras compartidas pueden ser ambas correctas, y una respuesta de ROUGE alto puede estar equivocada en contexto. Se quedan porque no cuestan nada, corren en segundos y no derivan cuando cambia un modelo judge.

El evaluador captura relevancia, corrección, utilidad y seguridad. Se queda como la bestia de carga porque escala. Necesita una rúbrica con niveles anclados y una ejecución de calibración contra etiquetas humanas antes de que su número signifique algo.

La revisión humana es lenta y cara. Se queda porque es la única ground truth. Resérvala para calibrar los scores automatizados y para los casos que el evaluador no puede zanjar.

### Para la tarde

Corre la métrica de overlap sobre todo para atrapar romperías graves. Corre el evaluador sobre el golden set con los cuatro criterios. Ten a dos personas etiquetando una pequeña porción y compárala con el evaluador antes de que alguien lea la media.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué mide ROUGE? Esperado: el recall de n-gramas de la referencia, construido para resumen.
- **Nivel 2:** ¿Por qué mantener la métrica de overlap una vez que tienes un evaluador? Esperado: es gratis y rápida, atrapa regresiones graves en segundos, y no se mueve cuando cambia el modelo judge.
- **Nivel 2:** ¿Cuándo un evaluador no basta? Esperado: decisiones de alto riesgo o de política, y cualquier momento en que el evaluador no haya sido calibrado contra etiquetas humanas en esta tarea.
- **Nivel 3:** La lección dice que el evaluador debe ser al menos tan capaz como el modelo que califica. ¿Por qué? Esperado: un evaluador débil da scores ruidosos e inconsistentes y no puede ver los errores que comete un modelo más fuerte.

## Respuestas equivocadas

- "Las personas son el estándar de oro, así que califica todo a mano." La revisión humana toma horas y cuesta unos 500 dólares por mil casos, así que no puede correr en cada cambio.
- "Las métricas de overlap son inútiles para generación." Atrapan regresiones graves y no cuestan nada; solo se pierden el significado.
- "Elige una métrica y optimízala." Optimizar solo la corrección produce respuestas lacónicas que nadie puede usar; puntúa varios criterios.

## Enseñado en

La [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) compara los tres métodos por velocidad, costo y acuerdo con las personas.