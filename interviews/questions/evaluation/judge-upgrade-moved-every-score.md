---
id: judge-upgrade-moved-every-score
title: Every metric moved and the product did not
card: evaluation
kind: debug
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [debugging, design-review]
tags: [llm-as-judge, drift, versioning, baseline]
minutes: 7
lessons: [phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/judge-calibration-before-trust]
updated: 2026-11-03
---

Durante la noche toda métrica del dashboard de eval se movió varios puntos, hacia arriba para algunos criterios y hacia abajo para otros, sin cambio de prompt ni de modelo en el producto. El último cambio fusionado cambió el evaluador a la versión más nueva de su modelo. ¿Qué pasó, y cómo debería hacerse un cambio así?

## Respuesta corta

El evaluador es parte de la medición, así que una versión nueva de judge cambia toda métrica a la vez mientras el producto se queda quieto. Congela el modelo del evaluador y su versión en el pipeline. Cuando actualices, corre el evaluador viejo y el nuevo sobre el mismo baseline en paralelo, calibra el evaluador nuevo contra el set etiquetado por humanos, y restablece la referencia antes de comparar algo nuevo.

## Respuesta completa

### Por qué se movió todo

Una puntuación de judge es una función de la salida y del evaluador. Cambia el evaluador y cada score almacenado está en una unidad distinta. La lección lista la deriva de versión de judge como una de las tres fallas silenciosas y te pide marcar cualquier pipeline donde un upgrade de judge aterrice sin un eval de referencia en paralelo.

### El protocolo de upgrade

1. Fija el modelo del evaluador y su versión, y registra ambas con cada ejecución.
2. Antes de un cambio, puntúa un set baseline congelado con el evaluador viejo y el nuevo.
3. Calibra el evaluador nuevo: correlación de Spearman con el set etiquetado a mano de 0.7 o más.
4. Si el evaluador nuevo calibra mejor, adoptalo y re-pontúa los baselines almacenados para que la historia y las ejecuciones nuevas compartan un evaluador.
5. Marca el cambio en cada gráfico.

### Otras cosas que mueven todo score

Una edición al eval set sin un tag de versión. Un cambio en cómo se cuentan los scores faltantes. Una ejecución que omitió algunas tareas. Etiqueta el dataset con cada cambio y registra el conteo de tareas.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué más puede mover todo score sin un cambio de producto? Esperado: una edición al eval set sin tag de versión, o un cambio en cómo se cuentan los scores faltantes.
- **Nivel 2:** ¿Cómo distingues un cambio de judge de una regresión del producto la próxima vez? Esperado: los metadatos de la ejecución registran el modelo y la versión del evaluador, así que un diff de los metadatos lo responde.
- **Nivel 3:** El evaluador nuevo correlaciona mejor con las etiquetas humanas. ¿Lo adoptas? Esperado: sí, pero primero re-pontúa el baseline almacenado con él para que los números viejos y nuevos compartan un evaluador.
- **Nivel 3:** Debes mantener una línea de tendencia a través del cambio. ¿Cómo? Esperado: puntúa un set congelado fijo con ambos judges, publica el offset por criterio, y marca el cambio en el gráfico.

## Respuestas equivocadas

- "Judge más nuevo, scores más altos, lánzalo." El producto no cambió; el número sí. Un cambio de judge necesita una referencia en paralelo.
- "Sigue automáticamente la versión más nueva de judge." Los upgrades automáticos vuelven sin sentido toda línea de tendencia; fija la versión.
- "Una versión menor no necesita recalibración." Cualquier cambio de versión puede cambiar las puntuaciones; re-corre la correlación.

## Enseñado en

La [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) nombra la deriva entre versiones de judge y requiere una ejecución lado a lado sobre un baseline congelado antes de que aterrice cualquier upgrade.