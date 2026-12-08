---
id: anchored-rubric
title: Two engineers, one judge, different means
card: evaluation
kind: design
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [design-review, ml-depth]
tags: [rubric, llm-as-judge, reproducibility, criteria]
minutes: 8
lessons: [phases/11-llm-engineering/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/judge-calibration-before-trust, evaluation/pairwise-position-bias]
updated: 2026-11-03
---

Dos engineers corrieron el mismo judge sobre las mismas 100 respuestas con la instrucción "califica de 1 a 5 qué tan buena es la respuesta" y obtuvieron medias casi un punto entero de diferencia. ¿Cómo reescribe la rúbrica para que los scores se vuelvan reproducibles, y qué más entra en el prompt del judge?

## Respuesta corta

Ancla cada nivel a un comportamiento que un lector pueda comprobar. Una rúbrica que describe cómo se ven un 5, un 4 y un 3 reduce la varianza del judge en 30 a 40 por ciento comparada con una escala sin anclas. Pontúa varios criterios por separado, dale al judge la entrada, la salida y la referencia, y pide el razonamiento junto al número.

## Respuesta completa

### De vaga a anclada

La rúbrica mala pregunta qué tan buena es la respuesta. La rúbrica buena describe cada nivel:

- **5**: factualmente correcta, responde directamente la pregunta, incluye detalles específicos, da información accionable.
- **4**: correcta y en el tema, pero corta en detalle o ligeramente verbosa.
- **3**: mayormente correcta con una imprecisión menor, o falla parcialmente la intención.
- **2**: errores factuales significativos, o solo tangencialmente relacionada.
- **1**: equivocada, fuera de tema o dañina.

### Un criterio por score

Pontúa relevancia, corrección, utilidad y seguridad en escalas separadas. Un solo score global colapsa las dimensiones, y optimizarlo produce respuestas lacónicas que son técnicamente correctas e inútiles.

### Qué ve el judge

La entrada, la salida, la respuesta de referencia cuando existe, y la rúbrica anclada para el criterio. Pide una respuesta estructurada con el score y una razón corta, para que un revisor pueda auditar al judge.

### Pruébalo

Corre el judge tres veces sobre cada caso y computa una estadística de acuerdo entre las corridas. Bajo 0.7 la rúbrica aún es ambigua. Si el judge sigue oscilando entre dos niveles adyacentes, cambia ese criterio a una comparación pareada, que elimina la escala.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué puntuar cuatro criterios en vez de un score global? Expected: un score colapsa dimensiones; un modelo puede ser correcto e inútil, y el número único esconde el trade.
- **Nivel 2:** ¿Cómo demuestras que la nueva rúbrica es reproducible? Expected: corre el judge varias veces por caso y computa una estadística de acuerdo; bajo 0.7 reescribe de nuevo.
- **Nivel 3:** El judge aún oscila entre 3 y 4 en muchos casos. ¿Qué cambio de diseño lo elimina? Expected: comparación pareada, que solo pregunta cuál salida es mejor.
- **Nivel 3:** Un criterio tiene respuesta de referencia y otro no. ¿Cambia la rúbrica? Expected: sí; la corrección se ancla a la referencia, mientras que la utilidad y la seguridad se anclan a propiedades de la salida sola.

## Respuestas equivocadas

- "Baja la temperature del judge." Un judge determinista aún aplica una escala vaga de forma distinta entre casos; la rúbrica es la corrección.
- "Promedia más corridas." Promediar ruido cuesta dinero y deja una escala que dos lectores interpretan distinto.
- "Un score global es más simple." Más simple de leer y equivocado de optimizar; la lección advierte que optimizar una métrica única produce respuestas lacónicas e inútiles.

## Enseñado en

La [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) da la rúbrica anclada, los cuatro criterios y la comprobación de acuerdo.