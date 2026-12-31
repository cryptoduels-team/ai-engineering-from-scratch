---
name: skill-imbalanced-data
description: Lista de comprobación para decidir cómo gestionar problemas de clasificación desequilibrada
version: 1.0.0
phase: 2
lesson: 17
tags: [imbalanced-data, smote, class-weights, threshold-tuning, evaluation]
---

# Estrategia para datos desequilibrados

Una lista de comprobación para decidir cómo gestionar la clasificación desequilibrada. Sigue esta secuencia para elegir el enfoque adecuado para tu problema.

## Paso 1: Mide el desequilibrio

- Cuenta las muestras por clase
- Calcula la proporción de desequilibrio (mayoritaria / minoritaria)
- Leve: proporción < 3:1 (p. ej. 70/30)
- Moderado: proporción de 3:1 a 20:1 (p. ej. 95/5)
- Grave: proporción > 20:1 (p. ej. 99/1)

## Paso 2: Elige la métrica adecuada

Prefiere precisión/recall/F1 sobre la exactitud en conjuntos de datos desequilibrados. Elige según tu problema:

| Situación | Métrica principal | Métrica secundaria |
|-----------|---------------|-----------------|
| Perder positivos es muy costoso (fraude, enfermedad) | Recall | Puntuación F2 |
| Las falsas alarmas son costosas (filtro de spam, recomendaciones) | Precisión | Puntuación F0.5 |
| Ambos importan más o menos por igual | Puntuación F1 | MCC |
| Necesitas una única métrica de ordenación | AUPRC | AUC-ROC |
| Necesitas comparar entre conjuntos de datos | MCC | AUPRC |

## Paso 3: Elige una estrategia de reequilibrio

### Según la gravedad del desequilibrio

| Desequilibrio | Primer intento | Segundo intento | Evitar |
|-----------|-----------|------------|-------|
| Leve (< 3:1) | Pesos de clase | Ajuste de umbral | Sobremuestreo (innecesario) |
| Moderado (3:1 a 20:1) | SMOTE + pesos de clase | Ajuste de umbral encima | Submuestreo (demasiada pérdida de datos) |
| Grave (> 20:1) | SMOTE + pesos de clase + umbral | Ensamble con balanced bagging | Submuestreo solo |

### Según el tamaño del conjunto de datos

| Tamaño del conjunto de datos | Estrategia preferida | Motivo |
|-------------|-------------------|--------|
| < 1.000 muestras | Sobremuestreo o SMOTE | No te puedes permitir perder datos de la mayoría |
| De 1.000 a 10.000 | SMOTE + ajuste de umbral | Suficientes muestras minoritarias para k-NN |
| > 10.000 | Pesos de clase o submuestreo | Rápido, datos minoritarios suficientes |

## Paso 4: Aplica la técnica

### Pesos de clase (prueba siempre primero)
- En sklearn: `class_weight='balanced'`
- No hace falta modificar los datos
- Funciona con cualquier modelo basado en pérdida
- Equivale al sobremuestreo en esperanza

### SMOTE
- Aplícalo solo a los datos de entrenamiento (nunca a prueba/validación)
- Usa k=5 vecinos (por defecto)
- Combínalo con pesos de clase para mejores resultados
- Vigila los puntos sintéticos ruidosos cerca de la frontera

### Ajuste de umbral
- Entrena el modelo y obtén las probabilidades predichas en el conjunto de validación
- Barre umbrales de 0.05 a 0.95
- Elige el umbral que maximice la métrica elegida
- Ajusta siempre con datos de validación, nunca con los de prueba

## Paso 5: Valida correctamente

- Usa validación cruzada estratificada (conserva las proporciones de clase en cada fold)
- Informa de las métricas en el conjunto de prueba original (sin remuestrear)
- Nunca apliques SMOTE antes de dividir: solo en los folds de entrenamiento
- Compara con la línea base «predecir siempre la mayoritaria»

## Paso 6: Errores comunes que evitar

- Aplicar SMOTE a todo el conjunto de datos antes de dividir en entrenamiento/prueba (fuga de datos)
- Usar la exactitud como métrica de evaluación
- No probar primero los pesos de clase (el enfoque más simple, a menudo suficiente)
- Sobremuestrear y después validar cruzadamente (los puntos sintéticos se filtran entre folds)
- Ignorar el ajuste de umbral (rendimiento gratis, sin reentrenar)
- Usar submuestreo aleatorio en conjuntos de datos pequeños (descarta demasiados datos)

## Árbol de decisión rápido

1. ¿La proporción de desequilibrio es < 3:1? -> Prueba solo pesos de clase
2. ¿El conjunto de datos tiene > 10.000 muestras? -> Pesos de clase + ajuste de umbral
3. ¿El conjunto de datos tiene < 1.000 muestras? -> SMOTE + pesos de clase
4. En otro caso -> SMOTE + pesos de clase + ajuste de umbral
5. ¿Sigue sin ser suficiente? -> Ensamble de balanced bagging
