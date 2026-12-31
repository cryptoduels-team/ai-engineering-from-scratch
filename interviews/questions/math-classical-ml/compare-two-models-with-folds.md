---
id: compare-two-models-with-folds
title: Decide whether a small win on one split is real
card: math-classical-ml
kind: design
level: 4
roles: [ai-evaluation-reliability-engineer, ai-data-engineer, applied-ai-engineer]
rounds: [system-design, ml-depth]
tags: [cross-validation, model-comparison, paired-test, evaluation]
minutes: 15
lessons: [phases/02-ml-fundamentals/09-model-evaluation]
manuals: []
practice: []
cheatsheet: [classical-ml]
related: [math-classical-ml/scaler-fit-before-split, math-classical-ml/threshold-precision-or-recall]
updated: 2026-11-03
---

Dos variantes de un clasificador difieren en un solo hiperparámetro. En un split held-out, la variante B le gana a la variante A por un margen pequeño, y el equipo quiere enviar B. Diseña la evaluación que decide si B es mejor, y di qué reportarías.

## Respuesta corta

Un split da un número ruidoso, así que la distancia podría ser azar. Corre validación cruzada k-fold con los mismos folds para ambas variantes, conserva las diferencias por fold, y prueba si su media está lejos de cero con una t pareada. Reporta la media y la dispersión de las puntuaciones por fold de cada variante, la diferencia media y la estadística, y deja el set de test fuera de la comparación.

## Respuesta completa

### Por qué un split no basta

Un solo split depende de qué filas cayeron en cada parte. Una semilla diferente da una distancia diferente, y nada en un número dice qué tan grande es ese vaivén. Los folds muestran la dispersión.

### El diseño

1. Deja el set de test fuera antes que nada. Es para el reporte final, una sola vez.
2. Construye K folds sobre los datos de entrenamiento. La lección usa K igual a 5 y nombra 5 u 10 como las elecciones estándar. Estratifica cuando las clases están desbalanceadas, para que cada fold conserve la proporción de clases.
3. Entrena y puntúa ambas variantes sobre los mismos folds, de modo que los dos scores de cada fold son un par. Emparejar remueve la variación fold a fold de la diferencia.
4. Computa las diferencias por fold, su media y su desviación estándar, y la t pareada: la diferencia media dividida entre la desviación estándar sobre la raíz cuadrada de K. El umbral de la lección para 5 folds es una t estadística cuya magnitud excede 2.78, para significancia con p bajo 0.05 y 4 grados de libertad.
5. Si el hiperparámetro fue elegido sobre estos folds, envuelve todo en validación cruzada anidada: un bucle interno elige el valor, un bucle externo lo mide.
6. Repite con algunas seeds de folds y comprueba que la conclusión se sostiene.

### Qué reportar

- La media de puntuaciones por fold de cada variante con su dispersión.
- La diferencia media, la estadística y el conteo de folds.
- El tamaño del efecto en términos de producto, para que el equipo lo sopesara contra el costo del cambio.
- Un solo número del set de test para la variante que envías, medido una vez al final.

### Salvedades que hay que decir en voz alta

Los folds comparten filas de entrenamiento, así que la t-test es una aproximación, no una muestra independiente limpia. Una diferencia significativa aun puede ser demasiado pequeña para importar. Y una comparación hecha sobre el set de test lo convierte en un set de validación, que es el error que el diseño está hecho para prevenir.

## Seguimientos

- **Nivel 3:** ¿Por qué ambas variantes deben usar los mismos folds? Esperado: emparejar remueve la variación fold a fold de la diferencia, así que la test pregunta solo por las variantes.
- **Nivel 4:** ¿Qué significa una t absoluta por encima de 2.78 con cinco folds? Esperado: con 4 grados de libertad es improbable que la diferencia media sea cero al nivel de 5 por ciento, así que la distancia probablemente es real.
- **Nivel 4:** ¿Cómo evitas sintonizar sobre los folds que reportas? Esperado: validación cruzada anidada; el bucle interno elige el hiperparámetro y el bucle externo lo mide, así que los folds reportados nunca vieron la elección.
- **Nivel 4:** La diferencia es significativa y minúscula. ¿Envías B? Esperado: sopesa el tamaño del efecto contra el costo del cambio; la significancia dice que el signo es confiable, no que importe.

## Respuestas incorrectas

- "Un split held-out basta si es grande." Un solo split aún depende de qué filas cayeron dónde; los folds muestran la dispersión.
- "Compara los dos scores medios y escoge el más alto." Sin el emparejamiento por fold y la dispersión, una distancia menor que el ruido de los folds parece una victoria.
- "Usa el set de test para desempatar." El set de test es de un solo uso; una elección hecha sobre él lo convierte en un set de validación.

## Enseñado en

La [lección de evaluación de modelos](../../../phases/02-ml-fundamentals/09-model-evaluation/) construye k-fold y k-fold estratificado desde cero y termina con una comparación pareada de dos modelos.