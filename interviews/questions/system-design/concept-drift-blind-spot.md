---
id: concept-drift-blind-spot
title: Accuracy fell and every input monitor stayed green
card: system-design
kind: debug
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [system-design, debugging]
tags: [concept-drift, monitoring, label-delay, retraining]
minutes: 12
lessons: [phases/02-ml-fundamentals/20-model-monitoring-and-drift]
manuals: []
practice: []
cheatsheet: [ml-system-design, ml-evaluation-metrics]
related: [system-design/drift-monitoring-design, system-design/fraud-check-100ms]
updated: 2026-11-03
---

La precisión de un modelo de pagos, medida a medida que llegan las etiquetas, cayó de 0.946 a entre 0.76 y 0.79. Los monitores de características y la distribución de puntajes se mantuvieron tranquilos todo el tiempo. La propuesta del equipo es una reentrenación nocturna con el trimestre final de datos etiquetados. ¿Qué ocurrió, por qué los monitores se quedaron quietos, y acierta la propuesta?

## Respuesta corta

La relación entre entradas y etiquetas cambió mientras los inputs mismos no, lo cual es concept drift. Los monitores de entrada y de predicción comparan distribuciones de características y puntajes, así que un cambio en la distribución condicional de etiquetas les es invisible, y solo el monitor de outcomes puede verlo, después del retraso de etiqueta. Reentrenar esta noche con el último trimestre es la movida equivocada: la mayoría de esas etiquetas aún describen la relación vieja, así que el modelo la reaprende; colecta etiquetas de después del cambio primero, luego reentrena con ellas.

## Respuesta completa

### Tres clases de drift

| Drift | Qué cambia | Qué monitor lo ve |
|---|---|---|
| Covariable | La distribución de entrada | Monitores de entrada |
| Prior | La tasa de etiquetas | Monitores de predicción y de outcomes |
| Concepto | La etiqueta dada la entrada | Solo monitores de outcomes |

El drift de covariable mueve features y a menudo deja la precisión sola. El drift de prior mueve la tasa de positivos. El drift de concepto cambia cuál respuesta es correcta para la misma entrada, así que nada aguas arriba de la etiqueta se mueve.

### Qué muestra la demo

El flujo de la lección inyecta ambos tipos. Durante el segmento de covariable el PSI y la estadística KS alertan sobre la característica de monto mientras la precisión se mantiene entre 0.89 y 0.95. Durante el segmento de concepto las entradas son idénticos a la referencia, ambos monitores de entrada se quedan en sus valores limpios, y la precisión cae de 0.946 al rango de 0.76 a 0.79. La alerta de precisión dispara 1000 eventos después del cambio, y el retraso de etiqueta de 500 eventos explica la mitad de esa demora.

### Por qué la demora

El monitor de outcomes siempre mira una etiqueta de retraso hacia el pasado, porque solo puede puntuar los eventos cuyo outcome ya llegó. La regla de persistencia, que requiere ventanas de drift consecutivas antes de una alerta, agrega el resto. Ambas son deliberadas: sin ellas la tasa de alertas es injusable.

### Por qué la propuesta de reentrenamiento está mal

Reentrenar responde al drift de covariable en regiones con poca data. El drift de concepto necesita etiquetas de después del cambio. Un trimestre de etiquetas donde el cambio ocurrió tarde en la ventana enseña sobre todo el concepto viejo. La secuencia correcta es: confirmar el punto de cambio desde el monitor de outcomes, reunir suficientes etiquetas pasándolo, reentrenar con esas, probar en el slice etiquetado más reciente, hacer rollout por shadow y canary, y restablecer la ventana de referencia a los nuevos datos de entrenamiento.

### Qué hacer esta noche

Dirige más casos a revisión si el impacto de negocio es grande, como medida temporal mientras llegan las etiquetas de después del cambio. Un movimiento de umbral es la acción de la lección para drift de prior. Para drift de concepto solo ayuda cuando la frontera se movió sobre el mismo puntaje, y no puede restaurar un orden de riesgo que cambió. Mantén el modelo; reemplázalo solo con etiquetas que describan la nueva relación.

## Seguimientos

- **Nivel 3:** ¿Qué señal podrías agregar que reaccione antes que las etiquetas? Esperado: ninguna para drift de concepto puro; un proxy como el outcome de una cola de revisión o una etiqueta parcial más rápida es la única señal anterior.
- **Nivel 3:** ¿Cómo se comporta aquí un estimador de performance que usa probabilidades predichas? Esperado: supone que la calibración aún se sostiene, así que se pierde el drift de concepto; la lección nota que tales estimadores manejan covariate shift y no drift de concepto.
- **Nivel 4:** ¿Cómo eliges cuántas etiquetas post-cambio son suficientes? Esperado: bastantes para probar el modelo reentrenado en un slice reservado reciente con una tolerancia que fijes de antemano; la prueba sobre etiquetas recientes es el gate, no un conteo.
- **Nivel 4:** Después del reentrenamiento, los monitores de entrada empiezan a alertar sobre la referencia limpia. ¿Por qué? Esperado: la ventana de referencia no se restableció a los nuevos datos de entrenamiento, así que compara tráfico live con una distribución vieja.

## Respuestas equivocadas

- "Los monitores de features están rotos; nada cambió en los inputs." Funcionaron como fue diseñados; las entradas no cambiaron, las etiquetas sí.
- "Reentrena con todo para que el modelo vea el patrón nuevo." Las etiquetas viejas superan a las nuevas y el modelo reaprende la relación vieja.
- "Acorta las ventanas para atraparlo más rápido." Las ventanas más pequeñas agregan ruido y falsas alarmas; la demora aquí viene del retraso de etiqueta, que las ventanas no pueden quitar.

## Enseñado en

La [lección de monitoreo de modelos](../../../phases/02-ml-fundamentals/20-model-monitoring-and-drift/) corre el stream con drift de covariable y de concepto inyectados y muestra qué monitor reacciona a cada uno.