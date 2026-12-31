---
id: feature-store-design
title: Design a feature store that keeps training honest
card: system-design
kind: design
level: 2
roles: [ai-data-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design]
tags: [feature-store, point-in-time-join, training-serving-skew, ttl]
minutes: 15
lessons: [phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew]
manuals: []
practice: []
cheatsheet: [feature-engineering, ml-system-design]
related: [system-design/skew-triage, system-design/feedback-loop-clean-data]
updated: 2026-11-03
---

Diseña la capa de características para un modelo de churn. El entrenamiento necesita el valor de cada característica para millones de pares de usuario y tiempo. El serving necesita el último valor de un usuario en unos pocos milisegundos. Nombra las partes, explica cómo una fila de entrenamiento consigue sus características, y muestra con los números de la lección qué sale mal sin el join correcto.

## Respuesta corta

Un registro guarda cada definición de característica con su entidad, ventana, default, TTL y versión, y ambas rutas computan desde él. Un store offline conserva el historial completo con timestamps de evento para entrenamiento y backfills; un job de materialización copia el último valor por entidad a un store online de key-value con un TTL. Una fila de entrenamiento toma la fila de característica más reciente en o antes de su tiempo de etiqueta, dentro del TTL. Sin ese join point-in-time la demo de la lección se ve mejor offline, 0.948 contra 0.893, y peor en datos nuevos, 0.763 contra 0.876, porque la snapshot más reciente filtra la respuesta.

## Respuesta completa

### Las partes

| Parte | Trabajo |
|---|---|
| Registry | Una definición por característica: entidad, fuente, transformación, ventana, default, TTL, dueño, versión |
| Store offline | Historial completo con timestamps de evento, leído por entrenamiento y backfills |
| Join point-in-time | Empareja cada etiqueta con la fila más reciente en o antes del tiempo de etiqueta, descartada si es más vieja que el TTL |
| Materialización | Copia los últimos valores de offline a online |
| Store online | Último valor por entidad, leído en milisegundos, rechaza filas más viejas que el TTL |
| Chequeo de skew | Compara las características de serving registradas con la ruta de entrenamiento para la misma entidad y tiempo |

### Dos lectores, una definición

El entrenamiento pregunta "cuál fue el valor para cada uno de millones de pares de entidad y tiempo". El serving pregunta "cuál es el valor de esta entidad ahora". Ambos leen la misma definición del registro; ningún servicio guarda una copia privada de la transformación. Un cambio crea una versión nueva, y los modelos viejos fijan la versión con la que entrenaron.

### El join

1. Encuentra las filas de característica de la misma entidad.
2. Conserva las filas cuyo timestamp de evento es en o antes del tiempo de etiqueta.
3. Toma la más reciente de esas.
4. Descártala si el tiempo de etiqueta menos su tiempo de evento excede el TTL.

Un join ingenuo solo por la entidad devuelve la fila más reciente para cada etiqueta. Para una etiqueta de churn, la snapshot más reciente ya cuenta los días tranquilos después del día de la etiqueta, así que la característica contiene la respuesta. La demo ajusta una regla en ambos conjuntos de entrenamiento y prueba en etiquetas posteriores: el join ingenuo puntúa 0.948 offline y 0.763 en datos nuevos, el join point-in-time puntúa 0.893 offline y 0.876 en datos nuevos, y la característica filtrada movió el umbral de 19 a 53 días inactivo.

### TTL y defaults

Con un TTL de 10 días, una lectura cinco días después de la última snapshot la devuelve, y una lectura 20 días después devuelve los defaults porque la fila es demasiado vieja. El valor predeterminado vive en el registro para que ambas rutas llenen un valor faltante de la misma manera.

### Backfills y tiempo de creación

Una característica nueva no tiene historial, así que un backfill corre la definición en cada fecha pasada y lee solo eventos en o antes de esa fecha. Un backfill corrido hoy aún puede leer datos que llegaron tarde, así que un join estricto también comprueba el timestamp de creación.

### El chequeo de skew

Registra una muestra de las características servidas y compara cada valor con la ruta de entrenamiento para la misma entidad y tiempo. Reporta la tasa de discrepancia y la diferencia media absoluta por característica, y marca una característica por encima de 1 por ciento de discrepancia. Tres comparaciones separan las causas: lectura del store contra join de entrenamiento para todo el sistema, cómputo fresco contra join de entrenamiento para staleness, y una segunda ruta de código contra el cómputo fresco para diferencias de código.

## Seguimientos

- **Nivel 2:** ¿Por qué el modelo filtrado se ve mejor offline? Esperado: la característica contiene el outcome, así que el split offline lo premia; en datos nuevos la información no está.
- **Nivel 2:** ¿Qué hace el TTL en el join, y respecto de qué tiempo? Esperado: descarta una fila de feature demasiado vieja para la etiqueta; la edad se mide desde cada tiempo de etiqueta, no desde el tiempo de consulta.
- **Nivel 3:** Dos equipos computan la misma feature en dos servicios. ¿Cuál causa de skew es esa, y cómo la elimina el registro? Esperado: dos rutas de código; ambos servicios llaman la definición del registro en vez de su propia copia.
- **Nivel 3:** Resulta que features de serving más frescas perjudican. ¿Por qué? Esperado: el modelo entrenó con snapshots semanales, así que valores de hasta seis días de edad son lo que aprendió; el skew de staleness corre en ambas direcciones.

## Respuestas equivocadas

- "Une las etiquetas con la tabla de features por el id de usuario." Eso devuelve el valor más reciente y copia el outcome dentro de la entrada.
- "Las features más frescas siempre son mejores en tiempo de serving." El modelo aprendió la frescura de sus datos de entrenamiento; una edad distinta es skew.
- "Snapshots diarios eliminan el problema." Las snapshots diarias reducen el staleness pero el join aún necesita la regla as-of y el TTL.

## Enseñado en

La [lección del feature store](../../../phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/) construye el registry, el join point-in-time, el store online y el chequeo de skew, y mide el join ingenuo contra el correcto.