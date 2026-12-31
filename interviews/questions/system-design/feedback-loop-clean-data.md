---
id: feedback-loop-clean-data
title: Keep clean data when the model changes its own future
card: system-design
kind: design
level: 4
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [feedback-loop, holdout, logging, point-in-time]
minutes: 15
lessons: [phases/02-ml-fundamentals/19-ml-system-design, phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew]
manuals: []
practice: []
cheatsheet: [ml-system-design, feature-engineering]
related: [system-design/churn-model-system, system-design/fraud-check-100ms, system-design/feature-store-design]
updated: 2026-11-03
---

Tres sistemas reentrenan mensualmente con sus propios datos de producción: un modelo de churn que envía ofertas de rescate, un modelo de fraude que bloquea pagos, y un modelo de ranking que ordena un feed. Cada uno se pone un poco peor después de cada reentrenamiento. Explica la causa compartida, diseña la capa de datos que la previene, y di qué debe portar cada fila de entrenamiento para que la corrección funcione.

## Respuesta corta

Las decisiones de cada modelo cambian los datos que entrenan su siguiente versión, lo cual es un feedback loop. Las ofertas retienen a usuarios que habrían hecho churn, así que los usuarios de alto riesgo parecen leales; los pagos bloqueados nunca reciben un chargeback, así que el fraude desaparece de la región bloqueada; el feed muestra solo sus top items, así que solo esos acumulan clicks. La corrección es conservar datos que el modelo no influenció: un holdout aleatorio que nunca recibe la intervención, una pequeña parte de decisiones aleatorias, y un log que guarda el puntaje y la decisión con cada fila, unido a las características en el tiempo de la decisión para que el entrenamiento separe datos influenciados de limpios.

## Respuesta completa

### Tres variantes del mismo bucle

| Sistema | Cómo la decisión esconde la etiqueta | Qué aprende el reentrenamiento |
|---|---|---|
| Ofertas de churn | Las ofertas retienen a algunos usuarios en riesgo | Sus características no predicen churn |
| Bloqueos de fraude | Un pago bloqueado no tiene outcome | La región bloqueada parece segura |
| Ranking de feed | Solo los items mostrados pueden ser clickeados | Los top items actuales son los únicos buenos |

El bucle está listado entre las principales fuentes de deuda técnica en sistemas ML de producción porque es silencioso: cada reentrenamiento se ve bien en sus propios datos de holdout, los cuales también están influenciados.

### La capa de datos

1. Un grupo holdout aleatorio que nunca recibe la intervención. Sus outcomes son la estimación limpia de la tasa base y las etiquetas limpias para entrenamiento.
2. Una pequeña parte de decisiones aleatorias en tráfico live, por ejemplo pagos que no se bloquean o items mostrados fuera de orden, para que las regiones bloqueada y no mostrada sigan produciendo etiquetas. La parte se dimensiona como la más pequeña que conserva suficientes etiquetas de esas regiones.
3. Registro del puntaje, la decisión y la asignación con cada fila en tiempo de decisión.
4. Features unidas as-of el tiempo de decisión, con la regla point-in-time del feature store, para que las entradas de una fila sean lo que el modelo vio y no una snapshot posterior que ya refleja el outcome.

### Qué porta una fila de entrenamiento

La entidad y el tiempo de decisión, las características as-of ese tiempo, el puntaje del modelo, la decisión tomada, el grupo al que perteneció, la etiqueta y el tiempo de etiqueta. Con esos campos el entrenamiento puede seleccionar filas limpias, ponderar filas influenciadas, o modelar la decisión como una característica. Sin la decisión y el grupo, las filas influenciadas y limpias son indistinguibles y el bucle es invisible.

### Por qué interviene el almacén de características

Un join ingenuo por la entidad devuelve la snapshot de característica más reciente para cada etiqueta, lo cual copia el outcome dentro de la entrada. El mismo error dentro de un feedback loop es peor: la snapshot más reciente también refleja la intervención. El join as-of con un TTL hace que cada fila describa el momento de la decisión, y el chequeo del timestamp de creación evita que un backfill lea datos que llegaron después.

### Midiendo la corrección

El holdout da la métrica de negocio: el outcome en el grupo tratado contra el grupo holdout. También da la prueba de reentrenamiento: evalúa el modelo nuevo solo en filas del holdout, para que el puntaje no se infle por las propias decisiones del modelo. Un modelo que mejora en datos influenciados y no en el holdout aprendió el bucle.

## Seguimientos

- **Nivel 3:** ¿Por qué un split temporal solo no basta aquí? Esperado: el período reciente también está influenciado por el modelo desplegado; el orden temporal previene filtración futura pero no sesgo de intervención.
- **Nivel 4:** La parte aleatoria de no bloqueo cuesta fraude real. ¿Cómo lo argumentas? Esperado: como el precio de las etiquetas limpias contra el costo de un modelo que deriva a ciegas; dimensiónala al mínimo que conserve suficiente fraude etiquetado de la región bloqueada.
- **Nivel 4:** ¿En qué se diferencia el bucle de exposición en ranking de los otros dos? Esperado: la etiqueta nunca se colecta en vez de estar escondida; la exposición aleatoria de items de rank más bajo es la única forma de aprender su tasa de click.
- **Nivel 4:** Un reentrenamiento evaluado en el holdout resulta peor que en el conjunto completo. ¿A cuál número confías? Esperado: al holdout; el conjunto completo premia al modelo por acordar con sus propias decisiones pasadas.

## Respuestas equivocadas

- "Más datos de entrenamiento arreglan un modelo que deriva." Los datos nuevos están influenciados; más de ellos entierra el bucle.
- "Un split aleatorio de train y test muestra la performance real." Ambas mitades están influenciadas; solo un holdout que nunca vio la intervención está limpio.
- "Registra la decisión después desde la tabla de outcomes." La decisión y la asignación deben registrarse en tiempo de decisión, con las características as-of ese tiempo, o el join filtra el outcome.

## Enseñado en

La [lección de diseño de sistemas ML](../../../phases/02-ml-fundamentals/19-ml-system-design/) nombra los tres feedback loops y la corrección compartida, y la [lección del feature store](../../../phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/) da el join as-of que mantiene cada fila de entrenamiento en el tiempo de decisión.