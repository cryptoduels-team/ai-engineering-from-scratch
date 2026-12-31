---
id: skew-triage
title: Offline accuracy was fine and live accuracy is not
card: system-design
kind: debug
level: 3
roles: [ai-data-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, debugging]
tags: [training-serving-skew, feature-store, defaults, staleness]
minutes: 15
lessons: [phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew]
manuals: []
practice: []
cheatsheet: [feature-engineering, ml-system-design]
related: [system-design/feature-store-design, system-design/concept-drift-blind-spot]
updated: 2026-11-03
---

Un modelo de churn puntuó bien offline y en tráfico live rinde peor que el modelo más viejo y simple. Las características de serving las computa el servicio de otro equipo. Tienes una muestra de solicitudes de serving registradas. Diseña el triage: qué comparaciones corres, en qué orden, qué aísla cada una, y cómo se ve la corrección para cada causa que encuentres.

## Respuesta corta

Compara la misma entidad y tiempo a través de tres pares. La lectura del store online contra el join de entrenamiento prueba todo el sistema y debería mostrar skew cero cuando ambos leen una definición. Un cómputo fresco contra el join de entrenamiento aísla staleness, y la ruta de código del segundo equipo contra un cómputo fresco aísla diferencias de código como fronteras de ventana y defaults. Cada par da una tasa de discrepancia y una diferencia media absoluta por característica, y la corrección para cada causa tiene la misma forma: una definición en el registro que ambas rutas llaman, con las características de serving registradas chequeadas contra ella.

## Respuesta completa

### Las cuatro causas

| Causa | Qué pasa | Ejemplo de la lección |
|---|---|---|
| Dos rutas de código | Entrenamiento y serving computan la característica distinto | La ventana de serving incluye un día extra |
| Features viejas | El valor servido tiene una edad distinta a la que vio entrenamiento | Entrenamiento leía snapshots semanales, serving computa fresco |
| Defaults distintos | Las dos rutas llenan un valor faltante distinto | Entrenamiento usaba 365 para ninguna compra aún, serving usaba -1 |
| Viaje en el tiempo | Entrenamiento leyó un valor de después del tiempo de etiqueta | Un join ingenuo tomó la snapshot más reciente |

### Las tres comparaciones

1. Lectura del store online contra el join de entrenamiento. Ambos leen las mismas filas materializadas de una definición, así que cada feature debería mostrar una discrepancia de cero. Un resultado distinto de cero aquí significa que el store o el join mismo está mal.
2. Cómputo fresco contra el join de entrenamiento. Esto aísla staleness. En la demo de la lección el valor fresco difiere en la mayoría de las solicitudes: 83.0% de discrepancia para días desde la última compra, 30.5% para el conteo de compras, 37.1% para gasto. Más fresco no es mejor aquí, porque el modelo aprendió de valores de hasta seis días de edad.
3. Segunda ruta de código contra cómputo fresco. Esto aísla el código. La demo muestra 12.5% de discrepancia en ambos conteos de ventana, porque la ventana del otro equipo incluye un día extra, y 5.5% de discrepancia en días desde la última compra con una diferencia media de 20.07, que viene solo de usuarios nuevos donde los valores predeterminados no coinciden, -1 contra 365.

El chequeo necesita las mismas keys de solicitud en ambos lados, y falla estruendosamente cuando las claves difieren o cuando no hay solicitudes, porque una solicitud faltante esconde skew y un chequeo vacío no prueba nada.

### Las correcciones

- Dos rutas de código: borra la copia privada; ambos servicios llaman la definición del registro, y un cambio crea una versión nueva que los modelos viejos no recogen.
- Features viejas: empareja la edad de serving con la edad de entrenamiento, o reentrena con las snapshots más frescas; la frescura de una característica es parte de su definición.
- Defaults distintos: un valor predeterminado en el registro, aplicado por una función en ambas rutas.
- Viaje en el tiempo: el join point-in-time con el TTL, que la demo muestra que mueve la precisión offline de un inflado 0.948 a un honesto 0.893 y la precisión live de 0.763 a 0.876.

### Por qué ganó el modelo más simple en live

El modelo viejo usaba features que ambas rutas computaban igual. El modelo nuevo confió en una característica cuyos valores live venían de una ventana distinta y un default distinto, así que vio inputs en los que nunca entrenó.

## Seguimientos

- **Nivel 3:** ¿Qué comparación correrías primero con una hora disponible? Esperado: la primera; si la lectura del store coincide con el join de entrenamiento, el sistema es consistente y el problema está en otra parte, y si no, todo chequeo downstream es moot.
- **Nivel 3:** Los defaults difieren solo para usuarios nuevos. ¿Por qué la tasa de discrepancia subestima el daño? Esperado: la tasa es baja porque hay pocos usuarios nuevos, pero la diferencia por discrepancia es enorme, así que la salida del modelo para cada usuario nuevo está mal.
- **Nivel 4:** El otro equipo no puede cambiar su servicio este trimestre. ¿Qué haces? Esperado: registra sus features servidas, entrena el siguiente modelo con esos valores registrados para que entrenamiento coincida con serving, y mantén el chequeo de skew corriendo para que la brecha sea visible.
- **Nivel 4:** ¿Cómo entra un timestamp de creación al triage? Esperado: un backfill escrito hoy puede leer datos de llegada tardía, así que un join estricto también descarta filas creadas después del tiempo de etiqueta; si no, la propia ruta de entrenamiento está sesgada.

## Respuestas equivocadas

- "Las features de serving frescas siempre son mejores que las snapshots de entrenamiento." El modelo aprendió la frescura de entrenamiento; una edad distinta es skew en cualquier dirección.
- "Una tasa de discrepancia bajo un par por ciento está bien." Una tasa pequeña con una diferencia media grande, como con los valores predeterminados, aun así rompe cada predicción afectada.
- "Compara precisión offline con precisión live y llámalo drift." El drift es un cambio a través del tiempo; el skew es una diferencia entre dos lectores de la misma feature al mismo tiempo, y las tres comparaciones los distinguen.

## Enseñado en

La [lección del feature store](../../../phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/) nombra las cuatro causas de skew y corre las tres comparaciones sobre solicitudes registradas.